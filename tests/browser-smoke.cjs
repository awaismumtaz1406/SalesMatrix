const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:900}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(process.env.SMOKE_URL || 'http://127.0.0.1:4173', {waitUntil:'domcontentloaded'});
    const nav = page.getByRole('navigation',{name:'Dashboard views'});
    await nav.waitFor();
    const skip = page.getByRole('link', {name:/skip to/i});
    assert.equal(await skip.count(), 1);
    await skip.focus();
    await page.keyboard.press('Enter');
    const target = await skip.getAttribute('href');
    assert.ok(target && target.startsWith('#'));
    assert.equal(await page.locator('[id]').evaluateAll((nodes, id) => nodes.filter(n => n.id === id).length, target.slice(1)), 1);
    assert.equal(await page.evaluate(() => document.activeElement?.id), target.slice(1), 'skip link must move keyboard focus to main content');
    await page.getByRole('heading',{name:'Executive overview',exact:true}).waitFor();
    // A native keyboard-only path must reach the dashboard navigation from the skip link.
    await skip.focus();
    let reachedNavigation = false;
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab');
      if (await nav.evaluate(n => n.contains(document.activeElement))) {
        reachedNavigation = true;
        break;
      }
    }
    assert.ok(reachedNavigation, 'dashboard navigation must be reachable through sequential Tab navigation');
    const tabs = nav.getByRole('button');
    assert.equal(await tabs.count(),9);
    // Navigation must expose unique, non-empty accessible labels for every view.
    const labels = await tabs.allTextContents();
    assert.equal(new Set(labels.map(label => label.trim())).size, 9);
    assert.ok(labels.every(label => label.trim().length > 0));
    for (let i = 0; i < labels.length; i++) {
      const name = labels[i].trim().replace(/\s+/g, ' ');
      const named = nav.getByRole('button', {name, exact:true});
      assert.equal(await named.count(), 1, `Expected unique accessible navigation name: ${name}`);
      assert.ok(await tabs.nth(i).and(named).count(), `Accessible name must match visible label: ${name}`);
    }
    assert.equal(await nav.locator('[aria-pressed="true"]').count(), 1);
    for (let i=0;i<9;i++) {
      const tab=tabs.nth(i);
      await tab.focus();
      await page.keyboard.press('Enter');
      assert.equal(await tab.getAttribute('aria-pressed'),'true');
      assert.equal(await nav.locator('[aria-pressed="true"]').count(),1);
    }
    const search=page.getByRole('textbox',{name:'Search transactions'});
    await search.fill('no-match-smoke-7b991');
    await page.getByText('No matching records found',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Clear All Filters',exact:true}).last().click();
    assert.equal(await search.inputValue(),'');
    await tabs.first().click();
    // regional drilldown smoke: keyboard activation must narrow the shared scope.
    const regionHeading = page.getByRole('heading', {name:'Regional revenue', exact:true});
    const regionPanel = regionHeading.locator('..');
    const regions = regionPanel.getByRole('button');
    assert.ok(await regions.count() > 1);
    await regions.first().focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => {
      const heading = [...document.querySelectorAll('h3')].find(h => h.textContent === 'Regional revenue');
      return heading?.parentElement?.querySelectorAll('button').length === 1;
    });
    await page.getByRole('button', {name:'Clear filters', exact:true}).click();
    await page.waitForFunction(() => {
      const heading = [...document.querySelectorAll('h3')].find(h => h.textContent === 'Regional revenue');
      return (heading?.parentElement?.querySelectorAll('button').length || 0) > 1;
    });
    await page.getByRole('heading',{name:'What-if scenario'}).waitFor();
    const slider=page.getByRole('slider',{name:/Revenue change/});
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await slider.inputValue(),'1');
    await page.getByRole('button',{name:'Reset scenario'}).click();
    assert.equal(await slider.inputValue(),'0');
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('heading',{name:'Executive overview',exact:true}).waitFor();
    assert.equal(await page.getByRole('main').count(), 1);
    // Verify mobile keyboard navigation still selects exactly one view.
    await tabs.last().focus();
    await page.keyboard.press('Enter');
    assert.equal(await tabs.last().getAttribute('aria-pressed'), 'true');
    assert.equal(await nav.locator('[aria-pressed="true"]').count(), 1);
    await tabs.first().focus();
    await page.keyboard.press('Enter');
    await page.getByRole('heading',{name:'Executive overview',exact:true}).waitFor();
    // Mobile content must not force horizontal scrolling of the entire document.
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile document overflows horizontally');
    assert.deepEqual(errors,[]);
    console.log('Browser smoke: nine views, keyboard selection, empty/reset filters, scenario controls, mobile render');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
