// Tests the actual annotated reader, preserving scripture text and word spacing.
// Run from repository root against npm run dev or npm run start, with Playwright
// and Chromium installed. TEST_URL, PLAYWRIGHT_MODULE, CHROMIUM_MODULE optional.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.TEST_URL || 'http://127.0.0.1:3233';
const cases = [['LUK', 1, [5, 27, 39]], ['MAT', 1, [18, 20]], ['GEN', 1, [1, 26]], ['ACT', 2, [34, 36]]];
const widths = [[320,568],[390,844],[768,1024],[1024,768],[1366,768]];
(async()=>{
 const opt={headless:true};
 if(process.env.CHROMIUM_MODULE){const module=(await import(process.env.CHROMIUM_MODULE)).default;opt.executablePath=await module.executablePath();opt.args=module.args}
 const browser=await chromium.launch(opt);
 const totals=[];
 try{
 for(const [width,height] of widths){
   const page=await browser.newPage({viewport:{width,height}}), errors=[];
   page.on('pageerror', e=>errors.push(e.message));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.getByLabel('Book',{exact:true}).locator('option[value="LUK"]').waitFor({state:'attached'});
   let checked=0, marks=0, gaps=0, lineBreaks=0, defects=[];
   for(const [book,chapter,targets] of cases){
      const expected=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/data/bsb/'+book+'.json'))).chapters[String(chapter)];
      await page.getByLabel('Book',{exact:true}).selectOption(book);
      await page.getByLabel('Chapter',{exact:true}).locator('option[value="'+chapter+'"]').waitFor({state:'attached'});
      await page.getByLabel('Chapter',{exact:true}).selectOption(String(chapter));
      await page.waitForFunction(ch=>document.querySelector('section.reader > h2')?.textContent.endsWith(' '+ch),chapter);
      await page.waitForFunction(({v, text})=>document.querySelector('#v-'+v)?.textContent?.includes(text.slice(0,20)),{v:expected[0].v,text:expected[0].text});
      // Wait for BSB tag fetch/render rather than checking an unannotated first frame.
      await page.locator('section.reader .verses .marked-word').first().waitFor();
      const measurements=await page.locator('.verses p[id^="v-"]').evaluateAll((els,targets)=>{
        const out=[];
        for(const p of els){
          const sup=p.querySelector('sup'); if(!sup) continue;
          const range=document.createRange();range.setStartAfter(sup);range.setEnd(p,p.childNodes.length);
          const text=range.toString(), verse=Number(p.id.slice(2));
          const tagCount=p.querySelectorAll('.marked-word').length;
          const textNodes=[];let walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
          for(let n;n=walker.nextNode();){
            if(n.parentElement?.closest('svg, sup, .verse-study-toggle, .verse-study-actions'))continue;
            for(let i=0;i<n.length;i++) textNodes.push({n,i,c:n.data[i]});
          }
          const selected=textNodes.map(x=>x.c).join('');
          if(selected!==text)throw Error('unexpected text node outside scripture '+verse);
          const rect=(x)=>{let r=document.createRange();r.setStart(x.n,x.i);r.setEnd(x.n,x.i+1);return r.getBoundingClientRect()};
          const sameLine=(a,b)=>Math.abs(a.top-b.top)<1.5;
          let gaps=0,breaks=0,failures=[];
          if(targets.includes(verse) && tagCount){
            for(let i=1;i+1<textNodes.length;i++){
              const a=textNodes[i-1],s=textNodes[i],b=textNodes[i+1];
              if(s.c !== ' ' || /\s/u.test(a.c)||/\s/u.test(b.c))continue;
              const markedA=a.n.parentElement.closest('.marked-word'), markedB=b.n.parentElement.closest('.marked-word');
              const headA=a.n.parentElement.closest('.mw-head'), headB=b.n.parentElement.closest('.mw-head');
              if(markedA===markedB && headA===headB)continue;
              const ra=rect(a),rs=rect(s),rb=rect(b);
              if(sameLine(ra,rb) && ra.width>0&&rb.width>0){
                gaps++;
                if(rs.width<1 || rb.left-ra.right<1)
                  failures.push({around:text.slice(Math.max(0,i-18),i+18),spaceWidth:rs.width,inkGap:rb.left-ra.right,headBoundary:!!headA!==!!headB});
              }else breaks++;
            }
          }
          out.push({verse,text,tagCount,gaps,breaks,failures});
        }
        return out;
      },targets);
      assert.equal(measurements.length,expected.length);
      for(const v of measurements){
        assert.equal(v.text,expected.find(x=>x.v===v.verse).text,`${book} ${chapter}:${v.verse} original text mismatch`);
        checked++;marks+=v.tagCount;gaps+=v.gaps;lineBreaks+=v.breaks;
        if(v.failures.length)defects.push(...v.failures.map(x=>({...x,ref:`${book} ${chapter}:${v.verse}`})));
      }
       if(book==='LUK') {
        await page.screenshot({path:`${process.env.EVIDENCE_DIR||'/tmp'}/inline-${width}x${height}-LUK1.png`,fullPage:false});
        for(const verse of targets) await page.locator('#v-'+verse).screenshot({path:`${process.env.EVIDENCE_DIR||'/tmp'}/inline-${width}x${height}-LUK1-${verse}.png`});
      }
   }
   totals.push({width,height,checked,marks,gaps,lineBreaks,defects,errors});
   await page.close();
 }
 console.log(JSON.stringify(totals,null,2));
 if(!process.env.BASELINE)for(const t of totals){assert.equal(t.defects.length,0,'same-line space collapsed');assert.equal(t.errors.length,0);assert(t.marks>0 && t.gaps>0)}
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
