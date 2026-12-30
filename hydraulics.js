'use strict';
// Preliminary hydronic calculations for one closed, parallel heating group.
// Q [m³/h], pressure [Pa], rho [kg/m³], cp [J/(kg K)], mu [mPa s].
const HYD_DEFAULT={fluid:'Вода (пример при 20 °C)',rho:998,cp:4182,mu:1.002,maxV:1,maxGrad:200,confirmed:false,circuits:[],curves:[]};
const HYD_G=9.80665;
const hydNum=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const hydText=(x,max)=>typeof x==='string'&&x.length<=max;
const hydId=x=>hydText(x,80)&&/^[-a-zA-Z0-9_]+$/.test(x);
function hydSettings(p=project){return p.hydraulics||HYD_DEFAULT}
function hydEligible(r){return r.system==='supply'||r.system==='return'}
function validateHydraulics(p){
 const h=p.hydraulics;if(h!==undefined){
 if(!h||!hydText(h.fluid,100)||!hydNum(h.rho,100,2000)||!hydNum(h.cp,500,7000)||!hydNum(h.mu,.05,500)||!hydNum(h.maxV,.05,10)||!hydNum(h.maxGrad,1,100000)||typeof h.confirmed!=='boolean'||!Array.isArray(h.circuits)||h.circuits.length>100||!Array.isArray(h.curves)||h.curves.length>50)throw Error('Некорректные данные гидравлики');
 const ids=new Set();for(const c of h.circuits){if(!c||!hydId(c.id)||ids.has(c.id)||!hydText(c.name,100)||!hydNum(c.kw,.001,10000)||!hydNum(c.dt,.1,100)||!Array.isArray(c.routes)||c.routes.length>1000||new Set(c.routes).size!==c.routes.length||!c.routes.every(hydId)||!(c.extraKpa===null||hydNum(c.extraKpa,0,100000))||typeof c.confirmed!=='boolean'||(c.signature!==undefined&&!hydText(c.signature,300000))||(c.basis!==undefined&&!hydText(c.basis,300000)))throw Error('Некорректный контур');ids.add(c.id)}
 for(const c of h.curves){if(!c||!hydId(c.id)||ids.has(c.id)||!hydText(c.name,100)||!hydText(c.source,300)||!Array.isArray(c.points)||c.points.length<2||c.points.length>100||!c.points.every((v,i)=>Array.isArray(v)&&v.length===2&&hydNum(v[0],0,100000)&&hydNum(v[1],0,10000)&&(!i||v[0]>c.points[i-1][0])))throw Error('Некорректная кривая насоса');ids.add(c.id)}
 }
 for(const r of p.pipes)if(r.hydraulic!==undefined){const t=r.hydraulic;if(!t||!hydNum(t.inner,1,500)||!hydNum(t.rough,0,10)||!(t.k===null||hydNum(t.k,0,100000))||!hydNum(t.trial,0,100000)||!Array.isArray(t.sizes)||t.sizes.length>100||!t.sizes.every(x=>hydNum(x,1,500)))throw Error('Некорректные параметры трубы')}
 return p
}
function hydFlow(kw,dt,h){return kw*1000/(h.rho*h.cp*dt)*3600}
function hydPower(q,dt,h){return q/3600*h.rho*h.cp*dt/1000}
function hydFriction(re,rel){if(re<=0)return 0;if(re<2300)return 64/re;let f=.03;for(let i=0;i<40;i++){const t=1/(-2*Math.log10(rel/3.7+2.51/(re*Math.sqrt(f))))**2;if(Math.abs(t-f)<1e-10){f=t;break}f=t}return re<4000?Math.max(f,64/re):f}
function hydLoss(q,L,inner,rough,k,h){const d=inner/1000,rel=rough/inner;if(!hydNum(q,0,100000)||!hydNum(L,0,1e8)||!hydNum(inner,1,500)||!hydNum(rough,0,10)||rel>.05)throw Error('Проверьте диаметр и шероховатость (ε/D ≤ 0,05)');const v=q/3600/(Math.PI*d*d/4),re=h.rho*v*d/(h.mu/1000),f=hydFriction(re,rel),dyn=h.rho*v*v/2,gradient=f/d*dyn,linear=gradient*L,local=k===null?null:k*dyn;return {q,v,re,f,gradient,linear,local,total:linear+(local??0),transition:re>=2300&&re<4000}}
function hydDiameter(q,rough,h,sizes=[]){if(q<=0)return {minimum:null,candidate:null};const ok=d=>{if(rough/d>.05)return false;const l=hydLoss(q,1,d,rough,0,h);return l.v<=h.maxV&&l.gradient<=h.maxGrad};if(!ok(500))return {minimum:null,candidate:null};let lo=1,hi=500;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(ok(m))hi=m;else lo=m}const minimum=Math.ceil(hi*10)/10;return {minimum,candidate:[...new Set(sizes)].sort((a,b)=>a-b).find(ok)??null}}
function hydRouteName(r,p=project){return (p.pipes.indexOf(r)+1)+'. '+SYSTEMS[r.system].name+' Ø'+r.diameter+' · '+fmt(length(r))+' м'}
function hydSignature(c){return JSON.stringify(c.routes.map(id=>{const r=pipe(id);if(!r)return [id,'missing'];const geo=routeGeometry(r);return [id,r.system,r.diameter,...(r.product?[r.product.id,r.product.wall]:[]),geo.map(p=>[p.x,p.y,p.z].map(x=>Math.round(x*1000))),r.points.map(v=>[v.item||'',v.port??null,v.link?.pipe||'',v.link?.t??null]),project.items.filter(e=>e.mount?.pipe===id).map(e=>[e.id,e.type,e.w,e.d,e.h,e.mount.t]),[0,1].map(s=>{const v=endPort(r,s),a=activeConnector(r,s);return [v?.q?.diam??null,v?.q?.thread||'',v?.q?.gender||'',a?.name||'',a?.lengthMm||0]})]}))}
function hydCircuitBasis(c,h){const q=x=>hydFlow(x.kw,x.dt,h);return JSON.stringify([h.rho,h.cp,h.mu,q(c).toFixed(8),h.circuits.reduce((a,b)=>a+q(b),0).toFixed(8),c.routes.map(id=>h.circuits.filter(x=>x.routes.includes(id)).reduce((a,b)=>a+q(b),0).toFixed(8))])}
function hydInteriorBranches(routes){const found=new Set();let checks=0;const rs=project.pipes.filter(hydEligible),ends=rs.flatMap(r=>{const v=routeGeometry(r);return v.length?[{r,p:v[0]},{r,p:v.at(-1)}]:[]});for(const t of routes){const r=t.r,geo=routeGeometry(r);if(geo.length<2)continue;for(const e of ends){if(e.r===r||e.r.system!==r.system||G.distance(e.p,geo[0])<.002||G.distance(e.p,geo.at(-1))<.002)continue;for(let i=1;i<geo.length;i++){if(++checks>300000)return {found,limited:true};if(G.distance(e.p,closestPoint(e.p,geo[i-1],geo[i]).p)<.002){found.add(r.id);found.add(e.r.id);break}}}}return {found,limited:false}}
function hydCurveAt(curve,q){const pts=curve.points;if(q<pts[0][0]||q>pts.at(-1)[0])return null;for(let i=1;i<pts.length;i++)if(q<=pts[i][0]){const a=pts[i-1],b=pts[i];return a[1]+(b[1]-a[1])*(q-a[0])/(b[0]-a[0])}return null}
function hydCalculate(){
 const h=hydSettings(),circuits=[],routes=new Map(),warnings=[];
 for(const c of h.circuits){const q=hydFlow(c.kw,c.dt,h),row={c,q,pressure:null,issues:[],partial:0};circuits.push(row);for(const id of c.routes){const r=pipe(id);if(!r||!hydEligible(r)){row.issues.push('Трасса удалена или не относится к отоплению: '+id);continue}if(!routes.has(id))routes.set(id,{r,q:0,circuits:[],loss:null,issues:[]});const t=routes.get(id);t.q+=q;t.circuits.push(c.id)}}
 for(const t of routes.values()){const {r,q}=t,a=r.hydraulic;if(!a){t.issues.push('Не заданы внутренний Ø, шероховатость и местные потери');continue}if(a.inner>r.diameter){t.issues.push('Внутренний Ø больше геометрического Ø');continue}try{t.loss=hydLoss(q,length(r),a.inner,a.rough,a.k,h);t.pick=hydDiameter(q,a.rough,h,a.sizes);if(t.loss.transition)t.issues.push('Переходный режим течения — ориентировочно');if(a.k===null)t.issues.push('Не задана сумма ζ');if(t.loss.v>h.maxV)t.issues.push('Скорость выше заданного предела');if(t.loss.gradient>h.maxGrad)t.issues.push('Удельные потери выше заданного предела')}catch(e){t.issues.push(e.message)}}
 const branches=hydInteriorBranches([...routes.values()]);for(const row of circuits){const {c}=row,rr=c.routes.map(id=>routes.get(id)).filter(Boolean);let complete=true;
  if(!rr.some(t=>t.r.system==='supply')||!rr.some(t=>t.r.system==='return')){row.issues.push('Нужны подача и обратка');complete=false}
  if(rr.length!==c.routes.length)complete=false;
  if(!c.confirmed||c.signature!==hydSignature(c)){row.issues.push('Проверьте и подтвердите полный путь (геометрия могла измениться)');complete=false}
  if(c.basis!==hydCircuitBasis(c,h)){row.issues.push('Изменился расход или теплоноситель: перепроверьте паспортные потери и подтвердите контур');complete=false}
  if(c.extraKpa===null){row.issues.push('Не заданы потери оборудования и арматуры');complete=false}
  // A branch linked into the interior of a common route needs explicit splitting.
  if(branches.limited||rr.some(t=>branches.found.has(t.r.id))||rr.some(t=>t.r.points.some(v=>v.link&&v.link.t>1e-5&&v.link.t<1-1e-5))||rr.some(t=>project.pipes.some(r=>r.points.some(v=>v.link?.pipe===t.r.id&&v.link.t>1e-5&&v.link.t<1-1e-5)))){row.issues.push('Врезка в середину трассы: разделите общий участок для расчёта расхода');complete=false}
  for(const t of rr){if(!t.loss||t.r.hydraulic.k===null){row.issues.push('Неполные данные трубы №'+(project.pipes.indexOf(t.r)+1));complete=false}if(t.loss)row.partial+=t.loss.total}
  row.partial+=(c.extraKpa??0)*1000;if(complete)row.pressure=row.partial;
 }
 if(branches.limited)warnings.push('Слишком много участков для проверки внутренних врезок');
 if(!h.confirmed)warnings.push('Подтвердите свойства теплоносителя и заданные пределы');
 const q=circuits.reduce((a,b)=>a+b.q,0),kw=circuits.reduce((a,b)=>a+b.c.kw,0);
 const complete=h.confirmed&&circuits.length>0&&circuits.every(c=>c.pressure!==null),critical=complete?circuits.reduce((a,b)=>a.pressure>=b.pressure?a:b):null,pressure=critical?.pressure??null,head=pressure===null?null:pressure/(h.rho*HYD_G);
 const curves=h.curves.map(c=>{const available=complete?hydCurveAt(c,q):null;return {c,available,ok:available===null?null:available>=head,excess:available===null?null:available-head}});
 return {h,circuits,routes:[...routes.values()],warnings,q,kw,complete,critical,pressure,head,curves}
}
function hydReportRows(){const v=hydCalculate(),rows=[];if(!v.circuits.length)return rows;rows.push(['Теплоноситель',v.h.fluid,v.h.rho+' кг/м³; '+v.h.cp+' Дж/(кг·К); '+v.h.mu+' мПа·с',v.h.confirmed?'Подтверждён':'Не подтверждён']);rows.push(['Расчётная группа',fmt(v.kw,3)+' кВт',fmt(v.q,3)+' м³/ч',v.complete?'H='+fmt(v.head,3)+' м; Δp='+fmt(v.pressure/1000,3)+' кПа':'Неполные данные']);
 for(const c of v.circuits)rows.push(['Контур: '+c.c.name,fmt(c.c.kw,3)+' кВт; ΔT '+fmt(c.c.dt,2)+' K',fmt(c.q,3)+' м³/ч',c.pressure===null?'Неполные данные':fmt(c.pressure/1000,3)+' кПа']);
 for(const t of v.routes){const l=t.loss;rows.push(['Труба '+hydRouteName(t.r),fmt(t.q,3)+' м³/ч',l?'Внутр. Ø'+t.r.hydraulic.inner+'; '+fmt(l.v,3)+' м/с; '+fmt(l.gradient,1)+' Па/м':'Нет параметров',l?fmt(l.total/1000,3)+' кПа'+(t.r.hydraulic.k===null?' (частично)':''):'—']);for(const issue of t.issues)rows.push(['Контроль трубы №'+(project.pipes.indexOf(t.r)+1),'—',issue,'—'])}
 for(const c of v.circuits)for(const issue of c.issues)rows.push(['Контроль: '+c.c.name,'—',issue,'—']);
 for(const c of v.curves)rows.push(['Насос: '+c.c.name,fmt(v.q,3)+' м³/ч',c.available===null?'Нет оценки':fmt(c.available,3)+' м',c.ok===null?'Вне кривой / неполные данные':c.ok?'Напор достаточен в точке':'Напор ниже требуемого']);
 return rows
}
