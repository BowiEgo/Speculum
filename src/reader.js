/* ============ reader: render, toc, search, settings, fn, citations ============ */
const R={paraEl:new Map(), selEl:new Map(), paraIndex:[], curSec:-1, stack:[], origOpen:new Set()};

function setBi(mode){ S.settings.bi=mode; saveSettings(); if(S.cur) renderBook(); }

const ALL_THEMES=['paper','white','sepia','green','rose','mist','sand','dusk','umber','dark','night'];
const DARK_THEMES=['dusk','umber','dark','night'];
const THEME_BG={paper:'#fbf9f4',white:'#ffffff',sepia:'#faf4e5',green:'#e9f4ea',rose:'#fdeeee',mist:'#dce5ea',sand:'#e8dfd0',dusk:'#23272e',umber:'#2a2520',dark:'#0c1727',night:'#000000'};
function effectiveTheme(){
  const s=S.settings;
  if(ALL_THEMES.includes(s.theme)) return s.theme;
  return 'paper';
}
function applySettings(){
  const s=S.settings;
  if(!ALL_THEMES.includes(s.theme)) s.theme='paper';
  const th=effectiveTheme();
  const isDark=DARK_THEMES.includes(th);
  document.documentElement.dataset.theme=th;
  document.documentElement.style.colorScheme=isDark?'dark':'light';   // 阻止浏览器/WebView 自作主张反色
  try{ window.Android && window.Android.setTheme && window.Android.setTheme(THEME_BG[th]||'#fbf9f4', isDark); }catch(e){}
  const r=document.documentElement.style;
  r.setProperty('--guide-size', Math.max(14, Math.min(30, Number(s.fs)||17))+'px');
  r.setProperty('--guide-leading', String(s.lh||1.88));
  document.body.classList.toggle('wide', s.wrap==='full');
  document.body.classList.toggle('immersive', !!s.immersive);
  document.body.classList.toggle('nonums', !s.showNums);
  document.body.classList.toggle('noruby', s.showRuby===false);
  document.body.classList.toggle('norubyfit', s.rubyFit===false);
  $$('#set-theme button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.theme===th));
  $$('#set-wrap button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.wrap===s.wrap));
  $$('#set-lh button').forEach(b=>b.setAttribute('aria-pressed', Number(b.dataset.lh)===Number(s.lh)));
  const rv=$('#set-ruby'); if(rv) rv.setAttribute('aria-pressed',s.showRuby!==false);
  const rf=$('#set-ruby-fit'); if(rf) rf.setAttribute('aria-pressed',s.rubyFit!==false);
  const nv=$('#set-nums'); if(nv) nv.setAttribute('aria-pressed',!!s.showNums);
  const fv=$('#fsVal'); if(fv) fv.textContent=String(s.fs);
  saveSettings();
}
function setPalette(name){
  if(ALL_THEMES.includes(name)) S.settings.theme=name;
  applySettings();
}

function currentVersion(){ const c=S.cur; if(!c)return null; return {id:'main',title:'主版本',parsed:c.parsed}; }

function makeAnnCard(b, mounted){
  const selPid=b.anchor||('ann-'+b.num);
  const box=el('aside',{class:'anncard collapsed selblock'+(mounted?' mounted':''),id:b.anchor||('ann-'+b.num),'data-num':b.num,'data-pid':selPid});
  if(b.for) box.dataset.for=b.for;
  const tags=(b.tags||[]).map(t=>`<span class="anntag">${esc(t)}</span>`).join('');
  box.innerHTML=`<div class="annh" role="button" tabindex="0" aria-expanded="false">
      <div class="annh-top"><div class="annh-tags"><span class="annno">笺注 ${esc(b.num)}</span>${tags}</div><span class="annfold" aria-hidden="true">+</span></div>
      <div class="anntitle">${MD.inline(b.title)}</div>
    </div>
    <div class="annbody stext">${b.sections.map(sec=>`<div class="annsec">${sec.label?`<span class="annlab">${esc(sec.label)}</span>`:''}<div class="anntext">${sec.html}</div></div>`).join('')}</div>
    <div class="gutter"></div>`;
  const hdr=box.querySelector('.annh');
  const foldMark=box.querySelector('.annfold');
  const toggleAnn=e=>{
    if(e && e.target && e.target.closest('a')) return;
    const sel=getSelection(); if(sel && !sel.isCollapsed) return;
    if(e) e.stopPropagation();
    const collapsed=box.classList.toggle('collapsed');
    foldMark.textContent=collapsed?'+':'−';
    hdr.setAttribute('aria-expanded',String(!collapsed));
  };
  hdr.addEventListener('click', toggleAnn);
  hdr.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggleAnn(e); } });
  R.selEl.set(selPid, box);
  return box;
}

