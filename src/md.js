/* ============ markdown → structured paragraphs ============ */
window.MD=(()=>{
  function parseTable(lines){ // lines: header|sep|rows
    const rows=lines.map(l=>l.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim()));
    const head=rows[0], body=rows.slice(2);
    const th=head.map(c=>`<th>${inline(c)}</th>`).join('');
    const tb=body.map(r=>'<tr>'+r.map(c=>`<td>${inline(c)}</td>`).join('')+'</tr>').join('');
    return `<table><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table>`;
  }
  const INLINE_RULES=[
    [/`([^`]+)`/g,'<code>$1</code>'],
    [/\*\*([^*]+)\*\*/g,'<strong>$1</strong>'],
    [/\*(?!\s)([^*\n]+?)\*(?!\*)/g,'<em>$1</em>'],
    [/(?<![A-Za-z0-9])_(?!\s)([^_\n]+?)_(?![A-Za-z0-9])/g,'<em>$1</em>'],
    [/~~([^~]+)~~/g,'<del>$1</del>'],
  ];
  let FN={}; // current footnote map
  let FNLABEL={};
  let FNROLE={}; // footnote key -> 'original' | 'translation' | 'both' | null
  let FNORIG={}; // paired original footnote map (same id under role: original)
  let CUR_ROLE=null;
  function inline(s){
    s=String(s);
    // <aside class="fn">…</aside> → 脚注按钮（正文内联脚注，本格式的主要脚注写法）
    s=s.replace(/<aside class="fn">([\s\S]*?)<\/aside>/g, (m, body)=>{
      let label='', inner=body.trim();
      const mm=/^\*\*\s*([0-9]+\s*[）)\]]|\^?[0-9a-zA-Z]{1,4}\s*[）)])\s*\*\*/.exec(inner);
      if(mm){ label=mm[1].replace(/\s+/g,''); inner=inner.slice(mm[0].length).trim(); }
      const k='a'+(++inline._f);
      FN[k]=inner; FNLABEL[k]=label.replace(/[）)]$/,''); FNROLE[k]=CUR_ROLE;
      return `<button class="fnref" data-fn="${k}" title="脚注">${FNLABEL[k]||'注'}</button>`;
    });
    // 版面页码标记 [S. 12]
    s=s.replace(/\[S\.\s*([0-9IVXLCivxlc]{1,6})\]/g,(m,n)=>`<span class="pgmark" title="原书页码">${n}</span>`);
    // 页内锚点链接 #ann-12
    s=s.replace(/\[([^\]]+)\]\(#([\w\-]+)\)/g,(m,t,id)=>`<a href="#${id}" class="jump" data-jump="${id}">${t}</a>`);
    // inline footnote ^[...]
    s=s.replace(/\^\[([^\]]*)\]/g,(m,t)=>{const k='inl'+(++inline._n);FN[k]=t;FNROLE[k]=CUR_ROLE;return `<button class="fnref" data-fn="${k}">${inline._n}</button>`;});
    // footnote refs [^id]
    s=s.replace(/\[\^([^\]]+)\]/g,(m,id)=>{
      const k=id.trim();
      const roleKey=(CUR_ROLE==='original' && (k in FNORIG)) ? ('orig:'+k) : k;
      if(!(k in FN) && !(k in FNORIG)) FN[k]='(缺注)';
      return `<button class="fnref" data-fn="${roleKey}">${fnLabel(k)}</button>`;
    });
    // page/citation markers [[p:12]] / [p:12] / [[¶12]]
    s=s.replace(/\[\[(?:p:|¶)(\d+)\]\]|\[(?:p:|¶)(\d+)\]/g,(m,a,b)=>`<button class="cite" data-cite="${a||b}">¶${a||b}</button>`);
    // links & images
    s=s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g,'<img alt="$1" src="$2">');
    s=s.replace(/\[([^\]]+)\]\(([^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
    for(const [re,rep] of INLINE_RULES) s=s.replace(re,rep);
    // 行内原文对照：{{译文|原文}} / {{译文｜原文}} → 译文在上、原文以极小字居中在下
    s=s.replace(/\{\{([^{}|｜\n]+?)[|｜]([^{}\n]+?)\}\}/g,(m,zh,de)=>`<ruby class="ryan"><rb>${zh}</rb><rt>${de}</rt></ruby>`);
    s=s.replace(/--/g,'—');
    return s;
  }
  inline._n=0; inline._f=0;
  function fnLabel(k){const m=/^(\d+)$/.exec(k);return m?m[1]:k;}
  function splitFootnotes(text){
    // collect [^id]: ... definitions, tracking <!-- role: original|translation --> and optional {orig} / {trans} tags
    const out=[];
    const lines=text.replace(/\r/g,'').split('\n');
    const fn={}, fnRole={}, fnOrig={}; let cur=null, curRole=null, curIsOrig=false;
    for(const line of lines){
      const rm=/^<!--\s*role\s*:\s*([a-zA-Z_]+)\s*-->\s*$/.exec(line);
      if(rm){ cur=null; curRole=rm[1].toLowerCase(); out.push(line); continue; }
      if(/^<!--\s*\/role\s*-->\s*$/.test(line)){ cur=null; curRole=null; out.push(line); continue; }
      const m=/^\[\^([^\]]+)\]:\s*(.*)$/.exec(line);
      if(m){
        const id=m[1].trim();
        let body=m[2].trim();
        let role=curRole;
        const tm=/^\s*\{(orig|original|trans|translation)\}\s*/i.exec(body);
        if(tm){
          const tag=tm[1].toLowerCase();
          role=(tag==='orig'||tag==='original')?'original':'translation';
          body=body.slice(tm[0].length);
        } else if(/-orig$/i.test(id)){
          role='original';
        }
        cur=id;
        if(role==='original'){
          curIsOrig=true;
          const baseId=id.replace(/-orig$/i,'');
          fnOrig[baseId]=body;
          if(!(id in fn) && baseId!==id){ /* paired via baseId */ }
          else if(!(id in fn)){ fnRole[id]='original'; }
        } else {
          curIsOrig=false;
          fn[id]=body;
          fnRole[id]=role||'translation';
        }
        continue;
      }
      if(cur && /^(\s{2,}|\t)\S/.test(line)){
        if(curIsOrig){ const baseId=cur.replace(/-orig$/i,''); fnOrig[baseId]+=' '+line.trim(); }
        else { fn[cur]+=' '+line.trim(); }
        continue;
      }
      cur=null; curIsOrig=false; out.push(line);
    }
    return {text:out.join('\n'), fn, fnRole, fnOrig};
  }
  function parse(mdText){
    const {text,fn,fnRole,fnOrig}=splitFootnotes(mdText);
    FN=Object.assign({},fn); FNLABEL={}; FNROLE=Object.assign({},fnRole); FNORIG=Object.assign({},fnOrig);
    inline._n=0; inline._f=0; CUR_ROLE=null;
    let title='', blocks=[]; const lines=text.split('\n');
    let i=0, para=[]; let bufId=0;
    const flush=()=>{
      if(!para.length)return;
      let raw=para.join(' ').trim(); para=[];
      if(!raw)return;
      let oid=null; const im=/\s*\{#([\w.\-]+)\}\s*$/.exec(raw);
      if(im){ oid=im[1]; raw=raw.slice(0,im.index).trim(); }
      const b={k:'p', html:inline(raw), raw, src:raw, role:CUR_ROLE};
      if(oid) b.oid=oid;
      blocks.push(b);
    };
    function heading(lvl,txt){
      let anchor=null;
      const am=/<a id="([^"]+)"><\/a>\s*$/.exec(txt);
      if(am){ anchor=am[1]; txt=txt.slice(0,am.index); }
      const pm=/\s*\{#([\w-]+)\}\s*$/.exec(txt);
      if(pm){ anchor=anchor||pm[1]; txt=txt.slice(0,pm.index); }
      const t=txt.replace(/\s*\[\[p:\d+\]\]\s*$/,'').trim();
      const hb={k:'h', level:lvl, html:inline(t), raw:t, src:'#'.repeat(lvl)+' '+txt.trim()};
      if(anchor) hb.anchor=anchor;
      hb.role=CUR_ROLE;
      blocks.push(hb);
    }
    let pendingAnchor=null;
    let pendingFor=null;
    while(i<lines.length){
      const line=lines[i];
      const rm=/^<!--\s*role\s*:\s*([a-zA-Z_]+)\s*-->\s*$/.exec(line);
      if(rm){ flush(); CUR_ROLE=rm[1].toLowerCase(); i++; continue; }
      if(/^<!--\s*\/role\s*-->\s*$/.test(line)){ flush(); CUR_ROLE=null; i++; continue; }
      const fm=/^<!--\s*for\s*:\s*#?([\w.\-]+)\s*-->\s*$/.exec(line);
      if(fm){ flush(); pendingFor=fm[1]; i++; continue; }
      if(/^<a id="[\w-]+"([^>]*)><\/a>\s*$/.test(line)){
        flush();
        const am=/^<a id="([^"]+)"([^>]*)><\/a>\s*$/.exec(line.trim());
        pendingAnchor=am?am[1]:/id="([^"]+)"/.exec(line)[1];
        const dm=am?/data-for="([^"]+)"/.exec(am[2]||''):null;
        if(dm) pendingFor=dm[1];
        i++; continue;
      }
      if(/^\s*$/.test(line)){flush();i++;continue;}
      if(/^```/.test(line)){ // code fence
        flush(); let code=[]; i++; while(i<lines.length && !/^```/.test(lines[i])){code.push(lines[i]);i++;} i++;
        blocks.push({k:'code', html:`<pre><code>${esc(code.join('\n'))}</code></pre>`, raw:code.join('\n'), src:'```\n'+code.join('\n')+'\n```'}); continue;
      }
      if(/^#{1,6}\s+/.test(line)){
        flush(); const m=/^(#{1,6})\s+(.*)$/.exec(line); heading(m[1].length,m[2]); blocks[blocks.length-1].src=line; i++; continue;
      }
      if(/^(---|\*\*\*|___)\s*$/.test(line)){
        // table separator check below; else hr
        flush(); blocks.push({k:'hr', src:line}); i++; continue;
      }
      if(/^\s*\|.*\|\s*$/.test(line) && /^\s*\|[\s:\-|]+\|\s*$/.test(lines[i+1]||'')){
        flush(); const tbl=[]; while(i<lines.length && /^\s*\|.*\|\s*$/.test(lines[i])){tbl.push(lines[i]);i++;}
        blocks.push({k:'html', html:parseTable(tbl), raw:tbl.join('\n'), src:tbl.join('\n')}); continue;
      }
      if(/^>\s?/.test(line)){
        flush(); const q=[]; while(i<lines.length && /^>\s?/.test(lines[i])){q.push(lines[i].replace(/^>\s?/,''));i++;}
        const head=/^\*\*\s*\[?笺注\s*([0-9]+)\s*(?:[·・]([^\]]*))?\]?\s*(.+?)\s*\*\*\s*$/.exec(q[0]||'')
                || /^\[!scholia\]\s*#?([0-9]+)\s*(?:[·・|]([^\n]*?))?(?:[·・|]\s*(.*))?$/.exec(q[0]||'');
        if(head){
          const num=head[1], tags=(head[2]||'').split(/[·・]/).map(x=>x.trim()).filter(Boolean), title=head[3].trim();
          const rest=q.slice(1);
          const secs=[]; let cur=null;
          for(const ln of rest){
            if(!ln.trim()) continue;
            const sm=/^\*{0,2}\s*【([^】]+)】\s*\*{0,2}\s*[:：]?\s*(.*)$/.exec(ln) || /^\*\*([^*]{2,14})\*\*\s*[:：]?\s*(.*)$/.exec(ln);
            if(sm){ cur={label:sm[1].trim(), lines:[sm[2]||'']}; secs.push(cur); }
            else if(cur){ cur.lines.push(ln); }
            else { cur={label:'', lines:[ln]}; secs.push(cur); }
          }
          const b={k:'ann', num, tags, title, raw:q.join(' '),
                   sections:secs.map(x=>({label:x.label, html:inline(x.lines.join(' '))})),
                   html:'', src:q.map(x=>'> '+x).join('\n')};
          if(pendingAnchor){ b.anchor=pendingAnchor; pendingAnchor=null; }
          if(pendingFor){ b.for=pendingFor; pendingFor=null; }
          blocks.push(b); continue;
        }
        const qb={k:'quote', html:q.map(x=>`<p>${inline(x)}</p>`).join(''), raw:q.join(' '), src:q.map(x=>'> '+x).join('\n')};
        if(pendingAnchor){ qb.anchor=pendingAnchor; pendingAnchor=null; }
        blocks.push(qb); continue;
      }
      if(/^\s*([-*+]|\d+\.)\s+/.test(line)){
        flush(); const ordered=/^\s*\d+\.\s+/.test(line); const items=[]; const srcs=[]; 
        while(i<lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])){
          srcs.push(lines[i]); let t=lines[i].replace(/^\s*([-*+]|\d+\.)\s+/,''); i++;
          while(i<lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i])){t+=' '+lines[i].trim();i++;}
          items.push(`<li>${inline(t)}</li>`);
        }
        blocks.push({k:'list', html:`<${ordered?'ol':'ul'}>${items.join('')}</${ordered?'ol':'ul'}>`, raw:items.join(' '), src:srcs.join('\n')}); continue;
      }
      if(/^\s*<div|<section|<\/?table|<\/?figure/i.test(line)){ flush(); blocks.push({k:'html',html:line,raw:line,src:line}); i++; continue; }
      para.push(line.trim()); i++;
    }
    flush();
    return {blocks, fn:FN, fnLabel:FNLABEL, fnRole:FNROLE, fnOrig:FNORIG, rawFn:fn};
  }
  return {parse, inline};
})();
