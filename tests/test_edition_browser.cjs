// Run only against a fresh, disposable tests/redesign_server.py. Never send mail.
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.WBM_TEST_CHROME,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},locale:'en-GB',isMobile:true,hasTouch:true});
  const errors=[],base='http://127.0.0.1:8765';
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,100))});
  const act=key=>p.locator(`[data-action="${key}"]:visible`).first().click();
  const saved=()=>p.waitForFunction(()=>document.querySelector('#ip-save').textContent==='All changes saved');
  const state=()=>p.evaluate(async()=>(await ivory.api('/api/state')).state);
  const dock=key=>p.locator(`#couple-dock [data-couple-page="${key}"]`).click();
  const pageFits=async()=>{
   await p.evaluate(()=>document.fonts.ready);
   const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.page-content,main,#ivory-planner')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.className||el.tagName));
   assert.deepEqual(overflow,[],p.url()+' '+p.viewportSize().width+'px overflow '+overflow);
  };
  await p.goto(base+'/login');
  await p.fill('[name=email]','test@example.com');await p.fill('[name=password]','test-only-long-password');
  await p.click('button.primary');await p.locator('.wedding-intro').waitFor();
  await p.evaluate(async()=>{
   const plan=await ivory.api('/api/state'),d=plan.state;
   const future=days=>new Date(Date.now()+86400000*days).toISOString().slice(0,10);
   d.date=future(175);d.tasks[0].due=future(45);d.tasks[1].due=future(32);
   d.payments[0].due=future(80);d.guests[1].meal='Vegetarian';
   d.day.ceremony=780;d.day.ceremonyMinutes=30;d.day.meal=960;d.day.confetti=15;
   d.day.seating=15;d.day.groupsMinutes=20;d.day.portraits=20;d.day.receptionTravel=0;
   await ivory.api('/api/state',{method:'PUT',body:plan});
  });
  await p.reload();await p.locator('.story-next').waitFor();
  const start=await state();
  assert.equal(await p.innerText('.story-next h2'),start.tasks[1].title);
  assert.equal(await p.locator('.story-cover h1').evaluate(el=>getComputedStyle(el).webkitTextFillColor),'rgb(255, 255, 255)');
  await p.locator('.story-next [data-action=edit-task]').click();
  assert.equal(await p.inputValue('#f-taskTitle'),start.tasks[1].title);
  await p.check('#f-taskDone');await act('save-task');await saved();
  assert.equal((await state()).tasks.find(t=>t.id===start.tasks[1].id).done,true);
  assert.equal(await p.innerText('.story-next h2'),start.tasks[0].title);
  await act('edit-photo');await act('toggle-cover');await p.reload();await p.locator('.story-cover.plain-cover').waitFor();
  await act('edit-photo');await act('toggle-cover');
  await p.locator('.life-grid [data-action=story-waiting]').click();
  assert(await p.locator('.heading h1').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.top').getBoundingClientRect().bottom-1));
  assert.equal(await p.locator('.guest-entry').count(),1);
  assert.equal(await p.innerText('.guest-entry strong'),'Robin');
  await act('quick-reply');await p.selectOption('#f-quickReply','Accepted');await act('record-reply');await saved();
  const next=await state();
  assert.deepEqual(next.guests[1],{...start.guests[1],rsvp:'Accepted'});
  assert.equal(await p.locator('.guest-entry').count(),0);
  await p.locator('[data-reply=""]').click();await p.locator('.guest-entry summary').last().click();
  await act('guest-link');assert.equal((await p.evaluate(()=>ivory.api('/api/invitations'))).invitations.length,0);
  // Publish only the disposable site's fixture. Keep the real invitation endpoint and CSRF check.
  await p.evaluate(async()=>{const web=await ivory.api('/api/website');web.site.published=true;web.site.title='Example wedding';web.slug='example-wedding';await ivory.api('/api/website',{method:'PUT',body:web})});
  const response=p.waitForResponse(r=>r.url().endsWith('/api/invitations')&&r.request().method()==='POST');
  await act('make-private-link');
  const invitation=await (await response).json();
  assert.equal(invitation.queued,false,invitation.error);
  assert.equal(await p.locator('.link-outcome input').inputValue(),invitation.url);
  assert.deepEqual((await p.evaluate(()=>ivory.api('/api/invitations'))).invitations[0].names,['Robin']);
  await dock('money');assert.match(await p.innerText('.money-pair'),/£7,400[\s\S]*£5,200/);
  await dock('home');await p.locator('.life-grid [data-action=test]').click();
  assert.equal(await p.innerText('#test-answer strong'),'80');
  await p.locator('#s-ceremony').focus();for(let i=0;i<3;i++)await p.keyboard.press('ArrowRight');
  assert.equal(await p.innerText('#test-answer strong'),'65');
  assert.deepEqual(await p.locator('#timing-table td').allTextContents(),['13:00','13:15','14:25','14:40','16:00','16:00']);
  await p.locator('.more-delays summary').click();await p.locator('#s-photos').press('End');
  assert.match(await p.innerText('#test-answer'),/Overlaps seating by 25 minutes/);
  await act('reset-sim');assert.equal(await p.innerText('#test-answer strong'),'80');
  assert.deepEqual((await state()).day,start.day);
  await dock('day');await act('see-timeline');await act('edit-moment');await act('cancel');
  for(const width of [320,390,768,1280]){
   await p.setViewportSize({width,height:844});
   for(const route of ['guests','test','home','day','money','calendar','tasks','account','suppliers','final']){
    await p.evaluate(route=>ivoryCoupleNavigate(route),route);
    await pageFits();
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: Home, direct task, cover, filtered replies, private invitation, budget, delays, clash and reset. 10 routes at 4 widths.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
