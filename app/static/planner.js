(async()=>{
const root=document.getElementById('ivory-planner'),main=root.querySelector('#ip-main'),nav=root.querySelector('#ip-nav'),status=root.querySelector('#ip-status');
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(new Date());let page='welcome',setupBusy=false,undoState=null,storageOK=false,calYear=2027,calMonth=4,selectedDate='2027-05-22',mode='guests',guestQuery='',guestRsvp='',guestAttendance='';const sim={a:0,b:0,travel:0,ceremony:0,photos:0};
const empty=()=>({version:3,ready:false,demo:false,names:['',''],email:'',date:'',budget:null,priorities:[],suppliers:[],payments:[],tasks:[],guests:[],groups:[],events:[],notes:'',noteScope:'Couple only',invite:{email:'',status:'Not invited'},reminders:{weekly:false,payments:true},stage:'planning',theme:'system',day:{ceremony:780,ceremonyMinutes:30,meal:960,mealConfirmed:false,groupsMinutes:20,portraits:20,confetti:15,seating:15,firstDance:1170,lightEnd:null,mornings:[{ready:735,travel:15,loading:15,location:''},{ready:735,travel:15,loading:15,location:''}],venue:'',receptionVenue:'',receptionTravel:0}});
let server;try{server=await ivory.api('/api/state')}catch(e){main.textContent=e.message;return}let data=server.state,revision=server.revision,readonly=server.readonly,saveQueue=Promise.resolve(),saveFailed=false,pendingSaves=0,draftDirty=false,lastSaveError=null;let acknowledged=ivoryMerge.clone(data),intentShadow=ivoryMerge.clone(data);storageOK=true;if(data.ready||readonly)page=location.hash.slice(1)||'home';else page='setup';const firstDue=data.payments.filter(p=>p.amount>p.paid&&p.due).sort((a,b)=>a.due.localeCompare(b.due))[0]?.due||today;selectedDate=firstDue;calYear=Number(firstDue.slice(0,4));calMonth=Number(firstDue.slice(5,7))-1;

const id=()=>Math.random().toString(36).slice(2,10),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),money=n=>'£'+Number(n).toLocaleString('en-GB',{minimumFractionDigits:0,maximumFractionDigits:2}),clock=n=>n===null?'Not set':Math.floor(n/60).toString().padStart(2,'0')+':'+(n%60).toString().padStart(2,'0'),minutes=s=>s?Number(s.slice(0,2))*60+Number(s.slice(3,5)):null;
const dateText=s=>s?new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'Date not decided';
const btn=(t,a,primary=false,attrs='')=>{const custom=attrs.match(/class="([^"]*)"/);if(custom)attrs=attrs.replace(custom[0],'');return `<button type="button" data-action="${a}" class="${primary?'primary ':''}cursor-interaction ${custom?custom[1]:''}" ${attrs}>${t}</button>`};
const icon=name=>`<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24"><use href="/static/planner-symbols.svg#${name}"/></svg>`;
const byDeadline=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999');
const field=(label,name,value='',type='text',attrs='')=>`<label class="field"><span>${label}</span><input id="f-${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const select=(label,name,values,current)=>`<label class="field"><span>${label}</span><select id="f-${name}">${values.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(current)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const val=n=>root.querySelector('#f-'+n)?.value??'',checked=n=>!!root.querySelector('#f-'+n)?.checked;
const check=(label,name,on)=>`<label class="check"><input id="f-${name}" type="checkbox" ${on?'checked':''}><span>${label}</span></label>`;
const names=()=>data.names.map((n,i)=>n||'Partner '+(i+1)),couple=()=>names().join(' & ');
const header=(title,desc,actions='')=>`<div class="heading"><div><div class="eyebrow">${esc(couple())} · ${dateText(data.date)}</div><h1>${title}</h1>${desc?`<p class="muted">${desc}</p>`:''}</div><div class="actions">${actions}</div></div><div id="ip-extra" class="insert" hidden></div>`;
const navs=[['home','Our wedding','house'],['tasks','Our checklist','list-checks'],['money','Our budget','wallet'],['suppliers','Suppliers','contact'],['calendar','Calendar','calendar'],['guests','Guests & photos','users'],['day','Build our timings','calendar-days'],['test','Check our timings','timer'],['final','Review & export','file-text'],['account','Our settings','settings']];
const addOnArrival=data.ready&&page==='add'&&!readonly;
if((data.ready||readonly)&&!navs.some(n=>n[0]===page))page='home';
window.ivoryCoupleNavigate=p=>{if(navs.some(n=>n[0]===p))navigate(p)};
const remaining=p=>Math.max(0,p.amount-p.paid),paidFor=s=>data.payments.filter(p=>p.supplier===s.id).reduce((n,p)=>n+p.paid,0),scheduledFor=s=>data.payments.filter(p=>p.supplier===s.id).reduce((n,p)=>n+p.amount,0);
const totals=()=>({booked:data.suppliers.filter(s=>s.booked&&s.total!==null).reduce((n,s)=>n+s.total,0),paid:data.payments.reduce((n,p)=>n+p.paid,0),unknown:data.suppliers.filter(s=>s.booked&&s.total===null).length});
const outstanding=()=>data.payments.filter(p=>remaining(p)>0).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
const supplierName=p=>data.suppliers.find(s=>s.id===p.supplier)?.name||'Supplier';
function updateSaveIndicator(){
const bar=root.querySelector('#ip-save');if(!bar)return;
bar.textContent=window.ivoryPreview?'Preview only · sample data':draftDirty&&!saveFailed&&!pendingSaves?(page==='setup'?'Your changes save when you continue':'Unsaved changes · tap Save when ready'):saveFailed?'Not saved — your unsaved copy is retained':pendingSaves?'Saving… '+pendingSaves+' change'+(pendingSaves===1?'':'s'):readonly?'View only · Editing access has ended':'All changes saved';
const recovery=root.querySelector('#ip-save-error');if(recovery)recovery.hidden=!saveFailed;
}
function save(message='Changes saved.',savedArea=null){
const snapshot=ivoryMerge.clone(data),intendedBase=ivoryMerge.clone(intentShadow);intentShadow=ivoryMerge.clone(snapshot);pendingSaves++;updateSaveIndicator();
saveQueue=saveQueue.then(async()=>{
 if(saveFailed)return;
 try{
  let toSave=ivoryMerge.merge(intendedBase,snapshot,acknowledged),result;
  try{result=await ivory.api('/api/state',{method:'PUT',body:{state:toSave,revision}})}
  catch(err){
   if(err.statusCode!==409)throw err;
   const latest=await ivory.api('/api/state');toSave=ivoryMerge.merge(acknowledged,toSave,latest.state);revision=latest.revision;
   result=await ivory.api('/api/state',{method:'PUT',body:{state:toSave,revision}});
  }
  const canonical=result.state||toSave;revision=result.revision;
  data=ivoryMerge.merge(snapshot,data,canonical);acknowledged=ivoryMerge.clone(canonical);
  rememberPlanningArea(savedArea,true);
  if(!setupBusy&&!photoBusy&&!draftDirty&&(root.querySelector('#ip-extra')?.hidden??true))render();if(message)status.textContent=message;
 }catch(err){saveFailed=true;lastSaveError=err;status.textContent=err.message+' Your unsaved plan is available below.';root.querySelector('#ip-save-error-text').textContent=status.textContent;status.scrollIntoView({block:'nearest'});}
}).finally(()=>{pendingSaves--;updateSaveIndicator()});return saveQueue;
}
async function retryUnsavedSave(){
  if(!saveFailed)return;
  await saveQueue;
  const session=await fetch('/api/session',{credentials:'same-origin'}).then(r=>r.json());
  if(!session.authenticated||session.role!=='couple')throw Error('Sign in to your couple account in the new tab, then return here and choose Retry save.');
  document.querySelector('meta[name="csrf-token"]').content=session.csrf;
  const latest=await ivory.api('/api/state');
  if(latest.account_email!==server.account_email)throw Error('A different couple account is signed in. Download the unsaved copy and return to the original account before retrying.');
  let merged;
  try{merged=ivoryMerge.merge(acknowledged,data,latest.state)}
  catch(e){throw Error('Your partner changed the same details. Download your unsaved copy before reloading and compare the two versions. Nothing was overwritten.')}
  const result=await ivory.api('/api/state',{method:'PUT',body:{state:merged,revision:latest.revision}});
  data=result.state||merged;revision=result.revision;acknowledged=ivoryMerge.clone(data);intentShadow=ivoryMerge.clone(data);
  saveFailed=false;lastSaveError=null;updateSaveIndicator();if(!draftDirty){if(page==='setup'&&data.ready)navigate('home');else render()}status.textContent='Your unsaved plan is now saved.';
}
function mutate(fn,message,savedArea=page){if(readonly||saveFailed){error(window.ivoryPreview?'This preview is read only. No changes were saved.':readonly?'Access has ended. You can still view and export your plan.':'Your last change has not saved. Use the recovery options above first.');return}const before=ivoryMerge.clone(data);fn();undoState={before,after:ivoryMerge.clone(data)};draftDirty=false;save(message,savedArea);render();status.textContent='Saving your changes…'}
function error(text){status.setAttribute('role','alert');status.textContent=text;status.scrollIntoView({block:'nearest'})}
function open(html){
 if(draftDirty&&!confirm('Discard your unfinished changes?'))return;
 draftDirty=false;
 const slot=root.querySelector('#ip-extra');slot.hidden=false;updateSaveIndicator();slot.innerHTML=html+`<div style="margin-top:16px">${btn('Cancel','cancel')}</div>`;const first=[...slot.querySelectorAll('input,select,textarea')].find(el=>el.getClientRects().length);
 first?.focus({preventScroll:true});
 slot.scrollIntoView({block:'start',behavior:'instant'})}
function navigate(p){if(photoBusy||setupBusy&&p!=='home')return;if(draftDirty&&!confirm('Leave this unfinished form? Your typed changes have not been saved.'))return;root.dispatchEvent(new CustomEvent('ivory:leaving-page'));draftDirty=false;if(p==='guests'&&page!=='guests'){mode='guests';guestQuery=guestRsvp=guestAttendance=''}page=p;rememberPlanningArea(p);nav.classList.remove('menu-open');root.querySelector('.mobile-menu').setAttribute('aria-expanded','false');render();return true}
function welcome(){return header('Your shared planner','Continue with your wedding details.',btn('Open our plans','home',true))}
const stepKey='ivory:setup:'+root.querySelector('#planner-install')?.dataset.installKey;
let step=1,photoId=main.dataset.photo||'',photoBusy=false;
try{
 const prior=Number(sessionStorage.getItem(stepKey));
 if(!data.ready&&Number.isInteger(prior)&&prior>=1&&prior<=4)step=prior;
}catch{}
const coverKey='ivory:plain-cover:'+root.querySelector('#planner-install')?.dataset.installKey;
let plainCover=false;
try{plainCover=!window.ivoryPreview&&localStorage.getItem(coverKey)==='yes'}catch{}
function rememberCover(plain){
 plainCover=plain;
 try{localStorage.setItem(coverKey,plain?'yes':'no')}catch{}
}
const picture=()=>photoId?'/api/files/'+encodeURIComponent(photoId):'/static/our-wedding.webp';
function photoFields(){
 return `<div class="photo-fields"><img src="${picture()}" alt="${photoId?'Our planner photograph':'Sample wedding photograph'}">
 <p>${photoId?'This photo is shared with your partner.':'This is a sample photo. Choose one of you two whenever you like.'} Your planner photo stays off your guest website. Tap the picture on Home to change it later.</p>
 <label class="field"><span>${photoId?'Replace photo':'Choose a photo'}</span><input type="file" id="planner-photo" accept="image/jpeg,image/png,image/webp"></label>
 <small>JPEG, PNG or WebP up to 10 MB and 20 megapixels.</small>
 <p role="alert" class="photo-feedback"></p>${btn('Clear selection','photo-clear',false,'class="text-action"')}${photoId?btn('Remove photo','photo-remove',false,'class="text-action"'):''}</div>`;
}
function setup(){
 const labels=['Your names','Wedding date','Venue','Photo'];
 const heading=['Who’s getting married?', 'When’s the big day?', 'Where will you say “I do”?', 'Make it yours'];
 const hint=['First names are fine. We save each step when you tap Continue. You can invite your partner later.','We’ll count down to your wedding. If you’re still deciding, come back to this later.','Just the name of your ceremony venue is enough. We’ll put it in your wedding day plan.','Choose a photo together or add one later.'];
 const previewName=names().map(esc).join(' &amp; ');
 const fields=step===1?field('Your name','nameA',data.names[0],'text','maxlength="60"')+field('Your partner’s name','nameB',data.names[1],'text','maxlength="60"'):
  step===2?field('Wedding date','weddingDate',data.date,'date'):
  step===3?field('Ceremony venue','venue',data.day.venue,'text','maxlength="120"'):photoFields();
 return `<section class="setup first-visit"><progress class="setup-progress" max="4" value="${step}" aria-label="Planner setup"></progress><div class="eyebrow">Step ${step} of 4</div>
 <ol class="step-track">${labels.map((label,i)=>`<li ${i+1===step?'aria-current="step"':''} class="${i<step?'reached':''}"><span>${i+1}</span>${label}</li>`).join('')}</ol>
 ${step>1?`<div class="setup-names">${previewName}</div>`:''}
 <h1 tabindex="-1">${heading[step-1]}</h1><p>${hint[step-1]}</p>
 <div class="step-fields">${fields}</div>
 ${btn(step===4?'Open our planner':'Continue','setup-next',true)}
 <div class="step-links">${step>1?btn('Back','setup-back',false,'class="text-action"'):''}
 ${step>1&&step<4?btn('Skip for now','setup-skip',false,'class="text-action"'):''}</div>
 </section>`;
}
function changeStep(n){
 step=n;
 try{sessionStorage.setItem(stepKey,String(step))}catch{}
 render();
 root.querySelector('.page-content').scrollTop=0;
 if(!matchMedia('(max-width:760px)').matches)window.scrollTo(0,0);
 main.querySelector('h1')?.focus({preventScroll:true});
}
async function changePhoto(remove=false){
 const input=main.querySelector('#planner-photo'),file=input?.files[0];
 if(!remove&&!file)return true;
 if(photoBusy||readonly||saveFailed)return false;
 if(remove&&(!photoId||!confirm('Remove this photo from your shared planner?')))return false;
 const feedback=main.querySelector('.photo-feedback');
 photoBusy=true;
 feedback.textContent=remove?'Removing photo…':'Saving your photo…';
 input.disabled=true;
 try{
  if(remove){
   await ivory.api('/api/files/'+encodeURIComponent(photoId),{method:'DELETE'});
   photoId='';
  }else{
   if(file.size>10485760)throw Error('Please choose a photograph smaller than 10 MB.');
   const form=new FormData();
   form.append('file',file);form.append('kind','planner_photo');form.append('previous',photoId);
   const result=await ivory.api('/api/files',{method:'POST',body:form});
   photoId=result.id;rememberCover(false);
  }
  draftDirty=false;
  return true;
 }catch(err){
  feedback.textContent=err.message+' You can clear your choice and try again later.';
  feedback.scrollIntoView({block:'nearest'});
  return false;
 }finally{photoBusy=false;input.disabled=false}
}
async function advanceSetup(action){
 if(setupBusy||photoBusy||readonly||saveFailed)return;
 const back=action==='setup-back',skip=action==='setup-skip';
 if(step===4&&back){
  if(draftDirty&&!confirm('Leave this photo choice and go back?'))return;
  draftDirty=false;changeStep(3);return;
 }
 const stage=main.querySelector('.first-visit');
 if(!stage)return;
 setupBusy=true;
 stage.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
  if(step===4){
   if(!await changePhoto())return;
   data.ready=true;
  }else if(!skip){
   if(step===1)data.names=[val('nameA').trim(),val('nameB').trim()];
   if(step===2){
    const input=main.querySelector('#f-weddingDate');
    if(!input.reportValidity())return;
    data.date=input.value;
   }
   if(step===3)data.day.venue=val('venue').trim();
  }
  draftDirty=false;
  if(!skip&&JSON.stringify(data)!==JSON.stringify(acknowledged)){
   stage.querySelectorAll('input').forEach(el=>el.disabled=true);
   await save('');
  }
  if(saveFailed)return;
  if(data.ready){
   try{sessionStorage.removeItem(stepKey)}catch{}
   navigate('home');
   root.dispatchEvent(new CustomEvent('ivory:setup-complete'));
  }else changeStep(step+(back?-1:1));
 }finally{
  setupBusy=false;
  stage.querySelectorAll('button,input').forEach(el=>el.disabled=false);
 }
}
function paymentRows(list,editing=true){return list.length?list.map(p=>`<div class="row"><div><h3>${esc(supplierName(p))} · ${esc(p.title)}</h3><p class="muted">${money(remaining(p))} remaining of ${money(p.amount)} · ${p.due?dateText(p.due):'Due date not set'}</p>${p.paid?`<p class="muted">${money(p.paid)} marked as paid${p.paidDate?' · '+dateText(p.paidDate):''}</p>`:''}${remaining(p)>0&&p.due&&p.due<today?'<span class="tag">Overdue</span>':''}${!remaining(p)?'<span class="tag">Marked as paid</span>':''}</div><div class="actions">${editing?btn('Record payment','record-payment',false,`data-id="${p.id}"`)+btn('Edit','edit-payment',false,`data-id="${p.id}"`):''}</div></div>`).join(''):'<p class="empty">No payments entered.</p>'}
function dayJourney(current){return `<p class="timing-note">Check the example times before sharing. ${data.day.ceremony===780?'Is your ceremony at 13:00?':''} ${markReview()}</p><nav class="day-journey" aria-label="Wedding-day planning steps"><p>Build your timings, check they work, then review and share.</p><div>${[['day','1. Build our timings'],['test','2. Check our timings'],['final','3. Review & export']].map(([key,label])=>btn(label,key,key===current,key===current?'aria-current="step"':'')).join('')}<a class="button" href="/hub">4. Share our day</a></div></nav>`}
function plannerGuide(){
 const tool=(title,text,page)=>btn(`<span><strong>${title}</strong><small>${text}</small></span><span aria-hidden="true">›</span>`,page,false,'class="planning-link"');
 return `<details class="planner-guide"><summary>How your planner fits together</summary><p>Use Home for your next step and Menu to find every tool. Start with what you know; you can come back to the rest.</p><div class="planner-guide-tools">${tool('Bookings & budget','Add a supplier, their total price and instalments. Then record any money you’ve paid.','suppliers')}${tool('Guests & replies','Add each person once. Keep their meal choices, replies and table together.','guests')}${window.ivoryPreview?'':`<a class="planning-link" href="/website"><span><strong>Wedding website & RSVP links</strong><small>Add your day’s details, then create personal links for guests to reply online.</small></span><span aria-hidden="true">›</span></a><a class="planning-link" href="/stationery"><span><strong>Invitations & stationery</strong><small>Choose an animated invitation or download a matching stationery set to print.</small></span><span aria-hidden="true">›</span></a>`}${tool('Wedding-day timings','Build your schedule, try timing changes, then review what to share.','day')}${tool('Planning with your partner','Invite them to this wedding from Our settings. They’ll have their own sign-in.','account')}</div><p class="muted">Use each form’s Save button, then check for All changes saved. Your private planner is separate from the website details and links you choose to share.</p></details>`;
}
function guestJourney(){return window.ivoryPreview?'':`<nav class="couple-guest-steps" aria-label="Guests and invitations"><p>Your guest list connects to your invitations, replies and tables.</p><div><a class="button" href="/app#guests" data-couple-page="guests" aria-current="step">1. Guest list</a><a class="button" href="/stationery">2. Invitation designs</a><a class="button" href="/website">3. Website & RSVPs</a><a class="button" href="/hub#seating">4. Table plan</a></div><small>Choose an animated invitation or printable stationery. Manage personal RSVP links on your wedding website.</small></nav>`}
const resumeAreas=['guests','tasks','suppliers','money','calendar','day','test','final'];
let recentArea='';
function resumeKey(saved=false){
 const account=root.querySelector('#planner-install')?.dataset.installKey;
 return !window.ivoryPreview&&account?(saved?'ivory:saved-area:':'ivory:resume-area:')+account:null;
}
let recentSavedArea='';
function rememberPlanningArea(area,saved=false){
 const key=resumeKey(saved);
 if(!key||readonly||data.stage==='finished'||!resumeAreas.includes(area))return;
 if(saved){recentSavedArea=area;recentArea=area;}
 else recentArea=area;
 try{localStorage.setItem(key,area)}catch{}
}
function recentPlanningArea(){
 if(recentArea)return recentArea;
 if(recentSavedArea)return recentSavedArea;
 const key=resumeKey();
 if(!key)return '';
 try{
  const saved=localStorage.getItem(resumeKey(true));
  if(resumeAreas.includes(saved))return saved;
  const area=recentArea||localStorage.getItem(key);
  return resumeAreas.includes(area)?area:'';
 }catch{return recentArea}
}
function home(){
 const days=data.date?Math.round((Date.parse(data.date+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000):null;
 const finished=data.stage==='finished'||(days!==null&&days<0);
 const countdown=finished?'Just married':days===null?'Our wedding journey':days===0?'Today’s the day':days===1?'Tomorrow’s the day':days+' days to go';
 const booked=data.suppliers.filter(s=>s.booked&&!/— details to add$/.test(s.name));
 const guests=data.guests.length, waiting=data.guests.filter(g=>g.rsvp==='Waiting').length;
 const tasks=data.tasks.filter(t=>!t.done).sort(byDeadline);
 const link=(path,title)=>window.ivoryPreview?'':`<a class="button" href="${path}">${title}</a>`;
 const chapters=[
  ['Our wedding',data.day.venue?esc(data.day.venue):'Dates, venue and partner access',btn('Our details & partner','account')+btn('Venue & times','day')+btn('Budget','money')],
  ['Our wedding team',booked.length?booked.length+' booked':'Bookings, prices and payments',btn('Suppliers','suppliers')+btn('Payments','money')+link('/files','Documents')],
  ['The people we love',guests?guests+(guests===1?' guest':' guests')+' · '+waiting+' awaiting a reply':'Guest list and family photographs',btn('Guest list','guests')+btn('Photo groups','story-groups')+link('/hub#seating','Table plan')],
  ['Invitations & replies','Stationery, website and RSVPs',link('/stationery','Stationery')+link('/website','Wedding website')+link('/website#guest-invitations','Personal RSVP links')+btn('Check replies','guests')],
  ['Finishing touches',tasks.length?tasks.length+(tasks.length===1?' task left':' tasks left'):'Checklist, diary and balances',btn('Checklist','tasks')+btn('Calendar','calendar')+btn('Budget','money')],
  ['Our wedding day','Plan the day and share it',btn('Build timings','day')+btn('Check timings','test')+btn('Review & export','final')+link('/hub','Helpers & sharing')+link('/hub#packs','Day packs')+markReview()],
  ['After the wedding','Keep a copy of your plans',btn('Review & download','final')+link('/files','Our documents')]
 ];
 const chapterList=chapters.map(([name,detail,tools],i)=>`<details class="chapter"><summary><span class="folio">0${i+1}</span><span><strong>${name}</strong><small>${detail}</small></span></summary><div class="actions">${tools}</div></details>`).join('');
 const urgent=ivoryJourney.attentionItems(data,today).filter(item=>data.stage!=='finished'||item.kind==='payment');
 const suggestion=ivoryJourney.nextStep(data,today);
 function next(){
  if(readonly)return ['Your plan is here','You can still view and download your wedding plans.',btn('Review & export','final',true)];
  if(urgent.length){
   const {item,kind,overdue,due}=urgent[0];
   return [overdue?(kind==='payment'?'A payment needs checking':'A task needs checking'):'Coming up',esc(kind==='payment'?supplierName(item)+' · '+item.title+' · '+money(remaining(item)):item.title)+' · '+dateText(due),
    kind==='payment'?btn('Check payment','record-payment',true,`data-id="${esc(item.id)}"`):btn('Review details'+icon('arrow-right'),'edit-task',true,`data-id="${esc(item.id)}"`)];
  }
  if(finished||days===0)return [finished?'Congratulations, you two':'Enjoy every moment','Your plans and downloads are here whenever you need them.',btn('Open our plan','final',true)];
  if(days!==null&&days<=28)return ['One last check','Check the times and the people helping on the day.',btn('Review our day','final',true)];
  if(suggestion.kind==='timings'||(days!==null&&days<=60&&!data.day.mealConfirmed))return ['How will the day unfold?','Check your ceremony and meal times with the venue.',btn('Check our day','day',true)];
  if(!booked.length&&!data.day.venue&&!guests&&!data.suppliers.length)return ['Who have you booked?','Start with your venue or photographer. A name is enough for now.',btn('Add a booking','start-booking',true)];
  if(!booked.length&&data.suppliers.length&&!data.day.venue&&!guests)return ['Our wedding team','Check your supplier details and mark any confirmed bookings.',btn('Review our bookings','suppliers',true)];
  if(!guests)return ['Who’s coming?','Start with one name. You can add meal choices and tables later.',btn('Add our first guest','start-guests',true)];
  if(days!==null&&days<=90&&waiting)return ['Who’s still to reply?',waiting+(waiting===1?' guest has':' guests have')+' yet to reply.',btn('Review replies','story-waiting',true)];
  if(tasks.length){
   const task=suggestion.kind==='task'?suggestion.item:tasks[0];
   return [esc(task.title),task.due?'Due '+dateText(task.due):'',btn('Review details'+icon('arrow-right'),'edit-task',true,`data-id="${esc(task.id)}"`)];
  }
  if(!data.day.venue)return ['Where will you say your vows?','Add the ceremony venue to your day.',btn('Add our venue','day',true)];
  return ['How will the day unfold?','Walk through your plans from getting ready to your first dance.',btn('Explore our day','day',true)];
 }
 const [title,detail,action]=next();
 const recent=recentPlanningArea();
 const resume=navs.find(([key])=>key===recent);
 const otherDates=urgent.slice(1).map(({kind,item,due})=>btn(esc(item.title)+' · '+dateText(due),kind==='payment'?'record-payment':'edit-task',false,`data-id="${esc(item.id)}"`)).join('');
 const totalsNow=totals();
 const due=Math.max(0,totalsNow.booked-totalsNow.paid);
 const entries=[
  ['users','Guests',waiting?waiting+(waiting===1?' reply':' replies')+' outstanding':guests?guests+(guests===1?' guest':' guests'):'Start a list',waiting?'story-waiting':'guests'],
  ['wallet','Budget',totalsNow.unknown?'Check prices':totalsNow.booked?money(due)+' still to pay':data.budget?money(data.budget)+' planned':'Costs & payments','money'],
  ['clock','Our day',data.day.venue||data.day.mealConfirmed?'Test our timings':'Plan the timings',data.day.venue||data.day.mealConfirmed?'test':'day'],
  ['store','Suppliers',booked.length?booked.length+' booked':'Add a booking','suppliers']
 ];
 const tools=entries.map(([symbol,name,sub,target])=>btn(
   icon(symbol)+`<strong>${name}</strong><small>${sub}</small>`+icon('chevron-right'),
   target,false,`class="life-tile" data-tool="${symbol}"`)).join('');
 const photo=`<img src="${picture()}" fetchpriority="high" alt="">`;
 const heading=couple().length>24?'long-names':'';
 return `<div class="story">
 <section class="story-cover wedding-intro ${heading} ${plainCover?'plain-cover':''}">
  ${readonly||window.ivoryPreview?photo:btn(photo,'edit-photo',false,'class="portrait" aria-label="Change our planner photograph"')}
  <div class="cover-caption"><h1>${esc(names()[0])} &amp; ${esc(names()[1])}</h1>
  <p>${days===null?'':dateText(data.date)+' &nbsp;·&nbsp; '}${countdown}</p></div>
 </section>
 <div id="ip-extra" class="insert" hidden></div>
 <div class="story-layout">
 <section class="story-next"><div class="eyebrow">Up next</div><h2>${title}</h2>${detail?`<p>${detail}</p>`:''}<div class="actions">${action}</div>
 ${otherDates?'<div class="actions more-dates">'+otherDates+'</div>':''}</section>
 <section class="plans"><div class="life-row"><h2>At a glance</h2></div>
 <div class="life-grid">${tools}</div></section>
 <section class="life-tasks"><div class="life-row"><h2>Checklist</h2>${btn('See all','tasks',false,'class="text-action"')}</div>
 ${tasks.slice(0,3).map(t=>`<label class="check"><input type="checkbox" data-task="${esc(t.id)}" ${readonly?'disabled':''}><span>${esc(t.title)}</span></label>`).join('')||'<p class="muted">No outstanding tasks.</p>'}
 <div class="story-shortcuts">${btn('See journey','see-journey')}${btn('Calendar','calendar')}${readonly?'':btn('Add something','story-add',false,'class="story-desktop-add"')}${resume&&!finished?btn('Continue · '+esc(resume[1]),recent):''}</div></section>
 </div><section class="chapters"><h2 tabindex="-1">Our wedding journey</h2>${chapterList}</section>
 ${plannerGuide()}${!window.ivoryPreview&&root.querySelector('#planner-install')?'<button type="button" data-install-open>Add planner to home screen</button>':''}</div>`;
}
function markReview(){
 return readonly?'':'<button type="button" data-action="mark-review" class="mark-review">Review timings for Mark</button>';
}
function addSomething(){
 const eligible=data.suppliers.filter(s=>s.booked&&s.total!==null&&s.total>scheduledFor(s));
 const payments=outstanding().map(p=>btn('Record payment · '+esc(supplierName(p))+' · '+esc(p.title)+' · '+money(remaining(p)),'record-payment',false,`data-id="${esc(p.id)}"`)).join('');
 const extras=eligible.map(s=>btn('Add instalment · '+esc(s.name),'add-payment',false,`data-id="${esc(s.id)}"`)).join('');
 open(`<h2 tabindex="-1">What would you like to add?</h2><div class="quick-add actions">${btn('Guest','add-guest')}${btn('Supplier','add-supplier')}${btn('Task','add-task')}${btn('Calendar date','add-event')}${btn('Wedding day timings','day')}</div>
 <details><summary>Payment or instalment</summary><div class="actions">${payments+extras||'<p>Confirm a supplier and enter their price before adding payments.</p>'}${btn('Manage bookings','suppliers')}</div></details>`);
 root.querySelector('#ip-extra h2').focus();
}
function taskRow(t){return `<div class="row"><label class="check"><input type="checkbox" data-task="${t.id}" ${t.done?'checked':''}><span>${esc(t.title)}<small>${esc(t.owner)} · ${t.due?dateText(t.due):'No deadline set'}</small></span></label><div class="actions">${btn('Edit','edit-task',false,`data-id="${t.id}"`)}</div></div>`}
function tasks(){return header('Our checklist','Share the jobs. Add a deadline only when you know it.',btn('Add a task','add-task',true))+`<section class="panel checklist">${data.tasks.length?`<div class="check-progress"><label for="task-progress">${data.tasks.filter(t=>t.done).length} of ${data.tasks.length} complete</label><progress id="task-progress" value="${data.tasks.filter(t=>t.done).length}" max="${data.tasks.length}"></progress></div>`:''}
 ${data.tasks.length?[...data.tasks].sort((a,b)=>Number(a.done)-Number(b.done)||byDeadline(a,b)).map(taskRow).join(''):'<p>No tasks yet. Add your first job.</p>'}</section>`}
function suppliers(){
 const booked=data.suppliers.filter(s=>s.booked).length;
 return header('Our wedding team',data.suppliers.length?booked+' booked · '+(data.suppliers.length-booked)+' under consideration':'Add a supplier to keep their booking and payments together.',readonly?'':btn('Record a booking','start-booking',true)+btn('Add an enquiry','add-supplier'))+`<div class="grid">${data.suppliers.length?data.suppliers.map(s=>`<section class="panel"><div class="eyebrow">${esc(s.category)}</div><h2>${esc(s.name)}</h2><p class="supplier-price">${s.booked?'Booked':'Enquiry / estimate'} · ${s.total===null?'Price not confirmed':money(s.total)}</p>
 ${s.booked&&s.total>0?`<label class="muted">${money(paidFor(s))} paid · ${money(Math.max(0,s.total-paidFor(s)))} still to pay<progress value="${paidFor(s)}" max="${s.total}"></progress></label>`:''}<p class="muted">${s.contact?esc(s.contact):'Contact details not entered'}${s.finish!==null?' · Coverage ends '+clock(s.finish):''}</p>${s.booked&&s.total!==null&&scheduledFor(s)<s.total?`<div class="notice">${money(s.total-scheduledFor(s))} has no payment date yet. Add the remaining instalments.</div>`:''}<div class="actions">${btn('Edit booking','edit-supplier',false,`data-id="${s.id}"`)}${btn('Add instalment','add-payment',true,`data-id="${s.id}"`)}</div><details><summary>Payment schedule</summary>${paymentRows(data.payments.filter(p=>p.supplier===s.id))}</details></section>`).join(''):'<section class="panel full"><h2>No suppliers entered yet</h2><p>Add a venue or supplier you’re considering. You don’t need to know the price yet.</p></section>'}</div>`}
function moneyPage(){
 const t=totals(),difference=data.budget===null?null:Math.round((data.budget-t.booked)*100)/100;
 const balance=Math.max(0,t.booked-t.paid),next=outstanding().slice(0,1);
 const pct=t.booked?Math.min(100,100*t.paid/t.booked):0;
 const amounts=`<div class="money-pair">
    <div><strong>${money(balance)}</strong>Still to pay</div>
    <div class="${difference<0?'danger':''}"><strong>${difference===null?'—':money(Math.abs(difference))}</strong>${difference===null?'No budget set':difference<0?'Over budget':'Unallocated budget'}</div>
   </div>`;
 return header('Our budget',data.budget===null?'Set a budget when you’re ready.':money(data.budget)+' planned for your wedding',readonly?'':btn('Edit budget','edit-budget'))+
 `<div class="grid finances">
  <section class="panel money-hero">
   ${amounts}
   <div class="money-progress">
    <label for="paid-progress">${money(t.paid)} paid of ${money(t.booked)} booked</label>
    <progress id="paid-progress" max="100" value="${pct}"></progress>
    ${t.unknown?`<p class="notice">${t.unknown} booked price${t.unknown===1?' is':'s are'} missing. Totals are incomplete.</p>`:''}
    ${btn('Manage bookings & payments','suppliers',false,'class="text-action"')}
   </div>
  </section>
  <section class="panel next-payment"><h2>Next payment</h2>
   ${next.length?paymentRows(next,!readonly):`<p>${balance?'Add instalments under Suppliers to see when payments are due.':'No outstanding instalments.'}</p>`}
   <p class="muted">Recording a payment updates your planner. No money is transferred.</p>
  </section>
  <section class="panel full"><h2>All instalments</h2>${paymentRows([...data.payments].sort(byDeadline),!readonly)}</section>
  <section class="panel full"><h2>Costs still to check</h2>${data.suppliers.filter(s=>s.total===null||!s.booked).map(s=>`<p>${esc(s.name)} · ${s.total===null?'Unknown price':money(s.total)+' estimate, not booked'}</p>`).join('')||'<p>All entered bookings have prices.</p>'}</section>
 </div>`;
}
function calendarItems(){return [...data.events.map(e=>({...e,source:'event'})),...data.tasks.filter(t=>t.due).map(t=>({id:t.id,title:t.title,date:t.due,kind:'Deadline',done:t.done,source:'task'})),...data.payments.filter(p=>p.due).map(p=>({id:p.id,title:supplierName(p)+' · '+p.title,date:p.due,kind:'Payment',done:!remaining(p),amount:remaining(p),source:'payment'}))]}
function calendar(){const label=new Date(Date.UTC(calYear,calMonth,1)).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}),prefix=calYear+'-'+String(calMonth+1).padStart(2,'0')+'-',offset=(new Date(Date.UTC(calYear,calMonth,1)).getUTCDay()+6)%7,days=new Date(Date.UTC(calYear,calMonth+1,0)).getUTCDate(),events=calendarItems(),visible=events.filter(e=>e.date.startsWith(prefix)).sort((a,b)=>a.date.localeCompare(b.date)),selected=events.filter(e=>e.date===selectedDate);const row=e=>`<div class="row"><div><h3>${esc(e.title)}</h3><p class="muted">${dateText(e.date)} · ${e.kind}${e.kind==='Payment'?' · '+money(e.amount)+' remaining':''} · ${e.done?'Complete':'To do'}</p></div>${btn(e.source==='payment'?'Record payment':'Edit','calendar-edit',false,`data-id="${e.id}" data-source="${e.source}"`)}</div>`;return header('Our calendar','Payments and task deadlines come from your bookings and checklist.',btn('Add a date','add-event',true))+`<div class="grid"><section class="panel"><div class="actions" style="justify-content:space-between">${btn(icon('chevron-left'),'prev-month',false,'aria-label="Previous month"')}<h2>${label}</h2>${btn(icon('chevron-right'),'next-month',false,'aria-label="Next month"')}</div><div class="cal-grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<span class="cal-weekday">${d}</span>`).join('')}${'<span class="cal-empty"></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>{const d=prefix+String(i+1).padStart(2,'0'),ev=events.filter(e=>e.date===d);return `<button type="button" class="cal-day ${ev.length?'has-event':''}" data-date="${d}" ${d===today?'aria-current="date"':''} aria-pressed="${selectedDate===d}" aria-label="${dateText(d)}${ev.length?', '+ev.map(e=>esc(e.title)).join(', '):''}">${i+1}</button>`}).join('')}</div><h3>${dateText(selectedDate)}</h3>${selected.length?selected.map(row).join(''):'<p>Nothing entered for this date.</p>'}</section><section class="panel"><h2>This month</h2>${visible.length?visible.map(row).join(''):'<p>No dates entered this month.</p>'}</section></div>`}
function schedule(){const d=data.day,photoStart=d.ceremony+d.ceremonyMinutes+d.confetti,photoEnd=photoStart+d.groupsMinutes+d.portraits;return [{at:d.ceremony,title:'Ceremony',note:'Check this time with your venue'},{at:d.ceremony+d.ceremonyMinutes,title:'Congratulations & confetti',note:d.confetti+' minutes'},{at:photoStart,title:'Family & wedding-party photographs',note:d.groupsMinutes+' minutes, to agree with your photographer'},{at:photoStart+d.groupsMinutes,title:'Time for the two of us',note:d.portraits+' minutes'},...(d.receptionTravel?[{at:photoEnd,title:'Travel to reception',note:d.receptionTravel+' minutes'+(d.receptionVenue?' · '+d.receptionVenue:'')}]:[]),{at:photoEnd+d.receptionTravel,title:'Time with our guests',note:Math.max(0,d.meal-d.seating-photoEnd-d.receptionTravel)+' minutes before the call to be seated'},{at:d.meal-d.seating,title:'Guests take their seats',note:d.seating+' minutes before the meal'},{at:d.meal,title:'Wedding meal',note:d.mealConfirmed?'Venue time confirmed':'Time still to confirm with the venue'},{at:d.firstDance,title:'First dance',note:'Check with music and photo suppliers'}]}
function day(){
 const d=data.day;
 const free=d.meal-d.seating-d.receptionTravel-d.ceremony-d.ceremonyMinutes-d.confetti-d.groupsMinutes-d.portraits;
 return header('Build our timings',d.venue?esc(d.venue):'Start with your ceremony. You can fill in the rest later.',readonly?'':btn('Edit our timings','edit-day',true))+`
 <section class="day-preview">
 <div class="day-highlights">
 ${[['Ceremony',d.ceremony,'ceremony'],['Meal',d.meal,'meal'],['First dance',d.firstDance,'meal']].map(([label,time,key])=>{
  const copy=`<strong>${clock(time)}</strong><span>${label}</span>`;
  return readonly?`<div>${copy}</div>`:btn(copy,'edit-moment',false,`data-part="${key}" aria-label="Edit ${label} at ${clock(time)}"`)
 }).join('')}
 </div>
 <div class="life-row"><span>${free<0?`${-free} min overlap with seating`:`${free} min with guests`}</span>${btn('Test a delay'+icon('arrow-right'),'test',false,'class="text-action"')}</div>
 </section>
 <div class="day-shortcuts">${btn('View timeline','see-timeline',false,'class="text-action"')}${btn('Review & export','final',false,'class="text-action"')}</div>
 <div class="grid day-plan">${data.day.mornings.map((m,i)=>`<section class="panel"><h2>${esc(names()[i])}’s morning</h2><p>${m.location?esc(m.location):'Location not set'}</p><div class="row"><span>Ready</span><span>${clock(m.ready)}</span></div><div class="row"><span>Loading + travel</span><span>${m.loading+m.travel} minutes</span></div><div class="row"><span>Estimated arrival</span><span>${clock(m.ready+m.loading+m.travel)}</span></div>${readonly?'':btn('Edit morning','edit-moment',false,`data-part="morning${i}"`)}</section>`).join('')}<section class="panel full"><h2 tabindex="-1" id="our-timeline">Our timeline</h2><div class="schedule day-line">${schedule().map(e=>`<time>${clock(e.at)}</time><div class="event"><h3>${e.title}</h3><p class="muted">${esc(e.note)}</p>${readonly?'':btn('Edit','edit-moment',false,`aria-label="Edit ${e.title}" data-part="${e.title==='Ceremony'?'ceremony':e.title==='Travel to reception'?'travel':['Wedding meal','Guests take their seats','First dance','Time with our guests'].includes(e.title)?'meal':'photos'}"`)}</div>`).join('')}</div><div style="margin-top:18px">${btn('Test these timings','test',true)}</div></section></div>${dayJourney('day')}`}
function rehearsal(){
 const slider=(key,label,max)=>`<div class="sim-control">
  <label for="s-${key}"><span>${esc(label)}</span><output id="out-${key}" for="s-${key}">${sim[key]} min</output></label>
  <input id="s-${key}" data-sim="${key}" type="range" min="0" max="${max}" step="5" value="${sim[key]}" aria-valuetext="${sim[key]} minutes">
  <div class="scale" aria-hidden="true"><span>0 min</span><span>${max} min</span></div>
 </div>`;
 return `<section class="rehearsal">
 <div class="life-row">${btn(icon('chevron-left')+'Our day','day',false,'class="text-action"')}${btn('Reset test','reset-sim',false,'class="text-action"')}</div>
 <div class="eyebrow">Timing rehearsal</div><h1>What if we start late?</h1>
 <div id="ip-extra" class="insert" hidden></div>
 <div class="test-layout">
  <section class="test-box">${slider('ceremony','Ceremony delay',45)}<div id="test-answer" role="status" aria-atomic="true"></div></section>
  <section class="test-times"><div id="timing-table"></div>
   <p class="safe-note">${icon('lock-keyhole')} Your saved times haven’t changed.</p>
   ${!data.day.mealConfirmed?'<p class="muted">The meal time still needs confirming.</p>':''}
  </section>
 </div>
 <details class="more-delays" ${sim.a||sim.b||sim.travel||sim.photos?'open':''}>
  <summary>Try another delay ${icon('chevron-down')}</summary>
  <div class="delay-grid">${slider('a',names()[0]+' is ready late',60)}${slider('b',names()[1]+' is ready late',60)}${slider('travel','Both journeys take longer',45)}${slider('photos','Extra photo time',90)}</div>
  <p class="muted">Delays add together. Change the ceremony slider separately if the start moves.</p>
 </details>
 <section class="test-details"><h2>What changes</h2><div id="ip-results"></div>
 <p class="muted">Travel uses your estimates. Check any changes with your registrar, venue and suppliers.</p>
 ${readonly?'':btn('Add a task to check these timings','scenario-task')}</section>
 ${dayJourney('test')}</section>`
}
function compareTest(d,actual,end,available){
 const plannedEnd=d.ceremony+d.ceremonyMinutes+d.confetti+d.groupsMinutes+d.portraits;
 const planned=Math.max(0,d.meal-d.seating-plannedEnd-d.receptionTravel);
 const lost=planned-Math.max(0,available);
 const unit=n=>n===1?'minute':'minutes';
 const note=available<0?'Overlaps seating by '+(-available)+' '+unit(-available):
   lost?lost+' '+unit(lost)+' less than planned':'As planned';
 const answer=main.querySelector('#test-answer');
 answer.classList.toggle('overlap',available<0);
 answer.innerHTML=`<strong>${Math.max(0,available)}</strong><span>${unit(available)} with guests</span><small>${note}</small>`;
 const row=(title,a,b)=>`<tr><th scope="row">${title}</th><td>${clock(a)}</td><td>${a!==b?'<strong>'+clock(b)+'</strong>':clock(b)}</td></tr>`;
 main.querySelector('#timing-table').innerHTML=`<table aria-label="Comparison with saved timings">
   <thead><tr><th scope="col">Your day</th><th scope="col">Planned</th><th scope="col">Test</th></tr></thead>
   <tbody>${row('Ceremony',d.ceremony,actual)}${row('Photos finish',plannedEnd,end)}${row('Wedding meal',d.meal,d.meal)}</tbody></table>`;
}
function calc(){const out=root.querySelector('#ip-results');if(!out)return;const d=data.day,arr=d.mornings.map((m,i)=>m.ready+m.loading+m.travel+sim[i?'b':'a']+sim.travel),actual=d.ceremony+sim.ceremony,start=actual+d.ceremonyMinutes+d.confetti,end=start+d.groupsMinutes+d.portraits+sim.photos,arrivalReception=end+d.receptionTravel,seat=d.meal-d.seating;
compareTest(d,actual,end,seat-arrivalReception);
let html=arr.map((t,i)=>`<div class="result ${t>actual?'warn':''}"><h3>${esc(names()[i])}: arrival ${clock(t)}</h3><p>${t>actual?(t-actual)+' minutes after the tested ceremony start.':(actual-t)+' minutes before the tested ceremony start.'}</p></div>`).join('');html+=`<div class="result ${arrivalReception>seat?'warn':''}"><h3>Photographs finish at ${clock(end)}</h3><p>${arrivalReception>seat?'After reception travel, this overlaps the call to be seated by '+(arrivalReception-seat)+' minutes.':(seat-arrivalReception)+' minutes remain for time with guests after reception travel and before seating.'} Meal stays at ${clock(d.meal)}${d.mealConfirmed?'':' (not yet confirmed)'}.</p></div>`;if(sim.ceremony)html+=`<div class="result warn"><h3>Ceremony booking stays at ${clock(d.ceremony)}</h3><p>You are testing an actual start at ${clock(actual)}. The booking has not moved.</p></div>`;const mins=data.groups.reduce((n,g)=>n+g.minutes,0);if(mins>d.groupsMinutes)html+=`<div class="result warn"><h3>Photo groups need checking</h3><p>Your group estimates total ${mins} minutes, against a ${d.groupsMinutes}-minute allowance. These are editable estimates for your photographer to confirm.</p></div>`;if(d.lightEnd!==null&&end>d.lightEnd)html+=`<div class="result warn"><h3>Outdoor light window</h3><p>Photographs finish after the ${clock(d.lightEnd)} cutoff you entered. This is not a weather or sunset prediction.</p></div>`;for(const s of data.suppliers.filter(s=>s.finish!==null&&s.booked)){if(s.finish<d.firstDance)html+=`<div class="result warn"><h3>${esc(s.name)} finishes at ${clock(s.finish)}</h3><p>The first dance is at ${clock(d.firstDance)}. Check whether this supplier needs to stay for it.</p></div>`;}out.innerHTML=html}
function guestRows(list){
 if(!list.length)return data.guests.length?'<p>No guests match these filters. Try another name or clear the filters.</p>':'<p>Add each guest separately, even when they share an invitation.</p>';
 return list.map(g=>{
  const initials=g.name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase();
  const ref=`data-id="${esc(g.id)}"`;
  const status=g.rsvp==='Waiting'?'Awaiting reply':g.rsvp;
  return `<details class="guest-entry" ${list.length===1?'open':''}>
    <summary><span class="monogram" aria-hidden="true">${esc(initials)}</span>
    <span><strong>${esc(g.name)}</strong><small>${esc(g.attendance)} guest${g.household?' · '+esc(g.household):''}</small></span>
    <span class="reply-state">${esc(g.rsvp)}</span>${icon('chevron-down')}</summary>
    <div class="guest-actions">
     <p>${icon(g.rsvp==='Accepted'?'circle-check':'clock')}${status}</p>
     ${!readonly?btn('Update reply','quick-reply',true,ref)+btn(icon('link')+'Copy RSVP link','guest-link',false,ref+' class="text-action"'):''}
     <div class="guest-detail"><small>Meal · ${esc(g.meal)||'To confirm'}<br>Dietary needs · ${esc(g.diet)||'To confirm'}${g.table?'<br>Table · '+esc(g.table):''}</small>
     ${!readonly?btn(icon('pencil')+'Edit guest','edit-guest',false,ref+' class="text-action"'):''}</div>
    </div>
   </details>`;
 }).join('');
}
function filteredGuests(){return ivoryJourney.filterGuests(data.guests,guestQuery,guestRsvp,guestAttendance)}
function guestList(){
 const list=filteredGuests(),counts={Accepted:0,Waiting:0,Declined:0};
 for(const guest of data.guests)counts[guest.rsvp]++;
 const statuses=['','Accepted','Waiting'];
 if(counts.Declined||guestRsvp==='Declined')statuses.push('Declined');
 const chips=statuses.map(key=>btn((key||'All')+' '+(key?counts[key]:data.guests.length),'filter-replies',false,`data-reply="${key}" aria-pressed="${key===guestRsvp}"`)).join('');
 const filtersOpen=guestAttendance||guestQuery;
 return `<section class="people">
  <div class="guest-search"><label>${icon('search')}<input type="search" id="f-guestSearch" aria-label="Find a guest or household" placeholder="Find a guest" autocomplete="off" value="${esc(guestQuery)}"></label>
   ${btn(icon('sliders-horizontal'),'toggle-filters',false,`aria-label="More guest filters" aria-expanded="${!!filtersOpen}" aria-controls="guest-more"`)}
  </div>
  <div class="guest-filters" id="guest-more" ${filtersOpen?'':'hidden'}>
   ${select('Reply','guestRsvp',[['','All replies'],['Accepted','Accepted'],['Waiting','Waiting'],['Declined','Declined']],guestRsvp)}
   ${select('Invitation','guestAttendance',[['','Day and evening'],['Day','Day'],['Evening','Evening']],guestAttendance)}
  </div>
  <div class="reply-chips" role="group" aria-label="Filter by reply">${chips}</div>
  <div class="result-line"><span id="guest-results-count" role="status">Showing ${list.length} of ${data.guests.length} guests</span>
   ${btn('Clear filters','clear-guest-filters',false,'class="text-action"'+(guestQuery||guestRsvp||guestAttendance?'':' hidden'))}</div>
  <div id="guest-results">${guestRows(list)}</div>
  <div class="guest-tools">
   ${window.ivoryPreview?'':`<a href="/hub#seating">${icon('table')}Arrange our tables ${icon('chevron-right')}</a>`}
   ${readonly?'':btn('Paste a list of guests','paste-guests')}
   ${btn('Venue handover','venue-export')}
  </div><p class="muted">The venue handover uses your full guest list, regardless of these filters.</p>
 </section>`
}
function updateGuestResults(){
 const list=filteredGuests(),results=root.querySelector('#guest-results');if(!results)return;
 results.innerHTML=guestRows(list);
 main.querySelectorAll('[data-reply]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.reply===guestRsvp)));
 main.querySelector('[data-action=clear-guest-filters]').hidden=!(guestQuery||guestRsvp||guestAttendance);
 main.querySelector('#guest-results-count').textContent=`Showing ${list.length} of ${data.guests.length} guests`;
}
function guestPage(){
 const add=mode==='guests';
 return header('Guests','',readonly?'':btn(icon('plus')+(add?'Add a guest':'Add a photo group'),add?'add-guest':'add-group',false,'class="text-action"'))+
 `<div class="tabs guest-tabs">${btn('Guest list','guest-tab',false,`aria-pressed="${add}"`)}${btn('Photo groups','group-tab',false,`aria-pressed="${!add}"`)}</div>`+(add?guestList():`<div class="grid"><section class="panel full"><h2>Groups that suit your families</h2>${data.groups.map(g=>`<div class="row"><div><h3>${esc(g.title)}</h3><p class="muted">${g.minutes} minutes estimated</p></div>${btn('Edit','edit-group',false,`data-id="${g.id}"`)}</div>`).join('')||'<p>Add each photograph you want. Include individual parents, relatives and wedding-party combinations that matter to you.</p>'}<p class="muted" style="margin-top:16px">${data.groups.reduce((n,g)=>n+g.minutes,0)} minutes estimated. The day currently allows ${data.day.groupsMinutes}. Your photographer confirms the final order and timing.</p></section><section class="panel full"><h2>Private family note</h2><p>${data.notes?esc(data.notes):'No note entered.'}</p><span class="tag">${data.noteScope==='Photographer handover'?'Included only in photographer handover':'Couple only'}</span><div style="margin-top:16px">${btn('Edit note & visibility','edit-note')}</div></section></div>`)+guestJourney()}
function finalPage(){return header(data.stage==='finished'?'After our wedding':'Review & export','Check the final details and keep or export a copy. Use Share our day for private links and day packs.')+dayJourney('final')+`<div class="grid"><section class="panel"><h2>Check before sharing</h2><ul class="text-list"><li>${data.date?'Wedding date entered':'Wedding date still needed'}</li><li>${data.day.mealConfirmed?'Meal time confirmed':'Meal time needs venue confirmation'}</li><li>${data.suppliers.filter(s=>!s.contact).length} supplier contacts still missing</li><li>${data.guests.filter(g=>g.rsvp==='Waiting').length} guests awaiting a reply</li><li>${outstanding().length} unpaid instalments entered</li></ul><div class="actions">${btn('Wedding-party version','party-export',true)}${btn('Photographer version','photo-export')}${btn('Venue guest list','venue-export')}</div></section><section class="panel"><h2>Keep your own copy</h2><p>Your full export includes bookings, payment records and private notes. Keep it for yourselves.</p>${btn('Open full export','full-export')}</section><section class="panel full"><h2>${data.stage==='finished'?'Planning is finished':'When the wedding is over'}</h2><p>Pause planning reminders, keep unpaid balances visible and save your own copy. Nothing is deleted automatically.</p>${btn(data.stage==='finished'?'Resume planning':'Mark wedding complete',data.stage==='finished'?'resume':'finish')}<p class="hint">Editing access ends on ${dateText(server.access_until)}. You can view and export your plan after editing access ends.</p></section></div>`}
function account(){return header('Our settings','Your details, partner invitation and reminder preferences.',btn('Edit wedding details','edit-details',true))+`<div class="grid"><section class="panel"><h2>Our details</h2><p>${esc(couple())}<br>${dateText(data.date)}<br>${data.budget===null?'Budget not decided':money(data.budget)+' budget'}</p><p>${data.priorities.length?data.priorities.map(esc).join(' · '):'Priorities not selected'}</p></section><section class="panel"><h2>Invite your partner</h2><p>${data.invite.email?esc(data.invite.email):'No invitation entered'}</p><span class="tag">${esc(data.invite.status)}</span><p class="hint">Your partner receives an invitation link, uses their own password and shares this wedding.</p><div class="actions">${btn('Invite partner','invite')}${data.invite.email&&data.invite.status!=='Accepted'?btn('Cancel pending invitation','cancel-invite'):''}</div></section><section class="panel"><h2>Reminders</h2>${check('Weekly planning round-up','weekly',data.reminders.weekly)}${check('Payment reminders, seven days and one day before','paymentReminders',data.reminders.payments)}<p class="muted">Preferences save here. Your administrator can check email delivery.${data.stage==='finished'?' Planning reminders are paused after completion.':''}</p>${btn('Save preferences','save-reminders')}</section><section class="panel"><h2>Account access</h2><p>Editing access ${readonly?'ended':'is available until'} ${dateText(server.access_until)}. You can still view and export your plans after that date.</p><p>Both partners use separate sign-ins and recovery email addresses.</p><p class="muted">Use account recovery if you forget your password.</p><div class="actions"><a class="button" href="/recover">Account recovery</a>${btn("Sign out other devices","revoke-sessions")}${btn("Ask for help","support-grant")}${btn("Revoke support access","support-revoke")}</div></section><section class="panel"><h2>Saved changes</h2><p>Use each form’s Save button. All changes saved confirms your plan is stored for both partners. If saving fails, follow the recovery options above before reloading.</p>${btn('Undo last change','undo')}${btn('Our wedding journey','home')}${btn('Checklist','tasks')}</section></div>`}
function supplierForm(s={id:'',name:'',category:'',total:null,booked:false,contact:'',finish:null}){open(`<h2>${s.id?'Edit booking':'Add a supplier'}</h2><div class="fields">${field('Business name','supplierName',s.name,'text','maxlength="100"')}${field('Type of supplier','category',s.category,'text','maxlength="60"')}</div>${s.id?'<div class="fields">':'<details><summary>Price and contact details (optional)</summary><div class="fields">'}${field('Total price (£), leave blank if unknown','total',s.total??'','number','min="0" step="0.01"')}${field('Contact email or phone','contact',s.contact,'text','maxlength="160"')}${field('Coverage finish, if relevant','finish',s.finish===null?'':clock(s.finish),'time')}</div>${s.id?'':'</details>'}${check('Booking confirmed','booked',s.booked)}<p class="muted">Instalments and reminders use this booking. Changing a price below recorded payments is blocked.</p>${btn('Save booking','save-supplier',true,`data-id="${s.id}"`)}${s.id?btn('Remove booking','remove-supplier',false,`data-id="${s.id}"`):''}`)}
function paymentForm(p){open(`<h2>${p.id?'Edit instalment':'Add an instalment'}</h2><p>${esc(supplierName(p))}</p>${field('Instalment name','paymentTitle',p.title||'','text','maxlength="80"')}${field('Amount (£)','amount',p.amount??'','number','min="0.01" step="0.01"')}${field('Due date, if confirmed','due',p.due||'','date')}<p class="muted">Record what you’ve paid separately. A missing due date stays clearly marked.</p>${btn('Save instalment','save-payment',true,`data-id="${p.id||''}" data-supplier="${p.supplier}"`)}${p.id?btn('Remove instalment','remove-payment',false,`data-id="${p.id}"`):''}`)}
function recordForm(p){open(`<h2>Record a payment</h2><p>${esc(supplierName(p))} · ${esc(p.title)} · ${money(p.amount)} instalment</p>${field('Total paid towards this instalment (£)','paid',p.paid,'number',`min="0" max="${p.amount}" step="0.01"`)}${field('Latest payment date','paidDate',p.paidDate||today,'date')}<p class="muted">Enter the cumulative amount, including earlier partial payments. Setting it back to £0 undoes the paid record. No money is transferred.</p>${btn('Save payment record','save-record',true,`data-id="${p.id}"`)}`)}
function taskForm(t={id:'',title:'',owner:'Together',due:'',done:false}){open(`<h2>${t.id?'Edit task':'Add a task'}</h2>${field('What needs doing?','taskTitle',t.title,'text','maxlength="150"')}${select('Who will do it?','owner',['Together',...names()].map(n=>[n,n]),t.owner)}${field('Deadline, if known','taskDue',t.due,'date')}${check('Already done','taskDone',t.done)}${btn('Save task','save-task',true,`data-id="${t.id}"`)}${t.id?btn('Remove task','remove-task',false,`data-id="${t.id}"`):''}`)}
function pastedGuestNames(raw){
 return raw.split(/\r\n|\n|\r/).map(line=>line.trim()).filter(Boolean);
}
function pasteGuestsForm(){
 open(`<h2>Paste a list of guests</h2><p>Copy the name column from your spreadsheet, or paste from your notes. Put one full name on each line, without a heading. Add up to 200 at a time.</p><label class="field"><span>Guest names</span><textarea id="f-pastedGuests" rows="8" maxlength="24000"></textarea></label>${select('Invitation for these guests','pasteAttendance',[['Day','Day'],['Evening','Evening']],'Day')}${btn('Review names','review-pasted-guests',true)}<div id="paste-guest-review" aria-live="polite"></div>`);
}
function guestForm(g={id:'',name:'',household:'',attendance:'Day',rsvp:'Waiting',meal:'',diet:'',access:'',table:''},previous=''){open(`${previous?'<p role="status">'+esc(previous)+' added.</p>':''}<h2>${g.id?'Edit guest':'Add one guest'}</h2><div class="fields">${field('Guest name','guestName',g.name,'text','maxlength="100"')}${select('Invitation','attendance',[['Day','Day'],['Evening','Evening']],g.attendance)}</div><details ${g.id?'open':''}><summary>Reply, household, meal and table</summary><div class="fields">${field('Invitation household (optional)','household',g.household,'text','maxlength="100"')}${select('Reply','rsvp',[['Waiting','Waiting'],['Accepted','Accepted'],['Declined','Declined']],g.rsvp)}${field('Meal choice','meal',g.meal,'text','maxlength="100"')}${field('Dietary needs; write None if confirmed','diet',g.diet,'text','maxlength="160"')}${field('Access arrangements for venue','access',g.access,'text','maxlength="160"')}${field('Table assignment','table',g.table,'text','maxlength="60"')}</div></details><div class="actions">${g.id?'':btn('Save & add another','guest-again')}${btn('Save guest','save-guest',true,`data-id="${g.id}"`)}${g.id?btn('Remove guest','remove-guest',false,`data-id="${g.id}"`):''}</div>`)}
function groupForm(g={id:'',title:'',minutes:2}){open(`<h2>${g.id?'Edit photograph':'Add a photograph group'}</h2>${field('Who is in the photograph?','groupTitle',g.title,'text','maxlength="160"')}${field('Estimated minutes, to confirm with photographer','groupMinutes',g.minutes,'number','min="1" max="60"')}${btn('Save group','save-group',true,`data-id="${g.id}"`)}${g.id?btn('Remove group','remove-group',false,`data-id="${g.id}"`):''}`)}
function eventForm(e={id:'',title:'',date:selectedDate,kind:'Appointment',done:false}){open(`<h2>${e.id?'Edit date':'Add an appointment or deadline'}</h2>${field('Title','eventTitle',e.title,'text','maxlength="150"')}${field('Date','eventDate',e.date,'date')}${select('Type','kind',[['Appointment','Appointment'],['Deadline','Deadline']],e.kind)}${check('Completed','eventDone',e.done)}<p class="muted">Add payment dates through the supplier’s instalments to keep the budget connected.</p>${btn('Save date','save-event',true,`data-id="${e.id}"`)}${e.id?btn('Remove date','remove-event',false,`data-id="${e.id}"`):''}`)}
function dayForm(part='ceremony'){
 const d=data.day;
 const section=(key,title,content)=>`<details class="moment" ${part===key?'open':''}><summary>${title}</summary><div class="fields">${content}</div></details>`;
 open(`<h2>Our wedding day</h2><p>Fill in what you know. Leave the example times in place for now if you’re unsure.</p>
${section('ceremony','The ceremony',`${field('Ceremony venue','venue',d.venue,'text','maxlength="120"')}${field('Ceremony time','ceremony',clock(d.ceremony),'time')}${field('Ceremony duration (minutes)','ceremonyMinutes',d.ceremonyMinutes,'number','min="1" max="180"')}`)}
${section('photos','Confetti and photographs',`${field('Confetti / congratulations (minutes)','confetti',d.confetti,'number','min="0" max="120"')}${field('Family photos (minutes)','groupAllowance',d.groupsMinutes,'number','min="0" max="180"')}${field('Couple portraits (minutes)','portraits',d.portraits,'number','min="0" max="180"')}${field('Outdoor light cutoff, if checked','lightEnd',d.lightEnd===null?'':clock(d.lightEnd),'time')}`)}
${section('travel','Getting to the reception',`${field('Reception venue, if different','receptionVenue',d.receptionVenue,'text','maxlength="120"')}${field('Travel from photographs to reception (minutes)','receptionTravel',d.receptionTravel,'number','min="0" max="600"')}`)}
${section('meal','The meal and first dance',`${field('Meal time','mealTime',clock(d.meal),'time')}${check('Meal time confirmed with venue','mealConfirmed',d.mealConfirmed)}${field('Time to seat guests (minutes)','seating',d.seating,'number','min="0" max="60"')}${field('First dance','firstDance',clock(d.firstDance),'time')}`)}
${d.mornings.map((m,i)=>section('morning'+i,esc(names()[i])+'’s morning',`${field('Getting-ready location','location'+i,m.location,'text','maxlength="100"')}${field('Ready time','ready'+i,clock(m.ready),'time')}${field('Loading time (minutes)','loading'+i,m.loading,'number','min="0" max="120"')}${field('Travel to ceremony (minutes)','travel'+i,m.travel,'number','min="0" max="600"')}`)).join('')}
 ${btn('Save timings','save-day',true)}`);
 root.querySelector('details.moment[open]')?.scrollIntoView({block:'nearest'});
}
function detailsForm(){open(`<h2>Our details</h2><div class="fields">${field('Your name','nameA',data.names[0],'text','maxlength="60"')}${field('Partner’s name','nameB',data.names[1],'text','maxlength="60"')}${field('Wedding date, if decided','weddingDate',data.date,'date')}${field('Budget, if decided (£)','budget',data.budget??'','number','min="1" step="0.01"')}${field('Wedding timezone','timezone',data.timezone||'Europe/London')}</div>${['Time with guests','Relaxed photographs','Great food','A proper party','A quiet moment together'].map((p,i)=>check(p,'priority'+i,data.priorities.includes(p))).join('')}${btn('Save details','save-details',true)}`)}
function exportPlan(scope){let text=couple()+'\n'+dateText(data.date)+'\n\n';if(scope!=='venue')text+=schedule().map(e=>clock(e.at)+' '+e.title+' — '+e.note).join('\n');if(scope==='party')text+='\n\nPrivate notes, payments and supplier details excluded.';if(scope==='photo'){text+='\n\nPHOTO GROUPS\n'+data.groups.map(g=>g.title+' — '+g.minutes+' min estimated').join('\n');if(data.noteScope==='Photographer handover'&&data.notes)text+='\n\nNOTE FOR PHOTOGRAPHER\n'+data.notes;}if(scope==='venue'||scope==='full'){text+='\n\nACCEPTED GUESTS\n'+data.guests.filter(g=>g.rsvp==='Accepted').map(g=>[g.name,g.attendance,'Meal: '+(g.meal||'TO CONFIRM'),'Diet: '+(g.diet||'TO CONFIRM'),'Access: '+(g.access||'None noted'),'Table: '+(g.table||'TO CONFIRM')].join(' | ')).join('\n');}if(scope==='full'){text+='\n\nSUPPLIERS\n'+data.suppliers.map(s=>s.name+' | '+(s.total===null?'PRICE UNKNOWN':money(s.total))+' | '+s.contact).join('\n')+'\n\nPAYMENTS\n'+data.payments.map(p=>supplierName(p)+' '+p.title+' | '+money(p.amount)+' | Paid '+money(p.paid)+' | Due '+(p.due||'NOT SET')).join('\n')+'\n\nPRIVATE NOTE\n'+data.notes+'\n\nFULL DATA BACKUP\n'+JSON.stringify(data,null,2);}open(`<h2>${scope==='full'?'Your private full export':scope==='venue'?'Venue guest list':scope==='photo'?'Photographer handover':'Wedding-party plan'}</h2><p>Review this before copying or sharing it. This does not send it to anyone. Copy the text into your own message or document.</p><label class="field"><span>Copy-ready text (select and copy to keep a file)</span><textarea rows="12" readonly>${esc(text)}</textarea></label>`)}
function render(){
 const badge=root.querySelector('.planner-menu-toggle .initials');
 if(badge)badge.textContent=data.names.map(n=>Array.from(n.trim())[0]||'').join('').toUpperCase();
 status.setAttribute('role','status');status.textContent='';const setupPage=page==='welcome'||page==='setup';root.querySelector('.shell').style.display=setupPage?'block':'';nav.style.display=setupPage?'none':'';nav.innerHTML=setupPage?'':navs.map(([p,t,ic])=>`<button type="button" data-page="${p}" class="${p===page?'active ':''}cursor-interaction" ${p===page?'aria-current="page"':''}>${icon(ic)}${t}</button>`).join('');root.querySelector('.mobile-menu').textContent='Menu · '+(navs.find(n=>n[0]===page)?.[1]||'Getting started');root.querySelector('.mobile-menu').hidden=setupPage;main.innerHTML=({welcome,setup,home,day,test:rehearsal,calendar,money:moneyPage,suppliers,guests:guestPage,tasks,final:finalPage,account}[page])();if(page==='test')calc();updateSaveIndicator();root.dispatchEvent(new CustomEvent('ivory:page',{detail:{page,setup:setupPage}}));if(!setupPage&&!window.ivoryPreview)history.replaceState(null,'','#'+page);}
function upsert(list,obj){const i=list.findIndex(x=>x.id===obj.id);if(i<0)list.push(obj);else list[i]=obj}
function finiteAmount(raw){const n=Number(raw);return raw!==''&&Number.isFinite(n)&&n>=0&&n<=10000000&&Math.abs(Math.round(n*100)-n*100)<0.00001}
function removeEntity(type,entity){open(`<h2>Remove this ${type}?</h2><p>${esc(entity.title||entity.name)}</p><p>Related payments or deadlines will be removed too. You can undo the last change.</p>${btn('Remove','confirm-remove',true,`data-type="${type}" data-id="${entity.id}"`)}`)}
root.addEventListener('click',async e=>{
if(photoBusy){e.preventDefault();return}
if(e.target.closest('[data-open-add]')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){
 e.preventDefault();
 if(!readonly&&navigate('home'))addSomething();
 return;
}
 const b=e.target.closest('button');if(!b)return;const a=b.dataset.action;
 if(!['save-invite','cancel-invite','support-grant','support-revoke','revoke-sessions'].includes(a))return;
 e.stopImmediatePropagation();
 try{
  await saveQueue;if(saveFailed)throw Error('Resolve the save error first.');
  if(a==='revoke-sessions')await ivory.api('/api/sessions/revoke-others',{method:'POST',body:{}});
  if(a==='save-invite')await ivory.api('/api/partner/invite',{method:'POST',body:{email:val('inviteEmail')}});
  if(a==='cancel-invite')await ivory.api('/api/partner/cancel',{method:'POST',body:{}});
  if(a==='support-grant'){const reason=prompt('What would you like help with? This grants 30 minutes of read-only access to suppliers and payments.');if(!reason)return;await ivory.api('/api/support',{method:'POST',body:{reason}})}
  if(a==='support-revoke')await ivory.api('/api/support',{method:'POST',body:{revoke:true}});
  const fresh=await ivory.api('/api/state');data=fresh.state;revision=fresh.revision;acknowledged=ivoryMerge.clone(data);intentShadow=ivoryMerge.clone(data);draftDirty=false;render();status.textContent=a==='save-invite'?'Partner invitation queued.':a==='cancel-invite'?'Pending invitation cancelled.':a==='support-grant'?'30-minute support permission granted.':a==='revoke-sessions'?'Other sign-in sessions revoked.':'Support access revoked.';
 }catch(err){error(err.message)}
},true);
window.addEventListener('beforeunload',e=>{if(photoBusy||pendingSaves>0||saveFailed||draftDirty){e.preventDefault();e.returnValue=''}});
document.getElementById('buy-access').addEventListener('click',async()=>{try{await saveQueue;if(saveFailed)throw Error('Resolve the save error before opening checkout.');const info=await ivory.api('/api/billing');if(info.already_active){location.assign('/upgrade');return}if(!info.enabled&&!info.payment_request&&!info.paypal_request)throw Error('Checkout is not open. Ask Ivory Digital for access.');if(['paypalme','bank'].includes(info.provider)||info.payment_request||info.paypal_request){location.assign('/upgrade');return}if(!confirm('Pay £'+(info.price_pence/100).toFixed(2)+' once for both partners. Access until '+info.access_until+'. Refund terms: '+info.refund_terms))return;const result=await ivory.api('/api/checkout',{method:'POST',body:{}});location.assign(result.url)}catch(e){error(e.message)}});
root.addEventListener('input',e=>{if(e.target.id==='f-guestSearch'){guestQuery=e.target.value;updateGuestResults();return}if(e.target.type!=='range'&&(e.target.closest('#ip-extra')||page==='setup'))draftDirty=true;updateSaveIndicator();if(e.target.dataset.sim){sim[e.target.dataset.sim]=Number(e.target.value);root.querySelector('#out-'+e.target.dataset.sim).textContent=e.target.value+' min';e.target.setAttribute('aria-valuetext',e.target.value+' minutes');calc()}});
root.addEventListener('change',e=>{
 if(e.target.id!=='planner-photo')return;
 const input=e.target,file=input.files[0],preview=main.querySelector('.photo-fields img');
 const note=main.querySelector('.photo-feedback');
 note.textContent='';preview.src=picture();
 input.classList.toggle('chosen',!!file);
 if(!file){draftDirty=false;updateSaveIndicator();return}
 if(file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type)){
  note.textContent='Choose a JPEG, PNG or WebP up to 10 MB, or clear this choice.';
  return;
 }
 const reader=new FileReader();
 reader.onload=()=>{if(input.files[0]===file)preview.src=reader.result};
 reader.readAsDataURL(file);
});
root.addEventListener('change',e=>{if(['f-guestRsvp','f-guestAttendance'].includes(e.target.id)){guestRsvp=val('guestRsvp');guestAttendance=val('guestAttendance');updateGuestResults();return}if(e.target.id==='planner-photo'){draftDirty=!!e.target.files.length;updateSaveIndicator();return}if(e.target.closest('#ip-extra')||['f-weekly','f-paymentReminders'].includes(e.target.id))draftDirty=true;updateSaveIndicator();if(e.target.dataset.task){if(draftDirty&&!confirm('Discard your unfinished changes?')){e.target.checked=!e.target.checked;return}mutate(()=>{data.tasks.find(t=>t.id===e.target.dataset.task).done=e.target.checked},'Checklist updated.')}});
root.addEventListener('click',async e=>{
if(photoBusy){e.preventDefault();return}
if(e.target.closest('[data-open-add]')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){
 e.preventDefault();
 if(!readonly&&navigate('home'))addSomething();
 return;
}
const b=e.target.closest('button');if(!b)return;const a=b.dataset.action,k=b.dataset.id;
if(a==='see-timeline'){
 const heading=main.querySelector('#our-timeline');heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});return;
}
if(a==='see-journey'){
 const heading=main.querySelector('.chapters h2');
 heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});return;
}
if(a==='edit-photo'&&!readonly){open('<h2>Our photograph</h2>'+photoFields()+btn('Save photo','photo-save',true)+
  btn(plainCover?'Show photo on this device':'Use just names and date on this device','toggle-cover',false,'class="text-action"'));return}
