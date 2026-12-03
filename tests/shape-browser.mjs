import assert from 'node:assert/strict';
import {launchBrowser} from './support/browser.mjs';

const base=new URL(process.env.TEST_URL||'http://127.0.0.1:47831/');
if(!base.pathname.endsWith('/'))base.pathname+='/';
const address=query=>new URL(query,base).href;
const browser=await launchBrowser();
const context=await browser.newContext({viewport:{width:1120,height:760},locale:'zh-CN'});
const page=await context.newPage();
page.setDefaultTimeout(60000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const field=page.locator('#shape-input');
const stage=page.locator('#shape-stage');
const code=()=>page.locator('#shape-card .shape-code').textContent();
const chooseButton=page.locator('[data-action="choose-scheme"]:visible').first();
async function choose(id){
  if(!await chooseButton.count())await page.locator('.pause-button').click();
  await chooseButton.click();
  await page.locator('dialog[open] a[data-scheme="'+id+'"]').click();
  await page.waitForURL(url=>url.searchParams.get('scheme')===id);
  if(id==='xiaoming'){await page.locator('#code-input:not([readonly])').waitFor();return;}
  await field.waitFor();assert.equal(await page.locator('html').getAttribute('data-shape-scheme'),id);
}
async function snapshot(id){
  return page.evaluate(async id=>{
    const {exportShapeProgress}=await import(new URL('./shape-course.mjs',location.href));
    return exportShapeProgress(id);
  },id);
}
async function legacy(){
  return page.evaluate(async()=>{
    const {openDatabase,readProgress}=await import(new URL('./storage.mjs',location.href));
    const db=await openDatabase('simplified');
    try{return await readProgress(db);}finally{db.close();}
  });
}
async function learned(n){
  await page.waitForFunction(n=>document.querySelector('#shape-counts')?.textContent.startsWith('已练 '+n+' /'),n);
}
async function selectStage(id){
  await stage.selectOption(id);
  assert.equal(await stage.inputValue(),id);
}
async function findCard(type,text){
  await page.locator('[data-shape-view="library"]').click();
  await selectStage(type);await page.locator('#shape-search').fill(text);
  await page.locator('.shape-row[data-card-id="'+type+':'+text+'"]').click();
  assert.match(await page.locator('.shape-kind').textContent(),/自由练习/);
  await page.locator('[data-shape-action="answer"]').click();
  await page.locator('.shape-code .shown').first().waitFor();
  return code();
}
async function visibleImages(locator,count){
  assert.equal(await locator.count(),count);
  await locator.evaluateAll(async nodes=>{
    for(const img of nodes){
      await img.decode();
      const rect=img.getBoundingClientRect();
      if(![15,16].includes(img.naturalWidth)||img.naturalHeight!==16||rect.width<1||rect.height<1)throw Error('Wangma diagram missing or hidden');
    }
  });
}
try{
  await page.goto(base.href,{waitUntil:'domcontentloaded'});
  const originalInput=page.locator('#code-input:not([readonly])');await originalInput.waitFor();
  await originalInput.fill('j');
  await page.waitForFunction(async()=>{
    const {openDatabase,readProgress}=await import(new URL('./storage.mjs',location.href));
    const db=await openDatabase('simplified');
    try{return (await readProgress(db)).logs.length===1;}finally{db.close();}
  });
  const original=await legacy();
  await choose('wubi86');
  assert.equal(await stage.inputValue(),'guided');await learned(0);
  assert.equal(await page.locator('#shape-card').getAttribute('data-item-type'),'root');
  await visibleImages(page.locator('.shape-target img'),1);
  await field.fill((await code()).toLowerCase());await learned(1);
  await selectStage('root');await learned(1);
  await selectStage('guided');await learned(1);
  const expected=await code();
  const wrong=(expected.toLowerCase().startsWith('z')?'x':'z').repeat(expected.length);
  await field.fill(wrong);
  await page.waitForFunction(()=>document.querySelector('.shape-kind')?.textContent.includes('订正'));
  const before=await snapshot('wubi86');assert.equal(before.pending.stageId,'guided');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.shape-kind')?.textContent.includes('订正'));
  assert.equal(await code(),expected);assert.equal(await stage.inputValue(),'guided');
  await field.fill(expected.toLowerCase());
  await page.waitForFunction(()=>!document.querySelector('.shape-kind')?.textContent.includes('订正')&&!!document.querySelector('#shape-input'));
  const after=await snapshot('wubi86');assert.equal(after.pending,null);assert.deepEqual(after.cards,before.cards);
  assert.equal(await findCard('char','白'),'RRRR');
  await visibleImages(page.locator('#shape-card .shape-components img'),4);
  await page.setViewportSize({width:320,height:390});
  const bounds=await page.evaluate(()=>({w:document.documentElement.scrollWidth,
    field:document.querySelector('#shape-input').getBoundingClientRect().bottom,actions:document.querySelector('.shape-actions').getBoundingClientRect().bottom}));
  assert.ok(bounds.w<=320&&bounds.field<=390&&bounds.actions<=391,JSON.stringify(bounds));
  await field.fill('rrrr');await page.locator('#shape-search').waitFor();
  assert.equal(await findCard('word','人民'),'WWNA');assert.equal(await page.locator('#shape-card .shape-part').count(),2);
  await field.fill('wwna');await page.locator('#shape-search').waitFor();
  assert.deepEqual((await snapshot('wubi86')).cards,after.cards);
  await page.locator('[data-shape-view="progress"]').click();
  const downloading=page.waitForEvent('download');
  await page.locator('[data-shape-action="export"]').click();
  const download=await downloading,stream=await download.createReadStream(),chunks=[];
  for await(const chunk of stream)chunks.push(chunk);
  const backupFile={name:download.suggestedFilename(),mimeType:'application/json',buffer:Buffer.concat(chunks)};
  assert.deepEqual(JSON.parse(backupFile.buffer.toString('utf8')).cards,after.cards);
  await page.locator('#shape-backup').setInputFiles(backupFile);
  await page.locator('dialog[open] [data-confirm]').click();
  await page.waitForFunction(()=>document.querySelector('#shape-storage-message')?.textContent.includes('已恢复'));
  await choose('light');await learned(0);
  await page.locator('[data-shape-view="progress"]').click();
  await page.locator('#shape-backup').setInputFiles(backupFile);
  await page.locator('dialog[open] [data-confirm]').click();
  await page.waitForFunction(()=>document.querySelector('#shape-storage-message')?.textContent.includes('未能导入'));
  assert.deepEqual((await snapshot('light')).cards,[]);
  assert.equal(await findCard('char','白'),'Ebb');assert.match(await page.locator('.shape-components').innerText(),/白/);
  await field.fill('ebb');await page.locator('#shape-search').waitFor();
  await choose('numeric6_first4_last1');await learned(0);
  assert.equal(await field.getAttribute('inputmode'),'numeric');
  const numeric=await code();assert.match(numeric,/^[1-6]+$/);
  await field.fill(numeric);await learned(1);
  assert.equal(await findCard('char','白'),'366');assert.equal(await page.locator('.shape-components img').count(),0);
  assert.match(await page.locator('.shape-components').innerText(),/丿/);
  await field.fill('366');await page.locator('#shape-search').waitFor();
  // Bare URLs resume the preferred shape; old course links keep their original meaning.
  await page.goto(base.href,{waitUntil:'domcontentloaded'});await field.waitFor();
  assert.equal(await page.locator('html').getAttribute('data-shape-scheme'),'numeric6_first4_last1');
  await page.goto(address('?course=traditional'),{waitUntil:'domcontentloaded'});
  await originalInput.waitFor();await page.waitForFunction(()=>document.documentElement.lang==='zh-Hant');
  assert.equal(await page.locator('#course-toggle').getAttribute('data-course'),'traditional');
  await page.goto(address('?course=simplified'),{waitUntil:'domcontentloaded'});await originalInput.waitFor();
  assert.equal(await page.locator('#course-toggle').getAttribute('data-course'),'simplified');
  assert.deepEqual(await legacy(),original);
  await page.setViewportSize({width:1120,height:760});
  await choose('wubi86');assert.deepEqual((await snapshot('wubi86')).cards,after.cards);
  await page.waitForFunction(()=>document.documentElement.dataset.offline==='unavailable'||
    document.documentElement.dataset.offline==='ready'&&!!navigator.serviceWorker.controller,null,{timeout:120000});
  assert.equal(await page.locator('html').getAttribute('data-offline'),'ready');
  await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await field.waitFor();
  assert.equal(await findCard('char','白'),'RRRR');await visibleImages(page.locator('#shape-card .shape-components img'),4);
  await choose('light');await field.waitFor();assert.equal(await findCard('char','白'),'Ebb');
  assert.deepEqual(errors,[]);
  console.log('Shape learning passed: shared guided cards, correction reload, diagrams, word and numeric entry, course isolation, old links, compact screen and offline switching.');
}finally{await browser.close();}
