"use worker";
(function(){
const PD=(()=>{
 const status=(status,result=null)=>({status,result});
 const num=/^-?[0-9]{1,12}(?:\.[0-9]{1,9})?$/;
 const count=/^(?:0|[1-9][0-9]{0,5}|1000000)$/;
 const key=/^[a-z][a-z0-9_-]{0,15}$/;
 const blocked=new Set(['constructor','prototype']);
 const goodKey=s=>key.test(s)&&!blocked.has(s);
 const clean=x=>x===0?0:x;
 function request(raw){
  if(typeof raw!=='string')return status('wrong_shape');
  if(!raw||/[^a-zA-Z0-9|.:_-]/.test(raw))return status('wrong_shape');
  if(raw.length>200)return status('request_budget');
  const [op,...t]=raw.split('|');
  if(op==='available'){
   if(t.length<3||t.length>19)return status('wrong_shape');
   if(t[2]!=='confirmed')return status('unconfirmed');
   if(!count.test(t[0])||!goodKey(t[1]))return status('invalid_domain');
   const capacity=Number(t[0]), seen=new Set();let reserved=0;
   for(const chunk of t.slice(3)){
    const p=chunk.split(':');
    if(p.length!==2||!goodKey(p[0])||!count.test(p[1])||p[1]==='0')return status('invalid_domain');
    if(seen.has(p[0]))return status('duplicate_reservation');
    seen.add(p[0]);reserved+=Number(p[1]);
   }
   if(reserved>capacity)return status('over_reserved');
   return status('ok',{capacity,reserved,free:capacity-reserved});
  }
  const physics={buoyancy:[3,'confirmed','newtons'],hydrostatic:[3,'confirmed','pascals'],heatCapacity:[2,'confirmed','joulesPerKelvin'],thermalEnergy:[3,'confirmed','joules'],laminarCapacityRatio:[2,'sameConditions','ratio']};
  if(Object.prototype.hasOwnProperty.call(physics,op)){
   const [n,confirm,k]=physics[op];if(t.length!==n+1)return status('wrong_shape');if(t[n]!==confirm)return status('unconfirmed');
   if(t.slice(0,n).some(x=>!num.test(x)))return status('invalid_domain');const [a,b,c]=t.slice(0,n).map(Number);
   if(a<=0||b<0||(op!=='thermalEnergy'&&c<0)||(['heatCapacity','thermalEnergy','laminarCapacityRatio'].includes(op)&&b===0))return status('invalid_domain');
   const q=op==='laminarCapacityRatio'?(b/a)**4:op==='heatCapacity'?a*b:a*b*c;
   return Number.isFinite(q)?status('ok',{[k]:clean(q)}):status('invalid_domain');
  }
  if(!['weight','momentum','distance','averageSpeed'].includes(op))return status('wrong_shape');
  const confirm={weight:'confirmed',momentum:'axis',distance:'constant',averageSpeed:'observed'}[op];
  if(t.length!==3)return status('wrong_shape');
  if(t[2]!==confirm)return status('unconfirmed');
  if(!num.test(t[0])||!num.test(t[1]))return status('invalid_domain');
  const a=Number(t[0]),b=Number(t[1]);
  if(a<0||(op!=='momentum'&&b<0)||(op==='averageSpeed'&&b===0))return status('invalid_domain');
  const k={weight:'newtons',momentum:'kgMps',distance:'metres',averageSpeed:'mps'}[op];
  return status('ok',{[k]:clean(op==='averageSpeed'?a/b:a*b)});
 }
 return {request};
})();
const PD2=(()=>{
const id=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,7}$/.test(s)&&!['prototype','constructor','__proto__'].includes(s);
const num=(s,min=0,max=1000000)=>typeof s==='string'&&/^(0|[1-9][0-9]{0,8})$/.test(s)&&+s>=min&&+s<=max?+s:null;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const dict=()=>Object.create(null),fresh=()=>({seq:0,pools:dict(),sites:dict(),items:dict(),assess:dict(),active:dict()});
const list=s=>s==='-'?[]:s.split(',');
const values=(o,fn)=>Object.keys(o).sort().map(k=>fn(k,o[k])).join(',')||'-';
const reserved=(s,p)=>Object.keys(s.active).reduce((n,k)=>n+(s.items[k][1]===p?s.items[k][2]:0),0);
const allowed=(k,c)=> (k==='x'?['u','i','g','c','t']:['u','r','d','m']).includes(c);
function write(s){return ['pd2',s.seq,values(s.pools,(k,v)=>[k,...v].join(':')),values(s.sites,k=>k),values(s.items,(k,v)=>[k,...v].join(':')),values(s.assess,(k,v)=>k+':'+v),values(s.active,(k,v)=>k+':'+v)].join('|')}
function read(cap){
 if(typeof cap!=='string'||cap.length>2000||!/^[a-z0-9_|:,-]+$/.test(cap))return null;
 const a=cap.split('|');if(a.length!==7||a[0]!=='pd2')return null;const s=fresh();s.seq=num(a[1],1,999999999);if(s.seq===null)return null;
 for(const row of list(a[2])){const p=row.split(':'),[k,u,n]=p,v=num(n);if(p.length!==3||!id(k)||!id(u)||v===null||own(s.pools,k))return null;s.pools[k]=[u,v]}
 for(const k of list(a[3])){if(!id(k)||own(s.sites,k))return null;s.sites[k]=true}
 for(const row of list(a[4])){const p=row.split(':'),[k,t,pool,n,c]=p,v=num(n);if(p.length!==5||!id(k)||own(s.items,k)||!['m','t','x'].includes(t)||!allowed(t,c)||v===null||(t==='x'?(pool!=='-'||v!==0):(!own(s.pools,pool)||v===0)))return null;s.items[k]=[t,pool,v,c]}
 for(const row of list(a[5])){const p=row.split(':'),[k,l,c]=p,key=k+':'+l;if(p.length!==3||!own(s.items,k)||!own(s.sites,l)||!['c','i','u'].includes(c)||own(s.assess,key))return null;s.assess[key]=c}
 for(const row of list(a[6])){const p=row.split(':'),[k,l]=p;if(p.length!==2||!own(s.items,k)||s.items[k][0]==='x'||!own(s.sites,l)||own(s.active,k))return null;s.active[k]=l}
 if(Object.keys(s.pools).some(k=>reserved(s,k)>s.pools[k][1])||write(s)!==cap)return null;return s;
}
const poolView=(s,k)=>`${k} ${s.pools[k][1]-reserved(s,k)}/${s.pools[k][1]} ${s.pools[k][0]}`;
function itemView(s,k){const v=s.items[k],condition=({u:'unknown',r:'ready',d:'disabled',m:'maintenance',i:'intact',g:'degraded',c:'contaminated',t:'treated'})[v[3]];return k+': '+({m:'magic',t:'technology',x:'material'})[v[0]]+', '+condition+(v[0]==='x'?'':', '+v[2]+' '+s.pools[v[1]][0]+' in '+v[1]+(own(s.active,k)?'; active at '+s.active[k]+'; local assessment '+({c:'compatible',i:'incompatible',u:'unknown'})[s.assess[k+':'+s.active[k]]||'unknown']:'; inactive'));}
function view(s){const full=Object.keys(s.pools).sort().map(k=>poolView(s,k)).join('; ')+'; active: '+(Object.keys(s.active).sort().map(k=>k+'@'+s.active[k]).join(',')||'none');return full.length<=200?full:'Pools '+Object.keys(s.pools).length+'; items '+Object.keys(s.items).length+'; active '+Object.keys(s.active).length+'. Query status pool ID or status item ID for detail.';}
function step(cap,req){
 const bad=(status)=>({status,capsule:cap,report:''});if(typeof cap!=='string'||typeof req!=='string'||req.length>(req.startsWith('restore ')?2008:200)||!/^[a-z0-9_|: ,\-]+$/.test(req))return bad('wrong_shape');const s=cap===''?fresh():read(cap);if(!s)return bad('invalid_capsule');
 const p=req.split(' ');if(p.some(x=>!x))return bad('wrong_shape');
 if(p[0]==='status'&&p.length===1)return {status:'ok',capsule:cap,report:view(s)};
 if(p[0]==='status'&&p.length===3&&p[1]==='pool')return own(s.pools,p[2])?{status:'ok',capsule:cap,report:poolView(s,p[2])}:bad('unknown_pool');
 if(p[0]==='status'&&p.length===3&&p[1]==='item')return own(s.items,p[2])?{status:'ok',capsule:cap,report:itemView(s,p[2])}:bad('unknown_item');
 if(p[0]==='check'&&p.length===3){if(!own(s.items,p[1]))return bad('unknown_item');if(!own(s.sites,p[2]))return bad('unknown_site');const c=s.assess[p[1]+':'+p[2]]||'u';return {status:'ok',capsule:cap,report:p[1]+'@'+p[2]+': '+({c:'compatible',i:'incompatible',u:'unknown'})[c]};}
 if(p[0]==='restore'&&p.length===2)return cap!==''?bad('owner_exists'):read(p[1])?{status:'ok',capsule:p[1],report:view(read(p[1]))}:bad('invalid_capsule');
 if(p.at(-1)!=='confirmed')return bad('unconfirmed');const q=num(p[0],1,999999999);if(q===null)return bad('wrong_shape');if(q<=s.seq)return bad('stale_sequence');if(q!==s.seq+1)return bad('sequence_gap');
 const op=p[1],a=p.slice(2,-1),[k,l,t,v]=a,arity={pool:3,site:1,revise:1,ability:4,material:1,condition:2,compat:3,start:2,stop:1,reset:0};if(!own(arity,op)||a.length!==arity[op]||(a.length&&!id(k)))return bad('wrong_shape');
 if(op==='reset')return {status:'ok',capsule:'',report:'reset confirmed'};
 if(op==='pool'){const n=num(t);if(!id(l)||n===null)return bad('invalid_domain');if(own(s.pools,k)&&s.pools[k][0]!==l)return bad('unit_mismatch');if(n<reserved(s,k))return bad('over_reserved');s.pools[k]=[l,n];}
 else if(op==='site'){if(own(s.sites,k))return bad('duplicate_site');s.sites[k]=true;}
 else if(op==='revise'){if(!own(s.sites,k))return bad('unknown_site');for(const key of Object.keys(s.assess))if(key.endsWith(':'+k))delete s.assess[key];}
 else if(op==='ability'||op==='material'){if(own(s.items,k))return bad('duplicate_item');if(op==='material')s.items[k]=['x','-',0,'u'];else{const n=num(v,1);if(!['m','t'].includes(l)||!own(s.pools,t)||n===null)return bad('invalid_domain');s.items[k]=[l,t,n,'u'];}}
 else {if(!own(s.items,k))return bad('unknown_item');const it=s.items[k];if(op==='condition'){if(!allowed(it[0],l))return bad('invalid_domain');it[3]=l;}
 else if(op==='compat'){if(!own(s.sites,l))return bad('unknown_site');if(!['c','i','u'].includes(t))return bad('invalid_domain');s.assess[k+':'+l]=t;}
 else if(op==='start'){if(it[0]==='x')return bad('not_ability');if(!own(s.sites,l))return bad('unknown_site');if(own(s.active,k))return bad('already_active');if(it[3]!=='r')return bad('not_ready');if(s.assess[k+':'+l]!=='c')return bad('not_compatible');if(it[2]>s.pools[it[1]][1]-reserved(s,it[1]))return bad('insufficient_capacity');s.active[k]=l;}
 else if(op==='stop'){if(!own(s.active,k))return bad('not_active');delete s.active[k];}}
 s.seq=q;const next=write(s);if(next.length>2000)return bad('capsule_full');if(!read(next))return bad('invalid_result');return {status:'ok',capsule:next,report:view(s)};
}
return {step,read,view};})();

const PDHost=(()=>{
const role=x=>{if(!x||typeof x!=='object'||Array.isArray(x))return 0;const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;};
const text=x=>{if(typeof x==='string')return x;if(!x||typeof x!=='object')return null;const f=[x.content,x.message,x.text,x.body,x.mes].filter(v=>v!==undefined&&v!==null);return f.length&&f.every(v=>typeof v==='string'&&v===f[0])?f[0]:null;};
const goodCount=n=>Number.isSafeInteger(n)&&n>=1;
const owner='rp-aice-physical-2';
const valid=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===5&&['owner','capsule','count','command','report'].every(k=>Object.prototype.hasOwnProperty.call(p,k))&&p.owner===owner&&typeof p.capsule==='string'&&(p.capsule===''||PD2.read(p.capsule))&&goodCount(p.count)&&typeof p.command==='string'&&p.command.length<=2020&&typeof p.report==='string'&&p.report.length<=350;
const natural=t=>{if(typeof t!=='string'||t.length>200||/[\r\n]/.test(t))return null;const m=/^Calculate weight: ([0-9]{1,12}(?:\.[0-9]{1,9})?) kg at ([0-9]{1,12}(?:\.[0-9]{1,9})?) m\/s\^2[.!]?$/.exec(t);if(m)return ['plan','weight|'+m[1]+'|'+m[2]+'|confirmed'];const p=/^How much capacity is free in ([a-z][a-z0-9_-]{0,7})\?$/.exec(t);if(p)return ['query','status pool '+p[1]];const q=/^What is the condition of ([a-z][a-z0-9_-]{0,7})\?$/.exec(t);return q?['query','status item '+q[1]]:null;};
const fmt=q=>'Physical registry: '+q.status+(q.report?'; '+q.report:'')+(q.capsule?'; sequence '+PD2.read(q.capsule).seq:'');
function transact(prior,t,count){
 if(!goodCount(count))return {report:'Verified message counter required for a state change.',prior};
 if(prior&&count<=prior.count)return {report:count===prior.count&&t===prior.command?prior.report:'Repeated, edited or retrograde event; state unchanged.',prior};
 const q=PD2.step(prior?.capsule||'',t.slice(5)),report=fmt(q);if(q.status!=='ok')return {report,prior};
 return {report,prior:{owner,capsule:q.capsule,count,command:t,report}};
}
const plan=t=>'[Physical Dynamics · read-only]\n'+JSON.stringify(PD.request(t));
const query=(p,t)=>'Physical registry: '+fmt(PD2.step(p?.capsule||'',t)).slice('Physical registry: '.length);
function projection(p,t){const n=natural(t);return n?(n[0]==='plan'?plan(n[1]):p===null||valid(p)?query(p,n[1]):''):'';}
function runVF(x){
 const p=x?.state??null,h=Array.isArray(x?.recentMessages)?x.recentMessages:[],tail=h[h.length-1],t=text(tail),none=(text='')=>({text,state:p});
 if(role(x)<0||role(tail)!==1||t===null)return none();
 if(t.startsWith('!physical-plan '))return none('[Physical Dynamics · read-only]\n'+JSON.stringify(PD.request(t.slice(15))));
 if(!t.startsWith('!pd2 '))return none(projection(p,t));if(p!==null&&!valid(p))return none('Foreign or invalid checkpoint retained.');
 const q=transact(p,t,x.messageCount);return {text:q.report,state:q.prior};
}
function jai(x){
 if(!x||!x.character||typeof x.character.scenario!=='string')return;
 const c=x.character,h=x.chat||{},m=h.last_message,t=text(m);if(t===null||role(x)<0||role(h)<0||role(m)<0)return;
 let user=role(m)===1;for(const a of [h.messages,h.last_messages])if(Array.isArray(a)&&a.length){const tail=a[a.length-1];if(text(tail)!==t||role(tail)<0)return;user=user||role(tail)===1;}if(!user)return;
 const B='\n\n[[RP-AICE:PD2:BEGIN]]\n',E='\n[[RP-AICE:PD2:END]]',R='\n\n[[RP-AICE:PD2:RESULT]]\n',Z='\n[[RP-AICE:PD2:ENDRESULT]]';
 function strip(s,b,e){let i=s.indexOf(b),j=s.indexOf(e);const rb=b.trim(),re=e.trim();if(s.indexOf(rb)!==(i<0?-1:i+b.indexOf(rb))||s.lastIndexOf(rb)!==(i<0?-1:i+b.indexOf(rb))||s.indexOf(re)!==(j<0?-1:j+e.indexOf(re))||s.lastIndexOf(re)!==(j<0?-1:j+e.indexOf(re)))return null;if((i<0)!==(j<0)||i!==s.lastIndexOf(b)||j!==s.lastIndexOf(e)||(i>=0&&j<i+b.length))return null;return i<0?{text:s,value:null}:{text:s.slice(0,i)+s.slice(j+e.length),value:s.slice(i+b.length,j)};}
 function ownedReport(v){if(v===null)return true;if(v.length>500)return false;if(v.startsWith('[Physical Dynamics · read-only]\n')){try{const q=JSON.parse(v.slice('[Physical Dynamics · read-only]\n'.length));return q&&Object.keys(q).length===2&&typeof q.status==='string'&&['ok','wrong_shape','request_budget','unconfirmed','invalid_domain','duplicate_reservation','over_reserved'].includes(q.status)&&((q.status!=='ok'&&q.result===null)||(q.status==='ok'&&q.result&&Object.keys(q.result).every(k=>['capacity','reserved','free','newtons','kgMps','metres','mps','pascals','joulesPerKelvin','joules','ratio'].includes(k)&&typeof q.result[k]==='number'&&Number.isFinite(q.result[k]))))&&planJSON(q)===v;}catch(_){return false;}}return /^Physical registry: [a-z_]+(?:; [a-zA-Z0-9_ .,;:@/+-]+)?$/.test(v)&&!/[\r\n]/.test(v)||['Verified message counter required for a state change.','Repeated, edited or retrograde event; state unchanged.','Historical capacity owner detected; do not combine ledgers.'].includes(v);}
 const planJSON=q=>'[Physical Dynamics · read-only]\n'+JSON.stringify(q);
 const r=strip(c.scenario,R,Z);if(!r||!ownedReport(r.value))return;const s=strip(r.text,B,E);if(!s)return;let p=null;try{if(s.value!==null){p=JSON.parse(s.value);if(!valid(p))return;}}catch(_){return;}
 let report='',next=p;
 if(t.startsWith('!physical-plan '))report='[Physical Dynamics · read-only]\n'+JSON.stringify(PD.request(t.slice(15)));
 else if(t.startsWith('!pd2 ')){
  if(s.text.includes('[[JAICE::systems::BEGIN]]'))report='Historical capacity owner detected; do not combine ledgers.';
  else {const q=transact(p,t,h.message_count);report=q.report;next=q.prior;}
 }
 else report=projection(p,t);
 // Ordinary narration uses lore; do not repeat reports or serialize the whole registry into response text.
 // Reject edited/retrograde branch updates; state lives only on the owned host surface.
 const out=s.text+(next?B+JSON.stringify(next)+E:'')+(report?R+report+Z:'');if(out.length<=180000&&out!==c.scenario)c.scenario=out;
}
return {runVF,jai};})();

PDHost.jai(typeof context==='undefined'?null:context);
})();
