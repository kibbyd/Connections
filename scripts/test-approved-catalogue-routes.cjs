// UI regression test of the approved catalogue eligibility data. Run against
// the actual Next reader (npm run dev), with Playwright/Chromium available.
// PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE may point to local installations.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage({ viewport: {width: 1160, height: 900} });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const url = process.env.TEST_URL || "http://127.0.0.1:3000";
  const choose = async (book, chapter, v) => {
    const bs = page.getByRole("combobox", {name: "Book", exact: true});
    const cs = page.getByRole("combobox", {name: "Chapter", exact: true});
    await bs.selectOption(book);
    await cs.selectOption(String(chapter));
    await page.waitForFunction(([b,c]) => document.querySelector('select[aria-label="Book"]').value === b &&
      document.querySelector('select[aria-label="Chapter"]').value === String(c) &&
      document.querySelector('.ref').textContent.includes(` ${c} · Berean`), [book,chapter]);
    const verse = page.locator(`#v-${v}`);
    await verse.waitFor();
    return verse;
  };
  const openWeb = async (v) => {
    await page.getByRole("button", {name:`Study verse ${v}`, exact:true}).click();
    await page.getByRole("button", {name:`Connections for verse ${v}`, exact:true}).click();
    await page.getByRole("dialog", {name:/^Connections for /}).waitFor();
    await page.locator(".web-note-empty").filter({hasText:"Loading connections"}).waitFor({state:"hidden"});
    await page.waitForFunction(() => !document.querySelector(".web-centre-card p")?.textContent?.includes("Loading"));
  };
  const group = (label) => page.locator(".web-note-group").filter({ has: page.locator(".web-group-title").filter({hasText:new RegExp("^\\s*" + label.replace(/[.*+?^$${}()|[\]\\]/g,"\\$&") + "\\s*$")})});
  const refs = async label => {
    if (!(await group(label).count())) console.log("CURRENT WEB HEADINGS",await page.locator(".web-group-title").allTextContents());
    await group(label).waitFor();
    return await group(label).locator(".web-node-ref").allTextContents();
  };
  const closeWeb = async () => { await page.locator(".web-modal").getByRole("button", {name:"Close", exact:true}).click(); await page.locator(".web-modal").waitFor({state:"hidden"}); };
  const card = () => page.locator(".transmission[role='dialog']").last();
  const closeCard = async () => { await card().getByRole("button", {name:"Close", exact:true}).click(); await page.locator(".transmission[role='dialog']").waitFor({state:"hidden"}); };
  const checkCardRef = async (book, verse) => {
    const group = card().locator(".occ-book").filter({has: page.locator(".occ-book-name").filter({hasText:new RegExp("^"+book+"$")})});
    return await group.getByRole("button", {name: verse, exact:true}).count();
  };

  await page.goto(url, {waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector('select[aria-label="Book"]').options.length === 66);
  // A nontransitive example: GEN 30:20 can connect to both NUM 26:27 and
  // GEN 46:14 under Zebulun; NUM 26:27 ↔ GEN 46:14 was excluded.
  const za = await choose("GEN",30,20);
  await za.getByRole("button",{name:"Connections for verse 20",exact:true,includeHidden:true}).waitFor({state:"attached"});
  await openWeb(20);
  const start = await refs("Person: Zebulun");
  assert(start.includes("Numbers 26:27") && start.includes("Genesis 46:14"));
  await group("Person: Zebulun").getByRole("button",{name:/Numbers 26:27/}).click();
  await page.getByRole("dialog",{name:"Connections for Numbers 26:27",exact:true}).waitFor();
  const after = await refs("Person: Zebulun");
  assert(after.includes("Genesis 30:20") && !after.includes("Genesis 46:14"), after.join(", "));
  await closeWeb();
  await za.getByRole("button",{name:"Person: Zebulun",exact:true}).click();
  await page.getByRole("dialog",{name:"Zebulun",exact:true}).waitFor();
  await card().locator(".occ-book-name").filter({hasText:"Numbers"}).waitFor();
  assert.equal(await checkCardRef("Genesis","46:14"),1);
  await card().locator(".occ-book").filter({has: page.locator(".occ-book-name").filter({hasText:/^Numbers$/})}).getByRole("button",{name:"26:27",exact:true}).click();
  await card().locator(".occ-ref-line").filter({hasText:"Numbers 26:27"}).waitFor();
  await card().locator(".occ-book-name").filter({hasText:/^Genesis$/}).waitFor();
  assert.equal(await checkCardRef("Genesis","30:20"),1);
  assert.equal(await checkCardRef("Genesis","46:14"),0);
  await closeCard();

  // Verify the removed pair in the opposite direction too; the good
  // GEN 30:20 sibling remains present.
  await choose("GEN",46,14);
  await openWeb(14);
  const rev = await refs("Person: Zebulun");
  assert(rev.includes("Genesis 30:20") && !rev.includes("Numbers 26:27"));
  await closeWeb();

  // Same-telling pairs no longer exist in a tag card. Other proven
  // tellings, and their own exact routes, remain.
  const m = await choose("MAT",26,6);
  await openWeb(6);
  const event = await refs("Same event: Anointing at Bethany");
  assert(event.includes("Mark 14:3") && !event.includes("Matthew 26:7"));
  await closeWeb();
  if (!(await m.getByRole("button",{name:"Same event: Anointing at Bethany",exact:true}).count())) await m.getByRole("button",{name:"Study verse 6",exact:true}).click();
  await m.getByRole("button",{name:"Same event: Anointing at Bethany",exact:true}).click();
  await page.getByRole("dialog",{name:"Anointing at Bethany",exact:true}).waitFor();
  await card().locator(".occ-book-name").filter({hasText:/^Mark$/}).waitFor();
  assert.equal(await checkCardRef("Matthew","26:7"),0);
  await card().locator(".occ-book").filter({has: page.locator(".occ-book-name").filter({hasText:/^Mark$/})}).getByRole("button",{name:"14:3",exact:true}).click();
  await card().locator(".occ-ref-line").filter({hasText:"Mark 14:3"}).waitFor();
  await card().locator(".occ-book-name").filter({hasText:/^Matthew$/}).waitFor();
  assert.equal(await checkCardRef("Mark","14:4"),0);
  assert.equal(await checkCardRef("Matthew","26:6"),1);
  await closeCard();

  // Whole-set removal and explicit approved lineage reclassification.
  await choose("MAT",1,1);
  await openWeb(1);
  assert((await refs("Lineage: Jesus")).includes("Luke 3:23"));
  assert.equal(await group("Family lists: Family line of Jesus").count(),0);
  assert((await refs("Person: Jesus")).includes("Luke 3:23"));
  await closeWeb();
  const p = await choose("PSA",14,1);
  assert.equal(await p.getByRole("button",{name:/The Fool Says in His Heart/}).count(),0);
  // Removed routes no longer give a connection mark, but source card note
  // and source verse remain when the carrier itself was not removed.
  const lone = await choose("1CH",3,3);
  await lone.getByRole("button",{name:"Study verse 3",exact:true}).click();
  await lone.getByRole("button",{name:/David's Sons Born in Hebron/}).waitFor();
  assert.equal(await lone.getByRole("button",{name:"Connections for verse 3",exact:true,includeHidden:true}).count(),0);
  await lone.getByRole("button",{name:/David's Sons Born in Hebron/}).click();
  await page.getByRole("dialog",{name:"David's Sons Born in Hebron",exact:true}).waitFor();
  await card().locator(".occ-ref-line").filter({hasText:"1 Chronicles 3:3"}).waitFor();
  assert.equal(await card().locator(".occ-refs button").count(),0);
  assert(await card().getByRole("button",{name:"Next",exact:true}).isDisabled());
  await closeCard();

  // Existing directional quotation and independent interlinear word
  // occurrence links are unchanged and continue to work.
  await choose("MAT",4,4);
  await openWeb(4);
  await page.locator(".web-card").filter({hasText:"Deuteronomy 8:3"}).first().waitFor();
  await closeWeb();
  const g = await choose("GEN",1,1);
  await g.getByRole("button",{name:"Study verse 1",exact:true}).click();
  await g.getByRole("button",{name:/word by word, verse 1$/}).click();
  await page.getByRole("dialog",{name:/Word by word, Genesis 1:1/}).waitFor();
  await card().getByRole("button",{name:/Every verse with this word/}).first().waitFor();
  await card().getByRole("button",{name:/Every verse with this word/}).first().click();
  await page.getByRole("dialog",{name:"Every verse with this word",exact:true}).waitFor();
  assert(await card().locator(".occ-ref").count() > 0);
  await card().getByRole("button",{name:"Close",exact:true}).click();
  await closeCard();

  // Network failure must fail closed. A card opens at its original verse
  // but cannot show any unverified related destination.
  await page.route("**/data/catalogue-routes/GEN.json", route => route.fulfill({status:503,body:"unavailable"}));
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector('select[aria-label="Book"]').options.length===66);
  const fail = await choose("GEN",30,20);
  await fail.getByRole("button",{name:"Person: Zebulun",exact:true}).waitFor();
  assert.equal(await fail.getByRole("button",{name:"Connections for verse 20",exact:true,includeHidden:true}).count(),0);
  await fail.getByRole("button",{name:"Person: Zebulun",exact:true}).click();
  await card().locator(".occ-ref-line").waitFor();
  assert.equal(await card().locator(".occ-refs button").count(),0);
  assert(await card().getByRole("button",{name:"Next",exact:true}).isDisabled());
  assert.deepEqual(errors, []);
  console.log("PASS: pair-specific graph both directions, nontransitive card stepping, retained event, same-telling removal, whole-set removal, lineage, mark, quote/word route, fail-closed; no page errors.");
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
