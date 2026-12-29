// Reads flat maths (sin x/2, ½mv², [SUP]…[/SUP]) into tokens and writes it as LaTeX.
const FUNCS={sin:'\\sin',cos:'\\cos',tan:'\\tan',cot:'\\cot',sec:'\\sec',cosec:'\\operatorname{cosec}',csc:'\\csc',log:'\\log',ln:'\\ln',exp:'\\exp',arg:'\\arg',sinh:'\\sinh',cosh:'\\cosh'};
const UPR=new Set(['KE','PE','TE','rms','max','min','avg','net','emf','EMF','pH','VR','SHM','cm','CM','Re','Im','var','Var','mol','eff','RQ']);
const UPRM=new Set(['CV','SD','AM','GM','HM','MD']);
const SUBN={Cp:'C_{p}',Cv:'C_{v}',CV:'C_{V}',CP:'C_{P}',Kp:'K_{p}',Kc:'K_{c}',Ka:'K_{a}',Kb:'K_{b}',Kw:'K_{w}',Ksp:'K_{\\mathrm{sp}}',RE:'R_{E}',ME:'M_{E}',PA:'P_{A}',PB:'P_{B}',nPr:'{}^{n}P_{r}',nCr:'{}^{n}C_{r}',kB:'k_{B}',Ea:'E_{a}',Tb:'T_{b}',KH:'K_{H}',Pi:'P_{i}',Tf:'T_{f}'};
const SPLITSUB=new Set('Cu Al Fe Ag Au Zn Pb Hg He Ne Ar avg av max min earth moon rms cm net eff new old sun ext int gas rel sat mix app obs air water iron total final initial cell solution solute solvent body planet stone cyl sph enc'.split(' '));
const GREEK={α:'\\alpha',β:'\\beta',γ:'\\gamma',δ:'\\delta',ε:'\\varepsilon',ϵ:'\\varepsilon',ζ:'\\zeta',η:'\\eta',θ:'\\theta',ι:'\\iota',κ:'\\kappa',λ:'\\lambda',μ:'\\mu',µ:'\\mu',ν:'\\nu',ξ:'\\xi',π:'\\pi',ρ:'\\rho',σ:'\\sigma',τ:'\\tau',φ:'\\phi',ϕ:'\\phi',χ:'\\chi',ψ:'\\psi',ω:'\\omega',Γ:'\\Gamma',Δ:'\\Delta',Θ:'\\Theta',Λ:'\\Lambda',Σ:'\\Sigma',Φ:'\\Phi',Ψ:'\\Psi',Ω:'\\Omega','∞':'\\infty','ℏ':'\\hbar','ħ':'\\hbar','∅':'\\emptyset','ℓ':'\\ell','ℝ':'\\mathbb{R}','ℤ':'\\mathbb{Z}','ℕ':'\\mathbb{N}','∂':'\\partial','î':'\\hat{i}','ĵ':'\\hat{j}'};
const OPS={'+':'+','-':'-','−':'-','–':'-','×':'\\times ','·':'\\cdot ','⋅':'\\cdot ','∙':'\\cdot ','*':'\\times ','÷':'\\div ','±':'\\pm ','∓':'\\mp ','∪':'\\cup ','∩':'\\cap '};
const RELS={'=':'=','≠':'\\neq ','<':'<','>':'>','≤':'\\leq ','≥':'\\geq ','≈':'\\approx ','∝':'\\propto ','≡':'\\equiv ','∈':'\\in ','≃':'\\simeq ','≅':'\\cong '};
const SUPC='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᴸᵀˣʸᵃᵇᵏᵐ',SUPV='0123456789+-=()niLTxyabkm',SUBC='₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜᵢⱼᵣᵥ',SUBV='0123456789+-=()aeoxhklmnpstijrv';
const VULG={'½':[1,2],'¼':[1,4],'¾':[3,4],'⅓':[1,3],'⅔':[2,3],'⅕':[1,5],'⅛':[1,8]};
const NOTSYM=new Set('th rd nd st of or and is in to by on if for the per so as be we it no an at are was has not but its any all one two six ten way end day low top bit net gas ion air big old new sum see let use try get say via due etc due rev rad non low out off up do go he me my us am than that then thus with from this when into over also each only both same less more gives give find area work heat time mass wave root part term even odd real pure unit rate load arm body cell base acid salt iron zinc'.split(' '));
const U='(?:km|cm|mm|nm|μm|µm|m|s|h|hr|min|kg|mg|μg|g|N|J|kJ|W|kW|V|mV|C|mol|mmol|K|L|mL|dL|A|T|Wb|Hz|Pa|kPa|atm|eV|MeV|rad|rev|bar|dyne|dyn|erg|cal|kcal|mOsmol|osmol|molecules|beats|deg|cycles|year|day|hour|sec|second|minute|unit|ms|μs|bp|amu|u|Å|mm Hg)';
const X='(?:\\[SUP\\][-−\\d]+\\[/SUP\\]|[²³⁴⁰¹⁻]+)?';
const UNITRE=new RegExp(`^(?:°C|${U}${X}(?:[·. ⋅]${U}${X})*)$`);
const VARLIKE=new Set(['m/V','V/A','m/A','A/V','C/V','V/C','V/T','T/V','m/h','A/L','L/A','m/L','m/T','L/V','V/L','L/T','T/L','C/A','A/C','V/K','K/V','T/m','A/T','h/m','A/s','V/s','s/V','m/K','L/m','L/g','T/g','V/g','g/K','W/g','h/g','C/K','K/C','K/A','T/K','T/A','L/K','h/L','m/kg','s/h','s/m','W/A','N/A','g/m','T/W','h/T','C/L','s/A','C/T','V/W','W/V','W/N','m/N','A/N','N/V']);

