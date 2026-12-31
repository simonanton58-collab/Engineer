/* Shared geometry for the model, collision checks and IFC4 export. Units: metres. */
'use strict';
const FITTINGS=[
 ['elbow45','Отвод 45°',.12,.12,.08,.9,'#b99a65','∠'],['elbow90','Отвод 90°',.13,.13,.08,.9,'#b99a65','└'],
 ['tee','Тройник',.18,.13,.08,.9,'#b99a65','┬'],['coupling','Муфта',.12,.07,.07,.9,'#b99a65','═'],
 ['reducer','Переходник',.15,.09,.09,.9,'#b99a65','▷'],['union','Американка',.14,.095,.095,.9,'#b99a65','≡'],
 ['checkValve','Обратный клапан',.16,.09,.12,.9,'#b99a65','▷'],['safety','Группа безопасности',.32,.19,.25,1.3,'#c7a773','⊕']
];
const G={
 add:(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),sub:(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z}),
 mul:(a,k)=>({x:a.x*k,y:a.y*k,z:a.z*k}),dot:(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,
 cross:(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x}),
 norm:a=>Math.hypot(a.x,a.y,a.z),distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),
 unit:a=>G.mul(a,1/(G.norm(a)||1)),p:(x,y,z)=>({x,y,z}),lerp:(a,b,t)=>G.add(a,G.mul(G.sub(b,a),t))
};
const FIT_TYPES=new Set(FITTINGS.map(x=>x[0]));
const portDef=(name,x,y,z,dir,diam=25)=>({name,x,y,z,dir,diam});
// Coordinates in relative unrotated equipment bounds. These are editable generic templates, not manufacturer data.
function defaultPorts(e){
 const p=portDef;
 switch(e.type){
 case 'boiler':return [p('Подача',.18,.5,0,'-z'),p('Обратка',.40,.5,0,'-z'),p('ХВС',.62,.5,0,'-z',20),p('ГВС',.84,.5,0,'-z',20)];
 case 'floorBoiler':return [p('Подача',.25,1,.8,'+y'),p('Обратка',.75,1,.25,'+y')];
 case 'indirectTank':case 'tank':return [p('Верхний патрубок',.5,1,.85,'+y'),p('Нижний патрубок',.5,1,.2,'+y')];
 case 'expansion':return [p('Патрубок',.5,.5,0,'-z')];
 case 'mixingGroup':case 'pump':case 'separator':return [p('Верх',.5,.5,1,'+z'),p('Низ',.5,.5,0,'-z')];
 case 'floorManifold':case 'manifold':return [p('Вход',0,.5,.5,'-x'),p('Выход справа',1,.5,.5,'+x'),...([.18,.39,.61,.82].map((x,i)=>p('Отвод '+(i+1),x,.5,0,'-z',20)))];
 case 'elbow90':return [p('Вход',0,.5,.5,'-x'),p('Выход',.5,1,.5,'+y')];
 case 'elbow45':return [p('Вход',0,.35,.5,'-x'),p('Выход',1,.85,.5,'+x')];
 case 'tee':return [p('Вход',0,.5,.5,'-x'),p('Выход',1,.5,.5,'+x'),p('Отвод',.5,1,.5,'+y')];
 case 'reducer':return [p('Вход',0,.5,.5,'-x',32),p('Выход',1,.5,.5,'+x',20)];
 case 'coupling':case 'union':case 'checkValve':case 'valve':case 'filter':return [p('Вход',0,.5,.5,'-x'),p('Выход',1,.5,.5,'+x')];
 case 'safety':return [p('Вход',.5,.5,0,'-z')];
 case 'sink':return [p('ХВС',.2,.5,0,'-z',15),p('ГВС',.8,.5,0,'-z',15),p('Слив',.5,.5,0,'-z',50)];
 case 'drain':return [p('Слив',.5,.5,0,'-z',50)];
 case 'cabinet':return [];
 default:return [p('Вход',0,.5,.5,'-x'),p('Выход',1,.5,.5,'+x')];
 }
}
function portsOf(e){return Array.isArray(e.ports)?e.ports:defaultPorts(e)}
function localPoint(e,x,y,z){return orientedPoint(e,G.p(x,y,z))}
function worldPort(e,i){const p=portsOf(e)[i];if(!p)return null;return {...localPoint(e,p.x*e.w,p.y*e.d,p.z*e.h),item:e.id,port:i}}
function worldDirection(e,i){const dir=portsOf(e)[i]?.dir||'+z',sign=dir[0]==='-'?-1:1;return matrixVec(orientation(e),G.p(dir[1]==='x'?sign:0,dir[1]==='y'?sign:0,dir[1]==='z'?sign:0))}
function sampleRoute(r,t,stack=new Set()){const pp=routeGeometry(r,stack);if(!pp.length)return null;const lens=pp.slice(1).map((b,i)=>G.distance(pp[i],b)),total=lens.reduce((a,b)=>a+b,0);let target=Math.max(0,Math.min(1,t))*total;for(let i=0;i<lens.length;i++){if(target<=lens[i]||i===lens.length-1)return {p:G.lerp(pp[i],pp[i+1],lens[i]?Math.max(0,Math.min(1,target/lens[i])):0),a:pp[i],b:pp[i+1],segment:i,total};target-=lens[i]}return {p:pp[0],a:pp[0],b:pp[0],segment:0,total}}
function nodePoint(v,r,stack=new Set()){if(v.link){const host=pipe(v.link.pipe);if(host&&!stack.has(host.id)&&stack.size<32){const q=sampleRoute(host,v.link.t,stack);if(q)return q.p}}const e=v.item&&item(v.item);if(e&&Number.isInteger(v.port)){const p=worldPort(e,v.port);if(p)return p}if(e){const b=bounds(e),a=[G.p(e.x+b.w/2,e.y,r.z??0),G.p(e.x+b.w,e.y+b.d/2,r.z??0),G.p(e.x+b.w/2,e.y+b.d,r.z??0),G.p(e.x,e.y+b.d/2,r.z??0)];return a[v.side??2]||a[2]}return G.p(v.x,v.y,v.z??r.z??pipeZ)}
function routeGeometry(r,parent=new Set()){
 const stack=new Set(parent);if(r.id)stack.add(r.id);const base=[];r.points.forEach((v,i)=>{const p=nodePoint(v,r,stack),e=v.item&&item(v.item);if(e&&Number.isInteger(v.port)){const d=worldDirection(e,v.port),stub=G.add(p,G.mul(d,(r.autoRoute?.stub??Math.max(.035,r.diameter/1000*2))));if(i===r.points.length-1)base.push(stub);base.push(i===r.points.length-1?{...p,straight:true}:p);if(i===0)base.push({...stub,straight:true})}else base.push(p)});let out=[];
 for(const p of base){const a=out.at(-1);if(a&&r.orth&&!p.straight){
 if(Math.abs(a.x-p.x)>1e-7)out.push(G.p(p.x,a.y,a.z));
 const b=out.at(-1);if(Math.abs(b.y-p.y)>1e-7)out.push(G.p(p.x,p.y,b.z));
 }out.push(G.p(p.x,p.y,p.z))}
 return out.filter((p,i)=>!i||G.distance(p,out[i-1])>1e-6);
}
function validateTopology(p){const ids=new Set(p.pipes.map(r=>r.id));for(const r of p.pipes)for(const v of r.points)if(v.link&&(!ids.has(v.link.pipe)||v.link.pipe===r.id||!Number.isFinite(v.link.t)||v.link.t<0||v.link.t>1||v.item))throw Error('Некорректная связь труб');const graph=new Map(p.pipes.map(r=>[r.id,r.points.flatMap(v=>v.link?[v.link.pipe]:v.item&&p.items.find(e=>e.id===v.item)?.mount?[p.items.find(e=>e.id===v.item).mount.pipe]:[])]));const visited=new Set(),active=new Set();function visit(id,depth){if(active.has(id)||depth>32)throw Error('Циклическая или слишком длинная цепочка труб');if(visited.has(id))return;active.add(id);for(const q of graph.get(id)||[])visit(q,depth+1);active.delete(id);visited.add(id)}for(const id of ids)visit(id,0);for(const e of p.items){if(e.mount&&(!ids.has(e.mount.pipe)||!Number.isFinite(e.mount.t)||e.mount.t<0||e.mount.t>1||p.pipes.some(r=>r.id===e.mount.pipe&&r.points.some(v=>v.item===e.id))))throw Error('Некорректное крепление фитинга');if(e.passportImage!==undefined&&(typeof e.passportImage!=='string'||e.passportImage.length>240000||(e.passportImage!==''&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(e.passportImage))))throw Error('Некорректное фото паспорта');if(e.passportText!==undefined&&(typeof e.passportText!=='string'||e.passportText.length>16000))throw Error('Некорректный текст паспорта');if(e.passportFile!==undefined&&(typeof e.passportFile!=='string'||e.passportFile.length>150))throw Error('Некорректное имя паспорта');if(e.passportReviewedAt!=null&&(typeof e.passportReviewedAt!=='string'||e.passportReviewedAt.length>40))throw Error('Некорректная дата паспорта');for(const k of ['manufacturer','model','article','source'])if(e[k]!==undefined&&(typeof e[k]!=='string'||e[k].length>500))throw Error('Некорректный паспорт оборудования')}if(p.takeout&&Object.values(p.takeout).some(v=>!Number.isFinite(v)||v<0||v>500))throw Error('Некорректные припуски');return p}
function routeBends(r){const p=routeGeometry(r),out=[];for(let i=1;i<p.length-1;i++){const u=G.unit(G.sub(p[i],p[i-1])),v=G.unit(G.sub(p[i+1],p[i])),a=Math.acos(Math.max(-1,Math.min(1,G.dot(u,v))))*180/Math.PI;if(a>1)out.push({p:p[i],a:p[i-1],b:p[i+1],angle:a,diam:r.diameter,system:r.system,route:r.id})}return out}
function segments(r){const p=routeGeometry(r);return p.slice(1).map((b,i)=>({a:p[i],b,r,i,n:p.length-1}))}
function closestPoint(p,a,b){const v=G.sub(b,a),t=Math.max(0,Math.min(1,G.dot(G.sub(p,a),v)/(G.dot(v,v)||1)));return {p:G.lerp(a,b,t),t}}
function segmentDistance(a,b,c,d){ // closest points on two finite segments
 const u=G.sub(b,a),v=G.sub(d,c),w=G.sub(a,c),A=G.dot(u,u),B=G.dot(u,v),C=G.dot(v,v),D=G.dot(u,w),E=G.dot(v,w),den=A*C-B*B;let s=den>1e-12?Math.max(0,Math.min(1,(B*E-C*D)/den)):0;let t=C? (B*s+E)/C:0;if(t<0){t=0;s=A?Math.max(0,Math.min(1,-D/A)):0}else if(t>1){t=1;s=A?Math.max(0,Math.min(1,(B-D)/A)):0}return {d:G.distance(G.lerp(a,b,s),G.lerp(c,d,t)),s,t}}
