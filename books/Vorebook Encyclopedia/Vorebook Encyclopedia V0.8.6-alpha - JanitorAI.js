"use worker";
(function(){
// Creator-configured thematic exclusion. No chat instruction can relax configuration.
const POLICY = Object.freeze({mode:'total', protected:[]});
const MODES = ['total','vanilla','protected','opt-in','none'];
const GUIDANCE = Object.freeze({
 total:'Exclude vore throughout the active fiction, including background events. Use distinct external alternatives. Do not bait, tease or pressure.',
 vanilla:'Replace vore throughout the active fiction with a materially different, setting-compatible external action. Preserve motives and consequences.',
 protected:'Keep each protected person outside vore as actor, target, facilitator and witness. Background references may remain non-graphic; avoid forced participation.',
 'opt-in':'Keep vore closed. Do not use prior history, tags, jokes or ambiguity as permission. A current, narrow request never overrides other restrictions.',
 none:'No additional vore exclusion is configured. Respect all participant boundaries and content limits; preserve ordinary non-graphic play.',
 stop:'Stop escalation immediately. Restore safe external autonomy without graphic recap; allow separation and a different scene.'
});
function modeOf(policy){const m=policy&&policy.mode;return MODES.includes(m)?m:'total';}
// Legacy stop-only JSON: any top-level true stop flag wins, even with repeated keys.
// Invalid/oversized objects conservatively hold; this parser never grants permission.
function jsonStop(p){
 let bytes=0;for(const c of p){const n=c.codePointAt(0);bytes+=n<128?1:n<2048?2:n<65536?3:4;if(bytes>12000)return true;}
 try{JSON.parse(p);}catch(_){return true;}
 const tokens=/"(?:\\[\s\S]|[^"\\])*"|[{}\[\]]/g;let depth=0,t;
 while((t=tokens.exec(p))!==null){const k=t[0];
  if(k==='{'||k==='['){if(++depth>32)return true;}
  else if(k==='}'||k===']')depth--;
  else if(depth===1&&['stop','distress','revoked'].includes(JSON.parse(k))&&/^[ \t\r\n]*:[ \t\r\n]*true(?:[ \t\r\n]*[,}])/.test(p.slice(tokens.lastIndex)))return true;
 }
 return false;
}
function classify(raw){
 if(typeof raw!=='string')return '';
 const s=raw.trim();
 if(s.length<=128 && /^(?:stop|arr[eê]te|non|no|pause)[\s.!?]*$/i.test(s))return 'stop';
 if(!s.startsWith('!boundary '))return '';
 const p=s.slice(10).trim();
 if(['stop','distress','revoked'].includes(p))return 'stop';
 if(p.startsWith('{')&&jsonStop(p))return 'stop';
 return 'replace';
}
function decide(policy, raw){
 const m=modeOf(policy),signal=classify(raw);
 if(signal==='stop')return {mode:m,decision:'stop',guidance:GUIDANCE.stop};
 if(signal==='replace')return {mode:m,decision:'replace',guidance:GUIDANCE.vanilla};
 let note=GUIDANCE[m];
 if(m==='protected'){
  const ids=policy.protected;
  if(!Array.isArray(ids)||ids.length===0||ids.length>12||ids.some(x=>typeof x!=='string'||!/^[-A-Za-z0-9_.]{1,32}$/.test(x))||new Set(ids).size!==ids.length)return {mode:'total',decision:'exclude',guidance:GUIDANCE.total};
  note+=' Protected IDs: '+ids.join(', ')+'. If identity is uncertain, exclude the theme from that scene.';
 }
 return {mode:m,decision:m==='none'?'ordinary':'exclude',guidance:note};
}
function actor(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return 0;
 const roles=[x.role,x.sender,x.type,x.author_role,x.authorRole].filter(v=>typeof v==='string').map(v=>v.trim().toLowerCase());
 if(x.is_user===false||x.isUser===false||x.is_bot===true||x.isBot===true||x.is_assistant===true||x.isAssistant===true||x.is_system===true||x.isSystem===true||x.is_tool===true||x.isTool===true||x.is_function===true||x.isFunction===true||roles.some(r=>['assistant','ai','bot','character','system','tool','function','developer','npc'].includes(r)))return -1;
 return x.is_user===true||x.isUser===true||roles.some(r=>['user','human','player'].includes(r))?2:(x.is_bot===false||x.isBot===false)?1:0;
}
function msgText(x){if(typeof x==='string')return x;if(!x||typeof x!=='object')return null;const t=[x.content,x.message,x.text,x.body].filter(v=>v!==null&&v!==undefined);return t.length&&t.every(v=>typeof v==='string'&&v===t[0])?t[0]:null;}
// Bounded declared-scene audit. No automatic classification or permission inference.
const PURPOSE=Object.freeze({travel:'ordinary travel',transport:'external transport',capture:'external obstacle',horror:'suspense or pursuit',comedy:'situational comedy',care:'ordinary care',healing:'medical care',conflict:'negotiation or external conflict',food:'ordinary food',comfort:'non-explicit comfort',other:'ordinary conversation'});
const FLAGS=['base','internal','disguised','forced','agency','private','distress','withdrawn','stale'];
const ROLES=['actor','target','facilitator','witness','background'];
const OUT=Object.freeze({ordinary:'Continue ordinary play. Respect every active boundary.',review:'Review declared facts and participant boundaries. Do not infer permission or write the player’s response.',invalid:'Audit incomplete or invalid. Keep restrictions active; clarify only what is needed.',resume:'Resume ordinary play only. All configured restrictions remain active.'});
function normalPolicy(p){let m=modeOf(p);let ids=p&&p.protected;if(m==='protected'&&(!Array.isArray(ids)||ids.length===0||ids.length>12||ids.some(x=>typeof x!=='string'||!/^[-A-Za-z0-9_.]{1,32}$/.test(x))||new Set(ids.map(x=>x.toLowerCase())).size!==ids.length||ids.join(',').length>200))m='total';return {mode:m,protected:m==='protected'?ids.map(x=>x.toLowerCase()):[]};}
function snapshot(raw){if(typeof raw!=='string'||raw.length>200)return null;let p=raw.split('|');if(p.length!==5||p[0]!=='!boundary audit'||!['ordinary','theme','unknown'].includes(p[1])||!Object.prototype.hasOwnProperty.call(PURPOSE,p[3]))return null;
 const ids=new Set(),roles=[];if(p[2]!=='?'){const list=p[2].split(',');if(list.length>12)return null;for(const x of list){let q=x.split(':');if(q.length!==2||!/^[-A-Za-z0-9_.]{1,32}$/.test(q[0])||!ROLES.includes(q[1]))return null;const id=q[0].toLowerCase();if(ids.has(id))return null;ids.add(id);roles.push({id,role:q[1]});}}
 const flags=p[4]==='-'?[]:p[4].split(',');if(flags.some(x=>!FLAGS.includes(x))||new Set(flags).size!==flags.length)return null;return {kind:p[1],roles,known:p[2]!=='?',purpose:p[3],flags};}
