// Run with tests/redesign_server.py on a fresh disposable database.
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.WBM_TEST_CHROME,args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},locale:'en-GB',isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const action=a=>page.locator('[data-action="'+a+'"]:visible').first().click();
  const saved=()=>page.waitForFunction(()=>document.querySelector('#ip-save').textContent==='All changes saved');
  const state=()=>page.evaluate(async()=>(await ivory.api('/api/state')).state);
  await page.goto('http://127.0.0.1:8765/login');
  await page.fill('[name=email]','new@example.com');
  await page.fill('[name=password]','test-only-long-password');
  await page.click('button.primary');
  await page.fill('#f-nameA','Hannah');await page.fill('#f-nameB','James');
  for(let step=1;step<=4;step++){
   await page.locator('[aria-current=step]').filter({hasText:String(step)}).waitFor();
   await page.locator('[data-action=setup-next]').click();
  }await page.waitForSelector('.story-next');
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.locator('.mark-review:visible').count(),0);
  await action('start-booking');await page.fill('#f-supplierName','Meadow Hall');
  await action('save-supplier');await saved();
  assert.equal((await state()).suppliers[0].booked,true);
  await page.click('#couple-dock [data-couple-page=home]');
  await action('start-guests');
  assert.equal(await page.locator('#ip-extra input:visible, #ip-extra select:visible').count(),2);
  await page.fill('#f-guestName','Jo');
  assert.match(await page.innerText('#ip-save'),/Unsaved/);
  await action('guest-again');await page.waitForSelector('#ip-extra [role=status]');
  await page.fill('#f-guestName','Lou');await action('save-guest');await saved();
  assert.deepEqual((await state()).guests.map(g=>g.name),['Jo','Lou']);
  await page.click('[data-open-add]');await page.click('.quick-add [data-action=day]');
  assert(!/Booked commitment/.test(await page.innerText('#ip-main')));
  await page.click('[data-part=meal]');await page.fill('#f-mealTime','17:00');
  await action('save-day');await saved();
  const d=(await state()).day;
  assert.equal(d.meal,1020);assert.equal(d.ceremony,780);
  await page.reload();await page.waitForSelector('.schedule');assert.equal((await state()).day.meal,1020);
  assert.deepEqual(errors,[]);console.log('PASS: first booking, consecutive guests, mobile add, timing edit and persistence');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
