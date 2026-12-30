const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const scripts=[...html.matchAll(/<script data-source="([^"]+)">\n([\s\S]*?)\n<\/script>/g)];
assert.equal(scripts.length,19);
function load(data={},options={}){
 const fields=new Map(),events={},saved={},warnings=[],node=()=>({innerHTML:'',textContent:'',value:'',style:{},hidden:false,attrs:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setPointerCapture(){},getBoundingClientRect:()=>({width:393,height:450,x:0,y:0,left:0,top:0}),setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},append(){},checkValidity:()=>true});
 const ctx=new Proxy({measureText:t=>({width:String(t).length*6})},{get:(t,k)=>t[k]||(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
 const get=s=>{if(!fields.has(s)){const x=node();x.getContext=()=>options.noCanvas?null:ctx;fields.set(s,x)}return fields.get(s)};
 const sandbox={console:{...console,warn:(...a)=>warnings.push(a)},document:{querySelector:get,querySelectorAll:()=>[],getElementById:s=>get('#'+s),createElement:node},localStorage:{getItem:k=>data[k]??null,setItem:(k,v)=>saved[k]=v},navigator:{},location:{protocol:'file:'},devicePixelRatio:1,setTimeout(){},clearTimeout(){},Math,Date,TextEncoder,atob,crypto:require('crypto').webcrypto,matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener(k,f){events[k]=f}};
 if(!options.noResizeObserver)sandbox.ResizeObserver=class{observe(){}};
 sandbox.window=sandbox;vm.createContext(sandbox);
 get('main').attrs.inert='';get('#bootActions').attrs.inert='';
 for(const [,name,code] of scripts){try{vm.runInContext(code,sandbox,{filename:name})}catch(e){if(!events.error)throw e;events.error({message:e.message,lineno:1})}}
 return{get,run:s=>vm.runInContext(s,sandbox),saved,warnings};
}
let t=load();
assert.equal(t.get('#bootStatus').hidden,true);
assert.equal(t.get('main').attrs['aria-busy'],'false');
assert.equal(t.get('main').attrs.inert,undefined);
assert(t.get('#panel').innerHTML.length>100);assert(t.get('#roomInfo').textContent.includes('Котельная'));
t.get('#mobileParams').onclick();assert.equal(t.get('main').attrs['data-sheet'],'half');
t.get('#sheetResize').onclick();assert.equal(t.get('main').attrs['data-sheet'],'full');
t.get('#sheetClose').onclick();assert.equal(t.get('main').attrs['data-sheet'],'closed');
t.run("setMode('room')");assert.equal(t.get('main').attrs['data-sheet'],'half');assert(t.get('#panel').innerHTML.includes('Ширина'));
t.run("project.room.w=4.8;save()");assert.equal(JSON.parse(t.saved['engineer-v1']).room.w,4.8);
const saved=t.saved['engineer-v1'];t=load({'engineer-v1':saved},{noResizeObserver:true});assert.equal(t.run('project.room.w'),4.8);assert.equal(t.get('#bootStatus').hidden,true);
t=load({'engineer-v1':'{broken','engineer-library-v3':'{broken'});assert.equal(t.get('#bootStatus').hidden,false);assert(t.get('#bootStatus').textContent.includes('защищены'));t.run('save(false);saveLibrary()');assert.deepEqual(t.saved,{});
t=load({}, {noCanvas:true});assert.equal(t.get('#bootStatus').hidden,false);assert(t.get('#bootStatus').textContent.includes('Canvas 2D недоступен'));assert.equal(t.get('main').attrs.inert,'');
console.log('PASS 1.0.2: bundled startup, error banner, mobile sheet controls, actual room markup, restoration, corrupt storage protected, no ResizeObserver fallback, canvas failure');
