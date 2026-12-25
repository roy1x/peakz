(()=>{
 const main = document.querySelector('main');
 if(main){
  main.tabIndex=-1;
  const skip=document.createElement('a');
  skip.href='#'+(main.id||= 'content');
  skip.textContent='تخطّ إلى المحتوى';skip.className='skip';skip.onclick=e=>{e.preventDefault();const target=main.hidden?document.querySelector('.site-page-notice'):main;if(target){target.tabIndex=-1;target.focus()}};
  document.body.prepend(skip);
 }
 function update(){
   const b=document.getElementById('langBtn'),en=document.documentElement.lang==='en';
   if(b)b.setAttribute('aria-label', en?'Switch to Arabic':'تغيير اللغة إلى الإنجليزية');
 }
 update();window.addEventListener('langchange',update);
 document.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||e.defaultPrevented)return;
   for(const [panel,trigger] of [['umenu','uchip'],['ddPanel','ddBtn']]){
    const p=document.getElementById(panel),btn=document.getElementById(trigger);
    if(p&&!p.hidden&&btn){p.hidden=true;btn.setAttribute('aria-expanded','false');btn.focus();break}
   }
 });
 document.addEventListener('focusin',e=>{
   for(const [panel,trigger] of [['umenu','uchip'],['ddPanel','ddBtn']]){
     const p=document.getElementById(panel),btn=document.getElementById(trigger);
     if(p&&!p.hidden&&btn&&!p.parentElement.contains(e.target)){p.hidden=true;btn.setAttribute('aria-expanded','false')}
   }
 });
})();
