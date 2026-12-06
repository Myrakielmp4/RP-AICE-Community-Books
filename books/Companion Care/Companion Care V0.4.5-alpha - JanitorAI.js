"use worker";
const CC = (() => {
  const unknown=()=>({supply_plan:'',training_plan:''});
  const byteLen=s=>{
    let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}
    return n;
  };
  // Lua %S in C locale checks byte whitespace, not JS Unicode trim().
  const validText=(s,max)=>typeof s==='string'&&byteLen(s)<=max&&/[^ \f\n\r\t\v]/.test(s);
  const count=(n,min)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=1000000;
  function derive(input){
    const out=unknown();
    if(!input||typeof input!=='object'||Array.isArray(input))return out;
    const get=k=>Object.prototype.hasOwnProperty.call(input,k)?input[k]:undefined;
    if(!validText(get('companion'),100))return out;
    const stock=get('stock'),per=get('per_period'),periods=get('periods');
    if(validText(get('resource'),80)&&count(stock,0)&&count(per,1)&&count(periods,1)){
      const required=per*periods,remaining=stock-required;
      const balance=remaining<0?'shortage '+(-remaining):remaining>0?'surplus '+remaining:'exact coverage';
      out.supply_plan='Required '+required+'; '+balance+'; full periods '+Math.floor(stock/per)+'.';
    }
    const successes=get('successes'),reliable=get('reliable_at'),mastered=get('mastered_at'),prior=get('established');
    if(validText(get('skill'),80)&&count(successes,0)&&count(reliable,1)&&count(mastered,1)&&reliable<mastered&&['','practicing','reliable','mastered'].includes(prior)){
      const eligible=successes>=mastered?'mastered':successes>=reliable?'reliable':'neither threshold';
      out.training_plan='Eligible: '+eligible+'; established: '+(prior===''?'unknown':prior)+'. No automatic stage change.';
    }
    return out;
  }
  const msgText=x=>{if(typeof x==='string')return x;if(!x||typeof x!=='object'||Array.isArray(x))return null;const t=[x.content,x.message,x.text,x.body].filter(y=>y!==undefined&&y!==null);return t.length&&t.every(y=>typeof y==='string'&&y===t[0])?t[0]:null;};
  function identity(x){
    if(!x||typeof x!=='object'||Array.isArray(x))return 0;
    const roles=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
    if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
      x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
      roles.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
    return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||roles.some(v=>['user','human','player'].includes(v))?1:0;
  }
  const none='[Companion Care: no supported plan from the supplied data; nothing changed.]';
  const bad='[Companion Care: invalid or oversized request; nothing changed.]';
  const integer=(s,min=0)=>typeof s==='string'&&/^(?:0|[1-9][0-9]{0,6})$/.test(s)&&Number(s)>=min&&Number(s)<=1000000?Number(s):null;
  const key=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,11}$/.test(s)&&!['constructor','prototype'].includes(s);
  function compact(raw){
    if(typeof raw!=='string'||byteLen(raw)>200||/[\x00-\x1f\x7f]/.test(raw))return null;
    const [op,...t]=raw.split('|');
    if(op==='group'){
      if(t.length<5||t.length>9||!/^[A-Za-z0-9][A-Za-z0-9_. /-]{0,31}$/.test(t[3]))return null;
      const stock=integer(t[0]),periods=integer(t[1],1),reserve=integer(t[2]);if([stock,periods,reserve].includes(null))return null;
      const seen=new Set();let rate=0;
      for(const row of t.slice(4)){const [id,v,...more]=row.split(':'),q=integer(v,1);if(more.length||!key(id)||q===null||seen.has(id))return null;seen.add(id);rate+=q;}
      const available=Math.max(0,stock-reserve),required=rate*periods;
      return `required=${required}; shortage=${Math.max(0,required-available)}; surplus=${Math.max(0,available-required)}; full_periods=${Math.floor(available/rate)}; reserve_shortfall=${Math.max(0,reserve-stock)}`;
    }
    if(op==='practice'&&t.length===8){
      const amount=(v,min=0)=>v==='unknown'?'unknown':integer(v,min);
      const successes=amount(t[0]),r=amount(t[1],1),m=amount(t[2],1),energy=amount(t[6]),cost=amount(t[7]);
      const [stage,condition,willing]=t.slice(3,6);
      if([successes,r,m,energy,cost].includes(null)||(r!=='unknown'&&m!=='unknown'&&r>=m)||!['unknown','practicing','reliable','mastered'].includes(stage)||!['ready','injured','blocked','unknown'].includes(condition)||!['yes','no','unknown'].includes(willing))return null;
      const eligible=[successes,r,m].includes('unknown')?'unknown':successes>=m?'mastered':successes>=r?'reliable':'neither';
      const readiness=willing==='no'||condition==='injured'||condition==='blocked'||(energy!=='unknown'&&cost!=='unknown'&&energy<cost)?'blocked':[willing,condition,energy,cost].includes('unknown')?'unknown':'ready';
      return `eligible=${eligible}; established=${stage}; readiness=${readiness}; no_state_change`;
    }
    return null;
  }
  function natural(msg){
    if(typeof msg!=='string'||msg.length>200||/[\r\n]/.test(msg))return null;
    const a=/^ *[Pp]lan supplies: *([0-9]{1,7}) ([A-Za-z]{1,20}) in stock, *([0-9]{1,7}) ([A-Za-z]{1,20}) per day for ([0-9]{1,7}) days[.!]? *$/.exec(msg);
    if(!a||a[2]!==a[4])return null;return `group|${a[1]}|${a[5]}|0|${a[2]}/day|a:${a[3]}`;
  }
  // Validate all JSON strings and object keys, including escaped duplicate keys.
  // JSON.parse first establishes syntax; the bounded scanner checks object scopes.
  function validUnicode(s){for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const n=s.charCodeAt(++i);if(!(n>=0xdc00&&n<=0xdfff))return false;}else if(c>=0xdc00&&c<=0xdfff)return false;}return true;}
  function uniqueJSON(raw){const stack=[],tokens=/"(?:\\[\s\S]|[^"\\])*"|[{}\[\]]/g;let m;
    while((m=tokens.exec(raw))!==null){const t=m[0];
      if(t==='{'){stack.push(new Set());if(stack.length>32)return false;}
      else if(t==='['){stack.push(null);if(stack.length>32)return false;}
      else if(t==='}'||t===']'){stack.pop();}
      else {const k=JSON.parse(t);if(!validUnicode(k))return false;if(/^\s*:/.test(raw.slice(tokens.lastIndex))){const f=stack[stack.length-1];if(!f||f.has(k))return false;f.add(k);}}
    }return stack.length===0;
  }
  function report(msg){
    const prefix='!companion-plan ';
    if(typeof msg!=='string')return '';
    const direct=msg.startsWith(prefix),n=natural(msg);if(!direct&&n===null)return /^ *[Pp]lan supplies:/.test(msg)?bad:'';
    if(byteLen(msg)>2048)return bad;
    const raw=direct?msg.slice(prefix.length):n;if(raw.startsWith('group|')||raw.startsWith('practice|')){const r=compact(raw);return r?'[Companion Care]\n'+r:bad;}
    let input;try{input=JSON.parse(raw);if(!uniqueJSON(raw))return bad;}catch(_){return bad;}
    if(!input||typeof input!=='object'||Array.isArray(input))return bad;
    const d=derive(input),lines=[d.supply_plan,d.training_plan].filter(Boolean).join('\n');
    return lines?'[Companion Care]\n'+lines:none;
  }
  const supply=/^Required [0-9]{1,13}; (?:shortage [0-9]{1,13}|surplus [0-9]{1,13}|exact coverage); full periods [0-9]{1,7}\.$/;
  const training=/^Eligible: (?:mastered|reliable|neither threshold); established: (?:unknown|practicing|reliable|mastered)\. No automatic stage change\.$/;
  function ownReport(x){
    if(typeof x!=='string'||byteLen(x)>200)return false;
    if(x===bad||x===none)return true;
    const parts=x.split('\n');
    if(parts[0]!=='[Companion Care]')return false;
    if(parts.length===2)return supply.test(parts[1])||training.test(parts[1])||/^required=\d{1,13}; shortage=\d{1,13}; surplus=\d{1,13}; full_periods=\d{1,7}; reserve_shortfall=\d{1,7}$/.test(parts[1])||/^eligible=(?:mastered|reliable|neither|unknown); established=(?:unknown|practicing|reliable|mastered); readiness=(?:ready|unknown|blocked); no_state_change$/.test(parts[1]);
    return parts.length===3&&supply.test(parts[1])&&training.test(parts[2]);
  }
  return {derive,report,msgText,identity,ownReport,compact,natural};
})();
(function(){
if(typeof module==='object'&&module&&module.exports){module.exports=CC.derive;return;}
if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const chat=context.chat||{},m=chat.last_message,msg=CC.msgText(m);
let eligible=msg!==null&&CC.identity(chat)>=0&&CC.identity(context)>=0;
const evidence=[CC.identity(m)];
for(const h of [chat.last_messages,chat.messages]){
  if(Array.isArray(h)&&h.length){const tail=h[h.length-1];if(CC.msgText(tail)!==msg)eligible=false;evidence.push(CC.identity(tail));}
}
eligible=eligible&&!evidence.includes(-1)&&evidence.includes(1);
const B='[[RP-AICE::CC::REPORT_BEGIN]]',E='[[RP-AICE::CC::REPORT_END]]';
const begin='\n\n'+B+'\n',end='\n'+E;
const source=context.character.scenario;
let ownedStart=source.indexOf(B),ownedEnd=source.indexOf(E),clean=source;
if(ownedStart>=0||ownedEnd>=0){
  if(ownedStart<2||ownedEnd<=ownedStart+B.length||
     ownedStart!==source.lastIndexOf(B)||ownedEnd!==source.lastIndexOf(E)||
     source.slice(ownedStart-2,ownedStart+B.length+1)!==begin||source[ownedEnd-1]!=='\n'||
     !CC.ownReport(source.slice(ownedStart+B.length+1,ownedEnd-1)))return;
  clean=source.slice(0,ownedStart-2)+source.slice(ownedEnd+E.length);
}
const report=eligible?CC.report(msg):'';
if(!report){if(ownedStart>=0)context.character.scenario=clean;return;}
if(!CC.ownReport(report)||clean.length+begin.length+report.length+end.length>160000){if(clean!==source)context.character.scenario=clean;return;}
const next=clean+begin+report+end;
if(next!==source)context.character.scenario=next;
})();
