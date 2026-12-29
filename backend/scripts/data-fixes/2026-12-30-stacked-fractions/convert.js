// Finds each fraction in a piece of text, decides whether the slash is a division at all
// (not m/s, Fe³⁺/Fe²⁺, is/are, 138/86 mm Hg) and how far the formula around it reaches.
const C=require('./tex.js');const {tok,mathSeq,left,right,tex,strip,SYM,UNITRE,VARLIKE,OPERAND}=C;
const katex=require('../../../../node_modules/katex');
const srcOf=(s,its)=>its.length?s.slice(its[0].a,its[its.length-1].b):'';
const chargeEnd=t=>t&&(t.kind==='sup')&&/[+\-−⁺⁻]$/.test(t.v??t.src??'');
const e_lone=(items,[a,e])=>e-a===1&&items[a].kind==='grp'&&items[a].o==='(';
function okItems(its){return its.every(t=>t.kind==='word'?SYM(t.v):(t.kind==='grp'||t.kind==='sqrt')?mathSeq(t.items):t.kind!=='bad');}
// classify a slash at index k: 'frac' | 'unit' | 'word' | 'electrode' | 'none'
function classify(s,items,k,ctx){
  const [a,e]=left(items,k),[b,c]=right(items,k+1,e_lone(items,left(items,k)));
  if(a>=e||b>=c)return{t:'none'};
  const n=items.slice(a,e),d=items.slice(b,c),ns=srcOf(s,n),ds=srcOf(s,d);
  const r={a,e,b,c,n,d,ns,ds};
  if(/^\s*(mm ?Hg|mmHg)/.test(s.slice(d[d.length-1].b)))return{...r,t:'unit'};
  // unit on both sides; look back over "kg·m" and forward over "(mol·K)"
  const dcore=ds.replace(/^\((.*)\)$/,'$1');
  const lastU=ns.replace(/^[\d.,]+/,'');
  if(lastU&&UNITRE.test(lastU)&&UNITRE.test(dcore)&&!VARLIKE.has(lastU+'/'+dcore))return{...r,t:'unit'};
  if(/^\d/.test(ns)&&lastU===''&&/^(?:s|min|hr|hour|day|mol|kg|°C|K|h)$/.test(dcore)&&/per|rate|unit|freq/i.test(s))return{...r,t:'unit'};
  if(/^[wv]$/.test(ns)&&/^[wv]$/.test(ds)&&ctx.subject==='Chemistry')return{...r,t:'unit'};
  if(ctx.elec)return{...r,t:'electrode'};
  if(ctx.chem&&C.isChem(n,0)&&C.isChem(d,0)&&/^[A-Za-z₀-₉]+$/.test(ns+ds))return{...r,t:'electrode'};
  if(chargeEnd(n[n.length-1])||chargeEnd(d[d.length-1])&&/[A-Z]/.test(ds))if(ctx.subject!=='Mathematics')return{...r,t:'electrode'};
  if(!okItems(n)||!okItems(d))return{...r,t:'word'};
  if(ctx.bio&&!(/^[\d.()×\s\-+*]+$/.test(ns)&&/^[\d.()×\s\-+*]+$/.test(ds)))return{...r,t:'word'};
  return{...r,t:'frac'};}
function hasFrac(s,items,ctx){ // any real fraction inside
  return items.some((t,k)=>t.kind==='vulg'||t.half||t.raw||(t.kind==='grp'&&t.o==='{'&&items[k+1]?.kind==='grp'&&items[k+1].o==='{')||(t.kind==='slash'&&classify(s,items,k,ctx).t==='frac')||(t.items&&hasFrac(s,t.items,E(items,k,ctx))));}
