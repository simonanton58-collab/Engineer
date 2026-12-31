// Cache world-space render data only while drawing. Geometry queries outside rendering
// stay live; any project edit (including direct in-place edits) invalidates the cache.
let render3State=null,render3Active=false;
function render3Memo(name,key,build){
 if(!render3Active)return build();
 let map=render3State.maps.get(name);
 if(!map){map=new WeakMap();render3State.maps.set(name,map)}
 if(!map.has(key))map.set(key,build());
 return map.get(key);
}
function render3ProjectObject(key){return project.pipes.includes(key)||project.items.includes(key)}
function render3RouteMemo(name,original){return function(r,...args){
 return render3Active&&render3ProjectObject(r)?render3Memo(name,r,()=>original(r,...args)):original(r,...args);
}}
const render3Original=draw3;
draw3=function(){
 const signature=JSON.stringify(project)+'|'+pipeZ+'|'+wallGapMm;
 if(!render3State||render3State.project!==project||render3State.signature!==signature)render3State={project,signature,maps:new Map(),frames:0};
 render3State.frames++;
 const prev=render3Active;render3Active=true;
 try{return render3Original()}finally{render3Active=prev}
};
const render3RouteOriginal=routeGeometry;
routeGeometry=function(r,parent){
 return render3Active&&render3ProjectObject(r)&&(!parent||parent.size===0)?render3Memo('routeGeometry',r,()=>render3RouteOriginal(r,parent)):render3RouteOriginal(r,parent);
};
segments=render3RouteMemo('segments',segments);
routeBends=render3RouteMemo('bends',routeBends);
supportPlan=render3RouteMemo('supports',supportPlan);
wallUnsupported=render3RouteMemo('unsupported',wallUnsupported);
itemMeshes=render3RouteMemo('equipment',itemMeshes);
mountingMeshes=render3RouteMemo('mounts',mountingMeshes);
const render3JointOriginal=allJoints;
allJoints=function(routes){return render3Active&&routes===project.pipes?render3Memo('joints',project,()=>render3JointOriginal(routes)):render3JointOriginal(routes)};
const render3CutOriginal=cutRuns;
cutRuns=function(r,junctions){return render3Active&&render3ProjectObject(r)&&(junctions===undefined||junctions===allJoints(project.pipes))?render3Memo('cuts',r,()=>render3CutOriginal(r,junctions)):render3CutOriginal(r,junctions)};
const render3FitsOriginal=autoFittingMeshes;
autoFittingMeshes=function(f){return render3Memo('fittingMeshes',f,()=>render3FitsOriginal(f))};
const render3RailOriginal=installRailMeshes;
installRailMeshes=function(){return render3Memo('railMeshes',project,()=>render3RailOriginal())};
const render3CollisionOriginal=collisionReport;
collisionReport=function(){return render3Memo('collisions',project,()=>render3CollisionOriginal())};
const render3NumbersOriginal=numberedParts;
numberedParts=function(){return render3Memo('numbers',project,()=>render3NumbersOriginal())};
const render3ServiceOriginal=serviceZoneReport;
serviceZoneReport=function(){return render3Memo('service',project,()=>render3ServiceOriginal())};
const render3InsOriginal=insulationMesh;
insulationMesh=function(s,r,n){return n===undefined?render3Memo('insulation',s,()=>render3InsOriginal(s,r)):render3InsOriginal(s,r,n)};
function render3PipeMesh(s,r,radius){
 const entry=render3Memo('pipeMeshes',s,()=>({radius:null,mesh:null}));
 if(entry.radius!==radius){entry.radius=radius;entry.mesh=meshTube(s.start,s.end,radius,radius,SYSTEMS[r.system].color,10);if(entry.mesh)entry.mesh.noOutline=true}
 return entry.mesh;
}
const render3Light=G.unit(G.p(-.4,-.6,1));
function render3FaceData(m){
 return render3Memo('faceData',m,()=>m.f.map(f=>{
  const pts=f.map(i=>m.v[i]),n=G.unit(G.cross(G.sub(pts[1],pts[0]),G.sub(pts[2],pts[0]))),light=.72+.28*Math.max(0,G.dot(n,render3Light));
  const color='#'+m.color.slice(1).match(/../g).map(s=>Math.round(parseInt(s,16)*light).toString(16).padStart(2,'0')).join('');
  return {f,pts,color,n};
 }));
}