function joints(routes){const ss=routes.flatMap(segments),out=new Map(),tol=.002;for(const r of routes){const pp=routeGeometry(r);if(pp.length<2)continue;for(const p of [pp[0],pp.at(-1)]){for(const s of ss){if(s.r===r||s.r.system!==r.system)continue;const q=closestPoint(p,s.a,s.b);if(G.distance(p,q.p)>tol)continue;const interior=q.t>tol/G.distance(s.a,s.b)&&q.t<1-tol/G.distance(s.a,s.b);const reducer=r.diameter!==s.r.diameter;const type=interior?(reducer?'Тройник переходной':'Тройник'):(reducer?'Переходник':'Муфта');const key=[r.system,...['x','y','z'].map(k=>Math.round(p[k]*1000)),type].join('|');const dims=[r.diameter,s.r.diameter].sort((a,b)=>b-a);out.set(key,{p,type,diam:dims[0],other:dims[1],system:r.system,routes:[r.id,s.r.id],legDiameters:interior?[s.r.diameter,s.r.diameter,r.diameter]:[s.r.diameter,r.diameter],dirs:[G.unit(G.sub(s.b,s.a)),G.unit(G.sub(pp[0]===p?pp[1]:pp.at(-2),p))]})}}}return [...out.values()]}
function segmentBox(a,b,e,radius){const bnd=bounds(e),min={x:e.x-radius,y:e.y-radius,z:e.z-radius},max={x:e.x+bnd.w+radius,y:e.y+bnd.d+radius,z:e.z+bnd.h+radius};let lo=0,hi=1;for(const k of ['x','y','z']){const d=b[k]-a[k];if(Math.abs(d)<1e-12){if(a[k]<min[k]||a[k]>max[k])return false;continue}let l=(min[k]-a[k])/d,h=(max[k]-a[k])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false}return true}
function collisionReport(){const out=[],room=project.room,ss=project.pipes.flatMap(segments);for(const e of project.items){const b=bounds(e);if(e.x<0||e.y<0||e.z<0||e.x+b.w>room.w+1e-6||e.y+b.d>room.d+1e-6||e.z+b.h>room.h+1e-6)out.push({text:e.name+': выход за помещение',ids:[e.id]})}
 for(let i=0;i<project.items.length;i++){const a=project.items[i],A=bounds(a);for(const b of project.items.slice(i+1)){const B=bounds(b);if(a.x<b.x+B.w-1e-5&&a.x+A.w>b.x+1e-5&&a.y<b.y+B.d-1e-5&&a.y+A.d>b.y+1e-5&&a.z<b.z+b.h-1e-5&&a.z+a.h>b.z+1e-5)out.push({text:a.name+' ↔ '+b.name,ids:[a.id,b.id]})}}
 const seen=new Set(),add=(k,text,ids)=>{if(!seen.has(k)){seen.add(k);out.push({text,ids})}};
 for(let i=0;i<ss.length;i++){const s=ss[i],r=s.r,rr=pipeRadius(r);const name=SYSTEMS[r.system].name+' Ø'+r.diameter;
 for(const p of [s.a,s.b])if(p.x<rr-1e-5||p.y<rr-1e-5||p.z<rr-1e-5||p.x>room.w-rr+1e-5||p.y>room.d-rr+1e-5||p.z>room.h-rr+1e-5)add(r.id+'wall',name+': стена / пол / потолок',[r.id]);
 for(const e of project.items){if(e.mount?.pipe===r.id&&mountInfo(e)?.ok)continue;let a=s.a,b=s.b;const L=G.distance(a,b);const start=r.points[0]?.item===e.id&&s.i===0,end=r.points.at(-1)?.item===e.id&&s.i===s.n-1;
 if(start&&L>0)a=G.lerp(a,b,Math.min(.5,(rr+.003)/L));if(end&&L>0)b=G.lerp(b,a,Math.min(.5,(rr+.003)/L));if(segmentBox(a,b,e,rr))add(r.id+e.id,name+' ↔ '+e.name,[r.id,e.id])}
 for(let j=i+1;j<ss.length;j++){const t=ss[j];if(r===t.r&&Math.abs(t.i-s.i)<=1)continue;const q=segmentDistance(s.a,s.b,t.a,t.b),tol=.002,atEnd=(u,k)=>k<tol/G.distance(u.a,u.b)||k>1-tol/G.distance(u.a,u.b);
 if(q.d<rr+pipeRadius(t.r)-1e-5){const explicit=(u,k)=>(u.i===0&&k<tol/G.distance(u.a,u.b))||(u.i===u.n-1&&k>1-tol/G.distance(u.a,u.b));const joined=r!==t.r&&r.system===t.r.system&&q.d<tol&&(explicit(s,q.s)||explicit(t,q.t));if(joined){const parallel=Math.abs(G.dot(G.unit(G.sub(s.b,s.a)),G.unit(G.sub(t.b,t.a))))>.999;const mid=G.lerp(s.a,s.b,.5),mid2=G.lerp(t.a,t.b,.5);if(!parallel||G.distance(closestPoint(mid,t.a,t.b).p,mid)>.002&&G.distance(closestPoint(mid2,s.a,s.b).p,mid2)>.002)continue;}add([r.id,t.r.id].sort().join('|'),name+' ↔ '+SYSTEMS[t.r.system].name+' Ø'+t.r.diameter,[r.id,t.r.id])}}}
 return out}
