/* ============ 段落对齐（N:M，DP over bigram similarity） ============ */
function alignParas(A,B){
  ALIGN_SAME = scriptOf(A.join(''))===scriptOf(B.join(''));
  ALIGN_K=Math.max(0.15, A.join('').length/Math.max(1,B.join('').length));
  const n=A.length,m=B.length; const W=26;                       // band window
  const NEG=-1e9; const dp=new Float32Array((n+1)*(m+1)).fill(NEG); const bt=new Uint8Array((n+1)*(m+1));
  const at=(i,j)=>i*(m+1)+j;
  dp[at(0,0)]=0;
  for(let i=1;i<=n;i++){ const j=i, k=at(i,0); dp[k]=NEG; }
  for(let i=0;i<=n;i++){
    const lo=Math.max(0, Math.round(i*m/Math.max(1,n))-W), hi=Math.min(m, Math.round(i*m/Math.max(1,n))+W);
    for(let j=lo;j<=hi;j++){
      if(i===0&&j===0)continue;
      let best=NEG, how=0;
      // skip A
      if(i>0 && dp[at(i-1,j)]>best){best=dp[at(i-1,j)];how=1;}
      // skip B
      if(j>0 && dp[at(i,j-1)]>best){best=dp[at(i,j-1)];how=2;}
      // match 1:1
      if(i>0&&j>0){ const s=simf(A[i-1],B[j-1]); const v=dp[at(i-1,j-1)]+s*2-0.15;
        if(v>best){best=v;how=3;} }
      // merge 2 A : 1 B  / 1 A : 2 B
      if(i>1&&j>0){ const s=simf((A[i-2]||'')+(A[i-1]||''),B[j-1]); const v=dp[at(i-2,j-1)]+s*3-0.9-NEG*0;
        if(v>best){best=v;how=4;} }
      if(i>0&&j>1){ const s=simf(A[i-1],(B[j-2]||'')+(B[j-1]||'')); const v=dp[at(i-1,j-2)]+s*3-0.9;
        if(v>best){best=v;how=5;} }
      dp[at(i,j)]=best; bt[at(i,j)]=how;
    }
  }
  // backtrack
  const map=new Map(); // A index -> [B indices]
  let i=n,j=m;
  while(i>0||j>0){
    const how=bt[at(i,j)];
    if(how===3){ add(map,i-1,[j-1]); i--; j--; }
    else if(how===4){ add(map,i-1,[j-1]); add(map,i-2,[j-1]); i-=2; j--; }
    else if(how===5){ add(map,i-1,[j-1,j-2]); i--; j-=2; }
    else if(how===1||how===0){ if(i>0){i--;} else j--; }
    else { if(j>0) j--; else i--; }
  }
  return map;
  function add(m,a,bs){ m.set(a, (m.get(a)||[]).concat(bs.filter(x=>x>=0))); }
}
function scriptOf(s){const c=(s.match(/[\u4e00-\u9fff]/g)||[]).length, l=(s.match(/[A-Za-zÄÖÜäöüß]/g)||[]).length;return c>l?'cjk':'lat';}
let ALIGN_K=1, ALIGN_SAME=true;
function simf(a,b){
  if(!a||!b)return 0; const la=(a||'').length, lb=(b||'').length; if(!la||!lb)return 0;
  const ratio=(la/Math.max(1,lb))/ALIGN_K;
  const lenS=Math.max(0, 1-Math.abs(Math.log(Math.max(0.05,ratio)))/1.1);
  if(ALIGN_SAME){ return 0.82*sim(a,b)+0.18*lenS; }
  return lenS;
}
