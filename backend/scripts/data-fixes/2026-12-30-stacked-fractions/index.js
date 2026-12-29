/**
 * One-off data fix: stacked fractions for the question bank (30 Dec 2026).
 *
 * The bank was filled between 15 Nov and 15 Dec 2026, before docs/Atlas_Question_Writing_Format.md
 * existed, so its maths is typed flat ("F/4", "(1/2)mv²") or carries \( … \) codes that lost their
 * commands on import. This rewrites it in the same $…$ format bulk upload uses.
 *
 *   node scripts/data-fixes/2026-12-30-stacked-fractions                 → dry run: counts and checks
 *   node scripts/data-fixes/2026-12-30-stacked-fractions --show CODE …   → prints those questions
 *   node scripts/data-fixes/2026-12-30-stacked-fractions --apply         → backs up the rows, then writes
 *   node scripts/data-fixes/2026-12-30-stacked-fractions --restore FILE  → puts a backup back
 *
 * Wording, numbers and answer keys stay the same. repairs.js lists the rows whose brackets had been
 * lost ("tan(x/2) = sin x/1 + cos x"), each checked against its solution. In explanations, anything
 * whose meaning is not certain from the text keeps its slash.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '..', '.env') });
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const katex = require('../../../../node_modules/katex');
const C = require('./tex.js');
const D = require('./convert.js');
const REPAIRS = require('./repairs.js');

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const COLUMNS = ['question', 'options', 'answer', 'explanation'];

const applyRepairs=(code,v)=>{for(const [a,b] of REPAIRS[code]||[]){if(a[0]==='='){if(v===a.slice(1))return b;}else if(v.includes(a))v=v.split(a).join(b);}return v;};
// 1 L/1000 mL : a conversion factor, number and unit above and below
const UW='(km|cm|mm|m|mL|L|min|day|h|s|miles|mile|mg|kg|g|mol|J)([²³]?)';
const UF=new RegExp(`(\\()?([\\d.,]*\\d) ${UW} ?/ ?([\\d.,]*\\d) ${UW}(?![A-Za-z²³⁻°/·])(\\))?([²³]?)`,'g');
const P2={'²':'^{2}','³':'^{3}'};
const unitFrac=v=>v.replace(UF,(m,o,a,u,p,b,w,q,c,e)=>{if(!!o!==!!c||(e&&!c))return m;const f=`\\frac{${a}\\,\\mathrm{${u}}${P2[p]||''}}{${b}\\,\\mathrm{${w}}${P2[q]||''}}`;return o?`$\\left(${f}\\right)${P2[e]||''}$`:`$${f}$`;}).replace(/√\((\d+)\.\)/g,'√($1).');
const UN='(?:rad\\/s²|rad\\/s|m\\/s²|m\\/s|kg·m²\\/s|kg·m\\/s|N·m|m|N)';
// \( … \) : a whole formula whose code marks were left visible
function inner(x,ctx,fl){
  x=x.trim();let tail='';const u=new RegExp(`^(.*\\S)\\s+(${UN})$`).exec(x);if(u&&/[\d)}îĵ\u0302]$/.test(u[1])){x=u[1];tail=' '+u[2];}
  let t=x.replace(/_⊥/g,'\u0001').replace(/→/g,'\u0002');
  const seq=z=>{z=z.trim();if(!z)return '';const it=C.tok(z);if(!C.mathSeq(it)){fl.push(z);throw new Error('seq '+z);}return C.tex(it,{...ctx,flags:new Set()});};
  const K={'\u0001':'_{\\perp}','\u0002':' \\to ','⇒':' \\Rightarrow ','∥':' \\parallel ','⊥':' \\perp ',constant:'\\text{constant}'};
  const run=z=>z.split(/(\u0001|\u0002|⇒|∥|⊥|\bconstant\b)/).map(p=>K[p]||seq(p)).join('');
  const done=o=>{katex.renderToString(o,{throwOnError:true,strict:'ignore'});return `$${o}$${tail}`;};
  const mat=t.split('{vmatrix}');
  if(mat.length===3)return done(run(mat[0])+' \\begin{vmatrix} '+mat[1].split('\\\\').map(l=>l.split('&').map(seq).join(' & ')).join(' \\\\ ')+' \\end{vmatrix} '+run(mat[2]));
  if(/^dL\u0001\/dt = 0$/.test(t))return done('\\frac{dL_{\\perp}}{dt} = 0');
  if(/⇒|∥|⊥|constant/.test(t))return done(run(t));
  const parts=t.split(/(\u0001|\u0002)/);let o='';
  for(const p of parts){if(p==='\u0001'){o+='_{\\perp}';continue;}if(p==='\u0002'){o+=' \\to ';continue;}if(!p.trim())continue;
    const items=C.tok(p);if(!C.mathSeq(items)){fl.push(p);return null;}o+=C.tex(items,{...ctx,flags:new Set()});}
  katex.renderToString(o,{throwOnError:true,strict:'ignore'});
  return `$${o}$${tail}`;}
// The same sign typed another way: ∆ for Δ, 2^(1/3) for a raised 1/3, √[…] for √(…), n₍g₎ for a lowered g
function tidy(s){
  s=s.replace(/∆/g,'Δ').replace(/\^\(([^()]*\/[^()]*)\)/g,'[SUP]$1[/SUP]').replace(/₍(\w)₎/g,'[SUB]$1[/SUB]').replace(/√\((K|Kc)\.\)/g,'√($1).');
  for(let i;(i=s.indexOf('√['))>=0;){let d=0,k=i+1;for(;k<s.length;k++){if(s[k]==='[')d++;else if(s[k]===']'&&--d===0)break;}
    if(k>=s.length||/\[\/?SU/.test(s.slice(i+1,k+1)))break;s=s.slice(0,i+1)+'('+s.slice(i+2,k)+')'+s.slice(k+1);}
  return s;}
// A formula that touches a letter, a slash or a raised part was cut in the wrong place
const EDGE_L=/[\/^_,·×…⅙⅖∫\p{L}\p{N}\])}$]/u,EDGE_R=/[_^⁄\[…$\p{L}]/u;
const touches=(before,after)=>EDGE_L.test(before.slice(-1))||(EDGE_R.test(after[0]||'')&&!/^(th|rd|nd|st)\b/.test(after));
function field(q,f,v,log){
  if(!v)return v;const ctx={subject:q.subject,chem:q.subject==='Chemistry',bio:/bio/i.test(q.subject)};const code=q.question_code;
  if(REPAIRS.SKIP[code]?.includes(v))return v;
  const rep=applyRepairs(code,v);let s=unitFrac(/[\/½¼¾⅓⅔]|\}\{/.test(rep)?tidy(rep):rep);
  if(/\\\(/.test(s))s=s.replace(/\\\((.*?)\\\)/gs,(m,x)=>{const fl=[];let r=null;try{r=inner(x,ctx,fl);}catch(e){fl.push('err '+e.message);}if(!r){log.raw.push([code,f,m,fl.join(';')]);return m;}log.paren.push([code,f,m,r]);return r;});
  if(!/[\/½¼¾⅓⅔]/.test(s)&&!/\}\{/.test(s))return s;
  // text already between $ signs is finished; so is any \( … \) that could not be read
  let used=0;const segs=s.split(/(\$[^$]*\$|\\\(.*?\\\))/s);let out='';
  for(const [gi,g] of segs.entries()){if(/^(\$|\\\()/.test(g)){out+=g;used++;continue;}
    const r=D.convert(g,ctx);let w=g;
    for(const x of r.reps.slice().sort((a,b)=>b.a-a.a)){const fl=x.flags;const bad=!x.tex||fl.some(z=>/^err|chain|touch|unitin|base|odd|sci/.test(z));const doubt=bad||fl.some(z=>/^(pm|juxt|half)$/.test(z));
      const cut=touches(x.a?g.slice(0,x.a):out,x.b<g.length?g.slice(x.b):segs[gi+1]||'');
      const ok=f[0]==='E'?!doubt&&!cut:!bad;
      (ok?(doubt?log.checked:log.auto):log.left).push([code,f,x.src,x.tex,fl.join(',')]);
      if(ok)used++;if(ok)w=w.slice(0,x.a)+`$${x.tex.trim()}$`+w.slice(x.b);}
    out+=w;}
  if(!used)return v;
  // a closing $ straight before a digit is not read as maths
  return out.replace(/\$[^$]*\$/g,(m,i)=>{let t=m;for(let p='';p!==t;){p=t;t=t.replace(/(\\mathrm\{(?:m|kg|J|mol|N|L|cm|K|A|V|W|Pa|rad)\}(?:\^\{-?\d\})?\\,)(mol|m|s|kg|K|L|N|A)(?=\^\{-\d\})/,'$1\\mathrm{$2}');}return /\d/.test(out[i+m.length]||'')?t+' ':t;});}

/** New values for a row (only the columns that change). An answer is converted exactly like the option it equals. */
function convertRow(q, log) {
  const n = {};
  const question = field(q, 'Q', q.question, log);
  const options = (q.options || []).map((o, i) => field(q, 'O' + (i + 1), o, log));
  const explanation = field(q, 'E', q.explanation, log);
  if (question !== q.question) n.question = question;
  if (options.some((o, i) => o !== q.options[i])) n.options = options;
  const at = q.answer ? q.options.indexOf(q.answer) : -1;
  if (at >= 0 && options[at] !== q.answer) n.answer = options[at];
  if (explanation !== q.explanation) n.explanation = explanation;
  return Object.keys(n).length ? n : null;
}