const isDig=c=>c>='0'&&c<='9';
function tok(s,opt={}){
  let i=0;const n=s.length;
  function seq(close,forceEnd){
    const items=[];
    while(i<n){
      const st=i,c=s[i];
      const push=(kind,o={})=>{items.push({kind,a:st,b:i,...o});};
      if(forceEnd&&s.startsWith(forceEnd,i)){return items;}
      if(close&&(c===')'||c===']'||c==='}')&&!s.startsWith('[/',i)){return items;}
      if(/\s/.test(c)){while(i<n&&/\s/.test(s[i]))i++;push('sp',{nl:s.slice(st,i).includes('\n')});continue;}
      let m;
      if(s.startsWith('[SUP]',i)||s.startsWith('[SUB]',i)){
        const t=s.slice(i+1,i+4),end=s.indexOf(`[/${t}]`,i);
        if(end<0){i++;push('bad');continue;}
        i+=5;const inner=seq(null,`[/${t}]`);i=end+6;
        if(t==='SUB'){const h=s.slice(st+5,end),tl=/^[a-z]+/.exec(s.slice(i));if(/^[A-Za-z]$/.test(h)&&tl&&SPLITSUB.has(h+tl[0])){i+=tl[0].length;push('sub',{v:h+tl[0]});continue;}}push(t==='SUP'?'sup':'sub',{items:inner,src:s.slice(st+5,end)});continue;}
      if(s.startsWith('[/',i)||s.startsWith('[[',i)){i+=2;while(i<n&&s[i]!==']')i++;while(s[i]===']')i++;push('bad');continue;}
      if((m=/^<\/?[a-z][^>]*>/i.exec(s.slice(i)))){i+=m[0].length;push('bad');continue;}
      if((m=/^(?:https?:|www\.)\S+/.exec(s.slice(i)))){i+=m[0].length;push('bad');continue;}
      if(SUPC.includes(c)){let v='';while(i<n&&SUPC.includes(s[i]))v+=SUPV[SUPC.indexOf(s[i++])];if(v==='-'&&s[i]==='½'){i++;push('sup',{raw:'-\\frac{1}{2}'});continue;}push('sup',{v});continue;}
      if(SUBC.includes(c)){let v='';while(i<n&&SUBC.includes(s[i]))v+=SUBV[SUBC.indexOf(s[i++])];push('sub',{v});continue;}
      if(isDig(c)||(c==='.'&&isDig(s[i+1]||''))){m=/^(?:\d{1,3}(?:,\d{3})+(?!\d)|\d*)(?:\.\d+)?/.exec(s.slice(i));i+=m[0].length;push('num',{v:m[0]});continue;}
      if(c==='½'&&/(?:^|[^A-Za-z])t$/.test(s.slice(0,i))){i++;push('sub',{raw:'\\frac{1}{2}',half:1});continue;}
      if(VULG[c]){i++;push('vulg',{v:VULG[c]});continue;}
      if(/[A-Za-zÀ-ÖØ-íïñ-öø-ÿ]/.test(c)&&!GREEK[c]){
        m=/^[A-Za-zÀ-ÖØ-íïñ-öø-ÿ]+/.exec(s.slice(i));let w=m[0];
        const nx=s[i+w.length]||'';
        if('⃗̂̄→'.slice(0,-1).includes(nx)&&nx){if(w.length>1){w=w.slice(0,-1);}else{i+=2;push('var',{tex:(nx==='⃗'?'\\vec':nx==='̂'?'\\hat':'\\bar')+`{${w}}`});continue;}}
        const f=/^(cosec|sin|cos|tan|cot|sec|csc|log|ln|arg)([a-zA-Z]?)$/.exec(w);
        if(f){i+=f[1].length;push('func',{tex:FUNCS[f[1]],v:f[1]});continue;}
        if(w==='at'&&/^(?:²|\[SUP\]2)/.test(s.slice(i+2))){i+=2;push('var',{tex:'at'});continue;}
        i+=w.length;push('word',{v:w});continue;}
      if(GREEK[c]){i++;if(s[i]==='⃗'){i++;push('var',{tex:`\\vec{${GREEK[c]}}`});}else if(s[i]==='̂'){i++;push('var',{tex:`\\hat{${GREEK[c]}}`});}else push('var',{tex:GREEK[c]+(/^\\[a-z]+$/i.test(GREEK[c])?' ':''),gk:c});continue;}
      if(c==='√'){
        i++;if(s[i]==='('){i++;const inner=seq(true);if(i<n){i++;push('sqrt',{items:inner});}else push('bad');continue;}
        m=/^(?:\d+(?:\.\d+)?|[A-Za-zπ-ωα-ο])/.exec(s.slice(i));if(m){const a0=i;i+=m[0].length;push('sqrt',{items:[isDig(m[0][0])?{kind:'num',v:m[0],a:a0,b:i}:GREEK[m[0]]?{kind:'var',tex:GREEK[m[0]],a:a0,b:i}:{kind:'word',v:m[0],a:a0,b:i}]});}else push('bad');continue;}
      if(c==='['&&(m=/^\[((?:[A-Z][a-z]?[₀-₉]*)+)([⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻])?\]/.exec(s.slice(i)))&&/^(?:NO|.*[A-Z][a-z].*|.*[A-Z].*[A-Z].*)$/.test(m[1])&&!/^[MLTAKQ₀-₉]+$/.test(m[1])){
        const sb=m[1].replace(/([A-Za-z]+)([₀-₉]*)/g,(x,l,d)=>`\\mathrm{${l}}`+(d?`_{${[...d].map(y=>SUBV[SUBC.indexOf(y)]).join('')}}`:'')),ch=m[2]?`^{${[...m[2]].map(y=>SUPV[SUPC.indexOf(y)]).join('')}}`:'';
        i+=m[0].length;push('var',{tex:`[${sb}${ch}]`});continue;}
      if(c==='('||c==='['||c==='{'){
        const save=i;i++;const inner=seq(true);
        if(i<n){const cl=s[i];i++;push('grp',{items:inner,o:c,c:cl});}else{i=save+1;push('bad');}continue;}
      if(c==='|'){ // absolute value: up to the next bar, if everything inside is maths
        const e=s.indexOf('|',i+1);
        if(e>0&&e-i<70){const save=i;const sub=tok(s.slice(i+1,e));if(sub.length&&sub[0].kind!=='sp'&&sub[sub.length-1].kind!=='sp'&&mathSeq(sub)){shift(sub,i+1);i=e+1;push('grp',{items:sub,o:'|',c:'|'});continue;}i=save;}
        i++;push('bad');continue;}
      if(c==='/'){i++;push('slash');continue;}
      if(c==='*'&&(s[i+1]==='*'||s[i-1]==='*')){i++;push('bad');continue;}
      if(c==='∑'||c==='∏'){i++;push('func',{tex:c==='∑'?'\\sum':'\\prod',v:c});continue;}
      if(OPS[c]){i++;push('op',{tex:OPS[c],c});continue;}
      if(RELS[c]){i++;push('rel',{tex:RELS[c],c});continue;}
      if(c==='!'){i++;push('post',{tex:'!'});continue;}
      if(c==='°'){i++;push('post',{tex:'^{\\circ}'});continue;}
      if(c==="'"||c==='′'){i++;push('post',{tex:"'"});continue;}
      if(c==='%'){i++;push('post',{tex:'\\%'});continue;}
      if(c===','||c===';'||c===':'){i++;push('comma',{tex:c+'\\ ',c});continue;}
      i++;push('bad');
    }
    return items;
  }
  return seq(null);
}
function shift(items,d){for(const t of items){t.a+=d;t.b+=d;if(t.items)shift(t.items,d);}}
const SYM=w=>w.length===1||UPR.has(w)||w in SUBN||(w.length<=5&&!NOTSYM.has(w.toLowerCase())&&(/^[A-Z]{1,2}[a-z]?$|^d[a-zA-Z]$|^[a-zA-Z]{2}$|^[A-Zmnkpqghrtuvd]+$|^(?:mgh|mgR|mgL|mgl|nRT|RT|GMm|abc|xyz|mvr|kBT|hc|qvB|BIL|neA|ghA|gR|gh|mrω)$/.test(w)));
// whole sequence is maths (used for the contents of a bracket)
function mathSeq(items){
  let any=false;
  for(let k=0;k<items.length;k++){const t=items[k];
    if(t.kind==='bad'||t.nl)return false;
    if(t.kind==='word'){if(!SYM(t.v))return false;if(items[k+1]?.kind==='sp'&&items[k+2]?.kind==='word'&&t.v.length>1)return false;}
    if((t.kind==='grp'||t.kind==='sqrt')&&!mathSeq(t.items))return false;
    if((t.kind==='sup'||t.kind==='sub')&&t.items&&!scriptOK(t))return false;
    if(t.kind!=='sp')any=true;}
  return any;}
