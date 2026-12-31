'use strict';
// Mounting estimates. All dimensions in metres except explicitly named mm.
function pipeRadius(r){return (r.diameter/2+(r.insulation||0))/1000}
function validateMounting(p){const n=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;for(const r of p.pipes){
 if(r.insulation!==undefined&&!n(r.insulation,0,200))throw Error('Некорректная изоляция');
 if(r.support&&(!['clamp','bracket','rail'].includes(r.support.type)||!n(r.support.interval,100,5000)||!n(r.support.reach,20,2000)))throw Error('Некорректный крепёж');
 if(r.wallMount&&(!n(r.wallMount.gap,20,200)||!n(r.wallMount.lead,.05,1)))throw Error('Некорректная пристенная трасса');
 if(r.autoRoute&&(!n(r.autoRoute.gap,0,300)||!n(r.autoRoute.stub,.035,2)))throw Error('Некорректная автотрасса');
 if(r.pipeEnd&&(!['plain','threaded'].includes(r.pipeEnd.kind)||!ppValidatePort(r.pipeEnd)))throw Error('Некорректное соединение');
 if(r.connectorChoices){if(!Array.isArray(r.connectorChoices)||r.connectorChoices.length!==2)throw Error('Некорректные переходники');for(const c of r.connectorChoices)if(c&&(!n(c.lengthMm,5,500)||typeof c.signature!=='string'||c.signature.length>300||typeof c.name!=='string'||c.name.length>150||typeof c.article!=='string'||c.article.length>150))throw Error('Некорректный переходник')}
 }return p}
function endPort(r,side){const v=side?r.points.at(-1):r.points[0],e=v?.item&&item(v.item),q=e&&portsOf(e)[v.port];return q?{e,q,v}:null}
function threadMatch(a,b){if(!a?.thread||!b?.thread||!a.gender||!b.gender)return 'unknown';return ppThread(a.thread).toLowerCase()===ppThread(b.thread).toLowerCase()&&a.gender!==b.gender?'match':'mismatch'}
function connectionInfo(r,side){const v=endPort(r,side);if(!v)return null;const p=r.pipeEnd||{kind:'plain'},q=v.q;let status='unknown',name='Уточнить паспорт соединения';if(q.thread&&q.gender){
 if(p.kind==='plain'){status='adapter';name='Переход с '+ppPortLabel(q)+' на трубу Ø'+r.diameter}
 else {const m=threadMatch(q,p);if(m==='match'&&q.diam===r.diameter){status='match';name='Резьба и Ø совпадают'}else if(m!=='unknown'){status='adapter';name='Резьбовой переход / '+(q.diam!==r.diameter?'переход диаметра':'соединительная деталь')}}
 }else if(q.diam!==r.diameter){name='Уточнить переход Ø'+q.diam+' → Ø'+r.diameter}
 const signature=JSON.stringify([q.thread||'',q.gender||'',q.diam,r.diameter,p.kind,p.thread||'',p.gender||'',...(pipeMaterial(r)!=='generic'?[pipeMaterial(r),pipeProduct(r)?.id||'']:[])]);
 return {...v,status,name,signature}}