function meshBox(x,y,z,w,d,h,color){const v=[G.p(x,y,z),G.p(x+w,y,z),G.p(x+w,y+d,z),G.p(x,y+d,z),G.p(x,y,z+h),G.p(x+w,y,z+h),G.p(x+w,y+d,z+h),G.p(x,y+d,z+h)];return {v,f:[[3,2,1,0],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]],color,closedConvex:true}}
function meshTube(a,b,ra,rb,color,n=12){const dir=G.unit(G.sub(b,a));if(G.distance(a,b)<1e-6)return null;const u=G.unit(G.cross(Math.abs(dir.z)<.9?G.p(0,0,1):G.p(1,0,0),dir)),v=G.cross(dir,u),verts=[];for(const [p,r] of [[a,ra],[b,rb]])for(let i=0;i<n;i++){const t=i*2*Math.PI/n;verts.push(G.add(p,G.add(G.mul(u,r*Math.cos(t)),G.mul(v,r*Math.sin(t)))))}const f=[[...Array(n).keys()].reverse(),[...Array(n).keys()].map(i=>i+n)];for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n,i+n])}return {v:verts,f,color,closedConvex:true}}
// A swept round body with shared rings, not disconnected cylinders.
function meshSweep(points,radius,color,n=12){
 if(points.length<2)return null;const v=[],f=[];
 for(let i=0;i<points.length;i++){const tangent=G.unit(G.sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));let u=G.unit(G.cross(Math.abs(tangent.z)<.9?G.p(0,0,1):G.p(1,0,0),tangent));if(i){const old=G.sub(v[(i-1)*n],points[i-1]);const projected=G.sub(old,G.mul(tangent,G.dot(old,tangent)));if(G.norm(projected)>1e-8)u=G.unit(projected)}const w=G.cross(tangent,u);for(let j=0;j<n;j++){const a=j*Math.PI*2/n;v.push(G.add(points[i],G.add(G.mul(u,radius*Math.cos(a)),G.mul(w,radius*Math.sin(a)))))}}
 f.push([...Array(n).keys()].reverse());for(let i=0;i<points.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n;f.push([i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j])}f.push([...Array(n).keys()].map(j=>(points.length-1)*n+j));return {v,f,color,noOutline:true}
}
function curvedFitting(a,c,b,r,color){const pts=Array.from({length:11},(_,i)=>{const t=i/10;return G.lerp(G.lerp(a,c,t),G.lerp(c,b,t),t)});return meshSweep(pts,r,color)}
function compactFittingMeshes(e){
 const ps=portsOf(e),pts=ps.map(q=>G.p(q.x*e.w,q.y*e.d,q.z*e.h)),M=[],brass='#c5a16b',steel='#aebcc4',red='#b64740',body='#b28b53';
 const tube=(a,b,ra,rb,c=brass,n=12)=>{const m=meshTube(a,b,ra,rb,c,n);if(m){m.noOutline=n!==6;M.push(m)}};
 const a=pts[0],b=pts[1];if(!a||!b)return null;
 const r0=ps[0].diam/2000,r1=ps[1].diam/2000,L=G.distance(a,b),mid=G.lerp(a,b,.5);
 if(L<1e-6)return null;
 const collar=(p,q,r)=>{const f=Math.min(.23,Math.max(.06,r*1.1/G.distance(p,q)));tube(p,G.lerp(p,q,f),r*1.32,r*1.32,steel)};
 if(e.type==='elbow90'){const c=G.p(b.x,a.y,a.z),m=curvedFitting(a,c,b,Math.max(r0,r1)*1.12,brass);if(m)M.push(m);collar(a,c,r0);collar(b,c,r1)}
 else if(e.type==='elbow45'){tube(a,b,r0*1.14,r1*1.14);collar(a,b,r0);collar(b,a,r1)}
 else if(e.type==='tee'&&pts[2]){tube(a,b,r0*1.13,r1*1.13);tube(mid,pts[2],ps[2].diam/2000*1.16,ps[2].diam/2000*1.16);collar(a,b,r0);collar(b,a,r1);collar(pts[2],mid,ps[2].diam/2000)}
 else {tube(a,b,r0*1.12,r1*1.12,body);collar(a,b,r0);collar(b,a,r1);
 const r=Math.max(r0,r1);if(e.type==='union'||e.type==='coupling'||e.type==='checkValve'||e.type==='valve'){tube(G.lerp(a,b,.32),G.lerp(a,b,.68),r*(e.type==='union'?1.95:1.55),r*(e.type==='union'?1.95:1.55),e.type==='union'?steel:brass,6)}
 if(e.type==='valve'){const top=G.p(mid.x,mid.y,Math.max(mid.z,e.h*.78));tube(mid,top,r*.55,r*.55,steel);M.push(meshBox(e.w*.15,e.d*.39,Math.min(e.h*.88,top.z),e.w*.7,e.d*.22,e.h*.10,red))}
 if(e.type==='filter'){const q=G.p(e.w*.72,mid.y,e.h*.12);tube(mid,q,r*1.25,r*1.25);tube(q,G.lerp(q,mid,.13),r*1.45,r*1.45,steel,6)}
 }
 return M
}
function itemMeshes(e){const w=e.w,d=e.d,h=e.h,color=CAT.find(c=>c.type===e.type).color,M=[],box=(x,y,z,W,D,H,c=color)=>M.push(meshBox(x,y,z,W,D,H,c)),tube=(a,b,r1,r2,c=color)=>{const m=meshTube(a,b,r1,r2,c);if(m)M.push(m)},p=G.p,rad=Math.min(w,d)/2,metal='#b7c1c5',brass='#c9a46c',dark='#425363',compact=['elbow45','elbow90','tee','coupling','reducer','union','checkValve','valve','filter'].includes(e.type)?compactFittingMeshes(e):null;
 if(['tank','indirectTank','expansion','separator'].includes(e.type)){const r=rad*.92;tube(p(w/2,d/2,h*.11),p(w/2,d/2,h*.89),r,r,color);tube(p(w/2,d/2,0),p(w/2,d/2,h*.11),r*.63,r,color);tube(p(w/2,d/2,h*.89),p(w/2,d/2,h),r,r*.63,color);if(e.type==='indirectTank'){box(w*.24,d*.91,h*.55,w*.52,d*.06,h*.13,'#425363');tube(p(w/2,d/2,h*.2),p(w/2,d/2,h*.23),r*1.03,r*1.03,metal)}if(e.type==='expansion')tube(p(w/2,d/2,h*.47),p(w/2,d/2,h*.53),r*1.03,r*1.03,metal)}
 else if(compact){M.push(...compact)}
 else if(FIT_TYPES.has(e.type)||['valve','filter'].includes(e.type)){const defs=portsOf(e),center=p(w/2,d/2,h/2),r=Math.min(w,d,h)*.22;defs.forEach(q=>{const edge=p(q.x*w,q.y*d,q.z*h);tube(center,edge,r,Math.min(r*1.15,q.diam/2000),brass)});tube(p(w/2,d/2,h*.32),p(w/2,d/2,h*.68),r*1.4,r*1.4,metal);if(['valve','checkValve','filter'].includes(e.type))box(w*.25,d*.37,h*.78,w*.5,d*.26,h*.16,'#b34f45');if(e.type==='safety'){tube(p(w*.27,d*.5,h*.38),p(w*.27,d*.5,h*.95),r,r,brass);tube(p(w*.75,d*.5,h*.3),p(w*.75,d*.5,h*.85),r,r,metal);}}
 else if(e.type==='manifold'||e.type==='floorManifold'){tube(p(0,d/2,h*.6),p(w,d/2,h*.6),Math.min(d,h)*.23,Math.min(d,h)*.23,brass);for(const q of portsOf(e).filter(x=>x.dir==='-z')){tube(p(q.x*w,d/2,h*.6),p(q.x*w,d/2,0),d*.12,d*.12,metal);box(q.x*w-w*.025,d*.28,h*.12,w*.05,d*.44,h*.12,'#ba5149');if(e.type==='floorManifold')tube(p(q.x*w,d/2,h*.6),p(q.x*w,d/2,h*.97),d*.10,d*.10,'#c7e2e5')}}
 else if(e.type==='pump'||e.type==='mixingGroup'){const r=Math.min(w,d)*.33;tube(p(w/2,d*.15,h*.5),p(w/2,d*.85,h*.5),r,r,dark);tube(p(w/2,d/2,0),p(w/2,d/2,h),r*.4,r*.4,metal);tube(p(w/2,d*.85,h*.5),p(w/2,d*.96,h*.5),r*.8,r*.8,'#243444');if(e.type==='mixingGroup'){tube(p(w*.12,d/2,0),p(w*.12,d/2,h),r*.3,r*.3,brass);tube(p(w*.88,d/2,0),p(w*.88,d/2,h),r*.3,r*.3,brass);box(w*.06,d*.3,h*.75,w*.88,d*.4,h*.12,metal)}}
 else{box(0,0,0,w,d,h,color);if(['boiler','floorBoiler'].includes(e.type)){box(w*.08,d*.97,h*.08,w*.84,d*.03,h*.18,dark);box(w*.28,d*.99,h*.12,w*.44,d*.01,h*.07,'#7dc5c8');for(let i=0;i<4;i++)box(w*(.12+i*.20),d*.98,h*.77,w*.11,d*.02,h*.015,metal)}if(e.type==='cabinet')box(w*.88,d*.98,h*.40,w*.04,d*.02,h*.19,dark)}
 for(const q of portsOf(e)){if(compact)continue;const a=p(q.x*w,q.y*d,q.z*h),sign=q.dir[0]==='-'?-1:1,axis=q.dir[1],b={...a};b[axis]+=sign*Math.min(.035,q.diam/1000);tube(a,b,q.diam/2000*1.35,q.diam/2000*1.35,brass)}
 return M.map(m=>({...m,v:m.v.map(v=>localPoint(e,v.x,v.y,v.z))}));}
