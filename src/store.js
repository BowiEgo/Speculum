/* ============ state & persistence ============ */
const S={
  books:[],            // [{id,title,author,createdAt,updatedAt,chars,paras,words,progress}]
  cur:null,            // {meta, parsed, versions:[{id,title,parsed}]}
  scholia:{},          // bookId -> [scholium]
  chats:{},            // bookId -> [{role,text,ts,quote}]
  settings:{theme:'paper',fs:17,lh:1.88,wrap:'68',bi:'both',immersive:false,showNums:true,showRuby:true,rubyFit:true,
            ai:{provider:'mock',baseUrl:'https://api.deepseek.com/v1',key:'',model:'deepseek-chat',effort:'medium',temperature:0.3}},
  gloss:[],            // personal glossary additions
  view:{align:true, current:'main', showPair:true},
};
const DEF={};

async function loadState(){
  const st=await DB.get('settings'); Object.assign(S.settings, st||{});
  if(S.settings.ai) S.settings.ai=Object.assign({provider:'mock',baseUrl:'https://api.deepseek.com/v1',key:'',model:'deepseek-chat',effort:'medium',temperature:0.3},S.settings.ai);
  S.books=await DB.get('books')||[];
  S.gloss=await DB.get('gloss')||[];
  S.scholia=await DB.get('scholia')||{};
  S.chats=await DB.get('chats')||{};
  S.view=Object.assign({align:true,current:'main',showPair:true}, await DB.get('view')||{});
}
const saveSettings=debounce(()=>DB.set('settings',S.settings),300);
const saveView=debounce(()=>DB.set('view',S.view),200);
const saveGloss=debounce(()=>{DB.set('gloss',S.gloss); scheduleAutoBackup();},200);
const saveScholia=debounce(()=>{DB.set('scholia',S.scholia); scheduleAutoBackup();},250);
const saveChats=debounce(()=>DB.set('chats',S.chats),250);
const saveBooksMeta=debounce(()=>DB.set('books',S.books),300);

let backupT=0, backupBusy=false, backupAgain=false, backupForce=false;
function scheduleAutoBackup(force){
  if(!(window.Android && window.Android.saveBackup)) return;
  if(force) backupForce=true;
  clearTimeout(backupT);
  backupT=setTimeout(()=>autoBackupNow(),900);
}
async function collectBackup(){
  const bookData={};
  for(const b of S.books||[]){
    try{ const raw=await DB.get('book:'+b.id); if(raw) bookData[b.id]=raw; }catch(e){}
  }
  return {v:1,ts:now(),books:S.books,bookData,scholia:S.scholia||{},settings:S.settings||{},chats:S.chats||{}};
}
async function autoBackupNow(force){
  if(!(window.Android && window.Android.saveBackup)) return;
  const allowEmpty=!!force || backupForce;
  backupForce=false;
  if(!allowEmpty && (!S.books || !S.books.length)) return;
  if(backupBusy){ backupAgain=true; return; }
  backupBusy=true;
  try{
    const payload=await collectBackup();
    window.Android.saveBackup(JSON.stringify(payload));
  }catch(e){}
  finally{
    backupBusy=false;
    if(backupAgain){ backupAgain=false; scheduleAutoBackup(allowEmpty); }
  }
}
async function restoreBackupPayload(p){
  if(!p || !Array.isArray(p.books)) throw new Error('备份内容无效');
  for(const [id,book] of Object.entries(p.bookData||{})) await DB.set('book:'+id,book);
  await DB.set('books',p.books);
  if(p.scholia) await DB.set('scholia',p.scholia);
  if(p.settings) await DB.set('settings',p.settings);
  if(p.chats) await DB.set('chats',p.chats);
  if(p.gloss) await DB.set('gloss',p.gloss);
  await loadState();
  applySettings();
  renderShelf(); renderNotesPanel();
}
async function restoreBackupIfNeeded(){
  if(!(window.Android && window.Android.loadBackup)) return false;
  if(S.books && S.books.length) return false;
  let raw='';
  try{ raw=window.Android.loadBackup()||''; }catch(e){ return false; }
  if(!raw) return false;
  let p; try{ p=JSON.parse(raw); }catch(e){ return false; }
  if(!p || !Array.isArray(p.books) || !p.books.length) return false;
  try{ await restoreBackupPayload(p); return true; }catch(e){ return false; }
}
async function restoreBackupFromText(text){
  let p; try{ p=JSON.parse(String(text||'')); }catch(e){ throw new Error('不是有效的 JSON 备份文件'); }
  await restoreBackupPayload(p);
}
window.__androidRetryRestore=async function(){
  if(S.books && S.books.length) return;
  const ok=await restoreBackupIfNeeded();
  if(ok) setTimeout(()=>toast('已从备份恢复书架与笔记'),300);
};

