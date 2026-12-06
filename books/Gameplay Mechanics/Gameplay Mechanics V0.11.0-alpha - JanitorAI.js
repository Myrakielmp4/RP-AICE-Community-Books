"use worker";
(function(){
// Compact read-only projections, no authority or state write.
const Extra=(()=>{
 const status=(status,result=null)=>({status,result});
 const bad=()=>status('invalid_snapshot');
 const id=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,7}$/.test(s);
 const integer=s=>typeof s==='string'&&/^(0|-?[1-9][0-9]{0,6})$/.test(s)&&Math.abs(Number(s))<=1000000?Number(s):null;
 const rows=(s,n)=>s==='~'?[]:s.split(',').length<=n?s.split(','):null;
 function request(w){
  if(typeof w!=='string'||!/^[a-z0-9_.,:|~\-]+$/.test(w)||/[^a-z0-9_.,:|~\-]/.test(w))return status('wrong_shape');
  if(w.length>200)return status('request_budget');
  const p=w.split('|'),op=p[0];
  if(p.length!==({rr:5,jury:6,cost:3}[op]||0))return status('wrong_shape');
  if(p[p.length-1]!=='confirmed')return status('unconfirmed');
  if(op==='rr'){
   const legs=integer(p[1]),r=integer(p[2]),ps=rows(p[3],12);
   if(![1,2].includes(legs)||r===null||r<1||!ps||ps.length<2||!ps.every(id)||new Set(ps).size!==ps.length)return bad();
   if(ps.length%2)ps.push(null);const rounds=ps.length-1;if(r>rounds*legs)return bad();
   for(let i=0;i<(r-1)%rounds;i++)ps.splice(1,0,ps.pop());
   const pairs=[];let bye=null;
   for(let i=0;i<ps.length/2;i++){let a=ps[i],b=ps[ps.length-1-i];if(r>rounds)[a,b]=[b,a];if(a===null||b===null)bye=a??b;else pairs.push([a,b]);}
   return status('ok',{pairs,bye});
  }
  if(op==='cost'){
   const a=rows(p[1],8);if(!a||!a.length)return bad();const seen=new Set(),short=[];
   for(let i=0;i<a.length;i++){const row=a[i].split(':'),[account,unit,s,c]=row;const stock=integer(s),cost=integer(c);
    if(row.length!==4||!id(account)||!id(unit)||seen.has(account)||stock===null||stock<0||cost===null||cost<1)return bad();seen.add(account);if(stock<cost)short.push(i+1);}
   return status('ok',{affordable:short.length===0,short});
  }
  const rub=rows(p[1],8),n=integer(p[2]),ballots=rows(p[3],8),deduction=integer(p[4]);
  if(!rub||!rub.length||n===null||n<1||n>8||!ballots||ballots.length>n||deduction===null||deduction<0)return bad();
  const policy=rub.map(x=>x.split(':').map(integer));if(policy.some(x=>x.length!==3||x.includes(null)||x[0]>x[1]||x[2]<1))return bad();
  let sum=0;for(const b of ballots){const s=b.split(':').map(integer);if(s.length!==policy.length||s.some((x,i)=>x===null||x<policy[i][0]||x>policy[i][1]))return bad();for(let i=0;i<s.length;i++)sum+=s[i]*policy[i][2];}
  return status('ok',ballots.length===n?{numerator:sum-deduction*n,denominator:n}:null);
 }
 // Deliberately narrow natural phrasing: calculations only, no scene events.
 function natural(s){if(typeof s!=='string'||s.length>200||/[\r\n]/.test(s))return null;
  let m=/^I rolled ([1-9][0-9]{0,2}) on d([1-9][0-9]{0,2}) with modifier (-?(?:0|[1-9][0-9]{0,6})) against DC (0|[1-9][0-9]{0,6})[.!]?$/.exec(s);if(m)return ['dice',`eval|all|${m[2]}|${m[1]}|${m[3]}|${m[4]}|confirmed`];
  m=/^Calculate cooldown: started at (minute|second|round|turn|tick) (\d{1,15}), duration (\d{1,15}), now (\d{1,15})[.!]?$/.exec(s);if(m)return ['time',`cooldown|${m[1]}|${m[2]}|${m[3]}|${m[4]}|confirmed`];
  m=/^Calculate level: (\d{1,15}) XP, thresholds (\d+(?:,\d+)*)[.!]?$/.exec(s);if(m)return ['progression',`level|${m[1]}|${m[2]}|confirmed`];return null;
 }
 return {request,natural};
})();


(function(){
const DiceCheck=(()=>{
'use strict';
const max=Number.MAX_SAFE_INTEGER;
const integer=s=>typeof s==='string'&&/^(0|-?[1-9][0-9]{0,15})$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
const clamp=(n,max)=>n<0?0:n>max?max:n;
const B=1000000,Z=[0];
function add(a,b){
  const out=[];let carry=0;
  for(let i=0;i<Math.max(a.length,b.length);i++){
    const s=(a[i]||0)+(b[i]||0)+carry;
    carry=Math.floor(s/B);out[i]=s-carry*B;
  }
  if(carry)out.push(carry);return out;
}
function sub(a,b){
  const out=[];let borrow=0;
  for(let i=0;i<Math.max(a.length,b.length);i++){
    const s=(a[i]||0)-(b[i]||0)-borrow;
    borrow=s<0?1:0;out[i]=s+borrow*B;
  }
  if(borrow)throw new Error('invariant_denominator');
  while(out.length>1&&out[out.length-1]===0)out.pop();
  return out;
}
function pow(v,n){
  const out=[1];
  while(n--){
    let carry=0;
    for(let i=0;i<out.length;i++){
      const x=out[i]*v+carry;carry=Math.floor(x/B);out[i]=x-carry*B;
    }
    if(carry)out.push(carry);
    while(out.length>1&&out[out.length-1]===0)out.pop();
  }
  return out;
}
const dec=a=>a.slice().reverse().map((v,i)=>i?String(v).padStart(6,'0'):String(v)).join('');
const answer=(status,result=null)=>({status,result});
function request(w){
 if(typeof w!=='string')return answer('wrong_shape');
 if(!/^[a-z0-9,|\-]+$/.test(w)||/[^a-z0-9,|\-]/.test(w))return answer('wrong_shape');
 if(w.length>200)return answer('request_budget');
 const p=w.split('|'),op=p[0];
 if(p.length!==(op==='oppose'?4:op==='eval'||op==='odds'?7:0))return answer('wrong_shape');
 if(p[p.length-1]!=='confirmed')return answer('unconfirmed');
 if(op==='oppose'){
   const [a,b]=p.slice(1,3).map(integer);
   return a===null||b===null?answer('invalid_domain'):answer('ok',{comparison:a===b?'tie':a>b?'a':'b'});
 }
 const [mode,rawFaces,values,rawM,rawT]=p.slice(1,6);
 const f=integer(rawFaces),m=integer(rawM),t=integer(rawT);
 if(!['all','highest','lowest'].includes(mode)||f===null||f<2||f>100||m===null||t===null)return answer('invalid_domain');
 if(op==='eval'){
   const a=values.split(',').map(integer);
   if(a.length>20||a.some(r=>r===null||r<1||r>f))return answer('invalid_domain');
   const b=mode==='all'?a.reduce((s,r)=>s+r,0):a.reduce((s,r)=>mode==='highest'?(r>s?r:s):(r<s?r:s));
   if(m>max-b)return answer('overflow');
   const total=b+m;
   if((t<0&&total>max+t)||(t>0&&total<t-max))return answer('overflow');
   const margin=total-t;
   return answer('ok',{total,outcome:margin>=0?'success':'failure',margin});
 }
 const n=integer(values);
 if(n===null||n<1||n>20)return answer('invalid_domain');
 const denominator=pow(f,n),need=t<=m?0:(m<=max-2000&&t>m+2000?2001:t-m);
 let good;
 if(mode==='highest')good=sub(denominator,pow(clamp(need-1,f),n));
 else if(mode==='lowest')good=pow(clamp(f+1-need,f),n);
 else if(need<=n)good=denominator;
 else if(need>n*f)good=Z;
 else{
  // Window of prior possible sums, exact integer coefficients.
  let row=[[1]];
  for(let i=1;i<=n;i++){
   let next=[Z],sum=Z;
   for(let j=1;j<=i*f;j++){sum=sub(add(sum,row[j-1]||Z),row[j-f-1]||Z);next[j]=sum;}
   row=next;
  }
  good=row.slice(need).reduce(add,Z);
 }
 return answer('ok',{favorable:dec(good),possible:dec(denominator)});
}
return {request};
})();
const trigger='!gameplay-dice ';
const header='[Gameplay Dice · report only]\n';
const line=s=>header+JSON.stringify(DiceCheck.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>{if(typeof m!=='string')return '';if(m.startsWith(trigger))return line(m.slice(trigger.length));const unified='!gameplay dice|';if(m.startsWith(unified))return line(m.slice(unified.length));const n=Extra.natural(m);return n&&n[0]==='dice'?line(n[1]):'';};

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_DICE::REPORT_BEGIN]]', E='[[RP-AICE::GM_DICE::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_domain','overflow']);
function safe(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const k=Object.keys(v).join(',');
 if(k==='comparison')return ['a','b','tie'].includes(v.comparison);
 if(k==='total,outcome,margin')return Number.isSafeInteger(v.total)&&Number.isSafeInteger(v.margin)&&v.outcome===(v.margin>=0?'success':'failure');
 if(k==='favorable,possible'){
  const d=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,40})$/.test(x)&&!x.includes('\n');
  return d(v.favorable)&&d(v.possible)&&v.possible!=='0'&&
    (v.favorable.length<v.possible.length||v.favorable.length===v.possible.length&&v.favorable<=v.possible);
 }
 return false;
}
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 return o&&typeof o==='object'&&Object.keys(o).length===2&&Object.hasOwn(o,'status')&&Object.hasOwn(o,'result')&&
   header+JSON.stringify(o)===s&&((o.status==='ok'&&o.result!==null&&safe(o.result))||(codes.has(o.status)&&o.result===null));
}
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();


(function(){
const FictionConditions=(()=>{
'use strict';
const status=(status,result=null)=>({status,result});
const id=x=>/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const labels=['false','unknown','true'];
function request(w){
 if(typeof w!=='string'||/[^a-z0-9_.,:|()~\-]/.test(w))return status('wrong_shape');
 if(w.length>200)return status('request_budget');
 const p=w.split('|');
 if(p.length!==4||p[0]!=='check')return status('wrong_shape');
 if(p[3]!=='confirmed')return status('unconfirmed');
 const facts=new Map();
 if(p[2]!=='~'){
  for(const entry of p[2].split(',')){
   const t=entry.split(':');
   if(t.length!==2||!id(t[0])||!['t','f'].includes(t[1])||facts.has(t[0])||facts.size>=128)return status('invalid_facts');
   facts.set(t[0],t[1]==='t'?1:-1);
  }
 }
 if(p[1]==='~')return status('ok',{value:'true'});
 const s=p[1];let pos=0,nodes=0;
 function read(d){
  if(d>12||++nodes>128)return null;
  let start=pos;
  while(pos<s.length&&/[a-z0-9_.-]/.test(s[pos]))pos++;
  const tag=s.slice(start,pos);
  if(!id(tag))return null;
  if(s[pos]!=='(')return facts.get(tag)??0;
  if(tag!=='all'&&tag!=='any'&&tag!=='not')return null;
  pos++;
  let seen=0,v=tag==='all'?1:-1;
  for(;;){
   if(++seen>32)return null;
   const ch=read(d+1);if(ch===null)return null;
   v=tag==='all'?Math.min(v,ch):tag==='any'?Math.max(v,ch):-ch;
   const mark=s[pos++];
   if(mark===')')break;
   if(mark!==','||tag==='not')return null;
  }
  return v===0?0:v;
 }
 const v=read(0);
 return v===null||pos!==s.length?status('invalid_predicate'):status('ok',{value:labels[v+1]});
}
return {request};
})();
const trigger='!gameplay-condition ';
const header='[Gameplay Conditions · report only]\n';
const line=s=>header+JSON.stringify(FictionConditions.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>{if(typeof m!=='string')return '';if(m.startsWith(trigger))return line(m.slice(trigger.length));const unified='!gameplay condition|';if(m.startsWith(unified))return line(m.slice(unified.length));const n=Extra.natural(m);return n&&n[0]==='condition'?line(n[1]):'';};

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_CONDITIONS::REPORT_BEGIN]]', E='[[RP-AICE::GM_CONDITIONS::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_predicate','invalid_facts']);
function safe(v){
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).join(',')==='value'&&['true','false','unknown'].includes(v.value);
}
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 return o&&typeof o==='object'&&Object.keys(o).length===2&&Object.hasOwn(o,'status')&&Object.hasOwn(o,'result')&&
   header+JSON.stringify(o)===s&&((o.status==='ok'&&o.result!==null&&safe(o.result))||(codes.has(o.status)&&o.result===null));
}
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();


(function(){
const FictionRoutes=(()=>{
'use strict';
const status=(status,result=null)=>({status,result});
const id=x=>/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
function request(w){
 if(typeof w!=='string'||/[^a-z0-9_.,:|~\-]/.test(w))return status('wrong_shape');
 if(w.length>200)return status('request_budget');
 const p=w.split('|');
 if(p.length!==6||p[0]!=='route')return status('wrong_shape');
 if(p[5]!=='confirmed')return status('unconfirmed');
 const [_,from,to,roomList,edgeList]=p;
 const rooms=roomList.split(','),known=new Set(rooms);
 if(!id(from)||!id(to)||rooms.length>16||rooms.some(x=>!id(x))||rooms.length!==known.size||!known.has(from))return status('invalid_snapshot');
 const edges=[],seenIds=new Set();
 if(edgeList!=='~'){
  for(const raw of edgeList.split(',')){
   const a=raw.split(':');if(a.length!==5||edges.length>=24)return status('invalid_snapshot');
   const [key,begin,end,gate,fact]=a;
   if(!id(key)||seenIds.has(key)||!known.has(begin)||!known.has(end)||begin===end||
      !['o','l','b'].includes(gate)||!['t','f','u'].includes(fact))return status('invalid_snapshot');
   seenIds.add(key);edges.push(a);
  }
 }
 if(!known.has(to))return status('ok',{path:null});
 const q=[[from,[]]],visited=new Set([from]);
 for(let i=0;i<q.length;i++){
  const [at,path]=q[i];
  if(at===to)return status('ok',{path});
  for(const [key,begin,end,gate,fact] of edges){
   if(begin!==at||gate!=='o'||fact!=='t'||visited.has(end))continue;
   visited.add(end);q.push([end,[...path,key]]);
  }
 }
 return status('ok',{path:null});
}
return {request};
})();
const trigger='!gameplay-route ';
const header='[Gameplay Route · report only]\n';
const line=s=>header+JSON.stringify(FictionRoutes.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>{if(typeof m!=='string')return '';if(m.startsWith(trigger))return line(m.slice(trigger.length));const unified='!gameplay route|';if(m.startsWith(unified))return line(m.slice(unified.length));const n=Extra.natural(m);return n&&n[0]==='route'?line(n[1]):'';};

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_ROUTE::REPORT_BEGIN]]', E='[[RP-AICE::GM_ROUTE::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_snapshot']);
function safe(v){
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).join(',')==='path'&&
   (v.path===null||Array.isArray(v.path)&&v.path.length<=15&&new Set(v.path).size===v.path.length&&
   v.path.every(id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(id)&&!id.includes('\n')&&!['constructor','prototype','__proto__'].includes(id)));
}
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 return o&&typeof o==='object'&&Object.keys(o).length===2&&Object.hasOwn(o,'status')&&Object.hasOwn(o,'result')&&
   header+JSON.stringify(o)===s&&((o.status==='ok'&&o.result!==null&&safe(o.result))||(codes.has(o.status)&&o.result===null));
}
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();


(function(){
const FictionProgression=(()=>{
'use strict';
const status=(status,result=null)=>({status,result});
const id=x=>/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const uint=s=>/^(0|[1-9][0-9]{0,15})$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
const tri=x=>['t','f','u'].includes(x);
function ids(raw,delimiter){
 const a=raw.split(delimiter);
 return a.length<=128&&a.every(id)&&new Set(a).size===a.length?a:null;
}
function request(w){
 if(typeof w!=='string'||/[^a-z0-9_.+,:|~\-]/.test(w))return status('wrong_shape');
 if(w.length>200)return status('request_budget');
 const p=w.split('|'),op=p[0],arity=op==='level'?4:op==='skill'?9:op==='finish'?6:0;
 if(p.length!==arity)return status('wrong_shape');
 if(p[p.length-1]!=='confirmed')return status('unconfirmed');
 if(op==='level'){
  const xp=uint(p[1]), thresholds=p[2].split(',').map(uint);
  if(xp===null||thresholds.length>128||thresholds[0]!==0||
   thresholds.some((v,i)=>v===null||(i>0&&v<=thresholds[i-1])))return status('invalid_snapshot');
  return status('ok',{level:thresholds.filter(t=>t<=xp).length});
 }
 if(op==='skill'){
  const [level,points,minimum,cost]=p.slice(1,5).map(uint),group=p[6],external=p[7];
  if([level,points,minimum,cost].includes(null)||level<1||level>128||minimum<1||minimum>128||cost<1||
      !['clear','taken','u'].includes(group)||!tri(external))return status('invalid_snapshot');
  const seen=new Set();let internal=true;
  if(p[5]!=='~')for(const row of p[5].split(',')){
   const r=row.split(':');if(r.length!==3||!id(r[0])||seen.has(r[0])||seen.size>=128)return status('invalid_snapshot');
   seen.add(r[0]);const owned=uint(r[1]),required=uint(r[2]);
   if(owned===null||owned>32||required===null||required<1||required>32)return status('invalid_snapshot');
   if(owned<required)internal=false;
  }
  return status('ok',{eligible:level>=minimum&&points>=cost&&internal&&group==='clear'&&external==='t'});
 }
 const [_,quest,doneRaw,goalsRaw,external]=p;
 if(!['idle','active','completed','failed','abandoned'].includes(quest)||!tri(external))return status('invalid_snapshot');
 const done=doneRaw==='~'?[]:ids(doneRaw,',');
 if(!done)return status('invalid_snapshot');
 const goals=goalsRaw==='~'?[]:goalsRaw.split(',').map(g=>ids(g,'+'));
 if(goals.length>128||goals.some(g=>g===null))return status('invalid_snapshot');
 const owned=new Set(done);
 return status('ok',{eligible:quest==='active'&&external==='t'&&goals.every(group=>group.some(x=>owned.has(x)))});
}
return {request};
})();
const trigger='!gameplay-progression ';
const header='[Gameplay Progression · report only]\n';
const line=s=>header+JSON.stringify(FictionProgression.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>{if(typeof m!=='string')return '';if(m.startsWith(trigger))return line(m.slice(trigger.length));const unified='!gameplay progression|';if(m.startsWith(unified))return line(m.slice(unified.length));const n=Extra.natural(m);return n&&n[0]==='progression'?line(n[1]):'';};

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_PROGRESS::REPORT_BEGIN]]', E='[[RP-AICE::GM_PROGRESS::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_snapshot']);
function safe(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const k=Object.keys(v).join(',');
 return k==='level'&&Number.isInteger(v.level)&&v.level>=1&&v.level<=128||
        k==='eligible'&&typeof v.eligible==='boolean';
}
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 return o&&typeof o==='object'&&Object.keys(o).length===2&&Object.hasOwn(o,'status')&&Object.hasOwn(o,'result')&&
   header+JSON.stringify(o)===s&&((o.status==='ok'&&o.result!==null&&safe(o.result))||(codes.has(o.status)&&o.result===null));
}
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();


(function(){
const FictionTime=(()=>{
'use strict';
const status=(status,result=null)=>({status,result});
const max=Number.MAX_SAFE_INTEGER;
const uint=s=>/^(0|[1-9][0-9]{0,15})$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
const sign=s=>s[0]==='-'&&s!=='-0'&&uint(s.slice(1))!==null?-uint(s.slice(1)):uint(s);
const id=x=>/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const invalid=()=>status('invalid_snapshot');
function request(w){
 if(typeof w!=='string'||/[^a-z0-9_.,:|~\-]/.test(w))return status('wrong_shape');
 if(w.length>200)return status('request_budget');
 const p=w.split('|'),op=p[0],n=op==='deadline'?7:op==='cooldown'||op==='effects'?6:0;
 if(p.length!==n)return status('wrong_shape');
 if(p[p.length-1]!=='confirmed')return status('unconfirmed');
 if(!['minute','second','round','turn','tick'].includes(p[1]))return invalid();
 if(op==='effects'){
  const now=uint(p[2]), stat=p[3],list=p[4],seen=new Set();
  if(now===null||!id(stat))return invalid();
  let active=0,modifier=0;
  if(list!=='~')for(const row of list.split(',')){
   const r=row.split(':');if(r.length!==5||!id(r[0])||seen.has(r[0])||seen.size>=32)return invalid();
   seen.add(r[0]);
   const m=sign(r[1]),s=uint(r[2]),e=uint(r[3]),terminal=uint(r[4]);
   if(m===null||Math.abs(m)>1000000||s===null||s>now||
      r[3]!=='~'&&(e===null||e<=s)||
      r[4]!=='~'&&(terminal===null||terminal<s||terminal>now||e!==null&&terminal>=e))return invalid();
   if(terminal===null&&(e===null||now<e)){active++;modifier+=m;}
  }
  return status('ok',{active,modifier});
 }
 const start=uint(p[2]),duration=uint(p[3]),now=uint(p[4]);
 if(duration===null||duration<1||now===null||p[2]!=='~'&&(start===null||start>now))return invalid();
 if(start!==null&&start>max-duration)return status('overflow');
 const end=start===null?null:start+duration;
 if(op==='cooldown')return status('ok',{ready:end===null||now>=end,readyAt:end,remaining:end===null?0:Math.max(0,end-now)});
 if(end===null)return p[5]==='~'?status('ok',{deadlineStatus:'unarmed',dueAt:null,pending:null}):invalid();
 let value=now<end?'pending':'due';
 if(p[5]!=='~'){
  const r=p[5].split(':'),term=uint(r[1]??'');
  if(r.length!==2||!['met','cancelled'].includes(r[0])||term===null||term<start||term>=end||term>now)return invalid();
  value=r[0];
 }
 return status('ok',{deadlineStatus:value,dueAt:end,pending:value==='pending'});
}
return {request};
})();
const trigger='!gameplay-time ';
const header='[Gameplay Time · report only]\n';
const line=s=>header+JSON.stringify(FictionTime.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>{if(typeof m!=='string')return '';if(m.startsWith(trigger))return line(m.slice(trigger.length));const unified='!gameplay time|';if(m.startsWith(unified))return line(m.slice(unified.length));const n=Extra.natural(m);return n&&n[0]==='time'?line(n[1]):'';};

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_TIME::REPORT_BEGIN]]', E='[[RP-AICE::GM_TIME::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_snapshot','overflow']);
function safe(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const k=Object.keys(v).join(',');
 const uint=x=>Number.isSafeInteger(x)&&x>=0;
 if(k==='active,modifier')return uint(v.active)&&v.active<=32&&Number.isSafeInteger(v.modifier)&&Math.abs(v.modifier)<=32000000;
 if(k==='ready,readyAt,remaining')return typeof v.ready==='boolean'&&(v.readyAt===null||uint(v.readyAt))&&uint(v.remaining)&&v.ready===(v.remaining===0);
 if(k==='deadlineStatus,dueAt,pending')return v.deadlineStatus==='unarmed'?v.dueAt===null&&v.pending===null:
  ['pending','due','met','cancelled'].includes(v.deadlineStatus)&&uint(v.dueAt)&&v.pending===(v.deadlineStatus==='pending');
 return false;
}
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 return o&&typeof o==='object'&&Object.keys(o).length===2&&Object.hasOwn(o,'status')&&Object.hasOwn(o,'result')&&
   header+JSON.stringify(o)===s&&((o.status==='ok'&&o.result!==null&&safe(o.result))||(codes.has(o.status)&&o.result===null));
}
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();


(function(){
// RP-AICE 01B Gameplay qualification — scoped read-only vFlip entrypoint.
// The computation below is byte-for-byte from Gameplay Mechanics 31I.
const fail=m=>{throw new RangeError(m)};
const int=Number.isSafeInteger;
const safe=x=>int(x)?x:fail('integer_overflow');
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k));
const ids=(x,max)=>Array.isArray(x)&&x.length>0&&x.length<=max&&Array.from(x).every(id)&&new Set(x).size===x.length;
function qualify(entrants,marks,slots,direction){
 if(!ids(entrants,64)||!int(slots)||slots<1||slots>entrants.length||!['lower','higher'].includes(direction)||!Array.isArray(marks)||marks.length!==entrants.length)fail('invalid_qualification');
 if(!Array.from(marks).every(m=>exact(m,['participant','value','status'])&&entrants.includes(m.participant)&&(['confirmed'].includes(m.status)?int(m.value):['pending','withdrawn','disqualified','no-contest'].includes(m.status)&&m.value===null))||new Set(marks.map(m=>m.participant)).size!==entrants.length)fail('invalid_marks');
 const pending=marks.filter(m=>m.status==='pending').map(m=>m.participant);
 const excluded=marks.filter(m=>!['confirmed','pending'].includes(m.status)).map(m=>({participant:m.participant,status:m.status}));
 if(pending.length)return {qualified:[],boundaryTie:[],pending,excluded,unfilled:null,complete:false};
 const ordered=marks.filter(m=>m.status==='confirmed').sort((a,b)=>a.value===b.value?0:(a.value<b.value?1:-1)*(direction==='lower'?-1:1));
 let qualified=[],boundaryTie=[];
 for(let i=0;i<ordered.length;){let j=i+1;while(j<ordered.length&&ordered[j].value===ordered[i].value)j++;
 if(qualified.length===slots)break;
 const group=ordered.slice(i,j).map(m=>m.participant);
 if(group.length>slots-qualified.length){boundaryTie=group;break}qualified.push(...group);i=j;}
 return {qualified,boundaryTie,pending,excluded,unfilled:slots-qualified.length,complete:boundaryTie.length===0};
}

// The vFlip carrier never consults or changes contextual score, ranking, or canon.
function run(context) {
 const c=context||{};
 const state=Object.prototype.hasOwnProperty.call(c,'state')?c.state:null;
 const no=()=>({text:'',state});
 const history=Array.isArray(c.recentMessages)?c.recentMessages:[];
 const recent=history[history.length-1];
 function actor(x) {
   if(!x||typeof x!=='object'||Array.isArray(x))return 0;
   const roles=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
   if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
      x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
      roles.some(r=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(r)))return -1;
   return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||roles.some(r=>['user','human','player'].includes(r))?1:0;
 }
 if(actor(c)<0||actor(recent)!==1)return no();
 // Treat disagreeing candidate text fields as an ambiguous source, not a command.
 const texts=[recent.content,recent.message,recent.text,recent.body].filter(x=>x!==undefined&&x!==null);
 if(!texts.length||texts.some(s=>typeof s!=="string"||s!==texts[0]))return no();
 const message=texts[0],prefix='!qualification ';
 if(!message.startsWith(prefix))return no();
 const failReport=k=>({text:'[Gameplay Qualification: '+k+'; no adjudication or state change.]',state});
 const byteLen=s=>{
   let n=0;for(const x of s){const p=x.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}
   return n;
 };
 if(message.length>4096||byteLen(message)>4096)return failReport('request_budget');
 const raw=message.slice(prefix.length);
 let p;try{p=JSON.parse(raw);}catch(_){return failReport('invalid_request_json');}
 // JSON.parse alone collapses duplicate keys. Once syntax is validated, inspect the
 // lexical key tokens (including escaped names) in each object for ambiguity.
 function duplicateKeys(s){
   const frames=[];
   const tokens=/"(?:\\.|[^"\\])*"|[{}\[\]]/gs;
   for(const hit of s.matchAll(tokens)){
     const token=hit[0];
     if(token==='{')frames.push(new Set());
     else if(token==='[')frames.push(null);
     else if(token==='}'||token===']')frames.pop();
     else if(/^\s*:/.test(s.slice(hit.index+token.length))){
       const frame=frames[frames.length-1],key=JSON.parse(token);
       if(!frame||frame.has(key))return true;
       frame.add(key);
     }
   }
   return false;
 }
 if(duplicateKeys(raw))return failReport('duplicate_request_key');
 if(!exact(p,['entrants','marks','slots','direction']))return failReport('invalid_request_shape');
 let result;
 try{result=qualify(p.entrants,p.marks,p.slots,p.direction);}
 catch(e){return failReport(e&&['invalid_qualification','invalid_marks'].includes(e.message)?e.message:'calculation_unavailable');}
 const text='[Gameplay Qualification]\n'+JSON.stringify(result)+'\nRead-only calculation; no automatic adjudication, seeding or state change.';
 if(byteLen(text)>1200)return failReport('response_budget');
 return {text,state};
}
// Janitor carrier for the canonical vFlip calculation and report. Never score or adjudicate.
const formatKnownUser=text=>run({state:null,recentMessages:[{role:'user',text}]}).text;
if(typeof module==='object'&&module&&module.exports){
  module.exports={qualify,formatKnownUser};return;
}
if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const chat=record(context.chat)?context.chat:{};
function identity(x){
  if(!record(x))return 0;
  const roles=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
  if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
     x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
     roles.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
  return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||roles.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:record(x)?[x.content,x.message,x.text,x.mes,x.body].filter(v=>v!==undefined&&v!==null):[];
const last=chat.last_message,main=fields(last);
if(!main.length||main.some(v=>typeof v!=='string'||v!==main[0])||identity(last)<0||identity(chat)<0||identity(context)<0)return;
const text=main[0],proven=identity(last)===1;
let concordant=false;
for(const h of [chat.last_messages,chat.messages]){
  if(!Array.isArray(h)||h.length===0)continue;
  const entry=h[h.length-1],s=fields(entry),match=s.includes(text);
  if(match){
    if(s.some(v=>v!==text)||identity(entry)<0)return;
    if(identity(entry)===1)concordant=true;
  }else return; // A raw/roleless last_message cannot override a disagreeing history.
}
if(!proven&&!concordant)return;
// These two reserved markers, their exact separators, and canonical report are the only owned region.
const B='[[RP-AICE::QUALIFY::REPORT_BEGIN]]',E='[[RP-AICE::QUALIFY::REPORT_END]]';
const begin='\n\n'+B+'\n',end='\n'+E;
const title='[Gameplay Qualification]',foot='Read-only calculation; no automatic adjudication, seeding or state change.';
const knownErrors=['request_budget','invalid_request_json','duplicate_request_key','invalid_request_shape','invalid_qualification','invalid_marks','calculation_unavailable','response_budget'];
function owned(report){
  if(typeof report!=='string'||report.length>1200||/[^\x20-\x7e\n]/.test(report))return false;
  if(knownErrors.some(x=>report==='[Gameplay Qualification: '+x+'; no adjudication or state change.]'))return true;
  const p=report.split('\n');
  if(p.length!==3||p[0]!==title||p[2]!==foot)return false;
  let o;try{o=JSON.parse(p[1]);}catch(_){return false;}
  const keys=['qualified','boundaryTie','pending','excluded','unfilled','complete'];
  if(!exact(o,keys)||JSON.stringify(o)!==p[1]||typeof o.complete!=='boolean')return false;
  const idsEmpty=a=>Array.isArray(a)&&a.length<=64&&a.every(id)&&new Set(a).size===a.length;
  if(!idsEmpty(o.qualified)||!idsEmpty(o.boundaryTie)||!idsEmpty(o.pending)||!Array.isArray(o.excluded)||
     o.excluded.length>64||!o.excluded.every(x=>exact(x,['participant','status'])&&id(x.participant)&&['withdrawn','disqualified','no-contest'].includes(x.status)))return false;
  const all=[...o.qualified,...o.boundaryTie,...o.pending,...o.excluded.map(x=>x.participant)];
  if(all.length>64||new Set(all).size!==all.length)return false;
  if(o.pending.length)return o.unfilled===null&&!o.complete&&!o.boundaryTie.length&&!o.qualified.length;
  return Number.isSafeInteger(o.unfilled)&&o.unfilled>=0&&o.unfilled+o.qualified.length<=64&&o.complete===(o.boundaryTie.length===0);
}
const current=context.character.scenario;
let clean=current;
const startAt=current.indexOf(B),endAt=current.indexOf(E);
if(startAt>=0||endAt>=0){
  if(startAt<2||endAt<=startAt+B.length||startAt!==current.lastIndexOf(B)||endAt!==current.lastIndexOf(E)||
     current.slice(startAt-2,startAt+B.length+1)!==begin||current[endAt-1]!=='\n'||
     !owned(current.slice(startAt+B.length+1,endAt-1)))return;
  clean=current.slice(0,startAt-2)+current.slice(endAt+E.length);
}
const fresh=formatKnownUser(text);
let next=clean;
if(fresh&&owned(fresh)&&clean.length+begin.length+fresh.length+end.length<=160000)next=clean+begin+fresh+end;
// A later authenticated turn may remove a stale owned report even when no new report fits.
if(next!==current)context.character.scenario=next;
})();

(function(){
const trigger='!gameplay extra|';
const header='[Gameplay Extra · report only]\n';
const line=s=>header+JSON.stringify(Extra.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>typeof m==='string'&&m.startsWith(trigger)?line(m.slice(trigger.length)):'';

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_EXTRA::REPORT_BEGIN]]', E='[[RP-AICE::GM_EXTRA::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_snapshot']);
function safe(v){
 if(v===null)return true;
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const k=Object.keys(v).join(',');const id=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,7}$/.test(s);
 if(k==='pairs,bye')return Array.isArray(v.pairs)&&v.pairs.length<=6&&v.pairs.every(p=>Array.isArray(p)&&p.length===2&&p.every(id))&&(v.bye===null||id(v.bye));
 if(k==='affordable,short')return typeof v.affordable==='boolean'&&Array.isArray(v.short)&&v.short.length<=8&&v.short.every(n=>Number.isInteger(n)&&n>=1&&n<=8)&&v.affordable===(v.short.length===0);
 return k==='numerator,denominator'&&Number.isSafeInteger(v.numerator)&&Number.isInteger(v.denominator)&&v.denominator>=1&&v.denominator<=8;
}
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 return o&&typeof o==='object'&&Object.keys(o).length===2&&Object.hasOwn(o,'status')&&Object.hasOwn(o,'result')&&
   header+JSON.stringify(o)===s&&((o.status==='ok'&&safe(o.result))||(codes.has(o.status)&&o.result===null));
}
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();

const GMReplay=(()=>{
const journal_limits=(()=>{let exportsLocal={};
/* Explicit LOCAL journal formats. No native platform capacity claim. */
'use strict';
function journalLimit(version){return version===1?256:version===2?4096:0;}
exportsLocal={journalLimit};

return exportsLocal;})();
const conditions=(()=>{let exportsLocal={};
/* RP-AICE local condition evaluator. No external state, code evaluation or implicit facts. */
'use strict';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const array=(x,max,fn)=>Array.isArray(x)&&x.length<=max&&Array.from(x).every(fn);
function valid(p){let count=0;function walk(x,d){if(++count>128||d>12||!obj(x))return false;if(x.op==='fact')return exact(x,['op','id'])&&id(x.id);if(x.op==='not')return exact(x,['op','child'])&&walk(x.child,d+1);return ['all','any'].includes(x.op)&&exact(x,['op','children'])&&array(x.children,32,y=>walk(y,d+1))&&x.children.length>0}return p===null||walk(p,0)}
function validFacts(f){return array(f,128,x=>exact(x,['id','value'])&&id(x.id)&&typeof x.value==='boolean')&&new Set(f.map(x=>x.id)).size===f.length}
function evaluate(p,f){if(!valid(p)||!validFacts(f))throw Error('invalid_condition_or_facts');const values=new Map(f.map(x=>[x.id,x.value]));function walk(x){if(x.op==='fact')return values.has(x.id)?values.get(x.id):null;if(x.op==='not'){let v=walk(x.child);return v===null?null:!v}const v=x.children.map(walk);return x.op==='all'?(v.includes(false)?false:v.includes(null)?null:true):(v.includes(true)?true:v.includes(null)?null:false)}return p===null?true:walk(p)}
exportsLocal={valid,validFacts,evaluate};

return exportsLocal;})();
const dice=(()=>{let exportsLocal={};
'use strict';
// Pure local reference, no runtime, implicit random source or state writes.
const integer=Number.isSafeInteger;
const supported=x=>x&&integer(x.faces)&&x.faces>=2&&x.faces<=100&&integer(x.modifier)&&integer(x.target)&&['all','highest','lowest'].includes(x.keep);
function evaluate(x){if(!supported(x)||!Array.isArray(x.rolls)||x.rolls.length<1||x.rolls.length>20)return null;const rs=Array.from(x.rolls);if(rs.some(r=>!integer(r)||r<1||r>x.faces))return null;const base=x.keep==='all'?rs.reduce((s,v)=>s+v,0):x.keep==='highest'?Math.max(...rs):Math.min(...rs);const total=base+x.modifier;if(!integer(total))return null;const margin=total-x.target;if(!integer(margin))return null;return {total,outcome:margin>=0?'success':'failure',margin};}
function probability(x){if(!supported(x)||!integer(x.count)||x.count<1||x.count>20)return null;const {faces:f,count:n,keep:k}=x,den=BigInt(f)**BigInt(n),need=BigInt(x.target)-BigInt(x.modifier);const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v;let good;
if(k==='highest')good=den-clamp(need-1n,0n,BigInt(f))**BigInt(n);
else if(k==='lowest')good=clamp(BigInt(f)+1n-need,0n,BigInt(f))**BigInt(n);
else if(need<=BigInt(n))good=den;else if(need>BigInt(n*f))good=0n;else{let prev=[1n];for(let i=1;i<=n;i++){let next=Array(i*f+1).fill(0n),window=0n;for(let s=1;s<next.length;s++){window+=(prev[s-1]??0n)-(prev[s-f-1]??0n);next[s]=window;}prev=next;}good=prev.slice(Number(need)).reduce((s,v)=>s+v,0n);}
return {success:String(good),total:String(den)};}
function oppose(a,b){return integer(a)&&integer(b)?a===b?'tie':a>b?'a':'b':null;}
exportsLocal={evaluate,probability,oppose};

return exportsLocal;})();
const game_ledger=(()=>{let exportsLocal={};
/* RP-AICE Gameplay Mechanics — local reference only. Caller authenticates all
   evidence, authority, rule, ownership and branch; no platform or chat I/O. */
'use strict';
const {journalLimit}=journal_limits;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[\x00-\x1f\x7f]/.test(x);
const num=Number.isSafeInteger, nonneg=x=>num(x)&&x>=0, pos=x=>num(x)&&x>0;
const array=(x,max,fn)=>Array.isArray(x)&&x.length<=max&&Array.from(x).every(fn);
const unique=(x,key)=>new Set(x.map(key)).size===x.length;
const clone=x=>JSON.parse(JSON.stringify(x));
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const configKeys=['session','branch','rule','authority','participants','maxRound','allowNegative','accounts','rewards'];
function validConfig(c){return exact(c,configKeys)&&['session','branch','rule','authority'].every(k=>id(c[k]))&&array(c.participants,64,id)&&c.participants.length>=2&&unique(c.participants,x=>x)&&pos(c.maxRound)&&c.maxRound<=1000&&typeof c.allowNegative==='boolean'&&array(c.accounts,128,a=>exact(a,['id','owner','unit','initial'])&&id(a.id)&&c.participants.includes(a.owner)&&text(a.unit)&&nonneg(a.initial))&&unique(c.accounts,a=>a.id)&&array(c.rewards,128,r=>exact(r,['id','match','recipient','condition','account','amount'])&&id(r.id)&&id(r.match)&&c.participants.includes(r.recipient)&&['winner','participant','draw'].includes(r.condition)&&c.accounts.some(a=>a.id===r.account&&a.owner===r.recipient)&&pos(r.amount))&&unique(c.rewards,r=>r.id)}
function create(config){if(!validConfig(config))throw Error('invalid_config');return {version:1,config:clone(config),events:[]}}
const fields={start:[],match:['match','round','a','b'],score:['match','participant','delta'],scoreWithCost:['match','participant','delta','costs'],correctScore:['match','target','delta'],propose:['match','outcome','winner'],confirm:['match','target'],review:['match','target'],cancel:['match'],close:[],spend:['costs'],reward:['reward']};
const common=['id','session','branch','rule','revision','confirmed','actor','authority','evidence','type'];
const costShape=x=>exact(x,['account','unit','amount'])&&id(x.account)&&text(x.unit)&&pos(x.amount);
function payload(e){
 if(own(e,'match')&&!id(e.match)||own(e,'target')&&!id(e.target)||own(e,'participant')&&!id(e.participant)||own(e,'delta')&&!num(e.delta))return false;
 if(e.type==='match'&&(!pos(e.round)||!id(e.a)||!id(e.b)))return false;
 if(e.type==='propose'&&(!['winner','draw'].includes(e.outcome)||!(e.winner===null||id(e.winner))))return false;
 if(own(e,'costs')&&(!array(e.costs,128,costShape)||!e.costs.length||!unique(e.costs,x=>x.account)))return false;
 return !own(e,'reward')||id(e.reward);
}
function envelope(c,e){return obj(e)&&typeof e.type==='string'&&own(fields,e.type)&&exact(e,[...common,...fields[e.type]])&&id(e.id)&&e.session===c.session&&e.branch===c.branch&&e.rule===c.rule&&nonneg(e.revision)&&e.confirmed===true&&(c.participants.includes(e.actor)||e.actor===c.authority)&&e.authority===c.authority&&text(e.evidence)&&payload(e)}
function initial(c){return {status:'idle',matches:{},balances:Object.fromEntries(c.accounts.map(a=>[a.id,a.initial])),awarded:[]}}
function validCosts(c,p,costs){return costs.every(x=>c.accounts.some(a=>a.id===x.account&&a.unit===x.unit)&&p.balances[x.account]>=x.amount)}
function debit(p,costs){for(const cost of costs)p.balances[cost.account]-=cost.amount}
function run(c,p,e){
 // The projection is ephemeral; failure discards it. No external state is writable.
 const fail=x=>x;const m=id(e.match)&&own(p.matches,e.match)?p.matches[e.match]:null;
 if(e.type==='start'){if(p.status!=='idle')return fail('already_started');p.status='active';return null}
 if(e.type==='reward'){
  const r=c.rewards.find(r=>r.id===e.reward),match=r&&own(p.matches,r.match)&&p.matches[r.match];
  if(p.status!=='closed'||!r||!match||match.status!=='confirmed'||p.awarded.includes(r.id)||![match.a,match.b].includes(r.recipient))return fail('reward_ineligible');
  if(r.condition==='winner'&&(match.result.outcome!=='winner'||match.result.winner!==r.recipient)||r.condition==='draw'&&match.result.outcome!=='draw')return fail('reward_ineligible');
  const v=p.balances[r.account]+r.amount;if(!nonneg(v))return fail('overflow');p.balances[r.account]=v;p.awarded.push(r.id);return null;
 }
 if(p.status!=='active')return fail('not_active');
 switch(e.type){
 case 'match':
  if(!id(e.match)||own(p.matches,e.match)||!pos(e.round)||e.round>c.maxRound||!c.participants.includes(e.a)||!c.participants.includes(e.b)||e.a===e.b)return fail('invalid_match');
  p.matches[e.match]={round:e.round,a:e.a,b:e.b,status:'open',scores:{[e.a]:0,[e.b]:0},scoreEvents:{},result:null,lastResult:null};break;
 case 'score':case 'scoreWithCost':case 'correctScore':{
  if(!m||m.status!=='open'||!num(e.delta))return fail('invalid_score');
  const old=e.type==='correctScore'&&id(e.target)&&own(m.scoreEvents,e.target)?m.scoreEvents[e.target]:null;
  if(e.type==='correctScore'&&(!old||!old.active))return fail('stale_score');
  const participant=old?old.participant:e.participant;if(![m.a,m.b].includes(participant))return fail('invalid_participant');
  // Avoid unsafe intermediate subtraction even if the final value fits.
  const v=BigInt(m.scores[participant])-BigInt(old?old.delta:0)+BigInt(e.delta);
  if(v>BigInt(Number.MAX_SAFE_INTEGER)||v<BigInt(Number.MIN_SAFE_INTEGER)||(!c.allowNegative&&v<0n))return fail('score_range');
  if(e.type==='scoreWithCost'){if(!validCosts(c,p,e.costs))return fail('invalid_costs');debit(p,e.costs);}
  if(old)old.active=false;m.scores[participant]=Number(v);m.scoreEvents[e.id]={participant,delta:e.delta,active:true};break;
 }
 case 'propose':
  if(!m||m.status!=='open'||!((e.outcome==='winner'&&[m.a,m.b].includes(e.winner))||(e.outcome==='draw'&&e.winner===null)))return fail('invalid_result');
  m.status='provisional';m.result={outcome:e.outcome,winner:e.winner};m.lastResult=e.id;break;
 case 'confirm':
  if(!m||m.status!=='provisional'||e.target!==m.lastResult)return fail('stale_result');m.status='confirmed';m.lastResult=e.id;break;
 case 'review':
  if(!m||!['provisional','confirmed','cancelled'].includes(m.status)||e.target!==m.lastResult)return fail('stale_result');m.status='open';m.result=null;m.lastResult=e.id;break;
 case 'cancel':
  if(!m||m.status!=='open')return fail('invalid_cancel');m.status='cancelled';m.result=null;m.lastResult=e.id;break;
 case 'close':
  if(!Object.keys(p.matches).length||Object.values(p.matches).some(m=>!['confirmed','cancelled'].includes(m.status)))return fail('unresolved_matches');p.status='closed';break;
 case 'spend':
  if(!validCosts(c,p,e.costs))return fail('invalid_costs');debit(p,e.costs);break;
 default:return fail('invalid_type');
 }
 return null;
}
function project(s){
 if(!exact(s,['version','config','events'])||!journalLimit(s.version)||!validConfig(s.config)||!array(s.events,journalLimit(s.version),e=>envelope(s.config,e))||!unique(s.events,e=>e.id))return null;
 const p=initial(s.config);for(let i=0;i<s.events.length;i++){const e=s.events[i];if(e.revision!==i||run(s.config,p,e))return null}return p;
}
function view(s){return project(s)}
function apply(s,e){
 const bad=reason=>({ok:false,reason,state:s});let p=project(s);if(!p)return bad('invalid_snapshot');
 if(!envelope(s.config,e))return bad('invalid_event');
 const previous=s.events.find(x=>x.id===e.id);
 if(previous)return canon(previous)===canon(e)?{ok:true,reason:'replayed',state:s}:bad('identity_conflict');
 if(e.revision!==s.events.length)return bad('stale_revision');if(s.events.length>=journalLimit(s.version))return bad('journal_full');
 const reason=run(s.config,p,e);if(reason)return bad(reason);
 return {ok:true,reason:'confirmed',state:{version:s.version,config:clone(s.config),events:[...clone(s.events),clone(e)]}};
}
exportsLocal={validateSnapshot:s=>project(s)!==null,create,apply,view};

return exportsLocal;})();
const exploration=(()=>{let exportsLocal={};
/* RP-AICE exploration reference; caller authenticates evidence, authority and current facts.
   No storage, RNG, game inventory, world-canon edits, native script or chat I/O. */
'use strict';
const {journalLimit}=journal_limits;
const C=conditions;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[\x00-\x1f\x7f]/.test(x);
const arr=(x,max,fn)=>Array.isArray(x)&&x.length<=max&&Array.from(x).every(fn);
const unique=(x,key)=>new Set(x.map(key)).size===x.length;
const clone=x=>JSON.parse(JSON.stringify(x));
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const gate=x=>['open','locked','blocked'].includes(x);
const scope=x=>['permanent','run'].includes(x);
const layoutFields=['id','rooms','edges','challenges','goals'];
function validLayout(l){
 if(!exact(l,layoutFields)||!id(l.id)||!arr(l.rooms,128,r=>exact(r,['id','scope','entry','exit'])&&id(r.id)&&scope(r.scope)&&typeof r.entry==='boolean'&&typeof r.exit==='boolean')||!l.rooms.some(r=>r.entry)||!l.rooms.some(r=>r.exit)||!unique(l.rooms,r=>r.id))return false;
 const rooms=new Map(l.rooms.map(r=>[r.id,r]));
 if(!arr(l.edges,256,e=>exact(e,['id','from','to','gate','hidden','condition','scope'])&&id(e.id)&&id(e.from)&&id(e.to)&&rooms.has(e.from)&&rooms.has(e.to)&&e.from!==e.to&&gate(e.gate)&&typeof e.hidden==='boolean'&&C.valid(e.condition)&&scope(e.scope)&&(e.scope!=='permanent'||[e.from,e.to].every(r=>rooms.get(r).scope==='permanent')))||!unique(l.edges,e=>e.id))return false;
 if(!arr(l.challenges,128,h=>exact(h,['id','room','kind','scope','condition','triggerCondition','bypassCondition','requiresObservation'])&&id(h.id)&&id(h.room)&&rooms.has(h.room)&&['hazard','puzzle','objective'].includes(h.kind)&&scope(h.scope)&&C.valid(h.condition)&&C.valid(h.triggerCondition)&&C.valid(h.bypassCondition)&&typeof h.requiresObservation==='boolean'&&(h.kind==='hazard'||h.triggerCondition===null&&!h.requiresObservation)&&(h.scope!=='permanent'||rooms.get(h.room).scope==='permanent'))||!unique(l.challenges,h=>h.id))return false;
 return arr(l.goals,128,g=>id(g)&&l.challenges.some(h=>h.id===g))&&unique(l.goals,g=>g);
}
function validConfig(c){
 if(!exact(c,['session','branch','rule','authority','party','mode','layouts'])||!['session','branch','rule','authority','party'].every(k=>id(c[k]))||!['persistent','roguelike','hybrid'].includes(c.mode)||!arr(c.layouts,8,validLayout)||!c.layouts.length||!unique(c.layouts,l=>l.id)||c.mode==='persistent'&&c.layouts.length!==1)return false;
 const seen=new Map();let total=0;
 for(const l of c.layouts)for(const k of ['rooms','edges','challenges'])for(const x of l[k]){if(++total>1024)return false;if(c.mode==='persistent'&&x.scope!=='permanent'||c.mode==='roguelike'&&x.scope!=='run')return false;const key=k+':'+x.id,prior=seen.get(key);if(prior&&(x.scope==='permanent'||prior.scope==='permanent')&&canon(prior)!==canon(x))return false;seen.set(key,x)}
 return true;
}
function create(config){if(!validConfig(config))throw Error('invalid_config');return {version:1,config:clone(config),events:[]}}
const common=['id','session','branch','rule','authority','actor','revision','confirmed','evidence','type'];
const fields={begin:['layout','entry'],discover:['edge'],reveal:['edge'],gate:['edge','gate','facts'],move:['edge','facts'],roomState:['room','cleared','changed'],observe:['challenge'],attemptFailed:['challenge'],trigger:['challenge','facts'],bypass:['challenge','facts'],resolve:['challenge','facts'],end:['outcome']};
function validEvent(c,e){return obj(e)&&typeof e.type==='string'&&own(fields,e.type)&&exact(e,[...common,...fields[e.type]])&&id(e.id)&&e.session===c.session&&e.branch===c.branch&&e.rule===c.rule&&e.authority===c.authority&&[c.party,c.authority].includes(e.actor)&&Number.isSafeInteger(e.revision)&&e.revision>=0&&e.confirmed===true&&text(e.evidence)&&['layout','entry','edge','room','challenge'].every(k=>!own(e,k)||id(e[k]))&&(!own(e,'facts')||C.validFacts(e.facts))&&(!own(e,'gate')||gate(e.gate))&&(!own(e,'outcome')||['failed','extracted','completed'].includes(e.outcome))&&(!own(e,'cleared')||typeof e.cleared==='boolean'&&typeof e.changed==='boolean')}
const initial=()=>({run:0,status:'idle',layout:null,position:null,used:new Set(),permanent:new Map(),temporary:new Map()});
function record(p,k,x){const store=x.scope==='permanent'?p.permanent:p.temporary,key=k+':'+x.id;if(!store.has(key))store.set(key,k==='rooms'?{known:false,visited:false,cleared:false,changed:false}:k==='edges'?{known:false,gate:x.gate}:{known:false,state:'pending',failedAttempts:0});return store.get(key)}
function step(c,p,e){
 if(e.type==='begin'){
  const l=c.layouts.find(l=>l.id===e.layout),r=l&&l.rooms.find(r=>r.id===e.entry&&r.entry);
  if(p.status==='active'||!r||c.mode==='roguelike'&&p.used.has(l.id))return 'invalid_begin';
  p.temporary=new Map();p.layout=l;p.position=r.id;p.status='active';p.run++;p.used.add(l.id);const s=record(p,'rooms',r);s.known=s.visited=true;return null;
 }
 if(p.status!=='active')return 'not_active';
 const l=p.layout,r=l.rooms.find(r=>r.id===p.position);
 if(e.type==='end'){
  if(e.outcome!=='failed'&&!r.exit)return 'not_at_exit';
  if(e.outcome==='completed'&&l.goals.some(g=>record(p,'challenges',l.challenges.find(h=>h.id===g)).state!=='resolved'))return 'incomplete_goals';
  p.status=e.outcome;return null;
 }
 if(e.type==='roomState'){
  if(e.room!==p.position)return 'not_at_room';
  const s=record(p,'rooms',r);s.cleared=e.cleared;s.changed=e.changed;return null;
 }
 if(own(e,'edge')){
  const link=l.edges.find(x=>x.id===e.edge&&x.from===p.position);if(!link)return 'not_at_passage';
  const s=record(p,'edges',link),dest=l.rooms.find(x=>x.id===link.to);
  if(e.type==='discover'||e.type==='reveal'){
   if(s.known||link.hidden!==(e.type==='reveal'))return 'invalid_discovery';
   s.known=true;record(p,'rooms',dest).known=true;return null;
  }
  if(!s.known)return 'unknown_passage';
  if(e.type==='gate'){
   if(s.gate===e.gate||e.gate==='open'&&C.evaluate(link.condition,e.facts)!==true)return 'invalid_gate';s.gate=e.gate;return null;
  }
  if(e.type==='move'){
   if(s.gate!=='open'||C.evaluate(link.condition,e.facts)!==true)return 'access_unconfirmed';
   p.position=dest.id;const next=record(p,'rooms',dest);next.known=next.visited=true;return null;
  }
 }
 if(own(e,'challenge')){
  const h=l.challenges.find(h=>h.id===e.challenge&&h.room===p.position);if(!h)return 'not_at_challenge';
  const s=record(p,'challenges',h);
  if(e.type==='observe'){if(s.known)return 'already_observed';s.known=true;return null}
  if(!s.known&&!(e.type==='trigger'&&h.kind==='hazard'&&!h.requiresObservation))return 'unknown_challenge';
  if(e.type==='attemptFailed'){if(h.kind==='hazard'||s.state!=='pending')return 'invalid_attempt';s.failedAttempts++;return null}
  if(e.type==='trigger'){if(h.kind!=='hazard'||s.state!=='pending'||C.evaluate(h.triggerCondition,e.facts)!==true)return 'invalid_trigger';s.known=true;s.state='triggered';return null}
  if(e.type==='bypass'){if(s.state!=='pending'||C.evaluate(h.bypassCondition,e.facts)!==true)return 'invalid_bypass';s.state='bypassed';return null}
  if(e.type==='resolve'){if(!['pending','triggered'].includes(s.state)||C.evaluate(h.condition,e.facts)!==true)return 'invalid_resolution';s.state='resolved';return null}
 }
 return 'invalid_type';
}
function project(s){
 if(!exact(s,['version','config','events'])||!journalLimit(s.version)||!validConfig(s.config)||!arr(s.events,journalLimit(s.version),e=>validEvent(s.config,e))||!unique(s.events,e=>e.id))return null;
 const p=initial();for(let i=0;i<s.events.length;i++){const e=s.events[i];if(e.revision!==i||step(s.config,p,e))return null}return p;
}
function apply(s,e){const fail=error=>({ok:false,state:s,error});const p=project(s);if(!p)return fail('invalid_snapshot');if(!validEvent(s.config,e))return fail('invalid_event');const prior=s.events.find(x=>x.id===e.id);if(prior)return canon(prior)===canon(e)?{ok:true,state:s,replay:true}:fail('event_conflict');if(e.revision!==s.events.length)return fail('stale_revision');if(s.events.length>=journalLimit(s.version))return fail('capacity');const error=step(s.config,p,e);if(error)return fail(error);return {ok:true,state:{version:s.version,config:clone(s.config),events:[...s.events.map(clone),clone(e)]},replay:false}}
// Filtered view only. Config and full journal are privileged inputs, never a player-facing map.
function view(s){const p=project(s);if(!p)return null;const out={run:p.run,status:p.status,position:p.position,rooms:[],edges:[],challenges:[]};if(!p.layout)return out;
 for(const r of p.layout.rooms){const x=record(p,'rooms',r);if(x.known)out.rooms.push({id:r.id,visited:x.visited,cleared:x.cleared,changed:x.changed})}
 for(const e of p.layout.edges){const x=record(p,'edges',e);if(x.known)out.edges.push({id:e.id,from:e.from,to:e.to,gate:x.gate})}
 for(const h of p.layout.challenges){const x=record(p,'challenges',h);if(x.known)out.challenges.push({id:h.id,room:h.room,kind:h.kind,state:x.state,failedAttempts:x.failedAttempts})}
 return out;
}
function route(s,target,facts){const p=project(s);if(!p||p.status!=='active'||!id(target)||!C.validFacts(facts)||!p.layout.rooms.some(r=>r.id===target&&record(p,'rooms',r).known))return null;
 const q=[[p.position,[]]],seen=new Set([p.position]);for(let i=0;i<q.length;i++){const [at,path]=q[i];if(at===target)return path;for(const e of p.layout.edges)if(e.from===at&&!seen.has(e.to)){const x=record(p,'edges',e);if(x.known&&x.gate==='open'&&C.evaluate(e.condition,facts)===true){seen.add(e.to);q.push([e.to,[...path,e.id]])}}}return null;
}
exportsLocal={validateSnapshot:s=>project(s)!==null,create,apply,view,route};

return exportsLocal;})();
const progression=(()=>{let exportsLocal={};
/* RP-AICE local progression and quests. No native state, external owner writes, RNG or chat I/O. */
'use strict';
const {journalLimit}=journal_limits;
const C=conditions;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[\x00-\x1f\x7f]/.test(x);
const arr=(x,max,fn)=>Array.isArray(x)&&x.length<=max&&Array.from(x).every(fn);
const unique=(x,key)=>new Set(x.map(key)).size===x.length;
const clone=x=>JSON.parse(JSON.stringify(x));
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0, pos=x=>uint(x)&&x>0;
const group=x=>x===null||id(x);
const reward=x=>exact(x,['xp','points'])&&uint(x.xp)&&uint(x.points);
const list=(x,max,fn)=>arr(x,max,fn)&&unique(x,y=>y);
const groups=(x,known)=>arr(x,128,g=>list(g,128,y=>id(y)&&known.has(y))&&g.length>0);
// Conservative cycle detection, including every alternative dependency edge.
function acyclic(graph){const visiting=new Set(),done=new Set();function visit(k){if(visiting.has(k))return false;if(done.has(k))return true;visiting.add(k);for(const n of graph.get(k)||[])if(!visit(n))return false;visiting.delete(k);done.add(k);return true}return [...graph.keys()].every(visit)}
function validConfig(c){
 if(!exact(c,['session','branch','rule','authority','character','initialXP','levels','skills','quests','gains','achievements'])||!['session','branch','rule','authority','character'].every(k=>id(c[k]))||!uint(c.initialXP))return false;
 if(!arr(c.levels,128,l=>exact(l,['xp','points'])&&uint(l.xp)&&uint(l.points))||!c.levels.length||c.levels[0].xp!==0||c.levels.some((l,i)=>i>0&&l.xp<=c.levels[i-1].xp)||c.levels.reduce((n,l)=>n+BigInt(l.points),0n)>BigInt(Number.MAX_SAFE_INTEGER))return false;
 if(!arr(c.skills,128,s=>exact(s,['id','group','ranks'])&&id(s.id)&&group(s.group)&&arr(s.ranks,32,r=>exact(r,['cost','level','requires','condition'])&&pos(r.cost)&&pos(r.level)&&r.level<=c.levels.length&&arr(r.requires,128,x=>exact(x,['skill','rank'])&&id(x.skill)&&pos(x.rank))&&unique(r.requires,x=>x.skill)&&C.valid(r.condition))&&s.ranks.length)||!unique(c.skills,s=>s.id)||c.skills.reduce((n,s)=>n+s.ranks.length,0)>512)return false;
 const skillMap=new Map(c.skills.map(s=>[s.id,s])),sg=new Map();
 for(const s of c.skills)for(let i=0;i<s.ranks.length;i++){const r=s.ranks[i];if(r.requires.some(x=>!skillMap.has(x.skill)||skillMap.get(x.skill).ranks.length<x.rank||x.skill===s.id&&x.rank>=i+1))return false;sg.set(s.id+':'+(i+1),[...(i?[s.id+':'+i]:[]),...r.requires.map(x=>x.skill+':'+x.rank)])}
 if(!acyclic(sg))return false;
 if(!arr(c.quests,128,q=>exact(q,['id','group','requires','condition','steps','goals','finishCondition','reward'])&&id(q.id)&&group(q.group)&&list(q.requires,128,id)&&C.valid(q.condition)&&C.valid(q.finishCondition)&&reward(q.reward)&&arr(q.steps,128,s=>exact(s,['id','group','requires','condition'])&&id(s.id)&&group(s.group)&&C.valid(s.condition))&&unique(q.steps,s=>s.id))||!unique(c.quests,q=>q.id)||c.quests.reduce((n,q)=>n+q.steps.length,0)>512)return false;
 const quests=new Set(c.quests.map(q=>q.id));if(c.quests.some(q=>q.requires.some(x=>!quests.has(x)))||!acyclic(new Map(c.quests.map(q=>[q.id,q.requires]))))return false;
 for(const q of c.quests){const steps=new Set(q.steps.map(s=>s.id));if(!groups(q.goals,steps)||q.steps.some(s=>!groups(s.requires,steps))||!acyclic(new Map(q.steps.map(s=>[s.id,s.requires.flat()]))))return false}
 if(!arr(c.gains,128,g=>exact(g,['id','xp','condition'])&&id(g.id)&&pos(g.xp)&&C.valid(g.condition))||!unique(c.gains,g=>g.id))return false;
 return arr(c.achievements,128,a=>exact(a,['id','level','requires','condition','reward'])&&id(a.id)&&pos(a.level)&&a.level<=c.levels.length&&list(a.requires,128,q=>id(q)&&quests.has(q))&&C.valid(a.condition)&&reward(a.reward))&&unique(c.achievements,a=>a.id);
}
function create(config){if(!validConfig(config))throw Error('invalid_config');return {version:1,config:clone(config),events:[]}}
const common=['id','session','branch','rule','authority','actor','revision','confirmed','evidence','type'];
const fields={earn:['gain','occurrence','facts'],allocate:['skill','facts'],accept:['quest','facts'],step:['quest','step','facts'],finish:['quest','facts'],end:['quest','outcome'],qualify:['achievement','facts'],claim:['kind','target']};
function validEvent(c,e){return obj(e)&&typeof e.type==='string'&&own(fields,e.type)&&exact(e,[...common,...fields[e.type]])&&id(e.id)&&e.session===c.session&&e.branch===c.branch&&e.rule===c.rule&&e.authority===c.authority&&[c.character,c.authority].includes(e.actor)&&uint(e.revision)&&e.confirmed===true&&text(e.evidence)&&['gain','occurrence','skill','quest','step','achievement','target'].every(k=>!own(e,k)||id(e[k]))&&(!own(e,'facts')||C.validFacts(e.facts))&&(!own(e,'outcome')||['failed','abandoned'].includes(e.outcome))&&(!own(e,'kind')||['quest','achievement'].includes(e.kind))}
const level=(c,xp)=>c.levels.filter(l=>l.xp<=xp).length;
function initial(c){let l=level(c,c.initialXP);return {xp:c.initialXP,level:l,points:c.levels.slice(0,l).reduce((n,x)=>n+x.points,0),skills:Object.fromEntries(c.skills.map(s=>[s.id,0])),quests:Object.fromEntries(c.quests.map(q=>[q.id,{status:'idle',steps:[],claimed:false}])),achievements:Object.fromEntries(c.achievements.map(a=>[a.id,{qualified:false,claimed:false}])),occurrences:new Set()}}
function credit(c,p,r){const xp=p.xp+r.xp;if(!uint(xp))return 'overflow';const l=level(c,xp),points=BigInt(p.points)+BigInt(r.points)+c.levels.slice(p.level,l).reduce((n,x)=>n+BigInt(x.points),0n);if(points>BigInt(Number.MAX_SAFE_INTEGER))return 'overflow';p.xp=xp;p.level=l;p.points=Number(points);return null}
const passes=(p,f)=>C.evaluate(p,f)===true;
const complete=(p,ids)=>ids.every(q=>p.quests[q].status==='completed');
const satisfied=(groups,steps)=>groups.every(g=>g.some(x=>steps.includes(x)));
function step(c,p,e){
 if(e.type==='earn'){const g=c.gains.find(g=>g.id===e.gain);if(!g||p.occurrences.has(e.occurrence)||!passes(g.condition,e.facts))return 'ineligible_gain';const err=credit(c,p,{xp:g.xp,points:0});if(err)return err;p.occurrences.add(e.occurrence);return null}
 if(e.type==='allocate'){const s=c.skills.find(s=>s.id===e.skill),r=s&&s.ranks[p.skills[s.id]];if(!r||p.level<r.level||p.points<r.cost||!r.requires.every(x=>p.skills[x.skill]>=x.rank)||!passes(r.condition,e.facts)||s.group!==null&&c.skills.some(x=>x.id!==s.id&&x.group===s.group&&p.skills[x.id]>0))return 'ineligible_skill';p.points-=r.cost;p.skills[s.id]++;return null}
 if(e.type==='qualify'){const a=c.achievements.find(a=>a.id===e.achievement);if(!a||p.achievements[a.id].qualified||p.level<a.level||!complete(p,a.requires)||!passes(a.condition,e.facts))return 'ineligible_achievement';p.achievements[a.id].qualified=true;return null}
 if(e.type==='claim'){const isQuest=e.kind==='quest',def=(isQuest?c.quests:c.achievements).find(x=>x.id===e.target),v=def&&(isQuest?p.quests:p.achievements)[def.id];if(!v||v.claimed||!(isQuest?v.status==='completed':v.qualified))return 'ineligible_reward';const err=credit(c,p,def.reward);if(err)return err;v.claimed=true;return null}
 const q=c.quests.find(q=>q.id===e.quest),v=q&&p.quests[q.id];if(!v)return 'unknown_quest';
 if(e.type==='accept'){if(v.status!=='idle'||!complete(p,q.requires)||!passes(q.condition,e.facts)||q.group!==null&&c.quests.some(x=>x.id!==q.id&&x.group===q.group&&p.quests[x.id].status!=='idle'))return 'ineligible_quest';v.status='active';return null}
 if(v.status!=='active')return 'not_active';
 if(e.type==='step'){const t=q.steps.find(s=>s.id===e.step);if(!t||v.steps.includes(t.id)||!satisfied(t.requires,v.steps)||!passes(t.condition,e.facts)||t.group!==null&&q.steps.some(s=>s.id!==t.id&&s.group===t.group&&v.steps.includes(s.id)))return 'ineligible_step';v.steps.push(t.id);return null}
 if(e.type==='finish'){if(!satisfied(q.goals,v.steps)||!passes(q.finishCondition,e.facts))return 'incomplete_quest';v.status='completed';return null}
 if(e.type==='end'){v.status=e.outcome;return null}
 return 'invalid_type';
}
function project(s){if(!exact(s,['version','config','events'])||!journalLimit(s.version)||!validConfig(s.config)||!arr(s.events,journalLimit(s.version),e=>validEvent(s.config,e))||!unique(s.events,e=>e.id))return null;const p=initial(s.config);for(let i=0;i<s.events.length;i++){const e=s.events[i];if(e.revision!==i||step(s.config,p,e))return null}return p}
function apply(s,e){const fail=error=>({ok:false,state:s,error});const p=project(s);if(!p)return fail('invalid_snapshot');if(!validEvent(s.config,e))return fail('invalid_event');const prior=s.events.find(x=>x.id===e.id);if(prior)return canon(prior)===canon(e)?{ok:true,state:s,replay:true}:fail('event_conflict');if(e.revision!==s.events.length)return fail('stale_revision');if(s.events.length>=journalLimit(s.version))return fail('capacity');const error=step(s.config,p,e);if(error)return fail(error);return {ok:true,state:{version:s.version,config:clone(s.config),events:[...s.events.map(clone),clone(e)]},replay:false}}
// Full director view, not a player-facing prompt. No disclosure of unaccepted quests by a runtime.
function view(s){const p=project(s);if(!p)return null;const {occurrences,...out}=p;return out}
exportsLocal={validateSnapshot:s=>project(s)!==null,create,apply,view};

return exportsLocal;})();
const temporal=(()=>{let exportsLocal={};
/* RP-AICE local gameplay effect ledger. External time only; no clock writes, native state or power/inventory effects. */
'use strict';
const {journalLimit}=journal_limits;
const C=conditions;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[\x00-\x1f\x7f]/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0, pos=x=>uint(x)&&x>0;
const arr=(x,max,fn)=>Array.isArray(x)&&x.length<=max&&Array.from(x).every(fn);
const unique=(x,key)=>new Set(x.map(key)).size===x.length;
const list=(x,fn)=>arr(x,128,fn)&&unique(x,y=>y.id);
const clone=x=>JSON.parse(JSON.stringify(x));
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
function validConfig(c){return exact(c,['session','branch','rule','authority','subject','clock','unit','effects','cooldowns','deadlines'])&&['session','branch','rule','authority','subject','clock'].every(k=>id(c[k]))&&['minute','second','round','turn','tick'].includes(c.unit)&&list(c.effects,d=>exact(d,['id','stat','modifier','duration','runBound','policy','maxStacks','group','condition'])&&id(d.id)&&id(d.stat)&&Number.isSafeInteger(d.modifier)&&Math.abs(d.modifier)<=1000000&&(d.duration===null||pos(d.duration))&&typeof d.runBound==='boolean'&&['reject','refresh','stack'].includes(d.policy)&&pos(d.maxStacks)&&d.maxStacks<=32&&(d.policy==='stack'||d.maxStacks===1)&&(d.group===null||id(d.group))&&C.valid(d.condition))&&list(c.cooldowns,d=>exact(d,['id','duration','condition'])&&id(d.id)&&pos(d.duration)&&C.valid(d.condition))&&list(c.deadlines,d=>exact(d,['id','duration','armCondition','meetCondition'])&&id(d.id)&&pos(d.duration)&&C.valid(d.armCondition)&&C.valid(d.meetCondition))}
const validTime=(c,t)=>exact(t,['session','branch','clock','unit','tick','source'])&&t.session===c.session&&t.branch===c.branch&&t.clock===c.clock&&t.unit===c.unit&&uint(t.tick)&&text(t.source);
function create(config){if(!validConfig(config))throw Error('invalid_config');return {version:1,config:clone(config),events:[]}}
const common=['id','session','branch','rule','authority','actor','revision','confirmed','evidence','time','type'];
const fields={grant:['target','occurrence','run','facts'],remove:['instance'],use:['target','occurrence','facts'],arm:['target','occurrence','facts'],meet:['target','facts'],cancel:['target'],'run-end':['run']};
function validEvent(c,e){return obj(e)&&typeof e.type==='string'&&own(fields,e.type)&&exact(e,[...common,...fields[e.type]])&&id(e.id)&&e.session===c.session&&e.branch===c.branch&&e.rule===c.rule&&e.authority===c.authority&&[c.subject,c.authority].includes(e.actor)&&uint(e.revision)&&e.confirmed===true&&text(e.evidence)&&validTime(c,e.time)&&['target','occurrence','instance'].every(k=>!own(e,k)||id(e[k]))&&(!own(e,'facts')||C.validFacts(e.facts))&&(!own(e,'run')||(e.type==='grant'&&e.run===null)||id(e.run))&&(!['remove','cancel','run-end'].includes(e.type)||e.actor===c.authority)}
const passes=(p,f)=>C.evaluate(p,f)===true;
function initial(){return {last:null,effects:[],cooldowns:new Map(),deadlines:new Map(),occurrences:new Set(),closedRuns:new Set()}}
const status=(r,t)=>r.terminal??(r.endsAt!==null&&t>=r.endsAt?'expired':'active');
const deadlineStatus=(r,t)=>r.terminal??(t>=r.dueAt?'due':'pending');
const safeEnd=(t,d)=>uint(t+d)?t+d:null;
function step(c,p,e){const t=e.time.tick;if(p.last!==null&&t<p.last)return 'backdated_time';if(own(e,'occurrence')&&p.occurrences.has(e.occurrence))return 'duplicate_occurrence';
 if(e.type==='grant'){
  const d=c.effects.find(x=>x.id===e.target);if(!d||d.runBound!==(e.run!==null)||e.run!==null&&p.closedRuns.has(e.run)||!passes(d.condition,e.facts))return 'ineligible_effect';
  const active=p.effects.filter(x=>status(x,t)==='active'), same=active.filter(x=>x.effect===d.id);
  if(d.group!==null&&active.some(x=>x.effect!==d.id&&x.group===d.group))return 'exclusive_effect';
  // Refresh only replaces the same effect in the same scope; never ends another run's effect.
  if(d.policy==='refresh'&&same.some(x=>x.run!==e.run))return 'scope_conflict';
  if(d.policy!=='refresh'&&same.length>=d.maxStacks)return 'stack_limit';
  const end=d.duration===null?null:safeEnd(t,d.duration);if(d.duration!==null&&end===null)return 'overflow';
  if(d.policy==='refresh')for(const x of same){x.terminal='superseded';x.endedAt=t}
  p.effects.push({instance:e.id,effect:d.id,stat:d.stat,modifier:d.modifier,group:d.group,run:e.run,startedAt:t,endsAt:end,terminal:null,endedAt:null});
 }else if(e.type==='remove'){
  const r=p.effects.find(x=>x.instance===e.instance);if(!r||status(r,t)!=='active')return 'not_active';r.terminal='cancelled';r.endedAt=t;
 }else if(e.type==='run-end'){
  if(p.closedRuns.has(e.run))return 'run_already_closed';p.closedRuns.add(e.run);for(const r of p.effects)if(r.run===e.run&&status(r,t)==='active'){r.terminal='run-ended';r.endedAt=t}
 }else if(e.type==='use'){
  const d=c.cooldowns.find(x=>x.id===e.target);if(!d||!passes(d.condition,e.facts))return 'ineligible_use';if(p.cooldowns.has(d.id)&&t<p.cooldowns.get(d.id))return 'cooldown';const end=safeEnd(t,d.duration);if(end===null)return 'overflow';p.cooldowns.set(d.id,end);
 }else if(e.type==='arm'){
  const d=c.deadlines.find(x=>x.id===e.target);if(!d||p.deadlines.has(d.id)||!passes(d.armCondition,e.facts))return 'ineligible_deadline';const end=safeEnd(t,d.duration);if(end===null)return 'overflow';p.deadlines.set(d.id,{startedAt:t,dueAt:end,terminal:null,resolvedAt:null});
 }else if(['meet','cancel'].includes(e.type)){
  const d=c.deadlines.find(x=>x.id===e.target), r=p.deadlines.get(e.target);if(!d||!r||deadlineStatus(r,t)!=='pending'||e.type==='meet'&&!passes(d.meetCondition,e.facts))return 'ineligible_deadline';r.terminal=e.type==='meet'?'met':'cancelled';r.resolvedAt=t;
 }else return 'invalid_type';
 p.last=t;if(own(e,'occurrence'))p.occurrences.add(e.occurrence);return null;
}
function project(s){if(!exact(s,['version','config','events'])||!journalLimit(s.version)||!validConfig(s.config)||!arr(s.events,journalLimit(s.version),e=>validEvent(s.config,e))||!unique(s.events,e=>e.id))return null;const p=initial();for(let i=0;i<s.events.length;i++){const e=s.events[i];if(e.revision!==i||step(s.config,p,e))return null}return p}
function apply(s,e){const fail=error=>({ok:false,state:s,error});const p=project(s);if(!p)return fail('invalid_snapshot');if(!validEvent(s.config,e))return fail('invalid_event');const prior=s.events.find(x=>x.id===e.id);if(prior)return canon(prior)===canon(e)?{ok:true,state:s,replay:true}:fail('event_conflict');if(e.revision!==s.events.length)return fail('stale_revision');if(s.events.length>=journalLimit(s.version))return fail('capacity');const error=step(s.config,p,e);if(error)return fail(error);return {ok:true,state:{version:s.version,config:clone(s.config),events:[...s.events.map(clone),clone(e)]},replay:false}}
// Projection uses supplied authoritative observation only. The caller must attest its freshness and clock/branch identity.
function view(s,time){const p=project(s);if(!p||!validTime(s.config,time)||p.last!==null&&time.tick<p.last)return null;const t=time.tick,modifiers=new Map();const effects=p.effects.map(r=>{const state=status(r,t);if(state==='active')modifiers.set(r.stat,(modifiers.get(r.stat)??0)+r.modifier);const {terminal,...out}=r;return {...out,endedAt:state==='expired'?r.endsAt:r.endedAt,status:state}});
 const cooldowns=Object.fromEntries(s.config.cooldowns.map(d=>{const readyAt=p.cooldowns.get(d.id)??null;return [d.id,{ready:readyAt===null||t>=readyAt,readyAt,remaining:readyAt===null?0:Math.max(0,readyAt-t)}]}));
 const deadlines=Object.fromEntries(s.config.deadlines.map(d=>{const r=p.deadlines.get(d.id);if(!r)return [d.id,{status:'unarmed'}];const {terminal,...out}=r;return [d.id,{...out,status:deadlineStatus(r,t)}]}));return {asOf:clone(time),effects,modifiers:Object.fromEntries(modifiers),cooldowns,deadlines}}
function deadlineFact(s,target,time){const v=view(s,time);if(!v||!id(target)||!own(v.deadlines,target)||v.deadlines[target].status==='unarmed')return null;return v.deadlines[target].status==='pending'}
exportsLocal={validateSnapshot:s=>project(s)!==null,create,apply,view,deadlineFact};

return exportsLocal;})();
const encounter=(()=>{let exportsLocal={};
/* RP-AICE local fictional encounter journal. No damage model, RNG, clock, resource, power or native writes. */
'use strict';
const {journalLimit}=journal_limits;
const C=conditions, D=dice;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k));
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[\x00-\x1f\x7f]/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const bounded=(x,n)=>uint(x)&&x<=n;
const arr=(x,max,fn)=>Array.isArray(x)&&x.length<=max&&Array.from(x).every(fn);
const unique=(x,key)=>new Set(x.map(key)).size===x.length;
const list=(x,n,fn)=>arr(x,n,fn)&&unique(x,y=>y.id);
const clone=x=>JSON.parse(JSON.stringify(x));
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const passes=(p,f)=>C.evaluate(p,f)===true;
function validConfig(c){return exact(c,['session','branch','rule','authority','encounter','participants','actions','waves','bosses','outcomes'])&&['session','branch','rule','authority','encounter'].every(k=>id(c[k]))&&list(c.waves,32,w=>exact(w,['id','condition'])&&id(w.id)&&C.valid(w.condition))&&list(c.participants,64,p=>exact(p,['id','initiative','tie','actions','reactions','wave'])&&id(p.id)&&p.id!==c.authority&&Number.isSafeInteger(p.initiative)&&uint(p.tie)&&bounded(p.actions,32)&&bounded(p.reactions,32)&&(p.wave===null||c.waves.some(w=>w.id===p.wave)))&&c.participants.some(p=>p.wave===null)&&unique(c.participants,p=>JSON.stringify([p.initiative,p.tie]))&&c.waves.every(w=>c.participants.some(p=>p.wave===w.id))&&list(c.actions,128,d=>exact(d,['id','cost','kind','reactable','condition'])&&id(d.id)&&bounded(d.cost,32)&&d.cost>0&&['action','reaction'].includes(d.kind)&&typeof d.reactable==='boolean'&&(d.kind==='action'||!d.reactable)&&C.valid(d.condition))&&list(c.bosses,16,b=>exact(b,['id','phases'])&&c.participants.some(p=>p.id===b.id)&&arr(b.phases,31,C.valid)&&b.phases.length>0)&&list(c.outcomes,32,d=>exact(d,['id','condition'])&&id(d.id)&&C.valid(d.condition))&&c.outcomes.length>0;}
function create(config){if(!validConfig(config))throw Error('invalid_config');return {version:1,config:clone(config),events:[]};}
const common=['id','session','branch','rule','authority','encounter','actor','revision','confirmed','evidence','type'];
const fields={start:[],round:[],turn:['participant'],declare:['participant','action','facts'],react:['participant','action','facts'],'resolve-reaction':['outcome'],resolve:['outcome'],oppose:['a','b'],'end-turn':[],'end-round':[],availability:['participant','status'],'wave-arrive':['wave','facts'],'wave-cancel':['wave'],'boss-phase':['boss','phase','facts'],close:['outcome','facts']};
function validEvent(c,e){return obj(e)&&typeof e.type==='string'&&own(fields,e.type)&&exact(e,[...common,...fields[e.type]])&&id(e.id)&&e.session===c.session&&e.branch===c.branch&&e.rule===c.rule&&e.authority===c.authority&&e.encounter===c.encounter&&uint(e.revision)&&e.confirmed===true&&text(e.evidence)&&['participant','action','wave','boss','outcome','status'].every(k=>!own(e,k)||id(e[k]))&&(!own(e,'facts')||C.validFacts(e.facts))&&(!own(e,'phase')||uint(e.phase))&&(!own(e,'a')||Number.isSafeInteger(e.a)&&Number.isSafeInteger(e.b))&&(['declare','react'].includes(e.type)?e.actor===e.participant:e.actor===c.authority);}
const initial=c=>({status:'idle',round:0,roundOpen:false,order:[],cursor:0,current:null,participants:Object.fromEntries(c.participants.map(p=>[p.id,p.wave===null?'active':'queued'])),remaining:{},waves:Object.fromEntries(c.waves.map(w=>[w.id,'queued'])),bossPhases:Object.fromEntries(c.bosses.map(b=>[b.id,1])),pending:null,reaction:null,reacted:[],resolutions:[],outcome:null});
function next(p){return p.order.slice(p.cursor).find(x=>p.participants[x]==='active')??null;}
const outcomes=['success','failure','partial','tie','cancelled'];
function step(c,p,e){if(e.type==='start'){if(p.status!=='idle')return 'already_started';p.status='active';return null}if(p.status!=='active')return 'not_active';
 if(e.type==='round'){
  if(p.roundOpen||p.current!==null||p.pending!==null)return 'round_open';const participants=c.participants.filter(x=>p.participants[x.id]==='active').sort((a,b)=>a.initiative===b.initiative?(a.tie<b.tie?-1:1):(a.initiative>b.initiative?-1:1));if(!participants.length)return 'no_active_participant';p.round++;p.roundOpen=true;p.order=participants.map(x=>x.id);p.cursor=0;p.remaining=Object.fromEntries(participants.map(x=>[x.id,{actions:x.actions,reactions:x.reactions}]));
 }else if(e.type==='turn'){
  if(!p.roundOpen||p.current!==null||next(p)!==e.participant)return 'not_next_participant';p.cursor=p.order.indexOf(e.participant)+1;p.current=e.participant;
 }else if(['declare','react'].includes(e.type)){
  const d=c.actions.find(x=>x.id===e.action),r=own(p.remaining,e.participant)?p.remaining[e.participant]:null;const isReaction=e.type==='react';if(!p.roundOpen||p.current===null||p.participants[e.participant]!=='active'||!r||!d||d.kind!==(isReaction?'reaction':'action')||!passes(d.condition,e.facts))return 'ineligible_action';
  if(isReaction){if(!p.pending||!c.actions.find(a=>a.id===p.pending.action).reactable||p.reaction||p.current===e.participant||p.reacted.includes(e.participant)||r.reactions<d.cost)return 'reaction_unavailable';r.reactions-=d.cost;p.reacted.push(e.participant);p.reaction={id:e.id,participant:e.participant,action:d.id,kind:d.kind};}
  else{if(p.current!==e.participant||p.pending||r.actions<d.cost)return 'action_unavailable';r.actions-=d.cost;p.pending={id:e.id,participant:e.participant,action:d.id,kind:d.kind};p.reacted=[];}
 }else if(e.type==='resolve-reaction'){
  if(!p.reaction||!outcomes.includes(e.outcome))return 'no_reaction';p.resolutions.push({...p.reaction,outcome:e.outcome,resolution:e.id});p.reaction=null;
 }else if(e.type==='resolve'||e.type==='oppose'){
  if(!p.pending||p.reaction)return 'pending_reaction_or_no_action';const result=e.type==='oppose'?D.oppose(e.a,e.b):e.outcome;const outcome=e.type==='oppose'?(result==='a'?'success':result==='b'?'failure':result):result;if(!outcomes.includes(outcome))return 'invalid_outcome';p.resolutions.push({...p.pending,outcome,resolution:e.id,...(e.type==='oppose'?{opposed:{a:e.a,b:e.b}}:{})});p.pending=null;p.reacted=[];
 }else if(e.type==='end-turn'){
  if(!p.roundOpen||p.current===null||p.pending||p.reaction)return 'cannot_end_turn';p.current=null;
 }else if(e.type==='end-round'){
  if(!p.roundOpen||p.current!==null||next(p)!==null||p.pending||p.reaction)return 'cannot_end_round';p.roundOpen=false;
 }else if(e.type==='availability'){
  if(!own(p.participants,e.participant)||!['active','unavailable','withdrawn'].includes(e.status)||!['active','unavailable'].includes(p.participants[e.participant])||p.participants[e.participant]===e.status||p.current!==null||p.pending||p.reaction||p.roundOpen&&e.status==='active')return 'invalid_availability';p.participants[e.participant]=e.status;
 }else if(e.type==='wave-arrive'||e.type==='wave-cancel'){
  const d=c.waves.find(x=>x.id===e.wave);if(!d||p.roundOpen||p.waves[e.wave]!=='queued'||e.type==='wave-arrive'&&!passes(d.condition,e.facts))return 'ineligible_wave';p.waves[e.wave]=e.type==='wave-arrive'?'arrived':'cancelled';for(const x of c.participants.filter(x=>x.wave===d.id))p.participants[x.id]=e.type==='wave-arrive'?'active':'withdrawn';
 }else if(e.type==='boss-phase'){
  const b=c.bosses.find(x=>x.id===e.boss);if(!b||p.participants[b.id]!=='active'||p.pending||p.reaction||e.phase!==p.bossPhases[b.id]+1||e.phase>b.phases.length+1||!passes(b.phases[e.phase-2],e.facts))return 'ineligible_phase';p.bossPhases[b.id]=e.phase;
 }else if(e.type==='close'){
  const d=c.outcomes.find(x=>x.id===e.outcome);if(!d||p.pending||p.reaction||!passes(d.condition,e.facts))return 'ineligible_closure';p.status='closed';p.outcome=e.outcome;p.current=null;p.roundOpen=false;
 }else return 'invalid_type';return null;
}
function project(s){if(!exact(s,['version','config','events'])||!journalLimit(s.version)||!validConfig(s.config)||!arr(s.events,journalLimit(s.version),e=>validEvent(s.config,e))||!unique(s.events,e=>e.id))return null;const p=initial(s.config);for(let i=0;i<s.events.length;i++){const e=s.events[i];if(e.revision!==i||step(s.config,p,e))return null}return p;}
function apply(s,e){const fail=error=>({ok:false,state:s,error});const p=project(s);if(!p)return fail('invalid_snapshot');if(!validEvent(s.config,e))return fail('invalid_event');const old=s.events.find(x=>x.id===e.id);if(old)return canon(old)===canon(e)?{ok:true,state:s,replay:true}:fail('event_conflict');if(e.revision!==s.events.length)return fail('stale_revision');if(s.events.length>=journalLimit(s.version))return fail('capacity');const error=step(s.config,p,e);if(error)return fail(error);return {ok:true,state:{version:s.version,config:clone(s.config),events:[...s.events.map(clone),clone(e)]},replay:false};}
function view(s){const p=project(s);return p?{...p,next:p.roundOpen&&p.current===null?next(p):null}:null;}
exportsLocal={validateSnapshot:s=>project(s)!==null,create,apply,view};

return exportsLocal;})();
const competition=(()=>{let exportsLocal={};
/* RP-AICE local competition projections. No writes, RNG, host I/O or native bridge. */
'use strict';
const G=game_ledger;
const fail=m=>{throw new RangeError(m)};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const int=Number.isSafeInteger;
const eq=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((x,i)=>eq(x,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&eq(a[k],b[k]));}; // JSON object key order is not part of the schedule
const safe=n=>int(n)?n:fail('integer_overflow');
const scope=s=>({session:s.config.session,branch:s.config.branch,rule:s.config.rule,participants:[...s.config.participants],maxRound:s.config.maxRound});
function context(s){const p=G.view(s);if(!p)fail('invalid_snapshot');return p}
function rr(s,legs){if(![1,2].includes(legs))fail('invalid_legs');const sc=scope(s),ps=[...sc.participants];if(ps.length%2)ps.push(null);const rounds=(ps.length-1)*legs;if(rounds>sc.maxRound)fail('round_limit');let fixtures=[],byes=[];
 for(let leg=0;leg<legs;leg++)for(let r=1;r<ps.length;r++){let round=leg*(ps.length-1)+r;for(let i=0;i<ps.length/2;i++){let a=ps[i],b=ps[ps.length-1-i];if(leg)[a,b]=[b,a];if(a===null||b===null)byes.push({round,participant:a??b});else fixtures.push({id:`rr-${round}-${i+1}`,round,a,b});}ps.splice(1,0,ps.pop());}
 return {kind:'roundRobin',scope:sc,legs,rounds,fixtures,byes,minimumEvents:2+3*fixtures.length};}
function roundRobin(s,legs){context(s);return rr(s,legs)}
function checkFixture(p,f){if(!own(p.matches,f.id))return null;const m=p.matches[f.id];if(m.round!==f.round||m.a!==f.a||m.b!==f.b)fail('fixture_conflict');return m}
function validateRR(s,p,plan){if(!plan||!eq(plan,rr(s,plan.legs)))fail('invalid_plan');const ids=new Set(plan.fixtures.map(f=>f.id));if(Object.keys(p.matches).some(k=>!ids.has(k)))fail('unexpected_match');for(const f of plan.fixtures)checkFixture(p,f);}
const metrics=['points','wins','difference','scored','buchholz'];
function checkPolicy(q){if(!q||!['win','draw','loss','bye'].every(k=>int(q[k]))||!Array.isArray(q.tiebreak)||!q.tiebreak.length||q.tiebreak[0]!=='points'||q.tiebreak.some(k=>!metrics.includes(k))||new Set(q.tiebreak).size!==q.tiebreak.length)fail('invalid_points_policy')}
function table(s,p,fixtures,byes,q){checkPolicy(q);let rows=s.config.participants.map(participant=>({participant,played:0,wins:0,draws:0,losses:0,points:0,scored:0,conceded:0,difference:0,buchholz:0,byes:0}));const map=new Map(rows.map(r=>[r.participant,r])),played=[],pending=[],cancelled=[];
 for(const f of fixtures){const m=checkFixture(p,f);if(m?.status!=='confirmed'){(m?.status==='cancelled'?cancelled:pending).push(f.id);continue;}played.push(f);for(const [a,b] of [[f.a,f.b],[f.b,f.a]]){const r=map.get(a);r.played++;r.scored=safe(r.scored+m.scores[a]);r.conceded=safe(r.conceded+m.scores[b]);const outcome=m.result.outcome==='draw'?'draw':m.result.winner===a?'win':'loss';r[outcome==='win'?'wins':outcome==='draw'?'draws':'losses']++;r.points=safe(r.points+q[outcome]);}}
 // A scheduled bye earns points only when every actual fixture of that round is confirmed.
 for(const b of byes){const fs=fixtures.filter(f=>f.round===b.round);if(fs.length&&fs.every(f=>p.matches[f.id]?.status==='confirmed')){let r=map.get(b.participant);r.byes++;r.points=safe(r.points+q.bye)}}
 for(const r of rows)r.difference=safe(r.scored-r.conceded);
 for(const f of played){const a=map.get(f.a),b=map.get(f.b);a.buchholz=safe(a.buchholz+b.points);b.buchholz=safe(b.buchholz+a.points)}
 const cmp=(a,b)=>{for(const k of q.tiebreak)if(a[k]!==b[k])return a[k]>b[k]?-1:1;return 0};rows.sort(cmp);let rank=1;rows.forEach((r,i)=>{if(i&&cmp(rows[i-1],r))rank=i+1;r.rank=rank});return {rows,played:played.length,pending,cancelled,complete:pending.length===0&&cancelled.length===0};}
function league(s,plan,q){const p=context(s);validateRR(s,p,plan);return table(s,p,plan.fixtures,plan.byes,q)}
function knockout(s){const p=context(s),sc=scope(s),ps=sc.participants;let size=2,seeds=[1,2];while(size<ps.length){size*=2;seeds=seeds.flatMap(x=>[x,size+1-x])}if(Math.log2(size)>sc.maxRound)fail('round_limit');let layer=seeds.map(i=>i<=ps.length?{kind:'known',participant:ps[i-1]}:{kind:'empty'});let ready=[],byes=[],blocked=[],nodes=[],used=new Set();for(let round=1;layer.length>1;round++){let next=[];for(let i=0;i<layer.length;i+=2){const id=`ko-${round}-${i/2+1}`,a=layer[i],b=layer[i+1];let value={kind:'pending'};if(a.kind==='empty'&&b.kind==='empty')value={kind:'empty'};else if(a.kind==='empty'||b.kind==='empty'){const other=a.kind==='empty'?b:a;if(other.kind==='known'){value=other;byes.push({id,round,participant:other.participant})}else value=other;}else if(a.kind==='known'&&b.kind==='known'){const f={id,round,a:a.participant,b:b.participant},m=checkFixture(p,f);used.add(id);if(!m){ready.push(f)}else if(m.status==='confirmed'&&m.result.outcome==='winner'){value={kind:'known',participant:m.result.winner};}else if(m.status==='cancelled'||m.status==='confirmed'){blocked.push(id)}}nodes.push({id,round,a:a.participant??null,b:b.participant??null,advance:value.participant??null});next.push(value);}layer=next;}
 if(Object.keys(p.matches).some(k=>!used.has(k)))fail('unexpected_or_unresolved_match');return {scope:sc,ready,byes,blocked,nodes,champion:layer[0].participant??null,minimumEvents:2+3*(ps.length-1)};}
function pairKey(a,b){return [a,b].sort().join(':')}
function nextSwiss(s,p,history,q,opt){const sc=scope(s),round=history.length+1;if(round>sc.maxRound)fail('round_limit');if(sc.participants.length>16)fail('swiss_size_limit');const fixtures=history.flatMap(h=>h.fixtures),byes=history.flatMap(h=>h.byes),t=table(s,p,fixtures,byes,q);if(!t.complete)fail('unresolved_prior_round');const order=t.rows.map(r=>r.participant),previous=new Set(fixtures.map(f=>pairKey(f.a,f.b))),usedByes=new Set(byes.map(b=>b.participant));let visits=0;
 function find(xs){if(++visits>100000)fail('pairing_search_limit');if(!xs.length)return [];const [a,...rest]=xs;for(let i=0;i<rest.length;i++){let b=rest[i];if(opt.noRepeat&&previous.has(pairKey(a,b)))continue;let tail=find(rest.filter((_,j)=>i!==j));if(tail)return [[a,b],...tail]}return null}
 let candidates=order.length%2?[...order].reverse().filter(x=>!usedByes.has(x)):[null];for(const bye of candidates){let pairs=find(order.filter(x=>x!==bye));if(pairs)return {kind:'swissRound',scope:sc,round,fixtures:pairs.map(([a,b],i)=>({id:`sw-${round}-${i+1}`,round,a,b})),byes:bye?[{round,participant:bye}]:[]};}return null;}
function swissNext(s,history,q,opt){const p=context(s);checkPolicy(q);if(!Array.isArray(history)||history.length>s.config.maxRound||!opt||typeof opt.noRepeat!=='boolean'||opt.bye!=='lowest-unused')fail('invalid_swiss_policy');let accepted=[],ids=new Set();for(const h of history){let expected=nextSwiss(s,p,accepted,q,opt);if(!expected||!eq(h,expected))fail('invalid_prior_pairing');accepted.push(h);for(const f of h.fixtures){checkFixture(p,f);ids.add(f.id)}}if(Object.keys(p.matches).some(k=>!ids.has(k)))fail('unexpected_match');return nextSwiss(s,p,accepted,q,opt);}
function elo(s,plan,q){const p=context(s);validateRR(s,p,plan);const ps=s.config.participants;if(!q||!q.initial||Object.keys(q.initial).length!==ps.length||!ps.every(x=>own(q.initial,x)&&int(q.initial[x])&&Math.abs(q.initial[x])<=1000000)||!int(q.k)||q.k<=0||q.k>10000||!Number.isFinite(q.scale)||q.scale<=0||q.rounding!=='nearest-away')fail('invalid_rating_policy');const ratings=Object.fromEntries(ps.map(x=>[x,q.initial[x]])),updates=[];const byId=new Map(plan.fixtures.map(f=>[f.id,f]));
 // The final confirmation event determines replay order; reviewed or cancelled results do not contribute.
 for(const e of s.events){if(e.type!=='confirm')continue;const m=p.matches[e.match];if(!m||m.status!=='confirmed'||m.lastResult!==e.id)continue;const f=byId.get(e.match);const a=f.a,b=f.b,expected=1/(1+10**((ratings[b]-ratings[a])/q.scale)),actual=m.result.outcome==='draw'?0.5:m.result.winner===a?1:0;let delta=q.k*(actual-expected);delta=Math.sign(delta)*Math.floor(Math.abs(delta)+0.5)||0;ratings[a]=safe(ratings[a]+delta);ratings[b]=safe(ratings[b]-delta);updates.push({match:f.id,confirmation:e.id,a,b,delta});}return {ratings,updates};}
exportsLocal={roundRobin,league,knockout,swissNext,elo};
// A fixed upper/lower bracket for 2, 4, 8 or 16 entrants. Input seed order and
// final reset policy are the declared rules; no claim to a specific official format.
function doubleElimination(s,reset){const p=context(s),sc=scope(s),ps=sc.participants,n=ps.length;if(![2,4,8,16].includes(n)||typeof reset!=='boolean')fail('invalid_double_elimination_policy');let seeds=[1,2],size=2;while(size<n){size*=2;seeds=seeds.flatMap(x=>[x,size+1-x])}let ready=[],blocked=[],nodes=[],used=new Set(),losses=Object.fromEntries(ps.map(x=>[x,0])),round=0;
 function fixture(id,a,b){if(round>sc.maxRound)fail('round_limit');let winner=null,loser=null;nodes.push({id,round,a,b});if(a!==null&&b!==null){if(a===b||losses[a]>=2||losses[b]>=2)fail('invalid_bracket_path');const f={id,round,a,b},m=checkFixture(p,f);used.add(id);if(!m)ready.push(f);else if(m.status==='confirmed'&&m.result.outcome==='winner'){winner=m.result.winner;loser=winner===a?b:a;losses[loser]++;}else if(m.status==='cancelled'||m.status==='confirmed')blocked.push(id);}return {winner,loser};}
 function paired(prefix,entrants){round++;let result=[];for(let i=0;i<entrants.length;i+=2)result.push(fixture(`${prefix}-${i/2+1}`,entrants[i],entrants[i+1]));return result}
 let upper=paired('de-u1',seeds.map(x=>ps[x-1])),lower=upper.map(x=>x.loser),upperW=upper.map(x=>x.winner),stage=1;
 // First consolidate the newly dropped upper-bracket losers; subsequent lower
 // stages alternate consolidation and a declared crossover against new losers.
 while(upperW.length>1){let l=paired(`de-l${stage}a`,lower);lower=l.map(x=>x.winner);stage++;upper=paired(`de-u${stage}`,upperW);upperW=upper.map(x=>x.winner);const drops=upper.map(x=>x.loser).reverse();round++;lower=lower.map((a,i)=>fixture(`de-l${stage}b-${i+1}`,a,drops[i]).winner);}
 round++;const finalist=upperW[0],challenger=lower[0],final=fixture('de-final',finalist,challenger);let champion=null;if(final.winner!==null){if(final.winner===finalist||!reset)champion=final.winner;else{round++;champion=fixture('de-reset',finalist,challenger).winner;}}
 if(Object.keys(p.matches).some(k=>!used.has(k)))fail('unexpected_or_unresolved_match');return {scope:sc,reset,ready,blocked,nodes,losses,champion,minimumEvents:2+3*(2*n-2),maximumMinimumEvents:2+3*(2*n-2+(reset?1:0))};}
exportsLocal.doubleElimination=doubleElimination;
function swissView(s,history,q,opt,targetRounds){const p=context(s);checkPolicy(q);if(!Array.isArray(history)||!int(targetRounds)||targetRounds<1||targetRounds>s.config.maxRound||history.length>targetRounds||!opt||typeof opt.noRepeat!=='boolean'||opt.bye!=='lowest-unused')fail('invalid_swiss_policy');let accepted=[],ids=new Set();for(const h of history){let expected=nextSwiss(s,p,accepted,q,opt);if(!expected||!eq(h,expected))fail('invalid_prior_pairing');accepted.push(h);for(const f of h.fixtures){checkFixture(p,f);ids.add(f.id)}}if(Object.keys(p.matches).some(k=>!ids.has(k)))fail('unexpected_match');let result=table(s,p,accepted.flatMap(h=>h.fixtures),accepted.flatMap(h=>h.byes),q);return {...result,complete:result.complete&&history.length===targetRounds,plannedRounds:history.length,targetRounds};}
function scheduledView(s,c){if(!c||typeof c.kind!=='string')fail('missing_schedule_policy');switch(c.kind){case 'roundRobin':return league(s,c.plan,c.points);case 'knockout':{const k=knockout(s);return {...k,complete:k.champion!==null}}case 'doubleElimination':{const k=doubleElimination(s,c.reset);return {...k,complete:k.champion!==null}}case 'swiss':return swissView(s,c.rounds,c.points,c.options,c.targetRounds);default:fail('unsupported_schedule')}}
// Optional wrapper for the same local ledger. Caller pins the schedule policy and
// authoritative snapshot. It does not own another result, storage or journal.
function applyScheduled(s,e,c){const bad=reason=>({ok:false,reason,state:s});try{const before=scheduledView(s,c);const r=G.apply(s,e);if(!r.ok||r.reason==='replayed')return r;if(e.type==='close'&&!before.complete)return bad('incomplete_schedule');const after=scheduledView(r.state,c);if(G.view(r.state).status==='closed'&&!after.complete)return bad('incomplete_schedule');return r}catch(err){if(!(err instanceof RangeError))throw err;return bad('schedule:'+err.message)}}
exportsLocal.swissView=swissView;exportsLocal.applyScheduled=applyScheduled;

return exportsLocal;})();
const final_competition=(()=>{let exportsLocal={};
/* Pure optional calculators and read-only audit; no second score owner. */
'use strict';
const G=game_ledger, C=competition;
const fail=m=>{throw new RangeError(m)};
const int=Number.isSafeInteger;
const safe=x=>int(x)?x:fail('integer_overflow');
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const obj=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k));
const ids=(x,max)=>Array.isArray(x)&&x.length>0&&x.length<=max&&Array.from(x).every(id)&&new Set(x).size===x.length;
function qualify(entrants,marks,slots,direction){
 if(!ids(entrants,64)||!int(slots)||slots<1||slots>entrants.length||!['lower','higher'].includes(direction)||!Array.isArray(marks)||marks.length!==entrants.length)fail('invalid_qualification');
 if(!Array.from(marks).every(m=>exact(m,['participant','value','status'])&&entrants.includes(m.participant)&&(['confirmed'].includes(m.status)?int(m.value):['pending','withdrawn','disqualified','no-contest'].includes(m.status)&&m.value===null))||new Set(marks.map(m=>m.participant)).size!==entrants.length)fail('invalid_marks');
 const pending=marks.filter(m=>m.status==='pending').map(m=>m.participant);
 const excluded=marks.filter(m=>!['confirmed','pending'].includes(m.status)).map(m=>({participant:m.participant,status:m.status}));
 if(pending.length)return {qualified:[],boundaryTie:[],pending,excluded,unfilled:null,complete:false};
 const ordered=marks.filter(m=>m.status==='confirmed').sort((a,b)=>a.value===b.value?0:(a.value<b.value?1:-1)*(direction==='lower'?-1:1));
 let qualified=[],boundaryTie=[];
 for(let i=0;i<ordered.length;){let j=i+1;while(j<ordered.length&&ordered[j].value===ordered[i].value)j++;
 if(qualified.length===slots)break;
 const group=ordered.slice(i,j).map(m=>m.participant);
 if(group.length>slots-qualified.length){boundaryTie=group;break}qualified.push(...group);i=j;}
 return {qualified,boundaryTie,pending,excluded,unfilled:slots-qualified.length,complete:boundaryTie.length===0};
}
function judgeTotal(rubric,judges,ballots,deduction){
 if(!Array.isArray(rubric)||!rubric.length||rubric.length>32||!Array.from(rubric).every(r=>exact(r,['id','min','max','weight'])&&id(r.id)&&int(r.min)&&int(r.max)&&r.min<=r.max&&int(r.weight)&&r.weight>0)||new Set(rubric.map(r=>r.id)).size!==rubric.length||!ids(judges,32)||!Array.isArray(ballots)||ballots.length>judges.length||!int(deduction)||deduction<0)fail('invalid_judging_policy');
 if(!Array.from(ballots).every(b=>exact(b,['judge','status','scores'])&&judges.includes(b.judge)&&['confirmed','provisional'].includes(b.status)&&exact(b.scores,rubric.map(r=>r.id))&&rubric.every(r=>int(b.scores[r.id])&&b.scores[r.id]>=r.min&&b.scores[r.id]<=r.max))||new Set(ballots.map(b=>b.judge)).size!==ballots.length)fail('invalid_ballots');
 if(ballots.length!==judges.length||ballots.some(b=>b.status!=='confirmed'))return null;
 let sum=0;for(const b of ballots)for(const r of rubric)sum=safe(sum+safe(b.scores[r.id]*r.weight));
 return {numerator:safe(sum-safe(deduction*judges.length)),denominator:judges.length};
}
function auditFixedSchedule(s,policy){
 if(!G.validateSnapshot(s))return {ok:false,reason:'invalid_snapshot',revision:null};
 if(!policy||!['roundRobin','knockout','doubleElimination'].includes(policy.kind))return {ok:false,reason:'unsupported_fixed_schedule',revision:null};
 // This is a retrospective compatibility check against a supplied pinned policy,
 // not proof that the original caller used it or authenticated any event.
 if(s.events.length>1024)return {ok:false,reason:'audit_capacity',revision:null};
 let p={version:s.version,config:s.config,events:[]};
 try{if(policy.kind==='roundRobin')C.league(p,policy.plan,policy.points);else if(policy.kind==='knockout')C.knockout(p);else C.doubleElimination(p,policy.reset)}catch(e){if(!(e instanceof RangeError))throw e;return {ok:false,reason:e.message,revision:null}}
 for(const e of s.events){const r=C.applyScheduled(p,e,policy);if(!r.ok)return {ok:false,reason:r.reason,revision:p.events.length};p=r.state;}
 return {ok:true,checked:p.events.length};
}
exportsLocal={qualify,judgeTotal,auditFixedSchedule};

return exportsLocal;})();
// A proposal/inspection is not a state write. Existing owner must authenticate, retain and apply each event exactly once.
const owns=(o,k)=>o!==null&&typeof o==='object'&&Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
const exact=(x,required,optional=[])=>obj(x)&&required.every(k=>owns(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const bytes=s=>{let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}return n;};
const fail=status=>({status,result:null});
const safeString=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,80}$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
function safeOutput(x,d=0){if(d>12)return false;if(x===null||typeof x==='boolean')return true;if(typeof x==='string')return safeString(x);if(typeof x==='number')return Number.isSafeInteger(x);if(Array.isArray(x))return x.length<=128&&x.every(y=>safeOutput(y,d+1));return obj(x)&&Object.keys(x).length<=128&&Object.keys(x).every(k=>safeString(k)&&safeOutput(x[k],d+1));}
function finish(result){if(!safeOutput(result))return fail('response_budget');const r={status:'ok',result};return bytes(JSON.stringify(r))<=1100?r:fail('response_budget');}
function validateRaw(raw){const frames=[];const tokens=/"(?:\\.|[^"\\])*"|[{}\[\]]/gs;for(const hit of raw.matchAll(tokens)){const t=hit[0];if(t==='{')frames.push(new Set());else if(t==='[')frames.push(null);else if(t==='}'||t===']')frames.pop();else if(/^\s*:/.test(raw.slice(hit.index+t.length))){const f=frames[frames.length-1],k=JSON.parse(t);if(!f||f.has(k))return 'duplicate_request_key';if(['constructor','prototype','__proto__'].includes(k))return 'invalid_request_shape';f.add(k);}if(frames.length>24)return 'request_budget';}return '';}
const engines={ledger:game_ledger,exploration,progression,temporal,encounter};
const fieldLists={ledger:['status','matches','balances','awarded'],exploration:['run','status','position','rooms','edges','challenges'],progression:['xp','level','points','skills','quests','achievements'],temporal:['effects','modifiers','cooldowns','deadlines'],encounter:['status','round','roundOpen','order','cursor','current','participants','remaining','waves','bossPhases','pending','reaction','reacted','resolutions','outcome','next']};
const compArgs={roundRobin:2,league:3,knockout:1,doubleElimination:2,swissNext:4,swissView:5,elo:3};
const fields={roundRobin:['rounds','fixtures','byes','minimumEvents'],league:['rows','played','pending','cancelled','complete'],knockout:['ready','byes','blocked','nodes','champion','minimumEvents'],doubleElimination:['ready','blocked','nodes','losses','champion','minimumEvents','maximumMinimumEvents'],swissNext:['round','fixtures','byes'],swissView:['rows','played','pending','cancelled','complete','plannedRounds','targetRounds'],elo:['ratings','updates']};
const base=['confirmed','engine','op'];
const selection=['field','key'];
function select(result,p,allowed){if(result===null)return fail('unavailable');if(!allowed.includes(p.field))return fail('private_or_invalid_field');let r=result[p.field];if(owns(p,'key')){if(!id(p.key)||!owns(r,p.key))return fail('unavailable');r=r[p.key];}return finish(r);}
// Limit the expensive snapshot/replay path independently of historical local journal limits.
function transportSnapshot(s){return obj(s)&&Array.isArray(s.events)&&s.events.length<=64;}
function check(r,s){const reason=r.reason||r.error||(r.ok?'confirmed':'calculation_unavailable');return finish({accepted:r.ok===true,replay:r.ok===true&&(r.replay===true||r.reason==='replayed'),revision:r.ok?r.state.events.length:s.events.length,reason:safeString(reason)?reason:'calculation_unavailable'});}
function request(raw){
 if(typeof raw!=='string'||raw.length>12000||bytes(raw)>12000)return fail('request_budget');let p;try{p=JSON.parse(raw);}catch(_){return fail('invalid_request_json');}
 const ambiguous=validateRaw(raw);if(ambiguous)return fail(ambiguous);
 if(!obj(p)||typeof p.engine!=='string'||typeof p.op!=='string')return fail('invalid_request_shape');if(p.confirmed!==true)return fail('unconfirmed');if(owns(p,'field')&&!id(p.field)&&!(typeof p.field==='string'&&/^[a-z][a-zA-Z0-9_]{0,63}$/.test(p.field)&&!['constructor','prototype','__proto__'].includes(p.field)))return fail('invalid_request_shape');if(owns(p,'key')&&!id(p.key))return fail('invalid_request_shape');
 try{
 if(owns(engines,p.engine)){
  const e=engines[p.engine];if(!transportSnapshot(p.snapshot))return fail('invalid_snapshot');
  if(p.op==='validate'&&exact(p,[...base,'snapshot']))return finish(e.validateSnapshot(p.snapshot));
  if(p.op==='check'&&exact(p,[...base,'snapshot','event'])){if(!e.validateSnapshot(p.snapshot))return fail('invalid_snapshot');return check(e.apply(p.snapshot,p.event),p.snapshot);}
  if(p.op==='view'&&exact(p,[...base,'snapshot','field',...(p.engine==='temporal'?['time']:[])],['key']))return select(e.view(p.snapshot,p.time),p,fieldLists[p.engine]);
  if(p.engine==='exploration'&&p.op==='route'&&exact(p,[...base,'snapshot','target','facts'])){if(!e.validateSnapshot(p.snapshot))return fail('invalid_snapshot');return finish(e.route(p.snapshot,p.target,p.facts));}
  if(p.engine==='temporal'&&p.op==='deadlineFact'&&exact(p,[...base,'snapshot','target','time'])){if(!e.validateSnapshot(p.snapshot))return fail('invalid_snapshot');return finish(e.deadlineFact(p.snapshot,p.target,p.time));}
  return fail('invalid_request_shape');
 }
 if(p.engine==='competition'){
  if(p.op==='check'&&exact(p,[...base,'snapshot','event','policy'])){if(!transportSnapshot(p.snapshot)||!game_ledger.validateSnapshot(p.snapshot))return fail('invalid_snapshot');return check(competition.applyScheduled(p.snapshot,p.event,p.policy),p.snapshot);}
  if(!owns(compArgs,p.op)||!exact(p,[...base,'args','field'],['key'])||!Array.isArray(p.args)||p.args.length!==compArgs[p.op]||!transportSnapshot(p.args[0]))return fail('invalid_request_shape');
  const r=competition[p.op](...p.args);if(r===null&&p.op==='swissNext')return finish(null);return select(r,p,fields[p.op]);
 }
 if(p.engine==='jury'&&exact(p,[...base,'args'])&&Array.isArray(p.args)){
  if(p.op==='judgeTotal'&&p.args.length===4)return finish(final_competition.judgeTotal(...p.args));
  if(p.op==='auditFixedSchedule'&&p.args.length===2&&transportSnapshot(p.args[0]))return finish(final_competition.auditFixedSchedule(...p.args));
 }
 return fail('invalid_request_shape');
 }catch(err){const m=err&&err.message;return fail(safeString(m)?m:'calculation_unavailable');}
}
const prefix='!gameplay replay ', header='[Gameplay Replay | proposal only; no state write]\n';
function report(message){return typeof message==='string'&&message.startsWith(prefix)?header+JSON.stringify(request(message.slice(prefix.length))):'';}
function owned(text){if(typeof text!=='string'||bytes(text)>1200||!text.startsWith(header))return false;let r;try{r=JSON.parse(text.slice(header.length));}catch(_){return false;}return exact(r,['status','result'])&&safeString(r.status)&&header+JSON.stringify(r)===text&&(r.status==='ok'?safeOutput(r.result):r.result===null);}
return {report,owned};

})();
(function(){
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=GMReplay.report;

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{},m=c.last_message,msg=agreed(m),ia=actor(m);
if(msg===null||actor(c)<0||actor(context)<0||ia<0)return;
let witnessed=ia===1;
for(const h of [c.last_messages,c.messages]){
 if(!Array.isArray(h)||!h.length)continue;
 const tail=h[h.length-1],s=fields(tail);
 if(s.includes(msg)){
  if(s.some(v=>v!==msg)||actor(tail)<0)return;
  if(actor(tail)===1)witnessed=true;
 }else return;
}
if(!witnessed)return;
const B='[[RP-AICE::GM_REPLAY::REPORT_BEGIN]]', E='[[RP-AICE::GM_REPLAY::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const owned=GMReplay.owned;
const orig=context.character.scenario,i=orig.indexOf(B),j=orig.indexOf(E);
let clean=orig;
if(i>=0||j>=0){
 if(i<2||j<=i+B.length||orig.lastIndexOf(B)!==i||orig.lastIndexOf(E)!==j||
    orig.slice(i-2,i+B.length+1)!==b||orig[j-1]!=='\n'||!owned(orig.slice(i+B.length+1,j-1)))return;
 clean=orig.slice(0,i-2)+orig.slice(j+E.length);
}
const proposed=report(msg);
const next=proposed&&owned(proposed)&&clean.length+b.length+proposed.length+e.length<=160000?clean+b+proposed+e:clean;
if(next!==orig)context.character.scenario=next;
})();

})();
