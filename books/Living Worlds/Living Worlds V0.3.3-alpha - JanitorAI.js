"use worker";
(function(){
const WorldDependencies=(()=>{
 const status=(status,result=null)=>({status,result});const id=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,9}$/.test(s)&&!['constructor','prototype'].includes(s);
 function request(raw){
  if(typeof raw!=='string'||/[^\x00-\x7f]/.test(raw))return status('wrong_shape');if(raw.length>200)return status('request_budget');if(!raw||/[^a-z0-9_:|+\-]/.test(raw))return status('wrong_shape');
  const rows=raw.split('|');if(rows.length>8)return status('wrong_shape');const nodes=new Map();
  for(const row of rows){const t=row.split(':');if(t.length!==3||!id(t[0])||!['up','down','unknown'].includes(t[1]))return status('invalid_node');if(nodes.has(t[0]))return status('duplicate_node');const deps=t[2]==='-'?[]:t[2].split('+');if(deps.length>8||!deps.every(id)||new Set(deps).size!==deps.length)return status('invalid_node');nodes.set(t[0],{local:t[1],deps,effective:'unknown'});}
  // Least fixed point: unknown nodes cannot establish their own availability through a cycle.
  for(let pass=0;pass<=nodes.size;pass++){let changed=false;for(const n of nodes.values()){const q=n.deps.map(d=>nodes.get(d)?.effective??'unknown');const v=n.local==='down'||q.includes('down')?'down':n.local==='up'&&q.every(d=>d==='up')?'up':'unknown';if(v!==n.effective){n.effective=v;changed=true;}}if(!changed)break;}
  return status('ok',Array.from(nodes,([k,v])=>k+'='+v.effective).join(';'));
 }
 function natural(m){if(typeof m!=='string'||m.length>400||/[^\x20-\x7e]/.test(m)||!/^Check fictional services: /i.test(m))return null;const rows=m.slice("Check fictional services: ".length).replace(/\.$/,'').split('; ');const out=[];for(const row of rows){const a=/^([a-z][a-z0-9_]{0,9}) is (up|down|unknown)(?: and depends on ([a-z][a-z0-9_]{0,9}(?:, [a-z][a-z0-9_]{0,9})*))?$/i.exec(row);if(!a)return null;out.push(a[1].toLowerCase()+':'+a[2].toLowerCase()+':'+(a[3]?a[3].toLowerCase().replace(/, /g,'+'):'-'));}return out.join('|');}
 return {request,natural};
})();
const trigger='!world-dependencies ';
const header='[Living Worlds · dependency report]\n';
const line=s=>header+JSON.stringify(WorldDependencies.request(s));
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const r=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
    x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
    r.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
 return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||r.some(v=>['user','human','player'].includes(v))?1:0;
}
const fields=x=>typeof x==='string'?[x]:x&&typeof x==='object'&&!Array.isArray(x)?[x.content,x.message,x.text,x.body,x.mes].filter(y=>y!==undefined&&y!==null):[];
const agreed=m=>{const a=fields(m);return a.length&&a.every(s=>typeof s==='string'&&s===a[0])?a[0]:null;};
const report=m=>{if(typeof m!=='string')return '';const raw=m.startsWith(trigger)?m.slice(trigger.length):WorldDependencies.natural(m);return raw===null?'':line(raw);};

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
 }else if(s.length)return;
}
if(!witnessed)return;
const B='[[RP-AICE::LW_DEPENDENCIES::REPORT_BEGIN]]', E='[[RP-AICE::LW_DEPENDENCIES::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','invalid_node','duplicate_node']);
function safe(v){return typeof v==='string'&&v.length<=200&&v.split(';').length<=8&&v.split(';').every(s=>/^[a-z][a-z0-9_]{0,9}=(up|down|unknown)$/.test(s));}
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
