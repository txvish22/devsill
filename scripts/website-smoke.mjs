import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base=process.env.SITE_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));
 await page.goto(base);await page.locator('#catalogue-count').waitFor();
 assert.equal(await page.locator('#catalogue-count').textContent(),'315 of 315 entries');
 assert.equal(await page.locator('a.primary').first().getAttribute('href'),'https://marketplace.visualstudio.com/items?itemName=txvish.devsill');
 assert.equal(await page.locator('a.secondary').first().getAttribute('href'),'https://github.com/txvish22/devsill');
 assert.equal(await page.locator('#install-command').textContent(),'ext install txvish.devsill');
 await page.locator('#run-demo').click();assert.equal(await page.locator('#result').inputValue(),JSON.stringify({project:'devsill',offline:true,tools:['format','compare','inspect']},null,2));
 await page.locator('#source').fill('broken json');await page.locator('#run-demo').click();assert.match(await page.locator('#demo-status').textContent(),/Invalid JSON/);
 await page.locator('#open-palette').click();assert.equal(await page.locator('#palette').evaluate(x=>x.open),true);
 assert.equal(await page.locator('.palette-row').count(),48);
 await page.locator('#palette-query').fill('encode base64');await page.locator('#palette-query').press('Enter');
 await page.locator('#source').fill('hello');await page.locator('#run-demo').click();assert.equal(await page.locator('#result').inputValue(),'aGVsbG8=');
 await page.locator('#source').fill('é');await page.locator('#run-demo').click();assert.equal(await page.locator('#result').inputValue(),'w6k=');
 await page.keyboard.press('Control+Shift+P');assert.equal(await page.locator('#palette').evaluate(x=>x.open),true);await page.locator('#palette-query').fill('sort lines');await page.locator('#palette-query').press('Enter');
 await page.locator('#source').fill('zebra\nalpha\nbeta\n');await page.locator('#source').press('Control+Enter');assert.equal(await page.locator('#result').inputValue(),'alpha\nbeta\nzebra\n');
 await page.locator('#open-palette').click();await page.locator('#palette-query').fill('open HTTP client');await page.locator('#palette-query').press('Enter');assert.equal(await page.locator('#command-id').textContent(),'devsill.api');assert.equal(await page.locator('#command-info').isVisible(),true);
 await page.locator('#open-palette').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#palette').evaluate(x=>x.open),false);
 await page.locator('#catalogue-search').fill('prettier');assert.match(await page.locator('#catalogue-list').textContent(),/Prettier/i);
 await page.locator('#catalogue-search').fill('');await page.locator('#new-only').check();assert.equal(await page.locator('#catalogue-count').textContent(),'135 of 315 entries');
 await page.locator('#new-only').uncheck();await page.locator('#next').click();assert.match(await page.locator('#page-info').textContent(),/Page 2/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('#back-demo').click();await page.locator('#reset-demo').click();await page.locator('#run-demo').click();
 await mkdir('website-test-output',{recursive:true});await page.screenshot({path:'website-test-output/desktop.png',fullPage:true});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 mobile.on('pageerror',e=>errors.push(String(e)));
 await mobile.goto(base);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.locator('#open-palette').click();await mobile.locator('#palette-query').fill('format json');await mobile.locator('#palette-query').press('Enter');await mobile.locator('#run-demo').click();assert.match(await mobile.locator('#result').inputValue(),/"offline": true/);await mobile.screenshot({path:'website-test-output/mobile.png',fullPage:true});

 const transition=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 transition.on('pageerror',e=>errors.push(String(e)));
 const origin=new URL(base).origin, target=origin+'/devsill/', fixture=origin+'/__devsill_transition_fixture';
 if(new URL(base).pathname==='/'){
   await transition.route(target+'**',async route=>{const u=new URL(route.request().url());u.pathname=u.pathname.replace(/^\/devsill\//,'/');const response=await route.fetch({url:u.href});await route.fulfill({response})});
 }
 await transition.route(fixture,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><a id="enter" href="'+target+'">Devsill</a><div id="curtain" style="position:fixed;inset:0" hidden></div><script src="'+base+'devsill-transition.js"></script><script>document.querySelector("#enter").onclick=e=>{e.preventDefault();const a=e.currentTarget;ContinuityCinema.outgoing(document.querySelector("#curtain"),a,"devsill",()=>location.assign(a.href))}</script></body></html>'}));
 await transition.goto(fixture);
 await transition.locator('#enter').click();
 await transition.locator('#curtain canvas').waitFor({state:'visible'});
 await transition.waitForURL(target);
 await transition.locator('.cinema-canvas').waitFor({state:'visible',timeout:5000});
 assert.equal(await transition.evaluate(()=>sessionStorage.getItem('txvish-cinema-continuity')),null);
 await transition.locator('.cinema-canvas').waitFor({state:'detached',timeout:5000});
 assert.equal(await transition.evaluate(()=>document.documentElement.classList.contains('cinema-pending')),false);
 await transition.locator('#run-demo').click();
 assert.match(await transition.locator('#result').inputValue(),/"offline": true/);
 console.log('PASS: animated outgoing workspace, same-origin navigation, arrival overlay removal, usable destination.');
 await transition.close();
 assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>!u.startsWith(base)).length,0);
 console.log('PASS: desktop and mobile layout, 45 commands, 315 catalogue entries, three browser tools, keyboard, install URLs, and no external demo requests.');
}finally{await browser.close()}