const scriptOK=t=>!t.items||mathSeq(t.items)||/^[A-Za-z]+$/.test(t.src);
const OPERAND=new Set(['num','vulg','word','var','sqrt','grp','func','sup','sub','post']);
const esc=v=>v;
function wordTex(t,ctx){const w=t.v;if(SUBN[w]&&!(w.length===2&&ctx.subject==='Mathematics'))return SUBN[w];if(ctx.subject==='Mathematics'&&UPRM.has(w))return `\\mathrm{${w}}`;if(w.length===1)return ctx.chem&&ctx.inBr?`\\mathrm{${w}}`:w;if(UPR.has(w)||(ctx.chem&&/^(?:[A-Z][a-z]?)+$/.test(w)&&(ctx.inBr)))return `\\mathrm{${w}}`;return w;}
const needTall=x=>/\\frac|\\sqrt/.test(x);
function br(o,c,x){const L={'{':'\\{','(':'(','[':'[','|':'|'}[o],R={'}':'\\}',')':')',']':']','|':'|'}[c];return needTall(x)||o==='|'?`\\left${L}${x}\\right${R}`:`${L}${x}${R}`;}
// an element symbol inside a chemical formula: H₂, O₂(g), Na⁺, NH₃
function isChem(items,k){const t=items[k],q=items[k+1];if(!t||t.kind!=='word'||!/^(?:[A-Z][a-z]?)+$/.test(t.v)||!q)return false;
  const many=(t.v.match(/[A-Z]/g)||[]).length>1||/^[ONHF]$/.test(t.v)||/^(?:Na|Cl|Br|Ca|Mg|Al|Cu|Zn|Fe|Ag|Pb|Sn|Mn|Cr|Li|Ba)$/.test(t.v);
  const dig=q.kind==='sub'&&/^[2-9]$/.test(q.v??q.src??''),chg=q.kind==='sup'&&/[+\-−]$/.test(q.v??q.src??''),st=q.kind==='grp'&&q.items.length===1&&/^(?:g|s|l|aq)$/.test(q.items[0].v||'');
  return many&&(dig||chg||st);}