/** Problems that would make a converted row display or mark wrongly. */
function problems(q, n) {
  const out = [];
  const row = { ...q, ...n };
  for (const v of [n.question, ...(n.options || []), n.explanation].filter(Boolean)) {
    if ((v.match(/\$/g) || []).length % 2) out.push('unpaired $');
    if (/\\[()]/.test(v)) out.push('code left visible');
    for (const m of v.matchAll(/\$([^$]*)\$/g)) {
      try { katex.renderToString(m[1], { throwOnError: true, strict: 'ignore' }); } catch { out.push(`invalid formula ${m[0]}`); }
      if (/^\s|\s$/.test(m[1]) || /\d/.test(v[m.index + m[0].length] || '')) out.push(`$ would not be read: ${m[0]}`);
    }
    for (const s of v.split(/\$[^$]*\$/)) {
      for (const t of ['SUP', 'SUB']) if (s.split(`[${t}]`).length !== s.split(`[/${t}]`).length) out.push('formula splits a raised/lowered part');
      for (const m of s.matchAll(/√\(/g)) {
        let d = 0, k = m.index + 1;
        for (; k < s.length; k++) if (s[k] === '(') d++; else if (s[k] === ')' && --d === 0) break;
        if (k >= s.length) out.push('formula splits a root');
      }
    }
  }
  if (q.answer && q.options.includes(q.answer) && row.options.indexOf(row.answer) !== q.options.indexOf(q.answer)) out.push('answer no longer matches its option');
  if (new Set(row.options).size < new Set(q.options).size) out.push('two options became the same');
  return out;
}

async function loadAll() {
  const all = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from('mcqs').select('*').order('id').range(i, i + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

async function run(apply, show) {
  const rows = await loadAll();
  const log = { auto: [], checked: [], left: [], paren: [], raw: [] };
  const changes = [];
  for (const row of rows) {
    const next = convertRow(row, log);
    if (!next) continue;
    // An explanation that cannot be written cleanly stays as it is; a question or option may not.
    if (next.explanation && problems(row, { explanation: next.explanation }).length) { console.warn(`! ${row.question_code}: explanation left as it is`); delete next.explanation; }
    const bad = problems(row, next);
    if (bad.length) throw new Error(`${row.question_code}: ${bad.join('; ')}`);
    if (Object.keys(next).length) changes.push({ row, next });
  }
  for (const { row, next } of changes) if (show.includes(row.question_code)) console.log(row.question_code, JSON.stringify(next, null, 2));
  const n = k => changes.filter(c => c.next[k]).length;
  console.log(`${changes.length} of ${rows.length} questions change: ${n('question')} question texts, ${n('options')} option sets, ${n('explanation')} explanations.`);
  console.log(`Left with a slash because the text is not certain: ${log.left.length} formulas, ${log.left.filter(x => x[1][0] !== 'E').length} of them in questions or options.`);
  if (!apply) return console.log('Dry run — nothing written. Re-run with --apply to save.');

  const dir = path.join(__dirname, '..', 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `2026-12-30-stacked-fractions.before.${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(changes.map(c => c.row)));
  console.log(`Backup written: ${path.relative(process.cwd(), file)}`);

  let written = 0;
  const save = async ({ row, next }) => {
    // Only overwrite a row nobody edited since it was read.
    const { data, error } = await db.from('mcqs').update({ ...next, updatedAt: new Date().toISOString() })
      .eq('id', row.id).eq('question', row.question).eq('updatedAt', row.updatedAt).select('id');
    if (error) throw error;
    if (data?.length) written++; else console.warn(`! ${row.question_code}: changed since it was read — skipped`);
  };
  for (let i = 0; i < changes.length; i += 8) await Promise.all(changes.slice(i, i + 8).map(save));
  console.log(`Saved ${written} questions.`);
}

async function restore(file) {
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const row of rows) {
    const { error } = await db.from('mcqs').update({ ...Object.fromEntries(COLUMNS.map(c => [c, row[c]])), updatedAt: row.updatedAt }).eq('id', row.id);
    if (error) throw error;
  }
  console.log(`Restored ${rows.length} questions from ${file}`);
}

const args = process.argv.slice(2);
const at = args.indexOf('--restore');
(at !== -1 ? restore(args[at + 1]) : run(args.includes('--apply'), args.includes('--show') ? args.slice(args.indexOf('--show') + 1) : [])).catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
