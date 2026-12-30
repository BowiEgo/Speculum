/* ============ 段下原地夹批（Scholia）：段落级 + 划词级 ============ */
const COLORS={amber:'暖金',cinnabar:'朱砂',indigo:'黛青'};
const KINDS=['划线','夹批','想法','摘录','疑问','假说','反例'];
let SCOL=[]; // current book scholia (reference into S.scholia[bookId])

function curScholia(){ const id=S.cur.meta.id; if(!S.scholia[id])S.scholia[id]=[]; SCOL=S.scholia[id]; return SCOL; }

function renderScholiaAll(){
  curScholia();
  R.paraEl.forEach((pel,pid)=>{ renderGutter(pid); });
  R.selEl.forEach((pel,pid)=>{ renderGutter(pid); });
}
function renderGutter(pid){
  const pel=R.paraEl.get(pid)||R.selEl.get(pid); if(!pel)return;
  const gut=pel.querySelector('.gutter'); if(!gut)return; gut.innerHTML='';
  const list=SCOL.filter(s=>s.pid===pid).sort((a,b)=>a.ts-b.ts);
  if(!list.length){ applyMarks(pid); return; }
  const chips=el('div',{class:'row wrap'});
  list.forEach((s,i)=>{
    const c=el('button',{class:'gchip','data-color':s.color||'amber'},`<span class="sw"></span>${i+1}·${s.kind}${s.collapsed?' ▸':' ▾'}`);
    c.onclick=()=>{ s.collapsed=!s.collapsed; saveScholia(); renderGutter(pid); };
    chips.appendChild(c);
  });
  const allBtn=el('button',{class:'gchip'},'全部折叠');
  allBtn.onclick=()=>{ const anyOpen=list.some(s=>!s.collapsed); list.forEach(s=>s.collapsed=anyOpen); saveScholia(); renderGutter(pid); };
  chips.appendChild(allBtn);
  gut.appendChild(chips);
  list.forEach((s,i)=>{
    const bare = !s.text;                    // 纯划线：只显示一个小 chip + 引文，不占整卡
    if(bare){
      const chip=el('button',{class:'gchip bare','data-color':s.color||'amber'},`<span class="sw"></span>划线${s.quote?'：「'+clip(s.quote,18)+'」':''}`);
      chip.title='点击写想法'; chip.onclick=()=>editScholia(s,null);
      gut.appendChild(chip);
      return;
    }
    const card=el('div',{class:'schol'+(s.collapsed?' collapsed':''),'data-color':s.color||'amber','data-id':s.id});
    card.innerHTML=`<div class="sh"><span class="k"><span class="chip-idx">${i+1}</span>${esc(s.kind)}</span>
      <span>${fmtDate(s.ts)}</span><span class="grow"></span>${s.anchor?`<span class="badge note">段级</span>`:''}<span class="badge evi">个人笔记</span></div>
      ${s.quote?`<blockquote class="q">${esc(clip(s.quote,160))}</blockquote>`:''}
      <div class="body"><p>${esc(s.text||'（空）').replace(/\n/g,'</p><p>')}</p></div>
      <div class="acts"><button data-act="edit">编辑</button><button data-act="quote" class="danger">删除</button></div>`;
    card.querySelector('[data-act=edit]').onclick=()=>editScholia(s,card);
    card.querySelector('[data-act=quote]').onclick=()=>{ if(confirm('删除这条夹批？')){ SCOL.splice(SCOL.indexOf(s),1); saveScholia(); renderScholiaAll(); renderNotesPanel(); } };
    gut.appendChild(card);
  });
  applyMarks(pid);
}
function s__marks(pid){ return SCOL.some(s=>s.pid===pid && s.start>=0); }

/* --- 划词高亮：把引文在段落文本中包 <mark> --- */
function markPartsForPid(pid){
  const out=[];
  for(const s of SCOL){
    if(s.parts && s.parts.length){
      for(const p of s.parts) if(p.pid===pid && p.start>=0 && p.end>p.start) out.push({s,start:p.start,end:p.end});
    } else if(s.pid===pid && s.start>=0 && s.end>s.start) out.push({s,start:s.start,end:s.end});
  }
  return out;
}
function applyMarks(pid){
  const pel=R.paraEl.get(pid)||R.selEl.get(pid); if(!pel)return;
  const cont=pel.querySelector('.stext, .ptext'); if(!cont)return;
  // reset previous marks
  cont.querySelectorAll('mark.mark').forEach(m=>{const p=m.parentNode;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m);p.normalize&&p.normalize();});
  markPartsForPid(pid).forEach(({s,start,end})=>wrapRange(cont,start,end,{'data-id':s.id,'class':'mark c-'+(s.color||'amber')}));
  cont.querySelectorAll('mark.mark').forEach(m=>{ m.onclick=e=>{ e.stopPropagation(); openHlBar(m); }; });
}
function textNodes(el){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);const out=[];let n;while(n=w.nextNode())out.push(n);return out;}
function wrapRange(cont,start,end,attrs){
  let pos=0; const tns=textNodes(cont);
  for(const tn of tns){
    const len=tn.nodeValue.length, s=Math.max(start,pos), e=Math.min(end,pos+len);
    if(s<e){
      const node=tn.splitText(s-pos); node.splitText(e-s);
      const m=el('mark',attrs); node.parentNode.replaceChild(m,node); m.appendChild(node);
    }
    pos+=len;
  }
}

