// Isolated tests/redesign_server.py installation only.
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.WBM_TEST_CHROME,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},locale:'en-GB',isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const act=key=>page.locator('[data-action="'+key+'"]:visible').first().click();
  const step=n=>page.getByText('Step '+n+' of 4').waitFor();
  await page.goto('http://127.0.0.1:8765/login');
  await page.fill('[name=email]','new@example.com');
  await page.fill('[name=password]','test-only-long-password');
  await page.click('button.primary');
  await step(1);
  await page.evaluate(async()=>{
    const plan=await ivory.api('/api/state');
    plan.state.names=['Hannah','James'];plan.state.date='2027-06-19';
    await ivory.api('/api/state',{method:'PUT',body:plan});
  });
  await page.reload();await step(1);
  assert.equal(await page.inputValue('#f-nameA'),'Hannah');
  await act('setup-next');await step(2);
  assert.equal(await page.inputValue('#f-weddingDate'),'2027-06-19');
  await act('setup-skip');await step(3);
  await page.fill('#f-venue','Willow Hall');
  await act('setup-next');await step(4);
  await page.reload();await step(4);
  await act('setup-back');await step(3);
  assert.equal(await page.inputValue('#f-venue'),'Willow Hall');
  await act('setup-next');await step(4);
  await page.setInputFiles('#planner-photo','app/static/our-wedding.webp');
  await act('photo-clear');
  await page.setInputFiles('#planner-photo','app/static/ivory-digital.webp');
  await act('setup-next');
  const uploaded='.portrait img[src^="/api/files/"]';
  await page.waitForSelector(uploaded);await page.reload();await page.waitForSelector(uploaded);
  assert.equal(await page.locator('.life-tile').count(),4);
  const state=await page.evaluate(async()=>(await ivory.api('/api/state')).state);
  assert.equal(state.date,'2027-06-19');assert.equal(state.ready,true);
  await act('edit-photo');page.once('dialog',d=>d.accept());await act('photo-remove');
  await page.waitForSelector('.portrait img[src^="/static/"]');
  assert.deepEqual(errors,[]);console.log('PASS: prefill, skip, back, resume, upload, reload and removal');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
