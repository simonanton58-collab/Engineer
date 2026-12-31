'use strict';
// This runs independently before the application bundle. Never leave a dead blank editor.
(function(){
 const status=document.getElementById('bootStatus'),main=document.querySelector('main'),actions=document.getElementById('bootActions');
 let ready=false,failed=false;
 const message=(text,error=false)=>{status.hidden=false;status.textContent=text;status.style.background=error?'#ffe4e1':'#fff2d6';status.style.color=error?'#922924':'#704300'};
 const failure=err=>{failed=true;message((ready?'Ошибка редактора: ':'Ошибка запуска: ')+String(err||'неизвестная ошибка')+' · 1.0.7',true);if(!ready){const b=document.createElement('button');b.textContent='Повторить';b.onclick=()=>location.reload();status.append(' ',b)}};
 window.addEventListener('error',ev=>{if(ev.message)failure(ev.message+(ev.lineno?' (строка '+ev.lineno+')':''))});
 window.addEventListener('unhandledrejection',ev=>failure(ev.reason?.message||ev.reason));
 window.engineerBoot={ready(projectError,libraryError,projectRaw,libraryRaw){
   if(failed)return;
   ready=true;main.removeAttribute('inert');main.setAttribute('aria-busy','false');actions.removeAttribute('inert');
   if(projectError||libraryError){
     message('Не удалось восстановить '+[projectError?'проект':null,libraryError?'библиотеку':null].filter(Boolean).join(' и ') +'. Исходные данные защищены от перезаписи.',true);
     for(const [raw,name,label] of [[projectRaw,'engineer-project-recovery.json','Скачать проект'],[libraryRaw,'engineer-library-recovery.json','Скачать библиотеку']]){
       if(raw===null||raw===undefined)continue;const b=document.createElement('button');b.textContent=label;b.onclick=()=>download(name,raw,'application/json');status.append(' ',b);
     }
   }else status.hidden=true;
 }};
 // Register before the app starts, independently of any app error; do not clear localStorage.
 if('serviceWorker'in navigator&&location.protocol==='https:'){
   navigator.serviceWorker.register('./sw.js?v=1.0.7',{updateViaCache:'none'}).catch(e=>console.warn('SW update:',e));
 }
})();