/* --- 选区 → 工具条 --- */
let selInfo=null;
function getSelectionInfo(){
  const sel=getSelection(); if(!sel||sel.isCollapsed)return null;
  const range=sel.getRangeAt(0);
  const parts=[];
  const blocks=[...document.querySelectorAll('#stage .selblock, #fnpop.selblock')];
  for(const pel of blocks){
    const cont=pel.querySelector('.stext, .ptext'); if(!cont) continue;
    if(!range.intersectsNode(cont)) continue;
    const pid=pel.dataset.pid; if(!pid) continue;
    let start=0, end=cont.textContent.length;
    const a=range.startContainer, b=range.endContainer;
    if(cont.contains(a)){
      const pre=range.cloneRange(); pre.selectNodeContents(cont); pre.setEnd(a,range.startOffset);
      start=pre.toString().length;
    }
    if(cont.contains(b)){
      const pre=range.cloneRange(); pre.selectNodeContents(cont); pre.setEnd(b,range.endOffset);
      end=pre.toString().length;
    }
    if(end>start){
      const q=cont.textContent.slice(start,end);
      if(q.length) parts.push({pid,start,end,quote:q});
    }
  }
  if(!parts.length){
    const q=sel.toString();
    if(!q.trim()) return null;
    return {fallback:true,pid:null,start:-1,end:-1,quote:q,parts:[]};
  }
  const quote=sel.toString()||parts.map(p=>p.quote).join('');
  if(parts.length===1){ const p=parts[0]; return {pid:p.pid,start:p.start,end:p.end,quote,parts}; }
  return {multi:true,pid:parts[0].pid,start:parts[0].start,end:parts[0].end,quote,parts};
}
function showSelTool(){
  const info=getSelectionInfo(); const t=$('#seltool');
  if(!info){t.classList.remove('on');selInfo=null;return;}
  selInfo=info;
  const sel=getSelection(); const range=sel.getRangeAt(0);
  const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
  const first=rects[0]||range.getBoundingClientRect();
  const last=rects[rects.length-1]||first;
  t.classList.add('on');
  const tw=t.offsetWidth, th=t.offsetHeight;
  const vw=window.innerWidth, vh=window.innerHeight, M=8, GAP=10;
  let below=false;
  let top=first.top - th - GAP;
  let anchor=first;
  if(top<M){ top=last.bottom + GAP; below=true; anchor=last; }
  if(top+th>vh-M){ top=Math.max(M, vh-th-M); }
  const center=anchor.left+anchor.width/2;
  const left=Math.max(M, Math.min(vw-tw-M, center - tw/2));
  t.style.left=Math.round(left)+'px';
  t.style.top=Math.round(top)+'px';
  t.style.setProperty('--arrow-x', Math.round(Math.max(14, Math.min(tw-14, center-left)))+'px');
  t.classList.toggle('below', below);
}
function bindScholia(){
  document.addEventListener('mouseup',()=>setTimeout(showSelTool,10));
  document.addEventListener('pointerup',()=>setTimeout(showSelTool,10));
  document.addEventListener('contextmenu',e=>{ if(e.target.closest('.stext,.ptext')) e.preventDefault(); });
  document.addEventListener('selectionchange',()=>{const s=getSelection(); if(!s||s.isCollapsed){$('#seltool').classList.remove('on');return;}
    clearTimeout(window._selT); window._selT=setTimeout(()=>{ if(getSelectionInfo())showSelTool(); },120);});
  // 微信读书式：点颜色 = 直接划线（可不写想法）
  $$('#seltool [data-color]').forEach(b=>b.onclick=()=>{
    const info=selInfo||getSelectionInfo(); $('#seltool').classList.remove('on');
    if(info && info.fallback){ toast('该区域仅支持复制'); return; }
    getSelection().removeAllRanges();
    if(info) addHighlightOnly(info, b.dataset.color);
  });
  $('#tool-note').onclick=()=>{ const info=selInfo||getSelectionInfo(); $('#seltool').classList.remove('on');
    if(info && info.fallback){ toast('该区域仅支持复制'); return; }
    getSelection().removeAllRanges();
    if(info) openEditor({pid:info.pid,start:info.start,end:info.end,quote:info.quote,parts:info.multi?info.parts:undefined,color:'amber',kind:'想法',text:''}); };
  $('#tool-copy').onclick=()=>{ const info=selInfo||getSelectionInfo(); $('#seltool').classList.remove('on');
    if(info) copyText(info.quote).then(ok=>toast(ok?'已复制':'复制失败')); };
  $('#tool-para').onclick=()=>{ const info=selInfo||getSelectionInfo(); $('#seltool').classList.remove('on');
    if(info && info.fallback){ toast('该区域仅支持复制'); return; }
    getSelection().removeAllRanges();
    if(info) openEditor({pid:info.pid,start:-1,end:-1,quote:info.quote,parts:info.multi?info.parts:undefined,color:'amber',kind:'夹批',text:''}); };
  bindHighlightBar();
}

