"use worker";
/* Combat v0.2.0-alpha: free-form narrative by default; optional calculators/journal must never own the same scene together.
 * Compact numeric mode: !cb start id,HP,AP,def;id,HP,AP,def (2–4 actors); !cb a,sequence,actor,target,cost,roll,faces,modifier,damage; !cb e,sequence,actor; !cb odds faces defense modifier; !cb status; !cb reset.
 * !cb init / !cb restore accept a valid explicit checkpoint. Native persistence is not assumed.
 * Qualitative mode: add [[RP-AICE:COMBAT:QUALITATIVE]] on its own line in
 * the private scenario BEFORE the first command. Use /combat on and the
 * commands documented below. Only typed current player messages are accepted.
 * Numeric mode is unchanged when the marker is absent: !game combat ...
 * This script offers no cross-mode migration or native persistence guarantee.
 * For fictional scenes only. Do not add a different engine as the state owner.
 */

/* FORGE / JanitorAI — Combat / Beat Them All Engine v0.17.0
 * Source: lore-book(49).json (26 independently audited chapters).
 * Standalone ES6+; no imports, network, clock, files, external state.
 * Explicit director assertions only. A command never narrates or chooses {{user}} actions.
 * Syntax: /combat action | values | documented evidence
 * /combat on|off|status|reset
 * /combat mode | nonlethal|lethal|arcade|realistic|mixed | grounded tone
 * /combat scene | id | arena description | objective description
 * /combat actor | id | ally|enemy|bystander|boss|neutral | role | observed description
 * /combat position | actor | position | confirmed observation
 * /combat condition | actor | fresh|strained|winded|injured|dazed|exhausted|critical|recovering|down|surrendered | evidence
 * /combat pressure | calm|unstable|targeted|surrounded|overwhelmed|urgent|relieved | evidence
 * /combat momentum | contested|allies|enemies|neutral | evidence
 * /combat morale | actor | steady|shaken|wavering|fleeing|surrendered|rallied | evidence
 * /combat crowd | calm|panicking|blocking|filming|supportive|hostile|absent | evidence
 * /combat gear | actor | item | intact|damaged|disabled|lost|repaired | evidence
 * /combat objective | id | protect|escape|hold|rescue|survive|capture|disarm|reach|negotiate|custom | open|done|failed|abandoned | evidence
 * /combat tell | actor | attack/tactic | observable warning
 * /combat exchange | attacker NPC | target NPC | blocked|missed|pressured|hit|countered|retreated|disarmed | observed outcome
 * /combat hazard | id | type/description | telegraph evidence
 * /combat hazard state | id | active|resolved|avoided | evidence
 * /combat wave | id | queued|arrived|resolved|cancelled | in-world cause
 * /combat boss | id | profile or role | observed introduction
 * /combat boss tell | id | established weakness or tell
 * /combat boss phase | id | next integer 2–32 | established phase transition
 * /combat boss result | id | defeated|surrendered|escaped|arrested|negotiated|disarmed|killed | evidence
 * /combat aftermath | event or consequence | confirmed scene evidence
 * /combat player position | observed position | explicit player-confirmed evidence
 * /combat player condition | fresh|strained|winded|injured|dazed|exhausted|critical|recovering|down | explicit user-established evidence
 * /combat timer | ID | queued|running|elapsed|cancelled | confirmed in-world cause
 * /combat style | off|messy|solid|stylish|dominant|spectacular|legendary | explicit opt-in rationale
 * /combat technique | NPC ID | combo|defense|counter|retreat | observed action | evidence
 * /combat profile | existing NPC | preferred_range|combat_style|weapon|strengths|weaknesses|signature_move|defensive_habit|temper|morale_trigger|fear_trigger|dirty_trick|honor_line|escalation|defeat_reaction|personality_contrast | established character canon
 * /combat arena | ID | cover|exit|obstacle|machine|route|terrain|elevation|structure | intact|damaged|blocked|destroyed|open|closed|repaired | witnessed event
 * /combat assist | allied NPC | warn|cover|shield|rescue|heal|hold|setup|evacuate | observed action | witnessed evidence
 * /combat group | ID | enemy NPC A | enemy NPC B | observed coordination
 * /combat cohort add | ID | side | role | count | position | evidence
 * /combat cohort split | source | new ID | count | position | evidence
 * /combat cohort merge | target | source | evidence
 * /combat cohort reduce/reinforce | ID | count | evidence
 * /combat cohort move/condition | ID | position/state | evidence
 * /combat formation | group ID | flank|cover|regroup|scatter|surround|retreat|hold|crossfire | witnessed tactical action | evidence
 * /combat boss note | boss ID | entrance|arena|combat_style|signature_move|weakness|support|emotional_hook|nonlethal_resolution|lethal_resolution|reward|aftermath | established canon
 * /combat end | protected|victory|defeat|escape|truce|draw|interrupted | observed closure
 * Writes only its own [FORGE_COMBAT_*] capsule inside scenario.
 * Real platform persistence of scenario mutation across generations NOT verified.
 */

