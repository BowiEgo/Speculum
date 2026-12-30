/* ============ 书架 ============ */
function renderShelf(){
  const box=$('#shelfGrid'); if(!box)return;
  if(!S.books.length){ box.innerHTML='<div class="muted small" style="padding:1rem 0">书架上还没有书。把 .md 文件拖进上面的框，或点「选择文件」；也可以点「载入示例」看 SBM v1 完整样例（原文 / 译文 / 笺注 / 脚注 / ruby 行内对照）。若刚重装应用，可点「恢复备份」选择之前的备份文件恢复书架与笔记。</div>'; return; }
  box.innerHTML='';
  S.books.forEach(b=>{
    const c=el('article',{class:'card'});
    c.innerHTML=`<h3>${esc(b.title)}</h3>
      <div class="meta">${b.author?esc(b.author)+' · ':''}${b.paras||0} 段 · ${((b.chars||0)/1000).toFixed(1)}k 字符 · ${fmtDate(b.updatedAt||b.createdAt)}</div>
      <div class="pv"><i style="width:${Math.round((b.progress||0)*100)}%"></i></div>
      <div class="meta">${Math.round((b.progress||0)*100)}% 阅读进度</div>
      <div class="acts">
        <button class="primary" data-act="open">打开</button>
        <button data-act="exp">导出 md</button>
        <button class="danger" data-act="del">删除</button>
      </div>`;
    c.querySelector('[data-act=open]').onclick=()=>openBook(b.id);
    c.querySelector('[data-act=exp]').onclick=async()=>{ await openBook(b.id); setTimeout(()=>exportAnnotatedMd(),400); };
    c.querySelector('[data-act=del]').onclick=async()=>{ if(!confirm(`删除《${b.title}》及其批注/对话？`))return;
      S.books=S.books.filter(x=>x.id!==b.id); await DB.set('books',S.books); await DB.del('book:'+b.id);
      delete S.scholia[b.id]; await saveScholia(); scheduleAutoBackup(true); renderShelf(); toast('已删除'); };
    box.appendChild(c);
  });
}

/* --- 文件选择 / 拖放 --- */
const PICK_CB={};
window.__androidFileResult=function(id,name,text,err){
  const cb=PICK_CB[id]; delete PICK_CB[id];
  if(!cb) return;
  if(text==null){ if(err && err!=='已取消') toast('读取失败：'+err); else toast('已取消'); return; }
  cb(text, name||'未命名.md');
};
function pickFile(cb,accept='.md,.markdown,.txt,text/markdown'){
  if(nativeBridge() && window.Android.pickMarkdown){
    const id='r'+Date.now()+Math.floor(Math.random()*1000);
    PICK_CB[id]=cb; try{ window.Android.pickMarkdown(id); return; }catch(e){ delete PICK_CB[id]; }
  }
  const inp=el('input',{type:'file',accept,style:'display:none'});
  document.body.appendChild(inp);
  inp.onchange=async()=>{ const f=inp.files[0]; if(!f)return; const t=await f.text(); cb(t,f.name); inp.remove(); };
  inp.click();
}
async function handleFiles(files){
  let n=0;
  for(const f of files){
    if(/\.(md|markdown|txt)$/i.test(f.name)||f.type.startsWith('text')){
      const t=await f.text(); await importMarkdown(t,f.name); n++;
    }
  }
  renderShelf(); toast(n?`已导入 ${n} 个文件`:'请选择 .md / .txt 文件');
}
