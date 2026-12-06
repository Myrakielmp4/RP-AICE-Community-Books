"use worker";
(function(){
const SD=(()=>{
const g=(()=>{
'use strict';
// Pure local reference; SI inputs, no platform APIs, no state writes.
const pos=(x,label)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<=0)throw RangeError(label);return x};
const nonneg=(x,label)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw RangeError(label);return x};
function ratio(from,to){const factor=pos(to,'target')/pos(from,'reference');return{factor:pos(factor,'ratio'),areaFactor:pos(factor**2,'area factor'),volumeFactor:pos(factor**3,'volume factor'),largerToSmaller:pos(Math.max(factor,1/factor),'absolute ratio')}}
function transform(o){if(!o||o.similar!==true)throw RangeError('confirmed geometric similarity required');const r=ratio(o.baseLength,o.targetLength),m=pos(o.baseMass,'base mass');let densityFactor,massKg;switch(o.model){case'density-preserved':densityFactor=1;massKg=m*r.volumeFactor;break;case'mass-preserved':densityFactor=1/r.volumeFactor;massKg=m;break;case'density-ratio':densityFactor=pos(o.densityFactor,'density ratio');massKg=m*r.volumeFactor*densityFactor;break;default:throw RangeError('explicit mass model required')};return{...r,densityFactor:pos(densityFactor,'density factor'),massKg:pos(massKg,'mass'),massDeltaKg:massKg-m}}
function angularSize(projected,distance){return 2*Math.atan2(pos(projected,'projected size')/2,pos(distance,'distance'))*180/Math.PI}
function horizon(radius,height){const r=pos(radius,'radius'),h=nonneg(height,'height');return nonneg(Math.sqrt(h)*Math.sqrt(2*r+h),'horizon')}
// The local calculator interprets finite Number inputs by their canonical decimal strings.
// Align decimal exponents exactly; no arbitrary epsilon converts a deficit into a fit.
function decimalParts(x){const [mantissa,exponent='0']=String(x).split('e');const [whole,fraction='']=mantissa.split('.');return{coefficient:BigInt(whole+fraction),exponent:Number(exponent)-fraction.length}}
function decimalClearance(opening,body,margin){const parts=[decimalParts(opening),decimalParts(body),decimalParts(margin)],exponent=Math.min(...parts.map(p=>p.exponent));const [o,b,m]=parts.map(p=>p.coefficient*10n**BigInt(p.exponent-exponent));const exact=o-b-2n*m;const remaining=Number(`${exact}e${exponent}`);if(!Number.isFinite(remaining)||(exact!==0n&&remaining===0))throw RangeError('clearance overflow or underflow');return remaining}
function clearance(body,opening,margin=0){if(!Array.isArray(body)||!Array.isArray(opening)||body.length!==3||opening.length!==3)throw RangeError('three aligned dimensions required');nonneg(margin,'margin per side');const remaining=Array.from({length:3},(_,i)=>decimalClearance(pos(opening[i],'opening'),pos(body[i],'body'),margin));return{fits:remaining.every(x=>x>=0),remaining}}
function massFromVolume(v,d){return pos(pos(v,'volume')*pos(d,'density'),'mass')}
function ratioRange(a,b){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==2||b.length!==2)throw RangeError('two ranges required');for(const r of [a,b]){pos(r[0],'min');pos(r[1],'max');if(r[0]>r[1])throw RangeError('reversed interval')}return{min:pos(b[0]/a[1],'lower ratio'),max:pos(b[1]/a[0],'upper ratio')}}
const prefixes={'':0,q:-30,r:-27,y:-24,z:-21,a:-18,f:-15,p:-12,n:-9,'µ':-6,'μ':-6,u:-6,m:-3,c:-2,d:-1,da:1,h:2,k:3,M:6,G:9,T:12,P:15,E:18,Z:21,Y:24,R:27,Q:30};
const units={in:['L',.0254],ft:['L',.3048],yd:['L',.9144],mi:['L',1609.344],nmi:['L',1852],au:['L',149597870700],lb:['M',.45359237],oz:['M',.028349523125],st:['M',6.35029318],t:['M',1000],'US ton':['M',907.18474],'UK ton':['M',1016.0469088],'US gal':['V',.003785411784],'UK gal':['V',.00454609]};
function unit(s){if(typeof s!=='string'||/[\r\n]/.test(s))throw RangeError('unit required');if(Object.hasOwn(units,s))return units[s];const m=/^(q|r|y|z|a|f|p|n|µ|μ|u|m|c|d|da|h|k|M|G|T|P|E|Z|Y|R|Q)?(m|g|L)([23²³])?$/.exec(s);if(!m)throw RangeError('unknown or ambiguous unit');const p=10**prefixes[m[1]||''],power= m[3]==='2'||m[3]==='²'?2:m[3]==='3'||m[3]==='³'?3:1;if(m[2]!=='m'&&power!==1)throw RangeError('unsupported exponent');if(m[2]==='m')return[power===1?'L':power===2?'A':'V',p**power];return m[2]==='g'?['M',p/1000]:['V',p/1000]}
function convert(x,from,to){nonneg(x,'quantity');const a=unit(from),b=unit(to);if(a[0]!==b[0])throw RangeError('dimension mismatch');const out=nonneg(x*(a[1]/b[1]),'converted quantity');if(x>0&&out===0)throw RangeError('underflow');return out}
// Explicit path length and propagation speed. No default medium, clock, or reception model.
function signalDelay(path,speed){const result=nonneg(nonneg(path,'path')/pos(speed,'speed'),'delay');if(path>0&&result===0)throw RangeError('delay underflow');return result}
function radialProduct(radius,angular){nonneg(radius,'radius');if(typeof angular!=='number'||!Number.isFinite(angular))throw RangeError('explicit finite radians or radians/s');const result=nonneg(radius*Math.abs(angular),'radial product');if(radius>0&&angular!==0&&result===0)throw RangeError('underflow');return result}
function arcLength(radius,angle){return radialProduct(radius,angle)}
function tangentialSpeed(radius,angularSpeed){return radialProduct(radius,angularSpeed)}
return {signalDelay,arcLength,tangentialSpeed,ratio,transform,angularSize,horizon,clearance,massFromVolume,ratioRange,convert};
})();
const bands=(()=>{
'use strict';
// Local reference only: positive, comparable dimensions in metres. Band IDs are indices, not physics.
const A=Object.freeze([.01,.03,.1,.3,1,3,10,30,100,300,500]);
const R=Object.freeze([1,3,10,30,100,300,1000,10000,50000]);
function positive(v){if(typeof v!=='number'||!Number.isFinite(v)||v<=0)throw RangeError('positive finite quantity required');return v}
function classify(bounds,lo,hi=lo){positive(lo);positive(hi);if(hi<lo)throw RangeError('reversed interval');const n=bounds.length-1;let primary=null;const candidates=[];for(let i=0;i<n;i++){if(lo<=bounds[i+1]&&hi>=bounds[i])candidates.push(i);if(lo===hi&&lo>=bounds[i]&&(lo<bounds[i+1]||(i===n-1&&lo===bounds[i+1])))primary=i}return{primary,candidates,outside:lo<bounds[0]||hi>bounds[n]}}
function absoluteBand(lo,hi=lo){return classify(A,lo,hi)}
function ratioBand(lo,hi=lo){positive(lo);if(lo<1)throw RangeError('larger/smaller ratio must be >=1');return classify(R,lo,hi)}
function interval(x){if(!Array.isArray(x)||x.length!==2)throw RangeError('two bounds required');positive(x[0]);positive(x[1]);if(x[0]>x[1])throw RangeError('reversed interval');return x}
function relativeInterval(a,b){interval(a);interval(b);const lo=positive(b[0]/a[1]),hi=positive(b[1]/a[0]);return [positive(lo<=1&&hi>=1?1:lo>1?lo:1/hi),positive(Math.max(hi,1/lo))]}
return {absoluteBand,ratioBand,relativeInterval};
})();
const measures=(()=>{
'use strict';
// Pure local reference, explicit lengths in m, no inferred anatomical constants or state.
function valid(x,positive=false){if(typeof x!=='number'||!Number.isFinite(x)||(positive?x<=0:x<0))throw RangeError('invalid length or bound');return x}
function stepDistance(length,count){valid(length,true);if(!Number.isSafeInteger(count)||count<0)throw RangeError('invalid count');return valid(length*count)}
function lengthBounds(length,error,margin){valid(length,true);valid(error);valid(margin);const low=valid(length-error,true),high=valid(length+error,true);return{measurement:[low,high],expanded:[valid(low-margin,true),valid(high+margin,true)]}}
return {stepDistance,lengthBounds};
})();
const a=(()=>{
// Pure local mathematical reference. Caller supplies a valid allometric model and consistent units.
// Does not estimate biological viability, safe exposure, nutritional prescriptions or state.
function positive(x){if(typeof x!=='number'||!Number.isFinite(x)||x<=0)throw new RangeError('finite positive value required');return x;}
function allometry(m0,m1,exponent,q0){positive(m0);positive(m1);positive(q0);if(typeof exponent!=='number'||!Number.isFinite(exponent))throw new RangeError('explicit finite exponent required');const ratio=positive(m1/m0);const factor=positive(ratio**exponent);const total=positive(q0*factor);return {factor,total,perMass:positive(total/m1)};}
function areaMassRatio(a0,a1,m0,m1){[a0,a1,m0,m1].forEach(positive);return positive(positive(a1/a0)/positive(m1/m0));}
return {allometry,areaMassRatio};
})();
'use strict';
// Local staged carrier. This does not read or write a host, RP state or scene.
const exact=(x,keys)=>typeof x==='object'&&x!==null&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const response=(status,result=null)=>({status,result});
const props=(x,keys)=>{if(!exact(x,keys))throw Error('wrong_shape');return keys.map(k=>x[k]);};
const axis=x=>typeof x==='string'&&['length','width','height','explicit_length_dimensions'].includes(x);
const check=(x,e)=>{if(!x)throw Error(e);};
const own=(x,k)=>Object.hasOwn(x,k);
const shapes={
 multiRatio:[['axis','lengths_m'],(ax,lengths)=>{
  check(axis(ax),'explicit_axis_and_similarity');
  check(Array.isArray(lengths)&&lengths.length>=3&&lengths.length<=4,'wrong_shape');
  check(lengths.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>0),'invalid_domain');
  const out=[];for(let i=0;i<lengths.length;i++)for(let j=i+1;j<lengths.length;j++){
   const q=lengths[j]/lengths[i];check(q>0&&Number.isFinite(q)&&Number.isFinite(1/q),'invalid_domain');out.push(q);
  }return out;
 }],
 heightComparison:[['from_value','from_unit','to_value','to_unit'],(a,u,b,v)=>{
  const referenceM=g.convert(a,u,'m'),targetM=g.convert(b,v,'m');
  check(referenceM>0&&targetM>0,'invalid_domain');const factor=targetM/referenceM,largerToSmaller=Math.max(factor,1/factor);
  check(Number.isFinite(largerToSmaller)&&factor>0,'invalid_domain');
  return {referenceM,targetM,factor,largerToSmaller,referenceBand:bands.absoluteBand(referenceM).primary,targetBand:bands.absoluteBand(targetM).primary,ratioBand:bands.ratioBand(largerToSmaller).primary};
 }],
 ratio:[['from_m','to_m','axis','similar'],(x,y,ax,similar)=>{
  check(axis(ax)&&typeof similar==='boolean','explicit_axis_and_similarity');
  if(similar)return g.ratio(x,y);const factor=y/x;check(typeof x==='number'&&typeof y==='number'&&x>0&&y>0&&Number.isFinite(x)&&Number.isFinite(y)&&factor>0&&Number.isFinite(Math.max(factor,1/factor)),'invalid_domain');return {factor,largerToSmaller:Math.max(factor,1/factor)};
 }],
 interval:[['reference_m','target_m','axis','independent'],(x,y,ax,independent)=>{
  check(axis(ax)&&independent===true,'explicit_axis_and_independence');return g.ratioRange(x,y);
 }],
 relativeInterval:[['reference_m','target_m','axis','independent'],(x,y,ax,independent)=>{
  check(axis(ax)&&independent===true,'explicit_axis_and_independence');return bands.relativeInterval(x,y);
 }],
 clearance:[['body_m','opening_m','margin_each_side_m','axes_aligned'],(x,y,m,aligned)=>{
  check(aligned===true,'explicit_aligned_axes');return g.clearance(x,y,m);
 }],
 transform:[['base_m','target_m','base_kg','model','density_ratio','similar'],(x,y,m,model,d,similar)=>{
  check(similar===true,'explicit_similarity');check(typeof model==='string'&&(model==='density-ratio'?typeof d==='number':d===null),'explicit_density_model');
  return g.transform({similar,baseLength:x,targetLength:y,baseMass:m,model,densityFactor:d});
 }],
 massFromVolume:[['volume_m3','density_kg_m3'],g.massFromVolume],
 convert:[['value','source_unit','target_unit'],g.convert],
 angularSize:[['projected_size_m','distance_m'],g.angularSize],
 horizon:[['sphere_radius_m','observer_height_m'],g.horizon],
 signalDelay:[['path_m','propagation_m_s'],g.signalDelay],
 arcLength:[['radius_m','angle_rad'],g.arcLength],
 tangentialSpeed:[['radius_m','rate_rad_s'],g.tangentialSpeed],
 absoluteBand:[['min_m','max_m'],bands.absoluteBand],
 ratioBand:[['min_ratio','max_ratio'],bands.ratioBand],
 stepDistance:[['step_m','confirmed_steps'],measures.stepDistance],
 lengthBounds:[['length_m','error_m','margin_m'],measures.lengthBounds],
 allometry:[['reference_kg','target_kg','exponent','reference_value','fictional_dimension_only'],(x,y,e,q,f)=>{check(f===true,'fictional_model_only');return a.allometry(x,y,e,q);}],
 areaMassRatio:[['reference_m2','target_m2','reference_kg','target_kg'],a.areaMassRatio]
};
const finite=v=>typeof v==='number'?Number.isFinite(v):Array.isArray(v)?v.every(finite):v&&typeof v==='object'?Object.values(v).every(finite):true;
const referenceGuard=new Set(['wrong_shape','explicit_axis_and_similarity','explicit_axis_and_independence','explicit_aligned_axes','explicit_similarity','explicit_density_model','fictional_model_only']);
function byteLen(s){
 let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}return n;
}
function duplicateKeys(s){
 const frames=[];
 for(const hit of s.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]]/gs)){
  const token=hit[0];
  if(token==='{')frames.push(new Set());
  else if(token==='[')frames.push(null);
  else if(token==='}'||token===']')frames.pop();
  else if(/^\s*:/.test(s.slice(hit.index+token.length))){
   const frame=frames[frames.length-1],key=JSON.parse(token);
   if(!frame||frame.has(key))return true;
   frame.add(key);
  }
 }
 return false;
}
const flat={interval:[2,2,1,1],relativeInterval:[2,2,1,1],clearance:[3,3,1,1]};
const textFields=new Set(['axis','model','source_unit','target_unit','from_unit','to_unit']);
const boolFields=new Set(['similar','independent','axes_aligned','fictional_dimension_only']);
function compact(raw){
 const [profile,op,...values]=raw.split('|');if(!own(shapes,op)||/[\r\n]/.test(raw))return null;
 const keys=shapes[op][0],sizes=flat[op]||keys.map(()=>1),args={};let at=0;
 function scalar(k,s){
  if(textFields.has(k))return s;
  if(boolFields.has(k))return s==='true'?true:s==='false'?false:undefined;
  if(k==='density_ratio'&&s==='null')return null;
  if(!/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)||s.length>26)return undefined;
  const x=Number(s);return Number.isFinite(x)&&!(x===0&&/[1-9]/.test(s.split(/[eE]/)[0]))?x:undefined;
 }
 if(op==='multiRatio'){
  if(values.length<4||values.length>5)return null;
  const lengths=values.slice(1).map(s=>scalar('lengths_m',s));
  return lengths.includes(undefined)?null:{profile,op,args:{axis:values[0],lengths_m:lengths}};
 }
 for(let i=0;i<keys.length;i++){
  const k=keys[i],n=sizes[i];if(at+n>values.length)return null;
  if(n===1)args[k]=scalar(k,values[at]);else args[k]=values.slice(at,at+n).map(s=>scalar(k,s));at+=n;
  if(args[k]===undefined||Array.isArray(args[k])&&args[k].includes(undefined))return null;
 }
 return at===values.length?{profile,op,args}:null;
}
function request(raw){
 if(typeof raw!=='string')return response('wrong_shape');
 if(raw.length>2048||byteLen(raw)>2048)return response('request_budget');
 let input;if(raw.startsWith('common|')||raw.startsWith('realistic|')){input=compact(raw);if(!input)return response('wrong_shape');}else{try{input=JSON.parse(raw);}catch(_){return response('invalid_json');}if(duplicateKeys(raw))return response('duplicate_key');}
 if(!exact(input,['profile','op','args'])||!own(shapes,input.op)||typeof input.op!=='string')return response('wrong_shape');
 if(!['common','realistic'].includes(input.profile))return response('profile_not_supported');
 const common=new Set(['heightComparison','multiRatio','ratio','interval','relativeInterval','clearance','convert','arcLength','angularSize','absoluteBand','ratioBand','stepDistance','lengthBounds']);
 if(input.profile==='common'&&!common.has(input.op))return response('requires_explicit_realistic_model');
 try{
  const [ks,go]=shapes[input.op],result=go(...props(input.args,ks));
  if(!finite(result))return response('invalid_domain');
  return response('ok',result);
 }catch(e){return response(referenceGuard.has(e.message)?e.message:'invalid_domain');}
}
return {request,byteLen};
})();
const trigger='!scale-plan ';
const header='[Scale Dynamics · read-only]\n';
function natural(m){
 if(typeof m!=='string'||m.length>200||/[\r\n]/.test(m))return null;
 const n='([0-9]{1,8}(?:\\.[0-9]{1,6})?)',u='(m|cm|mm|km|ft|in|yd|um|µm|μm)';
 const q=n+' +'+u;const p=[new RegExp('^ *[Cc]ompare heights: *'+q+' +vs\\.? +'+q+'[.!?]? *$'),new RegExp('^ *I am '+q+' tall and you are '+q+' tall[.!]? *$')];
 for(const a of p){const x=a.exec(m);if(x)return ['common','heightComparison',x[1],x[2],x[3],x[4]].join('|');}return null;
}
const report=m=>{if(typeof m!=='string')return '';const raw=m.startsWith(trigger)?m.slice(trigger.length):natural(m);return raw===null?'':header+JSON.stringify(SD.request(raw));};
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
const B='[[RP-AICE::SD::REPORT_BEGIN]]', E='[[RP-AICE::SD::REPORT_END]]',b='\n\n'+B+'\n',e='\n'+E;
const codes=new Set(['wrong_shape','request_budget','invalid_json','duplicate_key','profile_not_supported','requires_explicit_realistic_model','invalid_domain','explicit_axis_and_similarity','explicit_axis_and_independence','explicit_aligned_axes','explicit_similarity','explicit_density_model','fictional_model_only']);
const outputKeys=new Set(['referenceM','targetM','referenceBand','targetBand','ratioBand','factor','areaFactor','volumeFactor','largerToSmaller','min','max','fits','remaining','densityFactor','massKg','massDeltaKg','primary','candidates','outside','measurement','expanded','total','perMass']);
function safe(v,depth=0){
 if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return true;
 if(depth>2||!v||typeof v!=='object')return false;
 if(Array.isArray(v))return v.length<=10&&v.every(x=>safe(x,depth+1));
 return Object.keys(v).length>0&&Object.entries(v).every(([k,x])=>outputKeys.has(k)&&safe(x,depth+1));
}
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
