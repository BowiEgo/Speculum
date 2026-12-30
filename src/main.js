/* ============ bootstrap, navigation, shortcuts ============ */
window.__androidBack=function(){
  if(S.settings.immersive){ setImmersive(false); return true; }
  if($('#editor').classList.contains('on')){ closeEditor(); return true; }
  if($('#settings').classList.contains('on')){ $('#settings').classList.remove('on'); return true; }
  if($('#moremenu').classList.contains('on')){ $('#moremenu').classList.remove('on'); return true; }
  if($('#side').classList.contains('on')){ closeSide(); return true; }
  if($('#drawer').classList.contains('on')){ closeDrawer(); return true; }
  if($('#seltool').classList.contains('on')){ $('#seltool').classList.remove('on'); return true; }
  if($('#fnpop').classList.contains('on')){ $('#fnpop').classList.remove('on'); return true; }
  if(R.stack.length){ goBack(); return true; }
  if($('#searchbar').classList.contains('on')){ $('#searchbar').classList.remove('on'); clearSearch(); return true; }
  if(!$('#shelf').classList.contains('hide')) return false;
  showShelf(); return true;
};
function setImmersive(on){
  S.settings.immersive=!!on;
  document.body.classList.toggle('immersive', !!on);
  const bi=$('#btn-immersive'); if(bi) bi.setAttribute('aria-pressed', String(!!on));
  try{ window.Android && window.Android.setImmersive && window.Android.setImmersive(!!on); }catch(e){}
}
async function showShelf(){
  await flushPosNow();
  S.cur=null; $('#shelf').classList.remove('hide'); $('#reader').classList.add('hide');
  setImmersive(false);
  closeSide(); closeDrawer(); $('#searchbar').classList.remove('on'); clearSearch();
  $('#fnpop').classList.remove('on');
  location.hash='#/';
  document.body.classList.add('shelf-open');
  renderShelf();
  window.scrollTo({top:0, behavior:'auto'});
  requestAnimationFrame(()=>window.scrollTo({top:0, behavior:'auto'}));
}
async function openBook(id){
  if(S.cur) await flushPosNow();
  const b=await loadBook(id); if(!b){toast('打不开这本书');return;}
  S.cur=b;
  $('#shelf').classList.add('hide'); $('#reader').classList.remove('hide');
  $('#bookTitle').textContent=b.meta.title;
  location.hash='#/read/'+id;
  document.body.classList.remove('shelf-open');
  setImmersive(false);
  renderBook(); renderNotesPanel(); renderScholiaAll();
  if(b.meta.pos) restorePos();
  requestAnimationFrame(()=>updateProgressBar());
  if(!localStorage.getItem('sch_hint')){ localStorage.setItem('sch_hint','1'); setTimeout(()=>toast('划词可加夹批 · 顶栏可切沉浸模式', 3200), 600); }
}
function closeSide(){ $('#side').classList.remove('on'); document.body.classList.remove('side-open'); }
function openSide(){ $('#side').classList.add('on'); document.body.classList.add('side-open'); }
function openDrawer(tab){ $('#drawer').classList.add('on'); document.body.classList.add('drawer-open'); if(tab)switchTab(tab); renderNotesPanel(); }
function closeDrawer(){ $('#drawer').classList.remove('on'); document.body.classList.remove('drawer-open'); }
function switchTab(name){ $$('#drawer .tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name)); }


/* ============ GitHub Releases 更新 ============ */
function compareVersions(a,b){
  const nums=s=>String(s||'').replace(/^v/i,'').split(/[^0-9]+/).filter(Boolean).map(x=>parseInt(x,10)||0);
  const x=nums(a), y=nums(b), n=Math.max(x.length,y.length);
  for(let i=0;i<n;i++){ const xv=x[i]||0, yv=y[i]||0; if(xv!==yv) return xv>yv?1:-1; }
  return 0;
}
function currentAppVersion(){
  try{ if(window.Android && window.Android.appVersion) return window.Android.appVersion(); }catch(e){}
  return window.APP_VERSION||'0.0.0';
}
function refreshAppVersion(){
  const v=currentAppVersion();
  const a=$('#appVer'); if(a) a.textContent='版本 '+v;
  const b=$('#appVerShelf'); if(b) b.textContent='镜阅 Speculum · v'+v;
}
let lastUpdateInfo=null;
async function checkForUpdate(manual=true){
  const msg=$('#updateMsg'); const set=s=>{ if(msg) msg.textContent=s; };
  set('正在检查更新…');
  try{
    let info=null;
    if(window.Android && window.Android.checkUpdate){
      info=JSON.parse(window.Android.checkUpdate());
    }else{
      const r=await fetch('https://api.github.com/repos/BowiEgo/Speculum/releases/latest',{headers:{Accept:'application/vnd.github+json'}});
      if(!r.ok) throw new Error('GitHub HTTP '+r.status);
      const o=await r.json();
      const apk=(o.assets||[]).find(a=>/\.apk$/i.test(a.name||''));
      const cur=currentAppVersion();
      info={current:cur,tag:o.tag_name||'',name:o.name||'',notes:o.body||'',htmlUrl:o.html_url||'',apkUrl:apk?apk.browser_download_url:'',apkName:apk?apk.name:'',hasUpdate:compareVersions(o.tag_name||'',cur)>0};
    }
    if(!info || info.error){ set('检查失败：'+((info&&info.error)||'未知错误')); if(manual) toast('检查更新失败'); return; }
    lastUpdateInfo=info;
    if(!info.hasUpdate){ set('当前已是最新版本 '+(info.current||'')); if(manual) toast('已是最新版本'); return; }
    set('发现新版本 '+info.tag);
    if(window.Android && window.Android.downloadAndInstall && info.apkUrl){
      const ok=confirm('发现新版本 '+info.tag+(info.name?'\n'+info.name:'')+'\n\n是否下载并安装？');
      if(ok){ set('开始下载更新…'); window.Android.downloadAndInstall(info.apkUrl, info.apkName||'speculum-update.apk'); }
    }else if(info.htmlUrl){
      if(manual) window.open(info.htmlUrl,'_blank','noopener');
    }
  }catch(e){ set('检查失败：'+(e&&e.message||e)); if(manual) toast('检查更新失败'); }
}
window.__updateStatus=function(s){
  let o; try{ o=JSON.parse(s); }catch(e){ return; }
  const msg=$('#updateMsg'); if(msg) msg.textContent=o.message||'';
  if(o.state==='error'||o.state==='permission') toast(o.message||'更新失败');
  else if(o.state==='installing') toast('下载完成，准备安装');
};

function bindUI(){
  // top bar
  $('#btn-shelf').onclick=showShelf;
  $('#btn-toc').onclick=()=>{ $('#side').classList.contains('on')?closeSide():openSide(); };
  $('#btn-notes').onclick=()=>{ $('#drawer').classList.contains('on')?closeDrawer():openDrawer('notes'); };
  $('#btn-immersive').onclick=()=>{
    const next=!S.settings.immersive;
    setImmersive(next);
    if(next) toast('已进入沉浸模式 · 轻点空白处退出', 2200);
  };
  $('#btn-settings').onclick=()=>$('#settings').classList.add('on');
  $('#btn-check-update').onclick=()=>checkForUpdate(true);
  $('#btn-check-update-shelf').onclick=()=>checkForUpdate(true);
  $('#btn-search').onclick=()=>{ const b=$('#searchbar'); b.classList.toggle('on'); if(b.classList.contains('on'))$('#searchInput').focus(); else {clearSearch();} };
  $('#searchClose').onclick=()=>{ $('#searchbar').classList.remove('on'); clearSearch(); };
  $('#searchInput').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); if(e.shiftKey)jumpHit(hitI-1); else if(hitI<hits.length-1)jumpHit(hitI+1); else {doSearch($('#searchInput').value.trim());} } if(e.key==='Escape'){ $('#searchbar').classList.remove('on'); clearSearch(); } });
  let st=0; $('#searchInput').addEventListener('input',e=>{ clearTimeout(st); st=setTimeout(()=>doSearch(e.target.value.trim()),260); });
  $('#searchNext').onclick=()=>jumpHit(hitI+1); $('#searchPrev').onclick=()=>jumpHit(hitI-1);
  // settings modal
  $$('#biSeg button').forEach(b=>b.onclick=()=>setBi(b.dataset.bi));
  $$('#set-theme button').forEach(b=>b.onclick=()=>setPalette(b.dataset.theme));
  $$('#set-wrap button').forEach(b=>b.onclick=()=>{S.settings.wrap=b.dataset.wrap;applySettings();});
  $('#fsMinus').onclick=()=>{S.settings.fs=Math.max(14,S.settings.fs-1);applySettings();};
  $('#fsPlus').onclick=()=>{S.settings.fs=Math.min(30,S.settings.fs+1);applySettings();};
  $$('#set-lh button').forEach(b=>b.onclick=()=>{S.settings.lh=Number(b.dataset.lh);applySettings();});
  $('#set-ruby').onclick=()=>{ S.settings.showRuby = S.settings.showRuby===false ? true : false; applySettings(); };
  $('#set-ruby-fit').onclick=()=>{ S.settings.rubyFit = S.settings.rubyFit===false ? true : false; applySettings(); };
  $('#set-nums').onclick=()=>{S.settings.showNums=!S.settings.showNums;applySettings();};
  $('#settings-close').onclick=()=>{ $('#settings').classList.remove('on'); scheduleAutoBackup(); };
  $('#settings').addEventListener('mousedown',e=>{if(e.target.id==='settings')$('#settings').classList.remove('on');});
  // notes drawer
  $$('#drawer .tabs button').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  $('#noteFilter')&&$('#noteFilter').addEventListener('input',renderNotesPanel);
  $('#btn-export-notes').onclick=exportNotes;
  $('#btn-export-md').onclick=()=>exportAnnotatedMd();
  // mobile more-menu
  $('#btn-more').onclick=e=>{ e.stopPropagation(); $('#moremenu').classList.toggle('on'); };
  document.addEventListener('click',e=>{ if(!e.target.closest('#moremenu,#btn-more'))$('#moremenu').classList.remove('on'); });
  $$('#moremenu button').forEach(bt=>bt.onclick=()=>{
    const a=bt.dataset.act; $('#moremenu').classList.remove('on');
    if(a==='search'){$('#searchbar').classList.add('on');$('#searchInput').focus();}
    else if(a==='notes')openDrawer('notes');
    else if(a==='immersive')$('#btn-immersive').click();
    else if(a==='settings')$('#settings').classList.add('on');
    else if(a==='exportmd')exportAnnotatedMd(); else if(a==='shelf')showShelf();
  });
  $('#drawer-close').onclick=closeDrawer;
  // sidenav & drawer close on scrim
  $('#scrim').onclick=()=>{closeSide();closeDrawer();};
  $('#side-close').onclick=closeSide;
  // bottom progress bar (WeRead style)
  const rng=$('#prog-range');
  if(rng){
    rng.addEventListener('pointerdown',()=>{ rng._drag=true; });
    rng.addEventListener('pointerup',()=>{ rng._drag=false; });
    rng.addEventListener('pointercancel',()=>{ rng._drag=false; });
    rng.addEventListener('input',()=>{
      const p=Number(rng.value)/1000;
      rng.style.setProperty('--pct',(p*100).toFixed(2)+'%');
      const total=Math.max(0, document.documentElement.scrollHeight-window.innerHeight);
      window.scrollTo({top:Math.round(total*p), behavior:'auto'});
      const pct=$('#prog-pct'); if(pct) pct.textContent=(p*100).toFixed(1)+'%';
    });
  }
  $('#prog-prev').onclick=()=>jumpChapter(-1);
  $('#prog-next').onclick=()=>jumpChapter(1);
  // shelf drop & picker
  const drop=$('#drop');
  ['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('hot');}));
  ['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('hot');}));
  drop.addEventListener('drop',e=>handleFiles(e.dataTransfer.files));
  document.addEventListener('dragover',e=>e.preventDefault());
  document.addEventListener('drop',e=>{e.preventDefault(); if(e.dataTransfer.files.length)handleFiles(e.dataTransfer.files);});
  $('#btn-pick').onclick=()=>pickFile(async(t,n)=>{
    try{
      await importMarkdown(t,n);
      renderShelf();
      toast('已导入：'+n);
    }catch(e){ console.error(e); toast('导入失败：'+(e&&e.message||e)); }
  });
  $('#btn-sample').onclick=()=>seedSample(true);
  $('#btn-restore-backup').onclick=()=>pickFile(async(t,n)=>{
    try{ await restoreBackupFromText(t); toast('已恢复备份：'+n); }
    catch(e){ console.error(e); toast('恢复失败：'+(e&&e.message||e)); }
  },'.json,application/json');
  document.addEventListener('touchend',()=>setTimeout(()=>{ if(getSelectionInfo())showSelTool(); },60));
  // 点击阅读区域：若目录/抽屉展开则先关闭；若处于沉浸模式则轻点空白处退出沉浸（含笺注卡片正文空白处，不含标题折叠区与交互控件）
  $('#main').addEventListener('click', e=>{
    if($('#side').classList.contains('on')){ closeSide(); e.stopPropagation(); return; }
    if($('#drawer').classList.contains('on')){ closeDrawer(); e.stopPropagation(); return; }
    if(e.target.closest('a,button,mark,.fnref,.cite,.annh,.fnhd,aside.schol,figure,pre,table')) return;
    const sel=getSelection(); if(sel && !sel.isCollapsed) return;
    if(S.settings.immersive){ setImmersive(false); }
  });
  // close popovers on outside click
  document.addEventListener('click',e=>{ if(!e.target.closest('#fnpop,#fnpop-ref'))$('#fnpop').classList.remove('on'); });
  // keyboard
  document.addEventListener('keydown',e=>{
    const typing=/input|textarea/i.test(document.activeElement.tagName)||document.activeElement.isContentEditable;
    if(e.key==='F8'){ e.preventDefault(); setImmersive(!S.settings.immersive); return; }
    if(e.altKey && e.key==='ArrowLeft'){ e.preventDefault(); goBack(); return; }
    if(e.key==='Escape'){
      if($('#editor').classList.contains('on')){ closeEditor(); return; }
      if($('#settings').classList.contains('on')){ $('#settings').classList.remove('on'); return; }
      if($('#searchbar').classList.contains('on')){ $('#searchbar').classList.remove('on'); clearSearch(); return; }
      closeSide(); closeDrawer(); $('#seltool').classList.remove('on'); $('#fnpop').classList.remove('on');
      if(hitMarks.length){clearSearch();}
      return;
    }
    if(typing)return;
    if(e.key==='/'){ e.preventDefault(); $('#searchbar').classList.add('on'); $('#searchInput').focus(); }
    if(e.key==='['||e.key===']'){ jumpChapter(e.key===']'?1:-1); }
    if(e.key==='1'){ $$('#seltool [data-color]')[0]?.click(); }
  });
  // scroll tracking
  window.addEventListener('scroll',()=>{ onScroll(); },{passive:true});
  window.addEventListener('pagehide',()=>{ if(S.cur) flushPosNow(); if(S.books && S.books.length && window.Android && window.Android.saveBackup) autoBackupNow(); });
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'){ if(S.cur) flushPosNow(); if(S.books && S.books.length && window.Android && window.Android.saveBackup) autoBackupNow(); } });
  window.addEventListener('resize',debounce(()=>{ if(S.cur){ savePos(); updateProgressBar(); } },300));
}
function jumpChapter(dir){
  const heads=getDocHeadings();
  if(!heads.length) return;
  const barH=S.settings.immersive?12:56;
  const refY=window.scrollY+barH+12;
  let curIdx=-1;
  for(let i=0;i<heads.length;i++){
    const top=heads[i].getBoundingClientRect().top+window.scrollY;
    if(top<=refY) curIdx=i;
    else break;
  }
  if(dir>0){
    const targetIdx=Math.min(heads.length-1, curIdx+1);
    if(curIdx>=heads.length-1){ toast('已是最后一章'); return; }
    scrollToHeading(heads[targetIdx]);
  } else {
    if(curIdx<=0){
      if(window.scrollY>4){ window.scrollTo({top:0, behavior:'auto'}); updateProgressBar(); }
      else toast('已是第一章');
      return;
    }
    const curTop=heads[curIdx].getBoundingClientRect().top+window.scrollY;
    // 若已远离当前章顶部超过 80px，先回到本章顶部；否则跳到上一章
    const targetIdx=(window.scrollY+barH - curTop > 80) ? curIdx : curIdx-1;
    scrollToHeading(heads[targetIdx]);
  }
  updateProgressBar();
}
function exportNotes(){
  curScholia(); const lines=['# 夹批导出 · '+S.cur.meta.title,'',`> 导出时间：${fmtDate(now())} · 共 ${SCOL.length} 条`,''];
  SCOL.slice().sort((a,b)=>a.ts-b.ts).forEach((s,i)=>{
    lines.push(`## ${i+1}. ${s.kind} · ¶${s.pid.replace(/^p/,'')} · ${fmtDate(s.ts)}`);
    if(s.quote)lines.push('> '+s.quote.replace(/\n/g,' '));
    lines.push('', s.text||'', '');
  });
  download(S.cur.meta.title.replace(/\s+/g,'_')+'-夹批.md', lines.join('\n'));
  toast('已导出 Markdown');
}

async function seedSample(open){
  const md=window.SAMPLE_MD||''; if(!md)return null;
  const id=await importMarkdown(md,'资本论·第一卷（1867 汉堡初版·SBM v1 示范样例）.md');
  renderShelf(); if(open) await openBook(id);
  return id;
}
(async function boot(){
  if(window.Android) document.documentElement.classList.add('android-native');
  await loadState();
  const restored=await restoreBackupIfNeeded();
  applySettings();
  bindUI(); bindScholia(); bindEditor();
  // 确保每次进入书架时先同步非沉浸状态给安卓壳
  setImmersive(false);

  refreshAppVersion();
  renderShelf(); renderNotesPanel();
  document.body.classList.add('shelf-open');
  const m=/^#\/read\/(.+)$/.exec(location.hash||'');
  if(m && S.books.some(b=>b.id===m[1])) openBook(m[1]);
  if(restored) setTimeout(()=>toast('已从本机备份恢复书架与笔记'),500);
})();
