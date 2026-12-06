"use worker";
(function(){
// Context-only routing. No keyword can commit a creature event.
const TamerCue=(()=>{
 const strong=/\b(?:monster[ -]tamer|creature[ -]bonding|creature (?:partner|companion|training|recruitment|evolution|roster|care|battle)|wild creature|taming|tamer|familiar|creature team|monster ranch)\b/i;
 const action=/\b(?:feed|rest|train|practice|groom|care|heal|recruit|capture|pact|bond|release|trust|evolve|travel|scout|track|fight|team|reserve|injury|habitat|species|refuse|promise|rival)\b/i;
 const abstract=/\b(?:what is|how do(?:es)?|how would|explain|design a|review the|write a|discuss|in a videogame|in a video game|as a metaphor)\b/i;
 const core='Creature bonding applies to established creature-centered play. Resolve the declared step and plausible independent NPC/creature behavior; preserve identity, cognition, location, condition, established needs, commitments and unresolved consequences. No recruitment, loyalty, transformation or action inferred from a mere attempt. Stop at a meaningful decision; display only relevant changes.';
 const topics=[
 [/\b(?:recruit|capture|pact|bond|release|trust|refuse|promise|loyalty)\b/i,'Distinguish containment, recognition, trust, and voluntary cooperation. A refusal or departure remains consequential; respect individual communication and boundaries.'],
 [/\b(?:feed|rest|train|practice|groom|care|heal|injury|fatigue|evolve|growth|skill)\b/i,'Use individual biology, current energy, injuries, willingness, skill, recovery opportunity and established costs. Do not equate rest with wound healing or a form change with a reset.'],
 [/\b(?:team|reserve|travel|location|scout|companion|roster)\b/i,'Distinguish membership from actual presence; absent or reserved companions do not teleport. Give only the relevant participants initiative.'],
 [/\b(?:battle|fight|command|attack|defend|retreat|boss)\b/i,'Resolve battles through the setting’s actual combat owner, creature capabilities, terrain, condition, motives and signals; no duplicate damage or automatic recruitment.'],
 [/\b(?:wild|habitat|species|track|rival|legendary|ecology|rare|law|league|quest)\b/i,'Use observable clues, habitat, ecology, institutions, independent rivals and lasting effects. Do not invent species or universal capture rules.']
 ];
 function text(x){if(typeof x==='string')return x;if(!x||typeof x!=='object'||Array.isArray(x))return '';const f=[x.content,x.message,x.text,x.mes,x.body].filter(v=>v!==undefined&&v!==null);return f.length&&f.every(v=>typeof v==='string'&&v===f[0])?f[0]:'';}
 function role(x){if(!x||typeof x!=='object'||Array.isArray(x))return 0;const rs=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_system===true||x.isSystem===true||x.is_assistant===true||x.isAssistant===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||rs.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||rs.some(v=>['user','human','player'].includes(v))?1:0;}
 function cue(raw,history=[]){if(!raw||abstract.test(raw)||/^(?:!mt|!game |!tamer-step |\/tamer )/.test(raw))return '';const now=raw.slice(0,6000),recent=history.slice(-2).map(text).join(' ').slice(-6000);if(!strong.test(now)&&!(strong.test(recent)&&action.test(now)))return '';return [core,...topics.filter(([re])=>re.test(now)).slice(0,2).map(([,s])=>s)].join(' ');}
 return {text,role,cue};
})();

// Optional care/training regimen. No dependence on host time, random rolls or inferred assent.
const TamerRegimen=(()=>{
 const CAP=200,MAXSEQ=1000000,MAXPOOL=9999;
 const id=s=>typeof s==='string'&&/^[a-z][a-z0-9]{0,3}$/.test(s);
 const num=(s,min,max)=>typeof s==='string'&&/^(0|[1-9][0-9]*)$/.test(s)&&Number.isSafeInteger(Number(s))&&Number(s)>=min&&Number(s)<=max?Number(s):null;
 const place=s=>s==='a'||s==='r'||s==='x';
 const active=s=>s.members.filter(a=>a.place==='a').length;
 const enc=s=>'mt2|'+[s.seq,s.pool,s.cap].join(',')+s.members.map(a=>';'+[a.id,a.place,a.energy,a.max,a.skill,a.level,a.cost,a.gain,a.careCost,a.careGain,a.restRate,a.form,a.target,a.threshold,a.blocked].join('~')).join('');
 function read(c){
  if(typeof c!=='string'||c.length>CAP||!/^mt2\|[a-z0-9,;~\-]+$/.test(c))return null;
  const [head,...rows]=c.slice(4).split(';'),h=head.split(',');if(h.length!==3||rows.length>3)return null;
  const seq=num(h[0],1,MAXSEQ),pool=num(h[1],0,MAXPOOL),cap=num(h[2],1,3);if([seq,pool,cap].includes(null))return null;
  const members=[];for(const row of rows){const p=row.split('~');if(p.length!==15)return null;
   const [key,pl,e,m,skill,l,co,g,cc,cg,rr,form,target,t,b]=p;
   const max=num(m,1,100),energy=num(e,0,max??-1),level=num(l,0,100),cost=num(co,1,max??-1),gain=num(g,1,100),careCost=num(cc,1,99),careGain=num(cg,1,max??-1),restRate=num(rr,1,max??-1),threshold=num(t,0,100),blocked=num(b,0,1);
   if(!id(key)||members.some(a=>a.id===key)||!place(pl)||!id(skill)||!id(form)||!(target==='-'&&threshold===0||id(target)&&target!==form&&threshold!==null)||[max,energy,level,cost,gain,careCost,careGain,restRate,threshold,blocked].includes(null))return null;
   members.push({id:key,place:pl,energy,max,skill,level,cost,gain,careCost,careGain,restRate,form,target,threshold,blocked});
  }const s={seq,pool,cap,members};return active(s)<=cap&&enc(s)===c?s:null;
 }
 function view(s,key){if(!s)return 'No selected care regimen.';const members=key?s.members.filter(a=>a.id===key):s.members;return `Care units ${s.pool}; active ${active(s)}/${s.cap}; `+members.map(a=>`${a.id} ${a.place==='a'?'active':a.place==='r'?'reserve':'released'} E${a.energy}/${a.max} ${a.skill}:${a.level} ${a.form}${a.blocked?' restricted':''}`).join('; ');}
 function command(c,raw){
  const no=report=>({changed:false,capsule:c,report});if(typeof raw!=='string'||raw.length>214||/[\r\n]/.test(raw))return no('Invalid regimen request.');
  if(raw.startsWith('!mt2 restore ')){const checkpoint=raw.slice(13);return c===''&&read(checkpoint)?{changed:true,capsule:checkpoint,report:'Explicit checkpoint restored. No new event inferred.'}:no('Recovery requires an empty owner and a valid checkpoint.');}
  if(raw.length>200||!/^!mt2 [a-z0-9 -]+$/.test(raw))return no('Invalid regimen request.');
  const t=raw.split(' ');if(t.some(x=>x===''))return no('Invalid spacing.');
  const s0=c===''?null:read(c);if(c!==''&&!s0)return no('Unrecognized checkpoint retained.');
  if(t[1]==='status'&&(t.length===2||t.length===3&&id(t[2])))return no(view(s0,t[2]));
  const seq=num(t[1],1,MAXSEQ),op=t[2],a=t.slice(3);
  if(seq===null||seq!==(s0?s0.seq+1:1))return no('Stale or nonconsecutive event.');
  let s=s0,report='';
  if(op==='start'){const cap=num(a[0],1,3),pool=num(a[1],0,MAXPOOL);if(s||a.length!==2||cap===null||pool===null)return no('Invalid start or checkpoint already selected.');s={seq,pool,cap,members:[]};report='Regimen selected; units '+pool+'; active cap '+cap+'.';}
  else{
   if(!s)return no('Select a regimen deliberately first.');
   if(op==='reset'&&a.length===1&&a[0]==='confirm')return {changed:true,capsule:'',report:'Regimen explicitly cleared; established story facts remain.'};
   if(a.at(-1)!=='confirmed')return no('A completed, agreed event is required.');
   const p=a.slice(0,-1),member=s.members.find(x=>x.id===p[0]);
   if(op==='add'){
    if(p.length!==14||s.members.length>=3||member||!id(p[0])||!['a','r'].includes(p[1])||p[1]==='a'&&active(s)>=s.cap)return no('Invalid registration or team capacity.');
    const [key,pl,max,en,skill,level,cost,gain,careCost,careGain,restRate,form,target,threshold]=p;
    const row=[key,pl,en,max,skill,level,cost,gain,careCost,careGain,restRate,form,target,threshold,'0'].join('~');const q=read('mt2|'+[seq,s.pool,s.cap].join(',')+';'+row);if(!q)return no('Invalid authored care or training profile.');
    s.members.push(q.members[0]);report='Registered '+key+' as '+(pl==='a'?'active':'reserve')+'; no new recruitment or assent inferred.';
   }else if(op==='stock'){
    const units=num(p[0],1,MAXPOOL);if(p.length!==1||units===null||s.pool+units>MAXPOOL)return no('Invalid acquired care units.');s.pool+=units;report='Care units '+s.pool+'.';
   }else{
    if(!member)return no('Unknown creature.');const m=member;
    if(op==='return'){
     if(p.length!==2||m.place!=='x'||!['a','r'].includes(p[1])||p[1]==='a'&&active(s)>=s.cap)return no('Return requires a released individual, placement and free capacity.');m.place=p[1];
    }else{
     if(m.place==='x')return no('Released creature is not in this regimen.');
     if(op==='team'){if(p.length!==2||!['a','r'].includes(p[1])||p[1]===m.place||p[1]==='a'&&active(s)>=s.cap)return no('Invalid team transfer or capacity.');m.place=p[1];}
     else if(op==='release'){if(p.length!==1)return no('Invalid release.');m.place='x';}
     else if(op==='condition'){if(p.length!==2||!['blocked','clear'].includes(p[1]))return no('Declare the observed training restriction.');m.blocked=p[1]==='blocked'?1:0;}
     else if(op==='train'){if(p.length!==2||p[1]!==m.skill||m.blocked||m.energy<m.cost)return no('Skill, condition or energy prevents confirmed training.');m.energy-=m.cost;m.level=Math.min(100,m.level+m.gain);}
     else if(op==='rest'){const periods=num(p[1],1,99);if(p.length!==2||periods===null||m.energy===m.max)return no('Invalid or unnecessary confirmed rest.');m.energy=Math.min(m.max,m.energy+periods*m.restRate);}
     else if(op==='care'){if(p.length!==1||m.energy===m.max||s.pool<m.careCost)return no('Insufficient care units or no energy deficit.');s.pool-=m.careCost;m.energy=Math.min(m.max,m.energy+m.careGain);}
     else if(op==='evolve'){if(p.length!==1||m.target==='-'||m.blocked||m.level<m.threshold)return no('Authored evolution prerequisites not met.');m.form=m.target;m.target='-';m.threshold=0;}
     else return no('Unknown regimen operation.');
    }
    report=view(s,m.id)+'. Confirmed event only; no other condition, bond or location inferred.';
   }
  }
  s.seq=seq;const next=enc(s);if(!read(next))return no('Checkpoint capacity or validation failed; prior state retained.');return {changed:true,capsule:next,report};
 }
 function natural(c,raw){const s=read(c);if(!s||typeof raw!=='string'||raw.length>200)return '';let m=raw.match(/^([a-z][a-z0-9]{0,3}) completed the agreed practice of ([a-z][a-z0-9]{0,3})\.$/);if(m)return `!mt2 ${s.seq+1} train ${m[1]} ${m[2]} confirmed`;
  m=raw.match(/^([a-z][a-z0-9]{0,3}) completed ([1-9][0-9]?) agreed care periods of rest\.$/);if(m)return `!mt2 ${s.seq+1} rest ${m[1]} ${m[2]} confirmed`;
  m=raw.match(/^([a-z][a-z0-9]{0,3}) completed the agreed care\.$/);return m?`!mt2 ${s.seq+1} care ${m[1]} confirmed`:'';}
 return {read,view,command,natural};
})();

// Historical director ledger, preserving genre features. No franchise-specific canon.
function runHistoricalTamer(previous,message,turn){
 "use strict";
 const declared=true;
  const clean=(v,n=132)=>String(v??'').replace(/[\r\n\[\]{}<>|`\\\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
  const validName=s=>/^[\p{L}][\p{L}\p{N} _.'-]{0,42}$/u.test(s)&& !/\b(?:player|protagonist|narrator|user|you|myself)\b|\{\{/iu.test(s) && !['constructor','__proto__','prototype'].includes(s.toLowerCase());
  const key=v=>clean(v,44).toLocaleLowerCase('en');
  const proof=v=>clean(v,145);
  const documented=v=>proof(v).length>=8;
  const ident=v=>clean(v,45).toLowerCase().replace(/ +/g,'_');
  const identOK=v=>/^[a-z][a-z0-9_-]{1,43}$/.test(ident(v))&&!['constructor','__proto__','prototype','user','player'].includes(ident(v));
  const allowed={
    trust:['unknown','wary','cautious','growing','steady','high','broken'],
    loyalty:['unknown','none','conditional','steady','high','conflicted'],
    affection:['unknown','distant','neutral','fond','close'],
    discipline:['unknown','untrained','learning','reliable','high','confused'],
    confidence:['unknown','timid','shaken','steady','high'],
    fatigue:['unknown','rested','tired','exhausted'],
    instinct:['unknown','calm','alert','triggered','overwhelmed'],
    health:['unknown','healthy','injured','critical','recovering']
  };
  const speciesFields=['habitat','diet','cognition','communication','size','ability','weakness','care','growth','rarity','ecology','legal','body','temperament','social','element','danger','capture','utility','bond_trigger','culture'];
  const creatureFields=['role','want','fear','communication','care','growth','evolution_trigger','evolution_effect','trauma','bond','ethics','appearance','age','origin','preferences','stressors','bond_style','combat_style','growth_path','return_handle'];
  const tamerFields=['philosophy','method','goal','signature','weakness','ethical_line','institution','reputation','signature_partner','strength','return_handle','growth_direction'];
  const worldFields=['region','institution','league','expedition','habitat','scarcity','law','rarity','culture','technology','settlement','sanctuary','military','ecology'];
  const kinds=['sapient','animal','alien','unknown'];
  const consentScopes=['recruit','evolve','battle','relocate'];
  const methods=['capture','bond','pact','respect','rescue','negotiation'];
  const statuses=['attempted','refused','contained','joined','departed'];
  const placements=['active','reserve','away','missing','released'];
  const skillStates=['practicing','reliable','mastered','refused'];
  const careTypes=['feed','rest','heal','groom','habitat','recharge','socialize'];
  const battleTypes=['pressure','wound','win','loss','retreat','peace','stop'];
  const encounterTypes=['clue','sighting','contact','outcome'];
  const blank=()=>({v:'0.14.0',on:declared,species:Object.create(null),creatures:Object.create(null),tamers:Object.create(null),world:Object.create(null),encounters:[],rivals:Object.create(null),majors:Object.create(null),events:Object.create(null),quests:Object.create(null),consequences:Object.create(null),last:null});
  const newCreature=(name,species,cognition)=>({name,species,cognition,stage:'wild',recruitment:'none',roster:'none',location:'unknown',form:'baseline',assent:{recruit:'unknown',evolve:'unknown',battle:'unknown',relocate:'unknown'},metrics:Object.create(null),notes:Object.create(null),skills:Object.create(null),promises:Object.create(null),relations:[],sessions:[],evolution:'none',care:[],lastBattle:'',history:[]});
  let state=blank();
  const own=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k);
  // Previous scenario state is untrusted data: sanitize, bound, and never execute it.
  if(previous!==null){
    try{
      const p=previous;if(!p||typeof p!=='object'||Array.isArray(p)||p.v!=='0.14.0')return;
      if(p&&typeof p==='object'&&!Array.isArray(p)){
        if(typeof p.on==='boolean')state.on=p.on;
        if(p.species&&typeof p.species==='object'&&!Array.isArray(p.species))for(const x of Object.values(p.species).slice(0,24)){
          const n=clean(x?.name,44);if(!validName(n))continue;const q={name:n};
          for(const k of speciesFields)if(typeof x[k]==='string')q[k]=clean(x[k],135);
          state.species[key(n)]=q;
        }
        if(p.creatures&&typeof p.creatures==='object'&&!Array.isArray(p.creatures))for(const x of Object.values(p.creatures).slice(0,16)){
          const n=clean(x?.name,44),sp=clean(x?.species,44);if(!validName(n)||!validName(sp)||!kinds.includes(x.cognition))continue;
          const q=newCreature(n,sp,x.cognition);
          if(['wild','seen','contained','partner','free','departed'].includes(x.stage))q.stage=x.stage;
          if(methods.includes(x.recruitment))q.recruitment=x.recruitment;
          if(['none',...placements].includes(x.roster))q.roster=x.roster;
          if(typeof x.location==='string')q.location=clean(x.location,80);
          if(typeof x.form==='string')q.form=clean(x.form,80)||'baseline';
          for(const k of consentScopes)if(['yes','no','unknown'].includes(x.assent?.[k]))q.assent[k]=x.assent[k];
          for(const [k,values] of Object.entries(allowed))if(values.includes(x.metrics?.[k]))q.metrics[k]=x.metrics[k];
          for(const k of creatureFields)if(typeof x.notes?.[k]==='string')q.notes[k]=clean(x.notes[k],135);
          if(x.skills&&typeof x.skills==='object'&&!Array.isArray(x.skills))for(const [k,v] of Object.entries(x.skills).slice(0,8))if(k.length<=44&&skillStates.includes(v))q.skills[clean(k,44)]=v;
          if(['none','ready','declined','complete'].includes(x.evolution))q.evolution=x.evolution;
          if(battleTypes.includes(x.lastBattle))q.lastBattle=x.lastBattle;
          if(Array.isArray(x.care))q.care=x.care.filter(e=>e&&careTypes.includes(e.type)).slice(-4).map(e=>({type:e.type,detail:proof(e.detail)}));
          if(Array.isArray(x.history))q.history=x.history.filter(e=>e&&typeof e.kind==='string').slice(-6).map(e=>({kind:clean(e.kind,32),detail:proof(e.detail)}));
          if(x.promises&&typeof x.promises==='object'&&!Array.isArray(x.promises))for(const [pid,v] of Object.entries(x.promises).slice(0,10))if(identOK(pid)&&['offered','accepted','fulfilled','broken','released'].includes(v?.status)&&typeof v?.terms==='string')q.promises[pid]={status:v.status,terms:proof(v.terms),evidence:proof(v.evidence)};
          if(Array.isArray(x.relations))q.relations=x.relations.filter(v=>v&&validName(v.with)&&['sibling','ally','rival','mentor','kin','tense','conflicted','neutral','protective'].includes(v.kind)).slice(-8).map(v=>({with:key(v.with),kind:v.kind,evidence:proof(v.evidence)}));
          if(Array.isArray(x.sessions))q.sessions=x.sessions.filter(v=>v&&typeof v.method==='string').slice(-5).map(v=>({method:proof(v.method),benefit:proof(v.benefit),cost:proof(v.cost),evidence:proof(v.evidence)}));
          state.creatures[key(n)]=q;
        }
        if(p.tamers&&typeof p.tamers==='object'&&!Array.isArray(p.tamers))for(const x of Object.values(p.tamers).slice(0,10)){
          const n=clean(x?.name,44);if(!validName(n))continue;const q={name:n};
          for(const k of tamerFields)if(typeof x[k]==='string')q[k]=clean(x[k],145);
          state.tamers[key(n)]=q;
        }
        for(const k of worldFields)if(typeof p.world?.[k]==='string')state.world[k]=clean(p.world[k],155);
        if(Array.isArray(p.encounters))state.encounters=p.encounters.filter(e=>e&&encounterTypes.includes(e.kind)&&typeof e.subject==='string').slice(-24).map(e=>({subject:clean(e.subject,70),kind:e.kind,detail:proof(e.detail)}));
        if(p.rivals&&typeof p.rivals==='object'&&!Array.isArray(p.rivals))for(const [k,list] of Object.entries(p.rivals).slice(0,10))if(own(state.tamers,k)&&Array.isArray(list))state.rivals[k]=list.filter(x=>['recruit','train','change','win','loss','ally','betray','help','retreat','other'].includes(x?.kind)).slice(-6).map(x=>({kind:x.kind,fact:proof(x.fact)}));
        if(p.majors&&typeof p.majors==='object'&&!Array.isArray(p.majors))for(const [k,v] of Object.entries(p.majors).slice(0,12))if(own(state.creatures,k)&&['boss','legendary'].includes(v?.role))state.majors[k]={role:v.role,stage:['clue','contact','resolved'].includes(v.stage)?v.stage:'clue',fact:proof(v.fact)};
        if(p.events&&typeof p.events==='object'&&!Array.isArray(p.events))for(const [k,v] of Object.entries(p.events).slice(0,20))if(identOK(k)&&['ecology','legal','public','rare','migration','institution','habitat','conflict','boss','legendary'].includes(v?.kind))state.events[k]={kind:v.kind,fact:proof(v.fact),evidence:proof(v.evidence)};
        if(p.quests&&typeof p.quests==='object'&&!Array.isArray(p.quests))for(const [k,v] of Object.entries(p.quests).slice(0,16))if(identOK(k)&&['open','done','failed'].includes(v?.status))state.quests[k]={status:v.status,evidence:proof(v.evidence)};
        if(p.consequences&&typeof p.consequences==='object'&&!Array.isArray(p.consequences))for(const [k,v] of Object.entries(p.consequences).slice(0,18))if(identOK(k)&&typeof v==='string')state.consequences[k]=proof(v);
        if(p.last&&Number.isSafeInteger(p.last.turn)&&typeof p.last.cmd==='string')state.last={turn:p.last.turn,cmd:p.last.cmd.slice(0,480),notice:clean(p.last.notice,150)};
      }
    }catch(_){return; /* Do not discard malformed prior state. */}
  }
  const m=/^\/tamer\s+(on|off|reset|status|species|add|creature|consent|recruit|roster|train|establish|evolve|care|battle|encounter|tamer|world|promise|relation|session|form|location|rival|major|event|quest|consequence)(?:\s*(?:\|\s*|\s+)(.*))?$/i.exec(message);
  let notice='';
  const args=m?String(m[2]??'').split('|').map(s=>s.trim()):[];
  const npc=v=>state.creatures[key(v)]||null;
  const record=(c,kind,detail)=>{c.history.push({kind,detail:proof(detail)});c.history=c.history.slice(-6);};
  const validEntry=(n,detail)=>validName(n)&&documented(detail);
  if(m&&state.last&&turn<=state.last.turn&&!(turn===state.last.turn&&state.last.cmd===message))return;
  if(m&&turn>=0&&state.last?.turn===turn&&state.last?.cmd===message){notice=state.last.notice;}
  else if(m){
    const action=m[1].toLowerCase(), name=clean(args[0],44),c=npc(name);
    if(['on','off','reset'].includes(action)&&(args.length!==1||args[0]!==''))return;
    if(!state.on&&!['on','off','reset'].includes(action)&&!(action==='status'&&args.length===1&&args[0]===''))return;
    if(action==='on'){state.on=true;notice='Monster Tamer engine enabled. No recruitment, scene action, or relationship is inferred.';}
    else if(action==='off'){state.on=false;notice='Monster Tamer guidance disabled; confirmed records retained.';}
    else if(action==='reset'){state=blank();state.on=false;notice='Only this engine’s state cleared.';}
    else if(action==='status'){
      if(args.length===1&&args[0]==='')notice=`Creatures ${Object.keys(state.creatures).length}; species ${Object.keys(state.species).length}; encounters ${state.encounters.length}.`;
      else{
        const metric=String(args[1]??'').toLowerCase(),value=String(args[2]??'').toLowerCase(),e=proof(args[3]);
        if(args.length!==4||!c||!own(allowed,metric)||!allowed[metric].includes(value)||!documented(e))notice='Qualitative creature state requires known NPC, allowed label and confirmed evidence.';
        else{c.metrics[metric]=value;record(c,'status:'+metric,e);notice='Creature '+c.name+' '+metric+'='+value+'. Other axes stay independent; no numeric mechanics invented.';}
      }
    }
    else if(action==='species'){
      const field=String(args[1]??'').toLowerCase(),value=proof(args[2]);
      if(args.length!==3||!validName(name)||!speciesFields.includes(field)||!documented(value))notice='Species field and grounded canon required.';
      else if(!own(state.species,key(name))&&Object.keys(state.species).length>=24)notice='Species index full.';
      else{const obj=state.species[key(name)]||{name};obj[field]=value;state.species[key(name)]=obj;notice='Species canon recorded: '+name+'. A species tendency never overrides an individual.';}
    }
    else if(action==='add'){
      const sp=clean(args[1],44),level=String(args[2]??'').toLowerCase();
      if(args.length!==3||!validName(name)||!validName(sp)||!kinds.includes(level))notice='Register a named creature with species and cognition: sapient/animal/alien/unknown.';
      else if(c)notice='Creature already exists; no silent reset.';
      else if(Object.keys(state.creatures).length>=16)notice='Creature registry full.';
      else{state.creatures[key(name)]=newCreature(name,sp,level);notice='Creature registered: '+name+'. No capture, partnership, loyalty, abilities or communication presumed.';}
    }
    else if(action==='creature'){
      const field=String(args[1]??'').toLowerCase(),value=proof(args[2]);
      if(args.length!==3||!c||!creatureFields.includes(field)||!documented(value))notice='Registered creature, valid fact type, and explicit evidence required.';
      else{c.notes[field]=value;notice='Individual characteristic documented for '+c.name+'; species baseline remains separate.';}
    }
    else if(action==='consent'){
      const scope=String(args[1]??'').toLowerCase(),value=String(args[2]??'').toLowerCase(),e=proof(args[3]);
      if(args.length!==4||!c||!consentScopes.includes(scope)||!['yes','no','unknown'].includes(value)||!documented(e))notice='Explicit creature assent and observed evidence required; never infer from confinement or affinity.';
      else{c.assent[scope]=value;record(c,'assent:'+scope,value+' — '+e);notice='Creature '+scope+' assent recorded: '+value+'. This does not grant player consent.';}
    }
    else if(action==='recruit'){
      const method=String(args[1]??'').toLowerCase(),result=String(args[2]??'').toLowerCase(),e=proof(args[3]);
      if(args.length!==4||!c||!methods.includes(method)||!statuses.includes(result)||!documented(e))notice='Recruitment requires known creature, method, outcome and established evidence.';
      else if(result==='contained'&&method!=='capture')notice='Physical containment must follow the world’s actual capture mechanism, not a pact or rescued bond.';
      else if(result==='joined'&&c.cognition==='sapient'&&c.assent.recruit!=='yes')notice='Sapient partner did not explicitly assent. Containment or affection never implies recruitment.';
      else if(result==='joined'&&c.cognition==='unknown')notice='Cognition unknown: establish partner understanding before assuming a voluntary pact.';
      else if(result==='contained'&&['partner','departed'].includes(c.stage))notice='Cannot silently overwrite existing partnership or departure with containment.';
      else{
        c.recruitment=method;
        if(result==='contained')c.stage='contained';
        else if(result==='joined')c.stage='partner';
        else if(result==='departed'){c.stage='departed';c.roster='released';c.assent.recruit='unknown';c.assent.relocate='unknown';c.assent.battle='unknown';c.assent.evolve='unknown';}
        else if(result==='refused'){c.stage=c.stage==='partner'?'partner':'seen';c.assent.recruit='no';}
        else if(c.stage==='wild')c.stage='seen';
        record(c,'recruit:'+result,e);
        notice=`Recruitment ${method}/${result} recorded for ${c.name}; capture never guarantees obedience.`;
      }
    }
    else if(action==='roster'){
      const place=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||!c||!placements.includes(place)||!documented(e))notice='Placement requires established reason and an existing creature.';
      else if(['active','reserve'].includes(place)&&c.stage!=='partner')notice='Only an established partner can enter a cooperative team; capture is not loyalty.';
      else if(c.cognition==='sapient'&&['active','reserve'].includes(place)&&c.assent.relocate!=='yes')notice='Sapient creature has not agreed to team placement or relocation.';
      else{
        c.roster=place;if(place==='released'){c.stage='free';for(const k of consentScopes)c.assent[k]='unknown';}
        record(c,'roster:'+place,e);
        notice='Roster placement recorded for '+c.name+'; no independent decision or travel was inferred.';
      }
    }
    else if(action==='train'||action==='establish'){
      const skill=clean(args[1],44).toLowerCase(),value=String(args[2]??'').toLowerCase(),e=proof(args[3]);
      const prior=c?.skills?.[skill];
      if(args.length!==4||!c||!skill||skill.length<3||!skillStates.includes(value)||!documented(e))notice='Training requires creature, named skill, stage and confirmed practice.';
      else if(!own(c.skills,skill)&&Object.keys(c.skills).length>=8)notice='Skill capacity reached.';
      else if(action==='train'&&value!=='refused'&&(c.metrics.fatigue==='exhausted'||c.metrics.health==='critical'))notice='Overtraining safety: exhausted or critically injured creature cannot record new training progress without a separate recovery event.';
      else if(action==='train'&&value!=='refused' && !((!prior||prior==='refused')&&value==='practicing'||prior==='practicing'&&value==='reliable'||prior==='reliable'&&value==='mastered'))notice='Stage jump rejected; use establish only for documented prior canon.';
      else{c.skills[skill]=value;record(c,action+':'+skill,e);notice='Skill '+skill+'='+value+' for '+c.name+'. No instant universal mastery or level gain.';}
    }
    else if(action==='evolve'){
      const value=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||!c||!['ready','declined','complete'].includes(value)||!documented(e))notice='Evolution stage and observed trigger evidence required.';
      else if(value==='ready'&&!c.notes.evolution_trigger)notice='Evolution trigger not declared in creature canon.';
      else if(value==='complete'&&c.evolution!=='ready')notice='Evolution not established as ready; no automatic power-up.';
      else if(value==='complete'&&c.cognition==='sapient'&&c.assent.evolve!=='yes')notice='Sapient creature has not agreed to transformation.';
      else{c.evolution=value;record(c,'evolution:'+value,e);notice='Evolution '+value+' for '+c.name+'; memories, identity, needs and injuries are not erased.';}
    }
    else if(action==='care'){
      const what=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||!c||!careTypes.includes(what)||!documented(e))notice='Care requires type and observed action.';
      else if(c.care.some(x=>x.type===what&&x.detail===e))notice='Identical care record already retained.';
      else if(c.care.length>=4)notice='Care registry full; retain confirmed observations and consolidate explicitly.';
      else{c.care.push({type:what,detail:e});record(c,'care:'+what,e);notice='Care recorded. Health, fatigue and bond change only after a separately confirmed outcome.';}
    }
    else if(action==='battle'){
      const outcome=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||!c||!battleTypes.includes(outcome)||!documented(e))notice='Battle event requires observed outcome; no automatic win or hit points.';
      else if(c.cognition==='sapient'&&c.assent.battle==='no'&&['win','loss'].includes(outcome))notice='Sapient refusal to battle is recorded; do not infer cooperation.';
      else{c.lastBattle=outcome;record(c,'battle:'+outcome,e);notice='Tactical result recorded; injury, fatigue and ecological effects must be established separately.';}
    }
    else if(action==='encounter'){
      const what=clean(args[0],70),kind=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||what.length<3||!encounterTypes.includes(kind)||!documented(e))notice='Encounter requires named subject, observation type and confirmed clue.';
      else if(state.encounters.some(x=>x.subject===what&&x.kind===kind&&x.detail===e))notice='Identical encounter observation already recorded.';
      else if(state.encounters.length>=24)notice='Encounter registry full; retain established observations and consolidate explicitly.';
      else{state.encounters.push({subject:what,kind,detail:e});notice='Encounter evidence recorded. No automatic battle, discovery, or capture.';}
    }
    else if(action==='tamer'){
      const field=String(args[1]??'').toLowerCase(),value=proof(args[2]);
      if(args.length!==3||!validName(name)||!tamerFields.includes(field)||!documented(value))notice='NPC tamer needs name, philosophy or practical profile field, and canon.';
      else if(!own(state.tamers,key(name))&&Object.keys(state.tamers).length>=10)notice='NPC tamer registry full.';
      else{const t=state.tamers[key(name)]||{name};t[field]=value;state.tamers[key(name)]=t;notice='NPC tamer profile documented; no relationship or moral judgement imposed.';}
    }
    else if(action==='promise'){
      const pid=ident(args[1]),status=String(args[2]??'').toLowerCase(),terms=proof(args[3]),e=proof(args[4]),prev=c?.promises?.[pid];
      const transitions={offered:['accepted','released'],accepted:['fulfilled','broken','released'],fulfilled:[],broken:[],released:[]};
      if(args.length!==5||!c||!identOK(pid)||!['offered','accepted','fulfilled','broken','released'].includes(status)||!documented(terms)||!documented(e))notice='Promise requires named creature, ID, stage, exact terms, and witnessed evidence.';
      else if(!prev&&status!=='offered')notice='A promise must be proposed before it can be accepted or fulfilled.';
      else if(!prev&&Object.keys(c.promises).length>=10)notice='Promise registry full.';
      else if(prev&&prev.terms!==terms)notice='Promise terms cannot change silently; negotiate a new agreement ID.';
      else if(prev&&!transitions[prev.status]?.includes(status))notice='Invalid promise transition; no retroactive agreement or erased breach.';
      else{c.promises[pid]={status,terms,evidence:e};record(c,'promise:'+status,pid+' '+e);notice='Promise '+pid+' now '+status+'; consequences require observed events.';}
    }
    else if(action==='relation'){
      const other=npc(args[1]),kind=String(args[2]??'').toLowerCase(),e=proof(args[3]);
      if(args.length!==4||!c||!other||c===other||!['sibling','ally','rival','mentor','kin','tense','conflicted','neutral','protective'].includes(kind)||!documented(e))notice='Team bond needs two different registered creatures, relation label and witnessed behavior.';
      else if(!c.relations.some(x=>x.with===key(other.name)&&x.kind===kind)&&c.relations.length>=8)notice='Relationship record full; consolidate explicitly before adding another.';
      else{const prior=c.relations.find(x=>x.with===key(other.name)&&x.kind===kind);if(prior)prior.evidence=e;else c.relations.push({with:key(other.name),kind,evidence:e});notice='Relationship observed for '+c.name+' toward '+other.name+'; other creature remains independent.';}
    }
    else if(action==='session'){
      const method=proof(args[1]),benefit=proof(args[2]),cost=proof(args[3]),e=proof(args[4]);
      if(args.length!==5||!c||!documented(method)||!documented(benefit)||!documented(cost)||!documented(e))notice='Training session needs method, intended benefit, cost, and confirmed participation.';
      else if(c.metrics.fatigue==='exhausted'||c.metrics.health==='critical')notice='Unsafe overtraining: only observed rest/recovery may clear exhaustion or critical injury.';
      else if(c.sessions.some(x=>x.method===method&&x.benefit===benefit&&x.cost===cost&&x.evidence===e))notice='Identical session already retained.';
      else if(c.sessions.length>=5)notice='Training session registry full; retain confirmed records and consolidate explicitly.';
      else{c.sessions.push({method,benefit,cost,evidence:e});record(c,'session',e);notice='Observed training method and cost recorded. No automatic skill level, morale or fitness boost.';}
    }
    else if(action==='form'){
      const newForm=clean(args[1],80),e=proof(args[2]);
      if(args.length!==3||!c||newForm.length<2||!documented(e))notice='Form change needs known creature, named established body and evidence.';
      else if(c.evolution!=='complete')notice='Form change requires established completed evolution; retain preexisting form until then.';
      else if(c.cognition==='sapient'&&c.assent.evolve!=='yes')notice='Sapient creature refused or did not approve this evolution.';
      else{c.form=newForm;record(c,'form',e);notice='Form recorded as '+newForm+'; history, identity and wounds retained.';}
    }
    else if(action==='location'){
      const location=proof(args[1]),e=proof(args[2]);
      if(args.length!==3||!c||!location||!documented(e))notice='Location needs known creature and explicit observed travel.';
      else if(c.cognition==='sapient'&&c.assent.relocate!=='yes')notice='Sapient creature has not given explicit relocation assent.';
      else{c.location=location;record(c,'location',e);notice='Location recorded; no teleport of absent teammates.';}
    }
    else if(action==='rival'){
      const kind=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||!own(state.tamers,key(name))||!['recruit','train','change','win','loss','ally','betray','help','retreat','other'].includes(kind)||!documented(e))notice='Rival progress needs known NPC tamer, type and witnessed independent change.';
      else if((state.rivals[key(name)]||[]).some(x=>x.kind===kind&&x.fact===e))notice='Identical rival development already recorded.';
      else if((state.rivals[key(name)]||[]).length>=6)notice='Rival registry full; retain established developments and consolidate explicitly.';
      else{const k=key(name);if(!own(state.rivals,k))state.rivals[k]=[];state.rivals[k].push({kind,fact:e});notice='Independent NPC progression recorded; do not reset rival after a battle.';}
    }
    else if(action==='major'){
      const role=String(args[1]??'').toLowerCase(),stage=String(args[2]??'').toLowerCase(),e=proof(args[3]);
      if(args.length!==4||!c||!['boss','legendary'].includes(role)||!['clue','contact','resolved'].includes(stage)||!documented(e))notice='Major creature requires registered being, rarity/boss role, phase and supporting evidence.';
      else if(own(state.majors,key(name))&&state.majors[key(name)].role!==role)notice='Major role cannot be swapped automatically.';
      else if(stage==='resolved'&&state.majors[key(name)]?.stage!=='contact')notice='No final outcome before established contact.';
      else{state.majors[key(name)]={role,stage,fact:e};notice='Major '+role+' '+stage+' recorded; no compulsory capture or automatic combat.';}
    }
    else if(action==='event'){
      const eid=ident(name),kind=String(args[1]??'').toLowerCase(),fact=proof(args[2]),e=proof(args[3]);
      if(args.length!==4||!identOK(eid)||!['ecology','legal','public','rare','migration','institution','habitat','conflict','boss','legendary'].includes(kind)||!documented(fact)||!documented(e))notice='Event requires ID, type, established world fact, and evidence.';
      else if(!own(state.events,eid)&&Object.keys(state.events).length>=20)notice='World event registry full.';
      else{state.events[eid]={kind,fact,evidence:e};notice='World event saved without adding new species or automatic NPC reactions.';}
    }
    else if(action==='quest'){
      const qid=ident(name),status=String(args[1]??'').toLowerCase(),e=proof(args[2]);
      if(args.length!==3||!identOK(qid)||!['open','done','failed'].includes(status)||!documented(e))notice='Quest needs ID, status, and concrete evidence.';
      else if(!own(state.quests,qid)&&status!=='open')notice='Quest must be established before resolution.';
      else if(!own(state.quests,qid)&&Object.keys(state.quests).length>=16)notice='Quest registry full.';
      else if(own(state.quests,qid)&&state.quests[qid].status!=='open')notice='Resolved quest cannot silently reopen or change outcome; use a new quest ID for a distinct event.';
      else{state.quests[qid]={status,evidence:e};notice='Quest '+qid+' now '+status+' by observed events.';}
    }
    else if(action==='consequence'){
      const eid=ident(name),e=proof(args[1]);
      if(args.length!==2||!identOK(eid)||!documented(e))notice='World consequence needs stable ID and witnessed effect.';
      else if(!own(state.consequences,eid)&&Object.keys(state.consequences).length>=18)notice='World consequence registry full.';
      else{state.consequences[eid]=e;notice='Lasting world consequence recorded, no auto-change of public opinion.';}
    }
    else if(action==='world'){
      const field=String(args[0]??'').toLowerCase(),value=proof(args[1]);
      if(args.length!==2||!worldFields.includes(field)||!documented(value))notice='World fact requires a supported field and specific canon.';
      else{state.world[field]=value;notice='World-specific rule recorded; no franchise conventions invented.';}
    }
    if(turn>=0)state.last={turn,cmd:message,notice};
  }
  if(!m&&!state.on&&previous===null)return;
  const cues=[`Monster Tamer / Creature Bonding engine ${state.on?'ON':'OFF'}; generic setting-neutral framework.`,
    'Everything listed as established is director-declared. The player alone chooses their speech, thoughts, emotions, voluntary movement and commands; never infer cooperation or consent.',
    'Capture/device recognition, obedience, affection, loyalty, trust, contract terms and free agreement are DIFFERENT. A creature can refuse, leave, recover, learn or change without being an inventory item.',
    'Non-sapient or animal-like creatures are never sexualized. Sapience never grants presumed romance, ownership, or consent.'];
  if(state.on){
    const query=message.toLocaleLowerCase('en'), creatures=Object.values(state.creatures), matched=creatures.filter(x=>query.includes(x.name.toLocaleLowerCase('en')));
    const shown=(matched.length?matched:creatures.filter(x=>x.roster==='active'||x.stage==='partner')).slice(0,3);
    for(const x of shown){
      const q=[`${x.name} (${x.species}, ${x.cognition})`,`stage=${x.stage}`,`roster=${x.roster}`];
      for(const k of ['trust','loyalty','discipline','fatigue','health','confidence'])if(x.metrics[k])q.push(k+'='+x.metrics[k]);
      if(x.lastBattle)q.push('last battle='+x.lastBattle);
      if(x.evolution!=='none')q.push('evolution='+x.evolution);
      if(x.notes.role)q.push('role='+x.notes.role);
      if(x.location!=='unknown')q.push('location='+x.location);
      if(x.form!=='baseline')q.push('form='+x.form);
      if(/\b(?:promise|pact|obligation|contract|agreement|betray)\b/i.test(query))for(const [pid,v] of Object.entries(x.promises).slice(-3))q.push('pact '+pid+'='+v.status+' ('+v.terms+')');
      if(/\b(?:team|sibling|partner|friend|rival|relationship)\b/i.test(query))for(const z of x.relations.slice(-3))q.push('known bond '+z.with+'/'+z.kind);
      if(x.notes.fear&&/(fear|scare|afraid|panic|fright|menac|peur)/i.test(query))q.push('fear='+x.notes.fear);
      if(x.notes.evolution_trigger&&/(evol|transform|develop|growth|matur)/i.test(query))q.push('evolution trigger='+x.notes.evolution_trigger);
      if(x.care.length&&/(feed|rest|heal|groom|care|sleep|food|soin|repos)/i.test(query))q.push('last care='+x.care.at(-1).type);
      const s=state.species[key(x.species)];if(s){
        for(const k of ['habitat','diet','care','communication'])if(s[k]&&new RegExp('(?:'+({'habitat':'habitat|travel|wild|terrain','diet':'eat|feed|diet|hunger','care':'heal|rest|care|injur','communication':'talk|speak|signal|command'}[k])+')','i').test(query))q.push('species '+k+'='+s[k]);
      }
      cues.push('Creature continuity: '+q.join(', ')+'.');
    }
    for(const e of state.encounters.slice(-2))if(query.includes(e.subject.toLocaleLowerCase('en')))cues.push('Observed '+e.kind+' for '+e.subject+': '+e.detail+'.');
    if(/\b(?:capture|catch|recruit|tame|pact|bond|release|join)\b/i.test(query))cues.push('Recruitment must follow the active universe’s exact mechanism. Containment is not willing partnership, even if a capture device binds or recognizes the creature. A sapient creature can negotiate, refuse, or resist.');
    if(/\b(?:train|practice|battle|fight|command|skill|ability|guard|retreat)\b/i.test(query))cues.push('Performance depends on known communication, terrain, training, condition and creature agency. Do not invent combat statistics, deterministic victories or obedient commands. Injury, fear and fatigue persist until changed by an established event.');
    if(/\b(?:evol|transform|grow|form|mega|upgrade)\b/i.test(query))cues.push('Evolution requires a canon-compatible trigger and individual response. Identity, memories and unresolved injuries continue unless established canon explicitly changes them.');
    if(/\b(?:legend|rare|boss|ecolog|rival|league|sanctuar|research|migration)\b/i.test(query))cues.push('Track concrete signs, scarcity, ecology, institutions, competing tamer goals and world-scale consequences. A rare creature is not guaranteed capturable or an automatic battle.');
    if(/\b(?:rival|mentor|handler|training|contest|competition)\b/i.test(query))for(const [npc,events] of Object.entries(state.rivals).slice(-2))if(events.length)cues.push('Observed rival progression '+npc+': '+events.at(-1).kind+' '+events.at(-1).fact+'.');
    if(/\b(?:legend|rare|boss|guardian|sacred)\b/i.test(query))for(const [creature,major] of Object.entries(state.majors).slice(-2))cues.push('Known major creature '+creature+' '+major.role+'/'+major.stage+': '+major.fact+'.');
    if(/\b(?:ecolog|wild|habitat|damage|reputation|region|village|law|migration)\b/i.test(query))for(const [eid,v] of Object.entries(state.events).slice(-3))cues.push('Observed world event '+eid+' '+v.kind+': '+v.fact+'.');
    if(/\b(?:quest|goal|mission|help|sanctuar|ranch)\b/i.test(query))for(const [qid,v] of Object.entries(state.quests).slice(-2))cues.push('Quest '+qid+' '+v.status+': '+v.evidence+'.');
    if(/\b(?:promise|consequence|memory|reputation|law|after)\b/i.test(query))for(const [eid,v] of Object.entries(state.consequences).slice(-3))cues.push('Persisting consequence '+eid+': '+v+'.');
    const facts=Object.entries(state.world).filter(([,v])=>v&&/(region|law|league|rarity|institution|expedition)/i.test(query)).slice(0,2);
    for(const [k,v] of facts)cues.push('Active world canon '+k+': '+v+'.');
    cues.push('Offer observed environment, NPC and creature initiative, an actionable clue or pressure, and an open response. Reserved or absent companions do not teleport into the scene.');
  }
  const payload=JSON.stringify(state);
  // Fail closed: no truncation of confirmed facts and no destruction of non-owned scenario.

 if(payload.length<=16000)return {data:state,view:cues.join("\n"),notice};
}
const TamerJournal=(()=>{
 function bounded(view,notice){let o='Optional dated creature journal; newer confirmed narrative facts supersede old entries.\n';for(const line of String(view||'').split('\n')){if(!line||line.startsWith('OOC:'))continue;if(o.length+line.length+1>900)break;o+=line+'\n';}if(notice&&o.length+notice.length<1150)o+=notice;return o.trim();}
 function step(previous,message,count){
  if(previous&&(!previous.last||!Number.isSafeInteger(previous.last.turn)))return {changed:false,report:'Unverified historical checkpoint; prior state retained.',data:previous};
  if(previous&&count<=previous.last.turn)return {changed:false,report:'Repeated or edited director event; no change.',data:previous};
  if(!previous&&message!=='/tamer on')return {changed:false,report:'No optional director journal. Continue in prose, or initialize it deliberately.',data:previous};
  if(message==='/tamer reset')return {changed:true,data:null,report:'Only the optional creature journal was explicitly reset. Established story facts remain.'};
  try{const q=runHistoricalTamer(previous,message,count),data=q?.data;
   if(!data||data.v!=='0.14.0'||!data.last||data.last.turn!==count)return {changed:false,report:'No journal update; invalid input or capacity reached. Retain the prior checkpoint.',data:previous};
   return {changed:true,data,report:bounded(q.view,'Director result: '+String(data.last.notice||'').slice(0,180)+'. No new player action inferred.')};
  }catch(_){return {changed:false,report:'Journal result invalid; prior state retained.',data:previous};}
 }
 function view(data,text,contextual=false){
  if(!data||!data.on||typeof text!=='string'||/^(?:!mt|!game |!tamer-step |\/tamer )/.test(text)||/\b(?:explain|design a|review the|write a|as a metaphor)\b/i.test(text))return '';
  const query=text.toLowerCase(),parts=[];let used=0;
  const mentions=v=>{const s=String(v??'').toLowerCase();if(!s)return false;let i=-1;while((i=query.indexOf(s,i+1))>=0){if(!/[\p{L}\p{N}_]/u.test(query[i-1]||'')&&!/[\p{L}\p{N}_]/u.test(query[i+s.length]||''))return true;}return false;};
  const add=s=>{if(typeof s==='string'&&s&&used+s.length+2<=820){parts.push(s);used+=s.length+2;}};
  const all=Object.values(data.creatures||{}),matched=all.filter(x=>mentions(x.name));
  // Direct references first, even if they do not repeat a generic tamer keyword.
  for(const [id,q] of Object.entries(data.quests||{}))if(mentions(id))add(`Quest ${id} (${q.status}): ${q.evidence}.`);
  for(const [id,q] of Object.entries(data.consequences||{}))if(mentions(id))add(`Consequence ${id}: ${q}.`);
  for(const [id,q] of Object.entries(data.events||{}))if(mentions(id))add(`Event ${id} (${q.kind}): ${q.fact}.`);
  for(const [id,q] of Object.entries(data.tamers||{}))if(mentions(q.name||id)){const events=data.rivals?.[id]||[];for(const e of events.slice(-2).reverse())add(`${q.name||id}: ${e.kind} — ${e.fact}.`);if(q.goal)add(`${q.name||id} goal: ${q.goal}.`);}
  for(const x of all)for(const [id,p] of Object.entries(x.promises||{}))if(mentions(id)||matched.includes(x)&&/\b(?:promise|pact|contract|obligation|pledge|agreement)\b/.test(query))add(`${x.name} promise ${id} (${p.status}): ${p.terms}.`);
  const relevant=(matched.length?matched:contextual?all.filter(x=>x.roster==='active'):[]).slice(0,3);
  for(const x of relevant){
   add(`${x.name} ${x.stage}/${x.roster}; ${x.location}; ${x.form}; ${Object.entries(x.metrics||{}).map(([k,v])=>k+'='+v).join(', ')}.`);
   if(/\b(?:train(?:ing)?|practice|skill|ability|learn|master|session)\b/.test(query)){
    for(const q of (x.sessions||[]).slice(-2).reverse())add(`${x.name} session: ${q.method}; benefit: ${q.benefit}; cost: ${q.cost}; evidence: ${q.evidence}.`);
    for(const [k,v] of Object.entries(x.skills||{}))add(`${x.name} skill ${k}: ${v}.`);
   }
   if(/\b(?:care|feed|food|meal|rest|heal|groom|recharge|socialize)\b/.test(query))for(const q of (x.care||[]).slice(-2).reverse())add(`${x.name} ${q.type}: ${q.detail}.`);
   if(/\b(?:team|sibling|rival|friend|relationship|partner)\b/.test(query))for(const q of (x.relations||[]).slice(-3))add(`${x.name} to ${q.with}: ${q.kind}.`);
   if(/\b(?:evolution|evolve|transform|growth|form)\b/.test(query)&&x.notes?.evolution_trigger)add(`${x.name} evolution trigger: ${x.notes.evolution_trigger}.`);
   if(/\b(?:care|feed|rest|heal|injury|habitat|diet|communication|speak)\b/.test(query)){
    const s=data.species?.[String(x.species).toLowerCase()];if(s)for(const k of ['diet','habitat','care','communication'])if(s[k])add(`${x.species} ${k}: ${s[k]}.`);
   }
   const major=data.majors?.[String(x.name).toLowerCase()];if(major)add(`${x.name} ${major.role}/${major.stage}: ${major.fact}.`);
  }
  for(const q of (data.encounters||[]).slice(-6).reverse())if(mentions(q.subject))add(`${q.subject} ${q.kind}: ${q.detail}.`);
  if(contextual&&/\b(?:quest|mission|goal)\b/.test(query))for(const [id,q] of Object.entries(data.quests||{}).filter(([,q])=>q.status==='open').slice(-2))if(!mentions(id))add(`Quest ${id}: ${q.evidence}.`);
  return parts.length?'Confirmed creature continuity: '+parts.join(' ')+' Newer confirmed facts supersede these records; narrate only observable information.':'';
 }
 return {step,view};
})();

const LegacyTamerResolve=(()=>{
const G='monster-tamer';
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
    must(obj(s.roster)&&Array.isArray(s.team)&&int(s.limit,1,100)&&s.team.length<=s.limit&&new Set(s.team).size===s.team.length&&s.team.every(k=>id(k)&&own(s.roster,k))&&obj(s.supplies),'Invalid roster or supply snapshot.');
    for(const a of Object.values(s.roster))must(obj(a)&&typeof a.sapient==='boolean'&&typeof a.agreement==='boolean'&&int(a.maxEnergy,1)&&int(a.energy,0,a.maxEnergy)&&obj(a.skills)&&Object.values(a.skills).every(x=>int(x,0,100)),'Invalid creature snapshot.');
    must(Object.values(s.supplies).every(x=>int(x)),'Invalid supply quantities.');must(id(e.creature),'Unknown creature identity.');
    if(e.op==='recruit'){must(!own(s.roster,e.creature)&&typeof e.sapient==='boolean'&&e.agreement===true&&int(e.maxEnergy,1)&&int(e.energy,0,e.maxEnergy),'Recruitment not established or duplicate identity.');s.roster[e.creature]={sapient:e.sapient,agreement:true,maxEnergy:e.maxEnergy,energy:e.energy,skills:{},...(id(e.form)?{form:e.form}:{})};result={recruited:e.creature};}
    else{must(own(s.roster,e.creature),'Unknown creature.');const a=s.roster[e.creature];
      if(e.op==='team_add'){must(a.agreement===true&&!s.team.includes(e.creature)&&s.team.length<s.limit,'No agreed team slot.');s.team.push(e.creature);result={team:s.team};}
      else if(e.op==='team_remove'){must(s.team.includes(e.creature),'Creature not in team.');s.team=s.team.filter(x=>x!==e.creature);result={team:s.team};}
      else if(e.op==='release'){must(a.agreement===true&&e.accepted===true,'Release not established.');a.agreement=false;s.team=s.team.filter(x=>x!==e.creature);result={released:e.creature};}
      else if(e.op==='evolve'){const rule=e.rule;must(a.agreement===true&&e.accepted===true&&obj(rule)&&id(rule.from)&&id(rule.to)&&rule.from!==rule.to&&a.form===rule.from&&id(rule.skill)&&int(rule.min,0,100)&&own(a.skills,rule.skill)&&a.skills[rule.skill]>=rule.min,'Evolution prerequisites or agreement missing.');a.form=rule.to;result={form:a.form};}
      else if(e.op==='train'){must(a.agreement===true&&e.accepted===true&&id(e.skill)&&int(e.cost,1,a.energy)&&int(e.gain,1,100),'Practice not agreed or insufficient energy.');const old=own(a.skills,e.skill)?a.skills[e.skill]:0;a.energy-=e.cost;a.skills[e.skill]=cap(old+e.gain,0,100);result={energy:a.energy,skill:a.skills[e.skill]};}
      else if(e.op==='care'){must(id(e.supply)&&own(s.supplies,e.supply)&&int(e.cost,1,s.supplies[e.supply])&&int(e.restore,0,a.maxEnergy),'Care resources insufficient or invalid.');s.supplies[e.supply]-=e.cost;a.energy=cap(a.energy+e.restore,0,a.maxEnergy);result={energy:a.energy,supply:s.supplies[e.supply]};}
      else throw Error('Unsupported tamer event.');}
    log[e.id]=e;s.events=log;must(validJSON(s),'Result exceeds supported state bounds.');return {ok:true,state:s,result};
  }catch(err){return {ok:false,state:input,reason:String(err.message||err)};}
}

return resolve;
})();

// Native Janitor carrier. Only authored optional checkpoints use the writable scenario field.
(function(){
 if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
 const C=context.character,H=context.chat||{},B='\n\n[[RP-AICE:TAMER:STATE:BEGIN]]\n',E='\n[[RP-AICE:TAMER:STATE:END]]',RB='\n\n[[RP-AICE:TAMER:RESULT:BEGIN]]\n',RE='\n[[RP-AICE:TAMER:RESULT:END]]';
 function strip(s,b,e){const i=s.indexOf(b),j=s.indexOf(e);if((i<0)!==(j<0)||i!==s.lastIndexOf(b)||j!==s.lastIndexOf(e)||(i>=0&&j<i+b.length))return null;return i<0?{text:s,value:null}:{text:s.slice(0,i)+s.slice(j+e.length),value:s.slice(i+b.length,j)};}
 const r=strip(C.scenario,RB,RE);if(!r)return;const st=strip(r.text,B,E);if(!st)return;let prior=null;
 if(st.value!==null){try{prior=JSON.parse(st.value);if(!prior||prior.owner!=='rp-aice-tamer-2'||!['regimen','journal','cleared'].includes(prior.mode)||!Number.isSafeInteger(prior.count)||typeof prior.command!=='string'||(prior.mode==='regimen'?!TamerRegimen.read(prior.capsule):prior.mode==='journal'?(!prior.data||prior.data.v!=='0.14.0'):prior.data!=null||prior.capsule!=null))return;}catch(_){return;}}
 const h=Array.isArray(H.last_messages)?H.last_messages:Array.isArray(H.messages)?H.messages:[],tail=h[h.length-1],raw=H.last_message??tail,t=TamerCue.text(raw),cue=TamerCue.cue(t,h.slice(0,-1));
 const role=TamerCue.role,verified=role(H)>=0&&role(raw)>=0&&role(tail)>=0&&(role(raw)===1||role(tail)===1)&&(!tail||TamerCue.text(tail)===t);
 const count=Number.isSafeInteger(H.message_count)&&H.message_count>0?H.message_count:null;
 const natural=prior?.mode==='regimen'?TamerRegimen.natural(prior.capsule,t):'';
 const regimen=t.startsWith('!mt2 ')||!!natural,journal=t.startsWith('/tamer '),numeric=t.startsWith('!game monster-tamer ');
 let next=prior,report='';
 // A historical standalone block is not silently imported or overwritten.
 const foreignLegacy=st.text.includes('[FORGE_MONSTER_TAMER_BEGIN]')||st.text.includes('[[RP-AICE::GENRE::monster-tamer::BEGIN');
 if((regimen||journal||numeric)&&verified&&count!==null){
  if(foreignLegacy)report='An older creature checkpoint is present; retain it and resolve the previous owner before initializing a different mode.';
  else if(prior&&count<=prior.count)report=count===prior.count&&t===prior.command?prior.report:'Repeated, edited or retrograde event; previous state retained.';
  else if(prior&&((prior.mode==='regimen'&&!regimen)||(prior.mode==='journal'&&!journal)))report='Another optional creature mode owns the checkpoint. Do not combine mechanics; close and explicitly reset the current mode first.';
  else if(regimen){const q=TamerRegimen.command(prior?.capsule||'',natural||t);report=q.report;if(q.changed)next=q.capsule?{owner:'rp-aice-tamer-2',mode:'regimen',capsule:q.capsule,count,command:t,report}:{owner:'rp-aice-tamer-2',mode:'cleared',count,command:t,report};}
  else if(journal&&t.length<=480&&!/[\r\n]/.test(t)){const q=TamerJournal.step(prior?.data||null,t,count);report=q.report;if(q.changed)next=q.data?{owner:'rp-aice-tamer-2',mode:'journal',data:q.data,count,command:t,report}:{owner:'rp-aice-tamer-2',mode:'cleared',count,command:t,report};}
  else if(numeric){try{const raw=t.slice('!game monster-tamer '.length);if(raw.length>16000)throw Error('Request too large.');const p=JSON.parse(raw),q=LegacyTamerResolve(p.state,p.event);report=JSON.stringify(q);if(report.length>10000)report=JSON.stringify({ok:false,reason:'Result exceeds injection budget; retain supplied snapshot.'});}catch(e){report=JSON.stringify({ok:false,reason:String(e.message||e)});}}
 }else if(!regimen&&!journal&&!numeric){const jview=verified&&prior?.mode==='journal'?TamerJournal.view(prior.data,t,!!cue):'';report=[jview,cue].filter(Boolean).join(' ');if(cue&&prior?.mode==='regimen')report=TamerRegimen.view(TamerRegimen.read(prior.capsule))+' Optional confirmed checkpoint; do not infer new arithmetic changes from prose. '+cue;}
 const state=next?B+JSON.stringify(next).replace(/\[\[RP-AICE:TAMER:/g,'\\u005b[RP-AICE:TAMER:')+E:'';
 if(state.length>20000||st.text.length+state.length>180000)return;
 const limit=numeric?10000:1150;
 const result=report?RB+report.slice(0,limit).replace(/\[\[RP-AICE:TAMER:/g,'［[RP-AICE:TAMER:')+RE:'';
 const out=st.text+state+result;if(out.length<=180000&&out!==C.scenario)C.scenario=out;
})();

})();
