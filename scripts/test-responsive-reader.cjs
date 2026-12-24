// Open the actual reader in Chromium at desktop, tablet, and true phone widths.
// Run against a dev or production Next server. Baseline mode reports metrics,
// patched mode additionally asserts the intended responsive and highlight invariants.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.TEST_URL || 'http://127.0.0.1:3221';
const mode = process.env.READER_MODE || 'patched';
const out = process.env.READER_RESULTS || '.';
const sizes = [
  ['desktop',1366,768,false], ['tablet-landscape',1024,768,true],
  ['tablet-portrait',768,1024,true], ['tablet-narrow',600,900,true],
  ['phone',390,844,true], ['phone-small',320,568,true],
  ['phone-landscape',844,390,true],
];
async function measureHeader(page) {
  return page.evaluate(() => {
    const h = document.querySelector('header.bar'), r = h.getBoundingClientRect(), s = getComputedStyle(h);
    const left = r.left + parseFloat(s.paddingLeft), right = r.right - parseFloat(s.paddingRight);
    const rangeMetrics = selector => {
      const e = h.querySelector(selector); const er = e.getBoundingClientRect();
      const a = document.createRange(); a.selectNodeContents(e);
      const rects = [...a.getClientRects()].filter(x=>x.width>0&&x.height>0);
      const textLeft = Math.min(...rects.map(x=>x.left)); const textRight = Math.max(...rects.map(x=>x.right));
      return { text:e.textContent,lines:rects.length,bounds:[er.left,er.right],textLeft,textRight,
        textWithinHeader:textLeft >= left-1.5&&textRight <= right+1.5,
        elementWithinHeader:er.left>=left-1.5&&er.right<=right+1.5};
    };
    return { innerWidth, viewport:document.documentElement.clientWidth,
      scrollWidth:document.documentElement.scrollWidth,
      headerBounds:[r.left,r.right],contentBounds:[left,right],
      title:rangeMetrics('h1'), subtitle:rangeMetrics('.tag') };
  });
}
async function measureVerse(page) {
  return page.evaluate(() => {
    const p=document.querySelector('#v-2'), s=getComputedStyle(p), r=p.getBoundingClientRect();
    const padL=parseFloat(s.paddingLeft),padR=parseFloat(s.paddingRight);
    const sibling = document.querySelector('#v-3'); const sr=sibling.getBoundingClientRect();
    // Text and inline buttons may share anonymous inline boxes. Read the content
    // box left/right and measured first/last fragments, not visual approximations.
    return { highlighted:p.classList.contains('verse-hl'), left:r.left,right:r.right, width:r.width,height:r.height,
      marginLeft:parseFloat(s.marginLeft),marginRight:parseFloat(s.marginRight),padL,padR,
      contentLeft:r.left+padL,contentRight:r.right-padR,siblingLeft:sr.left,siblingRight:sr.right,
      background:s.backgroundColor, scrollWidth:document.documentElement.scrollWidth,
      viewport:document.documentElement.clientWidth, text:p.textContent };
  });
}
(async()=>{
  const launch={headless:true};
  if(process.env.CHROMIUM_MODULE){const ex=(await import(process.env.CHROMIUM_MODULE)).default;launch.executablePath=await ex.executablePath();launch.args=ex.args;}
  else if(process.env.CHROMIUM_EXECUTABLE){launch.executablePath=process.env.CHROMIUM_EXECUTABLE;launch.args=['--no-sandbox','--disable-dev-shm-usage'];}
  const browser=await chromium.launch(launch);
  fs.mkdirSync(out,{recursive:true});
  const results = [];
  try {
    for (const [name,w,h,touch] of sizes) {
      const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
      const p=await ctx.newPage(), errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
      await p.locator('select[aria-label="Book"] option[value="MAT"]').waitFor({state:'attached'});
      await p.locator('#v-1').waitFor();
      const header=await measureHeader(p);
      if (name==='tablet-portrait'||name==='phone-small'||name==='desktop')
        await p.screenshot({path:path.join(out,name+'-header.png')});
      await p.getByRole('combobox',{name:'Book',exact:true}).selectOption('MAT');
      await p.locator('select[aria-label="Chapter"] option[value="27"]').waitFor({state:'attached'});
      await p.getByRole('combobox',{name:'Chapter',exact:true}).selectOption('27');
      await p.getByRole('heading',{name:'Matthew 27',exact:true}).waitFor();
      await p.locator('#v-2').filter({hasText:'They bound Him'}).waitFor();
      // Let the per-book interlinear and history markers settle before measuring.
      await p.locator('#v-2').getByRole('button',{name:'Study verse 2',exact:true}).click();
      await p.locator('#v-2').getByRole('button',{name:'Greek, word by word, verse 2',exact:true}).waitFor();
      await p.locator('#v-2').getByRole('button',{name:'History for verse 2',exact:true}).waitFor();
      await p.locator('#v-2').getByRole('button',{name:'Study verse 2',exact:true}).click();
      const before=await measureVerse(p);
      await p.getByRole('combobox',{name:'Verse',exact:true}).selectOption('2');
      await p.locator('#v-2.verse-hl').waitFor();
      const during=await measureVerse(p);
      if(name==='tablet-portrait'||name==='phone-small'||name==='desktop')
        await p.screenshot({path:path.join(out,name+'-highlight.png')});
      await p.locator('#v-2.verse-hl').waitFor({state:'detached',timeout:6000});
      const after=await measureVerse(p);
      const eq=(a,b)=>Math.abs(a-b)<1.5;
      const checks={
        headerTextFits:header.title.textWithinHeader&&header.subtitle.textWithinHeader&&header.title.elementWithinHeader&&header.subtitle.elementWithinHeader,
        noPageHorizontalOverflow:header.scrollWidth<=header.viewport&&during.scrollWidth<=during.viewport,
        highlightInsideViewport:during.left>=0&&during.right<=during.viewport+1,
        highlightPadding:during.padL>=6&&during.padR>=6,
        stableTextAlignment:eq(during.contentLeft,before.contentLeft)&&eq(during.contentRight,before.contentRight)&&eq(during.contentLeft,during.siblingLeft)&&eq(during.contentRight,during.siblingRight),
        noVerseReflow:eq(during.height,before.height)&&eq(after.height,before.height),
        noErrors:errors.length===0
      };
      results.push({name,width:w,height:h,touch,header,before,during,after,checks,errors});
      console.log(JSON.stringify({name,width:w,height:h,headerFits:checks.headerTextFits,pageOverflow:header.scrollWidth-header.viewport,tagLines:header.subtitle.lines,pad:during.padL,alignment:checks.stableTextAlignment,noReflow:checks.noVerseReflow,errors}));
      await ctx.close();
    }
  } finally {await browser.close();fs.writeFileSync(path.join(out,mode+'-results.json'),JSON.stringify(results,null,2));}
  if(mode==='patched')for(const r of results)assert.ok(Object.values(r.checks).every(Boolean),r.name+': '+JSON.stringify(r.checks));
  assert.equal(results.length,sizes.length);
})().catch(e=>{console.error(e);process.exit(1)});