function renderBook(){
  const c=S.cur; if(!c)return;
  const v=currentVersion(); const p=v.parsed;
  if($('#fnpop').classList.contains('on')) hideFnPop();
  R.paraEl.clear(); R.selEl.clear(); R.paraIndex=[]; R.curSec=-1;
  const stage=$('#stage'); stage.innerHTML=''; const doc=el('div',{class:'doc'});
  stage.appendChild(doc);
  let hIdx=0, pnum=0;
  const BI=!!p.bilingual, BIMODE=S.settings.bi||'both';
  const biSeg=$('#biSeg'); if(biSeg) biSeg.classList.toggle('hide',!BI);
  $$('#biSeg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.bi===BIMODE));

  // 依据 for / data-for 把笺注挂载到对应段落正下方（跨原文/译文共享 id）
  const visible=p.blocks.filter(b=>{
    if(b.k==='ann' && b.for) return true;
    if(b.role==='original' && BI && BIMODE!=='orig') return false;
    if(b.role!=='original' && BI && BIMODE==='orig') return false;
    return true;
  });
  const targetKeys=new Set();
  for(const b of visible){
    if(b.k==='h'){ if(b.anchor) targetKeys.add(b.anchor); continue; }
    if(b.k==='ann'||b.k==='hr') continue;
    if(b.oid) targetKeys.add(b.oid);
    if(b.pid) targetKeys.add(b.pid);
  }
  const mountedMap=new Map(), mountedSet=new Set();
  for(const b of visible){
    if(b.k==='ann' && b.for && targetKeys.has(b.for)){
      if(!mountedMap.has(b.for)) mountedMap.set(b.for,[]);
      mountedMap.get(b.for).push(b); mountedSet.add(b);
    }
  }
  const mountAfter=keys=>{
    const done=new Set();
    for(const k of keys){
      if(!k) continue;
      const arr=mountedMap.get(k); if(!arr) continue;
      for(const ann of arr){ if(done.has(ann)) continue; done.add(ann); doc.appendChild(makeAnnCard(ann,true)); }
    }
  };

  for(const b of visible){
    if(mountedSet.has(b)) continue;
    if(b.k==='h'){
      const hid=b.anchor||('h'+(hIdx++));
      const h=el('h'+Math.min(6,Math.max(1,b.level)),{class:'hblock',id:hid},MD.inline(b.raw));
      h.dataset.level=b.level; h.dataset.title=b.raw; if(b.anchor) h.dataset.anchor=b.anchor; doc.appendChild(h);
      mountAfter([b.anchor]);
    } else if(b.k==='hr'){ doc.appendChild(el('hr')); }
    else if(b.k==='ann'){
      doc.appendChild(makeAnnCard(b,false));
    }
    else {
      const pid=b.pid||('x'+(pnum++));
      const w=el('div',{class:'para selblock','data-pid':pid,id:pid});
      const num=el('span',{class:'pnum'},String(pnum).replace(/^0+$/,'')||'1');
      num.textContent=String(++pnum===0?'':pnum);
      const txt=el('span',{class:'ptext stext'}, b.html||'');
      const gut=el('div',{class:'gutter'});
      w.appendChild(num); w.appendChild(txt);
      if(BI && BIMODE==='both' && b.role!=='original' && b.oid){
        const o=p.origById.get(b.oid);
        const open=R.origOpen.has(b.oid);
        const ob=el('button',{class:'origbtn'+(o?'':' missing'),'aria-expanded':String(open)},
          (o? (open?'原文 ▾':'原文 ▸') : '原文缺'));
        const makeOrigEl=ov=>{
          const selPid='orig-'+b.oid;
          const od=el('div',{class:'orig selblock','data-pid':selPid});
          od.dataset.oid=b.oid;
          const st=el('div',{class:'origtext stext'}, ov.html);
          od.appendChild(st);
          const rawText=st.textContent||'';
          const cp=el('button',{class:'origcopy','title':'复制原文'},'复制');
          cp.onclick=e=>{ e.stopPropagation(); copyText(rawText).then(ok=>toast(ok?'已复制原文':'复制失败')); };
          od.appendChild(cp);
          od.appendChild(el('div',{class:'gutter'}));
          R.selEl.set(selPid, od);
          return od;
        };
        ob.onclick=e=>{ e.stopPropagation(); if(!o)return;
          const ex=w.querySelector('.orig');
          if(ex){ R.selEl.delete('orig-'+b.oid); ex.remove(); R.origOpen.delete(b.oid); ob.textContent='原文 ▸'; ob.setAttribute('aria-expanded','false'); }
          else{ const od=makeOrigEl(o); ob.after(od);
                R.origOpen.add(b.oid); ob.textContent='原文 ▾'; ob.setAttribute('aria-expanded','true'); }
        };
        w.appendChild(ob);
        if(o && open){ const od=makeOrigEl(o); ob.after(od); }
      }
      w.appendChild(gut);
      if(b.k!=='p' && b.k!=='html'){ txt.classList.add('blk-'+b.k); }
      doc.appendChild(w);
      R.paraEl.set(pid,w); R.paraIndex.push(pid);
      b._el=w;
      mountAfter([b.oid,b.pid]);
    }
  }
  renderFootnotes(p);
  renderScholiaAll();
  bindInline();
  buildTOC(p);
  restorePos();
  requestAnimationFrame(()=>updateProgressBar());
}

function renderFootnotes(p){
  const BI=!!p.bilingual, BIMODE=S.settings.bi||'both';
  const fn=p.fn||{}, fnOrig=p.fnOrig||{};
  const allKeys=[];
  const seen=new Set();
  for(const k of Object.keys(fn)){ if(k[0]==='a') continue; seen.add(k); allKeys.push(k); }
  for(const k of Object.keys(fnOrig)){ if(!seen.has(k)){ seen.add(k); allKeys.push(k); } }
  const items=[];
  for(const k of allKeys){
    const transTxt=fn[k], origTxt=fnOrig[k];
    if(BI && BIMODE==='orig'){
      if(origTxt!=null) items.push({k, html:`<div class="fn-orig-only">${MD.inline(origTxt)}</div>`});
    } else if(BI && BIMODE==='trans'){
      if(transTxt!=null) items.push({k, html:`<div>${MD.inline(transTxt)}</div>`});
    } else {
      let body='';
      if(transTxt!=null) body+=`<div>${MD.inline(transTxt)}</div>`;
      if(origTxt!=null) body+=`<div class="fn-orig">${MD.inline(origTxt)}</div>`;
      if(body) items.push({k, html:body});
    }
  }
  if(!items.length) return;
  const box=el('section',{class:'fnbox collapsed',id:'fnbox'});
  box.innerHTML=`<div class="fnhd" role="button" tabindex="0" aria-expanded="false">
      <span>脚注与尾注（${items.length}）</span><span class="fnfold" aria-hidden="true">+</span>
    </div><dl class="fndl"></dl>`;
  const dl=box.querySelector('.fndl');
  for(const it of items){
    const dt=el('dt',{id:'fn-'+it.k},esc(it.k));
    const pid='fn:'+it.k;
    const dd=el('dd',{class:'fnitem selblock','data-pid':pid});
    dd.appendChild(el('div',{class:'stext'},it.html));
    dd.appendChild(el('div',{class:'gutter'}));
    dl.appendChild(dt); dl.appendChild(dd);
    R.selEl.set(pid,dd);
  }
  const hdr=box.querySelector('.fnhd');
  const fold=box.querySelector('.fnfold');
  const toggleFn=e=>{
    if(e) e.stopPropagation();
    const collapsed=box.classList.toggle('collapsed');
    fold.textContent=collapsed?'+':'−';
    hdr.setAttribute('aria-expanded',String(!collapsed));
  };
  hdr.addEventListener('click', toggleFn);
  hdr.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggleFn(e); } });
  $('#stage').appendChild(box);
}