const strip=items=>{let a=0,b=items.length;while(a<b&&items[a].kind==='sp')a++;while(b>a&&items[b-1].kind==='sp')b--;return items.slice(a,b);};
// tex of a sequence with its fractions folded
function tex(items0,ctx){
  const items=fold(strip(items0),ctx);let o='';
  for(let k=0;k<items.length;k++){const t=items[k],p=items[k-1];o+=tex1(t,ctx,items,k);}
  return o.replace(/ +/g,' ').replace(/ (?=[}_^)\],]|$)/g,'').trim();}
function tex1(t,ctx,items=[],k=0){
  switch(t.kind){
    case 'sp':{const p=items[k-1],q=items[k+1];if(!p||!q)return '';if(p.kind==='op'||p.kind==='rel'||q.kind==='op'||q.kind==='rel'||p.kind==='comma'||p.kind==='func'||q.kind==='func'||(p.kind==='sup'&&items[k-2]?.kind==='func'))return ' ';return '\\,';}
    case 'num':return t.v.replace(/,/g,'{,}');
    case 'vulg':return `\\frac{${t.v[0]}}{${t.v[1]}}`;
    case 'word':{const p=items[k-1],q=items[k+1];
      if(p?.kind==='sp'&&['num','sup'].includes(items[k-2]?.kind)&&UNITRE.test(t.v)&&!(items[k-2].kind==='sup'&&items[k-3]?.kind!=='num'))return `\\mathrm{${t.v}}`;
      if(ctx.chem&&isChem(items,k))return `\\mathrm{${t.v}}`;
      return wordTex(t,ctx);}
    case 'var':return t.tex;
    case 'func':{return t.tex+' ';}
    case 'op':{return t.tex;}
    case 'rel':return t.tex;
    case 'post':case 'comma':return t.tex;
    case 'sup':case 'sub':{if(t.raw)return (t.kind==='sup'?'^':'_')+`{${t.raw}}`;const x=t.v!==undefined?(/^[A-Za-z]{2,}$/.test(t.v)?`\\mathrm{${t.v}}`:t.v):(/^[A-Za-z]{2,}$/.test(t.src)?`\\mathrm{${t.src}}`:tex(t.items,ctx));return (t.kind==='sup'&&k>0&&['op','rel','sp','comma','func'].includes(items[k-1]?.kind)?'{}^':t.kind==='sup'?'^':'_')+`{${x}}`;}
    case 'sqrt':{const its=t.items.slice();return `\\sqrt{${tex(its,ctx)}}`;}
    case 'grp':return br(t.o,t.c,tex(t.items,{...ctx,inBr:ctx.inBr||(t.o==='['&&t.items.length>0&&/^[A-Z]/.test(t.items[0].v||'')&&!t.items.some(x=>['op','post','comma','sp'].includes(x.kind)))}));
    case 'frac':return `\\frac{${tex(unwrap(t.n),ctx)}}{${tex(unwrap(t.d),ctx)}}`;
  }
  throw new Error('tex '+t.kind);}
