"use worker";
(function(){
// Context-only routing. No keyword can commit a creature event.
const DatingCue=(()=>{
 const strong=/\b(?:dating[ -]sim|romance route|romantic relationship|romantic date|first date|romantic invitation|dating calendar|romanceable|romantic commitment|confession of love|dating route|romantic tension)\b/i;
 const action=/\b(?:date|flirt|invite|invitation|refusal|boundary|commit|confess|affection|trust|jealousy|rival|romance|schedule|appointment|talk|ask|accept|decline|promise|relationship)\b/i;
 const abstract=/\b(?:what is|how do(?:es)?|how would|explain|design a|review the|write a|discuss|in a videogame|in a video game|as a metaphor)\b/i;
 const core='Romance framework applies only to actual relationship play. Preserve individual motives, established boundaries, commitments, current time, availability, private knowledge and unresolved consequences. NPCs have independent lives; no score or route implies attraction or consent. Never choose the player’s words, thoughts, feelings or actions. Stop at a meaningful decision; show only relevant changes.';
 const topics=[
 [/\b(?:date|schedule|appointment|time|day|invite|invitation|missed|calendar)\b/i,'Keep invitation, acceptance, presence and completion separate. Advance time only when established; schedules and conflicts constrain opportunity, not desire.'],
 [/\b(?:trust|affection|respect|jealousy|rival|betray|conflict|apology)\b/i,'Track directional emotional changes independently, with evidence from scenes. Refusal or misunderstanding need not change every axis. Preserve consequences and repair opportunities.'],
 [/\b(?:route|confess|commit|exclusive|poly|ending|lock|friendship|separation)\b/i,'A route is a possibility, not a reward or compulsory ending. Check authored gates, commitments and independently established agreement; preserve friendship and withdrawal.'],
 [/\b(?:boundary|refus|decline|hesitat|intimacy|consent|withdraw)\b/i,'Respect specific revocable boundaries. Neither a score, prior scene, role nor silence is agreement. Keep all romance and intimacy contexts age-appropriate and never infer the player’s consent.']
 ];
 function text(x){if(typeof x==='string')return x;if(!x||typeof x!=='object'||Array.isArray(x))return '';const f=[x.content,x.message,x.text,x.mes,x.body].filter(v=>v!==undefined&&v!==null);return f.length&&f.every(v=>typeof v==='string'&&v===f[0])?f[0]:'';}
 function role(x){if(!x||typeof x!=='object'||Array.isArray(x))return 0;const rs=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_system===true||x.isSystem===true||x.is_assistant===true||x.isAssistant===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||rs.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||rs.some(v=>['user','human','player'].includes(v))?1:0;}
 function cue(raw,history=[]){if(!raw||abstract.test(raw)||/^(?:!ds|!game |\/dating )/.test(raw))return '';const now=raw.slice(0,6000),recent=history.slice(-2).map(text).join(' ').slice(-6000);if(!strong.test(now)&&!(strong.test(recent)&&action.test(now)))return '';return [core,...topics.filter(([re])=>re.test(now)).slice(0,2).map(([,s])=>s)].join(' ');}
 return {text,role,cue};
})();

// Optional authored calendar and independent relationship values. No score is agreement.
const DatingCalendar=(()=>{
 const CAP=200,MAXSEQ=1000000,MAXDAY=9999;
 const id=s=>typeof s==='string'&&/^[a-z][a-z0-9]{0,3}$/.test(s);
 const num=(s,min,max)=>typeof s==='string'&&/^(0|-?[1-9][0-9]*)$/.test(s)&&Number.isSafeInteger(Number(s))&&Number(s)>=min&&Number(s)<=max?Number(s):null;
 const types=['none','social','date','private'],routes=['potential','active','suspended','closed'],commits=['none','exclusive','open'],statuses=['none','planned','completed','cancelled','missed'];
 const bit=(n,k)=>Math.floor(n/2**k)%2,maskHas=(mask,start,dur)=>{for(let i=start;i<start+dur;i++)if(!bit(mask,i))return false;return true;};
 const enc=s=>'ds2|'+[s.seq,s.day,s.slot,s.slots].join(',')+s.npcs.map(a=>';'+[a.id,a.trust,a.affinity,a.respect,a.stability,a.minTrust,a.minAffinity,a.mask,a.boundary,a.route,a.commit,a.event.kind,a.event.day,a.event.slot,a.event.dur,a.event.status,a.lastRefusal].join('~')).join('');
 const overlap=(a,b)=>a.day===b.day&&a.slot<b.slot+b.dur&&b.slot<a.slot+a.dur;
 const before=(day,slot,s)=>day<s.day||day===s.day&&slot<s.slot;
 const blankEvent=()=>({kind:0,day:0,slot:0,dur:0,status:0});
 function read(c){
  if(typeof c!=='string'||c.length>CAP||!/^ds2\|[a-z0-9,;~]+$/.test(c))return null;
  const [head,...rows]=c.slice(4).split(';'),h=head.split(',');if(h.length!==4||rows.length>3)return null;
  const seq=num(h[0],1,MAXSEQ),day=num(h[1],1,MAXDAY),slots=num(h[3],1,8),slot=num(h[2],0,slots??-1);if([seq,day,slot,slots].includes(null))return null;
  const npcs=[],s={seq,day,slot,slots,npcs};for(const row of rows){const p=row.split('~');if(p.length!==17)return null;const key=p[0];if(!id(key)||npcs.some(a=>a.id===key))return null;
   const values=p.slice(1).map((v,i)=>num(v,0,[100,100,100,100,100,100,2**slots-1,7,3,2,3,MAXDAY,slots-1,slots,4,3][i]));if(values.includes(null))return null;
   const [trust,affinity,respect,stability,minTrust,minAffinity,mask,boundary,route,commit,kind,d,st,dur,status,lastRefusal]=values;
   const event={kind,day:d,slot:st,dur,status};if(status===0?kind!==0||d!==0||st!==0||dur!==0:kind===0||d===0||dur===0||st+dur>slots)return null;
   if(commit!==0&&route!==1&&route!==2)return null;
   if(status===1&&(before(d,st,s)||npcs.some(a=>a.event.status===1&&overlap(event,a.event))))return null;
   npcs.push({id:key,trust,affinity,respect,stability,minTrust,minAffinity,mask,boundary,route,commit,event,lastRefusal});
  }if(npcs.some(a=>a.commit===1)&&npcs.filter(a=>a.commit!==0).length!==1)return null;return enc(s)===c?s:null;
 }
 function view(s,key){if(!s)return 'No selected calendar.';const rows=key?s.npcs.filter(a=>a.id===key):s.npcs;return `Day ${s.day}, slot ${s.slot}/${s.slots}; `+rows.map(a=>`${a.id} T${a.trust} A${a.affinity} R${a.respect} S${a.stability} ${routes[a.route]} ${commits[a.commit]} ${statuses[a.event.status]}${a.event.status===1?' D'+a.event.day+':'+a.event.slot:''}`).join('; ');}
 const conflict=(s,a)=>s.npcs.some(b=>b!==a&&b.commit===1);
 function allowed(s,a,k){return k>0&&!bit(a.boundary,k-1)&&(k!==2||!conflict(s,a)&&a.route!==3);}
 function advance(s,slot){s.slot=slot;for(const a of s.npcs)if(a.event.status===1&&before(a.event.day,a.event.slot,s))a.event.status=4;}
 const axes=['trust','affinity','respect','stability'];
 function update(a,d){axes.forEach((k,i)=>a[k]=Math.max(0,Math.min(100,a[k]+d[i])));}
 function command(c,raw){
  const no=report=>({changed:false,capsule:c,report});if(typeof raw!=='string'||raw.length>213||/[\r\n]/.test(raw))return no('Invalid calendar request.');
  if(raw.startsWith('!ds2 restore ')){const checkpoint=raw.slice(13);return c===''&&read(checkpoint)?{changed:true,capsule:checkpoint,report:'Explicit checkpoint restored. No new event inferred.'}:no('Recovery requires an empty owner and a valid checkpoint.');}
  if(raw.length>200||!/^!ds2 [a-z0-9 -]+$/.test(raw))return no('Invalid calendar request.');
  const t=raw.split(' ');if(t.some(x=>x===''))return no('Invalid spacing.');const s0=c===''?null:read(c);if(c!==''&&!s0)return no('Unrecognized checkpoint retained.');
  if(t[1]==='status'&&(t.length===2||t.length===3&&id(t[2])))return no(view(s0,t[2]));
  const seq=num(t[1],1,MAXSEQ),op=t[2],a=t.slice(3);if(seq===null||seq!==(s0?s0.seq+1:1))return no('Stale or nonconsecutive event.');let s=s0,report='';
  if(op==='start'){const slots=num(a[0],1,8);if(s||a.length!==1||slots===null)return no('Invalid start or checkpoint already selected.');s={seq,day:1,slot:0,slots,npcs:[]};report='Calendar selected; day 1; '+slots+' slots.';}
  else{
   if(!s)return no('Select a calendar deliberately first.');
   if(op==='reset'&&a.length===1&&a[0]==='confirm')return {changed:true,capsule:'',report:'Calendar explicitly cleared; established story facts remain.'};
   if(a.at(-1)!=='confirmed')return no('A completed or explicitly agreed event is required.');const p=a.slice(0,-1),m=s.npcs.find(x=>x.id===p[0]);
   if(op==='add'){
    if(p.length!==9||s.npcs.length>=3||m||!id(p[0])||p[1]!=='adult')return no('Invalid registration, adult eligibility or calendar capacity.');
    const vals=p.slice(2).map((v,i)=>num(v,0,i===6?2**s.slots-1:100));if(vals.includes(null))return no('Invalid authored values or daily availability.');const [trust,affinity,respect,stability,minTrust,minAffinity,mask]=vals;
    s.npcs.push({id:p[0],trust,affinity,respect,stability,minTrust,minAffinity,mask,boundary:0,route:0,commit:0,event:blankEvent(),lastRefusal:0});report='Registered '+p[0]+'; no agreement or attraction inferred.';
   }else if(op==='advance'||op==='nextday'){
    if(op==='advance'){const n=num(p[0],1,s.slots-s.slot);if(p.length!==1||n===null)return no('Invalid confirmed time passage.');advance(s,s.slot+n);}
    else{if(p.length!==0||s.day===MAXDAY)return no('Invalid next day.');s.day++;advance(s,0);}report=`Day ${s.day}, slot ${s.slot}/${s.slots}; only passed appointments marked missed.`;
   }else{
    if(!m)return no('Unknown adult NPC.');
    if(op==='availability'){const v=num(p[1],0,2**s.slots-1);if(p.length!==2||v===null)return no('Invalid observed daily availability.');m.mask=v;}
    else if(op==='boundary'){const k=types.indexOf(p[1]);if(p.length!==4||k<1||!['open','closed'].includes(p[2])||p[3]!==m.id)return no('Boundary requires explicit owner evidence and named topic.');const b=bit(m.boundary,k-1),want=p[2]==='closed'?1:0;m.boundary+=(want-b)*2**(k-1);}
    else if(op==='refusal'){if(p.length!==2||types.indexOf(p[1])<1)return no('Named refused topic required.');m.lastRefusal=types.indexOf(p[1]);report='Refusal recorded for '+m.id+'; no automatic score, route or boundary change.';}
    else if(op==='plan'){
     const k=types.indexOf(p[1]),d=num(p[2],s.day,MAXDAY),st=num(p[3],0,s.slots-1),dur=num(p[4],1,s.slots);if(p.length!==5||d===null||st===null||dur===null||st+dur>s.slots||before(d,st,s)||!allowed(s,m,k)||!maskHas(m.mask,st,dur)||m.event.status===1)return no('Appointment unavailable, blocked, conflicting or already planned.');
     const e={kind:k,day:d,slot:st,dur,status:1};if(s.npcs.some(b=>b!==m&&b.event.status===1&&overlap(e,b.event)))return no('Player calendar conflict.');m.event=e;report='Appointment planned; no participation or outcome inferred.';
    }else if(op==='cancel'){if(p.length!==1||m.event.status!==1)return no('No planned appointment.');m.event.status=3;}
    else if(op==='complete'||op==='interaction'){
     let k,st=s.slot,dur,deltas;
     if(op==='complete'){const e=m.event;if(p.length!==5||e.status!==1||e.day!==s.day||e.slot!==s.slot)return no('No planned appointment at the current time.');k=e.kind;dur=e.dur;deltas=p.slice(1);}
     else{k=types.indexOf(p[1]);dur=num(p[2],1,s.slots-s.slot);deltas=p.slice(3);if(p.length!==7||dur===null)return no('Invalid confirmed interaction duration.');}
     const d=deltas.map(v=>num(v,-100,100));if(d.length!==4||d.includes(null)||!allowed(s,m,k)||st+dur>s.slots||!maskHas(m.mask,st,dur))return no('Interaction unavailable, blocked, or invalid authored change.');
     const e={day:s.day,slot:st,dur};if(s.npcs.some(b=>b.event.status===1&&(op!=='complete'||b!==m)&&overlap(e,b.event)))return no('Player calendar conflict.');if(op==='complete')m.event.status=2;update(m,d);advance(s,st+dur);
    }else if(op==='route'){
     const v=routes.indexOf(p[1]);if(p.length!==2||v<1||m.route===3||v===m.route)return no('Invalid route transition.');
     if(v===1&&(!allowed(s,m,2)||m.trust<m.minTrust||m.affinity<m.minAffinity))return no('Route prerequisites or agreement not established.');
     if(v===3&&m.commit!==0)return no('Resolve existing commitment explicitly before closing route.');m.route=v;
    }else if(op==='commit'){
     const v=commits.indexOf(p[1]);if(p.length!==2||v<0||v===m.commit||v!==0&&(m.route!==1||!allowed(s,m,2)||v===1&&s.npcs.some(b=>b!==m&&b.commit!==0)))return no('Commitment not established or conflicts with another agreement.');m.commit=v;
    }else return no('Unknown calendar operation.');
    if(!report)report=view(s,m.id)+'. Confirmed event only; no consent inferred.';
   }
  }
  s.seq=seq;const next=enc(s);if(!read(next))return no('Checkpoint capacity or validation failed; prior state retained.');return {changed:true,capsule:next,report};
 }
 function natural(c,raw){const s=read(c);if(!s||typeof raw!=='string'||raw.length>200)return '';if(raw==='The next day has begun.')return `!ds2 ${s.seq+1} nextday confirmed`;const m=raw.match(/^([1-8]) time slots have passed\.$/);return m?`!ds2 ${s.seq+1} advance ${m[1]} confirmed`:'';}
 return {read,view,command,natural};
})();

// Historical optional route scheduler; state transport separated.
function runHistoricalDating(previous,text,turn){
 "use strict";
 const declared=true;
  const own=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k);
  const clean=(v,max=120)=>{const value=String(v??'').replace(/[\r\n\[\]{}<>|`\\]/g,'').replace(/\s+/g,' ').trim();if(value.length>max)throw Error('Journal field exceeds capacity; prior checkpoint retained.');return value;};
  const id=v=>clean(v,44).toLocaleLowerCase('en');
  const validName=v=>/^[\p{L}][\p{L}\p{N} _.'-]{0,42}$/u.test(v)&&!/\b(?:user|player|protagonist|narrator|you|me)\b|\{\{/i.test(v)&&!['constructor','__proto__','prototype'].includes(v.toLowerCase());
  const stages=['new','meet','bond','reveal','crisis','aftermath','resolution','friendship','rejection'];
  const next={new:['meet'],meet:['bond','friendship','rejection'],bond:['reveal','crisis','friendship','rejection'],reveal:['crisis','resolution','friendship','rejection'],crisis:['aftermath','rejection'],aftermath:['resolution','friendship','rejection'],resolution:[],friendship:[],rejection:[]};
  const archetypes={
    custom:'Use only the individual character canon; do not assign a personality template.',
    childhood_friend:'Familiarity is not entitlement; let the NPC fear being chosen for convenience.',
    rival:'Competence and mutual respect can change rivalry without forcing romance.',
    kuudere:'Consistency and precise trust matter; silence is not consent.',
    tsundere:'Defensiveness can protect vulnerability; respect refusal without treating it as secret agreement.',
    deredere:'Visible warmth may conceal insecurity; affection is not unconditional availability.',
    devotee:'Attachment and insecurity need boundaries, not automatic ownership or coercion.',
    flirt:'Confidence may mask vulnerability; attraction need not remove ordinary goals.',
    caretaker:'Care needs reciprocity and self-respect; service is not consent.',
    troublemaker:'Fun does not erase accountability or consequences.',
    villain:'Moral danger requires visible cost, independent choices, and limits.',
    mentor:'Unequal professional power needs explicit boundaries and independent agency.',
    nonhuman:"Courtship, physiology and customs are individualized; do not generalize species.",
    secret:"Keep route existence and identity concealed until justified in-story; discovery is never automatic."
  };
  const eventTypes=['micro','bond','date','group','crisis','intimacy','aftermath','route','ending'];
  const windows=['morning','day','evening','night','any'];
  const policies=['soft','exclusive','poly'];
  const commitments=['none','exclusive','open'];
  const cardFields=['hook','appeal','contradiction','approach','obstacle','crisis','ending','entry','emotional_lock','failure','midpoint','threshold','voice','goal','fear','dislikes','trigger','aftermath','public','private'];
  const axisValues={affection:['unknown','distant','neutral','warm','close','devoted'],trust:['unknown','broken','wary','cautious','growing','steady','strong'],desire:['unknown','none','curious','present','strong'],respect:['unknown','low','guarded','mixed','steady','high'],jealousy:['unknown','none','mild','tense','acute'],rivalry:['unknown','none','friendly','heated','hostile'],temptation:['unknown','none','questioning','tempted','compromised'],stability:['unknown','fragile','volatile','uncertain','balanced','secure']};
  const boundaryStates=['open','closed','unknown'];
  const availabilityStates=['open','busy','unknown'];
  const consequenceKinds=['public','private','social','professional','familial','financial','other'];
  const conflictStates=['open','resolved'];
  const namedKey=v=>clean(v,44).toLowerCase().replace(/ +/g,'_');
  const keyOK=v=>/^[a-z][a-z0-9_-]{1,43}$/.test(namedKey(v))&&!['constructor','prototype','__proto__','player','user'].includes(namedKey(v));
  const namedObject=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const namedEntries=(x,max)=>namedObject(x)?Object.entries(x).slice(0,max):[];
  const endings=['romance','friendship','separation','reconciliation','rivalry','bittersweet','failure','other'];
  const baseState=()=>({v:'0.13.0',on:declared,policy:'soft',clock:{day:'unspecified',window:'any'},scene:{location:'unspecified',detail:''},routes:Object.create(null),events:[],serial:1,last:null});
  const newRoute=(name,arch)=>({name,adult:true,archetype:arch,stage:'new',lock:'',commitment:'none',ending:'',card:Object.create(null),evidence:'',history:[],axes:Object.create(null),boundaries:Object.create(null),refusals:[],schedule:Object.create(null),conflicts:Object.create(null),consequences:Object.create(null),revealed:arch!=='secret'});
  const compactEvidence=(v,len=130)=>clean(v,len);

  let state=baseState();
  function validRoute(p){return p&&typeof p==='object'&&p.adult===true&&validName(p.name)&&stages.includes(p.stage)&&own(archetypes,p.archetype)&&commitments.includes(p.commitment);}
  if(previous!==null){
    try{
      const s=previous;if(!s||typeof s!=='object'||Array.isArray(s)||s.v!=='0.13.0')return;
      if(s&&typeof s==='object'){
        if(typeof s.on==='boolean')state.on=s.on;
        if(policies.includes(s.policy))state.policy=s.policy;
        if(s.clock&&typeof s.clock==='object'&&windows.includes(s.clock.window))state.clock={day:clean(s.clock.day,50)||'unspecified',window:s.clock.window};
        if(namedObject(s.scene))state.scene={location:clean(s.scene.location,75)||'unspecified',detail:clean(s.scene.detail,145)};
        if(s.routes&&typeof s.routes==='object'&&!Array.isArray(s.routes)){
          for(const [k,p] of Object.entries(s.routes).slice(0,12)){
            if(k!==id(p?.name)||!validRoute(p))continue;
            state.routes[k]={...newRoute(p.name,p.archetype),name:p.name,adult:true,archetype:p.archetype,stage:p.stage,
              lock:clean(p.lock,130),commitment:p.commitment,ending:endings.includes(p.ending)?p.ending:'',
              card:Object.fromEntries(cardFields.filter(f=>typeof p.card?.[f]==='string').map(f=>[f,clean(p.card[f],105)])),
              evidence:clean(p.evidence,155),history:Array.isArray(p.history)?p.history.filter(x=>x&&stages.includes(x.beat)).slice(-8).map(x=>({beat:x.beat,evidence:clean(x.evidence,130)})):[],
              revealed:p.archetype!=='secret'||p.revealed===true,
              axes:Object.fromEntries(namedEntries(p.axes,8).filter(([f,o])=>own(axisValues,f)&&axisValues[f].includes(o?.value)).map(([f,o])=>[f,{value:o.value,evidence:clean(o.evidence,130)}])),
              boundaries:Object.fromEntries(namedEntries(p.boundaries,10).filter(([k,v])=>keyOK(k)&&boundaryStates.includes(v?.state)).map(([k,v])=>[k,{state:v.state,evidence:clean(v.evidence,130)}])),
              refusals:Array.isArray(p.refusals)?p.refusals.filter(x=>typeof x?.proposal==='string'&&typeof x?.evidence==='string').slice(-6).map(x=>({proposal:clean(x.proposal,80),evidence:clean(x.evidence,130)})):[],
              schedule:Object.fromEntries(namedEntries(p.schedule,5).filter(([w,x])=>windows.includes(w)&&availabilityStates.includes(x?.status)).map(([w,x])=>[w,{status:x.status,evidence:clean(x.evidence,130)}])),
              conflicts:Object.fromEntries(namedEntries(p.conflicts,8).filter(([k,x])=>keyOK(k)&&conflictStates.includes(x?.status)).map(([k,x])=>[k,{status:x.status,description:clean(x.description,120),evidence:clean(x.evidence,130)}])),
              consequences:Object.fromEntries(namedEntries(p.consequences,8).filter(([k,x])=>keyOK(k)&&consequenceKinds.includes(x?.category)).map(([k,x])=>[k,{category:x.category,description:clean(x.description,120),evidence:clean(x.evidence,130)}]))};
          }
        }
        if(Array.isArray(s.events))state.events=s.events.filter(x=>x&&Number.isSafeInteger(x.id)&&x.id>0&&own(state.routes,x.npc)&&eventTypes.includes(x.type)&&windows.includes(x.window)&&['planned','completed','missed','cancelled'].includes(x.status)).slice(-24).map(x=>({id:x.id,npc:x.npc,type:x.type,window:x.window,status:x.status,basis:clean(x.basis,130),outcome:clean(x.outcome,130),participants:x.type==='group'&&Array.isArray(x.participants)?x.participants.filter(n=>typeof n==='string'&&own(state.routes,n)).slice(0,8):[],...(own(x,'invitations')?{invitations:Object.fromEntries(Object.entries(x.invitations).filter(([k,v])=>x.participants.includes(k)&&typeof v==='string').map(([k,v])=>[k,clean(v,130)]))}:{})}));
        if(Number.isSafeInteger(s.serial)&&s.serial>0&&s.serial<10000000)state.serial=s.serial;
        const largest=Math.max(0,...state.events.map(x=>x.id));state.serial=Math.max(state.serial,largest+1);
        if(s.last&&Number.isSafeInteger(s.last.turn)&&typeof s.last.cmd==='string')state.last={turn:s.last.turn,cmd:s.last.cmd.slice(0,460),note:typeof s.last.note==='string'&&s.last.note.length<=460?s.last.note:''};
      }
      const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);if(canonical(state)!==canonical(s))return;
    }catch(_){return; /* Do not discard malformed prior state. */}
  }
  const m=/^\/dating\s+(on|off|reset|status|route|beat|establish|clock|event|resolve|lock|unlock|policy|commit|ending|axis|boundary|refusal|scene|availability|group|conflict|consequence|reveal|archive)(?:\s*(?:\|\s*|\s+)(.*))?$/i.exec(text);
  let note='';
  function route(name){return state.routes[id(name)]||null;}
  function evidence(args,idx){return clean(args[idx],130);}
  function record(r,beat,proof){if(r.history.some(x=>x.beat===beat&&x.evidence===proof))return false;if(r.history.length>=8)throw Error('Route history full; no evidence discarded.');r.stage=beat;r.evidence=proof;r.history.push({beat,evidence:proof});return true;}
  if(m&&state.last&&turn<=state.last.turn&&!(turn===state.last.turn&&state.last.cmd===text))return;
  if(m&&turn>=0&&state.last?.turn===turn&&state.last?.cmd===text){note=state.last.note;}
  else if(m){
    const action=m[1].toLowerCase(),params=String(m[2]??'').split('|').map(s=>s.trim());
    const validProof=v=>v.length>=4;
    if(action==='on'){state.on=true;note='Dating route scheduler enabled; no events are auto-generated.';}
    else if(action==='off'){state.on=false;note='Dating route scheduler disabled; route records retained.';}
    else if(action==='reset'){state=baseState();state.on=false;note='Dating state reset; all explicit route records cleared.';}
    else if(action==='status'){note='Routes '+Object.keys(state.routes).length+', events '+state.events.length+', mode '+state.policy+'.';}
    else if(action==='policy'){
      const value=String(params[0]??'').toLowerCase();
      if(params.length!==1||!policies.includes(value))note='Unknown relationship policy (soft/exclusive/poly).';
      else{state.policy=value;note='Policy='+value+'; no existing commitments or consent overridden.';}
    }
    else if(action==='route'){
      const op=String(params[0]??'').toLowerCase(),name=clean(params[1],44),k=id(name);
      if(!validName(name))note='Invalid NPC name; player and narrator cannot be assigned a route.';
      else if(op==='add'){
        const eligibility=String(params[2]??'').toLowerCase(),arch=String(params[3]??'custom').toLowerCase();
        if(params.length<3||params.length>4||eligibility!=='adult'||!own(archetypes,arch))note='Explicit adult eligibility and supported archetype required.';
        else if(route(name))note='Route exists; use beats, events, or update the source character card.';
        else if(Object.keys(state.routes).length>=12)note='Maximum twelve individually defined NPC routes.';
        else{state.routes[k]=newRoute(name,arch);note='Adult NPC route recorded: '+name+'. No attraction or agreement implied.';}
      }else if(op==='note'&&params.length===4){
        const f=String(params[2]??'').toLowerCase(),v=clean(params[3],105),r=route(name);
        if(!r||!cardFields.includes(f)||v.length<4)note='Route note requires a registered NPC, supported field and specific factual detail.';
        else{r.card[f]=v;note='Character route note recorded: '+name+' / '+f+'. This is author-declared, not inferred.';}
      }else if(op==='remove'&&params.length===2){
        if(!route(name))note='Unknown route.';
        else if(route(name).stage!=='new'||route(name).commitment!=='none'||route(name).lock||route(name).evidence||route(name).ending||Object.keys(route(name).card).length||route(name).history.length||route(name).refusals.length||Object.keys(route(name).consequences).length||Object.keys(route(name).conflicts).length||Object.keys(route(name).axes).length||Object.keys(route(name).boundaries).length||Object.keys(route(name).schedule).length||state.events.some(x=>x.npc===k||x.participants.includes(k)))note='Established route history cannot be deleted by removing a route. Retain the record and close or redirect the route explicitly.';
        else{delete state.routes[k];note='Unused route removed: '+name+'.';}
      }else note='Route syntax: add | NPC | adult | archetype; note | NPC | field | value; remove | NPC.';
    }
    else if(action==='beat'||action==='establish'){
      const name=clean(params[0],44),r=route(name),beat=String(params[1]??'').toLowerCase(),proof=evidence(params,2);
      if(params.length!==3||!r||!stages.includes(beat)||beat==='new'||!validProof(proof))note='Requires a registered adult NPC, a supported beat and confirmed scene evidence.';
      else if(action==='beat'&&!next[r.stage].includes(beat))note='Rejected non-sequential beat: '+r.stage+' -> '+beat+'. Use establish for a documented pre-existing story.';
      else{note=record(r,beat,proof)?(action==='establish'?'Prior canon established: ':'Beat recorded: ')+name+' -> '+beat+'. No player reaction invented.':'Identical route evidence already recorded; no stage change.';}
    }
    else if(action==='clock'){
      const day=clean(params[0],50),window=String(params[1]??'').toLowerCase();
      if(params.length!==2||!day||!windows.includes(window))note='Clock requires a confirmed day/chapter label and window (morning/day/evening/night/any).';
      else{state.clock={day,window};note='Time label recorded: '+day+' / '+window+'. Not an automatic time skip.';}
    }
    else if(action==='event'){
      const name=clean(params[0],44),r=route(name),type=String(params[1]??'').toLowerCase(),window=String(params[2]??'').toLowerCase(),basis=evidence(params,3);
      if(params.length!==4||!r||!eventTypes.includes(type)||!windows.includes(window)||!validProof(basis))note='Event requires registered NPC, type, window and confirmed setup.';
      else if(['date','intimacy'].includes(type)&&(r.lock||r.boundaries?.[type]?.state==='closed'||Object.values(state.routes).some(x=>x!==r&&x.commitment==='exclusive')))note='Route or topic is gated; do not schedule an incompatible romantic event.';
      else if(type==='ending'&&!['resolution','friendship','rejection'].includes(r.stage))note='Ending event blocked until a documented route resolution or branch.';
      else if((r.schedule?.[window]?.status==='busy'||r.schedule?.any?.status==='busy')&&type!=='aftermath')note='NPC is confirmed unavailable at this time; update schedule with documented facts.';
      else if(state.events.length>=24)note='Twenty-four recorded events maximum; consolidate a resolved event explicitly before adding more.';
      else{const n=state.serial++;state.events.push({id:n,npc:id(name),type,window,status:'planned',basis,outcome:'',participants:[]});note='Event #'+n+' planned for '+name+'. Planning is NOT completion, acceptance or consent.';}
    }
    else if(action==='resolve'){
      const n=Number(params[0]),status=String(params[1]??'').toLowerCase(),proof=evidence(params,2),event=state.events.find(x=>x.id===n);
      if(params.length!==3||!event||!['completed','missed','cancelled'].includes(status)||!validProof(proof))note='Requires existing event ID, final status and established outcome evidence.';
      else if(event.status!=='planned')note='Event already resolved; cannot duplicate outcome.';
      else if(status==='completed'&&['date','intimacy'].includes(event.type)&&(state.routes[event.npc].lock||state.routes[event.npc].boundaries?.[event.type]?.state==='closed'||Object.values(state.routes).some(x=>x!==state.routes[event.npc]&&x.commitment==='exclusive')))note='Route or topic is gated; an incompatible event cannot be marked complete.';
      else if(status==='completed'&&event.type!=='aftermath'&&[event.npc,...event.participants].some(k=>state.routes[k]?.schedule?.[event.window]?.status==='busy'||state.routes[k]?.schedule?.any?.status==='busy'))note='A participant is recorded unavailable; reconcile schedule before recording completion.';
      else{event.status=status;event.outcome=proof;note='Event #'+n+'='+status+'. Record social aftermath; never assume player consent or feelings.';}
    }
    else if(action==='lock'||action==='unlock'){
      const name=clean(params[0],44),r=route(name),proof=evidence(params,1);
      if(params.length!==2||!r||!validProof(proof))note='Requires registered NPC and explicit lock condition or verified release.';
      else{r.lock=action==='lock'?proof:'';note='Route '+name+' '+(action==='lock'?'gated':'ungated')+'; no affection inferred.';}
    }
    else if(action==='ending'){
      const name=clean(params[0],44),r=route(name),outcome=String(params[1]??'').toLowerCase(),proof=evidence(params,2);
      if(params.length!==3||!r||!endings.includes(outcome)||!validProof(proof))note='Ending requires registered adult NPC, recognized branch and documented outcome.';
      else if(!['resolution','friendship','rejection'].includes(r.stage))note='Ending not unlocked: resolve or explicitly establish an existing completed route first.';
      else{r.ending=outcome;r.evidence=proof;note='Ending recorded: '+name+' / '+outcome+'. No player action or feeling inferred.';}
    }
    else if(action==='commit'){
      const name=clean(params[0],44),r=route(name),kind=String(params[1]??'').toLowerCase(),proof=evidence(params,2);
      const conflict=Object.values(state.routes).some(x=>x!==r&&x.commitment==='exclusive'&&kind!=='none');
      if(params.length!==3||!r||!commitments.includes(kind)||!validProof(proof))note='Commitment requires adult NPC, type and independently established mutual-agreement evidence.';
      else if(r.stage==='new')note='No commitment before a documented meeting or imported existing history.';
      else if(kind!=='none'&&(r.lock||r.boundaries?.commitment?.state==='closed'||r.ending&&r.ending!=='romance'))note='Route or commitment topic is gated; reconcile established facts first.';
      else if(conflict)note='Existing exclusive commitment conflicts; resolve explicitly rather than silently override.';
      else if(kind==='exclusive'&&Object.values(state.routes).some(x=>x!==r&&x.commitment!=='none'))note='Another confirmed commitment exists; renegotiate rather than override.';
      else{r.commitment=kind;note='Commitment record for '+name+'='+kind+'. This is a director assertion, NOT proof of {{user}} consent.';}
    }
    else if(action==='axis'){
      const r=route(params[0]),field=String(params[1]??'').toLowerCase(),v=String(params[2]??'').toLowerCase(),reason=evidence(params,3);
      if(params.length!==4||!r||!own(axisValues,field)||!axisValues[field].includes(v)||!validProof(reason))note='Qualitative axis requires a known adult NPC, allowed state and observed NPC evidence.';
      else {r.axes[field]={value:v,evidence:reason};note='NPC '+r.name+' axis '+field+'='+v+' logged as observed. Desire is not consent.';}
    }
    else if(action==='boundary'){
      const r=route(params[0]),k=namedKey(params[1]),v=String(params[2]??'').toLowerCase(),reason=evidence(params,3);
      if(params.length!==4||!r||!keyOK(k)||!boundaryStates.includes(v)||!validProof(reason))note='Boundary requires known adult NPC, defined topic, state and evidence.';
      else if(!own(r.boundaries,k)&&Object.keys(r.boundaries).length>=10)note='Bounded NPC boundary registry full.';
      else {r.boundaries[k]={state:v,evidence:reason};note='NPC '+r.name+' boundary '+k+'='+v+'; player consent remains independent.';}
    }
    else if(action==='refusal'){
      const r=route(params[0]),proposal=clean(params[1],80),reason=evidence(params,2);
      if(params.length!==3||!r||proposal.length<3||!validProof(reason))note='Refusal requires named NPC, defined proposal and observed rejection.';
      else if(r.refusals.some(x=>x.proposal===proposal&&x.evidence===reason))note='Identical refusal already recorded.';else if(r.refusals.length>=6)note='Refusal registry full; prior evidence retained.';else {r.refusals.push({proposal,evidence:reason});note='NPC refusal retained; route stage and player intent unchanged.';}
    }
    else if(action==='scene'){
      const place=clean(params[0],75),reason=evidence(params,1);
      if(params.length!==2||place.length<3||!validProof(reason))note='Scene needs a known location and witnessed context.';
      else {state.scene={location:place,detail:reason};note='Scene location and context recorded; no movement inferred.';}
    }
    else if(action==='availability'){
      const r=route(params[0]),w=String(params[1]??'').toLowerCase(),v=String(params[2]??'').toLowerCase(),reason=evidence(params,3);
      if(params.length!==4||!r||!windows.includes(w)||!availabilityStates.includes(v)||!validProof(reason))note='Schedule requires registered NPC, recognized time window, availability and evidence.';
      else {r.schedule[w]={status:v,evidence:reason};note='NPC schedule updated from established evidence; calendar not advanced.';}
    }
    else if(action==='group'){
      const n=Number(params[0]),guest=route(params[1]),reason=evidence(params,2),event=state.events.find(e=>e.id===n);
      if(params.length!==3||!guest||!event||event.type!=='group'||event.status!=='planned'||!validProof(reason))note='Group participant requires planned group event, registered adult NPC, and invitation evidence.';
      else if(event.participants.includes(id(guest.name)))note='Group participant already listed.';
      else if(event.participants.length>=8)note='Maximum eight group participants.';
      else {const guestId=id(guest.name);event.participants.push(guestId);event.invitations={...(event.invitations||{}),[guestId]:reason};note='Group invitation documented; presence, acceptance and consent not implied.';}
    }
    else if(action==='conflict'){
      const r=route(params[0]),k=namedKey(params[1]),status=String(params[2]??'').toLowerCase(),desc=clean(params[3],120),reason=evidence(params,4);
      if(params.length!==5||!r||!keyOK(k)||!conflictStates.includes(status)||desc.length<4||!validProof(reason))note='Route conflict requires name, ID, open/resolved, description and evidence.';
      else if(!own(r.conflicts,k)&&status==='resolved')note='Cannot resolve an unestablished conflict.';
      else if(!own(r.conflicts,k)&&Object.keys(r.conflicts).length>=8)note='Conflict registry full.';
      else if(r.conflicts[k]?.status==='resolved'&&status==='open')note='Resolved conflict cannot be reopened without a new issue ID.';
      else {r.conflicts[k]={status,description:desc,evidence:reason};note='Route conflict '+k+'='+status+'; no route progress inferred.';}
    }
    else if(action==='consequence'){
      const r=route(params[0]),k=namedKey(params[1]),category=String(params[2]??'').toLowerCase(),desc=clean(params[3],120),reason=evidence(params,4);
      if(params.length!==5||!r||!keyOK(k)||!consequenceKinds.includes(category)||desc.length<4||!validProof(reason))note='Consequence requires known NPC, ID, category, observed outcome and evidence.';
      else if(own(r.consequences,k))note='Consequence ID already recorded; do not silently overwrite a past outcome.';
      else if(Object.keys(r.consequences).length>=8)note='Consequence registry full.';
      else {r.consequences[k]={category,description:desc,evidence:reason};note='Consequence '+k+' retained; no automatic player action.';}
    }
    else if(action==='archive'){
      const n=Number(params[0]),summary=evidence(params,1),event=state.events.find(x=>x.id===n),r=event?state.routes[event.npc]:null,k='event_'+n;
      if(params.length!==2||!r||event.status==='planned'||!validProof(summary))note='Only a resolved event with a confirmed lasting summary can be consolidated.';
      else if(own(r.consequences,k)||Object.keys(r.consequences).length>=8)note='Consequence registry full or ID exists; retain prior event.';
      else{r.consequences[k]={category:'other',description:clean('Event '+event.id+' '+event.type+' '+event.status+' '+event.window+': '+summary,120),evidence:clean(event.basis+'; '+event.outcome+(event.participants.length?'; invited '+event.participants.map(k=>k+(event.invitations?.[k]?': '+event.invitations[k]:'')).join('; '):''),130)};state.events=state.events.filter(e=>e.id!==n);note='Resolved event '+n+' consolidated into a lasting consequence; no player choice inferred.';}
    }
    else if(action==='reveal'){
      const r=route(params[0]),reason=evidence(params,1);
      if(params.length!==2||!r||r.archetype!=='secret'||!validProof(reason))note='Only a registered secret adult NPC can be revealed with explicit in-story proof.';
      else {r.revealed=true;r.evidence=reason;note='Secret route revealed from established canon.';}
    }
    if(turn>=0)state.last={turn,cmd:text,note};
  }
  if(!m&&!state.on&&previous===null)return;
  const memo=[];
  memo.push('Dating route scheduler '+(state.on?'ON':'OFF')+'; policy='+state.policy+'; clock='+state.clock.day+'/'+state.clock.window+'; scene='+state.scene.location+' ('+state.scene.detail+').');
  memo.push('Only the director explicitly confirms events, route stages and agreements. No auto romance, dates, exclusivity, intimacy, player speech, intentions, or actions. Refusals remain valid endings.');
  if(state.on){
    memo.push('Where a shared LCSE/social system is present, it remains authoritative for relationship axes. This script retains only explicit NPC route evidence for local continuity, plus access, events and commitments; no automatic affection changes. Trust, desire, affection and consent are NEVER interchangeable.');
    if(state.policy==='poly')memo.push('Multiple routes can coexist but require each involved adult person\'s independently established informed agreement; poly is never implicit consent.');
    else if(state.policy==='exclusive')memo.push('Established exclusivity changes access to other routes only through documented consequences and choices; no auto-breakup or closure.');
    else memo.push('Soft routes may coexist as possibilities; escalation and commitment require actual scenes and explicit negotiation.');
    const matching=Object.values(state.routes).filter(r=>new RegExp('(?:^|[^\\p{L}\\p{N}])'+r.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^\\p{L}\\p{N}])','iu').test(text));
    const relevant=(matching.length?matching:Object.values(state.routes).filter(r=>r.stage!=='new').slice(0,2)).filter(r=>r.archetype!=='secret'||r.revealed).slice(0,3);
    for(const r of relevant){
      const qual=Object.entries(r.axes).slice(0,5).map(([k,v])=>k+':'+v.value).join(', ');
      const npcGates=Object.entries(r.boundaries).filter(([k,v])=>v.state==='closed').slice(0,3).map(([k])=>k).join(', ');
      const schedule=r.schedule?.[state.clock.window]?.status||'unknown';
      const openConflicts=Object.entries(r.conflicts).filter(([k,v])=>v.status==='open').slice(0,2).map(([k,v])=>k+': '+v.description).join('; ');
      const latestConsequence=Object.entries(r.consequences).slice(-1).map(([k,v])=>k+':'+v.description).join('; ');
      const latestRefusal=r.refusals.slice(-1).map(x=>x.proposal).join('; ');
      memo.push('NPC '+r.name+' documented axes ['+qual+']; NPC closed boundaries ['+npcGates+']; availability='+schedule+'; unresolved route issues: '+(openConflicts||'none')+'. Last refusal: '+(latestRefusal||'none')+'. Last consequence: '+(latestConsequence||'none')+'. Neither these states nor NPC desire are player consent.');
      if(r.archetype==='custom'||r.archetype==='secret')memo.push('NPC '+r.name+': stage='+r.stage+', ending='+(r.ending||'unset')+', commitment='+r.commitment+', gate='+(r.lock||'none')+'. '+Object.entries(r.card).filter(([f])=>f==='hook'||f==='obstacle').map(([f,v])=>f+': '+v).join('; '));
      else memo.push('NPC '+r.name+': stage='+r.stage+', ending='+(r.ending||'unset')+', commitment='+r.commitment+', gate='+(r.lock||'none')+'. '+archetypes[r.archetype]+' '+Object.entries(r.card).filter(([f])=>['hook','contradiction','obstacle'].includes(f)).map(([f,v])=>f+': '+v).join('; '));
    }
    const pending=state.events.filter(e=>e.status==='planned'&&(matching.length?matching.some(r=>id(r.name)===e.npc):true)).slice(-2);
    for(const e of pending){
      if(state.routes[e.npc]?.archetype==='secret'&&!state.routes[e.npc]?.revealed)continue;
      memo.push('Planned event #'+e.id+' ('+e.type+', '+e.window+'): '+(state.routes[e.npc]?.name||'NPC')+' — '+e.basis+'. '+(e.participants.some(k=>state.routes[k]&&(state.routes[k].archetype!=='secret'||state.routes[k].revealed))?'Invited adult cast: '+e.participants.filter(k=>state.routes[k]&&(state.routes[k].archetype!=='secret'||state.routes[k].revealed)).map(k=>state.routes[k].name).join(', ')+'. ':'')+'It has NOT happened yet.');
    }
    memo.push('A playable reply shows current situation, independent NPC action, tangible pressure, and an open player choice. Calendar/time only advances when explicitly established. Do not spoil secret routes.');
    if(/\b(?:kiss|intimacy|sex|consent|affair|date|romanc|boundary|refusal)\b/i.test(text))memo.push('Adult context and ongoing, specific, revocable mutual consent are prerequisites to intimacy; attraction, route stage and metrics never substitute. Refusal or interruption has consequences but never forces a reaction.');
  }
  const serial=JSON.stringify(state);

 if(serial.length<=18000)return {data:state,view:memo.join("\n"),note};
}
const DatingJournal=(()=>{
 function bounded(view,notice){let o='Optional dated route journal; newer confirmed narrative facts supersede old entries.\n';for(const line of String(view||'').split('\n')){if(!line||line.startsWith('OOC:'))continue;if(o.length+line.length+1>900)break;o+=line+'\n';}if(notice&&o.length+notice.length<1150)o+=notice;return o.trim();}
 function step(previous,message,count){
  if(previous&&(!previous.last||!Number.isSafeInteger(previous.last.turn)))return {changed:false,report:'Unverified historical checkpoint; prior state retained.',data:previous};
  if(previous&&count<=previous.last.turn)return {changed:false,report:'Repeated or edited director event; no change.',data:previous};
  if(!previous&&message!=='/dating on')return {changed:false,report:'No optional director journal. Continue in prose, or initialize it deliberately.',data:previous};
  if(message==='/dating reset')return {changed:true,data:null,report:'Only the optional route journal was explicitly reset. Established story facts remain.'};
  try{const q=runHistoricalDating(previous,message,count),data=q?.data;
   if(!data||data.v!=='0.13.0'||!data.last||data.last.turn!==count)return {changed:false,report:'No journal update; invalid input or capacity reached. Retain the prior checkpoint.',data:previous};
   return {changed:true,data,report:bounded(q.view,'Director result: '+String(data.last.note||'').slice(0,180)+'. No new player action inferred.')};
  }catch(_){return {changed:false,report:'Journal result invalid; prior state retained.',data:previous};}
 }
 function view(data,text,namedOnly=false){
  if(!data||data.on!==true||!data.routes||typeof data.routes!=='object')return '';
  const query=String(text||'');if(/^(?:!ds|!game |\/dating )/.test(query))return '';
  const visible=Object.values(data.routes).filter(x=>x&&typeof x.name==='string'&&(x.archetype!=='secret'||x.revealed===true));
  const matched=visible.filter(x=>new RegExp('(?:^|[^\\p{L}\\p{N}])'+x.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^\\p{L}\\p{N}])','iu').test(query));
  if(namedOnly&&!matched.length)return '';
  let check;try{check=runHistoricalDating(data,'',0);}catch(_){return '';}if(!check)return '';
  const relevant=(matched.length?matched:visible.filter(x=>x.stage!=='new')).slice(0,2);if(!relevant.length)return '';
  let out='Known route facts: '+data.clock.day+'/'+data.clock.window+'; ';
  const add=s=>{if(out.length+s.length<=600)out+=s;};
  for(const x of relevant){const id=Object.keys(data.routes).find(k=>data.routes[k]===x);add(x.name+' '+x.stage+'/'+x.commitment+'; ');if(x.lock)add('gated; ');
   for(const [k,v] of Object.entries(x.boundaries))if(v.state==='closed')add('closed '+k+'; ');
   for(const e of data.events.filter(e=>e.npc===id&&e.status==='planned'))add('event '+e.id+' '+e.type+' '+e.window+' planned; ');
   const availability=x.schedule[data.clock.window]||x.schedule.any;if(availability)add('availability '+availability.status+'; ');
   for(const v of Object.values(x.conflicts))if(v.status==='open')add('issue '+v.description+'; ');
   const f=x.refusals.at(-1);if(f)add('refusal '+f.proposal+'; ');
   const c=Object.values(x.consequences).at(-1);if(c)add('consequence '+c.description+'; ');
   for(const [k,v] of Object.entries(x.axes))add(k+'='+v.value+'; ');
  }return out.trim();
 }
 return {step,view};
})();

const LegacyDatingResolve=(()=>{
const G='dating-sim';
const own=(o,k)=>o!==null&&typeof o==='object'&&Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const int=(x,l=0,h=1000000)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const must=(v,m)=>{if(!v)throw Error(m)};
const copy=x=>JSON.parse(JSON.stringify(x));
function canon(x){if(Array.isArray(x))return '['+x.map(canon).join(',')+']';if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}';return JSON.stringify(x);}
const cap=(x,l,h)=>Math.max(l,Math.min(x,h));
function validJSON(x,depth=0){if(depth>14)return false;if(x===null||typeof x==='boolean')return true;if(typeof x==='string')return x.length<=2000;if(typeof x==='number')return Number.isSafeInteger(x)&&Math.abs(x)<=1000000000;if(Array.isArray(x))return x.length<=256&&x.every(v=>validJSON(v,depth+1));return obj(x)&&Object.keys(x).length<=256&&Object.keys(x).every(k=>id(k)&&validJSON(x[k],depth+1));}
function resolve(input,event){
  try{
    must(obj(input)&&validJSON(input)&&obj(event)&&validJSON(event),'Invalid or oversized JSON state/event.');
    must(event.confirmed===true&&id(event.id)&&typeof event.op==='string','Explicit confirmed event and stable ID required.');
    const s=copy(input),e=copy(event);const log=s.events??{};must(obj(log),'Invalid event ledger.');
    const fp=canon(e);if(own(log,e.id)){must(canon(log[e.id])===fp,'Conflicting event ID.');return {ok:true,replay:true,state:input};}
    must(Object.keys(log).length<128,'Ledger full: keep prior snapshot and start a verified checkpoint.');
    let result={};
    must(int(s.day,1)&&int(s.slots,1,100)&&int(s.slot,0,s.slots)&&obj(s.npcs)&&obj(s.routes)&&Array.isArray(s.flags),'Invalid schedule or route snapshot.');
    for(const a of Object.values(s.npcs))must(obj(a)&&int(a.trust,0,100)&&int(a.affinity,0,100)&&typeof a.boundary==='boolean','Invalid relationship values.');
    if(e.op==='next_day'){must(s.day<1000000,'Day limit reached.');s.day++;s.slot=0;result={day:s.day};}
    else{must(id(e.npc)&&own(s.npcs,e.npc),'Unknown NPC.');const a=s.npcs[e.npc];
      if(e.op==='set_boundary'){must(e.boundary===true,'A boundary must be explicitly established.');a.boundary=true;a.route=false;result={boundary:true};}
      else if(e.op==='clear_boundary'){must(e.owner===e.npc&&e.accepted===true,'Only the owner can explicitly clear the boundary.');a.boundary=false;result={boundary:false};}
      else if(e.op==='refusal'){result={refused:true};}
      else if(e.op==='interaction'){
        must(e.accepted===true&&!a.boundary,'Interaction not accepted or boundary active.');must(int(e.slots,1,s.slots-s.slot)&&int(e.trustDelta,-100,100)&&int(e.affinityDelta,-100,100),'Invalid time or declared change.');s.slot+=e.slots;a.trust=cap(a.trust+e.trustDelta,0,100);a.affinity=cap(a.affinity+e.affinityDelta,0,100);result={slot:s.slot,trust:a.trust,affinity:a.affinity};
      }else if(e.op==='route'){
        must(e.accepted===true&&!a.boundary&&own(s.routes,e.npc),'Route not accepted or blocked.');const r=s.routes[e.npc];must(obj(r)&&int(r.trust,0,100)&&int(r.affinity,0,100)&&a.trust>=r.trust&&a.affinity>=r.affinity,'Declared prerequisites unmet.');a.route=true;result={route:e.npc};
      }else throw Error('Unsupported dating-sim event.');}
    log[e.id]=e;s.events=log;must(validJSON(s),'Result exceeds supported state bounds.');return {ok:true,state:s,result};
  }catch(err){return {ok:false,state:input,reason:String(err.message||err)};}
}

return resolve;
})();

// Native Janitor carrier. Only authored optional checkpoints use the writable scenario field.
(function(){
 if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
 const C=context.character,H=context.chat||{},B='\n\n[[RP-AICE:DATING:STATE:BEGIN]]\n',E='\n[[RP-AICE:DATING:STATE:END]]',RB='\n\n[[RP-AICE:DATING:RESULT:BEGIN]]\n',RE='\n[[RP-AICE:DATING:RESULT:END]]';
 function strip(s,b,e){const i=s.indexOf(b),j=s.indexOf(e);if((i<0)!==(j<0)||i!==s.lastIndexOf(b)||j!==s.lastIndexOf(e)||(i>=0&&j<i+b.length))return null;return i<0?{text:s,value:null}:{text:s.slice(0,i)+s.slice(j+e.length),value:s.slice(i+b.length,j)};}
 const r=strip(C.scenario,RB,RE);if(!r)return;const st=strip(r.text,B,E);if(!st)return;let prior=null;
 if(st.value!==null){try{prior=JSON.parse(st.value);if(!prior||prior.owner!=='rp-aice-dating-2'||!['calendar','journal','idle'].includes(prior.mode)||!Number.isSafeInteger(prior.count)||typeof prior.command!=='string'||(prior.mode==='calendar'?!DatingCalendar.read(prior.capsule):prior.mode==='journal'?(!prior.data||prior.data.v!=='0.13.0'):false))return;}catch(_){return;}}
 const h=Array.isArray(H.last_messages)?H.last_messages:Array.isArray(H.messages)?H.messages:[],tail=h[h.length-1],raw=H.last_message??tail,t=DatingCue.text(raw),cue=DatingCue.cue(t,h.slice(0,-1));
 const role=DatingCue.role,verified=role(H)>=0&&role(raw)>=0&&role(tail)>=0&&(role(raw)===1||role(tail)===1)&&(!tail||DatingCue.text(tail)===t);
 const count=Number.isSafeInteger(H.message_count)&&H.message_count>0?H.message_count:null;
 const natural=prior?.mode==='calendar'?DatingCalendar.natural(prior.capsule,t):'';
 const calendar=t.startsWith('!ds2 ')||!!natural,journal=t.startsWith('/dating '),numeric=t.startsWith('!game dating-sim ');
 let next=prior,report='';
 // A historical standalone block is not silently imported or overwritten.
 const foreignLegacy=st.text.includes('[FORGE_DATING_SIM_BEGIN]')||st.text.includes('[[RP-AICE::GENRE::dating-sim::BEGIN');
 if((calendar||journal||numeric)&&verified&&count!==null){
  if(foreignLegacy)report='An older route checkpoint is present; retain it and resolve the previous owner before initializing a different mode.';
  else if(prior&&count<=prior.count)report=count===prior.count&&t===prior.command?prior.report:'Repeated, edited or retrograde event; previous state retained.';
  else if(prior&&((prior.mode==='calendar'&&!calendar)||(prior.mode==='journal'&&!journal)))report='Another optional route mode owns the checkpoint. Do not combine mechanics; close and explicitly reset the current mode first.';
  else if(calendar){const q=DatingCalendar.command(prior?.capsule||'',natural||t);report=q.report;if(q.changed)next=q.capsule?{owner:'rp-aice-dating-2',mode:'calendar',capsule:q.capsule,count,command:t,report}:null;}
  else if(journal&&t.length<=460&&!/[\r\n]/.test(t)){const q=DatingJournal.step(prior?.data||null,t,count);report=q.report;if(q.changed)next=q.data?{owner:'rp-aice-dating-2',mode:'journal',data:q.data,count,command:t,report}:null;}
  else if(numeric){try{const raw=t.slice('!game dating-sim '.length);if(raw.length>16000)throw Error('Request too large.');const p=JSON.parse(raw),q=LegacyDatingResolve(p.state,p.event);report=JSON.stringify(q);if(report.length>10000)report=JSON.stringify({ok:false,reason:'Result exceeds injection budget; retain supplied snapshot.'});}catch(e){report=JSON.stringify({ok:false,reason:String(e.message||e)});}}
 }else if(cue||prior?.mode==='journal'&&verified&&!calendar&&!journal&&!numeric){report=cue;if(prior?.mode==='calendar')report=DatingCalendar.view(DatingCalendar.read(prior.capsule))+' Optional confirmed checkpoint; do not infer new arithmetic changes from prose. '+cue;else if(prior?.mode==='journal'&&verified)report=[DatingJournal.view(prior.data,t,!cue),cue].filter(Boolean).join(' ');}
 if(prior&&next===null)next={owner:'rp-aice-dating-2',mode:'idle',count,command:t,report};
 const state=next?B+JSON.stringify(next).replace(/\[\[RP-AICE:DATING:/g,'\\u005b[RP-AICE:DATING:')+E:'';
 if(state.length>22000||st.text.length+state.length>180000)return;
 const limit=numeric?10000:1150;
 const result=report?RB+report.slice(0,limit).replace(/\[\[RP-AICE:DATING:/g,'［[RP-AICE:DATING:')+RE:'';
 const out=st.text+state+result;if(out.length<=180000&&out!==C.scenario)C.scenario=out;
})();

})();