function bindInline(){
  $$('.fnref').forEach(b=>b.onclick=e=>{e.stopPropagation();showFn(b.dataset.fn,b);});
  $$('.cite').forEach(b=>b.onclick=()=>jumpCitation(b.dataset.cite));
  $$('a.jump').forEach(a=>a.onclick=e=>{ e.preventDefault(); const t=document.getElementById(a.dataset.jump); if(!t)return;
    hideFnPop();
    if(t.classList.contains('anncard') && t.classList.contains('collapsed')){
      t.classList.remove('collapsed');
      const fm=t.querySelector('.annfold'); if(fm) fm.textContent='−';
      const hd=t.querySelector('.annh'); if(hd) hd.setAttribute('aria-expanded','true');
    }
    t.scrollIntoView({block:'center',behavior:'auto'}); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); });
}
function hideFnPop(){
  const pop=$('#fnpop'); if(!pop)return;
  pop.classList.remove('on');
  if(pop._selPid){ R.selEl.delete(pop._selPid); pop._selPid=null; }
}
function showFn(key,anchor){
  const pop=$('#fnpop'); const p=currentVersion().parsed;
  if(pop._selPid){ R.selEl.delete(pop._selPid); pop._selPid=null; }
  const BI=!!p.bilingual, BIMODE=S.settings.bi||'both';
  const fn=p.fn||{}, fnOrig=p.fnOrig||{};
  let baseKey=key, forceOrig=false;
  if(key.startsWith('orig:')){ baseKey=key.slice(5); forceOrig=true; }
  const transTxt=fn[baseKey], origTxt=fnOrig[baseKey];
  let bodyHtml='';
  if(forceOrig || (BI && BIMODE==='orig')){
    const txt=origTxt!=null?origTxt:transTxt;
    if(txt==null) return;
    bodyHtml=`<div>${MD.inline(txt)}</div>`;
  } else if(BI && BIMODE==='trans'){
    const txt=transTxt!=null?transTxt:origTxt;
    if(txt==null) return;
    bodyHtml=`<div>${MD.inline(txt)}</div>`;
  } else {
    if(transTxt==null && origTxt==null) return;
    if(transTxt!=null) bodyHtml+=`<div>${MD.inline(transTxt)}</div>`;
    if(origTxt!=null) bodyHtml+=`<div class="fn-orig">${MD.inline(origTxt)}</div>`;
  }
  const lab=(p.fnLabel&&p.fnLabel[baseKey])||baseKey.replace(/^a/,'');
  const popPid='fnpop:'+baseKey;
  pop.classList.add('selblock');
  pop.dataset.pid=popPid;
  pop.innerHTML=`<div class="fnh"><span>脚注 ${esc(lab)}</span><button class="ghost" id="fnpop-close">✕</button></div><div class="fnbody stext">${bodyHtml}</div><div class="gutter"></div>`;
  pop.classList.add('on');
  pop._selPid=popPid;
  R.selEl.set(popPid,pop);
  renderGutter(popPid);
  const r=anchor.getBoundingClientRect();
  const pw=pop.offsetWidth, ph=pop.offsetHeight, vw=window.innerWidth, vh=window.innerHeight, M=8;
  let left=Math.max(M, Math.min(r.left-16, vw-pw-M));
  let top=r.bottom+8;
  if(top+ph>vh-M) top=Math.max(M, r.top-ph-8);          // 下方放不下就翻到上方
  pop.style.left=left+'px'; pop.style.top=top+'px';      // position:fixed
  $('#fnpop-close').onclick=()=>hideFnPop();
  // 滚动时收起（只在大幅滚动时，避免点击引起的微小滚动误关）
  if(pop._hd) window.removeEventListener('scroll',pop._hd);
  const y0=window.scrollY;
  pop._hd=()=>{ if(Math.abs(window.scrollY-y0)>32){ hideFnPop(); window.removeEventListener('scroll',pop._hd); pop._hd=null; } };
  window.addEventListener('scroll',pop._hd,{passive:true});
}
function jumpCitation(n){
  const target=R.paraEl.get('p'+n)||R.paraEl.get([...R.paraEl.keys()].find(k=>k.endsWith(String(n))));
  if(!target){ toast('未找到 ¶'+n); return; }
  R.stack.push({pid:target.dataset.pid,y:window.scrollY});
  showBackBar();
  target.scrollIntoView({block:'center',behavior:'auto'});
  target.classList.remove('flash'); void target.offsetWidth; target.classList.add('flash');
}
function showBackBar(){}
function hideBackBar(){}
function goBack(){
  const s=R.stack.pop(); if(!s){hideBackBar();return;}
  window.scrollTo({top:s.y,behavior:'auto'});
  const t=R.paraEl.get(s.pid); if(t){t.classList.remove('flash');void t.offsetWidth;t.classList.add('flash');}
  if(!R.stack.length)hideBackBar();
}