const E=(items,k,ctx)=>ctx.chem&&items[k].kind==='grp'&&/^(?:E|Eo|E⁰)$/.test(items[k-1]?.v||(items[k-1]?.kind==='post'?'E':''))?{...ctx,elec:true}:ctx;
function hasUnitSlash(s,items,ctx){return items.some((t,k)=>(t.kind==='slash'&&classify(s,items,k,ctx).t!=='frac')||(t.items&&hasUnitSlash(s,t.items,ctx)));}
const simplePi=(ns,ds)=>/^[\d.]*π?$/.test(ns)&&/π/.test(ns)&&/^\d+$/.test(ds);
function convert(s,ctx){
  const reps=[];const flags=[];
  function level(items){
    const cls=new Map();items.forEach((t,k)=>{if(t.kind==='slash')cls.set(k,classify(s,items,k,ctx));});
    for(const [k,r] of cls)if(r.t==='word'||r.t==='none')flags.push({f:r.t,x:s.slice(Math.max(0,items[k].a-25),items[k].b+25)});
    const used=new Array(items.length).fill(false);const runs=[];
    for(let k=0;k<items.length;k++){
      if(used[k])continue;const t=items[k];let lo,hi;const fl=new Set();
      if(t.kind==='slash'){const r=cls.get(k);if(r.t!=='frac')continue;lo=r.a;hi=r.c;}
      else if(t.kind==='vulg'||t.half||t.raw){lo=k;hi=k+1;}
      else if(t.kind==='grp'&&t.o==='{'&&items[k+1]?.kind==='grp'&&items[k+1].o==='{'&&mathSeq(t.items)&&mathSeq(items[k+1].items)){lo=k;hi=k+2;}
      else if(t.items&&OPERAND.has(t.kind)&&(t.kind==='sup'||t.kind==='sub'?true:mathSeq(t.items))&&hasFrac(s,t.items,E(items,k,ctx))){lo=k;hi=k+1;}
      else{if(t.items&&t.kind!=='sup'&&t.kind!=='sub')level(t.items);continue;}
      // grow over touching factors, then across + − = …
      const isOp=x=>x&&(x.kind==='op'||x.kind==='rel');
      const good=its=>okItems(its)&&!(ctx.chem&&its.some((x,z)=>C.isChem(its,z))&&t.kind==='vulg');
      for(let ch=true;ch;){ch=false;
        const [a]=left(items,lo);if(a<lo&&items[lo-1].kind!=='sp'){if(good(items.slice(a,lo))){lo=a;ch=true;}else if(t.kind!=='vulg')fl.add('touch');if(!ch)break;}
        let p=lo-1;if(items[p]?.kind==='sp'&&!items[p].nl)p--;
        if(isOp(items[p])&&p>=0){let q=p;const [a2,e2]=left(items,q);
          if(a2<e2&&good(items.slice(a2,e2))&&!items.slice(a2,q).some(x=>x.nl)){lo=a2;ch=true;}
          else if(items[p].kind==='op'&&/[-−–±]/.test(items[p].c)&&p===lo-1){lo=p;}}
        // func before with space, e.g. "sin π/3"
        if(!ch&&items[lo-1]?.kind==='sp'&&items[lo-2]&&(items[lo-2].kind==='func'||((items[lo-2].kind==='sup'||items[lo-2].kind==='sub')&&items[lo-3]?.kind==='func'))){lo=items[lo-2].kind==='func'?lo-2:lo-3;fl.add('funcarg');ch=true;}
      }
      for(let ch=true;ch;){ch=false;
        let h=hi;while(items[h]&&OPERAND.has(items[h].kind)&&good([items[h]]))h++;if(h>hi){hi=h;ch=true;}
        if(items[hi]&&OPERAND.has(items[hi].kind)&&t.kind!=='vulg'&&!/^(?:th|rd|nd|st|ths|rds)$/.test(items[hi].v||''))fl.add('touch');
        if(items[hi]?.kind==='slash'&&cls.get(hi)?.t==='frac'){hi=cls.get(hi).c;ch=true;continue;}
        if(items[hi]?.kind==='slash')fl.add('touch');
        let p=hi;if(items[p]?.kind==='sp'&&!items[p].nl)p++;
        if(isOp(items[p])){let [b,c]=right(items,p+1);if(b<c&&good(items.slice(b,c))&&!items.slice(p,b).some(x=>x.nl)){
          // "= 2.5 m" keep the unit out; a word right after an en dash is prose
          hi=c;ch=true;}}
        // function / symbol product written with a space
        if(!ch&&items[hi]?.kind==='sp'&&!items[hi].nl){const q=items[hi+1];const mathy=q&&(q.kind==='func'||q.kind==='sqrt'||(q.kind==='var')||(q.kind==='word'&&SYM(q.v)&&['sup','sub'].includes(items[hi+2]?.kind)&&!UNITRE.test(q.v)));
          if(mathy){const [b,c]=right(items,hi+1);if(b<c&&good(items.slice(b,c))){hi=c;ch=true;}}}
      }
      while(items[hi-1]?.kind==='sp')hi--;
      while(lo<hi-1&&['sp','comma'].includes(items[lo].kind))lo++;
      // reached back into the formula before it: they are one formula
      while(runs.length&&runs[runs.length-1].hi>lo){const p=runs.pop();reps.pop();lo=Math.min(lo,p.lo);p.fl.forEach(z=>fl.add(z));}
      runs.push({lo,hi,fl});
      if(items[lo].kind==='sub'&&!t.raw&&!t.half&&lo>0)fl.add('base');
      const run=items.slice(lo,hi);
      if(run.some((x,z)=>x.kind==='sub'&&/^[A-Za-z]+$/.test(x.src??'')&&run[z+1]?.kind==='word'&&/^[a-z]{2,}$/.test(run[z+1].v)))fl.add('base');
      if(/\de-?\d/.test(srcOf(s,run)))fl.add('base');
      if(!okItems(run.filter(x=>!['op','rel','sp','slash','comma'].includes(x.kind)))){fl.add('odd');}
      if(hasUnitSlash(s,run,ctx))fl.add('unitin');
      // doubtful extents
      (function chk(its){its.forEach((x,i)=>{if(x.items)chk(x.items);if(x.kind!=='slash')return;const r=classify(s,its,i,ctx);if(r.t!=='frac')return;
        let p=r.a-1;while(its[p]?.kind==='sp')p--;let q=r.c;const spq=its[q]?.kind==='sp';while(its[q]?.kind==='sp')q++;
        const P=its[p],Q=its[q];const pm=x=>x?.kind==='op'&&/[+\-−–±∓]/.test(x.c);const binary=pm(P)&&p>0&&its.slice(0,p).some(z=>OPERAND.has(z.kind))&&its[p-1]?.kind!=='rel'&&!(its[p-1]?.kind==='sp'&&['rel'].includes(its[p-2]?.kind));
        const conic=/^\(?[xyzXY](?:²|\[SUP\]2\[\/SUP\])\)?$/.test(r.ns);
        const pure=/^\d+$/.test(r.ns)&&/^\d+$/.test(r.ds);
        if((pm(Q)||binary)&&!simplePi(r.ns,r.ds)&&!conic)fl.add('pm');
        if(spq&&Q&&OPERAND.has(Q.kind)&&okItems([Q])&&!pure)fl.add('juxt');
        if(its[r.a-1]?.kind==='sp'&&P&&OPERAND.has(P.kind)&&P.kind!=='word'&&!pure)fl.add('juxt');
        if(/^[1357]$/.test(r.ns)&&/^2\D/.test(r.ds))fl.add('half');
        if(Q?.kind==='slash'||P?.kind==='slash')fl.add('chain');
        // 8.1 × 10⁶/2.2 × 10⁹ : the text alone does not say what is underneath
        if(Q?.kind==='op'&&/[×·⋅*]/.test(Q.c)){let z=q+1;while(its[z]?.kind==='sp')z++;if(its[z]?.v==='10'&&its[z+1]?.kind==='sup')fl.add('sci');
          if(its[q-1]?.kind!=='sp'&&!['grp','frac'].includes(its[q-1]?.kind))fl.add('sci');
          if(!pure&&(/\d\.\d/.test(r.ds)||/10/.test(r.ns)||(P?.kind==='op'&&P.c==='×'))&&its[q-1]?.kind==='sp'&&/^[\d.]+$/.test(r.ds))fl.add('sci');}  // 20/5×10, 831 × 0.4/8.31 × 250
        // 7×10 + 8×12 + 3×16/20 : was the whole sum on top?
        {let z=p;while(its[z]?.kind==='op'&&/[×·⋅*]/.test(its[z].c)){z--;while(z>=0&&(OPERAND.has(its[z].kind)||(its[z].kind==='sp'&&!['op','rel'].includes(its[z-1]?.kind))))z--;while(its[z]?.kind==='sp')z--;}if(z!==p&&pm(its[z])&&z>0)fl.add('pm');}
        if(P?.kind==='word'&&its[r.a-1]?.kind==='sp'&&(its!==items||['num','sub','sup'].includes(its[p-1]?.kind))&&SYM(P.v))fl.add('juxt');
      });})(run);
      let out;const src=srcOf(s,run);
      try{const m={...ctx,flags:fl};out=tex(run,m);katex.renderToString(out,{throwOnError:true,strict:'ignore'});}catch(e){fl.add('err:'+e.message.slice(0,60));out=null;}
      reps.push({a:run[0].a,b:run[run.length-1].b,src,tex:out,flags:[...fl]});
      for(let z=lo;z<hi;z++)used[z]=true;k=hi-1;
    }
  }
  level(tok(s));
  return {reps,flags};}
module.exports={convert,tok,tex,mathSeq};
