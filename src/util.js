/* ============ utils & storage ============ */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const el=(t,attrs={},html)=>{const e=document.createElement(t);for(const k in attrs){if(k==='class')e.className=attrs[k];else if(k==='dataset')Object.assign(e.dataset,attrs[k]);else e.setAttribute(k,attrs[k]);}if(html!=null)e.innerHTML=html;return e;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=(p='x')=>p+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const now=()=>Date.now();
function debounce(fn,ms=200){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};}
function toast(msg,ms=1900){
  const t=$('#toast'); if(!t)return;
  t.textContent=msg;
  t.classList.add('on');
  clearTimeout(t._h);
  t._h=setTimeout(()=>t.classList.remove('on'),ms);
}
function norm(s){return (s||'').replace(/\s+/g,'').replace(/[，。；：、（）()「」『』“”"'’‘!,.;:?！？\[\]]/g,'').toLowerCase();}
function bigrams(s){const t=norm(s);const out=new Map();for(let i=0;i<t.length-1;i++){const g=t.slice(i,i+2);out.set(g,(out.get(g)||0)+1);}return out;}
function sim(a,b){ // dice coefficient on bigrams, with length guard
  if(!a||!b)return 0; const A=bigrams(a),B=bigrams(b); if(!A.size||!B.size)return 0;
  let inter=0,tot=0; for(const [g,n] of A){tot+=n; const m=B.get(g); if(m)inter+=Math.min(n,m);} tot+=Array.from(B.values()).reduce((x,y)=>x+y,0);
  return 2*inter/tot;
}
function fmtDate(ts){const d=new Date(ts);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
function nativeBridge(){ return (window.Android && (window.Android.saveText || window.Android.pickMarkdown)) ? window.Android : null; }
function download(name,text,type='text/markdown'){
  if(nativeBridge() && window.Android.saveText){ try{ window.Android.saveText(name, text); return; }catch(e){} }
  const b=new Blob([text],{type});const u=URL.createObjectURL(b);const a=el('a',{href:u,download:name});document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
function sha(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(16);}
function clip(s,n=90){s=String(s||'').replace(/\s+/g,' ');return s.length>n?s.slice(0,n)+'…':s;}
async function copyText(text){
  text=String(text??'');
  try{ if(window.Android && window.Android.copyText){ window.Android.copyText(text); return true; } }catch(e){}
  try{ if(navigator.clipboard && (window.isSecureContext || location.protocol==='https:')){ await navigator.clipboard.writeText(text); return true; } }catch(e){}
  try{
    const ta=document.createElement('textarea'); ta.value=text; ta.setAttribute('readonly','');
    ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0,text.length);
    const ok=document.execCommand('copy'); ta.remove(); return ok;
  }catch(e){ return false; }
}

/* -------- IndexedDB kv store with localStorage fallback -------- */
const DB=(()=>{
  let dbp=null, ok=true;
  function open(){
    if(!dbp) dbp=new Promise((res,rej)=>{
      if(!window.indexedDB){ok=false;return rej(new Error('no idb'));}
      const r=indexedDB.open('scholium-offline',1);
      r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');};
      r.onsuccess=()=>res(r.result); r.onerror=()=>{ok=false;rej(r.error||new Error('idb'));};
    });
    return dbp;
  }
  async function tx(mode,fn){const d=await open();return new Promise((res,rej)=>{const t=d.transaction('kv',mode);const s=t.objectStore('kv');
    const rq=fn(s); t.oncomplete=()=>res(rq&&rq.result); t.onerror=()=>rej(t.error);});}
  const lsKey=k=>'scholium:'+k;
  return {
    async get(k){ try{return await tx('readonly',s=>s.get(k));}catch(e){ try{const v=localStorage.getItem(lsKey(k));return v?JSON.parse(v):undefined;}catch(_){return undefined;} } },
    async set(k,v){ try{return await tx('readwrite',s=>s.put(v,k));}catch(e){ try{localStorage.setItem(lsKey(k),JSON.stringify(v));}catch(_){toast('存储失败：容量不足');} } },
    async del(k){ try{return await tx('readwrite',s=>s.delete(k));}catch(e){ try{localStorage.removeItem(lsKey(k));}catch(_){} } }
  };
})();