/* -------- TOC -------- */
function buildTOC(p){
  const box=$('#tocBox'); if(!box)return;
  box.innerHTML='<ol class="toc">'+p.toc.map(t=>{
    const lvl=Math.min(4,Math.max(1,t.level));
    return `<li class="l${lvl}" data-pid="${t.pid||''}" data-anchor="${esc(t.anchor||'')}"><a href="#${esc(t.anchor||t.pid||'')}">${esc(t.title)}</a></li>`;
  }).join('')+'</ol>';
  box.querySelectorAll('a').forEach(a=>a.onclick=e=>{
    e.preventDefault();
    const li=a.parentElement;
    const anc=li.dataset.anchor;
    const h=(anc&&document.getElementById(anc)) || $$('#stage .hblock').find(x=>x.dataset.title===a.textContent);
    if(h){ scrollToHeading(h); closeSide(); updateProgressBar(); return; }
    const id=li.dataset.pid; const t=id&&R.paraEl.get(id);
    if(t){ scrollToHeading(t); closeSide(); updateProgressBar(); }
  });
}

/* -------- search -------- */
let hits=[], hitI=-1, hitMarks=[];
function doSearch(q){
  clearSearch(); if(!q||q.length<2)return;
  const ql=q.toLowerCase(); const stage=$('#stage');
  const w=document.createTreeWalker(stage,NodeFilter.SHOW_TEXT,{acceptNode(n){
    if(!n.nodeValue.trim())return NodeFilter.FILTER_REJECT;
    if(n.parentElement.closest('button.ss'))return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;}});
  const nodes=[]; let n; while(n=w.nextNode())nodes.push(n);
  for(const node of nodes){
    const t=node.nodeValue, tl=t.toLowerCase(); let i=0, pos;
    if(tl.indexOf(ql)<0)continue;
    const frag=document.createDocumentFragment();
    while((pos=tl.indexOf(ql,i))>-1){
      frag.appendChild(document.createTextNode(t.slice(i,pos)));
      const m=el('mark',{class:'hit'},t.slice(pos,pos+q.length)); frag.appendChild(m); hitMarks.push(m);
      i=pos+q.length;
    }
    frag.appendChild(document.createTextNode(t.slice(i)));
    node.parentNode.replaceChild(frag,node);
  }
  hits=hitMarks; hitI=hits.length?0:-1;
  $('#searchCount').textContent=hits.length?('1/'+hits.length):'无结果';
  if(hitI>=0)jumpHit(0);
}
function revealForHit(hitEl){
  if(!hitEl) return;
  const ann=hitEl.closest('.anncard.collapsed');
  if(ann){
    ann.classList.remove('collapsed');
    const fm=ann.querySelector('.annfold'); if(fm) fm.textContent='−';
    const hd=ann.querySelector('.annh'); if(hd) hd.setAttribute('aria-expanded','true');
  }
  const fnbox=hitEl.closest('.fnbox.collapsed');
  if(fnbox){
    fnbox.classList.remove('collapsed');
    const fm=fnbox.querySelector('.fnfold'); if(fm) fm.textContent='−';
    const hd=fnbox.querySelector('.fnhd'); if(hd) hd.setAttribute('aria-expanded','true');
  }
  const schol=hitEl.closest('.schol.collapsed');
  if(schol){
    schol.classList.remove('collapsed');
  }
}
function jumpHit(i){
  if(!hits.length)return; hitI=(i+hits.length)%hits.length;
  hitMarks.forEach(m=>m.classList.remove('cur'));
  const cur=hits[hitI];
  revealForHit(cur);
  cur.classList.add('cur');
  cur.scrollIntoView({block:'center',behavior:'auto'});
  $('#searchCount').textContent=(hitI+1)+'/'+hits.length;
}
function clearSearch(){ hitMarks.forEach(m=>{const p=m.parentNode;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m);p.normalize&&p.normalize();}); hitMarks=[];hits=[];hitI=-1; $('#searchCount')&&($('#searchCount').textContent=''); }