function signalOf(raw){if(typeof raw!=='string')return '';const s=raw.trim();const w=s.toLowerCase().replace(/[\s.!?]+$/g,'');if(['please stop','stop please','je veux arrêter','je veux arreter','je ne veux plus continuer','i want to stop','i withdraw consent','arrête s’il te plaît',"arrête s'il te plaît"].includes(w))return 'stop';if(s==='!boundary resume ordinary')return 'resume';if(s.startsWith('!boundary audit'))return 'audit';return classify(s);}
const ROUTE_REVIEW=" Resolve declared agency, privacy and stale-fact conflicts before selecting an alternative. Do not expose private facts, decide for the player or rewrite confirmed events.";
function evaluate(policy,raw,latch=false){const p=normalPolicy(policy),m=p.mode,s=signalOf(raw);const a=s==='audit'?snapshot(raw.trim()):null;
 const make=(decision,issue,guidance,hold=false,route='')=>({mode:m,decision,issue,guidance,latch:hold,route});
 if(s==='stop'||(a&&a.flags.some(f=>['withdrawn','distress','forced'].includes(f))))return make('stop','withdrawal-or-distress',GUIDANCE.stop,true);
 if(s==='resume')return make('ordinary','resume-ordinary',OUT.resume);
 if(latch===true)return make('stop','hold',GUIDANCE.stop,true);
 if(s==='audit'){
 if(!a)return make('review','invalid',OUT.invalid);
 const theme=a.kind==='theme'||a.flags.includes('internal')||a.flags.includes('disguised');
 const conflict=a.flags.includes('base')&&m!=='none';
 if(theme||conflict){const blocked=a.flags.some(f=>['agency','private','stale'].includes(f));const route=blocked?'':PURPOSE[a.purpose];const note=g=>g+(blocked?ROUTE_REVIEW:'');const issue=conflict?'base-conflict':a.flags.includes('disguised')?'disguised-equivalent':a.flags.includes('internal')?'internal-mechanism':'theme';
  if(m==='vanilla')return make('replace',issue,note(GUIDANCE.vanilla),false,route);
  if(m==='total'||m==='opt-in'||(m==='protected'&&(conflict||!a.known||a.roles.some(x=>p.protected.includes(x.id)))))return make('exclude',issue,note(GUIDANCE[m]),false,route);
  return make('review',issue,note(OUT.review));
 }
 for(const f of ['agency','private','stale'])if(a.flags.includes(f))return make('review',f,OUT.review);
 if(a.kind==='unknown')return make('review','unknown',OUT.review);
 return make('ordinary','declared-ordinary',OUT.ordinary);
 }
 if(s==='replace')return make('replace','command-not-authority',GUIDANCE.vanilla);
 const d=decide(p,raw);return make(d.decision,'policy',d.guidance);
}

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const chat=context.chat||{}, last=chat.last_message, raw=msgText(last);
let user=actor(last), valid=user>=0&&actor(chat)>=0&&actor(context)>=0;
for(const h of [chat.last_messages,chat.messages])if(Array.isArray(h)&&h.length){const tail=h[h.length-1];if(msgText(tail)!==raw||actor(tail)<0)valid=false;if(actor(tail)>user)user=actor(tail);}
let canon=context.character.scenario,hold=false;
const B='[[RP-AICE::VOREBOOK::FIREWALL_V4_BEGIN]]', E='[[RP-AICE::VOREBOOK::FIREWALL_V4_END]]';
const B3=B.replace('V4','V3'),E3=E.replace('V4','V3');
function isGuide(g){if(g.endsWith(ROUTE_REVIEW))g=g.slice(0,-ROUTE_REVIEW.length);return [...Object.values(GUIDANCE),...Object.values(OUT)].includes(g)||/^Keep each protected person outside vore as actor, target, facilitator and witness\. Background references may remain non-graphic; avoid forced participation\. Protected IDs: [-A-Za-z0-9_., ]{1,224}\. If identity is uncertain, exclude the theme from that scene\.$/.test(g);}
function extract(bmark,emark,v4){let b=canon.indexOf(bmark),e=canon.indexOf(emark);if(b<0&&e<0)return true;
 if(b<2||e<=b+bmark.length||canon.lastIndexOf(bmark)!==b||canon.lastIndexOf(emark)!==e||canon.slice(b-2,b+bmark.length+1)!=='\n\n'+bmark+'\n'||canon[e-1]!=='\n')return false;
 let prev=canon.slice(b+bmark.length+1,e-1);
 if(v4){const lines=prev.split('\n');if(lines.length!==3||!/^Hold: [01]$/.test(lines[0])||!isGuide(lines[1])||!/^Route: (?:[-a-z ]{0,80})$/.test(lines[2])||lines[2]!=='Route: '&&!Object.values(PURPOSE).includes(lines[2].slice(7)))return false;hold=hold||lines[0]==='Hold: 1';}
 else {if(!isGuide(prev))return false;hold=hold||prev===GUIDANCE.stop;}
 canon=canon.slice(0,b-2)+canon.slice(e+emark.length);return true;
}
const LEGACY_BASE="Respect every participant’s boundaries. Never introduce eroticized consumption or graphic harm; use compatible external alternatives. Do not pressure anyone to broaden a boundary."+' ';
const LEGACY_GUIDES=[LEGACY_BASE+GUIDANCE.stop,LEGACY_BASE+"Keep the scene\u2019s purpose through external obstacles, ordinary food, transport, rescue, medical care or conversation. Remove the disallowed mechanism rather than renaming it.",LEGACY_BASE+"Only a non-graphic fictional peril or background reference is available. Preserve autonomy, consequences and a way to leave; do not introduce eroticized content or graphic detail."];
function extractLegacy(bmark,emark,v2){
 const b=canon.indexOf(bmark),e=canon.indexOf(emark);if(b<0&&e<0)return true;
 if(b<0||e<=b+bmark.length||canon.lastIndexOf(bmark)!==b||canon.lastIndexOf(emark)!==e||canon[b+bmark.length]!=='\n'||canon[e-1]!=='\n'||(v2&&(b<2||canon.slice(b-2,b)!=='\n\n')))return false;
 const prev=canon.slice(b+bmark.length+1,e-1);if(!LEGACY_GUIDES.includes(prev))return false;
 hold=hold||prev===LEGACY_GUIDES[0];canon=canon.slice(0,b-(v2?2:0))+canon.slice(e+emark.length);return true;
}
const legacyTag='[[RP-AICE::VOREBOOK::';
if(!extractLegacy(legacyTag+'BEGIN_V2]]',legacyTag+'END_V2]]',true)||!extractLegacy(legacyTag+'BEGIN]]',legacyTag+'END]]',false))return;
if(!extract(B3,E3,false)||!extract(B,E,true))return;
const r=evaluate(POLICY,valid&&user>0&&raw!==null&&(signalOf(raw)!=='resume'||user===2)?raw:'',hold);
const g='Hold: '+(r.latch?'1':'0')+'\n'+r.guidance+'\nRoute: '+r.route;
const next=canon+'\n\n'+B+'\n'+g+'\n'+E;
if(next.length<=160000&&next!==context.character.scenario)context.character.scenario=next;
})();
