"use worker";
(function(){
const Species=(()=>{
const profiles={"human-f":{"form":"adult-human","axis":"stature","dimensions":{"eye-height":[0.9277,0.9277],"shoulder-height":[0.8168,0.8168],"elbow-height":[0.6305,0.6305],"knuckle-height":[0.4374,0.4374],"sitting-height":[0.5296,0.5296],"head-breadth":[0.0903,0.0903],"head-circumference":[0.3421,0.3421],"interpupillary-distance":[0.0363,0.0363],"elbow-fingertip-length":[0.2623,0.2623],"hand-length":[0.1118,0.1118],"hand-breadth":[0.0477,0.0477],"hand-circumference":[0.1144,0.1144],"chest-depth":[0.1508,0.1508],"foot-length":[0.1502,0.1502],"foot-breadth":[0.0551,0.0551],"sitting-hip-breadth":[0.2268,0.2268],"sitting-knee-height":[0.3103,0.3103]}},"human-m":{"form":"adult-human","axis":"stature","dimensions":{"eye-height":[0.9355,0.9355],"shoulder-height":[0.8226,0.8226],"elbow-height":[0.6331,0.6331],"knuckle-height":[0.4343,0.4343],"sitting-height":[0.5219,0.5219],"head-breadth":[0.0887,0.0887],"head-circumference":[0.3272,0.3272],"interpupillary-distance":[0.0357,0.0357],"elbow-fingertip-length":[0.2759,0.2759],"hand-length":[0.1097,0.1097],"hand-breadth":[0.0512,0.0512],"hand-circumference":[0.1241,0.1241],"chest-depth":[0.1394,0.1394],"foot-length":[0.155,0.155],"foot-breadth":[0.0564,0.0564],"sitting-hip-breadth":[0.2039,0.2039],"sitting-knee-height":[0.3128,0.3128]}},"red-fox":{"form":"natural","axis":"head-body-length","dimensions":{"tail-length":[0.333,1.22]}},"wildcat":{"form":"natural","axis":"body-length-as-reported","dimensions":{"tail-length":[0.28,0.7]}},"corsac-fox":{"form":"natural","axis":"head-body-length","dimensions":{"tail-length":[0.416,0.7]}},"meadow-vole":{"form":"natural","axis":"body-length","dimensions":{"tail-length":[0.3333333333333333,0.5]}},"barn-owl":{"form":"natural","axis":"body-length-as-reported","dimensions":{"wingspan":[2.675,3.438]}},"daubenton-bat":{"form":"natural","axis":"head-body-length","dimensions":{"wingspan":[4.0,6.875]}}};

const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const status=(status,result=null)=>({status,result});
const units=['m','cm','mm','km','ft','in','yd'];
function positive(s){if(typeof s!=='string'||!/^[0-9]{1,12}(?:\.[0-9]{1,9})?$/.test(s)||/[^0-9.]/.test(s))return null;const n=Number(s);return n>0&&n<=1e12?n:null;}
function request(w){
 if(typeof w!=='string'||!w||/[^a-z0-9.|~_-]/.test(w))return status('wrong_shape');if(w.length>200)return status('request_budget');
 const p=w.split('|');if(p.length!==8)return status('wrong_shape');const [name,form,dimension,axis,ref,unit,actual,confirmed]=p;
 if(confirmed!=='confirmed')return status('unconfirmed');if(!own(profiles,name))return status('unsupported_profile');const model=profiles[name];
 if(model.form!==form||model.axis!==axis||!own(model.dimensions,dimension))return status('incompatible_reference');
 if(!units.includes(unit))return status('invalid_unit');const r=ref==='~'?null:positive(ref),m=actual==='~'?null:positive(actual);
 if(ref!=='~'&&r===null||actual!=='~'&&m===null)return status('invalid_measurement');
 if(m!==null)return status('ok',{kind:'individual-measurement',min:m,max:m,unit});if(r===null)return status('missing_reference');
 const [a,b]=model.dimensions[dimension];return status('ok',{kind:'reference-estimate',min:a*r,max:b*r,unit});
}
function natural(m){if(typeof m!=='string'||m.length>200||/[\r\n]/.test(m))return null;const x=/^Estimate ([a-z0-9-]+) ([a-z-]+) from ([a-z-]+) ([0-9]{1,12}(?:\.[0-9]{1,9})?) (m|cm|mm|km|ft|in|yd) using the (adult-human|natural) reference[.!]?$/.exec(m);if(x)return [x[1],x[6],x[2],x[3],x[4],x[5],'~','confirmed'].join('|');const h=/^Estimate ([a-z -]+) for an adult human ([0-9]{1,12}(?:\.[0-9]{1,9})?) (m|cm|mm|km|ft|in|yd) tall using the (female|male) cohort reference[.!]?$/.exec(m);return h?['human-'+h[4][0],'adult-human',h[1].replace(/ /g,'-'),'stature',h[2],h[3],'~','confirmed'].join('|'):null;}
return {request,natural,profiles};
})();
const trigger='!species-measure ';
const header='[Living Species · reference only]\n';
const line=s=>header+JSON.stringify(Species.request(s));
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
const report=m=>{if(typeof m!=='string')return '';const raw=m.startsWith(trigger)?m.slice(trigger.length):Species.natural(m);return raw===null?'':line(raw);};

if(typeof context!=='object'||!context||!context.character||typeof context.character.scenario!=='string')return;
const c=context.chat||{};
if(actor(context)<0)return;
const msg=current(c,[c.last_message,tail(c.last_messages),tail(c.messages)]);
if(msg===null)return;
const B='[[RP-AICE::LS_MEASURE::REPORT_BEGIN]]', E='[[RP-AICE::LS_MEASURE::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','unconfirmed','unsupported_profile','incompatible_reference','invalid_unit','invalid_measurement','missing_reference']);
function safe(v){return v&&typeof v==='object'&&Object.keys(v).join(',')==='kind,min,max,unit'&&['reference-estimate','individual-measurement'].includes(v.kind)&&['m','cm','mm','km','ft','in','yd'].includes(v.unit)&&Number.isFinite(v.min)&&Number.isFinite(v.max)&&v.min>0&&v.min<=v.max&&v.max<=7e12;}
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
