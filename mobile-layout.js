'use strict';
// Compact screens use a dedicated inspector row, never an overlapping layer.
let mobileSheet='closed',mobileGripStart=null,mobileLastContext='';
function mobileCompact(){return typeof matchMedia==='function'&&matchMedia('(max-width: 850px)').matches}
function mobileSetSheet(next){
 if(!['closed','half','full'].includes(next))return;
 mobileSheet=next;
 const shell=$('#panelShell'),toggle=$('#mobileParams'),resize=$('#sheetResize');
 if(shell)shell.setAttribute?.('data-sheet',next);
 document.querySelector('main')?.setAttribute?.('data-sheet',next);
 if(toggle){toggle.textContent=next==='closed'?'Параметры ↑':'Свернуть ↓';toggle.setAttribute?.('aria-expanded',String(next!=='closed'))}
 if(resize){resize.textContent=next==='full'?'Уменьшить':'Развернуть';resize.setAttribute?.('aria-label',next==='full'?'Уменьшить панель':'Развернуть панель')}
}
function mobileModeChange(m){mobileSetSheet(m==='3d'?'closed':m==='spec'||m==='hyd'?'full':'half')}
function mobileSpatialTool(t){mobileSetSheet(t==='select'?'closed':'half')}
function mobileContext(){
 const e=item(selected),r=pipe(selected);
 if(spatialActive()){if(spatialTool==='pipe')return spatialDraft.length?'Труба · '+spatialDraft.length+' узл.':'Новая труба';if(spatialTool==='equipment')return spatialAdjacentModel()?.name||'Размещение объекта';if(e)return e.name;if(r&&spatialPart?.kind==='segment'){const s=routeGeometry(r),i=spatialPart.index;if(s[i+1])return 'Ø'+r.diameter+' · '+Math.round(G.distance(s[i],s[i+1])*1000)+' мм'}if(r)return SYSTEMS[r.system].name+' Ø'+r.diameter;return '3D-монтаж'}
 return e?.name||(r?SYSTEMS[r.system].name+' Ø'+r.diameter:({room:'Помещение',equipment:'Оборудование',pipe:'Трубопроводы',measure:'Размеры',hyd:'Гидравлика',spec:'Спецификация'}[mode]||'Параметры'))
}
function mobileRender(){const label=mobileContext(),key=mode+'|'+(selected||'')+'|'+(spatialActive()?spatialTool:'');
 if(key!==mobileLastContext){const el=$('#panel');if(el)el.scrollTop=0;mobileLastContext=key;
 if(mobileCompact()&&spatialActive()&&spatialTool==='select'&&selected&&!assemblyView.active&&mobileSheet==='closed')mobileSetSheet('half');}
 const summary=$('#mobileSelection'),title=$('#sheetTitle'),action=$('#mobileAction');if(summary)summary.textContent=label;if(title)title.textContent=label;
 if(action){action.hidden=!(spatialActive()&&spatialTool==='pipe'&&spatialDraft.length>=2);action.textContent='Готово'}
 mobileSetSheet(mobileSheet)
}
function mobileToggle(){mobileSetSheet(mobileSheet==='closed'?'half':'closed')}
function mobileResizeSheet(){mobileSetSheet(mobileSheet==='full'?'half':'full')}
function mobileGripDown(ev){mobileGripStart={id:ev.pointerId,y:ev.clientY};ev.currentTarget.setPointerCapture?.(ev.pointerId)}
function mobileGripUp(ev){if(!mobileGripStart||mobileGripStart.id!==ev.pointerId)return;const dy=ev.clientY-mobileGripStart.y;mobileGripStart=null;if(dy<-35)mobileSetSheet('full');else if(dy>35)mobileSetSheet(mobileSheet==='full'?'half':'closed');else mobileResizeSheet()}
function bindMobileLayout(){const toggle=$('#mobileParams'),close=$('#sheetClose'),resize=$('#sheetResize'),grip=$('#sheetGrip'),action=$('#mobileAction');
 if(toggle)toggle.onclick=mobileToggle;if(close)close.onclick=()=>{if(engineeringView.focus&&engineeringView.inspector)toggleFocusInspector();else mobileSetSheet('closed')};if(resize)resize.onclick=mobileResizeSheet;
 if(grip){grip.addEventListener('pointerdown',mobileGripDown);grip.addEventListener('pointerup',mobileGripUp);grip.addEventListener('pointercancel',()=>{mobileGripStart=null});grip.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();mobileResizeSheet()}})}
 if(typeof matchMedia==='function')matchMedia('(max-width: 850px)').addEventListener?.('change',ev=>{if(ev.matches&&engineeringView.focus){setEngineeringFocus(false);mobileModeChange(mode)}mobileRender()});
 if(action)action.onclick=()=>{try{spatialFinish()}catch(e){toast(e.message)}};
}
bindMobileLayout();
