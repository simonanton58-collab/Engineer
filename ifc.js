/* IFC4 concept-model export, using closed faceted BReps with metre units.
   Pipe segments and fittings are separate typed entities. No manufacturer topology. */
'use strict';
function makeIfc(model){
 const lines=[];let seq=0;const E=(type,args)=>{const n=++seq;lines.push('#'+n+'='+type+'('+args.join(',')+');');return '#'+n};
 const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
 let guidCounter=0;function guid(){const a=new Uint8Array(16);if(globalThis.crypto?.getRandomValues)crypto.getRandomValues(a);else{for(let i=0;i<16;i++)a[i]=Math.random()*256;a[14]=guidCounter>>8;a[15]=guidCounter++%256}let n=0n;for(const b of a)n=(n<<8n)|BigInt(b);let out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n}return "'"+out+"'"}
 function Q(value){let out="'",u='';const flush=()=>{if(u){out+='\\X2\\'+u+'\\X0\\';u=''}};for(let i=0;i<String(value).length;i++){const c=String(value)[i],n=c.charCodeAt(0);if(n<32||n>126||c==='\\')u+=n.toString(16).padStart(4,'0').toUpperCase();else{flush();out+=c==="'"?"''":c}}flush();return out+"'"}
 const F=x=>{if(!Number.isFinite(x))throw Error('Некорректная геометрия IFC');const v=(Math.abs(x)<.00000005?0:x).toFixed(7).replace(/0+$/,'');return v.endsWith('.')?v+'0':v};
 const list=x=>'('+x.join(',')+')',cart=p=>E('IFCCARTESIANPOINT',[list([p.x,p.y,p.z].map(F))]),dir=(x,y,z)=>E('IFCDIRECTION',[list([x,y,z].map(F))]);
 const zero=cart(G.p(0,0,0)), axis=dir(0,0,1),ref=dir(1,0,0),pos=E('IFCAXIS2PLACEMENT3D',[zero,axis,ref]),ctx=E('IFCGEOMETRICREPRESENTATIONCONTEXT',['$',Q('Model'),'3','0.00001',pos,'$']),body=E('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',[Q('Body'),Q('Model'),'*','*','*','*',ctx,'$','.MODEL_VIEW.','$']);
 const unit=E('IFCSIUNIT',['*','.LENGTHUNIT.','$','.METRE.']),area=E('IFCSIUNIT',['*','.AREAUNIT.','$','.SQUARE_METRE.']),volume=E('IFCSIUNIT',['*','.VOLUMEUNIT.','$','.CUBIC_METRE.']),angle=E('IFCSIUNIT',['*','.PLANEANGLEUNIT.','$','.RADIAN.']),units=E('IFCUNITASSIGNMENT',[list([unit,area,volume,angle])]);
 const projectId=E('IFCPROJECT',[guid(),'$',Q(model.name),'$','$','$','$',list([ctx]),units]);
 const lp=parent=>E('IFCLOCALPLACEMENT',[parent||'$',pos]),siteP=lp(),site=E('IFCSITE',[guid(),'$',Q('Site'),'$','$',siteP,'$','$','.ELEMENT.','$','$','$','$','$']);
 const buildP=lp(siteP),building=E('IFCBUILDING',[guid(),'$',Q('Building'),'$','$',buildP,'$','$','.ELEMENT.','$','$','$']);
 const storeP=lp(buildP),store=E('IFCBUILDINGSTOREY',[guid(),'$',Q('Boiler room'),'$','$',storeP,'$','$','.ELEMENT.','0.0']);
 const aggregate=(a,b)=>E('IFCRELAGGREGATES',[guid(),'$','$','$',a,list([b])]);aggregate(projectId,site);aggregate(site,building);aggregate(building,store);
 const contained=[];
 function product(type,name,meshes,predef,tag,properties={}){
   const solids=[];for(const m of meshes.filter(Boolean)){const points=m.v.map(cart),faces=m.f.map(f=>{const loop=E('IFCPOLYLOOP',[list(f.map(i=>points[i]))]);const bound=E('IFCFACEOUTERBOUND',[loop,'.T.']);return E('IFCFACE',[list([bound])])});const shell=E('IFCCLOSEDSHELL',[list(faces)]);solids.push(E('IFCFACETEDBREP',[shell]))}
   if(!solids.length)return;const rep=E('IFCSHAPEREPRESENTATION',[body,Q('Body'),Q('Brep'),list(solids)]),shape=E('IFCPRODUCTDEFINITIONSHAPE',['$','$',list([rep])]);const element=E(type,[guid(),'$',Q(name),'$','$',lp(storeP),shape,Q(tag),predef]);contained.push(element);
   const props=Object.entries(properties).map(([k,v])=>E('IFCPROPERTYSINGLEVALUE',[Q(k),'$',typeof v==='number'?'IFCREAL('+F(v)+')':'IFCLABEL('+Q(v)+')','$']));if(props.length){const set=E('IFCPROPERTYSET',[guid(),'$',Q('Engineer_Concept'),'$',list(props)]);E('IFCRELDEFINESBYPROPERTIES',[guid(),'$','$','$',list([element]),set])}return element;
 }
 const r=model.room,t=.12;product('IFCSLAB','Floor',[meshBox(-t,-t,-t,r.w+2*t,r.d+2*t,t,'#c7d4da')],'.FLOOR.','floor');
 [[-t,-t,t,r.d+2*t], [r.w,-t,t,r.d+2*t], [0,-t,r.w,t], [0,r.d,r.w,t]].forEach(([x,y,w,d],i)=>product('IFCWALL','Wall '+(i+1),[meshBox(x,y,0,w,d,r.h,'#d7e3e7')],'.STANDARD.','wall-'+i));
 const equipmentType={boiler:'IFCBOILER',floorBoiler:'IFCBOILER',tank:'IFCTANK',indirectTank:'IFCTANK',expansion:'IFCTANK',pump:'IFCPUMP',mixingGroup:'IFCPUMP',valve:'IFCVALVE',checkValve:'IFCVALVE',filter:'IFCFILTER',sink:'IFCSANITARYTERMINAL',drain:'IFCWASTETERMINAL'};
 for(const e of model.items){let type=equipmentType[e.type]||'IFCBUILDINGELEMENTPROXY',pre='.NOTDEFINED.';if(FIT_TYPES.has(e.type)&&!equipmentType[e.type]&&e.type!=='safety'){type='IFCPIPEFITTING';pre=e.type.startsWith('elbow')?'.BEND.':e.type==='tee'?'.JUNCTION.':e.type==='reducer'?'.TRANSITION.':'.CONNECTOR.'}product(type,e.name,itemMeshes(e),pre,e.id,{Width:e.w,Depth:e.d,Height:e.h,Elevation:e.z,PortCount:portsOf(e).length,PortThreads:portsOf(e).filter(p=>p.thread).map(p=>p.name+' '+ppPortLabel(p)).join('; '),Manufacturer:e.manufacturer||'',Model:e.model||'',Article:e.article||'',Source:e.source||''})}
 for(const r of model.pipes){for(const [i,s] of cutRuns(r).entries()){if(s.cut<1e-6)continue;product('IFCPIPESEGMENT',SYSTEMS[r.system].name+' Ø'+r.diameter,[meshTube(s.start,s.end,r.diameter/2000,r.diameter/2000,SYSTEMS[r.system].color)],'.RIGIDSEGMENT.',r.id+'-'+i,{System:SYSTEMS[r.system].name,Diameter_mm:r.diameter,Length_m:s.cut,AxisLength_m:s.raw})}routeBends(r).forEach((f,i)=>product('IFCPIPEFITTING','Bend '+Math.round(f.angle)+' deg',autoFittingMeshes(f),'.BEND.',r.id+'-bend-'+i,{Diameter_mm:f.diam,Angle_deg:f.angle}))}
 allJoints(model.pipes).forEach((f,i)=>product('IFCPIPEFITTING',f.type,autoFittingMeshes(f),f.type.includes('Тройник')?'.JUNCTION.':f.type==='Переходник'?'.TRANSITION.':'.CONNECTOR.','joint-'+i,{Diameter_mm:f.diam,OtherDiameter_mm:f.other}));
 if(contained.length)E('IFCRELCONTAINEDINSPATIALSTRUCTURE',[guid(),'$','$','$',list(contained),store]);
 return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Engineer concept model'),'2;1');\nFILE_NAME('Engineer.ifc','"+new Date().toISOString().slice(0,19)+"',('Engineer'),('Engineer'),'Engineer 0.4','Engineer 0.4','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n"+lines.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n";
}
function exportIfc(){try{download('Engineer.ifc',makeIfc(project),'application/x-step');toast('IFC4 выгружен. Проверьте импорт в Archicad.')}catch(e){toast(e.message)}}
