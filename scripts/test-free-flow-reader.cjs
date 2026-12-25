const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3191';
const out=process.env.RESULTS||'../reader-layout-review';
const sizes=[[1366,768],[1097,800],[768,1024],[540,900],[390,844],[320,568],[844,390]];
(async()=>{
 const opt={headless:true};if(process.env.CHROMIUM_MODULE){const sp=(await import(process.env.CHROMIUM_MODULE)).default;opt.executablePath=await sp.executablePath();opt.args=sp.args}
 const browser=await chromium.launch(opt), results=[];
 try{
 for(const [width,height] of sizes){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<980,hasTouch:width<980,deviceScaleFactor:1});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#v-26 .verse-study-toggle').waitFor({timeout:30000});
  const chapterControls=await page.locator('.picker select,.picker button').count();assert.equal(chapterControls,3);
  const open=async n=>{
    await page.getByLabel('Verse',{exact:true}).selectOption(String(n));
    const pos=await page.locator('#v-'+n).boundingBox();
    await page.getByRole('button',{name:'Study verse '+n,exact:true}).click();
    await page.locator('#v-'+n+' button[aria-label*="word by word"]').click();
    const card=page.getByRole('dialog',{name:'Word by word, Genesis 1:'+n,exact:true});await card.locator('.inter-card').first().waitFor();
    await page.waitForTimeout(250);
    if(width<980){
      const anchor=await card.evaluate(c=>c.closest('.study-inline-slot')?.id);
      assert.equal(anchor,'study-inline-GEN-1-'+n,'opened immediately after original verse');
      const r=await page.locator('#v-'+n).boundingBox(),h=await card.locator('.study-card-head').boundingBox();
      assert.ok(r.y+r.height>=-1&&r.y<height,'source verse remains visible after opening');
      assert.ok(h.y<=height+1&&h.y+h.height>=0,'adjacent header reachable');
    }
    return card;
  };
  const long=await open(26);
  assert.equal(await page.locator('#v-26 .verse-study-actions').isVisible(),false);
  const layout=await page.evaluate(()=>{const r=document.querySelector('.reader').getBoundingClientRect(),d=document.querySelector('.study-deck').getBoundingClientRect(),l=document.querySelector('.study-deck-list');return {reader:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},deck:{left:d.left,right:d.right,top:d.top,bottom:d.bottom},position:getComputedStyle(document.querySelector('.study-deck')).position,overflow:getComputedStyle(l).overflowY,viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}});
  assert.ok(width>=980?layout.deck.left>=layout.reader.right-1:layout.deck.top>=layout.reader.bottom-1,'study archive never covers reading');
  assert.ok(layout.scrollWidth<=layout.viewport,'no page overflow');
  const inter=await long.locator('.inter-card').evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect(),w=e.querySelector('.inter-original'),r=document.createRange();r.selectNodeContents(w);const a=r.getBoundingClientRect();return {english:e.querySelector('.inter-english').textContent,original:w.textContent,gapLeft:a.left-b.left,gapRight:b.right-a.right}}));
  assert.ok(inter.every(x=>x.gapLeft>=8 && x.gapRight>=8),'interlinear original text stays inside box');
  const before=await page.evaluate(()=>({root:scrollY,list:document.querySelector('.study-deck-list').scrollTop}));
  const last=long.locator('.inter-card').last();
  const list=page.locator('.study-deck-list');
  // Actual wheel input for wide, CDP touch gesture at narrow viewports.
  if(width>=980){const r=await list.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+Math.min(180,r.height/2));await page.mouse.wheel(0,480);}
  else {const cdp=await ctx.newCDPSession(page);const x=Math.round(width/2),y=Math.round(height*.78),b=Math.round(height*.34);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y+(b-y)*i/12)}]});await page.waitForTimeout(15);}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  await page.waitForTimeout(350);
  const after=await page.evaluate(()=>({root:scrollY,list:document.querySelector('.study-deck-list').scrollTop}));
  assert.ok(width>=980?after.list>before.list:after.root>before.root,'real scroll moves expected owner');
  if(width>=980){const r=await list.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+Math.min(180,r.height/2));await page.mouse.wheel(0,-360);}
  else {const cdp=await ctx.newCDPSession(page);const x=Math.round(width/2),y=Math.round(height*.34),b=Math.round(height*.78);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y+(b-y)*i/12)}]});await page.waitForTimeout(15);}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
  await page.waitForTimeout(300);
  const reverse=await page.evaluate(()=>({root:scrollY,list:document.querySelector('.study-deck-list').scrollTop}));
  assert.ok(width>=980?reverse.list<after.list:reverse.root<after.root,'real scroll reverses');
  if(width>=980)assert.equal(after.root,before.root,'reader stays still during study scroll');
  await last.scrollIntoViewIfNeeded();
  const bounds=await last.boundingBox();assert.ok(bounds && bounds.y<height && bounds.y+bounds.height>0,'final word reachable');
  const close=await long.getByRole('button',{name:'Close',exact:true}).boundingBox();assert.ok(close && close.y>=-1&&close.y+close.height<=height+1,'own close reachable at bottom');
  if(width===768||width===390||width===1097)await page.screenshot({path:out+'/candidate-'+width+'-word-bottom.png'});
  if(width===768 || width===390){const said=long.locator(".inter-card").filter({has:page.locator(".inter-english").filter({hasText:/^And said,?$/i})});if(await said.count()===1){await said.scrollIntoViewIfNeeded();await page.screenshot({path:out+"/candidate-"+width+"-hebrew.png"});}}
  await long.getByRole('button',{name:'Back to reading',exact:true}).click();
  const readingBack=await page.locator('#v-26').boundingBox();assert.ok(readingBack.y<height&&readingBack.y+readingBack.height>0,'back to reading returns to verse');
  await open(1);await open(2);assert.equal(await page.locator('.study-card').count(),3);
  const select=page.getByLabel('Go to open card',{exact:true});
  if(width<980) { await page.getByRole('button',{name:'Study cards (3)',exact:true}).click(); const r=await select.boundingBox(); assert.ok(r.y>=0&&r.y+r.height<=height,'card index reachable via Study cards'); }
  await select.selectOption('0');await page.waitForTimeout(350);
  const header=await long.locator('.study-card-head').boundingBox();assert.ok(header.y>=-1&&header.y+header.height<=height+1,'earlier card title and close directly reachable');
  if(width===390||width===768||width===1097)await page.screenshot({path:out+"/candidate-"+width+"-open-cards.png"});
  await long.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await page.locator('.study-card').count(),2);
  // Change one card locally before chapter change; its identity must survive
  // moving the same portal host to archive and back, and responsive resizing.
  const one=page.getByRole('dialog',{name:'Word by word, Genesis 1:1',exact:true});
  await one.getByRole('button',{name:'Next verse',exact:true}).click();
  const two=page.getByRole('dialog',{name:'Word by word, Genesis 1:2',exact:true});
  assert.equal(await two.count(),2);
  const id=await two.first().evaluate(e=>e.closest('.study-card-host').dataset.cardId);
  if(width<980){
    await two.first().getByRole('button',{name:'Continue reading',exact:true}).click();
    const next=await page.locator('#v-2').boundingBox();assert.ok(next.y<height&&next.y+next.height>0,'continue jumps past long open card to next reader verse');
    assert.equal(await page.locator('.study-card').count(),2);
  }
  // Reader navigation does not remove either independent card.
  await page.getByLabel('Verse',{exact:true}).selectOption('1');
  await page.getByLabel('Book',{exact:true}).selectOption('LUK');await page.getByLabel('Chapter',{exact:true}).selectOption('2');
  await page.locator('#v-4 .marked-word').first().waitFor({timeout:30000});
  assert.equal(await page.locator('.study-card').count(),2);
  const archived=page.locator('.study-card-host[data-card-id="'+id+'"]');
  assert.equal(await archived.locator('.study-card-title').textContent(),'Word by word, Genesis 1:2');
  assert.equal(await archived.evaluate(e=>e.parentElement.className),'study-deck-list');
  const expected=JSON.parse(fs.readFileSync('public/data/bsb/LUK.json')).chapters['2'];
  const texts=await page.locator('.verse-copy').allTextContents();assert.deepEqual(texts,expected.map(x=>x.text));
  const gaps=await page.locator('.verse-copy .mw-head').evaluateAll(es=>es.map(e=>{const last=e.querySelector('.mw-icons svg:last-child'),node=e.querySelector('.mw-first')?.firstChild;if(!last||!node)return null;const rg=document.createRange();rg.setStart(node,0);rg.setEnd(node,1);let r=rg.getBoundingClientRect(),i=last.getBoundingClientRect();return {text:node.textContent,gap:r.left-i.right}}).filter(Boolean));
  const minIconGap=Math.min(...gaps.map(x=>x.gap));assert.ok(minIconGap>=5,'visible icon-to-word gap');
  if(width===768||width===390||width===1097){await page.getByLabel('Verse',{exact:true}).selectOption('4');await page.screenshot({path:out+'/candidate-'+width+'-reader.png'});await page.getByRole('button',{name:'Study verse 4',exact:true}).click();await page.screenshot({path:out+'/candidate-'+width+'-options.png'});}
  await page.getByLabel('Book',{exact:true}).selectOption('GEN');
  await page.locator('#v-1 .verse-study-toggle').waitFor();
  assert.equal(await archived.locator('.study-card-title').textContent(),'Word by word, Genesis 1:2');
  if(width<980){
    assert.equal(await archived.evaluate(e=>e.parentElement.id),'study-inline-GEN-1-1');
    await page.setViewportSize({width:1097,height:800});
    await archived.evaluate(e=>e.parentElement.className);await page.waitForTimeout(250);
    assert.equal(await archived.evaluate(e=>e.parentElement.className),'study-deck-list');
    assert.equal(await archived.locator('.study-card-title').textContent(),'Word by word, Genesis 1:2');
    await page.setViewportSize({width,height});await page.waitForTimeout(250);
    assert.equal(await archived.evaluate(e=>e.parentElement.id),'study-inline-GEN-1-1');
    assert.equal(await archived.locator('.study-card-title').textContent(),'Word by word, Genesis 1:2');
  }
  assert.equal(errors.length,0);
  results.push({width,height,layout,before,after,reverse,finalWord:bounds,close,header,inter,minIconGap,retainedCards:2,exactVerses:texts.length,errors});
  console.log(JSON.stringify({width,height,layout,scrollDelta:width>=980?after.list-before.list:after.root-before.root,reverseDelta:width>=980?after.list-reverse.list:after.root-reverse.root,minHebrewGap:Math.min(...inter.map(x=>x.gapRight)),minIconGap,retainedCards:2,exactVerses:texts.length,errors}));
  await ctx.close();
 }
 }finally{await browser.close();fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/candidate-results.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exit(1)});
