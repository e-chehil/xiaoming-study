import assert from 'node:assert/strict';
import {launchBrowser} from './support/browser.mjs';

// Exercise the public course links and normal answer form for the same glyph
// in every scheme. These values deliberately keep the case used to teach roles.
const ming={
  wubi86:'JEG',wubi98:'JEG',wubi2006:'JEG',numeric6_first4_last1:'66351',
  numeric9_first4_last1:'999',numeric6_head_rest:'663511',numeric9_head_rest:'999',
  light:'JWyr',star:'JWyr',joy:'JYv',ming:'JNe',ling:'HrLe',wafel:'JWi',
  moling:'LDkr',xingyue:'JUvd',yueling:'LrKe',yaoling:'JdLe',weiyang:'LRi',
  tianma:'dmyr',xuma:'KSv',yima:'RL',sbmm:'wmv/',
};
const browser=await launchBrowser();
try {
  const context=await browser.newContext({viewport:{width:390,height:740}});
  const page=await context.newPage();page.setDefaultTimeout(90000);
  const base=new URL(process.env.TEST_URL);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const [id,expected] of Object.entries(ming)){
    const url=new URL(base);url.search=new URLSearchParams({scheme:id,view:'library',stage:'char',q:'明'});
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const row=page.locator('.shape-row[data-card-id="char:明"]');
    await row.waitFor();
    assert.equal(await row.locator('.shape-row-code').textContent(),expected,id);
    assert.equal(await page.locator('html').getAttribute('data-shape-scheme'),id);
    await row.click();
    await page.locator('#shape-input').fill(expected.toLowerCase());
    await row.waitFor(); // A correct free-practice answer returns to its original search.
  }
  assert.deepEqual(errors,[]);
  console.log('All '+Object.keys(ming).length+' additional schemes accepted their own answer for 明.');
} finally { await browser.close(); }