function activeConnector(r,side){const c=r.connectorChoices?.[side],q=connectionInfo(r,side);return c&&q&&c.signature===q.signature?c:null}
function adapterModels(r,side){const info=connectionInfo(r,side);if(!info)return [];const p=r.pipeEnd||{kind:'plain'};return (typeof library3==='undefined'?[]:library3.models).filter(m=>portsOf(m.item).some((a,i)=>threadMatch(a,info.q)==='match'&&portsOf(m.item).some((b,j)=>i!==j&&b.diam===r.diameter&&(p.kind==='threaded'?threadMatch(b,p)==='match':!b.thread))));}
// Wall-mounted routing: a centreline may use a wall band or short endpoint leads.
let wallRouting=true,wallGapMm=80,wallClampStep=600;
const WALL_LEAD=.65;
function wallBand(r){return pipeRadius(r)+(r.wallMount?.gap??wallGapMm)/1000}
function wallSides(p,band){const R=project.room;return [p.x<=band+1e-8,R.w-p.x<=band+1e-8,p.y<=band+1e-8,R.d-p.y<=band+1e-8]}
function wallEdge(a,b,band){const A=wallSides(a,band),B=wallSides(b,band);return A.some((v,i)=>v&&B[i])}
function wallSnapPoint(p,dia,gap=wallGapMm,insulation=0){
 const R=project.room,m=Math.min(dia/2000+insulation/1000+gap/1000,R.w/2,R.d/2),q=G.p(clamp(p.x,m,R.w-m),clamp(p.y,m,R.d-m),p.z);
 const options=[['x',m,Math.abs(p.x)],['x',R.w-m,Math.abs(R.w-p.x)],['y',m,Math.abs(p.y)],['y',R.d-m,Math.abs(R.d-p.y)]].sort((a,b)=>a[2]-b[2]);q[options[0][0]]=options[0][1];return q
}
function wallSupportDefaults(r,gap=wallGapMm,interval=wallClampStep){
 r.wallMount={gap,lead:WALL_LEAD};r.support={type:'clamp',interval,reach:gap+20};return r
}
function wallUnsupported(r){
 if(!r.wallMount)return [];const g=routeGeometry(r),band=wallBand(r),lead=r.wallMount.lead??WALL_LEAD,out=[];if(g.length<2)return out;
 let before=0,total=length(r);for(let i=1;i<g.length;i++){const a=g[i-1],b=g[i],l=G.distance(a,b);
 if(!wallEdge(a,b,band)){
  const start=!!(r.points[0]?.item||r.points[0]?.link)&&before+l<=lead+1e-7;
  const end=!!(r.points.at(-1)?.item||r.points.at(-1)?.link)&&total-before<=lead+1e-7;
  if(!start&&!end)out.push({a,b,i:i-1});
 }before+=l}return out
}
function routeSolve(config,old=null){
 const [a,b]=[config.a,config.b].map(v=>{const e=item(v.item),p=e&&worldPort(e,v.port);if(!p)throw Error('Патрубок не найден');return {e,p,dir:worldDirection(e,v.port)}});
 if(a.e.id===b.e.id&&a.p.port===b.p.port)throw Error('Выберите два разных патрубка');
 if(project.pipes.some(r=>r.id!==old?.id&&r.points.some(v=>[a,b].some(t=>v.item===t.e.id&&v.port===t.p.port))))throw Error('Один из патрубков уже занят');
 const r={...old,id:old?.id||id(),system:config.system,diameter:config.diameter,insulation:config.insulation||0,z:a.p.z,orth:true,points:[]};
 const wall=!!config.wall,wallGap=config.wallGap??wallGapMm,wallStep=config.wallStep??wallClampStep;if(wall){if(!Number.isFinite(wallGap)||wallGap<20||wallGap>200||config.gap>wallGap-3)throw Error('Вылет хомута должен допускать защитный зазор');wallSupportDefaults(r,wallGap,wallStep)}else if(old?.wallMount)delete r.wallMount;
 const band=wall?wallBand(r):0;
 const gap=config.gap/1000,R=pipeRadius(r)+gap,eps=.003,room=project.room,keys=['x','y','z'],dims=[room.w,room.d,room.h];
 const stub=Math.max(.035,r.diameter/500,R+.035,...[0,1].map(side=>(old?.connectorChoices?.[side]?.lengthMm||0)/1000+R+.035));
 r.autoRoute={gap:config.gap,stub,...(wall?{wall:true,wallGap,wallStep}:{})};const start=G.add(a.p,G.mul(a.dir,stub)),end=G.add(b.p,G.mul(b.dir,stub));
 const obs=project.items,other=project.pipes.filter(t=>t.id!==old?.id).flatMap(segments);
 const inside=(p,margin)=>keys.every((k,i)=>p[k]>=margin-1e-8&&p[k]<=dims[i]-margin+1e-8);
 function free(p,q,ignore){if(!inside(p,ignore?pipeRadius(r):R)||!inside(q,R))return false;
  for(const e of obs)if(e.id!==ignore&&segmentBox(p,q,e,R))return false;
  for(const s of other){const rr=R+pipeRadius(s.r);if(keys.some(k=>Math.min(p[k],q[k])>Math.max(s.a[k],s.b[k])+rr||Math.max(p[k],q[k])<Math.min(s.a[k],s.b[k])-rr))continue;if(segmentDistance(p,q,s.a,s.b).d<rr-1e-7)return false}
  return true}
 if(!free(a.p,start,a.e.id)||!free(b.p,end,b.e.id)||!free(start,start)||!free(end,end))throw Error('Недостаточно места около патрубков: проверьте направление, зазор и положение оборудования.');
 const coords=keys.map((k,i)=>{const lo=R+eps,hi=dims[i]-R-eps,vs=[start[k],end[k],lo,hi];const add=x=>{if(x>=lo&&x<=hi)vs.push(x)};if(wall&&i<2){add(band);add(dims[i]-band)}for(const e of obs){const d=bounds(e),size=[d.w,d.d,d.h][i];add(e[k]-R-eps);add(e[k]+size+R+eps)}for(const s of other){const rr=R+pipeRadius(s.r)+eps;add(Math.min(s.a[k],s.b[k])-rr);add(Math.max(s.a[k],s.b[k])+rr)}const step=Math.max(.15,(hi-lo)/22);for(let x=lo+step;x<hi;x+=step)add(x);return [...new Set(vs)].sort((a,b)=>a-b)});
 if(coords.some(v=>v.length>90))throw Error('Объектов слишком много для автопрокладки. Разделите трассу на участки.');
 const ix=p=>keys.map((k,i)=>coords[i].indexOf(p[k])),S0=ix(start),T=ix(end),point=v=>G.p(...v.map((n,i)=>coords[i][n])),key=(v,d,phase=0)=>v.join(',')+','+d+','+phase,h=v=>v.reduce((sum,n,i)=>sum+Math.abs(coords[i][n]-coords[i][T[i]]),0);
 const heap=[];function push(o){let i=heap.length;heap.push(o);while(i){const j=(i-1)>>1;if(heap[j].f<=o.f)break;heap[i]=heap[j];i=j}heap[i]=o}function pop(){const a=heap[0],b=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=b.f)break;heap[i]=heap[j];i=j}heap[i]=b}return a}
 const axis=v=>keys.findIndex(k=>Math.abs(v[k])>.5),initial=axis(a.dir),last=axis(b.dir),best=new Map(),edges=new Map();
 const root={v:S0,d:initial,phase:0,lead:G.distance(a.p,start),g:0,f:h(S0),prev:null};push(root);best.set(key(S0,initial,0),0);let found=null,visits=0;
 while(heap.length&&visits++<65000){const c=pop();if(c.g!==best.get(key(c.v,c.d,c.phase)))continue;if(c.v.every((n,i)=>n===T[i])&&(!wall||c.phase>0)){found=c;break}const p=point(c.v);
 for(let d=0;d<3;d++)for(const sign of [-1,1]){const v=c.v.slice();v[d]+=sign;if(v[d]<0||v[d]>=coords[d].length)continue;const q=point(v);
 if(c===root&&d===initial&&sign*a.dir[keys[d]]<0)continue;
 if(v.every((n,i)=>n===T[i])&&d===last&&sign*b.dir[keys[d]]>0)continue;
 const step=G.distance(p,q);let phase=c.phase,lead=c.lead,penalty=0;
 if(wall){const along=wallEdge(p,q,band);if(along&&phase!==2){phase=1;lead=0}
 else if(phase===0){lead+=step;if(lead>WALL_LEAD+1e-8)continue;penalty=step*2}
 else {if(phase===1){phase=2;lead=0}lead+=step;if(lead+G.distance(q,end)+G.distance(end,b.p)>WALL_LEAD+1e-8)continue;penalty=step*2}}
 const k=key(v,d,phase),g=c.g+step+(d===c.d?0:.12)+penalty;if(g>=(best.get(k)??Infinity)-1e-9)continue;
 const ek=[c.v.join(','),v.join(',')].sort().join('|');let ok=edges.get(ek);if(ok===undefined){ok=free(p,q);edges.set(ek,ok)}if(!ok)continue;best.set(k,g);push({v,d,phase,lead,g,f:g+h(v),prev:c})}}
 if(!found)throw Error(wall?'Пристенный маршрут не найден. Приблизьте оборудование к стене или измените вылет хомутов.':'Свободный маршрут не найден. Уменьшите зазор или измените расположение оборудования.');
 const path=[];for(let c=found;c;c=c.prev)path.push(point(c.v));path.reverse();const simple=[];for(const p of path){if(simple.length>1){const u=G.unit(G.sub(simple.at(-1),simple.at(-2))),v=G.unit(G.sub(p,simple.at(-1)));if(G.dot(u,v)>.999999&&(!wall||wallEdge(simple.at(-2),simple.at(-1),band)===wallEdge(simple.at(-1),p,band))){simple[simple.length-1]=p;continue}}simple.push(p)}
 r.points=[a.p,...simple,b.p];const ss=segments(r);for(let i=0;i<ss.length;i++)for(let j=i+2;j<ss.length;j++){if(segmentDistance(ss[i].a,ss[i].b,ss[j].a,ss[j].b).d<2*pipeRadius(r)-1e-6)throw Error("Маршрут слишком тесный для выбранного диаметра. Измените зазор или положение оборудования.")}if(wall&&wallUnsupported(r).length)throw Error('Маршрут выходит за пристенную зону. Приблизьте оборудование к стене.');return r
}
function supportPlan(r){
 if(!r.support)return [];const room=project.room,out=[],rad=pipeRadius(r),bad=r.wallMount?new Set(wallUnsupported(r).map(v=>v.i)):null,interval=r.support.interval/1000,reach=r.support.reach/1000;
 const settings=project.installation,grouped=!!settings?.grouped&&!!r.wallMount,pitch=Math.min(interval,(settings?.groupStep||600)/1000);
 for(const s of cutRuns(r)){if(s.cut<.04)continue;if(r.wallMount&&!wallEdge(s.a,s.b,wallBand(r))&&!bad.has(s.segment))continue;
 const axis=G.unit(G.sub(s.end,s.start));let fractions=[];
 if(grouped&&Math.abs(axis.z)<.001&&(Math.abs(axis.x)>.999||Math.abs(axis.y)>.999)){const k=Math.abs(axis.x)>.999?'x':'y',lo=Math.min(s.start[k],s.end[k]),hi=Math.max(s.start[k],s.end[k]);
  for(let t=Math.ceil((lo+.015)/pitch)*pitch;t<hi-.015;t+=pitch)fractions.push((t-s.start[k])/(s.end[k]-s.start[k]));
  if(fractions.length){fractions.sort((a,b)=>a-b);if(fractions[0]*s.cut>interval)fractions.unshift(fractions[0]/2);if((1-fractions.at(-1))*s.cut>interval)fractions.push((1+fractions.at(-1))/2)}
 }
 if(!fractions.length){const count=Math.max(1,Math.ceil(s.cut/interval));fractions=Array.from({length:Math.min(count,500)},(_,i)=>(i+.5)/count)}
 for(const f of fractions){if(out.length>=500)return out;const p=G.lerp(s.start,s.end,f);
 const targets=[G.p(0,p.y,p.z),G.p(room.w,p.y,p.z),G.p(p.x,0,p.z),G.p(p.x,room.d,p.z),G.p(p.x,p.y,0),G.p(p.x,p.y,room.h)].filter((q,j)=>(!r.wallMount||j<4)&&Math.abs(G.dot(G.unit(G.sub(q,p)),axis))<.1).sort((a,b)=>G.distance(a,p)-G.distance(b,p));
 const q=targets.find(q=>{const d=G.distance(p,q);return d>=rad&&d-rad<=reach&&!project.items.some(e=>segmentBox(p,q,e,.012))&&!project.pipes.some(t=>t!==r&&segments(t).some(s=>segmentDistance(p,q,s.a,s.b).d<pipeRadius(t)+.008))});
 out.push({p,q,axis,reach:q?G.distance(p,q)-rad:null,type:r.support.type})
 }}return out
}
const SUPPORT_NAMES={clamp:'Хомут',bracket:'Кронштейн с хомутом',rail:'Консоль на монтажном профиле'};
function connectorParts(r){const geo=routeGeometry(r),out=[];for(const side of [0,1]){const c=activeConnector(r,side);if(!c||geo.length<2)continue;const a=side?geo.at(-1):geo[0],b=side?geo.at(-2):geo[1];out.push({c,side,a,b:G.lerp(a,b,Math.min(1,c.lengthMm/1000/G.distance(a,b))),short:G.distance(a,b)+1e-6<c.lengthMm/1000})}return out}
function mountingMeshes(r){const result=[];for(const c of connectorParts(r)){const m=meshTube(c.a,c.b,r.diameter/2000*1.35,r.diameter/2000*1.2,'#b99a65');if(m)result.push(m)}for(const s of supportPlan(r)){if(!s.q)continue;const rr=pipeRadius(r)+.006,m=meshTube(G.add(s.p,G.mul(s.axis,-.009)),G.add(s.p,G.mul(s.axis,.009)),rr,rr,'#89969e'),rod=meshTube(s.p,s.q,.006,.006,'#778891');if(m)result.push(m);if(rod)result.push(rod)}return result}
function mountingSpec(r,add){const runs=cutRuns(r),len=runs.reduce((a,b)=>a+b.cut,0);if(r.insulation)add('Теплоизоляция Ø'+r.diameter+' × '+r.insulation+' мм',len,'м');for(const c of connectorParts(r))add(c.c.name+(c.c.article?' · арт. '+c.c.article:''),1,'шт.');for(const s of supportPlan(r))add(s.q?SUPPORT_NAMES[s.type]+' Ø'+(r.diameter+2*(r.insulation||0))+' мм':'Опора не назначена (проверить)',1,'шт.');}
function detailParts(r){const out=[],ss=segments(r),position=p=>{let best=Infinity,at=0,prior=0;for(const s of ss){const v=closestPoint(p,s.a,s.b),d=G.distance(p,v.p),l=G.distance(s.a,s.b);if(d<best){best=d;at=prior+v.t*l}prior+=l}return at};for(const s of cutRuns(r))out.push({kind:'pipe',name:'Труба Ø'+r.diameter,detail:Math.round(s.cut*1000)+' мм'+(s.shortage?' · недостаточно места':''),at:position(G.lerp(s.a,s.b,.5))});for(const f of [...routeBends(r),...allJoints(project.pipes).filter(f=>ss.some(s=>G.distance(closestPoint(f.p,s.a,s.b).p,f.p)<.0015))])out.push({kind:'fit',name:f.type||'Отвод '+Math.round(f.angle)+'°',detail:'Ø'+f.diam,at:position(f.p)});for(const v of connectorParts(r))out.push({kind:'fit',name:v.c.name,article:v.c.article,detail:v.c.lengthMm+' мм'+(v.short?' · не помещается':''),at:position(v.a)});for(const e of project.items.filter(e=>e.mount?.pipe===r.id))out.push({kind:'fit',name:e.name,article:e.article,detail:Math.round(e.w*1000)+' мм',at:position(mountInfo(e)?.p||G.p(e.x,e.y,e.z))});for(const s of supportPlan(r))out.push({kind:'support',name:SUPPORT_NAMES[s.type],detail:s.q?'Вылет '+Math.round(s.reach*1000)+' мм':'Опора не назначена',at:position(s.p)});if(r.insulation)out.push({kind:'ins',name:'Теплоизоляция',detail:r.insulation+' мм · '+cutRuns(r).reduce((a,s)=>a+s.cut,0).toFixed(2)+' м',at:Infinity});return out.sort((a,b)=>a.at-b.at)}

