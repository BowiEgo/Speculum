---
schema: sbm/v1
id: demo-kapital-1867-c01
title: 资本论 第一卷 · 示例章（SBM v1 完整样例）
subtitle: Das Kapital · Erster Band · Hamburg 1867（节选）
author: 卡尔·马克思 (Karl Marx)
translator: 示例译本
lang: zh-Hans
source_lang: de
edition: MEGA II/5, Dietz Verlag Berlin 1983（据 1867 年汉堡初版）
source: 1867 年初版德文原文，公有领域
license: CC0-1.0（样例文本）
version: 1.0.0
created: 2026-01-01
bilingual: true
toc_depth: 3
---

# 资本论 第一卷 · 示例章 {#top}

<p class="lede">本文件是 SBM v1 规范（<code>docs/MD-SPEC.md</code>）的完整样例：front matter、目录、术语表、原文 / 译文 / 笺注三段式、脚注两种写法、页码标记、页内锚点、用户笔记回写，一应俱全。可直接投喂给 AI 作为转换模板。</p>

## 目录 {#toc}

- [凡例与术语表](#c00-terms)
  - [核心术语对照](#c00-terms-table)
  - [笺注总目](#c00-ann-index)
- [{{序言|Vorwort}}](#c00)
- [第一章 商品和货币](#c01)
  - [1. 商品](#c01s1)
- [用户笔记回写示例](#c00-user-notes)
- [注释与脚注定义](#c00-fn-defs)
- [笺注 1–4](#ann-1)

## 凡例与术语表 {#c00-terms}

1. **底本**：1867 年汉堡初版（MEGA II/5，Dietz Verlag 1983）。原文保留 1867 年正字法（*Werth*、*Waare*、*Cirkulation*）。
2. **译文**：与原文共用段落 id（`{#c00p001}` 等），按 id 逐段对照。
3. **脚注**：正文内联 `&lt;aside class="fn"&gt;**1)** …&lt;/aside&gt;`（原文侧用此式）；亦支持 `[^n1]` 定义式（译文侧用此式，见文末）。
4. **笺注**：`<!-- role: scholia -->` 段内，`> **[笺注 N · 分类 · 分类] 标题**` 块，三节标签固定为「概念/黑格尔参照」「句法与词源」「批判意涵」。
5. **页码**：`[S. 12]` 为 1867 年初版页码标记，纯数字，不参与排序。

### 核心术语对照（节选） {#c00-terms-table}

| 德文原词（1867 正字法） | 英译参照 | 本译本 |
|---|---|---|
| *Aufhebung* | sublation | **扬弃** |
| *Moment* | moment | **环节** |
| *Vermittlung* | mediation | **中介** |
| *Schein* | illusory being / semblance | **假象** |
| *Erscheinung* | appearance | **现象** |
| *an sich / für sich* | in itself / for itself | **自在 / 自为** |
| *Werthform / Aequivalentform* | form of value / equivalent form | **价值形式 / 等价形式** |
| *Waare / Elementarform* | commodity / elementary form | **商品 / 元素形式** |
| *Mehrwerth* | surplus-value | **剩余价值** |
| *Verwerthung* | valorization | **价值增殖** |
| *Personifikation / Träger* | personification / bearer | **人格化 / 承担者** |
| *sinnlich übersinnliches Ding* | sensuous-supersensuous thing | **可感觉而又超感觉的物** |

### 笺注总目 {#c00-ann-index}

- **笺注 1**〔开端 · 句法〕：[「显现」与「元素形式」](#ann-1)
- **笺注 2**〔本质论 · 概念〕：[交换价值之「{{假象|Schein}}」](#ann-2)
- **笺注 3**〔本质论 · 概念〕：[价值形式的「{{相互映现|Reflexion}}」](#ann-3)
- **笺注 4**〔方法论 · 句法〕：[可感觉而又超感觉的物](#ann-4)

<!-- role: original -->
## Vorwort {#c00}

Das Werk, dessen ersten Band ich dem Publikum übergebe, bildet die Fortsetzung meiner 1859 veröffentlichten Schrift: „Zur Kritik der politischen Oekonomie“. Die lange Pause zwischen Anfang und Fortsetzung ist einer langjährigen Krankheit geschuldet, die meine Arbeit wieder und wieder unterbrach. {#c00p001}

Der Inhalt jener früheren Schrift ist resümirt im ersten Kapitel dieses Bandes. Es geschah dieß nicht nur des Zusammenhangs und der Vollständigkeit wegen. Die Darstellung ist verbessert. {#c00p002}

Aller Anfang ist schwer, gilt in jeder Wissenschaft. Das Verständniß des ersten Kapitels, namentlich des Abschnitts, der die Analyse der Waare enthält, wird daher die meiste Schwierigkeit machen.<aside class="fn">**1)** Vgl. den Anhang dieses Bandes: Die Werthform.</aside> {#c00p003}

## Erstes Kapitel. Waare und Geld {#c01}

### 1. Die Waare {#c01s1}

Der Reichthum der Gesellschaften, in welchen kapitalistische Produktionsweise herrscht, erscheint als eine „ungeheure Waarensammlung“, die einzelne Waare als seine Elementarform. Unsere Untersuchung beginnt daher mit der Analyse der Waare. {#c01s1ap1}

Die Waare ist zunächst ein äußerer Gegenstand, ein Ding, das durch seine Eigenschaften menschliche Bedürfnisse irgend einer Art befriedigt.<aside class="fn">**2)** Bedürfniss (1867) / Bedürfnis (heute).</aside> {#c01s1bp1}

Sie ist ein sinnlich übersinnliches Ding — sobald sie als Waare auftritt, stellt sie sich allen andern Waaren gegenüber auf den Kopf. {#c01s1bp2}

<!-- role: translation -->
## 序言 {#c00}

我交付给公众的这部著作，其第一卷构成我 1859 年出版的著作《{{政治经济学批判|Zur Kritik der politischen Oekonomie}}》的续篇。开端与续篇之间漫长的停顿，{{归因于一场旷日持久的疾病|einer langjährigen Krankheit geschuldet}}，它一次又一次地打断了我的工作。[^n1] {#c00p001}

那部早期著作的内容在本卷第一章中得到了{{摘要式重述|resümirt}}。这不仅是为了衔接与完备。阐述方式也得到了改进。[^n2] {#c00p002}

万事开头难，这在每一门科学中都成立。因此，理解第一章——尤其是包含{{商品分析|Analyse der Waare}}的那一节——将带来最大的困难。[^n3] {#c00p003}

## 第一章 商品和货币 {#c01}

### 1. 商品 {#c01s1}

在{{资本主义生产方式|kapitalistische Produktionsweise}}占统治地位的社会里，财富表现为一个{{庞大的商品堆积|ungeheure Waarensammlung}}，单个商品表现为它的{{元素形式|Elementarform}}。因此，我们的研究从分析商品开始。[^n4] {#c01s1ap1}

商品首先是一个外界的对象，一个物，它凭自己的属性满足人们的某种需要。[^n5] {#c01s1bp1}

它是一个{{可感觉而又超感觉的物|sinnlich übersinnliches Ding}}——一旦作为商品出现，它就同其他一切商品相对立，并把自身的木头脑子倒立起来。[S. 35] {#c01s1bp2}

<!-- role: scholia -->
<a id="ann-1"></a>
> **[笺注 1 · 开端 · 句法] 「显现」与「元素形式」**
>
> 【概念/黑格尔参照】{{显现|erscheint}}不是{{是|ist}}。黑格尔在《逻辑学》本质论中把 *Erscheinung* 规定为「本质的显现」：现象不是本质的遮蔽，而是本质走出自身、获得实存的方式。马克思写「财富**表现**为商品堆积」，正是把商品堆积当作一种形式规定而非自然事实。
>
> 【句法与词源】主语是{{诸社会的财富|Der Reichthum der Gesellschaften}}，谓语 *erscheint als* 的补语是 *eine ungeheure Waarensammlung*，两个 `als` 结构把「财富」与「单个商品」放在同一层形式规定上；{{元素形式|Elementarform}}是化学式说法，指「不可再分、已含整体规律的最小单位」。
>
> 【批判意涵】由此，全书开篇即把问题设在形式层面：追问的不是「财富由什么构成」，而是「财富为什么表现为商品」。这也解释了为何马克思随后要追问 *Werthform*——形式规定才是难点。

<a id="ann-2"></a>
> **[笺注 2 · 本质论 · 概念] 交换价值之「{{假象|Schein}}」**
>
> 【概念/黑格尔参照】*Schein* 是黑格尔本质论的第一个规定：本质自身的映现（反思），既非单纯错觉，也非与本质无关的表象。马克思写交换价值「**好像**是偶然的、纯粹相对的」，用的正是这一层意思：偶然性只是本质关系的表面形态。
>
> 【句法与词源】{{似乎|scheint}}与{{显现|erscheint}}在词根上同源，但语气不同：前者预告假象，后者预告本质的现身。译文中「**看起来**是」对应 *scheint*，「**表现为**」对应 *erscheint*，两者不可互换。
>
> 【批判意涵】如果把 *Schein* 读成「错觉」，就会把价值形式理论读成主观主义：交换价值不是错觉，而是价值本质在交换关系中的**映现**形式。

<a id="ann-3"></a>
> **[笺注 3 · 本质论 · 概念] 价值形式的「{{相互映现|Reflexion}}」**
>
> 【概念/黑格尔参照】相对价值形式与等价形式互为对方的形式：一方把价值「放在」另一方身上，另一方则以自身的物体充当价值的体。黑格尔在「反思规定」里说，两个环节各自把对方当作自己的前提——这正是价值形式推演的结构。
>
> 【句法与词源】{{相互关联|sich aufeinander beziehen}}与{{反思/映现|Reflexion}}同形：*reflektieren* 既是「思考」，也是「反射」。马克思在 1867 年初版里用 *Reflexion* 而不用{{关系|Beziehung}}，保留了这一双关。
>
> 【批判意涵】注意「同一商品不能同时处在两种形式上」：这是一次性把{{矛盾|Widerspruch}}设定为运动的起点，而不是论证的瑕疵。

<a id="ann-4"></a>
> **[笺注 4 · 方法论 · 句法] 可感觉而又超感觉的物**
>
> 【概念/黑格尔参照】*sinnlich übersinnliches Ding* 直接借用《精神现象学》第三章「力与知性」的{{超感觉的|übersinnlich}}：那是现象背后「静止的法则王国」。马克思把它放在商品上——超感觉面不在彼岸，而在此岸的商品形式里运作。
>
> 【句法与词源】*übersinnlich* 是 *sinnlich* 加前缀 *über-*，字面是「超出感觉之上」。译文保留这个构词，「可感觉而又超感觉」不是修辞上的矛盾，而是对形式的字面描写。
>
> 【批判意涵】桌子「{{倒立|auf den Kopf stellen}}」是全书的隐喻枢纽：颠倒的不是意识，而是社会关系的存在方式——拜物教不是错觉，而是这个颠倒的形式在意识中的必然反映。

### 用户笔记回写示例（导出时由阅读器自动写入） {#c00-user-notes}

> **用户笔记｜夹批｜暖金｜划词**
> 「财富表现为一个“庞大的商品堆积”」
> 与黑格尔《逻辑学》开篇对比：纯有 vs 商品——这里也是「开端」问题的政治经济学版。

> **用户笔记｜疑问｜朱砂｜段级**
> 1867 年初版的 Elementarform 与 1890 年第二版的 Elementarform 措辞有差异吗？

## 注释与脚注定义 {#c00-fn-defs}

[^n1]: {trans} 这一句在 1867 年初版中为独立段落，后并入前段。
[^n1-orig]: {orig} Dieser Satz bildete in der Erstausgabe von 1867 einen eigenen Absatz und wurde später dem vorhergehenden angegliedert.
[^n2]: {trans} 参见 *Zur Kritik der politischen Oekonomie*（柏林，1859），第 3 页。
[^n2-orig]: {orig} Vgl. *Zur Kritik der politischen Oekonomie* (Berlin, 1859), S. 3.
[^n3]: {trans} 参见本卷附录《{{价值形式|Die Werthform}}》。
[^n3-orig]: {orig} Vgl. den Anhang dieses Bandes: *Die Werthform*.
[^n4]: {trans} *Waarensammlung* 直译为「商品聚积」，此处从通行译法作「商品堆积」。
[^n4-orig]: {orig} „Waarensammlung“ bezeichnet wörtlich eine bloße Ansammlung von Waaren.
[^n5]: {trans} {{需要|Bedürfniss}}的多样性在此不作讨论。
[^n5-orig]: {orig} Die Verschiedenheit der Bedürfnisse wird hier nicht weiter erörtert.
