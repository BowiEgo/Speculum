/* ============ 多版本段落对照（N:M 对齐 / 手动重锚） ============ */
const PAR={maps:{},inv:{},open:new Set(),reanchor:{}};

function allVersions(){ const c=S.cur; return [{id:'main',title:'主版本',parsed:c.parsed}].concat(c.versions.map(v=>({id:v.id,title:v.title,parsed:v.parsed}))); }
function otherVersions(){ const cur=currentVersion(); return allVersions().filter(v=>v.id!==cur.id); }

function ensureAlign(){
  const c=S.cur; PAR.maps={}; PAR.inv={};
  const mainP=c.parsed.paras.map(p=>p.raw||'');
  for(const v of c.versions){
    const vp=v.parsed.paras.map(p=>p.raw||'');
    const m=alignParas(vp,mainP);            // vi -> [mainIdx]
    PAR.inv[v.id]=m;
    const fwd=new Map();
    for(const [vi,arr] of m) for(const mi of arr){ if(!fwd.has(mi))fwd.set(mi,[]); fwd.get(mi).push(vi); }
    PAR.maps[v.id]=fwd;
  }
  PAR.reanchor=S.cur.reanchor||(S.cur.reanchor={});
}

function pairedFor(pid){
  const cur=currentVersion();
  const idx=cur.parsed.paras.findIndex(p=>p.pid===pid); if(idx<0) return [];
  const out=[];
  for(const o of otherVersions()){
    let idxs=[];
    if(o.id==='main'){ idxs=(PAR.inv[cur.id]?.get(idx)||[]); }
    else if(cur.id==='main'){ idxs=(PAR.maps[o.id]?.get(idx)||[]); }
    else { const set=new Set(); (PAR.inv[cur.id]?.get(idx)||[]).forEach(mi=>(PAR.maps[o.id]?.get(mi)||[]).forEach(vi=>set.add(vi))); idxs=[...set]; }
    // 手动重锚（针对主版本↔某版本，按主版本段落号记）
    if(o.id!=='main' && cur.id==='main'){ const ov=(PAR.reanchor[o.id]||{})[pid]; if(ov){ const oi=o.parsed.paras.findIndex(p=>p.pid===ov); if(oi>=0) idxs=[oi]; } }
    for(const i of idxs){ const p=o.parsed.paras[i]; if(p) out.push({vid:o.id,title:o.title,pid:p.pid,raw:p.raw,html:p.html}); }
  }
  return out;
}
function renderPairwiseAll(){
  if(!S.cur.versions.length)return;
  ensureAlign();
  R.paraEl.forEach((pel,pid)=>{
    let slot=pel.querySelector('.pairwise'); if(slot)slot.remove();
    const pairs=pairedFor(pid);
    slot=el('div',{class:'pairwise'});
    const key=pid;
    const btn=el('button',{class:'pv-toggle'}, (PAR.open.has(key)?'▾':'▸')+` 对照 ${pairs.length? '('+pairs.length+')':'(无对齐)'}`);
    btn.onclick=()=>{ PAR.open.has(key)?PAR.open.delete(key):PAR.open.add(key); renderPairwiseFor(pid); };
    slot.appendChild(btn);
    if(PAR.open.has(key)){
      if(!pairs.length) slot.appendChild(el('div',{class:'pv-unaligned'},'（未对齐：可点「重锚」手动指定）'));
      else{
        const row=el('div',{class:'pv-row','data-pairs':pairs.length});
        for(const p of pairs){
          const card=el('div',{class:'pv-card'});
          card.innerHTML=`<div class="vh"><b>${esc(p.title)}</b><span>¶${esc(p.pid.replace(/^p/,''))}</span></div>${p.html||esc(p.raw)}`;
          row.appendChild(card);
        }
        slot.appendChild(row);
      }
      const acts=el('div',{class:'row'});
      const ra=el('button',{class:'ghost small'},'重锚…');
      ra.onclick=()=>openReanchor(pid);
      acts.appendChild(ra);
      slot.appendChild(acts);
    }
    pel.appendChild(slot);
  });
}
function renderPairwiseFor(pid){ const pel=R.paraEl.get(pid); if(!pel)return; renderPairwiseAll(); }

/* 手动重锚 */
function openReanchor(pid){
  const others=otherVersions(); if(!others.length)return;
  const o=others[0];
  const box=$('#reanchor-list'); box.innerHTML=''; $('#reanchor-target').textContent=`¶${pid.replace(/^p/,'')} → ${o.title}`;
  const list=o.parsed.paras.slice(0,400);
  list.forEach(p=>{
    const it=el('div',{class:'note-item'},`<div class="nh">¶${esc(p.pid.replace(/^p/,''))}</div><div>${esc(clip(p.raw,90))}</div>`);
    it.onclick=()=>{ PAR.reanchor[o.id]=PAR.reanchor[o.id]||{}; PAR.reanchor[o.id][pid]=p.pid;
      S.cur.reanchor=PAR.reanchor; PAR.open.add(pid); $('#reanchor').classList.remove('on'); renderPairwiseAll(); toast('已重锚'); };
    box.appendChild(it);
  });
  $('#reanchor').classList.add('on');
}
function setVersion(sel){
  S.view.current=sel; saveView(); renderBook(); renderNotesPanel();
  if(!S.cur.versions.length){ toast('这个版本尚未挂载其他版本，可在书架里「挂载版本」'); }
}
function updateCurrentVersionLabel(){
  const sel=$('#verSel'); if(!sel)return;
  const opts=[`<option value="main">${esc(S.cur.meta.title)}（主版本）</option>`]
    .concat(S.cur.versions.map(v=>`<option value="${v.id}">${esc(v.title)}</option>`));
  sel.innerHTML=opts.join(''); sel.value=S.view.current;
}