/* --- 只划线、不留笔记；点划线可补写想法 / 换色 / 撤销 --- */
function addHighlightOnly(info,color){
  const note={id:uid('s'),pid:info.pid,start:info.start,end:info.end,quote:info.quote,
    color:color||'amber',kind:'划线',text:'',ts:now(),collapsed:true};
  if(info.multi && info.parts) note.parts=info.parts;
  curScholia().push(note);
  saveScholia(); renderGutter(info.pid); renderScholiaAll(); renderNotesPanel(); toast('已划线 · 点击可写想法');
}
let HL=null; // 当前操作的划线
function openHlBar(markEl){
  const id=markEl.dataset.id; const s=SCOL.find(x=>x.id===id); if(!s)return;
  HL=s; const bar=$('#hlbar'); bar.classList.add('on');
  const r=markEl.getBoundingClientRect();
  bar.style.left=Math.max(8,Math.min(window.innerWidth-220, r.left+scrollX))+'px';
  bar.style.top=(r.bottom+scrollY+8)+'px';
}
function closeHlBar(){ $('#hlbar').classList.remove('on'); HL=null; }
function bindHighlightBar(){
  $('#hl-note').onclick=()=>{ if(!HL)return; const s=HL; closeHlBar(); openEditor(Object.assign(s,{kind:s.kind==='划线'?'想法':s.kind})); };
  $$('#hlbar [data-hlcolor]').forEach(b=>b.onclick=()=>{ if(!HL)return; HL.color=b.dataset.hlcolor; saveScholia(); renderGutter(HL.pid); renderNotesPanel(); closeHlBar(); toast('已换色'); });
  $('#hl-copy').onclick=()=>{ if(HL) copyText(HL.quote||HL.text||'').then(ok=>toast(ok?'已复制':'复制失败')); closeHlBar(); };
  $('#hl-del').onclick=()=>{ if(!HL)return; const s=HL; closeHlBar();
    SCOL.splice(SCOL.indexOf(s),1); saveScholia(); renderGutter(s.pid); renderScholiaAll(); renderNotesPanel(); toast('已撤销划线'); };
  document.addEventListener('mousedown',e=>{ if($('#hlbar').classList.contains('on') && !e.target.closest('#hlbar')) closeHlBar(); },true);
}