/* -------- position & progress -------- */
let posT=0;
function computeScrollPos(){
  const top=window.scrollY;
  let pid=null;
  for(const [k,elm] of R.paraEl){
    const et=elm.getBoundingClientRect().top+window.scrollY;
    if(et<=top+120) pid=k; else break;
  }
  const total=Math.max(0, document.documentElement.scrollHeight-window.innerHeight);
  const prog=total>0?Math.min(1,Math.max(0,top/total)):(top>0?1:0);
  return {pid,y:top,prog,ts:now()};
}
function updatePosMemory(id,pos){
  if(S.cur && S.cur.meta.id===id){ S.cur.meta.pos=pos; S.cur.meta.progress=pos.prog; }
  const bm=S.books.find(b=>b.id===id);
  if(bm){ bm.progress=pos.prog; bm.updatedAt=now(); }
}
async function persistPos(id,pos,immediateMeta){
  try{
    const raw=await DB.get('book:'+id);
    if(raw){ raw.meta=raw.meta||{}; raw.meta.pos=pos; raw.meta.progress=pos.prog; raw.meta.updatedAt=now(); await DB.set('book:'+id,raw); }
  }catch(e){}
  if(immediateMeta){ try{ await DB.set('books',S.books); }catch(e){} }
  else saveBooksMeta();
}
function savePos(){
  if(!S.cur)return;
  const id=S.cur.meta.id;
  updatePosMemory(id, computeScrollPos());
  clearTimeout(posT);
  posT=setTimeout(()=>{ persistPos(id, computeScrollPos(), false); },350);
}
function flushPosNow(){
  if(!S.cur) return Promise.resolve();
  const id=S.cur.meta.id;
  const pos=computeScrollPos();
  updatePosMemory(id,pos);
  clearTimeout(posT);
  return persistPos(id,pos,true);
}
function restorePos(){
  const pos=S.cur.meta.pos; if(!pos){ window.scrollTo(0,0); updateProgressBar(); return; }
  requestAnimationFrame(()=>{
    let y=0;
    if(typeof pos.y==='number') y=pos.y;
    else if(pos.pid&&R.paraEl.get(pos.pid)) y=(R.paraEl.get(pos.pid).getBoundingClientRect().top+window.scrollY)-80;
    window.scrollTo({top:Math.max(0,y),behavior:'auto'});
    updateProgressBar();
  });
}
function getDocHeadings(){
  return $$('#stage .hblock').filter(h=>h.offsetParent!==null);
}
function scrollToHeading(h){
  if(!h) return;
  const barH=S.settings.immersive?12:56;
  const top=Math.max(0, Math.round(h.getBoundingClientRect().top + window.scrollY - barH));
  window.scrollTo({top, behavior:'auto'});
}
function updateProgressBar(){
  if(!S.cur)return;
  const total=Math.max(0, document.documentElement.scrollHeight-window.innerHeight);
  const prog=total>0?Math.min(1,Math.max(0,window.scrollY/total)):1;
  const rng=$('#prog-range');
  if(rng && !rng._drag){ rng.value=String(Math.round(prog*1000)); rng.style.setProperty('--pct',(prog*100).toFixed(2)+'%'); }
  const pct=$('#prog-pct'); if(pct) pct.textContent=(prog*100).toFixed(1)+'%';
  const y=window.scrollY+84; let curTitle='';
  for(const h of getDocHeadings()){
    const ht=h.getBoundingClientRect().top+window.scrollY;
    if(ht<=y) curTitle=h.dataset.title||h.textContent.trim();
    else break;
  }
  const ch=$('#prog-chap'); if(ch) ch.textContent=curTitle||S.cur.meta.title||'';
}
function onScroll(){
  savePos();
  updateProgressBar();
  const y=window.scrollY+84; let curTitle='';
  for(const h of getDocHeadings()){
    const ht=h.getBoundingClientRect().top+window.scrollY;
    if(ht<=y) curTitle=h.dataset.title||h.textContent.trim();
    else break;
  }
  if(curTitle){ $$('#tocBox ol.toc li').forEach(li=>li.classList.toggle('cur',li.textContent.trim()===curTitle)); }
}
