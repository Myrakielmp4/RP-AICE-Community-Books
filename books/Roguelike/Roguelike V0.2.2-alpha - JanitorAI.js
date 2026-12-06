"use worker";
(function(){
// Context-only routing. A matched word never commits a game event.
const DungeonCue=(()=>{
 const strong=/\b(?:dungeon|roguelike|rogue-lite|catacomb|labyrinth|crypt|dungeon crawler|dungeon run|boss chamber|secret passage|extraction point|trap room|vault expedition)\b/i;
 const action=/\b(?:door|corridor|stairs|junction|chamber|room|torch|ration|supplies|loot|puzzle|key|trap|exit|retreat|enter|move|explore|search|inspect|listen|rest|climb|descend|open|follow|shortcut|boss|guard|patrol|forward|left|right|backtrack)\b/i;
 const abstract=/\b(?:what is|how do(?:es)?|how would|explain|design a|review the|write a|discuss|in a videogame|in a video game|as a metaphor)\b/i;
 const core='Dungeon guidance applies only to actual exploration. Resolve the declared step and causal surroundings; preserve known position, accessible exits, resources, clues and lasting consequences. Do not choose player movement or solve unattempted challenges. Stop at a meaningful decision; report changes, not a full dashboard.';
 const topics=[
 [/\b(?:door|secret|locked|key|shortcut|corridor|junction|map|lost|stairs|exit|direction)\b/i,'Keep local routes distinct from undiscovered paths. A door requires its established access condition; preserve landmarks and return routes.'],
 [/\b(?:trap|hazard|puzzle|rune|lever|clue|inspect|mechanism)\b/i,'Give observable clues before consequential hazards. Inspection, discovery, bypass, triggering and resolution differ; reveal only evidence available to the characters.'],
 [/\b(?:loot|treasure|cache|inventory|reward|curse|boon|supplies|food|torch|rest|fatigue|carry|ration)\b/i,'Only confirmed acquisitions or expenditures alter resources. Keep costs and injuries; rest needs elapsed story time and a plausible opportunity.'],
 [/\b(?:boss|guardian|fight|combat|enemy|patrol|ambush|stalker)\b/i,'Use established combat/condition ownership. Threats act on local evidence and motives; make alternate outcomes and retreat possible where canon allows.'],
 [/\b(?:run|hub|extract|retreat|fail|death|build|return|reset|phase)\b/i,'Separate persistent map, run-local state, and hybrid rules. Preserve retained discoveries and lasting costs; a new run is not automatic respawn.']
 ];
 function text(x){if(typeof x==='string')return x;if(!x||typeof x!=='object'||Array.isArray(x))return '';const f=[x.content,x.message,x.text,x.mes,x.body].filter(v=>v!==undefined&&v!==null);return f.length&&f.every(v=>typeof v==='string'&&v===f[0])?f[0]:'';}
 function role(x){if(!x||typeof x!=='object'||Array.isArray(x))return 0;const rs=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_system===true||x.isSystem===true||x.is_assistant===true||x.isAssistant===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||rs.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||rs.some(v=>['user','human','player'].includes(v))?1:0;}
 function cue(raw,history=[]){if(!raw||abstract.test(raw)||/^(?:!rg|!game |\/crawl )/.test(raw))return '';const now=raw.slice(0,6000),recent=history.slice(-2).map(text).join(' ').slice(-6000);if(!strong.test(now)&&!(strong.test(recent)&&action.test(now)))return '';const selected=topics.filter(([re])=>re.test(now)).slice(0,2).map(([,s])=>s);return [core,...selected].join(' ');}
 return {text,role,cue};
})();

// RP-AICE: optional seeded expedition, independent of any authored map or inventory owner.
// A checkpoint stores the present state, never a growing list of past commands.
const Expedition = (() => {
  'use strict';
  const maxSeq=1000000,maxSupply=9999,maxReward=1000000;
  const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
  const num=(s,a,b)=>typeof s==='string'&&/^(0|[1-9][0-9]*)$/.test(s)&&integer(Number(s),a,b)?Number(s):null;
  const bit=(m,i)=>Math.floor(m/2**i)%2===1;
  const add=(m,i)=>bit(m,i)?m:m+2**i;
  const count=m=>{let n=0;while(m){n+=m%2;m=Math.floor(m/2);}return n;};
  const subset=(a,b)=>{for(let i=0;i<16;i++)if(bit(a,i)&&!bit(b,i))return false;return true;};
  function map(seed,n){
    if(!integer(seed,1,2147483646)||!integer(n,6,16))return null;
    let r=seed;const pick=k=>{r=r*48271%2147483647;return r%k;};
    const rooms=['entrance','treasure'],edges=[[0,1]];
    const variants=['corridor','hazard','puzzle','encounter','safe','treasure','junction'];
    for(let i=2;i<n-2;i++){rooms.push(variants[pick(variants.length)]);edges.push([pick(i),i]);}
    // Boss is a reachable terminal challenge; exit has no alternative entry.
    rooms.push('boss','exit');edges.push([1+pick(n-3),n-2],[n-2,n-1]);
    // Optional shortcut connects nonadjacent nonterminal rooms; it remains absent from visible exits until discovered.
    const pairs=[];for(let a=0;a<n-2;a++)for(let b=a+1;b<n-2;b++)if(!edges.some(e=>e[0]===a&&e[1]===b))pairs.push([a,b]);
    return {rooms,edges,shortcut:pairs[pick(pairs.length)]};
  }
  const fields=['seed','n','pos','seen','solved','claimed','clues','triggered','shortcut','supply','loot','retained','run','status','seq'];
  function encode(s){return 'rg2|'+fields.map(k=>s[k]).join(',');}
  function read(c){
    if(typeof c!=='string'||c.length>200||!/^rg2\|[0-9,]+$/.test(c)||/[\r\n]/.test(c))return null;
    const a=c.slice(4).split(',');if(a.length!==fields.length)return null;
    const hi=[2147483646,16,15,65535,65535,65535,65535,65535,1,maxSupply,16,maxReward,maxSeq,4,maxSeq];
    const lo=[1,6,0,1,0,0,0,0,0,0,0,0,1,1,1];
    const s={};for(let i=0;i<a.length;i++){s[fields[i]]=num(a[i],lo[i],hi[i]);if(s[fields[i]]===null)return null;}
    if(s.pos>=s.n||s.seen>=2**s.n||!bit(s.seen,0)||!bit(s.seen,s.pos)||!subset(s.solved,s.seen)||!subset(s.claimed,s.seen)||!subset(s.clues,s.seen)||!subset(s.triggered,s.solved)||!subset(s.triggered,s.clues)||s.loot!==count(s.claimed)||s.run>s.seq)return null;
    const m=map(s.seed,s.n);for(let i=0;i<s.n;i++){
      const type=m.rooms[i];if(bit(s.claimed,i)&&type!=='treasure')return null;
      if(bit(s.solved,i)&&!['boss','hazard','puzzle','encounter'].includes(type))return null;
      if(bit(s.clues,i)&&!['hazard','puzzle'].includes(type))return null;
      if(bit(s.solved,i)&&['hazard','puzzle'].includes(type)&&!bit(s.clues,i))return null;
      if(bit(s.triggered,i)&&type!=='hazard')return null;
    }
    if(bit(s.seen,s.n-1)&&!bit(s.solved,s.n-2))return null;
    if(s.shortcut&&!(bit(s.seen,m.shortcut[0])&&bit(s.seen,m.shortcut[1])))return null;
    let connected=1;for(let pass=0;pass<s.n;pass++)for(const [a,b] of [...m.edges,...(s.shortcut?[m.shortcut]:[])]){if(bit(s.seen,a)&&bit(s.seen,b)){if(bit(connected,a))connected=add(connected,b);if(bit(connected,b))connected=add(connected,a);}}
    if(connected!==s.seen)return null;
    if(s.status===2&&(s.pos!==s.n-1||!bit(s.solved,s.n-2)))return null;
    if(s.status===4&&s.pos!==0&&s.pos!==s.n-1)return null;
    return encode(s)===c?s:null;
  }
  function exits(s,m){return [...m.edges,...(s.shortcut?[m.shortcut]:[])].filter(e=>e.includes(s.pos)).map(e=>e[0]===s.pos?e[1]:e[0]).sort((a,b)=>a-b);}
  function view(s){
    const m=map(s.seed,s.n),type=m.rooms[s.pos];let e=exits(s,m).map(i=>String(i)+(i===s.n-1&&!bit(s.solved,s.n-2)?'(locked)':'')).join(',');
    const status=['','active','completed','failed','extracted'][s.status];
    const current=(bit(s.triggered,s.pos)?' triggered':bit(s.solved,s.pos)?(type==='hazard'?' bypassed':' resolved'):bit(s.clues,s.pos)?' clue established':'')+(bit(s.claimed,s.pos)?' cache claimed':'');
    return `Run ${s.run} ${status}; room ${s.pos} ${type}${current}; exits ${e||'none'}; supplies ${s.supply}; caches ${s.loot}; retained ${s.retained}; seq ${s.seq}.`;
  }
  function command(c,t){
    const result=(changed,capsule,report)=>({changed,capsule,report});
    const no=r=>result(false,c,r);
    if(typeof t!=='string'||t.length>200||/[\r\n]/.test(t)||!t.startsWith('!rg2 '))return no('invalid_request');
    const s=c?read(c):null;if(c&&!s)return no('invalid_checkpoint');
    const a=t.slice(5).split(' '),op=a[0];
    if(op==='status'&&a.length===1)return no(s?view(s):'No expedition checkpoint.');
    if(op==='restore'&&a.length===2&&!s){const next=read(a[1]);return next?result(true,a[1],view(next)):no('invalid_checkpoint');}
    if(op==='reset'){
      if(!s||s.status===1||a.length!==3||num(a[1],1,maxSeq)!==s.seq+1||a[2]!=='confirm')return no('close_run_and_confirm_reset');
      return result(true,'','Expedition checkpoint and its retained rewards explicitly cleared. Other narrative facts remain.');
    }
    if(op==='start'){
      if(a.length!==5||s?.status===1)return no('active_run_or_invalid_setup');
      const seq=num(a[1],1,maxSeq),seed=num(a[2],1,2147483646),n=num(a[3],6,16),supply=num(a[4],0,maxSupply);
      if(seq!==(s?s.seq+1:1)||seed===null||n===null||supply===null)return no('invalid_setup_or_sequence');
      if(s&&seed===s.seed)return no('new_seed_required');
      const next={seed,n,pos:0,seen:1,solved:0,claimed:0,clues:0,triggered:0,shortcut:0,supply,loot:0,retained:s?s.retained:0,run:s?s.run+1:1,status:1,seq};
      const cap=encode(next);return read(cap)?result(true,cap,view(next)):no('state_limit');
    }
    if(!s||s.status!==1)return no('no_active_run');
    const seq=num(op,1,maxSeq);if(seq!==s.seq+1)return no('stale_event_or_sequence_gap');
    const act=a[1],m=map(s.seed,s.n),type=m.rooms[s.pos];let n;
    if(act==='move'&&a.length===3){
      n=num(a[2],0,s.n-1);if(n===null||!exits(s,m).includes(n)||(n===s.n-1&&!bit(s.solved,s.n-2)))return no('passage_not_open');
      s.pos=n;s.seen=add(s.seen,n);
    }else if(act==='spend'&&a.length===3){n=num(a[2],1,s.supply);if(n===null)return no('insufficient_supplies');s.supply-=n;
    }else if(act==='inspect'&&a.length===2){if(!['hazard','puzzle'].includes(type)||bit(s.clues,s.pos))return no('no_new_local_clue');s.clues=add(s.clues,s.pos);
    }else if(act==='resolve'&&a.length===2){if(!['hazard','puzzle','encounter','boss'].includes(type)||bit(s.solved,s.pos)||(['hazard','puzzle'].includes(type)&&!bit(s.clues,s.pos)))return no('no_confirmed_local_resolution');s.solved=add(s.solved,s.pos);
    }else if(act==='trigger'&&a.length===3){n=num(a[2],0,s.supply);if(type!=='hazard'||!bit(s.clues,s.pos)||bit(s.solved,s.pos)||n===null)return no('unresolved_clue_or_invalid_cost');s.solved=add(s.solved,s.pos);s.triggered=add(s.triggered,s.pos);s.supply-=n;
    }else if(act==='claim'&&a.length===2){if(type!=='treasure'||bit(s.claimed,s.pos))return no('no_unclaimed_local_cache');s.claimed=add(s.claimed,s.pos);s.loot++;
    }else if(act==='shortcut'&&a.length===2){if(s.shortcut||!m.shortcut.includes(s.pos)||!m.shortcut.every(i=>bit(s.seen,i)))return no('shortcut_not_established');s.shortcut=1;
    }else if(['complete','extract','fail'].includes(act)&&a.length===2){
      if(act==='complete'&&(s.pos!==s.n-1||!bit(s.solved,s.n-2)))return no('objective_or_exit_missing');
      if(act==='extract'&&s.pos!==0&&s.pos!==s.n-1)return no('extraction_point_required');
      if(act!=='fail'){if(s.retained+s.loot>maxReward)return no('reward_limit');s.retained+=s.loot;}
      s.status=act==='complete'?2:act==='fail'?3:4;
    }else return no('unsupported_event');
    s.seq=seq;const cap=encode(s);return read(cap)?result(true,cap,view(s)):no('state_limit');
  }
  // Narrow, opt-in natural-language action grammar. No speculative NLP or outcome guessing.
  function natural(c,raw){
    const s=read(c);if(!s||s.status!==1||typeof raw!=='string'||raw.length>100||/[\r\n]/.test(raw))return '';
    const t=raw.trim().toLowerCase().replace(/[.!]$/,'');let m,action='';
    if((m=/^i (?:(?:go|move|walk|head|return) to|enter) room (0|[1-9][0-9]*)$/.exec(t)))action='move '+m[1];
    else if((m=/^i spend ([1-9][0-9]*) expedition supplies$/.exec(t)))action='spend '+m[1];
    else if(t==='i take the only open exit'){const m=map(s.seed,s.n),options=exits(s,m).filter(i=>i!==s.n-1||bit(s.solved,s.n-2));if(options.length===1)action='move '+options[0];}
    else if(t==='i inspect the dungeon trap'&&map(s.seed,s.n).rooms[s.pos]==='hazard')action='inspect';
    else if(t==='i inspect the dungeon puzzle'&&map(s.seed,s.n).rooms[s.pos]==='puzzle')action='inspect';
    return action?'!rg2 '+(s.seq+1)+' '+action:'';
  }
  return {map,read,encode,view,command,natural};
})();

/* FORGE / JanitorAI — Dungeon Crawler & Roguelike v0.15.0
 * Source: lore-book(50).json (8 chapters). Standalone ES6+; no imports / storage / network.
 * Rules are declared by creator or explicitly confirmed through director commands.
 * A command alone never narrates actions, outcomes, damage, time skips or {{user}} choices.
 * Syntax: /crawl action | argument | argument | established evidence
 *   on / off / status / reset
 *   mode | persistent|roguelike|hybrid | dungeon name
 *   profile | theme|purpose|layout|danger|retreat|reset|hub | fact
 *   room | ID | entrance|corridor|junction|safe|hazard|puzzle|treasure|boss|shortcut|exit|other | description
 *   link | ID | ID | open|locked|secret|blocked | clue or access description
 *   unlock | ID | ID | confirmed unlock; reveal | ID | ID | confirmed finding
 *   shortcut | ID | ID | opened | explicit shortcut discovery
 *   enter | ID | confirmed entrance; move | ID | confirmed passage; retreat | confirmed extraction
 *   room-state | ID | visited|cleared|changed | evidence
 *   resource | ID | nonnegative integer | confirmed available amount
 *   spend | ID | positive integer | confirmed spend
 *   hazard | room | ID | mechanical|magical|environmental|digital | description
 *   clue | room | hazard-ID | observable clue
 *   trigger | room | hazard-ID | confirmed event; bypass | room | hazard-ID | outcome evidence
 *   puzzle | room | ID | open|solved|failed | feedback or cause
 *   loot | ID | room | discovered|claimed|lost | observed evidence
 *   boss | ID | room | premise; boss clue | ID | evidence
 *   boss phase | ID | 2|3 | confirmed phase change
 *   boss outcome | ID | defeated|sealed|purified|bypassed|negotiated|escaped | evidence
 *   boon | ID | temporary|persistent | benefit and cost
 *   run | begin|fail|extract|complete | verified occurrence
 *   zone | ID | theme|enemies|hazards|treasure|secret|mood|pressure|guardian|history | world fact
 *   assign | room | zone | established evidence
 *   landmark | room | ID | stable observation
 *   orientation | lost|recovered | cause or established return cue
 *   rest | plan|resolve|interrupt | room | intended recovery/risk | confirmed scene observation
 *   evidence | ID | room | noise|light|blood|door|loot|smell|magic|trap|tracks|violence|time|disguise | observed trace
 *   reaction | NPC | evidence-ID | observed response
 *   encounter | ID | room | patrol|ambush|guardian|rival|lost|environment|puzzle|social|stalker|miniboss|boss | premise
 *   encounter-state | ID | pending|active|avoided|resolved | observed outcome
 *   companion | ID | role | limitation | current scene evidence
 *   hint | puzzle | companion | noticed|recalled|partial|tested | observed assistance
 *   inventory | item-ID | carried|stored|lost | light|heavy|bulky|unknown | user-established fact
 *   carry | normal|strained|overloaded | explicit user-established evidence
 *   hub | ID | services/limitations | established site fact
 *   hub-event | service | observed consequence or action
 *   phase | hub|early|reward|mid|build|miniboss|final|boss|return | established progression
 *   build | focus | observed strategic commitment
 *   variation | ID | room|hazard|enemy|reward|curse|fork|npc|shrine | thematic justification
 *   failure | cost|learning | established consequence (persistent through new runs)
 *   sentience | motive|trigger|limit|memory | established dungeon-specific canon
 *   dungeon-react | trace-id | witnessed environmental response
 *   companion-state | ID | morale|condition|task | fact | witnessed evidence
 *   puzzle-element | puzzle-ID | element-ID | visible manipulable component
 *   puzzle-attempt | puzzle-ID | attempt | feedback established after user/NPC action
 *   site | room | light|noise|visibility|air|surface|exits|threat|time | visible state | evidence
 *   objective | ID | reach|protect|survive|rescue|escape|interrupt|capture|steal|hold|disable|collapse|lure|other | open|done|failed | established evidence
 *   aftermath | ID | observed lasting consequence
 * Only this script's [FORGE_DUNGEON_*] block is written. Real host persistence unverified.
 */
function runHistoricalDungeon(previous,msg,turn){
 'use strict';
 const declared=true;
 const clean=(v,n=140)=>String(v??'').replace(/[\r\n\[\]{}<>|`\\\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
 const id=v=>clean(v,40).toLowerCase().replace(/ +/g,'_');
 const idOK=v=>/^[a-z][a-z0-9_-]{1,39}$/.test(id(v))&&!['constructor','prototype','__proto__','player','user'].includes(id(v));
 const proof=v=>{const x=clean(v,501);return x.length<=150?x:'';};
 const supported={room:['entrance','corridor','junction','safe','hazard','puzzle','treasure','boss','shortcut','exit','other'],link:['open','locked','secret','blocked'],hazard:['mechanical','magical','environmental','digital'],puzzle:['open','solved','failed'],loot:['discovered','claimed','lost'],outcome:['defeated','sealed','purified','bypassed','negotiated','escaped','exposed','rescued','tricked','recruited','delayed','awakened','sacrificed_to'],mode:['persistent','roguelike','hybrid'],
  zone:['theme','enemies','hazards','treasure','secret','mood','pressure','guardian','history'],trace:['noise','light','blood','door','loot','smell','magic','trap','tracks','violence','time','disguise'],encounter:['patrol','ambush','guardian','rival','lost','environment','puzzle','social','stalker','miniboss','boss'],encounterState:['pending','active','avoided','resolved'],hint:['noticed','recalled','partial','tested'],inventory:['carried','stored','lost'],burden:['light','heavy','bulky','unknown'],phase:['hub','early','reward','mid','build','miniboss','final','boss','return'],variation:['room','hazard','enemy','reward','curse','fork','npc','shrine'],site:['light','noise','visibility','air','surface','exits','threat','time'],objective:['reach','protect','survive','rescue','escape','interrupt','capture','steal','hold','disable','collapse','lure','other']};
 const profileKeys=['theme','purpose','layout','danger','retreat','reset','hub'];
 const blank=()=>({v:'0.15.0',on:declared,mode:'persistent',name:'unset',profile:Object.create(null),position:'',rooms:Object.create(null),links:[],hazards:Object.create(null),puzzles:Object.create(null),loot:Object.create(null),bosses:Object.create(null),resources:Object.create(null),modifiers:Object.create(null),zones:Object.create(null),landmarks:Object.create(null),ecology:Object.create(null),reactions:[],encounters:Object.create(null),companions:Object.create(null),hints:Object.create(null),inventory:Object.create(null),carry:{status:'unknown',evidence:''},orientation:{status:'known',reason:''},rest:{status:'idle',room:'',recovery:'',basis:''},hub:{id:'',detail:'',recent:[]},variations:Object.create(null),memory:[],sentience:{motive:'',trigger:'',limit:'',memory:''},dungeonReactions:[],puzzleElements:Object.create(null),puzzleAttempts:Object.create(null),site:Object.create(null),objectives:Object.create(null),aftermath:Object.create(null),run:{number:0,status:'idle',last:'',phase:'hub',build:{focus:'',basis:''},consequences:[]},recent:[],last:null});
 const own=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k);
 const sanitize=(o,fields)=>{const ret=Object.create(null);for(const f of fields)if(typeof o?.[f]==='string')ret[f]=clean(o[f],155);return ret;};
 let S=blank();
 if(previous!==null){try{
  const old=previous;
  if(!old||typeof old!=='object'||Array.isArray(old)||old.v!=='0.15.0')return;
  if(old&&typeof old==='object'&&!Array.isArray(old)){
   if(typeof old.on==='boolean')S.on=old.on;
   if(supported.mode.includes(old.mode))S.mode=old.mode;
   S.name=clean(old.name,70)||'unset';
   S.profile=sanitize(old.profile,profileKeys);
   if(old.rooms&&typeof old.rooms==='object'&&!Array.isArray(old.rooms))for(const [key,r] of Object.entries(old.rooms).slice(0,45)){
    if(!idOK(key)||!supported.room.includes(r?.type))continue;
    S.rooms[key]={type:r.type,description:clean(r.description,150),state:['unknown','visited','cleared','changed'].includes(r.state)?r.state:'unknown',zone:idOK(r.zone)?id(r.zone):''};
   }
   if(Array.isArray(old.links))S.links=old.links.filter(l=>l&&own(S.rooms,l.from)&&own(S.rooms,l.to)&&supported.link.includes(l.state)).slice(-90).map(l=>({from:l.from,to:l.to,state:l.state,detail:clean(l.detail,155),shortcut:l.shortcut===true}));
   if(old.hazards&&typeof old.hazards==='object'&&!Array.isArray(old.hazards))for(const [key,h] of Object.entries(old.hazards).slice(0,30)){
    if(!own(S.rooms,h?.room)||!idOK(h?.name)||!supported.hazard.includes(h?.kind))continue;
    S.hazards[key]={room:h.room,name:h.name,kind:h.kind,detail:clean(h.detail,155),clue:clean(h.clue,155),status:['armed','triggered','bypassed','disabled'].includes(h.status)?h.status:'armed'};
   }
   for(const k of ['puzzles','loot','bosses'])if(old[k]&&typeof old[k]==='object'&&!Array.isArray(old[k]))for(const [name,val] of Object.entries(old[k]).slice(0,25))if(idOK(name)&&val&&typeof val==='object'){
    if(k==='puzzles'&&own(S.rooms,val.room)&&supported.puzzle.includes(val.state))S.puzzles[name]={room:val.room,state:val.state,feedback:clean(val.feedback,155),...(typeof val.evidence==='string'?{evidence:clean(val.evidence,155)}:{})};
    if(k==='loot'&&own(S.rooms,val.room)&&supported.loot.includes(val.state))S.loot[name]={room:val.room,state:val.state,evidence:clean(val.evidence,155),...(typeof val.feedback==='string'?{feedback:clean(val.feedback,155)}:{})};
    if(k==='bosses'&&own(S.rooms,val.room)&&Number.isInteger(val.phase)&&val.phase>=1&&val.phase<=3)S.bosses[name]={room:val.room,premise:clean(val.premise,155),phase:val.phase,clue:clean(val.clue,155),outcome:supported.outcome.includes(val.outcome)?val.outcome:''};
   }
   for(const key of ['resources'])if(old[key]&&typeof old[key]==='object'&&!Array.isArray(old[key]))for(const [k,n] of Object.entries(old[key]).slice(0,24))if(idOK(k)&&Number.isSafeInteger(n)&&n>=0&&n<=99999)S[key][k]=n;
   if(old.modifiers&&typeof old.modifiers==='object'&&!Array.isArray(old.modifiers))for(const [k,v] of Object.entries(old.modifiers).slice(0,24))if(idOK(k)&&['temporary','persistent'].includes(v?.scope))S.modifiers[k]={scope:v.scope,detail:clean(v.detail,155)};
   if(own(S.rooms,old.position))S.position=old.position;
   if(old.run&&Number.isInteger(old.run.number)&&old.run.number>=0&&old.run.number<=99999)S.run={number:old.run.number,status:['idle','active','failed','extracted','completed'].includes(old.run.status)?old.run.status:'idle',last:clean(old.run.last,200),phase:supported.phase.includes(old.run.phase)?old.run.phase:'hub',build:{focus:clean(old.run.build?.focus,155),basis:clean(old.run.build?.basis,155)},consequences:Array.isArray(old.run.consequences)?old.run.consequences.filter(z=>['cost','learning'].includes(z?.type)).slice(-6).map(z=>({type:z.type,fact:clean(z.fact,155)})):[]};
   for(const [field,limit,check] of [ ['zones',15,(v)=>v&&typeof v==='object'],['landmarks',60,(v)=>own(S.rooms,v?.room)],['ecology',45,(v)=>own(S.rooms,v?.room)&&supported.trace.includes(v?.kind)],['encounters',35,(v)=>own(S.rooms,v?.room)&&supported.encounter.includes(v?.type)],['companions',12,(v)=>v&&typeof v==='object'],['inventory',35,(v)=>supported.inventory.includes(v?.where)&&supported.burden.includes(v?.burden)],['variations',30,(v)=>supported.variation.includes(v?.type)] ]){
    if(old[field]&&typeof old[field]==='object'&&!Array.isArray(old[field]))for(const [k,v] of Object.entries(old[field]).slice(0,limit))if((field==='landmarks'?k.includes(':'):idOK(k))&&check(v)){
     if(field==='zones'){const o=Object.create(null);for(const f of supported.zone)if(typeof v?.[f]==='string')o[f]=clean(v[f],155);S.zones[k]=o;}
     if(field==='landmarks')S.landmarks[k]={room:id(v.room),detail:clean(v.detail,150)};
     if(field==='ecology')S.ecology[k]={room:id(v.room),kind:v.kind,detail:clean(v.detail,150)};
     if(field==='encounters')S.encounters[k]={room:id(v.room),type:v.type,description:clean(v.description,155),status:supported.encounterState.includes(v.status)?v.status:'pending',last:clean(v.last,155)};
     if(field==='companions')S.companions[k]={role:clean(v.role,155),limit:clean(v.limit,155),evidence:clean(v.evidence,155)};
     if(field==='inventory')S.inventory[k]={where:v.where,burden:v.burden,evidence:clean(v.evidence,155)};
     if(field==='variations')S.variations[k]={type:v.type,reason:clean(v.reason,150)};
    }
   }
   if(Array.isArray(old.reactions))S.reactions=old.reactions.filter(v=>idOK(v?.actor)&&own(S.ecology,v?.evidence)).slice(-12).map(v=>({actor:id(v.actor),evidence:id(v.evidence),action:clean(v.action,155)}));
   if(old.hints&&typeof old.hints==='object'&&!Array.isArray(old.hints))for(const [k,notes] of Object.entries(old.hints).slice(0,20))if(own(S.puzzles,k)&&Array.isArray(notes))S.hints[k]=notes.filter(v=>own(S.companions,v?.companion)&&supported.hint.includes(v?.level)).slice(-4).map(v=>({companion:v.companion,level:v.level,evidence:clean(v.evidence,155)}));
   if(['known','lost'].includes(old.orientation?.status))S.orientation={status:old.orientation.status,reason:clean(old.orientation.reason,155)};
   if(['unknown','normal','strained','overloaded'].includes(old.carry?.status))S.carry={status:old.carry.status,evidence:clean(old.carry.evidence,155)};
   if(['idle','planned','resolved','interrupted'].includes(old.rest?.status))S.rest={status:old.rest.status,room:own(S.rooms,old.rest.room)?old.rest.room:'',recovery:clean(old.rest.recovery,155),basis:clean(old.rest.basis,155)};
   if(old.hub&&typeof old.hub==='object')S.hub={id:idOK(old.hub.id)?id(old.hub.id):'',detail:clean(old.hub.detail,155),recent:Array.isArray(old.hub.recent)?old.hub.recent.filter(x=>typeof x==='string').slice(-6).map(x=>clean(x,200)):[]};
   if(Array.isArray(old.memory))S.memory=old.memory.filter(x=>['cost','learning'].includes(x?.type)).slice(-12).map(x=>({type:x.type,fact:clean(x.fact,155)}));
   if(old.sentience&&typeof old.sentience==='object')for(const k of ['motive','trigger','limit','memory'])S.sentience[k]=clean(old.sentience[k],155);
   if(Array.isArray(old.dungeonReactions))S.dungeonReactions=old.dungeonReactions.filter(x=>own(S.ecology,x?.evidence)&&typeof x?.action==='string').slice(-9).map(x=>({evidence:x.evidence,action:clean(x.action,150)}));
   for(const name of ['puzzleElements','puzzleAttempts'])if(old[name]&&typeof old[name]==='object'&&!Array.isArray(old[name]))for(const [k,v] of Object.entries(old[name]).slice(0,20))if(own(S.puzzles,k)){
    if(name==='puzzleElements'&&v&&typeof v==='object'&&!Array.isArray(v)){S.puzzleElements[k]=Object.create(null);for(const [element,fact] of Object.entries(v).slice(0,10))if(idOK(element)&&typeof fact==='string')S.puzzleElements[k][element]=clean(fact,155);}
    if(name==='puzzleAttempts'&&Array.isArray(v))S.puzzleAttempts[k]=v.filter(z=>typeof z?.attempt==='string'&&typeof z?.feedback==='string').slice(-5).map(z=>({attempt:clean(z.attempt,155),feedback:clean(z.feedback,155)}));
   }
   if(old.site&&typeof old.site==='object'&&!Array.isArray(old.site))for(const [room,facts] of Object.entries(old.site).slice(0,35))if(own(S.rooms,room)&&facts&&typeof facts==='object'){S.site[room]=Object.create(null);for(const [k,v] of Object.entries(facts).slice(0,8))if(supported.site.includes(k)&&typeof v==='string')S.site[room][k]=clean(v,155);}
   if(old.objectives&&typeof old.objectives==='object'&&!Array.isArray(old.objectives))for(const [k,v] of Object.entries(old.objectives).slice(0,20))if(idOK(k)&&supported.objective.includes(v?.type)&&['open','done','failed'].includes(v?.status))S.objectives[k]={type:v.type,status:v.status,evidence:clean(v.evidence,155)};
   if(old.aftermath&&typeof old.aftermath==='object'&&!Array.isArray(old.aftermath))for(const [k,v] of Object.entries(old.aftermath).slice(0,25))if(idOK(k)&&typeof v==='string')S.aftermath[k]=clean(v,155);
   if(old.companions&&typeof old.companions==='object')for(const [k,v] of Object.entries(old.companions))if(own(S.companions,k))for(const field of ['morale','condition','task'])if(typeof v?.[field]==='string')S.companions[k][field]=clean(v[field],155);
   if(Array.isArray(old.recent))S.recent=old.recent.filter(x=>typeof x==='string').slice(-7).map(x=>clean(x,155));
   if(old.last&&Number.isSafeInteger(old.last.turn)&&typeof old.last.cmd==='string')S.last={turn:old.last.turn,cmd:old.last.cmd.slice(0,500),note:clean(old.last.note,150)};
   // Refuse a normalization that would discard any non-ephemeral fact from an older checkpoint.
   const preserves=(a,b)=>{if(a===null||typeof a!=='object')return a===b;if(!b||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a)&&a.length!==b.length)return false;return Object.keys(a).every(k=>Object.prototype.hasOwnProperty.call(b,k)&&preserves(a[k],b[k]));};
   if(Object.keys(old).some(k=>!['recent','last'].includes(k)&&(!Object.prototype.hasOwnProperty.call(S,k)||!preserves(old[k],S[k]))))return;
  }
 }catch(_){return; /* Do not replace malformed prior state. */}}
 const m=/^\/crawl\s+(on|off|status|reset|mode|profile|room|link|unlock|reveal|shortcut|enter|move|retreat|room-state|resource|spend|hazard|clue|trigger|bypass|puzzle|loot|boss|boon|run|zone|assign|landmark|orientation|rest|evidence|reaction|encounter|encounter-state|companion|hint|inventory|carry|hub|hub-event|phase|build|variation|failure|sentience|dungeon-react|companion-state|puzzle-element|puzzle-attempt|site|objective|aftermath)(?:\s*(?:\|\s*|\s+)(.*))?$/i.exec(msg);
 let note='';
 const addNotice=t=>{note=t;S.recent.push(t);S.recent=S.recent.slice(-5);};
 const link=(x,y)=>S.links.find(l=>(l.from===x&&l.to===y)||(l.from===y&&l.to===x));
 const hasRoom=x=>own(S.rooms,id(x));
 const verified=v=>proof(v).length>=8;
 if(m&&S.last&&turn<=S.last.turn&&!(turn===S.last.turn&&S.last.cmd===msg))return;
 if(m&&turn>=0&&S.last?.turn===turn&&S.last?.cmd===msg){note=S.last.note;}
 else if(m){
  const op=m[1].toLowerCase(),p=String(m[2]??'').split('|').map(x=>x.trim());
  const x=id(p[0]),y=id(p[1]);
  if(op==='on'){S.on=true;addNotice('Dungeon mechanics ON; no automatic travel or encounter.');}
  else if(op==='off'){S.on=false;addNotice('Dungeon mechanics OFF; stored cartography retained.');}
  else if(op==='status'){note='Rooms '+Object.keys(S.rooms).length+', links '+S.links.length+', position '+(S.position||'unknown')+', run '+S.run.number+'/'+S.run.status+'.';}
  else if(op==='reset'){addNotice('Use the exact /crawl reset command to clear the optional journal.');}
  else if(op==='mode'){
   const mode=String(p[0]??'').toLowerCase(),name=clean(p[1],70);
   if(p.length!==2||!supported.mode.includes(mode)||!name)addNotice('Mode requires persistent/roguelike/hybrid and dungeon name.');
   else if(Object.keys(S.rooms).length||S.run.number)addNotice('Mode fixed once dungeon rooms or runs exist; reset intentionally to change.');
   else{S.mode=mode;S.name=name;S.on=true;addNotice('Dungeon mode '+mode+' set without imposing a franchise or death model.');}
  }else if(op==='profile'){
   const field=String(p[0]??'').toLowerCase(),value=proof(p[1]);
   if(p.length!==2||!profileKeys.includes(field)||!verified(value))addNotice('World profile requires supported field and established canon.');
   else{S.profile[field]=value;addNotice('World canon '+field+' recorded; scenario logic takes precedence.');}
  }else if(op==='room'){
   const type=String(p[1]??'').toLowerCase(),description=proof(p[2]);
   if(p.length!==3||!idOK(x)||!supported.room.includes(type)||!verified(description))addNotice('Room requires ID, type and descriptive anchor.');
   else if(own(S.rooms,x))addNotice('Existing room cannot be silently overwritten; use room-state for changes.');
   else if(Object.keys(S.rooms).length>=45)addNotice('Room registry full.');
   else{S.rooms[x]={type,description,state:'unknown'};addNotice('Room '+x+' registered; no one travelled there.');}
  }else if(op==='link'||op==='shortcut'){
   const state=op==='shortcut'?'open':String(p[2]??'').toLowerCase();
   // Shortcut syntax uses: shortcut | from | to | opened | evidence.
   const evidence=proof(p[3]);
   if(p.length!==4||!idOK(x)||!idOK(y)||x===y||!hasRoom(x)||!hasRoom(y)||!supported.link.includes(state)||!verified(evidence)||(op==='shortcut'&&p[2]?.toLowerCase()!=='opened'))addNotice('Route requires two distinct existing rooms, valid state and evidence.');
   else if(link(x,y))addNotice('Route already registered; unlock or reveal a gated route, do not duplicate it.');
   else if(S.links.length>=90)addNotice('Route registry full.');
   else{S.links.push({from:x,to:y,state,detail:evidence,shortcut:op==='shortcut'});addNotice('Link '+x+' ↔ '+y+' recorded '+state+'; not an automatic transition.');}
  }else if(op==='unlock'||op==='reveal'){
   const l=link(x,y),e=proof(p[2]);
   if(p.length!==3||!l||!verified(e))addNotice('Requires registered link and established access evidence.');
   else if(op==='unlock'&&l.state!=='locked'&&l.state!=='blocked')addNotice('Only locked/blocked access can be unlocked; secrets require reveal.');
   else if(op==='reveal'&&l.state!=='secret')addNotice('Only a secret passage can be revealed.');
   else{l.state='open';l.detail=e;addNotice('Previously restricted link opened by documented scene.');}
  }else if(op==='enter'){
   const e=proof(p[1]);
   if(p.length!==2||!hasRoom(x)||!verified(e))addNotice('Entrance declaration requires known room and established scene.');
   else if(S.position)addNotice('Already positioned in dungeon; use a connected route or documented retreat.');
   else if(!['entrance','exit','safe'].includes(S.rooms[x].type))addNotice('Initial entry must be an established entrance, exit or safe checkpoint, not an arbitrary room.');
   else{S.position=x;S.rooms[x].state='visited';addNotice('Initial dungeon position recorded: '+x+'.');}
  }else if(op==='move'){
   const e=proof(p[1]),l=link(S.position,x);
   if(p.length!==2||!hasRoom(x)||!verified(e)||!S.position)addNotice('Movement requires an established room, current position and observed action.');
   else if(!l||l.state!=='open')addNotice('Movement blocked: no verified open route to '+x+'.');
   else{S.position=x;if(S.rooms[x].state==='unknown')S.rooms[x].state='visited';addNotice('Confirmed location changed to '+x+'. Player action not invented.');}
  }else if(op==='retreat'){
   if(p.length!==1||!verified(p[0]))addNotice('Retreat requires confirmed extraction and route/access evidence.');
   else if(!S.position)addNotice('No current expedition position.');
   else{S.position='';S.run.last='retreated: '+proof(p[0]);addNotice('Retreat confirmed; mapped rooms and persistent facts retained.');}
  }else if(op==='room-state'){
   const state=String(p[1]??'').toLowerCase(),e=proof(p[2]);
   if(p.length!==3||!hasRoom(x)||!['visited','cleared','changed'].includes(state)||!verified(e))addNotice('Room status needs known room, valid state and evidence.');
   else{S.rooms[x].state=state;addNotice('Room '+x+' state='+state+' confirmed; monsters/items not changed automatically.');}
  }else if(op==='resource'||op==='spend'){
   const n=Number(p[1]),e=proof(p[2]);
   if(p.length!==3||!idOK(x)||!Number.isSafeInteger(n)||n<0||n>99999||(op==='spend'&&n===0)||!verified(e))addNotice('Resource action requires ID, valid nonnegative quantity and confirmed event.');
   else if(!own(S.resources,x)&&Object.keys(S.resources).length>=24)addNotice('Resource registry full.');
   else if(op==='spend'&&(S.resources[x]??0)<n)addNotice('Insufficient established resources; no overdraft.');
   else{S.resources[x]=op==='resource'?n:S.resources[x]-n;addNotice('Resource '+x+' now '+S.resources[x]+' (observed only).');}
  }else if(op==='hazard'){
   const name=id(p[1]),kind=String(p[2]??'').toLowerCase(),e=proof(p[3]);
   if(p.length!==4||!hasRoom(x)||!idOK(name)||!supported.hazard.includes(kind)||!verified(e))addNotice('Hazard requires room, ID, type and setup.');
   else if(own(S.hazards,x+':'+name))addNotice('Hazard exists; use clue/trigger/bypass to change its state.');
   else if(Object.keys(S.hazards).length>=30)addNotice('Hazard registry full.');
   else{S.hazards[x+':'+name]={room:x,name,kind,detail:e,clue:'',status:'armed'};addNotice('Hazard armed; player not injured, trap not triggered.');}
  }else if(op==='clue'||op==='trigger'||op==='bypass'){
   const hazard=S.hazards[x+':'+y],e=proof(p[2]);
   if(p.length!==3||!hazard||!verified(e))addNotice('Hazard action requires known room/hazard and concrete scene evidence.');
   else if(op==='clue'){hazard.clue=e;addNotice('Observable danger clue recorded; not necessarily understood by player.');}
   else if(hazard.status!=='armed')addNotice('Hazard already resolved, do not trigger twice.');
   else if(op==='trigger'&&!hazard.clue)addNotice('Untelegraphed trap blocked; document an observable clue first.');
   else{hazard.status=op==='trigger'?'triggered':'bypassed';addNotice('Hazard '+hazard.status+' by established event; no injury is automatically assigned.');}
  }else if(op==='puzzle'||op==='loot'){
   const room=id(p[1]),state=String(p[2]??'').toLowerCase(),e=proof(p[3]);
   if(p.length!==4||!idOK(x)||!hasRoom(room)||!supported[op].includes(state)||!verified(e))addNotice('Puzzle/loot requires ID, existing room, valid status and observed evidence.');
   else if(!own(S[op==='puzzle'?'puzzles':'loot'],x)&&Object.keys(S[op==='puzzle'?'puzzles':'loot']).length>=25)addNotice('Registry full.');
   else{const ref=op==='puzzle'?S.puzzles:S.loot,old=ref[x];
    if(old&&old.room!==room)addNotice('Cannot teleport puzzle/loot between rooms; require explicit migration process.');
    else if(old&&((op==='puzzle'&&old.state==='solved'&&state==='open')||(op==='loot'&&old.state==='claimed'&&state==='discovered')))addNotice('Cannot undo solved puzzle or claimed loot without a new canon event.');
    else{ref[x]={room,state,feedback:e,evidence:e};addNotice(op+' '+x+'='+state+' confirmed; no auto-reward or player action.');}}
  }else if(op==='boss'){
   const action=String(p[0]??'').toLowerCase();
   if(['clue','phase','outcome'].includes(action)){
    const name=id(p[1]),boss=S.bosses[name];
    if(!boss){addNotice('Unknown boss; establish boss and arena first.');}
    else if(action==='clue'){
     const e=proof(p[2]);if(p.length!==3||!verified(e))addNotice('Boss clue needs evidence.');else{boss.clue=e;addNotice('Boss mechanic clue registered; reveal only if scene supports it.');}
    }else if(action==='phase'){
     const stage=Number(p[2]),e=proof(p[3]);
     if(p.length!==4||!Number.isInteger(stage)||stage<2||stage>3||stage!==boss.phase+1||!boss.clue||boss.outcome||!verified(e))addNotice('Boss phase needs preceding clue, sequential phase and evidence; no auto-win.');
     else{boss.phase=stage;addNotice('Boss phase advanced to '+stage+' by confirmed scene.');}
    }else{
     const outcome=String(p[2]??'').toLowerCase(),e=proof(p[3]);
     if(p.length!==4||!supported.outcome.includes(outcome)||boss.outcome||!verified(e))addNotice('Boss outcome requires unresolved boss, supported alternative and confirmed evidence.');
     else{boss.outcome=outcome;addNotice('Boss resolved as '+outcome+'; failure may be nonlethal or negotiated.');}
    }
   }else{
    const room=id(p[1]),premise=proof(p[2]);
    if(p.length!==3||!idOK(action)||!hasRoom(room)||!verified(premise))addNotice('Boss needs ID, established arena, premise.');
    else if(own(S.bosses,action))addNotice('Boss exists; use clue, phase or outcome.');
    else if(Object.keys(S.bosses).length>=25)addNotice('Boss registry full.');
    else{S.bosses[action]={room,premise,phase:1,clue:'',outcome:''};addNotice('Boss '+action+' registered; no battle started.');}
   }
  }else if(op==='boon'){
   const scope=String(p[1]??'').toLowerCase(),e=proof(p[2]);
   if(p.length!==3||!idOK(x)||!['temporary','persistent'].includes(scope)||!verified(e))addNotice('Boon or curse needs ID, declared duration, effect and tradeoff.');
   else if(!own(S.modifiers,x)&&Object.keys(S.modifiers).length>=24)addNotice('Modifier registry full.');
   else{S.modifiers[x]={scope,detail:e};addNotice('Modifier '+x+'='+scope+' confirmed; no hidden numeric boost.');}
  }else if(op==='zone'){
   const field=String(p[1]??'').toLowerCase(),fact=proof(p[2]);
   if(p.length!==3||!idOK(x)||!supported.zone.includes(field)||!verified(fact))addNotice('Zone needs ID, supported field, and established thematic fact.');
   else if(!own(S.zones,x)&&Object.keys(S.zones).length>=15)addNotice('Zone registry full.');
   else{if(!own(S.zones,x))S.zones[x]=Object.create(null);S.zones[x][field]=fact;addNotice('Zone '+x+' '+field+' recorded without auto-generating rooms.');}
  }else if(op==='assign'){
   const e=proof(p[2]);
   if(p.length!==3||!hasRoom(x)||!own(S.zones,y)||!verified(e))addNotice('Assign requires known room, existing zone, and in-world reason.');
   else if(S.rooms[x].zone&&S.rooms[x].zone!==y)addNotice('Room zone established already; do not silently teleport its geography.');
   else{S.rooms[x].zone=y;addNotice('Room '+x+' is assigned to '+y+'; no path or travel created.');}
  }else if(op==='landmark'){
   const e=proof(p[2]),key=x+':'+y;
   if(p.length!==3||!hasRoom(x)||!idOK(y)||!verified(e))addNotice('Landmark requires room, ID, and observable signature.');
   else if(own(S.landmarks,key))addNotice('Landmark already canon; do not rename or move it without specific world cause.');
   else if(Object.keys(S.landmarks).length>=60)addNotice('Landmark registry full.');
   else{S.landmarks[key]={room:x,detail:e};addNotice('Stable landmark registered; discoverability depends on observation.');}
  }else if(op==='orientation'){
   const phase=String(p[0]??'').toLowerCase(),e=proof(p[1]);
   if(p.length!==2||!['lost','recovered'].includes(phase)||!verified(e))addNotice('Orientation needs lost/recovered and a cause or recoverable cue.');
   else if(phase==='recovered'&&S.orientation.status!=='lost')addNotice('No lost state to recover.');
   else{S.orientation={status:phase==='lost'?'lost':'known',reason:e};addNotice('Orientation '+S.orientation.status+'; no teleport or resource cost inferred.');}
  }else if(op==='rest'){
   const act=String(p[0]??'').toLowerCase(),room=id(p[1]),recovery=proof(p[2]),e=proof(p[3]);
   if(p.length!==4||!['plan','resolve','interrupt'].includes(act)||!hasRoom(room)||room!==S.position||!verified(recovery)||!verified(e))addNotice('Rest needs current known room, proposed recovery/risk and confirmed evidence.');
   else if(act==='plan'){S.rest={status:'planned',room,recovery,basis:e};addNotice('Rest intention recorded; no restoration or time advance occurred.');}
   else if(S.rest.status!=='planned'||S.rest.room!==room)addNotice('Only a planned rest at the current room may resolve or be interrupted.');
   else{S.rest={status:act==='resolve'?'resolved':'interrupted',room,recovery,basis:e};addNotice('Rest '+S.rest.status+'; healing, patrols and resources remain independent observed changes.');}
  }else if(op==='evidence'){
   const room=id(p[1]),kind=String(p[2]??'').toLowerCase(),e=proof(p[3]);
   if(p.length!==4||!idOK(x)||!hasRoom(room)||!supported.trace.includes(kind)||!verified(e))addNotice('Ecology evidence needs unique ID, room, trace type and observable fact.');
   else if(own(S.ecology,x))addNotice('Evidence already established; cannot replace its origin silently.');
   else if(Object.keys(S.ecology).length>=45)addNotice('Evidence registry full.');
   else{S.ecology[x]={room,kind,detail:e};addNotice('Trace '+x+' recorded. Awareness by enemies remains unproven.');}
  }else if(op==='reaction'){
   const evidence=id(p[1]),e=proof(p[2]);
   if(p.length!==3||!idOK(x)||!own(S.ecology,evidence)||!verified(e))addNotice('NPC reaction needs known evidence, actor ID and visible response.');
   else if(S.reactions.some(v=>v.actor===x&&v.evidence===evidence&&v.action===e))addNotice('Identical NPC reaction already recorded.');
   else if(S.reactions.length>=12)addNotice('NPC reaction registry full; prior observations retained.');
   else{S.reactions.push({actor:x,evidence,action:e});addNotice('Documented NPC reaction to '+evidence+'; no enemy omniscience implied.');}
  }else if(op==='encounter'){
   const room=id(p[1]),type=String(p[2]??'').toLowerCase(),fact=proof(p[3]);
   if(p.length!==4||!idOK(x)||!hasRoom(room)||!supported.encounter.includes(type)||!verified(fact))addNotice('Encounter needs unique ID, room, type and contextual premise.');
   else if(own(S.encounters,x))addNotice('Encounter exists; update its state with a witnessed event.');
   else if(Object.keys(S.encounters).length>=35)addNotice('Encounter registry full.');
   else{S.encounters[x]={room,type,description:fact,status:'pending',last:''};addNotice('Encounter prepared; hostility and actual start are not inferred.');}
  }else if(op==='encounter-state'){
   const status=String(p[1]??'').toLowerCase(),e=proof(p[2]),enc=S.encounters[x];
   if(p.length!==3||!enc||!supported.encounterState.includes(status)||!verified(e))addNotice('Encounter-state needs existing encounter, status and observed scene.');
   else if(['resolved','avoided'].includes(enc.status))addNotice('Encounter already closed; do not reopen without a new encounter.');
   else{enc.status=status;enc.last=e;addNotice('Encounter '+x+' '+status+' by established events, never automatic combat.');}
  }else if(op==='companion'){
   const role=proof(p[1]),limit=proof(p[2]),e=proof(p[3]);
   if(p.length!==4||!idOK(x)||!role||!verified(limit)||!verified(e))addNotice('Companion needs ID, role, limitation and established presence.');
   else if(!own(S.companions,x)&&Object.keys(S.companions).length>=12)addNotice('Companion registry full.');
   else{S.companions[x]={role,limit,evidence:e};addNotice('Companion abilities and limits registered; player decisions remain open.');}
  }else if(op==='hint'){
   const npc=id(p[1]),level=String(p[2]??'').toLowerCase(),e=proof(p[3]);
   if(p.length!==4||!own(S.puzzles,x)||!own(S.companions,npc)||!supported.hint.includes(level)||!verified(e))addNotice('Puzzle hint needs known puzzle and established companion with observed clue.');
   else if(S.hints[x]?.some(v=>v.companion===npc&&v.level===level&&v.evidence===e))addNotice('Identical companion hint already recorded.');
   else if((!own(S.hints,x)&&Object.keys(S.hints).length>=20)||(S.hints[x]?.length||0)>=4)addNotice('Companion hint registry full; prior clues retained.');
   else{if(!own(S.hints,x))S.hints[x]=[];S.hints[x].push({companion:npc,level,evidence:e});addNotice('Partial companion clue recorded; puzzle not auto-solved.');}
  }else if(op==='inventory'){
   const where=String(p[1]??'').toLowerCase(),burden=String(p[2]??'').toLowerCase(),e=proof(p[3]);
   if(p.length!==4||!idOK(x)||!supported.inventory.includes(where)||!supported.burden.includes(burden)||!verified(e))addNotice('Inventory item needs state, bulk and explicit observed transfer.');
   else if(!own(S.inventory,x)&&Object.keys(S.inventory).length>=35)addNotice('Inventory registry full.');
   else{S.inventory[x]={where,burden,evidence:e};addNotice('Inventory fact registered; burden effects not invented automatically.');}
  }else if(op==='carry'){
   const status=String(p[0]??'').toLowerCase(),e=proof(p[1]);
   if(p.length!==2||!['normal','strained','overloaded'].includes(status)||!verified(e))addNotice('Carry needs condition and explicit player-established evidence.');
   else{S.carry={status,evidence:e};addNotice('Carrying state '+status+' confirmed; does not decide player endurance.');}
  }else if(op==='hub'){
   const detail=proof(p[1]),e=proof(p[2]);
   if(p.length!==3||!idOK(x)||!verified(detail)||!verified(e))addNotice('Hub requires ID, actual services and local establishment.');
   else if(S.hub.id&&S.hub.id!==x)addNotice('Existing hub is canon; another needs explicit separate route/module.');
   else{S.hub.id=x;S.hub.detail=detail;addNotice('Hub established; not a consequence-free reset menu.');}
  }else if(op==='hub-event'){
   const e=proof(p[1]);
   if(p.length!==2||!idOK(x)||!S.hub.id||!verified(e))addNotice('Hub event needs established base, service/action ID and real consequence.');
   else if(S.hub.recent.includes(x+': '+e))addNotice('Identical hub event already recorded.');
   else if(S.hub.recent.length>=6)addNotice('Hub event registry full; prior events retained.');
   else{S.hub.recent.push(x+': '+e);addNotice('Hub event recorded; no automatic healing, shopping or training.');}
  }else if(op==='phase'){
   const phase=String(p[0]??'').toLowerCase(),e=proof(p[1]);
   if(p.length!==2||!supported.phase.includes(phase)||!verified(e))addNotice('Run phase needs supported stage and observed progression.');
   else if(S.run.status!=='active'&&phase!=='hub'&&phase!=='return')addNotice('Expedition stages require active run.');
   else{S.run.phase=phase;S.run.last=e;addNotice('Run phase '+phase+' recorded without forced progression.');}
  }else if(op==='build'){
   const focus=proof(p[0]),e=proof(p[1]);
   if(p.length!==2||!focus||!verified(e)||S.run.status!=='active')addNotice('Build needs active expedition, tactic and observed strategic choice.');
   else{S.run.build={focus,basis:e};addNotice('Build '+focus+' tracked; synergy not invented.');}
  }else if(op==='variation'){
   const type=String(p[1]??'').toLowerCase(),e=proof(p[2]);
   if(p.length!==3||!idOK(x)||!supported.variation.includes(type)||!verified(e))addNotice('Variation needs ID, thematic type and canonical cause.');
   else if(own(S.variations,x))addNotice('Variant already recorded; avoid contradiction.');
   else if(Object.keys(S.variations).length>=30)addNotice('Variation registry full.');
   else{S.variations[x]={type,reason:e};addNotice('Thematic variation stored. Not a random event or free spawn.');}
  }else if(op==='failure'){
   const type=String(p[0]??'').toLowerCase(),e=proof(p[1]);
   if(p.length!==2||!['cost','learning'].includes(type)||!verified(e)||S.run.status!=='active')addNotice('Failure consequence needs active run, cost or learning, and observed fact.');
   else if(S.run.consequences.some(x=>x.type===type&&x.fact===e))addNotice('Identical run consequence already recorded.');
   else if(S.run.consequences.length>=6)addNotice('Run consequence registry full; retain established facts and consolidate explicitly before closing.');
   else{S.run.consequences.push({type,fact:e});addNotice('Run consequence '+type+' recorded; no result inferred.');}
  }else if(op==='sentience'){
   const field=String(p[0]??'').toLowerCase(),fact=proof(p[1]);
   if(p.length!==2||!['motive','trigger','limit','memory'].includes(field)||!verified(fact))addNotice('Sentience requires specific motive, trigger, limit or memory fact.');
   else{S.sentience[field]=fact;addNotice('Dungeon entity '+field+' recorded; reactions cannot be arbitrary.');}
  }else if(op==='dungeon-react'){
   const e=proof(p[1]);
   if(p.length!==2||!own(S.ecology,x)||!verified(e)||!S.sentience.motive||!S.sentience.trigger||!S.sentience.limit)addNotice('Living dungeon reaction needs trace, motive, trigger, limit, witnessed evidence.');
   else if(S.dungeonReactions.some(v=>v.evidence===x&&v.action===e))addNotice('Identical dungeon reaction already recorded.');
   else if(S.dungeonReactions.length>=9)addNotice('Dungeon reaction registry full; prior observations retained.');
   else{S.dungeonReactions.push({evidence:x,action:e});addNotice('Observed dungeon response logged, not retroactively generated.');}
  }else if(op==='companion-state'){
   const field=String(p[1]??'').toLowerCase(),fact=proof(p[2]),e=proof(p[3]);
   if(p.length!==4||!own(S.companions,x)||!['morale','condition','task'].includes(field)||!fact||!verified(e))addNotice('Companion state needs known actor, valid field, fact and observed evidence.');
   else{S.companions[x][field]=fact;addNotice('Companion '+x+' '+field+' updated by observed event only.');}
  }else if(op==='puzzle-element'){
   const fact=proof(p[2]);
   if(p.length!==3||!own(S.puzzles,x)||!idOK(y)||!verified(fact))addNotice('Puzzle element needs known puzzle, ID, and observable component.');
   else if(!own(S.puzzleElements,x)&&Object.keys(S.puzzleElements).length>=20)addNotice('Puzzle detail registry full.');
   else{if(!own(S.puzzleElements,x))S.puzzleElements[x]=Object.create(null);
    if(own(S.puzzleElements[x],y))addNotice('Puzzle element exists; do not silently change its established shape.');
    else if(Object.keys(S.puzzleElements[x]).length>=10)addNotice('Puzzle element limit reached.');
    else{S.puzzleElements[x][y]=fact;addNotice('Interactable element recorded. No solution or player choice inferred.');}}
  }else if(op==='puzzle-attempt'){
   const attempt=proof(p[1]),feedback=proof(p[2]);
   if(p.length!==3||!own(S.puzzles,x)||!verified(attempt)||!verified(feedback))addNotice('Puzzle attempt needs existing puzzle, confirmed attempted action, observed feedback.');
   else if(S.puzzleAttempts[x]?.some(v=>v.attempt===attempt&&v.feedback===feedback))addNotice('Identical puzzle attempt and feedback already recorded.');
   else if((!own(S.puzzleAttempts,x)&&Object.keys(S.puzzleAttempts).length>=20)||(S.puzzleAttempts[x]?.length||0)>=5)addNotice('Puzzle attempt registry full; prior evidence retained.');
   else{if(!own(S.puzzleAttempts,x))S.puzzleAttempts[x]=[];S.puzzleAttempts[x].push({attempt,feedback});addNotice('Puzzle feedback recorded; success requires separate explicit puzzle state update.');}
  }else if(op==='site'){
   const field=String(p[1]??'').toLowerCase(),fact=proof(p[2]),e=proof(p[3]);
   if(p.length!==4||!hasRoom(x)||!supported.site.includes(field)||!fact||!verified(e))addNotice('Site needs room, observation field, value, and witnessed evidence.');
   else if(!own(S.site,x)&&Object.keys(S.site).length>=35)addNotice('Site registry full; established conditions retained.');
   else{if(!own(S.site,x))S.site[x]=Object.create(null);S.site[x][field]=fact;addNotice('Site '+x+' '+field+' observed; no invented damage or resource usage.');}
  }else if(op==='objective'){
   const type=String(p[1]??'').toLowerCase(),status=String(p[2]??'').toLowerCase(),e=proof(p[3]);
   if(p.length!==4||!idOK(x)||!supported.objective.includes(type)||!['open','done','failed'].includes(status)||!verified(e))addNotice('Objective needs ID, type, open/done/failed state and observed cause.');
   else if(!own(S.objectives,x)&&Object.keys(S.objectives).length>=20)addNotice('Objective registry full.');
   else if(own(S.objectives,x)&&S.objectives[x].type!==type)addNotice('Objective type established, cannot switch without new objective.');
   else if(own(S.objectives,x)&&S.objectives[x].status!=='open'&&status==='open')addNotice('Resolved objective cannot silently reopen.');
   else{S.objectives[x]={type,status,evidence:e};addNotice('Objective '+x+' '+status+' from established scene; no player action chosen.');}
  }else if(op==='aftermath'){
   const fact=proof(p[1]);
   if(p.length!==2||!idOK(x)||!verified(fact))addNotice('Aftermath needs persistent event ID and concrete consequence.');
   else if(!own(S.aftermath,x)&&Object.keys(S.aftermath).length>=25)addNotice('Aftermath registry full.');
   else{S.aftermath[x]=fact;addNotice('Persistent aftermath recorded for future scenes.');}
  }else if(op==='run'){
   const phase=String(p[0]??'').toLowerCase(),e=proof(p[1]);
   if(p.length!==2||!['begin','fail','extract','complete'].includes(phase)||!verified(e))addNotice('Run requires phase and established story event.');
   else if(phase==='begin'){
    if(S.run.status==='active'||S.run.number>=99999)addNotice('Run already active or run counter full; do not duplicate.');
    else{S.run.number+=1;S.run.status='active';S.run.last=e;S.run.phase='early';S.run.build={focus:'',basis:''};S.run.consequences=[];addNotice('Run '+S.run.number+' started; persistent map, traces and learned facts retained.');}
   }else if(S.run.status!=='active')addNotice('Only an active run can be resolved.');
   else if(phase==='fail'&&!['cost','learning'].every(x=>S.run.consequences.some(z=>z.type===x)))addNotice('Failure needs at least one documented cost and one persistent learning before declaring the run failed.');
   else if(phase==='complete'&&Object.values(S.objectives).some(v=>v.status!=='done'))addNotice('Declared objectives remain unresolved; completion refused.');
   else if(phase==='complete'&&Object.values(S.rooms).some(v=>v.type==='exit')&&S.rooms[S.position]?.type!=='exit')addNotice('Declared exit has not been reached; completion refused.');
   else if(S.memory.length+S.run.consequences.filter(z=>!S.memory.some(x=>x.type===z.type&&x.fact===z.fact)).length>12)addNotice('Persistent consequence capacity reached; do not erase established facts to close a run.');
   else{S.run.status={fail:'failed',extract:'extracted',complete:'completed'}[phase];S.run.last=e;S.run.phase='return';
    for(const [k,v] of Object.entries(S.modifiers))if(v.scope==='temporary')delete S.modifiers[k];
    for(const x of S.run.consequences)if(!S.memory.some(v=>v.type===x.type&&v.fact===x.fact))S.memory.push({type:x.type,fact:x.fact});
    addNotice('Run '+S.run.number+' '+S.run.status+'; temporary modifiers reset; recorded costs and learning retained.');}
  }
  if(turn>=0)S.last={turn,cmd:msg,note};
 }
 if(!m&&!S.on&&previous===null)return;
 const view=[`Dungeon ${S.name}; mode=${S.mode}; engine ${S.on?'ON':'OFF'}; run=${S.run.number}/${S.run.status}; position=${S.position||'unknown'}.`,
  'Room movement, trap activation, resource spending, loot acquisition, boss outcomes and player actions are NEVER automatic. Director commands assert observed facts; they do not supply player consent.',
  'Respect dungeon canon, spatial continuity, established entrances, exits, safe-room limits, retreat rules, physical constraints and actor autonomy.'];
 if(S.on){
  const here=S.rooms[S.position];
  if(S.position&&here?.zone&&S.zones[here.zone]){const z=S.zones[here.zone];view.push('Zone '+here.zone+': '+Object.entries(z).slice(0,4).map(([k,v])=>k+'='+v).join('; ')+'.');}
  if(S.orientation.status==='lost')view.push('Orientation lost: '+S.orientation.reason+'. Keep last known position, cues and recovery options, never teleport.');
  if(S.rest.status==='planned')view.push('Rest proposal in '+S.rest.room+': '+S.rest.recovery+'; '+S.rest.basis+'. Still pending; no healing or time advance.');
  if(S.carry.status!=='unknown')view.push('Established carrying pressure '+S.carry.status+'; changes in stamina require separate observed events.');
  if(S.run.status==='active'&&S.run.build.focus)view.push('Current build '+S.run.build.focus+': '+S.run.build.basis+'.');
  if(here)view.push('Current room '+S.position+' ('+here.type+', '+here.state+'): '+here.description+'.');
  if(S.position){const adj=S.links.filter(l=>l.from===S.position||l.to===S.position).slice(0,9);
   for(const l of adj){if(l.state==='secret')continue;const next=l.from===S.position?l.to:l.from;
    view.push('Path '+next+': '+l.state+(l.shortcut?' shortcut':'')+'; '+l.detail+'.');}
   const hazards=Object.values(S.hazards).filter(h=>h.room===S.position&&h.status==='armed').slice(0,3);
   for(const h of hazards)if(h.clue)view.push('Visible clue of hazard '+h.name+': '+h.clue+'. Do not force player to trigger.');
   for(const [name,l] of Object.entries(S.landmarks).filter(([,l])=>l.room===S.position).slice(0,4))view.push('Established landmark '+name+': '+l.detail+'.');
   for(const [name,e] of Object.entries(S.ecology).filter(([,e])=>e.room===S.position).slice(-3))view.push('Visible trace '+name+' ('+e.kind+'): '+e.detail+'. NPC knowledge depends on observation.');
   for(const [name,e] of Object.entries(S.encounters).filter(([,e])=>e.room===S.position).slice(-2))view.push('Encounter '+name+' '+e.type+'/'+e.status+': '+e.description+'.');
   for(const [name,p] of Object.entries(S.hints).filter(([name])=>S.puzzles[name]?.room===S.position).slice(0,2))for(const h of p.slice(-2))view.push('Companion hint '+name+' '+h.companion+'/'+h.level+': '+h.evidence+'.');
   if(S.site[S.position])view.push('Established site conditions: '+Object.entries(S.site[S.position]).map(([k,v])=>k+'='+v).join('; ')+'.');
   for(const [name,parts] of Object.entries(S.puzzleElements).filter(([name])=>S.puzzles[name]?.room===S.position).slice(0,2))view.push('Puzzle '+name+' interactables: '+Object.entries(parts).slice(0,4).map(([k,v])=>k+'='+v).join('; ')+'.');
   for(const [name,attempts] of Object.entries(S.puzzleAttempts).filter(([name])=>S.puzzles[name]?.room===S.position).slice(0,2))if(attempts.length)view.push('Puzzle '+name+' latest feedback: '+attempts.at(-1).feedback+'.');
   for(const h of Object.values(S.hazards).filter(h=>h.room===S.position&&h.status!=='armed').slice(0,2))view.push('Hazard '+h.name+' '+h.status+'.');
   for(const [name,p] of Object.entries(S.puzzles).filter(([,p])=>p.room===S.position).slice(0,2))view.push('Puzzle '+name+': '+p.state+'; '+p.feedback+'.');
  }
  if(/\b(?:torch|light|oil|food|water|supply|health|mana|ammo|potion|currency|resource|ration|magic|encumbrance)\b/i.test(msg))for(const [k,n] of Object.entries(S.resources).slice(0,8))view.push('Confirmed resource '+k+'='+n+'.');
  if(/\b(?:bag|backpack|carry|inventory|loot|burden|load)\b/i.test(msg))for(const [k,v] of Object.entries(S.inventory).slice(0,6))view.push('Item '+k+' '+v.where+'/'+v.burden+'.');
  if(/\b(?:retreat|fail|death|hub|rest|return|camp)\b/i.test(msg)){
   if(S.hub.id)view.push('Established hub '+S.hub.id+': '+S.hub.detail+'.');
   for(const x of S.memory.slice(-4))view.push('Persistent '+x.type+': '+x.fact+'.');
  }
  if(/\b(?:enemy|patrol|stalker|search|trace|track|noise|evidence)\b/i.test(msg))for(const e of S.reactions.slice(-3))view.push('Observed NPC response '+e.actor+' to '+e.evidence+': '+e.action+'.');
  if(/\b(?:boss|warden|guardian|final|arena)\b/i.test(msg))for(const [id,b] of Object.entries(S.bosses).slice(0,3))view.push('Boss '+id+' phase='+b.phase+' outcome='+(b.outcome||'unresolved')+'; do not auto-defeat.');
  if(/\b(?:goal|objective|mission|quest|rescue|escape|ritual|key)\b/i.test(msg))for(const [id,v] of Object.entries(S.objectives).slice(0,5))view.push('Objective '+id+' '+v.type+'/'+v.status+': '+v.evidence+'.');
  if(S.sentience.motive&&/\b(?:dungeon|sentient|living|curse|entity|react|shifting|remember)\b/i.test(msg)){
   view.push('Dungeon sentience motive='+S.sentience.motive+'; trigger='+S.sentience.trigger+'; limit='+S.sentience.limit+'. No arbitrary alteration.');
   for(const e of S.dungeonReactions.slice(-2))view.push('Observed dungeon response to '+e.evidence+': '+e.action+'.');
  }
  if(/\b(?:aftermath|repair|collapse|change|previous|memory|persistent)\b/i.test(msg))for(const [id,v] of Object.entries(S.aftermath).slice(-4))view.push('Persistent aftermath '+id+': '+v+'.');
  if(/\b(?:boon|curse|build|loadout|run|failure|death)\b/i.test(msg))for(const [id,b] of Object.entries(S.modifiers).slice(0,4))view.push('Effect '+id+' '+b.scope+': '+b.detail+'.');
  if(S.profile.retreat&&/\b(?:retreat|escape|exit|extraction|leave)\b/i.test(msg))view.push('Retreat canon: '+S.profile.retreat+'.');
  view.push('Provide orientation, sensory warning, spatial or resource pressure and a genuine open choice. Do not auto-solve puzzles, reveal secret corridors, teleport NPCs, or invent traps without clues.');
  view.push('Run phase '+S.run.phase+'; variation must respect theme and previous knowledge; boss outcomes can include negotiated, recruited, rescued or bypassed resolutions.');
 }
 const payload=JSON.stringify(S);
 if(payload.length<=22000)return {data:S,view:view.join('\n'),note};
}
// Historical optional director ledger. State and projection are separate here.
const DungeonJournal=(()=>{
 const clean=(s)=>String(s||'').replace(/\r/g,'');
 const bounded=(view,notice)=>{let o='Optional dated dungeon journal. Newer confirmed narrative facts supersede old entries.\n';for(const line of clean(view).split('\n')){if(!line||line.startsWith('OOC:'))continue;if(o.length+line.length+1>900)break;o+=line+'\n';}if(notice&&o.length+notice.length<1150)o+=notice;return o.trim();};
 function step(previous,message,count){
  if(previous&&(!previous.last||!Number.isSafeInteger(previous.last.turn)))return {changed:false,report:'Unverified historical checkpoint; prior state retained.',data:previous};
  if(previous&&count<=previous.last.turn){return {changed:false,report:count===previous.last.turn&&message===previous.last.cmd?previous.last.note:'Repeated or edited director event; no change.',data:previous};}
  if(!previous&&!/^\/crawl (?:on|mode)(?:\s|$)/.test(message))return {changed:false,report:'No optional director journal. Continue in prose, or initialize it deliberately.',data:previous};
  if(message==='/crawl reset')return {changed:true,data:null,report:'Only the optional dungeon journal was explicitly reset. Established story facts remain.'};
  try{const q=runHistoricalDungeon(previous,message,count);const data=q?.data;
    if(!data||data.v!=='0.15.0'||!data.last||data.last.turn!==count)return {changed:false,report:'No journal update; invalid input or capacity reached. Retain the prior checkpoint.',data:previous};
    const notice='Director result: '+String(data.last.note||'').slice(0,180)+'. No new player action inferred.';
    return {changed:true,data,report:bounded(q.view,notice)};
  }catch(_){return {changed:false,report:'Journal result invalid; prior state retained.',data:previous};}
 }
 function view(data,message=''){
  if(!data||!data.on)return '';const pos=data.position||'unknown',here=data.rooms?.[pos];
  const lines=[`Optional dated journal: ${data.name}; ${data.mode}; run ${data.run?.number}/${data.run?.status}; position ${pos}.`];
  const add=s=>{if(lines.join(' ').length+s.length+1<=660)lines.push(s);};
  const t=String(message).toLowerCase(),named=k=>typeof k==='string'&&k.length>1&&t.includes(k.replaceAll('_',' '));
  if(/\b(?:resource|supplies|supply|torch|ration|food|water|ammo|potion|inventory|spend|rest|carry)\b/i.test(t)){
   const resources=Object.entries(data.resources||{}).sort(([a],[b])=>Number(named(b))-Number(named(a))).slice(0,4);for(const [k,n] of resources)add(`Confirmed resource ${k}=${n}.`);
   for(const [k,v] of Object.entries(data.inventory||{}).filter(([k])=>named(k)).slice(0,3))add(`Item ${k}: ${v.where}/${v.burden}.`);
  }
  if(/\b(?:puzzle|lever|rune|clue|lock|inspect|mechanism)\b/i.test(t))for(const [k,v] of Object.entries(data.puzzles||{}).filter(([,v])=>v.room===pos).sort(([a],[b])=>Number(named(b))-Number(named(a))).slice(0,2)){
   add(`Local puzzle ${k}: ${v.state}; ${v.feedback}.`);const last=data.puzzleAttempts?.[k]?.at(-1);if(last)add(`Last confirmed attempt ${last.attempt}; feedback ${last.feedback}.`);
  }
  if(/\b(?:trap|hazard|clue|inspect|danger)\b/i.test(t))for(const v of Object.values(data.hazards||{}).filter(v=>v.room===pos&&(v.clue||v.status!=='armed')).slice(0,2))add(`Local hazard ${v.name}: ${v.status}${v.clue?'; observed clue '+v.clue:''}.`);
  if(/\b(?:return|retreat|failure|failed|hub|memory|cost|learning)\b/i.test(t))for(const v of (data.memory||[]).slice(-3))add(`Persistent ${v.type}: ${v.fact}.`);
  if(/\b(?:objective|goal|mission|quest|rescue|escape)\b/i.test(t))for(const [k,v] of Object.entries(data.objectives||{}).filter(([k])=>named(k)).slice(0,2))add(`Objective ${k}: ${v.status}; ${v.evidence}.`);
  if(here)add(`Room ${here.type}, ${here.state}.`);
  const exits=(data.links||[]).filter(l=>(l.from===pos||l.to===pos)&&l.state!=='secret').slice(0,5).map(l=>(l.from===pos?l.to:l.from)+' '+l.state);if(exits.length)add('Known exits '+exits.join(', ')+'.');
  return lines.join(' ')+' Newer confirmed narrative facts supersede this manual record.';
 }
 function relevant(data,message){
  if(!data?.on||typeof message!=='string'||!message||/\b(?:what is|how do(?:es)?|how would|explain|design a|review the|write a|discuss|in a videogame|in a video game|as a metaphor)\b/i.test(message))return false;
  if(data.position&&/\b(?:room|corridor|door|exit|route|backtrack|torch|ration|supplies|resource|inventory|loot|puzzle|lever|rune|clue|trap|hazard|boss|guardian|objective|retreat|inspect|rest)\b/i.test(message))return true;
  return /\b(?:return to (?:the )?hub|failed run|expedition memory|persistent consequence)\b/i.test(message);
 }
 return {step,view,relevant};
})();

const LegacyDungeonResolve=(()=>{
const G='roguelike';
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
    must((s.run===null||obj(s.run))&&Array.isArray(s.history)&&obj(s.meta)&&s.layout==='roguelike','Invalid roguelike snapshot; persistent/hybrid maps use existing Gameplay owner.');
    function validMap(m){return obj(m)&&id(m.id)&&Array.isArray(m.rooms)&&m.rooms.length>0&&m.rooms.every(id)&&new Set(m.rooms).size===m.rooms.length&&m.rooms.includes(m.entry)&&m.rooms.includes(m.exit)&&Array.isArray(m.edges)&&m.edges.every(x=>obj(x)&&m.rooms.includes(x.from)&&m.rooms.includes(x.to)&&x.from!==x.to&&typeof x.open==='boolean')&&Array.isArray(m.objectives)&&m.objectives.every(x=>obj(x)&&id(x.id)&&m.rooms.includes(x.room))&&new Set(m.objectives.map(x=>x.id)).size===m.objectives.length&&Array.isArray(m.loot??[])&&(m.loot??[]).every(x=>obj(x)&&id(x.id)&&m.rooms.includes(x.room)&&id(x.resource)&&int(x.quantity,1)&&typeof x.retain==='boolean')&&new Set((m.loot??[]).map(x=>x.id)).size===(m.loot??[]).length;}
    if(e.op==='start'){
      must(s.run===null&&id(e.runId)&&validMap(e.map)&&!s.history.some(x=>x.runId===e.runId||x.mapId===e.map.id),'Run already active or reused run/map ID or invalid map.');s.run={id:e.runId,map:copy(e.map),position:e.map.entry,resolved:[],loot:{}};result={runId:e.runId,position:s.run.position};
    }else{
      const r=s.run;must(obj(r)&&id(r.id)&&validMap(r.map)&&r.map.rooms.includes(r.position)&&Array.isArray(r.resolved)&&r.resolved.every(x=>r.map.objectives.some(y=>y.id===x))&&obj(r.loot),'No valid active run.');
      if(e.op==='move'){must(r.map.edges.some(x=>x.from===r.position&&x.to===e.to&&x.open),'No open directed edge.');r.position=e.to;result={position:r.position};}
      else if(e.op==='unlock'){must(e.evidence===true&&e.from===r.position,'Unlock requires confirmed evidence and current location.');const edge=r.map.edges.find(x=>x.from===e.from&&x.to===e.to&&!x.open);must(edge,'Unknown or already open edge.');edge.open=true;result={unlocked:e.to};}
      else if(e.op==='objective'){must(r.map.objectives.some(x=>x.id===e.objective&&x.room===r.position)&&!r.resolved.includes(e.objective),'Unknown, remote or resolved objective.');r.resolved.push(e.objective);result={resolved:e.objective};}
      else if(e.op==='loot'){const item=(r.map.loot??[]).find(x=>x.id===e.loot&&x.room===r.position);must(item&&!own(r.loot,item.id),'Loot absent, remote or already claimed.');r.loot[item.id]=true;result={collected:item.id,quantity:item.quantity,resource:item.resource};}
      else if(e.op==='end'){must(['completed','failed','extracted'].includes(e.outcome),'Invalid run outcome.');must(e.outcome==='failed'||r.position===r.map.exit,'Extraction/completion requires exit.');must(e.outcome!=='completed'||r.map.objectives.every(x=>r.resolved.includes(x.id)),'Required objectives unresolved.');must(s.history.length<128,'Run history full.');if(e.outcome!=='failed'){for(const item of r.map.loot??[]){if(item.retain&&r.loot[item.id]===true){const prior=own(s.meta,item.resource)?s.meta[item.resource]:0;must(int(prior)&&int(prior+item.quantity),'Invalid persistent reward balance.');s.meta[item.resource]=prior+item.quantity;}}}s.history.push({runId:r.id,mapId:r.map.id,position:r.position,resolved:r.resolved,loot:Object.keys(r.loot),outcome:e.outcome});s.run=null;result={outcome:e.outcome};}
      else throw Error('Unsupported run event.');}
    log[e.id]=e;s.events=log;must(validJSON(s),'Result exceeds supported state bounds.');return {ok:true,state:s,result};
  }catch(err){return {ok:false,state:input,reason:String(err.message||err)};}
}

return resolve;
})();

// Native Janitor carrier. Only authored optional checkpoints use the writable scenario field.
(function(){
 if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
 const C=context.character,H=context.chat||{},B='\n\n[[RP-AICE:DUNGEON:STATE:BEGIN]]\n',E='\n[[RP-AICE:DUNGEON:STATE:END]]',RB='\n\n[[RP-AICE:DUNGEON:RESULT:BEGIN]]\n',RE='\n[[RP-AICE:DUNGEON:RESULT:END]]';
 function strip(s,b,e){const i=s.indexOf(b),j=s.indexOf(e);if((i<0)!==(j<0)||i!==s.lastIndexOf(b)||j!==s.lastIndexOf(e)||(i>=0&&j<i+b.length))return null;return i<0?{text:s,value:null}:{text:s.slice(0,i)+s.slice(j+e.length),value:s.slice(i+b.length,j)};}
 const r=strip(C.scenario,RB,RE);if(!r)return;const st=strip(r.text,B,E);if(!st)return;let prior=null;
 if(st.value!==null){try{prior=JSON.parse(st.value);if(!prior||prior.owner!=='rp-aice-dungeon-2'||!['seeded','journal','idle'].includes(prior.mode)||!Number.isSafeInteger(prior.count)||typeof prior.command!=='string'||(prior.mode==='seeded'?!Expedition.read(prior.capsule):prior.mode==='journal'?(!prior.data||prior.data.v!=='0.15.0'):false))return;}catch(_){return;}}
 const h=Array.isArray(H.last_messages)?H.last_messages:Array.isArray(H.messages)?H.messages:[],tail=h[h.length-1],raw=H.last_message??tail,t=DungeonCue.text(raw),cue=DungeonCue.cue(t,h.slice(0,-1));
 const role=DungeonCue.role,verified=role(H)>=0&&role(raw)>=0&&role(tail)>=0&&(role(raw)===1||role(tail)===1)&&(!tail||DungeonCue.text(tail)===t);
 const count=Number.isSafeInteger(H.message_count)&&H.message_count>0?H.message_count:null;
 const natural=prior?.mode==='seeded'?Expedition.natural(prior.capsule,t):'';
 const seeded=t.startsWith('!rg2 ')||!!natural,journal=t.startsWith('/crawl '),numeric=t.startsWith('!game roguelike ');
 let next=prior,report='';
 // A historical standalone block is not silently imported or overwritten.
 const foreignLegacy=st.text.includes('[FORGE_DUNGEON_BEGIN]')||st.text.includes('[[RP-AICE::GENRE::roguelike::BEGIN');
 if((seeded||journal||numeric)&&verified&&count!==null){
  if(foreignLegacy)report='An older dungeon checkpoint is present; retain it and resolve the previous owner before initializing a different mode.';
  else if(prior&&count<=prior.count)report=count===prior.count&&t===prior.command?prior.report:'Repeated, edited or retrograde event; previous state retained.';
  else if(prior&&((prior.mode==='seeded'&&!seeded)||(prior.mode==='journal'&&!journal)))report='Another optional dungeon mode owns the checkpoint. Do not combine mechanics; close and explicitly reset the current mode first.';
  else if(seeded){const q=Expedition.command(prior?.capsule||'',natural||t);report=q.report;if(q.changed)next=q.capsule?{owner:'rp-aice-dungeon-2',mode:'seeded',capsule:q.capsule,count,command:t,report}:null;}
  else if(journal&&t.length<=500&&!/[\r\n]/.test(t)){const q=DungeonJournal.step(prior?.data||null,t,count);report=q.report;if(q.changed)next=q.data?{owner:'rp-aice-dungeon-2',mode:'journal',data:q.data,count,command:t,report}:null;}
  else if(numeric){try{const raw=t.slice('!game roguelike '.length);if(raw.length>16000)throw Error('Request too large.');const p=JSON.parse(raw),q=LegacyDungeonResolve(p.state,p.event);report=JSON.stringify(q);if(report.length>10000)report=JSON.stringify({ok:false,reason:'Result exceeds injection budget; retain supplied snapshot.'});}catch(e){report=JSON.stringify({ok:false,reason:String(e.message||e)});}}
 }else if(cue||(verified&&prior?.mode==='journal'&&DungeonJournal.relevant(prior.data,t))){report=cue;if(prior?.mode==='seeded')report=Expedition.view(Expedition.read(prior.capsule))+' Optional confirmed checkpoint; do not infer new arithmetic changes from prose. '+cue;else if(prior?.mode==='journal'&&prior.data.on)report=(DungeonJournal.view(prior.data,t)+' '+cue).trim();}
 if(prior&&next===null)next={owner:'rp-aice-dungeon-2',mode:'idle',count,command:t,report};
 const state=next?B+JSON.stringify(next).replace(/\[\[RP-AICE:DUNGEON:/g,'\\u005b[RP-AICE:DUNGEON:')+E:'';
 if(state.length>24000||st.text.length+state.length>180000)return;
 const limit=numeric?10000:1150;
 const result=report?RB+report.slice(0,limit).replace(/\[\[RP-AICE:DUNGEON:/g,'［[RP-AICE:DUNGEON:')+RE:'';
 const out=st.text+state+result;if(out.length<=180000&&out!==C.scenario)C.scenario=out;
})();

})();