/* ---------- md → structure ---------- */
function buildParsed(md, fallbackTitle='未命名'){
  const {blocks, fn, fnLabel, fnRole, fnOrig}=MD.parse(md);
  let title=fallbackTitle, author='';
  const fm=/^---\n([\s\S]+?)\n---\n/.exec(md);
  if(fm){ for(const l of fm[1].split('\n')){ const m=/^(\w+)\s*:\s*(.+)$/.exec(l); if(!m)continue;
      if(/^(title|标题)$/i.test(m[1]))title=m[2].trim(); if(/^(author|作者)$/i.test(m[1]))author=m[2].trim(); } }
  const paras=[], toc=[]; let n=0, section=0;
  blocks.forEach((b,i)=>{
    if(b.k==='h'){
      toc.push({level:b.level,title:b.raw,pid:null,anchor:b.anchor||null,idx:i,section});
      section++;
    } else if(b.k!=='hr'){
      b.pid='p'+(++n); b.sec=section; paras.push(b);
    } else b.sec=section;
  });
  // 双语：按 role + 段落 id 建索引
  const origById=new Map(), transById=new Map();
  blocks.forEach(b=>{ if(b.oid){ if(b.role==='original') origById.set(b.oid,b); else if(b.role==='translation') transById.set(b.oid,b); } });
  const bilingual = origById.size>0 && transById.size>0;
  // attach nearest following paragraph pid (same role when bilingual) to toc entries
  blocks.forEach((b,i)=>{
    if(b.k!=='h')return;
    const t=toc.find(x=>x.idx===i);
    const next=blocks.slice(i+1).find(x=>x.pid && (!bilingual || b.role!=='original' ? x.role!=='original' : x.role==='original'));
    t.pid=next?next.pid:null;
  });
  if(title==='未命名' && toc.length && toc[0].level===1) title=toc[0].title;
  const words=blocks.reduce((a,b)=>a+((b.raw||'').length),0);
  // TOC：双语时只取译文侧（或无 role 的）标题，避免重复
  const tocOut = bilingual ? toc.filter(t=>{ const b=t.idx!=null?blocks[t.idx]:null; return !b || b.role!=='original'; }) : toc;
  return {blocks,fn,fnLabel:fnLabel||{},fnRole:fnRole||{},fnOrig:fnOrig||{},paras,toc:tocOut,title,author,chars:md.length,words,
          origById,transById,bilingual};
}

/* ---------- import ---------- */
async function importMarkdown(md,name){
  md=String(md??'');
  name=String(name||'未命名.md');
  const parsed=buildParsed(md,name.replace(/\.(md|markdown|txt)$/i,''));
  let id='b'+sha(parsed.title+md.length+md.slice(0,200));
  // 同名/同内容再次导入时也作为新条目加入，避免与内置示例或已导入条目 id 冲突导致没有新增
  if(S.books.some(b=>b.id===id) || (await DB.get('book:'+id))) id=id+'-'+now().toString(36);
  const meta={id,title:parsed.title,author:parsed.author,createdAt:now(),updatedAt:now(),
    chars:parsed.chars,paras:parsed.paras.length,sections:parsed.toc.length,words:parsed.words};
  await DB.set('book:'+id,{meta,md,parsed:{title:parsed.title},versions:[]});
  const ex=S.books.findIndex(b=>b.id===id);
  if(ex>=0)S.books[ex]=Object.assign(S.books[ex],meta); else S.books.unshift(meta);
  await DB.set('books',S.books);
  scheduleAutoBackup();
  return id;
}
async function loadBook(id){
  const raw=await DB.get('book:'+id); if(!raw) return null;
  const parsed=buildParsed(raw.md, raw.meta.title);
  return {meta:raw.meta, md:raw.md, parsed, raw};
}