function unwrap(items){items=strip(items);if(items.length===1&&items[0].kind==='grp'&&items[0].o!=='|'&&items[0].o!=='{'&&!items[0].items.some(x=>x.kind==='comma')&&!(items[0].o==='['&&!items[0].items.some(x=>x.kind==='op')))return strip(items[0].items);return items;}
// Chain of factors ending at k (exclusive) going left / starting at k going right.
function left(items,k){
  let a=k;while(a>0&&items[a-1].kind==='sp')a--;const e=a;
  for(;;){
    const t=items[a-1];if(!t||!OPERAND.has(t.kind))break;
    a--;
    // function written with a space: "sin x", "cos² θ", or a space product after one
    if(items[a-1]?.kind==='sp'&&!items[a-1].nl){const q=items[a-2];
      if(q?.kind==='func'||((q?.kind==='sup'||q?.kind==='sub')&&items[a-3]?.kind==='func'))a--;}
  }
  if(e-a===2&&items[a].kind==='num'&&items[a].v==='10'&&items[a+1].kind==='sup'){let p=a-1;if(items[p]?.kind==='sp')p--;if(items[p]?.kind==='op'&&items[p].c==='×'){p--;if(items[p]?.kind==='sp')p--;if(items[p]?.kind==='num'&&!['sup','sub','slash','word','var'].includes(items[p-1]?.kind))a=p;}}
  return [a,e];}
