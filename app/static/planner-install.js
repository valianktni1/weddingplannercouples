/* Home-screen invitation. No service worker, private-page cache or saved credentials. */
(()=>{
 const root=document.getElementById('ivory-planner'),dialog=document.getElementById('planner-install');
 if(!root||!dialog||window.ivoryPreview)return;
 const install=dialog.querySelector('[data-install-now]'),later=dialog.querySelector('[data-install-later]');
 const help=dialog.querySelector('#planner-install-help'),steps=dialog.querySelector('#planner-install-steps'),status=dialog.querySelector('#planner-install-status');
 const intro=dialog.querySelector('#planner-install-intro'),tip=dialog.querySelector('[data-install-tip]');
 const ua=navigator.userAgent,ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const samsung=/SamsungBrowser/i.test(ua)&&!ios;
 const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
 const chrome=dialog.querySelector('[data-install-chrome]');
 const plannerURL=location.origin+'/app';
 chrome.href='intent://'+location.host+'/app#Intent;scheme='+location.protocol.slice(0,-1)+';package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(plannerURL)+';end';
 let deferred=null,origin=null,installed=false;
 function label(){install.textContent=deferred?'Install as app':'Show me how'}
 function instructions(){
  const embedded=/FBAN|FBAV|Instagram|\bwv\b|; wv\)/i.test(ua);
  let lines;
  if(embedded)lines=['Open this planner in '+(ios?'Safari':'Chrome')+' using this browser’s menu, or copy the planner address into that browser.','Sign in if asked, then open Menu → Add to home screen.'];
  else if(ios)lines=['Open your planner in Safari.','Tap Share (square with an up arrow). Check the menu if it’s hidden.','Tap Add to Home Screen. Turn on Open as Web App if shown, then tap Add.'];
  else if(samsung)lines=['Tap Open in Chrome below. If it does not open, open Chrome yourself and visit '+plannerURL+'.','Sign in if asked, then choose Menu → Add to home screen in your planner.','Choose Install when Chrome offers it. You can keep using the planner in Samsung Internet too.'];
  else if(/Android/i.test(ua))lines=['Open your browser’s menu (⋮).','Choose Add to Home screen or Install app.','Confirm Add or Install. If the option is missing, open this planner in Chrome.'];
  else lines=['Open this planner on your phone and choose Menu → Add to home screen.','On this computer, check your browser’s address bar or menu for Install app.'];
  steps.replaceChildren(...lines.map(text=>{const li=document.createElement('li');li.textContent=text;return li}));
  intro.hidden=tip.hidden=true;help.hidden=false;install.hidden=true;chrome.hidden=!samsung;later.textContent='Got it';help.focus();
 }
 function open(){
  if(installed||standalone()||dialog.open||document.querySelector('dialog[open]'))return;
  origin=document.activeElement;intro.hidden=tip.hidden=false;help.hidden=true;chrome.hidden=true;install.hidden=false;install.disabled=false;later.textContent='Maybe later';status.textContent='';label();
  dialog.showModal();dialog.scrollTop=0;if(samsung){instructions();later.textContent='Maybe later'}
 }
 function close(){dialog.close();if(origin?.isConnected)origin.focus({preventScroll:true})}
 // A saved wedding only transitions out of setup once. Do not prompt on ordinary visits.
 root.addEventListener('ivory:setup-complete',()=>{
  if(ios||/Android/i.test(ua))open();
 },{once:true});
 root.addEventListener('click',e=>{if(e.target.closest('[data-install-open]'))open()});
 later.addEventListener('click',close);
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(samsung)return;deferred=e;label();});
 window.addEventListener('appinstalled',()=>{installed=true;deferred=null;if(dialog.open)close()});
 install.addEventListener('click',async()=>{
  if(samsung||!deferred){instructions();return}
  const prompt=deferred;deferred=null;install.disabled=true;
  try{
   await prompt.prompt();const choice=await prompt.userChoice;
   if(choice.outcome==='accepted'){installed=true;if(dialog.open)close();return}
   close();
  }catch{status.textContent='Use your browser’s menu to add the planner instead.';instructions()}
  finally{install.disabled=false;label()}
 });
})();
