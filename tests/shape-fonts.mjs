import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {launchBrowser} from './support/browser.mjs';

const base=new URL(process.env.TEST_URL);
const browser=await launchBrowser();
const page=await browser.newPage();
try {
  // Load a same-origin document with the real stylesheet, without installing
  // every optional course just to examine the two dedicated root fonts.
  await page.goto(new URL('version.json',base).href);
  await page.addStyleTag({url:new URL('focus.css',base).href});
  await page.addStyleTag({url:new URL('shape.css',base).href});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  for (const [scheme,family] of [['yima','YimaRoots'],['tianma','TianmaRoots']]) {
    const raw=JSON.parse(await readFile(new URL('../public/data/shape-'+scheme+'.json',import.meta.url)));
    const chars=raw.roots.map(([glyph])=>glyph).filter(glyph=>scheme==='yima'||/\p{Private_Use}/u.test(glyph));
    assert.equal(chars.length,scheme==='yima'?463:97);
    await page.evaluate(async({scheme,family,text})=>{
      document.documentElement.dataset.shapeScheme=scheme;
      const part=document.createElement('div');part.className='shape-part';
      const span=document.createElement('span');span.className='root-font';span.id='font-probe';span.textContent=text;
      part.append(span);document.body.replaceChildren(part);
      await document.fonts.load('24px '+family,text);
      if(!getComputedStyle(span).fontFamily.includes(family))throw Error('Wrong scheme font: '+scheme);
      span.getBoundingClientRect();
    },{scheme,family,text:chars.join('')});
    const {root}=await cdp.send('DOM.getDocument');
    const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#font-probe'});
    const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    assert.ok(fonts.length>0 && fonts.every(font=>font.isCustomFont),JSON.stringify({scheme,fonts}));
    assert.ok(fonts.reduce((count,font)=>count+font.glyphCount,0)>=chars.length);
  }
  console.log('Verified the actual custom glyph rendering for Yima and Tianma.');
} finally { await browser.close(); }