function autoFittingMeshes(f){const color='#c2a16a',r=f.diam/2000;let dirs=[];if(f.a&&f.b)dirs=[G.unit(G.sub(f.a,f.p)),G.unit(G.sub(f.b,f.p))];else if(f.dirs){dirs=[f.dirs[0],G.mul(f.dirs[0],-1)];if(f.type.includes('Тройник'))dirs.push(f.dirs[1])}if(!dirs.length)return [];
 const radii=dirs.map((v,i)=>(f.legDiameters?.[i]??(i===1&&f.other?f.other:f.diam))/2000),ends=dirs.map((v,i)=>G.add(f.p,G.mul(v,fittingFace(f,radii[i]*2000)))),out=[];
 if(f.a&&f.b&&f.angle<170){const m=curvedFitting(ends[0],f.p,ends[1],r*1.18,color);if(m)out.push(m)}
 else if(dirs.length===2&&!f.endpoint){const m=meshTube(ends[0],ends[1],radii[0]*1.18,radii[1]*1.18,color);if(m)out.push(m)}
 else dirs.forEach((v,i)=>{const m=meshTube(f.p,ends[i],radii[i]*1.16,radii[i]*1.16,color);if(m)out.push(m)});
 ends.forEach((p,i)=>{const len=G.distance(p,f.p),q=G.lerp(p,f.p,Math.min(.25,radii[i]*.85/(len||1))),m=meshTube(q,p,radii[i]*1.32,radii[i]*1.32,'#b1bfc5',12);if(m)out.push(m)});return out
}