function right(items,k,lone){
  let a=k;while(items[a]?.kind==='sp')a++;const st=a;
  if(items[a]?.kind==='op'&&/[-−–]/.test(items[a].c)&&OPERAND.has(items[a+1]?.kind))a++;
  const g0=items[a]?.kind==='grp'&&items[a].o==='('&&lone;
  // d/dt(…) : the derivative of what follows, not d over all of it
  if(items[st]?.kind==='word'&&/^d[a-zA-Z]$/.test(items[st].v)&&items[k-2]?.kind==='word'&&items[k-2].v==='d'&&items[k-3]?.kind!=='var')return [st,st+1];
  while(a<items.length&&OPERAND.has(items[a].kind)){
    const t=items[a];
    if(g0&&a>st&&!['sup','sub','post'].includes(t.kind))break; // (1)/(2)gt²
    if(t.kind==='word'&&/^(?:th|rd|nd|st|ths|rds)$/.test(t.v)&&items[a-1]?.kind==='num')break;
    a++;
    if(t.gk==='Δ'&&items[a]?.kind==='sp'&&items[a+1]?.kind==='word'&&items[a+1].v.length===1)a++;
    let f=t.kind==='func';
    if(f){while(items[a]?.kind==='sup'||items[a]?.kind==='sub')a++;if(items[a]?.kind==='sp'&&!items[a].nl&&items[a+1]&&['num','var','word','sqrt','grp'].includes(items[a+1].kind))a++;}
  }
  return [st,a];}
const HALF=/^(?:[1357]|[1-9])$/;
function fold(items,ctx){
  let out=items.slice();
  for(let k=0;k<out.length;k++){
    if(out[k].kind!=='slash')continue;
    const [a,e]=left(out,k);let [b,c]=right(out,k+1,e-a===1&&out[a].kind==='grp'&&out[a].o==='(');
    if(a>=e||b>=c)throw new Error('slash');
    const n=out.slice(a,e);let d=out.slice(b,c);
    // 1/2mv² , 3/2kT : a half in front, not 1 over 2mv²
    if(n.length===1&&n[0].kind==='num'&&d.length>1&&d[0].kind==='num'&&d[0].v==='2'&&/^[1357]$/.test(n[0].v)&&ctx.half){c=b+1;d=out.slice(b,c);}
    if(n.some(x=>x.kind==='frac'||x.kind==='vulg'))ctx.flags?.add('chain');
    out.splice(a,c-a,{kind:'frac',n,d,a:n[0].a,b:d[d.length-1].b});
    k=a;
  }
  // {a}{b}: a \\frac whose command was lost on import
  for(let k=0;k+1<out.length;k++){const p=out[k],q=out[k+1];if(p.kind==='grp'&&q.kind==='grp'&&p.o==='{'&&p.c==='}'&&q.o==='{'&&q.c==='}')out.splice(k,2,{kind:'frac',n:p.items,d:q.items,a:p.a,b:q.b});}
  // (1/2)mv²: the bracket only held the fraction together
  return out.map((t,i)=>{
    if(t.kind!=='grp'||t.o!=='(')return t;const inner=strip(t.items);
    const p=out[i-1],q=out[i+1];
    if(!q||!['word','var','sqrt'].includes(q.kind))return t;
    if(p&&!(p.kind==='op'||p.kind==='rel'||(p.kind==='sp'&&(!out[i-2]||['op','rel'].includes(out[i-2].kind)))))return t;
    if(!inner.some(x=>x.kind==='slash')||inner.some(x=>!['slash','num'].includes(x.kind)))return t;
    try{const f=fold(inner,ctx);return f.length===1?{...f[0],a:t.a,b:t.b}:t;}catch{return t;}
  });}
module.exports={isChem,tok,mathSeq,left,right,fold,tex,strip,SYM,UNITRE,VARLIKE,OPERAND,OPS};