function insulationMesh(s,r,n=12){const dir=G.unit(G.sub(s.end,s.start)),u=G.unit(G.cross(Math.abs(dir.z)<.9?G.p(0,0,1):G.p(1,0,0),dir)),v=G.cross(dir,u),verts=[],f=[];if(!r.insulation||s.cut<1e-6)return null;for(const [p,rad] of [[s.start,pipeRadius(r)],[s.end,pipeRadius(r)],[s.start,r.diameter/2000],[s.end,r.diameter/2000]])for(let i=0;i<n;i++){const t=i*2*Math.PI/n;verts.push(G.add(p,G.add(G.mul(u,rad*Math.cos(t)),G.mul(v,rad*Math.sin(t)))))}for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n,i+n],[2*n+j,2*n+i,3*n+i,3*n+j],[j,i,2*n+i,2*n+j],[n+i,n+j,3*n+j,3*n+i])}return {v:verts,f,color:'#b0c1c6',noOutline:true}}
const collisionBeforeMounting=collisionReport;collisionReport=function(){const out=collisionBeforeMounting();for(const r of project.pipes){for(const i of [0,1])if(r.connectorChoices?.[i]&&!activeConnector(r,i))out.push({text:'Переходник: паспорт или труба изменены — проверьте подбор',ids:[r.id]});for(const c of connectorParts(r))if(c.short)out.push({text:'Переходник не помещается на прямом участке',ids:[r.id]})}return out};