if(a==='toggle-cover'&&!readonly){
 if(draftDirty&&!confirm('Discard the selected file and change the cover on this device?'))return;
 draftDirty=false;rememberCover(!plainCover);render();
 status.textContent=plainCover?'This device now shows just your names and date. Tap the cover to show your photo again.':'Your photo is visible again.';
 return;
}
if(a==='photo-clear'){
 const picker=main.querySelector('#planner-photo');
 picker.value='';picker.classList.remove('chosen');
 main.querySelector('.photo-fields img').src=picture();
 main.querySelector('.photo-feedback').textContent='';
 draftDirty=false;updateSaveIndicator();return;
}
if(a==='photo-save'||a==='photo-remove'){
 if(a==='photo-save'&&!main.querySelector('#planner-photo').files.length){
  main.querySelector('.photo-feedback').textContent='Choose a photo before saving.';return
 }
 if(await changePhoto(a==='photo-remove')){
  render();status.textContent=a==='photo-save'?'Your planner photo is saved.':'Your planner photo was removed.';
 }
 return;
}
if(a==='story-add'){if(!readonly&&navigate('home'))addSomething();return}
if(a==='mark-review'){root.querySelector('#couple-booking-tools button')?.click();return}
if(a==='story-groups'||a==='story-waiting'){
 if(navigate('guests')){
  mode=a==='story-groups'?'groups':'guests';guestRsvp=a==='story-waiting'?'Waiting':'';guestQuery=guestAttendance='';render();
  root.querySelector('.page-content').scrollTo({top:0,behavior:'instant'});window.scrollTo({top:0,behavior:'instant'});
 }
 return;
}
if(b.closest('.quick-add')||(b.closest('.next-step')&&a==='add-supplier')){if(draftDirty&&!confirm('Replace this unfinished form? Your typed changes have not been saved.'))return;draftDirty=false;}if(b.dataset.page){navigate(b.dataset.page);return}if(b.dataset.date){if(draftDirty&&!confirm('Discard your unfinished changes?'))return;draftDirty=false;selectedDate=b.dataset.date;render();return}if(!a)return;
if(a==='recover-download'){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='our-wedding-unsaved.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}if(a==='recover-retry'){try{await retryUnsavedSave()}catch(e){error(e.message)}return}if(a==='recover-reload'){if(!confirm('Reload the latest saved plan? Download your unsaved copy first if you want to keep it.'))return;saveFailed=false;draftDirty=false;location.reload();return}if(a==='menu'){nav.classList.toggle('menu-open');b.setAttribute('aria-expanded',nav.classList.contains('menu-open'));return}
if(a==='theme'){data.theme=root.classList.contains('dark')?'light':'dark';root.classList.toggle('dark');b.textContent=root.classList.contains('dark')?'Light mode':'Dark mode';save();return}
if(a==='start-guests'){
 if(navigate('guests')&&!readonly&&!data.guests.length)guestForm();
 return;
}
if(a==='start-booking'){
 if(readonly||!navigate('suppliers'))return;
 const placeholder=data.suppliers.find(s=>s.booked&&/— details to add$/.test(s.name));
 if(placeholder)supplierForm(placeholder);
 else supplierForm({id:'',name:'',category:'',total:null,booked:true,contact:'',finish:null});
 return;
}
if(a==='welcome'){navigate('welcome');return}
if(a==='start'){navigate('setup');return}
if(['setup-next','setup-skip','setup-back'].includes(a)){await advanceSetup(a);return}
if(navs.some(n=>n[0]===a)){navigate(a);return}if(a==='cancel'){if(draftDirty&&!confirm('Discard the changes in this form?'))return;draftDirty=false;root.querySelector('#ip-extra').hidden=true;updateSaveIndicator();return}
if(a==='undo'){if(!undoState)return error('There is no change to undo in this session.');try{data=ivoryMerge.merge(undoState.after,undoState.before,data)}catch(e){return error('That change now conflicts with your partner’s edits. It was not undone.')}undoState=null;draftDirty=false;save('Last change undone.');render();return}
if(a==='add-supplier'){supplierForm();return}if(a==='edit-supplier'){supplierForm(data.suppliers.find(s=>s.id===k));return}
if(a==='save-supplier'){const total=val('total'),existing=data.suppliers.find(s=>s.id===k);if(!val('supplierName').trim())return error('Enter the supplier’s name.');if(existing&&paidFor(existing)>0&&!checked('booked'))return error('A booking with recorded payments must stay confirmed.');if(total!==''&&!finiteAmount(total))return error('Enter a valid price or leave it blank.');if(existing&&((total===''&&paidFor(existing)>0)||(total!==''&&Number(total)<Math.max(paidFor(existing),scheduledFor(existing)))))return error('The total cannot be below your payment schedule. Edit the instalments first.');mutate(()=>upsert(data.suppliers,{id:k||id(),name:val('supplierName').trim(),category:val('category').trim()||'Other',total:total===''?null:Number(total),booked:checked('booked'),contact:val('contact').trim(),finish:minutes(val('finish'))}),'Supplier saved. Budget and payment links updated.','suppliers');return}
if(a==='add-payment'){const s=data.suppliers.find(s=>s.id===k);if(!s.booked||s.total===null)return error('Confirm this booking and its total before adding instalments.');paymentForm({supplier:k,amount:Math.max(0,s.total-scheduledFor(s))});return}
if(a==='edit-payment'){paymentForm(data.payments.find(p=>p.id===k));return}if(a==='record-payment'){recordForm(data.payments.find(p=>p.id===k));return}
if(a==='save-payment'){const old=data.payments.find(p=>p.id===k),s=data.suppliers.find(s=>s.id===b.dataset.supplier),amount=Number(val('amount')),scheduled=data.payments.filter(p=>p.supplier===s.id&&p.id!==k).reduce((n,p)=>n+p.amount,0);if(!val('paymentTitle').trim()||!finiteAmount(val('amount'))||amount<=0)return error('Enter a name and an amount above £0.');if(amount<(old?.paid||0))return error('The amount cannot be below what you’ve marked as paid.');if(scheduled+amount>s.total+.001)return error('These instalments exceed the supplier’s total price.');const item={id:k||id(),supplier:s.id,title:val('paymentTitle').trim(),amount,due:val('due'),paid:old?.paid||0,paidDate:old?.paidDate||''};mutate(()=>upsert(data.payments,item),'Instalment saved in the booking, budget and calendar.');return}
if(a==='save-record'){const p=data.payments.find(p=>p.id===k),amount=Number(val('paid'));if(!finiteAmount(val('paid'))||amount>p.amount)return error('The recorded amount must be between £0 and '+money(p.amount)+'.');if(amount>0&&!val('paidDate'))return error('Add the latest payment date.');const date=amount>0?val('paidDate'):'';mutate(()=>{p.paid=amount;p.paidDate=date},'Payment record saved. Next payment and budget updated.');return}
if(a==='edit-budget'){open(`<h2>Our budget</h2>${field('Budget (£), leave blank if undecided','budget',data.budget??'','number','min="1" step="0.01"')}${btn('Save budget','save-budget',true)}`);return}if(a==='save-budget'){const raw=val('budget');if(raw&&(!finiteAmount(raw)||Number(raw)<=0))return error('Enter a budget above £0 or leave it blank.');mutate(()=>data.budget=raw?Number(raw):null,'Budget updated throughout the planner.');return}
if(a==='add-task'){taskForm();return}if(a==='edit-task'){
 const task=data.tasks.find(t=>t.id===k);
 if(task&&!readonly)taskForm(task);
 else navigate('tasks');return;
}if(a==='save-task'){if(!val('taskTitle').trim())return error('Enter the task.');const t={id:k||id(),title:val('taskTitle').trim(),owner:val('owner'),due:val('taskDue'),done:checked('taskDone')};mutate(()=>upsert(data.tasks,t),'Task saved. Its deadline appears in the calendar.');return}
if(a==='toggle-filters'){
 const more=main.querySelector('#guest-more');more.hidden=!more.hidden;
 b.setAttribute('aria-expanded',String(!more.hidden));return;
}
if(a==='filter-replies'){
 guestRsvp=b.dataset.reply;main.querySelector('#f-guestRsvp').value=guestRsvp;
 updateGuestResults();return;
}
if(['quick-reply','record-reply','guest-link','make-private-link'].includes(a)){
 if(readonly||saveFailed)return error('Your guest list is currently read only.');
 const guest=data.guests.find(g=>g.id===k);
 if(!guest)return error('This person is no longer on the guest list.');
 const idAttr=`data-id="${esc(k)}"`;
 if(a==='quick-reply'){
  open(`<h2>Update reply</h2><p>${esc(guest.name)} · ${esc(guest.attendance)} guest</p>
   ${select('Reply','quickReply',[['Waiting','Waiting'],['Accepted','Accepted'],['Declined','Declined']],guest.rsvp)}
   ${btn('Save reply','record-reply',true,idAttr)}`);return;
 }
 if(a==='record-reply'){
  const reply=val('quickReply');
  if(!['Waiting','Accepted','Declined'].includes(reply))return;
  mutate(()=>{guest.rsvp=reply},'Reply updated for '+guest.name+'.','guests');return;
 }
 if(a==='guest-link'){
  open(`<h2>Private RSVP link</h2><p>Create a new invitation for <strong>${esc(guest.name)}</strong> only. Share it privately. Existing links will still work. No email will be sent.</p>
  ${btn('Create and copy link','make-private-link',true,idAttr)}
  <div class="link-outcome" role="status"></div><p><a href="/website#guest-invitations">Manage invitations and households</a></p>`);return;
 }
 if(b.disabled)return;
 b.disabled=true;
 const outcome=main.querySelector('.link-outcome');
 try{
  await saveQueue;
  if(!b.isConnected)return;
  if(saveFailed)throw Error('Save the guest list first.');
  const result=await ivory.api('/api/invitations',{method:'POST',body:{guest_ids:[k],email:''}});
  if(!b.isConnected)return;
  b.hidden=true;
  main.querySelector('#ip-extra [data-action=cancel]').textContent='Done';
  outcome.innerHTML=`<label class="field"><span>Private link for ${esc(guest.name)}</span><input readonly value="${esc(result.url)}"></label><p></p>`;
  const feedback=outcome.querySelector('p');
  const input=outcome.querySelector('input');
  input.addEventListener('focus',()=>input.select());
  try{
   await navigator.clipboard.writeText(result.url);
   feedback.textContent='Link copied. You can now paste it into a private message.';
  }catch{
   input.select();feedback.textContent='Link created. Select the link above and copy it.';
  }
 }catch(err){outcome.textContent=err.message;b.disabled=false}
 return;
}
if(a==='clear-guest-filters'){guestQuery='';guestRsvp='';guestAttendance='';for(const name of ['guestSearch','guestRsvp','guestAttendance'])root.querySelector('#f-'+name).value='';updateGuestResults();return}
if(a==='guest-tab'||a==='group-tab'){if(draftDirty&&!confirm('Discard your unfinished changes?'))return;draftDirty=false;mode=a==='guest-tab'?'guests':'groups';render();return}if(a==='add-guest'){guestForm();return}if(a==='edit-guest'){guestForm(data.guests.find(g=>g.id===k));return}
if(a==='paste-guests'){
 if(!readonly)pasteGuestsForm();
 return;
}
if(a==='review-pasted-guests'){
 if(readonly)return;
 const review=root.querySelector('#paste-guest-review');
 const names=pastedGuestNames(val('pastedGuests'));
 const attendance=val('pasteAttendance');
 review.replaceChildren();
 if(!names.length||names.length>200||data.guests.length+names.length>2000||names.some(name=>name.length>100||name.includes('\t'))){
  return error('Paste 1 to 200 names, one per line and up to 100 characters each. Your guest list can hold up to 2,000 guests.');
 }
 const existing=new Set(data.guests.map(guest=>guest.name.trim().toLowerCase()));
 const seen=new Set();
 let repeats=0;
 for(const name of names){
  const key=name.toLowerCase();
  if(existing.has(key)||seen.has(key))repeats++;
  seen.add(key);
 }
 review.innerHTML=`<p>Review ${names.length} ${names.length===1?'name':'names'}. Everyone will be marked Waiting for an RSVP.</p>${repeats?`<p>${repeats} names repeat in this paste or your existing list. They’ll be added as separate guests if you continue.</p>`:''}<ol>${names.map(name=>`<li>${esc(name)}</li>`).join('')}</ol>${btn('Add '+names.length+' '+(names.length===1?'guest':'guests'),'save-pasted-guests',true)}`;
 review.querySelector('button').addEventListener('click',()=>{
  if(val('pasteAttendance')!==attendance||JSON.stringify(pastedGuestNames(val('pastedGuests')))!==JSON.stringify(names)||data.guests.length+names.length>2000){
   review.replaceChildren();
   error('The list changed. Review the names again before adding them.');
   return;
  }
  mutate(()=>data.guests.push(...names.map(name=>({id:id(),name,household:'',attendance,rsvp:'Waiting',meal:'',diet:'',access:'',table:''}))),names.length+' guests added.','guests');
 },{once:true});
 return;
}
if(a==='save-guest'||a==='guest-again'){if(!val('guestName').trim())return error('Enter this guest’s name.');const g={id:k||id(),name:val('guestName').trim(),household:val('household').trim(),attendance:val('attendance'),rsvp:val('rsvp'),meal:val('meal').trim(),diet:val('diet').trim(),access:val('access').trim(),table:val('table').trim()};if(readonly||saveFailed)return error('Guest cannot be saved. Check your access and save status.');
 mutate(()=>upsert(data.guests,g),'Guest saved individually.','guests');
 const savedGuest=saveQueue;
 await savedGuest;
 if(saveFailed||draftDirty||saveQueue!==savedGuest||!root.querySelector('#ip-extra')?.hidden||!['home','guests'].includes(page))return;
 if(a==='guest-again'){
  guestForm(undefined,g.name);
 }else{
  status.textContent=g.name+' saved.';
  status.scrollIntoView({block:'nearest'});
 }
 return}
if(a==='add-group'){groupForm();return}if(a==='edit-group'){groupForm(data.groups.find(g=>g.id===k));return}if(a==='save-group'){const n=Number(val('groupMinutes'));if(!val('groupTitle').trim()||!Number.isInteger(n)||n<1||n>60)return error('Enter the group and an estimate from 1 to 60 minutes.');const g={id:k||id(),title:val('groupTitle').trim(),minutes:n};mutate(()=>upsert(data.groups,g),'Photo group saved. The rehearsal checks the total allowance.');return}
if(a==='edit-note'){open(`<h2>Private family note</h2><label class="field"><span>Note</span><textarea id="f-note" rows="4" maxlength="2000">${esc(data.notes)}</textarea></label>${select('Include in exports?','scope',[['Couple only','Couple only'],['Photographer handover','Photographer handover only']],data.noteScope)}<p class="muted">Excluded from wedding-party and venue exports. Only the two members of this wedding can view this note. Exports include it only when you choose.</p>${btn('Save note','save-note',true)}`);return}if(a==='save-note'){const note=val('note'),scope=val('scope');mutate(()=>{data.notes=note;data.noteScope=scope},'Note and export visibility saved.');return}
if(a==='add-event'){eventForm(page==='calendar'?undefined:{id:'',title:'',date:today,kind:'Appointment',done:false});return}if(a==='calendar-edit'){if(b.dataset.source==='payment')recordForm(data.payments.find(p=>p.id===k));else if(b.dataset.source==='task')taskForm(data.tasks.find(t=>t.id===k));else eventForm(data.events.find(e=>e.id===k));return}
if(a==='save-event'){if(!val('eventTitle').trim()||!val('eventDate'))return error('Enter a title and date.');const v={id:k||id(),title:val('eventTitle').trim(),date:val('eventDate'),kind:val('kind'),done:checked('eventDone')};selectedDate=v.date;calYear=Number(v.date.slice(0,4));calMonth=Number(v.date.slice(5,7))-1;mutate(()=>upsert(data.events,v),'Date saved with the correct event type.');return}
if(a==='prev-month'||a==='next-month'){if(draftDirty&&!confirm('Discard your unfinished changes?'))return;draftDirty=false;const d=new Date(Date.UTC(calYear,calMonth+(a==='next-month'?1:-1),1));calYear=d.getUTCFullYear();calMonth=d.getUTCMonth();selectedDate=calYear+'-'+String(calMonth+1).padStart(2,'0')+'-01';render();return}
if(a==='edit-day'||a==='edit-moment'){dayForm(b.dataset.part);return}if(a==='save-day'){const d=JSON.parse(JSON.stringify(data.day));for(const [form,prop] of [['ceremony','ceremony'],['mealTime','meal'],['firstDance','firstDance']]){const n=minutes(val(form));if(n===null)return error('Enter the ceremony, meal and first dance times.');d[prop]=n}if(d.meal<=d.ceremony||d.firstDance<d.meal)return error('This single-day plan needs the meal after the ceremony and first dance after the meal.');for(const [form,prop,max] of [['ceremonyMinutes','ceremonyMinutes',180],['confetti','confetti',120],['groupAllowance','groupsMinutes',180],['portraits','portraits',180],['seating','seating',60]]){const n=Number(val(form));if(!Number.isInteger(n)||n<(form==='ceremonyMinutes'?1:0)||n>max)return error('Check the minute allowances.');d[prop]=n}const receptionTravel=Number(val('receptionTravel'));if(!Number.isInteger(receptionTravel)||receptionTravel<0||receptionTravel>600)return error('Check the reception travel allowance.');d.receptionTravel=receptionTravel;d.receptionVenue=val('receptionVenue').trim();d.venue=val('venue').trim();d.mealConfirmed=checked('mealConfirmed');d.lightEnd=minutes(val('lightEnd'));for(let i=0;i<2;i++){const ready=minutes(val('ready'+i)),travel=Number(val('travel'+i)),loading=Number(val('loading'+i));if(ready===null||!Number.isInteger(travel)||travel<0||travel>600||!Number.isInteger(loading)||loading<0||loading>120)return error('Check each partner’s ready time and travel allowance.');d.mornings[i]={ready,travel,loading,location:val('location'+i).trim()}}mutate(()=>data.day=d,'Timings saved. Rehearsal and exports now use these times.');return}
if(a==='reset-sim'){Object.keys(sim).forEach(k=>sim[k]=0);calc();root.querySelectorAll('[data-sim]').forEach(e=>{e.value=0;e.setAttribute('aria-valuetext','0 minutes');root.querySelector('#out-'+e.dataset.sim).textContent='0 min'});return}
if(a==='scenario-task'){if(data.tasks.some(t=>t.title==='Check our rehearsal timings with suppliers'&&!t.done)){status.textContent='This task is already on your checklist.';return}mutate(()=>data.tasks.push({id:id(),title:'Check our rehearsal timings with suppliers',owner:'Together',due:'',done:false}),'Question added to the checklist.');return}
if(a==='edit-details'){detailsForm();return}if(a==='save-details'){const budget=val('budget');if(budget&&(!finiteAmount(budget)||Number(budget)<=0))return error('Enter a valid budget or leave it blank.');const newNames=[val('nameA').trim(),val('nameB').trim()],date=val('weddingDate'),timezone=val('timezone')||'Europe/London';try{new Intl.DateTimeFormat('en-GB',{timeZone:timezone})}catch(e){return error('Choose a valid timezone, such as Europe/London.')}const priorities=['Time with guests','Relaxed photographs','Great food','A proper party','A quiet moment together'].filter((_,i)=>checked('priority'+i));mutate(()=>{const old=names();data.tasks.forEach(t=>{const idx=old.indexOf(t.owner);if(idx>=0)t.owner=newNames[idx]||'Partner '+(idx+1)});data.names=newNames;data.date=date;data.timezone=timezone;data.budget=budget?Number(budget):null;data.priorities=priorities},'Wedding details updated. Fixed-date payment deadlines stay unchanged; review them with suppliers if your wedding date moved.');return}
if(a==='invite'){open(`<h2>Invite your partner</h2>${field('Partner’s email','inviteEmail',data.invite.email,'email')}<p>Your partner receives a link to join this wedding. Pending invitations expire after 72 hours.</p>${btn('Send invitation','save-invite',true)}`);return}if(a==='save-reminders'){const weekly=checked('weekly'),payments=checked('paymentReminders');mutate(()=>data.reminders={weekly,payments},'Reminder preferences saved.');return}
if(a==='party-export'||a==='photo-export'||a==='venue-export'||a==='full-export'){exportPlan({'party-export':'party','photo-export':'photo','venue-export':'venue','full-export':'full'}[a]);return}
if(a==='finish'){open(`<h2>Finish wedding planning?</h2><p>Planning reminders will pause. Outstanding balances and all your information stay available.</p>${btn('Mark wedding complete','finish-confirm',true)}`);return}if(a==='finish-confirm'){mutate(()=>data.stage='finished','Wedding marked complete. Planning reminders are paused.');return}if(a==='resume'){mutate(()=>data.stage='planning','Planning resumed. Your saved reminder preferences apply again.');return}
if(a.startsWith('remove-')){const type=a.slice(7),list={supplier:data.suppliers,payment:data.payments,task:data.tasks,guest:data.guests,group:data.groups,event:data.events}[type];removeEntity(type,list.find(x=>x.id===k));return}
if(a==='confirm-remove'){const type=b.dataset.type;if(type==='supplier'&&data.payments.some(p=>p.supplier===k&&p.paid>0))return error('This supplier has recorded payments. Keep the booking for your records, or clear those records deliberately before removing it.');if(type==='payment'&&data.payments.find(p=>p.id===k).paid>0)return error('This instalment has a paid record. Set it back to £0 before removing it.');mutate(()=>{const prop={supplier:'suppliers',payment:'payments',task:'tasks',guest:'guests',group:'groups',event:'events'}[type];data[prop]=data[prop].filter(x=>x.id!==k);if(type==='supplier')data.payments=data.payments.filter(p=>p.supplier!==k)},'Removed. Undo is available in Our settings.');return}
});
const shell=root.querySelector('.shell'),saved=document.createElement('div');saved.id='ip-save';saved.className='saved';if(root.classList.contains('couple-app'))root.insertBefore(saved,root.querySelector('#couple-dock'));else shell.parentNode.insertBefore(saved,shell);const recovery=document.createElement('section');recovery.id='ip-save-error';recovery.className='notice';recovery.hidden=true;recovery.innerHTML='<p id="ip-save-error-text"></p><div class="actions"><button type="button" data-action="recover-download">Download unsaved copy</button><a class="button" href="/login" target="_blank" rel="noopener">Sign in in a new tab</a><button type="button" data-action="recover-retry">Retry save</button><button type="button" data-action="recover-reload">Reload latest plan</button></div>';shell.parentNode.insertBefore(recovery,shell);
const media=typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: dark)'):null;if(data.theme==='dark'||data.theme==='system'&&media?.matches)root.classList.add('dark');root.dispatchEvent(new Event('ivory:theme'));
render();if(addOnArrival)addSomething();
// The photography preview must never send an unsaved or conflicted draft.
window.ivoryPlannerReadyForTimings=async()=>{if(!data.ready)throw new Error('Finish the short planner setup before submitting final timings.');await saveQueue;if(saveFailed||pendingSaves||draftDirty)throw new Error('Save or close your current form before reviewing final timings. Any unsaved changes are still here.');};
})();




