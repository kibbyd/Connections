// Run against a locally served Straight Truth reader. Node with Playwright and Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const meanings = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public/data/strongs.json')));
const url = process.env.TEST_URL || 'http://127.0.0.1:3201';

async function expectEntry(element, number, { hasWordNumber = true } = {}) {
  const value = meanings[number];
  if (value.definition) {
    await element.getByText(value.definition, { exact: true }).first().waitFor();
    const source = element.getByRole('link', { name: value.definitionCitation, exact: true }).first();
    await source.waitFor();
    assert.equal(await source.getAttribute('href'), value.definitionSourceUrl);
    assert.ok(await element.getByRole('link', { name: 'Source terms' }).count());
  } else {
    assert.equal(await element.getByRole('link', { name: /^James Strong/ }).count(), 0);
    assert.equal(await element.getByRole('link', { name: 'Source terms' }).count(), 0);
  }
  if (hasWordNumber) assert.match(await element.innerText(), new RegExp('Word no\\. ' + number));
}
(async () => {
  const launch = { headless: true };
  if (process.env.CHROMIUM_MODULE) {
    const executable = (await import(process.env.CHROMIUM_MODULE)).default;
    launch.executablePath = await executable.executablePath();
    launch.args = executable.args;
  }
  const browser = await chromium.launch(launch);
  const failures = [];
  try {
    for (const viewport of [{width:390,height:844},{width:1366,height:768}]) {
      const p = await browser.newPage({ viewport });
      p.on('pageerror', e => failures.push(e.message));
      await p.goto(url, { waitUntil:'domcontentloaded', timeout:60000 });
      const wordDialog = p.getByRole('dialog', { name: /Word by word/ });
      const occurrence = p.getByRole('dialog', { name:'Every verse with this word' });
      async function openWord(verse) {
        const opener = p.locator('#v-'+verse+' button.aleph[aria-label*="word by word"]');
        await opener.waitFor({timeout:30000});
        await p.waitForTimeout(700);
        await opener.click();
        try { await wordDialog.waitFor({timeout:3000}); }
        catch { await opener.focus(); await opener.press('Enter'); await wordDialog.waitFor({timeout:5000}); }
      }
      async function close(dialog) {
        await dialog.getByRole('button', { name:'Close', exact:true }).click();
        await dialog.waitFor({ state:'hidden' });
      }
      async function navigate(book, chapter, verse) {
        await p.getByLabel('Book', { exact:true }).selectOption(book);
        await p.getByLabel('Chapter',{exact:true}).selectOption(String(chapter));
        await openWord(verse);
      }
      const card = n => wordDialog.locator('.inter-card').filter({hasText:new RegExp('Word no\\. '+n+'(?: ·|$)')}).first();
      await openWord(1);
      await expectEntry(card('H430'), 'H430');
      await card('H430').getByRole('button', {name:/Every verse with this word/}).click();
      await occurrence.waitFor();
      await expectEntry(occurrence.locator('p.t-text').first(),'H430',{hasWordNumber:false});
      await expectEntry(occurrence.locator('.inter-def'),'H430');
      await close(occurrence);
      await close(wordDialog);

      // Catalogue cards retain their original (Task 4 held) note, but the
      // selected underlying dictionary word gets exactly the sourced meaning.
      const tag = p.getByRole('dialog',{name:'God (Hebrew: Elohim)',exact:true});
      await p.locator('#v-1 .marked-word').first().click();
      await tag.waitFor();
      await expectEntry(tag.locator('.inter-def'),'H430');
      await close(tag);
      // Cross-reference and unsupported meaning actions: all word information
      // and the occurrence button survive absent lexical wording.
      await navigate('EZR',4,15);
      await expectEntry(card('H2'),'H2');
      assert.match(await card('H2').innerText(),/H1 \(source cross-reference\)/);
      await close(wordDialog);
      await navigate('JDG',5,22);
      const omitted = card('H47');
      await omitted.waitFor();
      await expectEntry(omitted,'H47');
      assert.ok(await omitted.getByRole('button',{name:/Every verse with this word/}).count());
      assert.match(await omitted.innerText(),/In the King James Bible:/);
      await omitted.getByRole('button',{name:/Every verse with this word/}).click();
      await occurrence.waitFor();
      await expectEntry(occurrence.locator('.inter-def'),'H47');
      assert.equal(await occurrence.locator(':scope > p.t-text').count(),0);
      await close(occurrence);
      await close(wordDialog);
      // A Greek word is sourced from the Greek dictionary, not Hebrew.
      await navigate('MAT',24,12);
      await expectEntry(card('G26'),'G26');
      await close(wordDialog);
      console.log('PASS: '+viewport.width+'×'+viewport.height+' direct Hebrew/Greek, occurrence heading/strip, tag strip, cross-ref and missing meaning');
      await p.close();
    }
    assert.deepEqual(failures,[]);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });
