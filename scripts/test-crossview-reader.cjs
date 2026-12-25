// Verify exact phrase/word-number markup and actual rendering across reader breakpoints.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.TEST_URL || 'http://127.0.0.1:3194';
const sizes = [[1920,959],[1366,768],[1200,800],[1199,800],[1024,768],[980,800],[979,800],[768,1024],[660,900],[659,900],[540,900],[390,844],[320,568],[844,390]];
(async()=>{
 const options={headless:true};
 if(process.env.CHROMIUM_MODULE){const sp=(await import(process.env.CHROMIUM_MODULE)).default;options.executablePath=await sp.executablePath();options.args=sp.args;}
 const browser=await chromium.launch(options);
 const expected=JSON.parse(fs.readFileSync('public/data/bsb/LUK.json')).chapters['2'].map(v=>v.text);
 try { for(const [width,height] of sizes){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:width<980,hasTouch:width<980});
  const page=await ctx.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.getByLabel('Book',{exact:true}).locator('option[value="LUK"]').waitFor({state:'attached'});
  await page.getByLabel('Book',{exact:true}).selectOption('LUK');
  await page.getByLabel('Chapter',{exact:true}).selectOption('2');
  await page.locator('#v-5 .marked-word').first().waitFor();
  assert.deepEqual(await page.locator('.verse-copy').allTextContents(),expected);
  const phrase=page.locator('#v-5 .marked-word').filter({hasText:'pledged to him in marriage'});
  assert.equal(await phrase.innerText(),'pledged to him in marriage');
  assert.match(await phrase.ariaSnapshot(),/pledged to him in marriage/);
  const measure=()=>page.evaluate(()=>{
   const marks=[...document.querySelectorAll('.marked-word')];
   const faults=[];
   for(const mark of marks) {
    const text=mark.querySelector('.mw-text'), last=mark.querySelector('.mw-icons svg:last-child');
    if(!text || text.childNodes.length!==1 || text.firstChild.nodeType!==Node.TEXT_NODE || text.textContent!==mark.textContent || !last){faults.push({text:mark.textContent,reason:'fragmented'});continue;}
    const r=document.createRange();r.setStart(text.firstChild,0);r.setEnd(text.firstChild,1);
    const glyph=r.getBoundingClientRect(), icon=last.getBoundingClientRect();
    if(glyph.width<1 || glyph.left-icon.right<4 || Math.abs(glyph.top-icon.top)>28)faults.push({text:mark.textContent,reason:'icon or glyph',gap:glyph.left-icon.right,dy:glyph.top-icon.top});
   }
   const controls=[...document.querySelectorAll('.picker select')].map(select=>{
    const s=getComputedStyle(select),r=select.getBoundingClientRect(),canvas=document.createElement('canvas').getContext('2d');
    canvas.font=s.font;
    const label=select.selectedOptions[0].textContent;
    return {label,available:r.width-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-24,textWidth:canvas.measureText(label).width};
   });
   return {faults,marks:marks.length,controls,overflow:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth)};
  });
  const before=await measure();
  assert.equal(before.marks,49); assert.deepEqual(before.faults,[]);
  assert.equal(before.overflow,0); assert.ok(before.controls.every(c=>c.available>=c.textWidth+4),'picker labels fit before cards open: '+JSON.stringify(before.controls));
  await page.getByLabel('Verse',{exact:true}).selectOption('14');
  await page.getByRole('button',{name:'Study verse 14',exact:true}).click();
  await page.getByRole('button',{name:'Greek, word by word, verse 14',exact:true}).click();
  const card=page.getByRole('dialog',{name:'Word by word, Luke 2:14',exact:true});
  const number=card.locator('.inter-kjv').filter({hasText:/^Word no\. G5310 ·/});
  await number.waitFor();
  assert.match(await number.ariaSnapshot(),/Word no\. G5310/);
  assert.equal(await number.evaluate(e=>e.firstChild.textContent),'Word no. G5310 · ');
  assert.equal(await number.evaluate(e=>e.childNodes[1].nodeName),'BUTTON');
  const after=await measure();
  assert.deepEqual(after.faults,[]);assert.equal(after.overflow,0);
  assert.ok(after.controls.every(c=>c.available>=c.textWidth+4),'picker labels fit with cards open: '+JSON.stringify(after.controls));
  assert.equal(await card.evaluate(e=>e.closest('.study-inline-slot')?.id||e.closest('.study-deck-list')?.className),width<980?'study-inline-LUK-2-14':'study-deck-list');
  assert.equal(errors.length,0);
  if(process.env.RESULTS&&[540,390,768].includes(width)){
    await number.screenshot({path:process.env.RESULTS+'/crossview-'+width+'-G5310.png'});
    await phrase.screenshot({path:process.env.RESULTS+'/crossview-'+width+'-pledged.png'});
  }
  console.log(JSON.stringify({width,height,before,after,wordNo:'Word no. G5310 · ',errors}));
  await ctx.close();
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