/* --- 编辑弹窗（含 IME 保护与未保存二次确认） --- */
let editing=null, dirty=false, composing=false;
function openEditor(data){
  editing=data; dirty=false; composing=false;
  const kind=(!data.kind||data.kind==='划线')?'想法':data.kind;
  $('#ed-title').textContent=(data.id?'修订':'新建')+' · '+kind;
  $('#ed-quote').textContent=data.quote?('「'+clip(data.quote,120)+'」'):'（段级夹批）';
  $('#ed-text').value=data.text||'';
  $$('#ed-kinds button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===kind));
  $$('#ed-colors button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.color===(data.color||'amber')));
  $('#editor').classList.add('on'); setTimeout(()=>$('#ed-text').focus(),40);
}
function closeEditor(force){
  if(!force && dirty && $('#ed-text').value.trim() && !confirm('有未保存内容，按 Esc 会放弃。确定关闭？'))return;
  $('#editor').classList.remove('on'); editing=null; dirty=false;
}
function saveEditor(){
  if(!editing)return;
  const text=$('#ed-text').value.trim();
  if(!text){toast('夹批内容不能为空');return;}
  const kind=$$('#ed-kinds button').find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.kind||'夹批';
  const color=$$('#ed-colors button').find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.color||'amber';
  if(editing.id){ Object.assign(editing,{text,kind,color,ts:now(),collapsed:false}); }
  else { const note={id:uid('s'),pid:editing.pid,start:editing.start,end:editing.end,quote:editing.quote,
        color,kind,text,ts:now(),collapsed:false}; if(editing.parts) note.parts=editing.parts; curScholia().push(note); }
  saveScholia(); closeEditor(true); renderGutter(editing?editing.pid:R.paraIndex[0]); renderScholiaAll(); renderNotesPanel(); toast('已保存');
}
function editScholia(s,card){ openEditor(s); dirty=false; }
function bindEditor(){
  $('#ed-text').addEventListener('input',()=>dirty=true);
  $('#ed-text').addEventListener('compositionstart',()=>composing=true);
  $('#ed-text').addEventListener('compositionend',()=>composing=false);
  $$('#ed-kinds button').forEach(b=>b.onclick=()=>{$$('#ed-kinds button').forEach(x=>x.setAttribute('aria-pressed',x===b));dirty=true;});
  $$('#ed-colors button').forEach(b=>b.onclick=()=>{$$('#ed-colors button').forEach(x=>x.setAttribute('aria-pressed',x===b));dirty=true;});
  $('#ed-cancel').onclick=()=>closeEditor();
  $('#ed-save').onclick=saveEditor;
  $('#editor').addEventListener('mousedown',e=>{ if(e.target.id==='editor')closeEditor(); });
}

/* --- 全书笔记面板 --- */
function renderNotesPanel(){
  const box=$('#notesBox'); if(!box||!S.cur)return;
  curScholia();
  const q=(($('#noteFilter')?.value)||'').trim().toLowerCase();
  const list=SCOL.filter(s=>!q || (s.text||'').toLowerCase().includes(q) || (s.quote||'').toLowerCase().includes(q));
  if(!list.length){ box.innerHTML='<div class="muted small">还没有夹批。在正文里划词，或点击段落下方的「段落夹批」。</div>'; return; }
  box.innerHTML='';
  list.slice().reverse().forEach(s=>{
    const it=el('div',{class:'note-item'});
    it.innerHTML=`<div class="nh"><span class="chip-idx">${KINDS.includes(s.kind)?s.kind[0]:'记'}</span>${esc(s.kind)} · ${fmtDate(s.ts)} · ¶${esc(s.pid.replace(/^p/,''))}</div>
      ${s.quote?`<blockquote>${esc(clip(s.quote,110))}</blockquote>`:''}
      <div>${esc(clip(s.text,160))}</div>`;
    it.onclick=()=>{ const pel=R.paraEl.get(s.pid)||R.selEl.get(s.pid); if(pel){ pel.scrollIntoView({block:'center',behavior:'auto'}); pel.classList.remove('flash');void pel.offsetWidth;pel.classList.add('flash'); } };
    box.appendChild(it);
  });
}

/* ============ 导出：把夹批作为「用户笔记」写回 Markdown ============ */
function noteQuoteBlock(s){
  const cn={amber:'暖金',cinnabar:'朱砂',indigo:'黛青'}[s.color||'amber']||'暖金';
  const head=`> **用户笔记｜${s.kind}｜${cn}${s.start>=0?'｜划词':''}**`;
  const out=[head];
  if(s.quote) out.push(`> 「${s.quote.replace(/\s+/g,' ').trim()}」`);
  (s.text||'').split('\n').forEach(l=>out.push('> '+l));
  return out.join('\n');
}
function annotatedMd(parsed, fnMap){
  curScholia();
  const byPid=new Map();
  SCOL.forEach(s=>{ if(!byPid.has(s.pid))byPid.set(s.pid,[]); byPid.get(s.pid).push(s); });
  byPid.forEach(arr=>arr.sort((a,b)=>a.ts-b.ts));
  const out=[];
  parsed.blocks.forEach(b=>{
    const src=b.src!=null?b.src:(b.raw||'');
    let chunk=src;
    if(b.pid && byPid.has(b.pid)){
      chunk += '\n\n' + byPid.get(b.pid).map(noteQuoteBlock).join('\n\n');
    }
    if(chunk.trim()) out.push(chunk);
  });
  const keys=Object.keys(fnMap||{});
  if(keys.length){ out.push(keys.map(k=>`[^${k}]: ${fnMap[k]}`).join('\n')); }
  return out.join('\n\n')+'\n';
}
function exportAnnotatedMd(){
  if(!S.cur)return;
  const v=currentVersion();
  const md=annotatedMd(v.parsed, v.parsed.fn);
  const name=S.cur.meta.title.replace(/\s+/g,'_')+(v.id==='main'?'':'_'+v.title.replace(/\s+/g,'_'))+'-带笔记.md';
  download(name, md); toast('已导出带笔记的 Markdown');
}
