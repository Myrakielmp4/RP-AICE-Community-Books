"use worker";
(function(){
const PowerAtlas=(()=>{
 const ok=result=>({status:'ok',result}),bad=status=>({status,result:null});
 const id=s=>typeof s==='string'&&(s==='~'||/^[a-z][a-z0-9_-]{0,11}$/.test(s));
 const scope=s=>{const a=s.split(':');return a.length===4&&a.every(id)?a:null};
 const tri=s=>['y','n','u'].includes(s);
 const time=s=>s==='~'?null:/^(0|[1-9][0-9]{0,8})$/.test(s)?Number(s):NaN;
 const compare=(a,b,indices)=>indices.some(i=>a[i]!=='~'&&b[i]!=='~'&&a[i]!==b[i])?'different':indices.some(i=>a[i]==='~'||b[i]==='~')?'unknown':'equal';
 const labels=['existence','permission','target','range','form','access','cost','counterplay'];
 function request(raw){
  if(typeof raw!=='string'||!raw||/[^a-z0-9|:_~-]/.test(raw))return bad('wrong_shape');
  if(raw.length>200)return bad('request_budget');
  const p=raw.split('|'),op=p[0];
  const arity={attempt:5,access:11,overlap:10};
  if(!Object.prototype.hasOwnProperty.call(arity,op)||p.length!==arity[op])return bad('wrong_shape');
  if(p[p.length-1]!=='confirmed')return bad('unconfirmed');
  const a=scope(p[1]),b=scope(p[op==='overlap'?3:2]);
  if(!a||!b)return bad('invalid_scope');
  if(op==='attempt'){
   const f=p[3];if(!/^[ynu]{2}[ynux]{6}$/.test(f))return bad('invalid_gate');
   const eq=compare(a,b,[0,1,2,3]);if(eq==='different')return bad('scope_mismatch');
   if(eq==='unknown')return ok('unresolved:scope');
   const no=labels.filter((_,i)=>f[i]==='n'),unknown=labels.filter((_,i)=>f[i]==='u');
   return ok(no.length?'blocked:'+no.join(','):unknown.length?'unresolved:'+unknown.join(','):'eligible:declared_requirements');
  }
  if(op==='access'){
   const src=scope(p[3]),kind=p[4],rule=p[5],base=p[6],start=time(p[7]),end=time(p[8]),now=time(p[9]);
   if(!src)return bad('invalid_scope');
   if(!['grant','suppress'].includes(kind)||!tri(rule)||!tri(base))return bad('invalid_gate');
   if([start,end,now].some(Number.isNaN))return bad('invalid_time');
   if(start!==null&&end!==null&&start>=end)return bad('invalid_interval');
   const eq=compare(a,b,[0,1,2,3]),from=compare(src,b,[0,2,3]);
   if(eq==='different')return bad('scope_mismatch');if(from==='different')return bad('incompatible_source');
   if(eq==='unknown'||from==='unknown'||src[1]==='~')return ok('unresolved:scope');
   if(rule==='n'||now!==null&&((start!==null&&now<start)||(end!==null&&now>=end)))return ok('permission:'+base);
   if([start,end,now].some(v=>v===null))return ok('unresolved:time');
   if(rule==='u')return ok('unresolved:transfer_rule');
   return ok('permission:'+(kind==='grant'?'y':'n'));
  }
  const ia=p[2],ib=p[4],facts=p.slice(5,8),rel=p[8];
  if(!id(ia)||!id(ib))return bad('invalid_scope');if(!facts.every(tri))return bad('invalid_gate');
  if(!['coexist','combine','a-priority','b-priority','cancel','u'].includes(rel))return bad('invalid_relation');
  const worlds=compare(a,b,[0]);if(worlds==='different')return bad('scope_mismatch');
  if(a.includes('~')||b.includes('~')||ia==='~'||ib==='~')return ok('unresolved:scope');
  if(compare(a,b,[0,1,2,3])==='equal'&&ia===ib)return bad('duplicate_effect');
  if(facts.includes('n'))return ok('no_interaction:declared_disjoint_or_inactive');
  if(facts.includes('u'))return ok('unresolved:activity_or_intersection');
  return ok(rel==='u'?'unresolved:interaction_rule':'rule:'+rel);
 }
 return {request};
})();
const trigger='!power-check ';
const header='[Power Atlas · declared facts only]\n';
const report=m=>typeof m==='string'&&(m===trigger.trim()||m.startsWith(trigger))?header+JSON.stringify(PowerAtlas.request(m===trigger.trim()?'':m.slice(trigger.length))):'';
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const roles=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>v!==undefined&&v!==null&&v!=='');
 const user=['user','human','player'];
 if(roles.some(v=>typeof v!=='string'||!user.includes(v.trim().toLowerCase())))return -1;
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true)return -1;
 return roles.length||x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.mes,x.body].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
function current(host, candidates){
 if(actor(host)<0)return null;
 const actual=candidates.filter(x=>x!==undefined&&x!==null);if(!actual.length)return null;
 const t=agreed(actual[0]);if(t===null||actual.some(x=>actor(x)<0||agreed(x)!==t)||!actual.some(x=>actor(x)===1))return null;
 return t;
}
const tail=a=>Array.isArray(a)&&a.length?a[a.length-1]:undefined;
if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{};
if(actor(context)<0)return;
const msg=current(c,[c.last_message,tail(c.last_messages),tail(c.messages)]);
if(msg===null)return;
const B='[[RP-AICE::PA_CHECK::REPORT_BEGIN]]', E='[[RP-AICE::PA_CHECK::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','invalid_scope','invalid_gate','scope_mismatch','invalid_time','invalid_interval','incompatible_source','duplicate_effect','invalid_relation']);
function owned(s){
 if(s.length>500||!s.startsWith(header))return false;
 let o;try{o=JSON.parse(s.slice(header.length));}catch(_){return false;}
 if(!o||typeof o!=='object'||Object.keys(o).length!==2||!Object.prototype.hasOwnProperty.call(o,'status')||!Object.prototype.hasOwnProperty.call(o,'result')||header+JSON.stringify(o)!==s)return false;
 if(codes.has(o.status))return o.result===null;
 if(o.status!=='ok'||typeof o.result!=='string')return false;
 if(/^(?:eligible:declared_requirements|unresolved:(?:scope|time|transfer_rule|activity_or_intersection|interaction_rule)|permission:[ynu]|rule:(?:coexist|combine|a-priority|b-priority|cancel)|no_interaction:declared_disjoint_or_inactive)$/.test(o.result))return true;
 const m=/^(blocked|unresolved):([a-z,]+)$/.exec(o.result);if(!m)return false;
 const labs=['existence','permission','target','range','form','access','cost','counterplay'];const fields=m[2].split(',');return fields.every((x,i)=>labs.includes(x)&&(!i||labs.indexOf(fields[i-1])<labs.indexOf(x)));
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