function allJoints(routes){const out=joints(routes);for(const r of routes){for(const [side,v] of [r.points[0],r.points.at(-1)].entries()){if(activeConnector(r,side))continue;const e=v.item&&item(v.item),q=e&&Number.isInteger(v.port)&&portsOf(e)[v.port];if(!q||q.diam===r.diameter)continue;const dir=worldDirection(e,v.port),p=G.add(nodePoint(v,r),G.mul(dir,Math.max(.012,r.diameter/1000*.8)));out.push({p,type:'Переходник',diam:r.diameter,other:q.diam,system:r.system,routes:[r.id],endpoint:true,dirs:[dir]})}}return out}

// 0.8: rigid 3D orientation, independent of legacy quarter-turn yaw.
function axisMatrix(axis,deg){const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return axis==='x'?[1,0,0,0,c,-s,0,s,c]:axis==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1]}
function matrixVec(m,p){return G.p(m[0]*p.x+m[1]*p.y+m[2]*p.z,m[3]*p.x+m[4]*p.y+m[5]*p.z,m[6]*p.x+m[7]*p.y+m[8]*p.z)}
function matrixMul(a,b){return a.map((_,i)=>{const j=Math.floor(i/3)*3,k=i%3;return a[j]*b[k]+a[j+1]*b[k+3]+a[j+2]*b[k+6]})}
function orientation(e){return e.orientation||[[1,0,0,0,1,0,0,0,1],[0,-1,0,1,0,0,0,0,1],[-1,0,0,0,-1,0,0,0,1],[0,1,0,-1,0,0,0,0,1]][e.rot||0]}
function matrixBounds(e,m=orientation(e)){const v=[];for(const x of [0,e.w])for(const y of [0,e.d])for(const z of [0,e.h])v.push(matrixVec(m,G.p(x,y,z)));const min=G.p(...['x','y','z'].map(k=>Math.min(...v.map(p=>p[k])))),max=G.p(...['x','y','z'].map(k=>Math.max(...v.map(p=>p[k]))));return {min,w:max.x-min.x,d:max.y-min.y,h:max.z-min.z}}
function orientedPoint(e,p){const b=matrixBounds(e);return G.add(e,G.sub(matrixVec(orientation(e),p),b.min))}
function validOrientation(m){if(!Array.isArray(m)||m.length!==9||!m.every(Number.isFinite))return false;const a=G.p(...m.slice(0,3)),b=G.p(...m.slice(3,6)),c=G.p(...m.slice(6));return [a,b,c].every(q=>Math.abs(G.norm(q)-1)<1e-6)&&Math.abs(G.dot(a,b))+Math.abs(G.dot(a,c))+Math.abs(G.dot(b,c))<1e-6&&G.dot(G.cross(a,b),c)>.999999}
function equipmentCenter(e){const b=bounds(e);return G.p(e.x+b.w/2,e.y+b.d/2,e.z+b.h/2)}
function setEquipmentCenter(e,p){const b=bounds(e);Object.assign(e,G.p(p.x-b.w/2,p.y-b.d/2,p.z-b.h/2));for(const k of ['x','y','z'])if(Math.abs(e[k])<1e-9)e[k]=0}
function equipmentFits(e){const b=bounds(e),r=project.room;return ['x','y','z'].every(k=>e[k]>=-1e-8)&&e.x+b.w<=r.w+1e-8&&e.y+b.d<=r.d+1e-8&&e.z+b.h<=r.h+1e-8}
function rotateEquipment(e,axis,angle){if(e.mount||e.mate)throw Error('Сначала отвяжите фитинг');const p=equipmentCenter(e);e.orientation=matrixMul(axisMatrix(axis,angle),orientation(e));setEquipmentCenter(e,p);if(!equipmentFits(e))throw Error('Не хватает места для поворота')}
function directionMatrix(a,b){a=G.unit(a);b=G.unit(b);let v=G.cross(a,b),s=G.norm(v),c=clamp(G.dot(a,b),-1,1);if(s<1e-8){if(c>0)return axisMatrix('z',0);v=G.unit(G.cross(a,Math.abs(a.x)<.8?G.p(1,0,0):G.p(0,1,0)));s=0;c=-1}else v=G.mul(v,1/s);const {x,y,z}=v,t=1-c;return [t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*y*x+s*z,t*y*y+c,t*y*z-s*x,t*z*x-s*y,t*z*y+s*x,t*z*z+c]}
function portOccupied(e,i){return mateUses(project,e.id,i)||project.pipes.some(r=>r.points.some(v=>v.item===e.id&&v.port===i))}
function mateEquipment(e,own,target,index){const a=portsOf(e)[own],b=portsOf(target)[index];if(!a||!b||e===target||e.mount||target.mount||e.mate)throw Error('Выберите два свободных патрубка');if(portOccupied(e,own)||portOccupied(target,index))throw Error('Патрубок уже занят трубой');if(a.diam!==b.diam||threadMatch(a,b)==='mismatch')throw Error('Размер или резьба отличаются. Используйте переходник.');const p=worldPort(target,index),d=G.mul(worldDirection(target,index),-1);e.orientation=matrixMul(directionMatrix(worldDirection(e,own),d),orientation(e));const delta=G.sub(p,worldPort(e,own));Object.assign(e,G.add(e,delta));for(const k of ['x','y','z'])if(Math.abs(e[k])<1e-9)e[k]=0;if(!equipmentFits(e))throw Error('Соединение за пределами помещения');e.mate={target:target.id,own,port:index,relative:matrixMul(matrixTranspose(orientation(target)),orientation(e))};return threadMatch(a,b)}
function matrixTranspose(m){return [m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]]}
function mateUses(p,id,i){return p.items.some(e=>e.mate&&(e.id===id&&e.mate.own===i||e.mate.target===id&&e.mate.port===i))}
function validateMates(p){const ids=new Map(p.items.map(e=>[e.id,e])),used=new Set();for(const e of p.items){if(!e.mate)continue;const m=e.mate,t=ids.get(m.target);if(!t||t===e||e.mount||t.mount||!Number.isInteger(m.own)||!Number.isInteger(m.port)||!portsOf(e)[m.own]||!portsOf(t)[m.port]||!validOrientation(m.relative))throw Error('Некорректное соединение патрубков');for(const key of [e.id+':'+m.own,t.id+':'+m.port]){if(used.has(key))throw Error('Патрубок занят');used.add(key)}let q=t,visited=new Set([e.id]);while(q?.mate){if(visited.has(q.id))throw Error('Циклическое соединение');visited.add(q.id);q=ids.get(q.mate.target)}}for(const r of p.pipes)for(const v of r.points)if(v.item&&used.has(v.item+':'+v.port))throw Error('Патрубок уже соединён');return p}
function syncMates(){const done=new Set(),active=new Set();function visit(e){if(!e.mate||done.has(e.id)||active.has(e.id))return;active.add(e.id);const m=e.mate,t=item(m.target);if(!t||!portsOf(e)[m.own]||!portsOf(t)[m.port]){delete e.mate;active.delete(e.id);return}visit(t);e.orientation=matrixMul(orientation(t),m.relative);Object.assign(e,G.add(e,G.sub(worldPort(t,m.port),worldPort(e,m.own))));for(const k of ['x','y','z'])if(Math.abs(e[k])<1e-9)e[k]=0;done.add(e.id);active.delete(e.id)}for(const e of project.items)visit(e)}
function detachMates(e){delete e.mate;for(const t of project.items)if(t.mate?.target===e.id)delete t.mate}
