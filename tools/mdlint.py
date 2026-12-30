#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Speculum Book MD（SBM v1）校验器。
用法：python3 tools/mdlint.py 书.md [--json]
检查：结构、笺注、脚注、页码标记、标签词表、强调配对、锚点。
"""
import re, sys, json, collections

LBL_VOCAB = {"概念/黑格尔参照", "概念与黑格尔参照", "句法与词源", "批判意涵"}

def lint(text):
    lines = text.split("\n")
    rep = dict(stats={}, errors=[], warns=[], info=[])

    # front matter
    fm = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    rep["stats"]["front_matter"] = bool(fm)
    if not fm: rep["warns"].append("缺少 YAML front matter（schema/title/lang/translation）")

    heads = [l for l in lines if re.match(r"^#{1,6}\s", l)]
    rep["stats"]["headings"] = len(heads)
    h_with_anchor = [l for l in heads if re.search(r'\{#[\w-]+\}\s*$|<a id="[\w-]+"></a>\s*$', l)]
    rep["stats"]["headings_with_anchor"] = len(h_with_anchor)
    if len(h_with_anchor) < len(heads):
        rep["warns"].append("有 %d 个标题没有显式锚点（{#id} 或 <a id>）" % (len(heads)-len(h_with_anchor)))

    # annotations
    ann_heads = [l for l in lines if re.match(r"^>\s*\*\*\[?笺注", l) or re.match(r"^>\s*\[!scholia\]", l)]
    rep["stats"]["annotations"] = len(ann_heads)
    labels = collections.Counter(re.findall(r"【([^】\n]{1,16})】", text))
    bad_lbl = {k: v for k, v in labels.items() if k not in LBL_VOCAB and not k.startswith("原注") and not k.startswith("译注")}
    rep["stats"]["section_labels"] = dict(labels.most_common(8))
    if bad_lbl: rep["warns"].append(f"非规范小节标签：{list(bad_lbl)[:6]}")
    if labels.get("概念与黑格尔参照"):
        rep["warns"].append("标签「概念与黑格尔参照」应统一为「概念/黑格尔参照」")

    # footnotes: <aside class="fn"> 与 [^id]
    asides = re.findall(r'<aside class="fn">(.*?)</aside>', text, re.S)
    rep["stats"]["footnote_asides"] = len(asides)
    defs_full = re.findall(r"(?m)^\[\^([^\]]+)\]:\s*(.*)$", text)
    rep["stats"]["footnote_defs"] = len(defs_full)
    fn_orig_defs = [k for k, v in defs_full if re.match(r"^\{orig(?:inal)?\}", v, re.I) or re.search(r"-orig$", k, re.I)]
    fn_trans_defs = [k for k, v in defs_full if re.match(r"^\{trans(?:lation)?\}", v, re.I)]
    if fn_orig_defs or fn_trans_defs:
        rep["stats"]["footnote_orig_defs"] = len(fn_orig_defs)
        rep["stats"]["footnote_trans_defs"] = len(fn_trans_defs)
    labels_fn = []
    for a in asides:
        m = re.match(r"\s*\*\*([^*]{1,8})\*\*", a)
        labels_fn.append(m.group(1).strip() if m else "")
    no_lab = sum(1 for x in labels_fn if not x)
    if no_lab: rep["warns"].append(f"{no_lab} 条 aside 脚注没有编号前缀（**1)** 形式）")
    dup = [k for k, v in collections.Counter(x.rstrip("）)") for x in labels_fn if x).items() if v > 1]
    rep["stats"]["footnote_dup_numbers"] = len(dup)
    if dup: rep["warns"].append(f"脚注编号重复 {len(dup)} 组（如 {dup[:5]}）——全书应唯一或按章重置并显式标注")
    _noaside = re.sub(r"<aside.*?</aside>", "", text, flags=re.S)
    _nolink  = re.sub(r"\]\(#[\w-]+\)", "]", _noaside)     # 去掉 [](#ann-1) 这类链接目标
    _nocode  = re.sub(r"`[^`\n]*`", "", _nolink)
    inline_refs = len(re.findall(r"(?<![*\w])\d{1,3}[)）]", _nocode))
    rep["stats"]["inline_number_refs"] = inline_refs
    if inline_refs and asides:
        rep["warns"].append("正文中仍有纯文本 `N)` 引号，未与 <aside> 挂钩（应为锚点引用）")

    # page markers
    pgs = re.findall(r"\[S\.\s*([^\]]+)\]", text)
    rep["stats"]["page_markers"] = len(pgs)
    bad = [p for p in pgs if not re.fullmatch(r"\d+", p)]
    if bad:
        rep["warns"].append(f"{len(bad)} 个页码标记非纯数字（疑似 OCR 误读）：{collections.Counter(bad).most_common(6)}")

    # emphasis balance
    stripped = re.sub(r"<aside.*?</aside>", "", text, flags=re.S)
    if stripped.count("**") % 2:
        rep["errors"].append("存在未闭合的 ** 粗体标记")
    if len(re.findall(r"(?<!\*)\*(?!\*)", stripped)) % 2:
        rep["warns"].append("存在奇数个 * 斜体标记，可能未闭合")

    # 行内原文对照（ruby）
    rub = re.findall(r"\{\{([^{}|｜\n]{1,80})[|｜]([^{}\n]{1,200})\}\}", text)
    rep["stats"]["inline_ruby"] = len(rub)
    if text.count("{{") != text.count("}}"):
        rep["errors"].append("行内 ruby 的 {{ 与 }} 不配平")
    bad_ruby = [m for m in re.findall(r"\{\{[^\n]{1,80}\}\}", text) if ("|" not in m and "｜" not in m)]
    if bad_ruby: rep["warns"].append(f"{len(bad_ruby)} 处 ruby 缺少 | 分隔：{bad_ruby[:3]}")

    # 双语（SBM 原文对照）
    roles = re.findall(r"(?m)^<!--\s*role\s*:\s*(\w+)\s*-->\s*$", text)
    if roles:
        rep["stats"]["roles"] = roles
        seg = re.split(r"(?m)^<!--\s*role\s*:\s*(\w+)\s*-->\s*$", text)
        parts = {seg[i].strip(): seg[i+1] for i in range(1, len(seg), 2)}
        ids_of = lambda t: re.findall(r"\{#([\w.-]+)\}", t)
        o_ids = set(ids_of(parts.get("original", "")))
        t_ids = set(ids_of(parts.get("translation", "")))
        rep["stats"]["orig_paras"] = len(o_ids); rep["stats"]["trans_paras"] = len(t_ids)
        only_o = sorted(o_ids - t_ids); only_t = sorted(t_ids - o_ids)
        if only_o: rep["warns"].append(f"原文有 {len(only_o)} 段无译文：{only_o[:6]}")
        if only_t: rep["warns"].append(f"译文有 {len(only_t)} 段无原文：{only_t[:6]}")
        if o_ids and t_ids and not (o_ids & t_ids):
            rep["errors"].append("原文与译文没有任何相同段落 id（{#id}）——无法对照")

    # anchors（<a id="…"> 与标题 {#id} 都算）
    ids = re.findall(r'id="([\w-]+)"', text) + re.findall(r"\{#([\w.-]+)\}", text)
    # 双语书：original / translation 两侧同 id 是规范要求，只在同一 role 内查重
    if roles:
        seg2 = re.split(r"(?m)^<!--\s*role\s*:\s*(\w+)\s*-->\s*$", text)
        per = {seg2[i].strip(): seg2[i+1] for i in range(1, len(seg2), 2)}
        dup_ids = []
        for role, body_ in per.items():
            c = collections.Counter(re.findall(r"\{#([\w.-]+)\}", body_) + re.findall(r'id="([\w.-]+)"', body_))
            dup_ids += [f"{role}:{k}" for k, v in c.items() if v > 1]
    else:
        dup_ids = [k for k, v in collections.Counter(ids).items() if v > 1]
    if dup_ids: rep["errors"].append(f"锚点 id 重复：{dup_ids[:6]}")
    jumps = re.findall(r"\]\(#([\w-]+)\)", text)
    missing = sorted(set(jumps) - set(ids))
    if missing: rep["errors"].append(f"{len(missing)} 个页内链接没有对应锚点：{missing[:6]}")
    for_refs = re.findall(r"<!--\s*for\s*:\s*#?([\w.-]+)\s*-->", text)
    rep["stats"]["scholia_for_links"] = len(for_refs)
    missing_for = sorted(set(for_refs) - set(ids))
    if missing_for: rep["warns"].append(f"{len(missing_for)} 条笺注 for 目标段落不存在：{missing_for[:6]}")
    rep["stats"]["anchors"] = len(ids)
    rep["stats"]["toc_links"] = len(jumps)

    rep["stats"]["chars"] = len(text)
    rep["stats"]["paragraphs"] = len(re.findall(r"(?m)^(?:[^#>\-|`\n].*)$", text))
    return rep

if __name__ == "__main__":
    path = sys.argv[1]
    rep = lint(open(path, encoding="utf-8").read())
    if "--json" in sys.argv: print(json.dumps(rep, ensure_ascii=False, indent=1)); sys.exit(0)
    print(f"文件：{path}")
    for k, v in rep["stats"].items(): print(f"  {k}: {v}")
    print("\n错误："); [print("  ✗", e) for e in rep["errors"]] or print("  （无）")
    print("\n警告："); [print("  !", w) for w in rep["warns"]] or print("  （无）")