(function () {
 if(typeof context==='undefined'||!context||!context.character)return;
 const sc=String(context.character.scenario??'');
 if(sc.includes('[[RP-AICE:COMBAT:CHECKPOINT:BEGIN]]'))return;
 if(!sc.split(/\r?\n/).some(line=>line.trim()==='[[RP-AICE:COMBAT:QUALITATIVE]]')
    && !sc.includes('[FORGE_COMBAT_BEGIN]')) {
(function(){
'use strict';
const G='combat';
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
    must(obj(s.actors)&&Array.isArray(s.order)&&s.order.length>0&&new Set(s.order).size===s.order.length&&s.order.every(k=>id(k)&&own(s.actors,k))&&int(s.turn,0,s.order.length-1)&&int(s.round,1),'Invalid encounter snapshot.');
    for(const a of Object.values(s.actors))must(obj(a)&&int(a.maxHp,1)&&int(a.hp,0,a.maxHp)&&int(a.maxAp)&&int(a.ap,0,a.maxAp)&&int(a.defense,-1000000,1000000),'Invalid actor state.');
    must(e.actor===s.order[s.turn]&&own(s.actors,e.actor),'Actor not on turn.');const a=s.actors[e.actor];
    if(e.op==='attack'){
      must(a.hp>0&&id(e.target)&&own(s.actors,e.target)&&e.target!==e.actor&&s.actors[e.target].hp>0,'Invalid attack participants.');const b=s.actors[e.target];
      must(int(e.cost,1,a.ap)&&int(e.faces,2,1000)&&int(e.roll,1,e.faces)&&int(e.modifier,-1000000,1000000)&&int(e.damage),'Invalid declared roll, AP cost or damage.');
      const total=e.roll+e.modifier,hit=total>=b.defense; a.ap-=e.cost;if(hit)b.hp=Math.max(0,b.hp-e.damage);result={total,target:b.defense,hit,damage:hit?Math.min(input.actors[e.target].hp,e.damage):0};
    }else if(e.op==='end_turn'){
      let n=0;do{s.turn=(s.turn+1)%s.order.length;if(s.turn===0)s.round++;n++;}while(n<s.order.length&&s.actors[s.order[s.turn]].hp===0);
      must(s.actors[s.order[s.turn]].hp>0,'No active actor remaining; declare encounter outcome outside this calculator.');s.actors[s.order[s.turn]].ap=s.actors[s.order[s.turn]].maxAp;result={actor:s.order[s.turn],round:s.round};
    }else throw Error('Unsupported combat event.');
    log[e.id]=e;s.events=log;must(validJSON(s),'Result exceeds supported state bounds.');return {ok:true,state:s,result};
  }catch(err){return {ok:false,state:input,reason:String(err.message||err)};}
}
if(typeof module==='object'&&module&&module.exports){module.exports=resolve;return;}
if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const chat=context.chat||{},m=chat.last_message;
function identity(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return 0;
  const roles=[x.role,x.sender,x.type].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
  if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||
     x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||
     roles.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v)))return -1;
  return x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||roles.some(v=>['user','human','player'].includes(v))?1:0;
}
function messageText(x){
  if(typeof x==='string')return x;
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const fields=[x.content,x.message,x.text,x.body].filter(v=>v!==undefined&&v!==null);
  return fields.length&&fields.every(v=>typeof v==='string'&&v===fields[0])?fields[0]:null;
}
const text=messageText(m),roles=[identity(m)];
if(text===null||identity(chat)<0)return;
for(const h of [chat.last_messages,chat.messages]){
  if(Array.isArray(h)&&h.length){
    const tail=h[h.length-1];
    if(messageText(tail)!==text)return;
    roles.push(identity(tail));
  }
}
if(roles.includes(-1)||!roles.includes(1))return;
// V2’s exact separators are owned; text outside the block is never normalized.
const tag='[[RP-AICE::GENRE::'+G+'::';
const B=tag+'BEGIN_V2]]',E=tag+'END_V2]]',OB=tag+'BEGIN]]',OE=tag+'END]]';
const start='\n\n'+B+'\n',end='\n'+E;
let scenario=context.character.scenario;
const marks=[B,E,OB,OE].map(t=>[scenario.indexOf(t),scenario.lastIndexOf(t)]);
if(marks.some(([first,last])=>first!==last))return; // duplicate owned marker
const [b,e,ob,oe]=marks.map(x=>x[0]);let i=-1;
if(b>=0||e>=0){
  if(ob>=0||oe>=0||b<2||e<=b+B.length||scenario.slice(b-2,b+B.length+1)!==start||scenario[e-1]!=='\n')return;
  i=b-2;scenario=scenario.slice(0,i)+scenario.slice(e+E.length);
}else if(ob>=0||oe>=0){
  if(ob<0||oe<ob+OB.length)return;
  // Do not guess which pre-existing whitespace belonged to the old writer.
  i=ob;scenario=scenario.slice(0,i)+scenario.slice(oe+OE.length);
}
const prefix='!game '+G+' ';
if(typeof text!=='string'||!text.startsWith(prefix)){if(i>=0)context.character.scenario=scenario;return;}
let output;try{const raw=text.slice(prefix.length);if(raw.length>16000)throw Error('Request too large.');const p=JSON.parse(raw);output=resolve(p.state,p.event);}catch(e){output={ok:false,reason:String(e.message||e)};}
const body=JSON.stringify(output);if(body.length>10000){output={ok:false,reason:'Result exceeds injection budget; retain supplied snapshot, no committed state.'};}
// Escape only the literal marker prefix in JSON strings, never structural array brackets.
const payload=JSON.stringify(output).split(tag).join('\\u005b'+tag.slice(1));if(scenario.length+payload.length+start.length+end.length>160000)return;
context.character.scenario=scenario+start+payload+end;
})();

 } else if(!sc.includes('[[RP-AICE::GENRE::combat::')){
(() => {
  'use strict';
  if(typeof context==='undefined'||!context?.character||!context?.chat)return;
  const C=context.character,CHAT=context.chat;
  const BEGIN='\n[FORGE_COMBAT_BEGIN]',END='[FORGE_COMBAT_END]';
  const original=String(C.scenario??''),a=original.lastIndexOf(BEGIN),b=a<0?-1:original.indexOf(END,a+BEGIN.length);
  if((a>=0&&b<0)||(a<0&&original.includes(END))||a!==original.indexOf(BEGIN)||(b>=0&&b!==original.lastIndexOf(END)))return;
  const base=a<0?original:original.slice(0,a)+original.slice(b+END.length);
  const MARK='[[RP-AICE:COMBAT:QUALITATIVE]]';
  if(!base.split(/\r?\n/).some(line=>line.trim()===MARK))return;
  const declared=true;
  const h=Array.isArray(CHAT.last_messages)?CHAT.last_messages:Array.isArray(CHAT.messages)?CHAT.messages:[];
  const m=h[h.length-1];
  if(!m||typeof m!=='object'||Array.isArray(m)||m.is_user===false||m.isUser===false)return;
  if(['is_bot','isBot','is_assistant','isAssistant','is_system','isSystem','is_tool','isTool'].some(k=>m[k]===true))return;
  const origin=[m.role,m.sender,m.author_role,m.authorRole,m.type].filter(x=>x!=null&&x!=='');
  if(origin.length?!origin.every(x=>typeof x==='string'&&['user','human','player'].includes(x.trim().toLowerCase())):!(m.is_bot===false||m.isBot===false||m.is_user===true||m.isUser===true))return;
  const texts=[...new Set([m.content,m.text,m.message,m.mes,m.body,CHAT.last_message].filter(x=>typeof x==='string'))];
  if(texts.length!==1||texts[0].length>520||/[\r\n]/.test(texts[0]))return;
  const message=texts[0].trim();
  if(!/^\/combat\s+/.test(message))return; // manual qualitative journal; prose/recaps never write state.
  const turn=Number.isSafeInteger(CHAT.message_count)&&CHAT.message_count>0?CHAT.message_count:-1;
  if(turn<1)return;
  const clean=(v,n=160)=>String(v??'').replace(/[\r\n\[\]{}<>|`\\\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
  const key=v=>clean(v,42).toLowerCase().replace(/ +/g,'_');
  const idOK=v=>/^[a-z][a-z0-9_-]{1,39}$/.test(key(v))&&!['__proto__','prototype','constructor','user','player','narrator'].includes(key(v));
  const proof=v=>clean(v,165),documented=v=>proof(v).length>=8,label=v=>clean(v,90).length>0;
  const valid={
    mode:['nonlethal','lethal','arcade','realistic','mixed'],
    actor:['ally','enemy','bystander','boss','neutral'],
    condition:['fresh','strained','winded','injured','dazed','exhausted','critical','recovering','down','surrendered'],
    pressure:['calm','unstable','targeted','surrounded','overwhelmed','urgent','relieved'],
    momentum:['contested','allies','enemies','neutral'],morale:['steady','shaken','wavering','fleeing','surrendered','rallied'],crowd:['calm','panicking','blocking','filming','supportive','hostile','absent'],gear:['intact','damaged','disabled','lost','repaired'],
    objective:['protect','escape','hold','rescue','survive','capture','disarm','reach','negotiate','custom'],
    goalStatus:['open','done','failed','abandoned'],
    exchange:['blocked','missed','pressured','hit','countered','retreated','disarmed'],
    hazard:['telegraphed','active','resolved','avoided'],
    wave:['queued','arrived','resolved','cancelled'],
    bossResult:['defeated','surrendered','escaped','arrested','negotiated','disarmed','killed'],
    outcome:['protected','victory','defeat','escape','truce','draw','interrupted'],timer:['queued','running','elapsed','cancelled'],style:['off','messy','solid','stylish','dominant','spectacular','legendary'],technique:['combo','defense','counter','retreat'],
    arenaKinds:['cover','exit','obstacle','machine','route','terrain','elevation','structure'],arenaStates:['intact','damaged','blocked','destroyed','open','closed','repaired'],assist:['warn','cover','shield','rescue','heal','hold','setup','evacuate'],formation:['flank','cover','regroup','scatter','surround','retreat','hold','crossfire']
  };
  const fighterFields=['preferred_range','combat_style','weapon','strengths','weaknesses','signature_move','defensive_habit','temper','morale_trigger','fear_trigger','dirty_trick','honor_line','escalation','defeat_reaction','personality_contrast'];
  const bossFields=['entrance','arena','combat_style','signature_move','weakness','support','emotional_hook','nonlethal_resolution','lethal_resolution','reward','aftermath'];
  const fresh=()=>({v:'0.17.0',on:declared,mode:'mixed',reason:'',scene:{id:'',arena:'',purpose:'',status:'idle',pressure:'calm',momentum:'neutral',crowd:'absent',outcome:'',style:''},player:{position:'unknown',condition:'fresh'},carry:{conditions:Object.create(null),playerCondition:'fresh',profiles:Object.create(null),bossProfiles:Object.create(null)},gear:Object.create(null),actors:Object.create(null),objectives:Object.create(null),hazards:Object.create(null),waves:Object.create(null),bosses:Object.create(null),timers:Object.create(null),arena:Object.create(null),groups:Object.create(null),cohorts:Object.create(null),assists:[],techniques:[],aftermath:[],exchanges:[],last:null});
  const has=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
  const safeRecord=(o,src,cap,make,check=idOK)=>{if(!src||typeof src!=='object'||Array.isArray(src))return;for(const [k,v] of Object.entries(src).slice(0,cap)){if(!check(k)||!v||typeof v!=='object'||Array.isArray(v))continue;const next=make(v);if(next)o[k]=next;}};
  let S=fresh();
  if(a>=0&&b>=0){try{
    const old=JSON.parse(original.slice(a+BEGIN.length,b).trim().split('\n')[0]);
    if(old&&typeof old==='object'&&!Array.isArray(old)){
      if(typeof old.on==='boolean')S.on=old.on;
      if(valid.mode.includes(old.mode))S.mode=old.mode;
      S.reason=clean(old.reason,140);
      if(old.scene&&typeof old.scene==='object'){
        const z=old.scene;
        if(idOK(z.id))S.scene.id=key(z.id);
        S.scene.arena=clean(z.arena,160);S.scene.purpose=clean(z.purpose,150);
        if(['idle','active','closed'].includes(z.status))S.scene.status=z.status;
        if(valid.pressure.includes(z.pressure))S.scene.pressure=z.pressure;
        if(valid.momentum.includes(z.momentum))S.scene.momentum=z.momentum;
        if(valid.crowd.includes(z.crowd))S.scene.crowd=z.crowd;
        if(valid.outcome.includes(z.outcome))S.scene.outcome=z.outcome;
        if(valid.style.includes(z.style)&&z.style!=='off')S.scene.style=z.style;
      }
      if(old.player&&typeof old.player==='object'){
        S.player.position=clean(old.player.position,100)||'unknown';
        if(valid.condition.includes(old.player.condition))S.player.condition=old.player.condition;
      }
      if(old.carry&&valid.condition.includes(old.carry.playerCondition))S.carry.playerCondition=old.carry.playerCondition;
      if(S.player.condition!=='fresh')S.carry.playerCondition=S.player.condition;
      safeRecord(S.actors,old.actors,28,v=>valid.actor.includes(v.side)?{side:v.side,role:clean(v.role,90),detail:clean(v.detail,155),position:clean(v.position,100),condition:valid.condition.includes(v.condition)?v.condition:'fresh',morale:valid.morale.includes(v.morale)?v.morale:'steady',tell:clean(v.tell,145),last:clean(v.last,145),profile:Object.fromEntries(fighterFields.filter(f=>typeof v.profile?.[f]==='string').map(f=>[f,clean(v.profile[f],140)]))}:null);
      if(old.carry&&old.carry.conditions&&typeof old.carry.conditions==='object')for(const [k,v] of Object.entries(old.carry.conditions).slice(0,24))if(idOK(k)&&valid.condition.includes(v)&&v!=='fresh')S.carry.conditions[k]=v;
      for(const [registry,fields,cap] of [['profiles',fighterFields,14],['bossProfiles',bossFields,8]])if(old.carry?.[registry]&&typeof old.carry[registry]==='object'&&!Array.isArray(old.carry[registry]))for(const [id,profile] of Object.entries(old.carry[registry]).slice(0,cap))if(idOK(id)&&profile&&typeof profile==='object'&&!Array.isArray(profile))S.carry[registry][id]=Object.fromEntries(fields.filter(f=>typeof profile[f]==='string').map(f=>[f,clean(profile[f],140)]));
      safeRecord(S.gear,old.gear,28,v=>valid.gear.includes(v.status)?{status:v.status,evidence:clean(v.evidence,155)}:null,k=>{const parts=k.split(':');return parts.length===2&&parts.every(idOK);});
      safeRecord(S.objectives,old.objectives,18,v=>valid.objective.includes(v.kind)&&valid.goalStatus.includes(v.status)?{kind:v.kind,status:v.status,evidence:clean(v.evidence,150)}:null);
      safeRecord(S.hazards,old.hazards,18,v=>valid.hazard.includes(v.state)?{type:clean(v.type,100),clue:clean(v.clue,150),state:v.state,evidence:clean(v.evidence,150)}:null);
      safeRecord(S.waves,old.waves,15,v=>valid.wave.includes(v.status)?{status:v.status,cause:clean(v.cause,155)}:null);
      safeRecord(S.timers,old.timers,12,v=>valid.timer.includes(v.status)?{status:v.status,evidence:clean(v.evidence,155)}:null);
      if(Array.isArray(old.techniques))S.techniques=old.techniques.filter(t=>t&&typeof t.actor==='string'&&idOK(t.actor)&&valid.technique.includes(t.kind)).slice(-9).map(t=>({actor:key(t.actor),kind:t.kind,description:clean(t.description,145),evidence:clean(t.evidence,155)}));
      safeRecord(S.bosses,old.bosses,8,v=>Number.isInteger(v.phase)&&v.phase>=1&&v.phase<=32?{role:clean(v.role,110),premise:clean(v.premise,160),phase:v.phase,tell:clean(v.tell,155),result:valid.bossResult.includes(v.result)?v.result:'',profile:Object.fromEntries(bossFields.filter(f=>typeof v.profile?.[f]==='string').map(f=>[f,clean(v.profile[f],145)]))}:null);
      safeRecord(S.arena,old.arena,24,v=>valid.arenaKinds.includes(v.kind)&&valid.arenaStates.includes(v.state)?{kind:v.kind,state:v.state,evidence:clean(v.evidence,150)}:null);
      safeRecord(S.groups,old.groups,10,v=>Array.isArray(v.members)&&v.members.length===2&&v.members.every(k=>idOK(k)&&S.actors[key(k)]?.side==='enemy')&&valid.formation.includes(v.formation)?{members:v.members.map(key),formation:v.formation,detail:clean(v.detail,140),evidence:clean(v.evidence,140)}:null);
      safeRecord(S.cohorts,old.cohorts,20,v=>['ally','enemy','bystander','neutral'].includes(v.side)&&Number.isSafeInteger(v.count)&&v.count>=0&&v.count<=10000&&valid.condition.includes(v.condition)&&label(v.role)?{side:v.side,role:clean(v.role,90),count:v.count,position:clean(v.position,100),condition:v.condition,evidence:clean(v.evidence,165),mergedInto:idOK(v.mergedInto)?key(v.mergedInto):''}:null);
      if(Array.isArray(old.assists))S.assists=old.assists.filter(v=>v&&idOK(v.actor)&&S.actors[key(v.actor)]?.side==='ally'&&valid.assist.includes(v.kind)).slice(-9).map(v=>({actor:key(v.actor),kind:v.kind,description:clean(v.description,145),evidence:clean(v.evidence,150)}));
      if(Array.isArray(old.aftermath))S.aftermath=old.aftermath.filter(x=>x&&typeof x.kind==='string').slice(-12).map(x=>({kind:clean(x.kind,70),detail:clean(x.detail,170)}));
      if(Array.isArray(old.exchanges))S.exchanges=old.exchanges.filter(x=>x&&valid.exchange.includes(x.result)).slice(-9).map(x=>({from:key(x.from),to:key(x.to),result:x.result,evidence:clean(x.evidence,145)}));
      if(old.last&&Number.isSafeInteger(old.last.turn)&&typeof old.last.cmd==='string')S.last={turn:old.last.turn,cmd:old.last.cmd.slice(0,520),notice:clean(old.last.notice,180)};
    }
  }catch(_){return}}
  if(S.last&&turn<=S.last.turn)return;
  const cmd=/^\/combat\s+(on|off|status|reset|mode|scene|actor|position|condition|pressure|objective|tell|exchange|hazard|wave|boss|aftermath|end|gear|morale|crowd|momentum|player|timer|style|technique|profile|arena|assist|group|formation|cohort)(?:\s*(?:\|\s*|\s+)(.*))?$/i.exec(message);
  const args=cmd?String(cmd[2]??'').split('|').map(x=>x.trim()):[];
  if(!cmd)return;
  let notice='';
  const event=(kind,detail)=>{S.aftermath.push({kind:clean(kind,70),detail:proof(detail)});S.aftermath=S.aftermath.slice(-12);};
  if(cmd&&turn>=0&&S.last?.turn===turn&&S.last?.cmd===message)notice=S.last.notice;
  else if(cmd){
    const op=cmd[1].toLowerCase(),x=key(args[0]),y=key(args[1]);
    const e=i=>proof(args[i]);
    if(op==='on'){S.on=true;notice='Combat engine enabled; no automatic enemy attack or player action.';}
    else if(op==='off'){S.on=false;notice='Combat engine disabled; confirmed state retained.';}
    else if(op==='status'){notice='Scene '+(S.scene.id||'none')+'/'+S.scene.status+'; actors '+Object.keys(S.actors).length+'; objectives '+Object.keys(S.objectives).length+'.';}
    else if(op==='reset'){S=fresh();S.on=false;notice='Only the combat engine state was cleared.';}
    else if(op==='mode'){
      if(args.length!==2||!valid.mode.includes(String(args[0]).toLowerCase())||!documented(args[1]))notice='Combat tone requires known mode and established story rationale.';
      else if(S.scene.status==='active')notice='Cannot abruptly change violence tone during active encounter.';
      else{S.mode=args[0].toLowerCase();S.reason=e(1);S.on=true;notice='Violence tone recorded; no damage or lethal intent presumed.';}
    }else if(op==='scene'){
      if(args.length!==3||!idOK(x)||!documented(args[1])||!documented(args[2]))notice='Scene needs ID, observed arena and objective.';
      else if(S.scene.status==='active')notice='Active encounter must be ended first; cannot overwrite participants.';
      else{const prior=S;S=fresh();S.on=true;S.mode=prior.mode;S.reason=prior.reason;S.carry.conditions=prior.carry.conditions;S.carry.playerCondition=prior.player.condition;S.carry.profiles=prior.carry.profiles;S.carry.bossProfiles=prior.carry.bossProfiles;
        for(const [id,actor] of Object.entries(prior.actors))if(Object.keys(actor.profile||{}).length&&Object.keys(S.carry.profiles).length<14)S.carry.profiles[id]={...actor.profile};
        for(const [id,boss] of Object.entries(prior.bosses))if(Object.keys(boss.profile||{}).length&&Object.keys(S.carry.bossProfiles).length<8)S.carry.bossProfiles[id]={...boss.profile};S.player.condition=prior.player.condition;S.gear=prior.gear;S.aftermath=prior.aftermath.slice(-12);for(const [id,a] of Object.entries(prior.actors))if(a.condition!=='fresh')S.carry.conditions[id]=a.condition;S.scene={id:x,arena:e(1),purpose:e(2),status:'active',pressure:'calm',momentum:'neutral',crowd:'absent',outcome:'',style:''};notice='Combat scene recorded. Prior injuries, gear and aftermath persist; no one teleported or attacked.';}
    }else if(S.scene.status!=='active'&&op!=='aftermath')notice='Establish an active encounter before recording combat facts.';
    else if(op==='player'){
      // Player facts are accepted ONLY when submitted explicitly in a current player command.
      const kind=String(args[0]??'').toLowerCase(),v=String(args[1]??'').toLowerCase();
      if(args.length!==3||!documented(args[2])||!['position','condition'].includes(kind))notice='Player observation requires position/condition and explicit, player-supplied evidence.';
      else if(kind==='position'&&clean(args[1],100).length<3)notice='Player position needs an observed location.';
      else if(kind==='condition'&&!valid.condition.includes(v))notice='Invalid qualitative player condition.';
      else{
        S.player[kind]=kind==='condition'?v:clean(args[1],100);
        if(kind==='condition')S.carry.playerCondition=v;
        notice='Explicit player-provided '+kind+' stored; no action or thought inferred.';
      }
    }else if(op==='timer'){
      const status=String(args[1]??'').toLowerCase(),oldTimer=S.timers[x];
      if(args.length!==3||!idOK(x)||!valid.timer.includes(status)||!documented(args[2]))notice='Timer needs ID, allowed state and confirmed in-world evidence.';
      else if(!oldTimer&&status!=='queued')notice='A countdown must first be established queued; no implicit time passage.';
      else if(!oldTimer&&Object.keys(S.timers).length>=12)notice='Timer registry full.';
      else if(oldTimer&&!((oldTimer.status==='queued'&&['running','cancelled'].includes(status))||(oldTimer.status==='running'&&['elapsed','cancelled'].includes(status))))notice='Invalid or repeated timer transition.';
      else{S.timers[x]={status,evidence:e(2)};notice='Timer '+x+' '+status+' recorded; no clock advanced automatically.';}
    }else if(op==='style'){
      const style=String(args[0]??'').toLowerCase();
      if(args.length!==2||!valid.style.includes(style)||!documented(args[1]))notice='Optional style grade needs known label and explicit contextual rationale.';
      else{S.scene.style=style==='off'?'':style;notice='Optional style grade '+style+' recorded; no forced scoring or automatic player achievement.';}
    }else if(op==='technique'){
      const kind=String(args[1]??'').toLowerCase();
      if(args.length!==4||!has(S.actors,x)||!valid.technique.includes(kind)||!documented(args[2])||!documented(args[3]))notice='Technique requires known NPC, action class, observable action and evidence.';
      else{S.techniques.push({actor:x,kind,description:e(2),evidence:e(3)});S.techniques=S.techniques.slice(-9);notice='Observed NPC '+kind+' recorded, not an automatic successful hit or denied counterplay.';}
    }else if(op==='profile'){
      const actor=S.actors[x],field=String(args[1]??'').toLowerCase();
      if(args.length!==3||!actor||!fighterFields.includes(field)||!documented(args[2]))notice='Fighter profile requires registered NPC, known template field and established detail.';
      else{actor.profile[field]=e(2);S.carry.profiles[x]={...actor.profile};notice='NPC '+x+' '+field+' recorded; no invented skill or automatic counter.';}
    }else if(op==='arena'){
      const kind=String(args[1]??'').toLowerCase(),status=String(args[2]??'').toLowerCase(),prev=S.arena[x];
      if(args.length!==4||!idOK(x)||!valid.arenaKinds.includes(kind)||!valid.arenaStates.includes(status)||!documented(args[3]))notice='Arena element requires ID, type, state and observed event.';
      else if(prev&&prev.kind!==kind)notice='Arena element type cannot change without distinct ID.';
      else if(prev?.state==='destroyed'&&!['destroyed','repaired'].includes(status))notice='Destroyed scenery cannot return until repaired by a witnessed event.';
      else if(!prev&&['destroyed','repaired'].includes(status))notice='First identify the intact/blocked arena element before destruction or repair.';
      else if(!prev&&Object.keys(S.arena).length>=24)notice='Maximum twenty-four named arena elements.';
      else{S.arena[x]={kind,state:status,evidence:e(3)};notice='Arena element '+x+'='+status+' recorded; no unobserved movement.';}
    }else if(op==='assist'){
      const actor=S.actors[x],kind=String(args[1]??'').toLowerCase();
      if(args.length!==4||!actor||actor.side!=='ally'||!valid.assist.includes(kind)||!documented(args[2])||!documented(args[3]))notice='Support action requires established ally, specific witnessed assistance and evidence.';
      else{S.assists.push({actor:x,kind,description:e(2),evidence:e(3)});S.assists=S.assists.slice(-9);notice='Ally support witnessed, not an automatic player action, health change or guaranteed result.';}
    }else if(op==='group'){
      const u=key(args[1]),v=key(args[2]);
      if(args.length!==4||!idOK(x)||!has(S.actors,u)||!has(S.actors,v)||u===v||S.actors[u].side!=='enemy'||S.actors[v].side!=='enemy'||!documented(args[3]))notice='Enemy group requires two distinct registered enemy NPCs and observed coordination.';
      else if(S.groups[x])notice='Group already exists; change its formation with evidence.';
      else if(Object.keys(S.groups).length>=10)notice='Group registry full.';
      else{S.groups[x]={members:[u,v],formation:'hold',detail:e(3),evidence:e(3)};notice='Enemy group formed without granting universal shared awareness.';}
    }else if(op==='formation'){
      const g=S.groups[x],form=String(args[1]??'').toLowerCase();
      if(args.length!==4||!g||!valid.formation.includes(form)||!documented(args[2])||!documented(args[3]))notice='Formation change needs established group, supported tactic and witnessed change.';
      else{g.formation=form;g.detail=e(2);g.evidence=e(3);notice='Observed group tactic '+form+'; no opponent omniscience or forced player response.';}
    }else if(op==='cohort'){
      const action=x,cohortId=y,g=S.cohorts[cohortId];
      const count=v=>/^(?:[1-9][0-9]{0,4})$/.test(String(v||''))&&Number(v)<=10000?Number(v):null;
      const room=v=>clean(v,100).length>0;
      const usable=v=>!!v&&!v.mergedInto;
      if(action==='add'){
        const side=String(args[2]||'').toLowerCase(),n=count(args[4]);
        if(args.length!==7||!idOK(cohortId)||!['ally','enemy','bystander','neutral'].includes(side)||!label(args[3])||n===null||!room(args[5])||!documented(args[6]))notice='Cohort needs unique ID, side, role, count, observed position and evidence.';
        else if(has(S.cohorts,cohortId)||has(S.actors,cohortId)||Object.keys(S.cohorts).length>=20)notice='Cohort registry conflict or full; prior counts unchanged.';
        else{S.cohorts[cohortId]={side,role:clean(args[3],90),count:n,position:clean(args[5],100),condition:'fresh',evidence:e(6),mergedInto:''};notice='Cohort '+cohortId+' established: '+n+' distinct participants. Do not double-count individually tracked actors.';}
      }else if(action==='split'){
        const target=key(args[2]),n=count(args[3]);
        if(args.length!==6||!usable(g)||!idOK(target)||has(S.cohorts,target)||has(S.actors,target)||n===null||n>=g.count||!room(args[4])||!documented(args[5])||Object.keys(S.cohorts).length>=20)notice='Split requires existing cohort, unique new ID, a proper subset, observed position and evidence.';
        else{g.count-=n;g.evidence=e(5);S.cohorts[target]={...g,count:n,position:clean(args[4],100),evidence:e(5)};notice='Split conserved '+(g.count+n)+' participants: '+cohortId+'='+g.count+', '+target+'='+n+'.';}
      }else if(action==='merge'){
        const other=key(args[2]),from=S.cohorts[other];
        if(args.length!==4||!usable(g)||!usable(from)||other===cohortId||g.count===0||from.count===0||g.side!==from.side||g.role!==from.role||g.position!==from.position||g.condition!==from.condition||g.count+from.count>10000||!documented(args[3]))notice='Merge requires two distinct, compatible cohorts in the same position and condition, with established evidence.';
        else{g.count+=from.count;g.evidence=e(3);from.count=0;from.mergedInto=cohortId;from.evidence=e(3);notice='Merge conserved all participants: '+cohortId+'='+g.count+'; '+other+' absorbed.';}
      }else if(action==='reduce'||action==='reinforce'){
        const n=count(args[2]);
        if(args.length!==4||!usable(g)||n===null||!documented(args[3])||(action==='reduce'?n>g.count:g.count+n>10000))notice='Count change requires an established cohort, bounded quantity and observed in-world event.';
        else{g.count+=action==='reduce'?-n:n;g.evidence=e(3);notice='Cohort '+cohortId+' now '+g.count+' participants; no specific injuries, deaths or player actions inferred.';}
      }else if(action==='move'||action==='condition'){
        const value=String(args[2]||'').toLowerCase();
        if(args.length!==4||!usable(g)||!documented(args[3])||(action==='condition'?!valid.condition.includes(value):!room(args[2])))notice='Cohort update requires a valid state/position and observed event.';
        else{g[action==='condition'?'condition':'position']=action==='condition'?value:clean(args[2],100);g.evidence=e(3);notice='Cohort '+cohortId+' '+action+' recorded; count unchanged.';}
      }else notice='Unknown cohort operation; no count change.';
    }else if(op==='actor'){
      const side=String(args[1]??'').toLowerCase();
      if(args.length!==4||!idOK(x)||!valid.actor.includes(side)||!label(args[2])||!documented(args[3]))notice='NPC needs ID, side, combat role, and observed description.';
      else if(has(S.actors,x)||has(S.cohorts,x))notice='Participant already registered; update condition/position instead.';
      else if(Object.keys(S.actors).length>=28)notice='Participant registry full.';
      else{S.actors[x]={side,role:e(2),detail:e(3),position:'unknown',condition:S.carry.conditions[x]||'fresh',morale:'steady',tell:'',last:'',profile:{...(S.carry.profiles[x]||{})}};notice='Participant '+x+' established; no inferred aggression or player action.';}
    }else if(op==='position'||op==='condition'){
      const v=String(args[1]??'').toLowerCase();
      if(args.length!==3||!has(S.actors,x)||!documented(args[2])||(op==='condition'&&!valid.condition.includes(v))||(op==='position'&&clean(args[1],100).length<3))notice='Actor, valid position/condition and observed event required.';
      else{S.actors[x][op]=op==='condition'?v:e(1);if(op==='condition'){if(v==='fresh')delete S.carry.conditions[x];else S.carry.conditions[x]=v;}notice='Confirmed '+op+' for '+x+'. Other attributes unchanged.';}
    }else if(op==='pressure'){
      const v=String(args[0]??'').toLowerCase();
      if(args.length!==2||!valid.pressure.includes(v)||!documented(args[1]))notice='Pressure requires allowed qualitative state and concrete cause.';
      else{S.scene.pressure=v;notice='Encounter pressure '+v+' confirmed; no free action generated.';}
    }else if(op==='momentum'||op==='crowd'){
      const value=String(args[0]??'').toLowerCase();
      if(args.length!==2||!valid[op].includes(value)||!documented(args[1]))notice='Encounter crowd/momentum needs supported state and observed cause.';
      else{S.scene[op]=value;notice='Encounter '+op+'='+value+' confirmed; no mass behavior inferred for individual witnesses.';}
    }else if(op==='morale'){
      const value=String(args[1]??'').toLowerCase();
      if(args.length!==3||!has(S.actors,x)||!valid.morale.includes(value)||!documented(args[2]))notice='NPC morale requires known actor, qualitative state and evidence.';
      else{S.actors[x].morale=value;notice='NPC morale '+x+'='+value+' recorded; surrender is not forced on other fighters.';}
    }else if(op==='gear'){
      const item=key(args[1]),status=String(args[2]??'').toLowerCase(),k=x+':'+item,prev=S.gear[k];
      if(args.length!==4||!has(S.actors,x)||!idOK(item)||!valid.gear.includes(status)||!documented(args[3]))notice='Gear needs known actor, item ID, supported condition and confirmed event.';
      else if(!prev&&Object.keys(S.gear).length>=28)notice='Equipment ledger full.';
      else if(prev?.status==='lost'&&status!=='lost')notice='Lost item cannot be repaired without explicit reacquisition as a new equipment record.';
      else if(prev?.status==='damaged'&&status==='intact'||prev?.status==='disabled'&&status==='intact')notice='Damaged equipment cannot become intact without documented repair.';
      else{S.gear[k]={status,evidence:e(3)};notice='Gear '+k+'='+status+' recorded; impact is not automatically healed.';}
    }else if(op==='objective'){
      const kind=String(args[1]??'').toLowerCase(),status=String(args[2]??'').toLowerCase();
      if(args.length!==4||!idOK(x)||!valid.objective.includes(kind)||!valid.goalStatus.includes(status)||!documented(args[3]))notice='Objective requires ID, kind, status and established observation.';
      else if(!has(S.objectives,x)&&Object.keys(S.objectives).length>=18)notice='Objective registry full.';
      else if(has(S.objectives,x)&&S.objectives[x].kind!==kind)notice='Cannot silently change an objective type.';
      else if(has(S.objectives,x)&&S.objectives[x].status!=='open'&&status==='open')notice='A resolved objective requires a new distinct ID, not silent reopening.';
      else{S.objectives[x]={kind,status,evidence:e(3)};notice='Objective '+x+'='+status+' confirmed without auto-victory.';}
    }else if(op==='tell'){
      if(args.length!==3||!has(S.actors,x)||!label(args[1])||!documented(args[2]))notice='Known opponent, observable tactic and telegraph evidence required.';
      else{S.actors[x].tell=e(1)+' — '+e(2);notice='Telegraphed action for '+x+' recorded; not an automatic hit.';}
    }else if(op==='exchange'){
      const result=String(args[2]??'').toLowerCase();
      if(args.length!==4||!has(S.actors,x)||!has(S.actors,y)||x===y||!valid.exchange.includes(result)||!documented(args[3]))notice='Exchange requires two registered NPCs, allowed outcome and observed evidence.';
      else{S.exchanges.push({from:x,to:y,result,evidence:e(3)});S.exchanges=S.exchanges.slice(-9);S.actors[x].last=result+' against '+y;notice='NPC exchange '+result+' recorded; wounds and player actions not inferred.';}
    }else if(op==='hazard'){
      if(x==='state'){
        const hz=S.hazards[y],next=String(args[2]??'').toLowerCase();
        if(args.length!==4||!hz||!['active','resolved','avoided'].includes(next)||!documented(args[3]))notice='Known arena hazard, allowed state and confirmed event needed.';
        else if(['resolved','avoided'].includes(hz.state))notice='Resolved hazard cannot be reactivated silently.';
        else if(hz.state==='telegraphed'&&next==='resolved')notice='Confirm bypass/activation before resolving the active hazard.';
        else{hz.state=next;hz.evidence=e(3);notice='Hazard '+y+'='+next+' recorded; no inferred player injury.';}
      }else if(args.length!==3||!idOK(x)||!label(args[1])||!documented(args[2]))notice='Hazard requires ID, type, observable warning.';
      else if(has(S.hazards,x))notice='Hazard already registered; use hazard state.';
      else if(Object.keys(S.hazards).length>=18)notice='Arena hazard registry full.';
      else{S.hazards[x]={type:e(1),clue:e(2),state:'telegraphed',evidence:''};notice='Hazard telegraphed, not activated automatically.';}
    }else if(op==='wave'){
      const status=String(args[1]??'').toLowerCase(),prev=S.waves[x];
      if(args.length!==3||!idOK(x)||!valid.wave.includes(status)||!documented(args[2]))notice='Reinforcement wave requires ID, state and established in-world cause.';
      else if(!prev&&status!=='queued')notice='A wave must first be declared queued; no arbitrary reinforcements.';
      else if(!prev&&Object.keys(S.waves).length>=15)notice='Wave registry full.';
      else if(prev&&((prev.status==='queued'&&!['arrived','cancelled'].includes(status))||(prev.status==='arrived'&&status!=='resolved')||['resolved','cancelled'].includes(prev.status)))notice='Invalid/repeated reinforcement transition.';
      else{S.waves[x]={status,cause:e(2)};notice='Wave '+x+'='+status+' confirmed; no infinite automatic enemy spawns.';}
    }else if(op==='boss'){
      if(x==='tell'||x==='phase'||x==='result'||x==='note'){
        const boss=S.bosses[y];
        if(!boss)notice='Unknown boss. Establish the encounter first.';
        else if(x==='note'){
          const f=String(args[2]??'').toLowerCase();
          if(args.length!==4||!bossFields.includes(f)||!documented(args[3]))notice='Boss template note requires known field and established canon.';
          else {boss.profile[f]=e(3);S.carry.bossProfiles[y]={...boss.profile};notice='Boss profile '+y+' '+f+' retained without scripted outcome.';}
        }else if(x==='tell'){
          if(args.length!==3||!documented(args[2]))notice='Boss weakness or tell requires established observable detail.';
          else{boss.tell=e(2);notice='Boss tell documented; a discovered clue does not guarantee success.';}
        }else if(x==='phase'){
          const stage=Number(args[2]);
          if(args.length!==4||!Number.isInteger(stage)||stage<2||stage>32||stage!==boss.phase+1||!boss.tell||boss.result||!documented(args[3]))notice='Sequential boss phase requires prior clue and confirmed event.';
          else{boss.phase=stage;notice='Boss phase '+stage+' confirmed; no scripted immunity or victory.';}
        }else{
          const result=String(args[2]??'').toLowerCase();
          if(args.length!==4||!valid.bossResult.includes(result)||boss.result||!documented(args[3]))notice='Boss result requires unresolved boss, allowed outcome and proof.';
          else if(S.mode==='nonlethal'&&result==='killed')notice='Nonlethal mode forbids inferred lethal resolution. Confirm a deliberate tone change between encounters.';
          else{boss.result=result;notice='Boss result '+result+' confirmed; aftermath remains separate.';}
        }
      }else if(args.length!==3||!idOK(x)||!label(args[1])||!documented(args[2]))notice='Boss requires ID, role, observed introduction.';
      else if(has(S.bosses,x))notice='Boss exists; update phase/tell/result.';
      else if(Object.keys(S.bosses).length>=8)notice='Boss registry full.';
      else{S.bosses[x]={role:e(1),premise:e(2),phase:1,tell:'',result:'',profile:{...(S.carry.bossProfiles[x]||{})}};notice='Boss registered; no forced phase or encounter outcome.';}
    }else if(op==='aftermath'){
      if(args.length!==2||!label(args[0])||!documented(args[1]))notice='Aftermath requires consequence label and verified evidence.';
      else{event(args[0],args[1]);notice='Confirmed aftermath event recorded; no global relationship rewrites.';}
    }else if(op==='end'){
      const outcome=String(args[0]??'').toLowerCase();
      if(args.length!==2||!valid.outcome.includes(outcome)||!documented(args[1]))notice='Encounter closure needs supported outcome and observed scene evidence.';
      else if(S.scene.status!=='active')notice='Encounter already closed or never started.';
      else{S.scene.status='closed';S.scene.outcome=outcome;event('combat_ended',outcome+': '+e(1));notice='Encounter closed; injuries, damaged gear and witnesses persist until separately resolved.';}
    }
    if(turn>=0)S.last={turn,cmd:message,notice};
  }
  if(!cmd&&!S.on&&a<0)return;
  const views=[`Combat / Beat Them All ${S.on?'ON':'OFF'}; tone=${S.mode}; scene=${S.scene.id||'none'} (${S.scene.status}); pressure=${S.scene.pressure}.`,
    'No hit points, accuracy rolls, forced finishing blows or hidden player decisions. Only established observations change this dated optional ledger; newer confirmed narrative facts supersede stale snapshots. Narrate danger, NPC actions, viable counterplay, terrain and open choices; never narrate voluntary actions, thoughts or feelings for {{user}}.',
    'Danger, position, fatigue, injury, morale, tactics, crowd and environmental pressure are qualitative. Prior wounds, threats and consequences persist until a credible event changes them.'];
  if(S.on){
    if(S.scene.status==='active')views.push('Arena: '+S.scene.arena+'. Current objective: '+S.scene.purpose+'.');
    if(/player|position|condition|injur|fatigue|cover|retreat|rest|status/i.test(message))views.push('Only explicitly confirmed {{user}} state: position='+S.player.position+', condition='+S.player.condition+'. Do not infer or narrate actions to change this.');
    if(S.scene.style&&/style|combo|showmanship|score/i.test(message))views.push('Optional scene style='+S.scene.style+'; never infer a grade without creator/player confirmation.');
    if(/timer|countdown|alarm|deadline|escape|evacuat|reinforcement/i.test(message))for(const [id,t] of Object.entries(S.timers).slice(0,4))views.push('Documented countdown '+id+'='+t.status+'; time advances only when events confirm it.');
    if(/technique|combo|defen[cs]e|counter|parry|dodge|retreat/i.test(message))for(const t of S.techniques.slice(-3))views.push('Observed NPC technique '+t.actor+' '+t.kind+': '+t.description+'.');
    for(const [id,g] of Object.entries(S.objectives).filter(([,v])=>v.status==='open').slice(0,4))views.push('Open objective '+id+' ('+g.kind+').');
    const query=message.toLowerCase();
    if(/cohort|group|enemy|wave|position|status/i.test(query))for(const [id,g] of Object.entries(S.cohorts).filter(([,v])=>v.count>0&&!v.mergedInto).slice(0,5))views.push('Cohort '+id+': '+g.count+' '+g.role+' ('+g.side+'), '+g.position+', '+g.condition+'.');
    const named=Object.entries(S.actors).filter(([id])=>query.includes(id.replace(/_/g,' ')));
    const visible=(named.length?named:Object.entries(S.actors).filter(([,a])=>a.side==='enemy'||a.side==='ally')).slice(0,5);
    for(const [id,a] of visible){const bits=[id,a.side,a.role,'position='+a.position,'condition='+a.condition];if(a.tell&&/attack|strike|tell|counter|dodge|block|move|fight|boss|combat/i.test(query))bits.push('telegraph='+a.tell);views.push('Participant '+bits.join('; ')+'.');}
    if(/tactic|style|weakness|strength|range|enemy|rival|boss/i.test(query))for(const [id,a] of visible.filter(([,a])=>Object.keys(a.profile||{}).length).slice(0,2))views.push('Established fighter profile '+id+': '+Object.entries(a.profile).slice(0,3).map(([k,v])=>k+'='+v).join('; ')+'.');
    if(/shield|weapon|equipment|gear|reload|repair|damage|ammo|lost/i.test(query))for(const [id,g] of Object.entries(S.gear).slice(0,4))views.push('Persisting equipment '+id+'='+g.status+'.');
    if(/crowd|bystander|witness|panic|film|spectator/i.test(query))views.push('Crowd state '+S.scene.crowd+'; never assume all witnesses react identically.');
    if(/morale|surrender|fear|retreat|panic|pressure/i.test(query))views.push('Momentum '+S.scene.momentum+'; morale must remain individual and causally grounded.');
    if(/hazard|environment|obstacle|arena|floor|wall|fire|electric|trap|exit|cover|terrain/i.test(query))for(const [id,h] of Object.entries(S.hazards).slice(0,3))views.push('Arena hazard '+id+' '+h.state+': '+h.clue+'.');
    if(/arena|exit|cover|bridge|gate|structure|terrain|obstacle|repair|broken/i.test(query))for(const [id,item] of Object.entries(S.arena).slice(0,4))views.push('Grounded arena '+id+' '+item.kind+'='+item.state+'; '+item.evidence+'.');
    if(/ally|support|heal|rescue|shield|cover|team|companion/i.test(query))for(const v of S.assists.slice(-2))views.push('Observed ally action '+v.actor+' '+v.kind+': '+v.description+'.');
    if(/enemy|group|flank|team|formation|retreat|crossfire|coordination/i.test(query))for(const [id,g] of Object.entries(S.groups).slice(0,3))views.push('Enemy group '+id+' formation='+g.formation+'; members '+g.members.join(', ')+'.');
    if(/wave|reinforcement|alarm|patrol|backup|flank|enemy/i.test(query))for(const [id,w] of Object.entries(S.waves).slice(0,3))views.push('Reinforcement '+id+' '+w.status+'; known cause='+w.cause+'.');
    if(/boss|leader|phase|weakness|counter|challenge/i.test(query))for(const [id,b] of Object.entries(S.bosses).slice(0,2))views.push('Boss '+id+' phase='+b.phase+' result='+(b.result||'unresolved')+'; observed tell='+b.tell+'.');
    if(S.scene.status==='closed')views.push('Closed encounter '+S.scene.outcome+'; preserve consequences and begin no new battle until scene setup.');
    if(/aftermath|injury|witness|authority|reputation|consequence/i.test(query))for(const x of S.aftermath.slice(-3))views.push('Confirmed consequence '+x.kind+': '+x.detail+'.');
    views.push('NPC reactions may be autonomous but must follow their knowledge, role, pressure and established injuries. No NPC has omniscience. Do not force all opponents into a polite queue, arbitrary infinite waves or mandatory lethal resolutions.');
  }
  const payload=JSON.stringify(S);
  const output=base+BEGIN+'\n'+payload+'\n'+views.join('\n')+(notice?'\nOOC: '+notice+' Director command records facts; it does not advance the scene itself.':'')+'\n'+END;
  if(payload.length<=19000&&output.length<=180000)C.scenario=output;
})();

 }
})();

(function(){
// Context-only retrieval. Never treats a keyword as an outcome or changes character/game state.
const CombatCue = (() => {
  const core = 'Combat only if the present scene is an actual confrontation. Resolve the declared action and credible reactions; end at the next meaningful decision. Keep established counts, relative positions, conditions, objectives and consequences. Do not assign player actions, feelings or intent. Narration first; display only a brief changed-state summary if needed.';
  const strong = /\b(?:combat|brawl|duel|melee|battlefield|firefight|ambush|skirmish|fistfight|enemy attack|boss fight|combat encounter|hostile encounter|fighting stance|incoming attack|draws? (?:his|her|their|a|the|my) (?:sword|blade|weapon))\b/i;
  const actor = /\b(?:opponents?|enemies|enemy|foe|foes|attacker|attackers|assailant|assailants|duelist|rival|fighters?|bruiser|grunts?|skirmisher|grappler|hostile|boss|guard|guards)\b/i;
  const move = /\b(?:attack(?:s|ed|ing)?|strike(?:s)?|swing(?:s|ing)?|parr(?:y|ies|ied)|dodg(?:e|es|ed|ing)|punch(?:es|ed|ing)?|kick(?:s|ed|ing)?|block(?:s|ed|ing)?|grappl(?:e|es|ed|ing)|counter(?:s|ed|ing)?|retreat(?:s|ed|ing)?|flank(?:s|ed|ing)?|disarm(?:s|ed|ing)?|charg(?:e|es|ed|ing)|aim(?:s|ed|ing)?|flee(?:s|ing)?|surrender(?:s|ed|ing)?)\b/i;
  const physical = /\b(?:swing(?:s|ing)? (?:my|his|her|their|a|the) (?:sword|blade|axe|fist|staff)|(?:throw|throws|throwing) (?:a|another|my) punch|(?:punch|kick|grapple|disarm) (?:him|her|them|the (?:enemy|opponent|attacker))|(?:parry|block|dodge|counter) (?:his|her|their|the|an) (?:blow|attack|strike|swing|blade|punch)|(?:charge|rush|lunge) (?:at|toward|towards) (?:the |an? )?(?:enemy|opponent|attacker|foe))\b/i;
  const after = /\b(?:fight|battle|combat|duel|brawl) (?:is|was|has) (?:over|ended|finished)|\b(?:after the (?:fight|battle|combat|duel)|(?:all|last of the) (?:enemies|opponents) (?:are|is) defeated)\b/i;
  const hypothetical = /\b(?:how (?:does|do|would|should)|what if|can you explain|remember (?:the|when)|used to fight|fight against (?:cancer|depression|poverty)|attack the problem|battle with (?:depression|anxiety)|fight (?:against )?(?:depression|anxiety)|(?:no|not in) combat|(?:never|not) fighting)\b/i;
  const focus = [
    [/\b(?:protect|rescue|civilian|hostage|escape|deadline|countdown|timer|objective|reinforcements?|waves?)\b/i,'Keep the objective, timer, exit and finite reinforcements causal; victory is not just defeating enemies.'],
    [/\b(?:boss|phase|weakness|elite|telegraph|tell|signature move)\b/i,'Expose specific readable threats and temporary openings. Advance boss phases only on their conditions; legitimate early resolutions remain possible.'],
    [/\b(?:injur\w*|wound\w*|fatigue|exhaust\w*|winded|stamina|bleed\w*|gear|damaged|recover\w*|disarm\w*)\b/i,'Carry wounds, fatigue, equipment damage and recovery forward; match severity and ability to established facts and tone.'],
    [/\b(?:surround\w*|flank\w*|crowd|bystander|cover|exit|terrain|hazard|obstacle|group|formation|range|distance|position)\b/i,'Keep spatial relations clear. Aggregate interchangeable groups by count/role/state; track named or distinct fighters individually. Use only established terrain and hazards.'],
    [/\b(?:parry|dodge|combo|counter|block|guard|retreat|feint|grapple|strike|defen[cs]e)\b/i,'Resolve success, cost, trade, complication, failure or reversal from context. Defense, retreat, teamwork and improvisation are meaningful; no automatic win or arbitrary denial.'],
    [/\b(?:morale|surrender|fear|panic|flee|bargain|mercy|intimidat\w*|leadership)\b/i,'Let morale vary by role, knowledge, motive, discipline and escape options; never force everyone to surrender or ignore fear.'],
    [/\b(?:ally|allies|companion|support|team|shield|heal\w*|evacuat\w*)\b/i,'Allies act from their own knowledge and abilities; create openings and risks without taking over player decisions.'],
    [/\b(?:witness|reputation|aftermath|authorit\w*|medical|damage|arrest|legal|revenge)\b/i,'Carry witnessed social, legal, material and relationship consequences into later scenes; no instant universal reputation change.']
  ];
  function read(x) {
    if(typeof x==='string')return x;
    if(!x||typeof x!=='object'||Array.isArray(x))return '';
    const fields=[x.content,x.message,x.text,x.mes,x.body].filter(v=>v!==undefined&&v!==null);
    return fields.length&&fields.every(v=>typeof v==='string'&&v===fields[0])?fields[0]:'';
  }
  function role(x) {
    if(!x||typeof x!=='object'||Array.isArray(x))return 0;
    const roles=[x.role,x.sender,x.author_role,x.authorRole,x.type].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
    const user=x.is_user===true||x.isUser===true||x.is_bot===false||x.isBot===false||roles.some(v=>['user','human','player'].includes(v));
    const non=x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||roles.some(v=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(v));
    return non?-1:user?1:0;
  }
  function cue(current,history=[]) {
    const t=read(current).slice(0,6000);
    if(!t.trim()||/^\s*(?:\/combat\b|!cb(?:-carry)?\b|!game combat\b)/i.test(t)||hypothetical.test(t))return '';
    const recent=history.slice(-3).map(read).filter(Boolean).join('\n').slice(-6000);
    const direct=strong.test(t)||physical.test(t)||(actor.test(t)&&move.test(t));
    if(after.test(t)) return 'Combat aftermath only if this encounter actually ended. Preserve injuries, fatigue, damaged gear, witnesses and unresolved obligations; do not initiate another fight or reset established facts.';
    const continuing=!after.test(recent)&&(strong.test(recent)||physical.test(recent)||(actor.test(recent)&&move.test(recent)))&&move.test(t);
    if(!direct&&!continuing)return '';
    const picked=focus.filter(([rx])=>rx.test(t)).map(([,s])=>s);
    if(picked.length<3)for(const [rx,s] of focus)if(picked.length<3&&!picked.includes(s)&&rx.test(recent))picked.push(s);
    return [core,...picked.slice(0,3)].join('\n');
  }
  return {cue,read,role};
})();

const CB=(()=>{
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
    must(obj(s.actors)&&Array.isArray(s.order)&&s.order.length>0&&new Set(s.order).size===s.order.length&&s.order.every(k=>id(k)&&own(s.actors,k))&&int(s.turn,0,s.order.length-1)&&int(s.round,1),'Invalid encounter snapshot.');
    for(const a of Object.values(s.actors))must(obj(a)&&int(a.maxHp,1)&&int(a.hp,0,a.maxHp)&&int(a.maxAp)&&int(a.ap,0,a.maxAp)&&int(a.defense,-1000000,1000000),'Invalid actor state.');
    must(e.actor===s.order[s.turn]&&own(s.actors,e.actor),'Actor not on turn.');const a=s.actors[e.actor];
    if(e.op==='attack'){
      must(a.hp>0&&id(e.target)&&own(s.actors,e.target)&&e.target!==e.actor&&s.actors[e.target].hp>0,'Invalid attack participants.');const b=s.actors[e.target];
      must(int(e.cost,1,a.ap)&&int(e.faces,2,1000)&&int(e.roll,1,e.faces)&&int(e.modifier,-1000000,1000000)&&int(e.damage),'Invalid declared roll, AP cost or damage.');
      const total=e.roll+e.modifier,hit=total>=b.defense; a.ap-=e.cost;if(hit)b.hp=Math.max(0,b.hp-e.damage);result={total,target:b.defense,hit,damage:hit?Math.min(input.actors[e.target].hp,e.damage):0};
    }else if(e.op==='end_turn'){
      let n=0;do{s.turn=(s.turn+1)%s.order.length;if(s.turn===0)s.round++;n++;}while(n<s.order.length&&s.actors[s.order[s.turn]].hp===0);
      must(s.actors[s.order[s.turn]].hp>0,'No active actor remaining; declare encounter outcome outside this calculator.');s.actors[s.order[s.turn]].ap=s.actors[s.order[s.turn]].maxAp;result={actor:s.order[s.turn],round:s.round};
    }else throw Error('Unsupported combat event.');
    log[e.id]=e;s.events=log;must(validJSON(s),'Result exceeds supported state bounds.');return {ok:true,state:s,result};
  }catch(err){return {ok:false,state:input,reason:String(err.message||err)};}
}
const CAP=200;
const short=s=>typeof s==='string'&&s.length<=8&&id(s);
const val=(s,lo,hi)=>/^(?:0|-?[1-9][0-9]{0,6})$/.test(s)&&int(Number(s),lo,hi)?Number(s):null;
function initial(raw){
 const fields=raw.split(',');
 if(fields.length<4||fields.length>6)return null;
 const [t,r,...entries]=fields,turn=val(t,0,entries.length-1),round=val(r,1,1000000);
 if(turn===null||round===null)return null;
 const actors={},order=[];
 for(const rawActor of entries){
  const p=rawActor.split('~');
  if(p.length!==6)return null;
  const [k,h,m,a,n,d]=p;
  if(!short(k)||own(actors,k))return null;
  const maxHp=val(m,1,1000000),maxAp=val(n,0,1000000),defense=val(d,-1000000,1000000);
  const hp=val(h,0,maxHp??-1),ap=val(a,0,maxAp??-1);
  if([hp,maxHp,ap,maxAp,defense].includes(null))return null;
  order.push(k);actors[k]={hp,maxHp,ap,maxAp,defense};
 }
 return {actors,order,turn,round};
}
function parse(raw){
 if(raw.length>96)return null;
 const [op,key,actor,...rest]=raw.split(',');
 if(!short(key)||!short(actor))return null;
 const e={id:key,confirmed:true,actor};
 if(op==='e'&&rest.length===0)return {...e,op:'end_turn'};
 if(op!=='a'||rest.length!==6)return null;
 const [target,c,r,f,m,d]=rest;
 if(!short(target))return null;
 const cost=val(c,1,1000000),faces=val(f,2,1000),roll=val(r,1,faces??-1),modifier=val(m,-1000000,1000000),damage=val(d,0,1000000);
 return [cost,faces,roll,modifier,damage].includes(null)?null:{...e,op:'attack',target,cost,faces,roll,modifier,damage};
}
const ascii=s=>typeof s==='string'&&/^[\x21-\x7e]+$/.test(s)&&!/[\r\n]/.test(s);
function restore(cap){
 if(typeof cap!=='string'||cap.length>CAP||!ascii(cap)||!cap.startsWith('cb1|'))return null;
 const [setup,...log]=cap.slice(4).split(';');
 let state=initial(setup);
 if(!state)return null;
 for(const raw of log){
  const e=parse(raw);if(!e)return null;
  const q=resolve(state,e);if(!q.ok||q.replay)return null;
  state=q.state;
 }
 return state;
}
function carry(capsule,raw){
 const old=restore(capsule);
 const out=(status,c=capsule,r=null,state=old)=>({status,capsule:c,transition:r,state});
 if(!old)return out('invalid_capsule',null);
 if(typeof raw!=='string'||raw.length>96)return out('transport_limit');
 const event=ascii(raw)?parse(raw):null;
 if(!event)return out('invalid_event');
 const q=resolve(old,event);
 if(!q.ok)return out(q.reason);
 if(q.replay)return out('replay');
 const next=capsule+';'+raw;
 if(next.length>CAP)return out('capsule_full');
 const again=restore(next);
 if(!again||canon(again)!==canon(q.state))return out('codec_mismatch');
 return out('accepted',next,q.result,q.state);
}
return {carry,restore,initial,parse,resolve};
})();

// Compact numeric checkpoint, opt-in. Sequence is encounter-local, not host message count.
const CombatCheckpoint = (() => {
  const MAX=1000000, LIMIT=200;
  const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,7}$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
  const int=(n,l,h)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
  const base=(s,l,h)=>{if(typeof s!=='string'||! /^(?:0|-?[1-9a-z][0-9a-z]{0,3})$/.test(s))return null;const n=parseInt(s,36);return int(n,l,h)&&n.toString(36)===s?n:null;};
  const dec=(s,l,h)=>{if(typeof s!=='string'||! /^(?:0|-?[1-9][0-9]{0,6})$/.test(s))return null;const n=Number(s);return int(n,l,h)?n:null;};
  function encode(s) {return 'cb2|'+[s.turn,s.round,s.seq].map(n=>n.toString(36)).join('~')+';'+s.actors.map(a=>[a.id,...[a.hp,a.maxHp,a.ap,a.maxAp,a.defense].map(n=>n.toString(36))].join('~')).join(';');}
  function read(c) {
    if(typeof c!=='string'||c.length>LIMIT||!c.startsWith('cb2|')||! /^(?:[\x21-\x7e])+$/ .test(c)||/[\r\n]/.test(c))return null;
    const [head,...rows]=c.slice(4).split(';'); if(rows.length<2||rows.length>4)return null;
    const h=head.split('~'); if(h.length!==3)return null;
    const turn=base(h[0],0,rows.length-1),round=base(h[1],1,MAX),seq=base(h[2],0,MAX);
    if([turn,round,seq].includes(null))return null;
    const actors=[];
    for(const row of rows){const a=row.split('~');if(a.length!==6||!id(a[0])||actors.some(x=>x.id===a[0]))return null;
      const maxHp=base(a[2],1,MAX),maxAp=base(a[4],0,MAX),defense=base(a[5],-MAX,MAX),hp=base(a[1],0,maxHp??-1),ap=base(a[3],0,maxAp??-1);
      if([maxHp,maxAp,defense,hp,ap].includes(null))return null;actors.push({id:a[0],hp,maxHp,ap,maxAp,defense});}
    const s={turn,round,seq,actors};return encode(s)===c?s:null;
  }
  function carry(c,raw){
    const s=read(c), no=status=>({status,capsule:c,transition:null});if(!s)return no('invalid_capsule');
    if(typeof raw!=='string'||raw.length>96||! /^[\x21-\x7e]+$/.test(raw)||/[\r\n]/.test(raw))return no('invalid_event');
    const p=raw.split(','),op=p[0],seq=dec(p[1],1,MAX),a=s.actors[s.turn];
    if(seq===null||!id(p[2])||!['a','e'].includes(op)||(op==='a'?p.length!==9:p.length!==3))return no('invalid_event');
    if(seq<=s.seq)return no('stale_event');if(seq!==s.seq+1)return no('sequence_gap');if(a.id!==p[2])return no('actor_not_on_turn');
    let transition;
    if(op==='a'){
      const b=s.actors.find(x=>x.id===p[3]);const cost=dec(p[4],1,MAX),faces=dec(p[6],2,1000),roll=dec(p[5],1,faces??-1),modifier=dec(p[7],-MAX,MAX),damage=dec(p[8],0,MAX);
      if([cost,faces,roll,modifier,damage].includes(null)||!b||b===a||a.hp===0||b.hp===0||cost>a.ap)return no('invalid_attack');
      const total=roll+modifier,hit=total>=b.defense,applied=hit?Math.min(b.hp,damage):0;
      a.ap-=cost;b.hp-=applied;transition={total,target:b.defense,hit,damage:applied};
    }else{
      let found=false;for(let i=0;i<s.actors.length;i++){s.turn=(s.turn+1)%s.actors.length;if(s.turn===0)s.round++;if(s.actors[s.turn].hp>0){found=true;break;}}
      if(!found)return no('no_active_actor');if(s.round>MAX)return no('round_limit');s.actors[s.turn].ap=s.actors[s.turn].maxAp;transition={actor:s.actors[s.turn].id,round:s.round};
    }
    s.seq=seq;const next=encode(s);if(!read(next))return no('checkpoint_limit');return {status:'accepted',capsule:next,transition,state:s};
  }
  function view(c){const s=read(c);return s?'Round '+s.round+'; turn '+s.actors[s.turn].id+'; event '+s.seq+'. '+s.actors.map(a=>a.id+': HP '+a.hp+'/'+a.maxHp+', AP '+a.ap+'/'+a.maxAp).join('; '):'';}
  return {read,encode,carry,view};
})();

const CombatNumeric=(()=>{
  const valid=c=>typeof c==='string'&&(c.startsWith('cb2|')?!!CombatCheckpoint.read(c):c.startsWith('cb1|')?!!CB.restore(c):false);
  const view=c=>{if(c.startsWith('cb2|'))return CombatCheckpoint.view(c);const s=CB.restore(c);return s?'Round '+s.round+'; turn '+s.order[s.turn]+'. '+s.order.map(id=>id+': HP '+s.actors[id].hp+'/'+s.actors[id].maxHp+', AP '+s.actors[id].ap+'/'+s.actors[id].maxAp).join('; '):'';};
  function start(raw){
    const rows=raw.split(';');if(rows.length<2||rows.length>4)return '';
    const actors=[];
    for(const row of rows){const a=row.split(',');if(a.length!==4||! /^(?:[A-Za-z0-9][A-Za-z0-9_.-]{0,7})$/.test(a[0])||actors.some(x=>x.id===a[0])||a.slice(1).some(v=>! /^(?:0|-?[1-9][0-9]{0,6})$/.test(v)))return '';
      const [hp,ap,defense]=a.slice(1).map(Number);actors.push({id:a[0],hp,maxHp:hp,ap,maxAp:ap,defense});}
    const c=CombatCheckpoint.encode({turn:0,round:1,seq:0,actors});return CombatCheckpoint.read(c)?c:'';
  }
  const carry=(c,raw)=>c.startsWith('cb2|')?CombatCheckpoint.carry(c,raw):CB.carry(c,raw);
  function command(c,text){
    const result=(status,report='',capsule=c,changed=false)=>({status,report,capsule,changed});
    if(typeof text!=='string'||text.length>320||/[\r\n]/.test(text))return result('invalid_command');
    if(text.startsWith('!cb odds ')){
      const p=text.slice(9).split(' ');if(p.length!==3||p.some(x=>! /^(?:0|-?[1-9][0-9]{0,6})$/.test(x)))return result('invalid_odds','Supply three integer inputs: faces, defense, modifier.');
      const [f,d,m]=p.map(Number);if(f<2||f>1000||Math.abs(d)>1000000||Math.abs(m)>1000000)return result('invalid_odds','Odds inputs exceed supported bounds.');
      const favorable=Math.max(0,Math.min(f,f+1-(d-m)));return result('odds','Hit probability '+favorable+'/'+f+'; this is not a roll or outcome.');
    }
    if(text==='!cb reset')return result('reset','Optional numeric state cleared; narrative facts remain.', '',true);
    if(text==='!cb status')return valid(c)?result('status',view(c)):result('no_checkpoint','No valid numeric checkpoint. Normal narrative mode remains available.');
    if(text.startsWith('!cb init ')||text.startsWith('!cb restore ')||text.startsWith('!cb start ')){
      if(c)return result('checkpoint_exists','Reset explicitly before replacing the current numeric encounter.');
      const restoring=text.startsWith('!cb restore '),next=text.startsWith('!cb start ')?start(text.slice(10)):text.slice(restoring?12:9);if(!valid(next))return result('invalid_capsule','Invalid initial numeric checkpoint.');
      if(!restoring&&next.startsWith('cb2|')&&CombatCheckpoint.read(next).seq!==0)return result('invalid_initial_sequence','A new cb2 encounter starts at sequence 0.');
      return result('initialized',view(next),next,true);
    }
    if(text.startsWith('!cb-carry ')){
      if(c)return result('checkpoint_exists','Manual carry is separate from stored numeric mode.');
      const body=text.slice(10),i=body.indexOf(' ');if(i<1)return result('invalid_carry_shape');
      const supplied=body.slice(0,i);if(!valid(supplied))return result('invalid_capsule');const r=carry(supplied,body.slice(i+1));
      return result(r.status,JSON.stringify({status:r.status,capsule:r.capsule,transition:r.transition}));
    }
    if(!text.startsWith('!cb '))return result('not_command');
    if(!valid(c))return result('no_checkpoint','Initialize an optional numeric encounter before using events.');
    const r=carry(c,text.slice(4));
    if(r.status!=='accepted')return result(r.status,'No numeric change: '+r.status);
    return result('accepted',JSON.stringify(r.transition)+'; '+view(r.capsule),r.capsule,true);
  }
  return {valid,view,command};
})();

// Optional small numeric state; scenario persistence is not assumed or certified.
(function(){
 if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
 const C=context.character,H=context.chat||{},B='\n\n[[RP-AICE:COMBAT:CHECKPOINT:BEGIN]]\n',E='\n[[RP-AICE:COMBAT:CHECKPOINT:END]]';
 const RB='\n\n[[RP-AICE:COMBAT:RESULT:BEGIN]]\n',RE='\n[[RP-AICE:COMBAT:RESULT:END]]';
 let s=C.scenario;const ri=s.indexOf(RB),rj=s.indexOf(RE);
 if((ri<0)!==(rj<0)||ri!==s.lastIndexOf(RB)||rj!==s.lastIndexOf(RE)||(ri>=0&&rj<ri+RB.length))return;
 if(ri>=0)s=s.slice(0,ri)+s.slice(rj+RE.length);
 const i=s.indexOf(B),j=s.indexOf(E);
 if((i<0)!==(j<0)||i!==s.lastIndexOf(B)||j!==s.lastIndexOf(E)||(i>=0&&j<i+B.length))return;
 const base=i<0?s:s.slice(0,i)+s.slice(j+E.length);
 let prev=null;
 if(i>=0){try{prev=JSON.parse(s.slice(i+B.length,j).split('\n')[0]);if(!prev||typeof prev!=='object'||!CombatNumeric.valid(prev.capsule)||!Number.isSafeInteger(prev.count)||typeof prev.command!=='string')return;}catch(_){return;}}
 const h=Array.isArray(H.last_messages)?H.last_messages:Array.isArray(H.messages)?H.messages:[],tail=h[h.length-1],raw=H.last_message??tail;
 const t=CombatCue.read(raw).trim();
 const command=/^!cb(?:-carry)?(?: |$)/.test(t), legacy=/^!game combat(?: |$)/.test(t)||/^\/combat(?: |$)/.test(t);
 const ownerConflict=base.includes('[FORGE_COMBAT_BEGIN]')||base.split(/\r?\n/).some(line=>line.trim()==='[[RP-AICE:COMBAT:QUALITATIVE]]');
 const count=Number.isSafeInteger(H.message_count)&&H.message_count>0?H.message_count:null;
 const verified=CombatCue.role(H)>=0&&CombatCue.role(raw)>=0&&CombatCue.role(tail)>=0&&(CombatCue.role(raw)===1||CombatCue.role(tail)===1)&&(!tail||CombatCue.read(tail).trim()===t);
 let report='',next=prev;
 if(command&&verified&&count!==null){
   if(ownerConflict){C.scenario=s+RB+'Another optional combat mode is selected; reset it explicitly first.'+RE;return;}
   if(prev&&count<=prev.count){if(count===prev.count&&t===prev.command)report=prev.report||'';else report='Repeated, edited or retrograde event; previous checkpoint retained.';}
   else{
     const r=CombatNumeric.command(prev?prev.capsule:'',t);
     report=r.report||r.status;
     if(r.changed)next=r.status==='reset'?null:{capsule:r.capsule,count,command:t,report};
   }
 }else if(prev&&legacy)report='A compact numeric encounter already owns combat state; reset it explicitly before using another calculator.';
 else if(prev&&CombatCue.cue(t,h.slice(0,-1)))report=CombatNumeric.view(prev.capsule)+'; only explicitly confirmed numeric facts apply; do not generate or assume a state update.';
 if(!next){const out=base+(report?RB+'Optional combat calculator: '+report.slice(0,800)+RE:'');if(out.length<=180000&&out!==C.scenario)C.scenario=out;return;}
 const body=JSON.stringify(next).replace(/\[\[/g,'\\u005b[');
 const out=base+B+body+(report?'\nOptional combat calculator: '+report.slice(0,800):'')+E;
 if(out.length<=180000)C.scenario=out;
})();

// Run after the legacy command adapter. A separate bounded cue contains no state.
(function(){
 if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
 const C=context.character,H=context.chat||{},B='\n\n[[RP-AICE:COMBAT:CUE:BEGIN]]\n',E='\n[[RP-AICE:COMBAT:CUE:END]]';
 const original=C.scenario,i=original.indexOf(B),j=original.indexOf(E);
 if((i<0)!==(j<0)||i!==original.lastIndexOf(B)||j!==original.lastIndexOf(E)||(i>=0&&j<i+B.length))return;
 const base=i<0?original:original.slice(0,i)+original.slice(j+E.length);
 // Suppress stale automatic cues even when no new cue matches.
 const h=Array.isArray(H.last_messages)?H.last_messages:Array.isArray(H.messages)?H.messages:[];
 const tail=h[h.length-1],raw=H.last_message??tail;
 let text=CombatCue.read(raw);
 if(CombatCue.role(raw)<0||CombatCue.role(tail)<0||CombatCue.role(H)<0||(tail&&CombatCue.read(tail)&&CombatCue.read(tail)!==text))text='';
 let cue=CombatCue.cue(text,h.slice(0,-1));
 if(cue.length>1150)cue='';
 const out=base+(cue?B+cue+E:'');
 if(out.length<=180000&&out!==original)C.scenario=out;
})();

})();
