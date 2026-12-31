/** Browser integration tests against static build. ALL requests intercepted;
 * tracker is a fake function. No real visits, external requests or orders.
 * Run after production-like local STATIC_EXPORT build with Playwright available.
 */
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const SITE = "https://vintazh.site-chas.ru";
const TAG = "https://mc.yandex.ru/metrika/tag.js";
const KEY = "vintazh.analytics.choice.v1";
const ID = 116562940;
const FLAG = "disableYaCounter" + ID;
const OUT = path.resolve("out");
const slug = "palto-kozhanoe-anni-60";
const types = { ".html":"text/html; charset=utf-8", ".txt":"text/x-component; charset=utf-8", ".js":"application/javascript", ".css":"text/css", ".woff2":"font/woff2", ".json":"application/json", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png", ".svg":"image/svg+xml", ".xml":"text/xml" };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/usr/bin/chromium", headless: true, args:[
  "--no-sandbox","--disable-dev-shm-usage","--disable-background-networking","--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND",
] });
let sequence = 0;
const tests = [];
async function scenario(name, fn, options = {}) {
  const context = await browser.newContext({ viewport: options.viewport || {width:1280,height:820}, serviceWorkers:"block" });
  const calls = { tag:0, accidental:[], requests:0, post:[] };
  await context.route("**/*", async route => {
    const req = route.request();
    const u = new URL(req.url());
    calls.requests++;
    if (req.method() !== "GET" && req.method() !== "HEAD") { calls.post.push(req.method()+" "+u.origin+u.pathname); return route.abort(); }
    if (req.url() === TAG) {
      calls.tag++;
      return route.fulfill({ contentType:"application/javascript", body: "window.__mockYmCalls=[];window.ym=(...a)=>window.__mockYmCalls.push(a);" });
    }
    if (u.origin === "https://vintazh-crm.site-chas.ru" && u.pathname === "/api/availability")
      return route.fulfill({contentType:"application/json",body:JSON.stringify({ok:true,pay:true,taken:[],reserved:[]}),headers:{"access-control-allow-origin":"*"}});
    if (u.origin !== SITE) { calls.accidental.push(u.origin + u.pathname); return route.abort(); }
    const pathname = decodeURIComponent(u.pathname);
    let local = path.resolve(OUT, "." + pathname);
    if (!local.startsWith(OUT + path.sep) && local !== OUT) return route.abort();
    let status=200;
    try {
      const st = await stat(local);
      if (st.isDirectory()) local = path.join(local, req.headers().rsc === "1" ? "index.txt" : "index.html");
      await stat(local);
    } catch {
      const maybe = path.join(local, req.headers().rsc === "1" ? "index.txt" : "index.html");
      try { await stat(maybe); local=maybe; }
      catch { local=path.join(OUT,"404.html");status=404; }
    }
    return route.fulfill({status, contentType:types[path.extname(local)] || "application/octet-stream",body:await readFile(local)});
  });
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror", e=>errors.push(String(e)));
  const state={
    page, context, calls,
    async visit(p="/", extra={}) { await page.goto(SITE+p, {waitUntil:"load", ...extra}); await page.locator("footer").waitFor(); await page.waitForTimeout(100); },
    async pref() { await page.getByRole("button",{name:"Настройки статистики",exact:true}).click(); await page.getByRole("region",{name:"Настройки статистики посещений"}).waitFor(); },
    async choice(value) { await page.getByRole("button",{name:value,exact:true}).click(); },
    async getCalls() { return await page.evaluate(()=>window.__mockYmCalls||[]); },
    async waitForTrack() { await page.waitForFunction(()=>window.__mockYmCalls?.some(x=>x[1]==="hit")); },
    async waitForStop() { await page.waitForFunction(()=>window.__mockYmCalls?.some(x=>x[1]==="destruct")); },
  };
  try { await fn(state); assert.deepEqual(calls.accidental,[],"all external URLs must be blocked and not attempted"); assert.deepEqual(calls.post,[],"no order/payment calls"); assert.deepEqual(errors,[],"no JS errors"); tests.push(name); console.log("PASS",++sequence,name); }
  finally {await context.close();}
}
try {
  await scenario("first visit, refuse persists, footer reopen, explicit opt-in and equal buttons",async h=>{
    await h.visit();
    const panel=h.page.getByRole("region",{name:"Настройки статистики посещений"});
    await panel.waitFor();
    assert.equal(h.calls.tag,0); assert.deepEqual(await h.getCalls(),[]);
    const a=await h.page.getByRole("button",{name:"Разрешить",exact:true}).boundingBox();
    const b=await h.page.getByRole("button",{name:"Отказаться",exact:true}).boundingBox();
    assert.equal(a.width,b.width);assert.equal(a.height,b.height);
    await h.choice("Отказаться");await panel.waitFor({state:"hidden"});
    assert.equal(await h.page.evaluate(k=>localStorage.getItem(k),KEY),"denied");
    await h.page.reload({waitUntil:"load"});assert.equal(h.calls.tag,0);
    await h.pref();await h.choice("Разрешить");await h.waitForTrack();
    assert.equal(h.calls.tag,1);
    const calls=await h.getCalls();
    assert.deepEqual(calls.map(x=>x[1]),["init","hit"]);
    assert.equal(calls[0][0],ID);assert.equal(calls[0][2].url,SITE+"/");assert.equal(calls[0][2].referrer,"");
    for(const feature of ["webvisor","clickmap","trackLinks","ecommerce","accurateTrackBounce","trackHash","sendTitle"]) assert.equal(calls[0][2][feature],false);
    assert.equal(calls[0][2].defer,true);assert.equal(calls[0][2].disableYtm,true);
    assert.deepEqual(calls[1],[ID,"hit",SITE+"/",{referer:"",title:""}]);
    await h.pref();await h.choice("Отказаться");await h.waitForStop();assert.equal(await h.page.evaluate(flag=>window[flag],FLAG),true);
    await h.page.reload({waitUntil:"load"});assert.equal(h.calls.tag,1);assert.deepEqual(await h.getCalls(),[]);
  },{viewport:{width:390,height:844}});

  await scenario("public SPA route and actual catalog filter stop tracker before query", async h=>{
    await h.visit();await h.choice("Разрешить");await h.waitForTrack();
    const catalog=h.page.locator('a[href="/catalog/"]').filter({hasText:"Каталог"}).first();
    await catalog.click();await h.page.waitForURL(SITE+"/catalog/");
    await h.page.waitForFunction(site=>window.__mockYmCalls?.some(x=>x[1]==="hit" && x[2]===site+"/catalog/"),SITE);
    assert.equal(h.calls.tag,1,"SPA should not load a second tag");
    assert.equal((await h.getCalls()).filter(x=>x[1]==="hit").length,2);
    await h.page.getByRole("combobox",{name:"Порядок показа"}).selectOption("price-asc");
    await h.page.waitForURL(SITE+"/catalog/?sort=price-asc");await h.waitForStop();
    assert.equal(await h.page.evaluate(flag=>window[flag],FLAG),true);
    await h.page.getByRole("combobox",{name:"Порядок показа"}).selectOption("new");await h.page.waitForURL(SITE+"/catalog/");
    assert.equal((await h.getCalls()).filter(x=>x[1]==="hit").length,2);
  });

  await scenario("item to checkout native navigation, no new SDK, no submitting forms",async h=>{
    await h.visit("/catalog/"+slug+"/");await h.choice("Разрешить");await h.waitForTrack();
    const itemCall=(await h.getCalls()).at(-1);assert.equal(itemCall[2],SITE+"/catalog/"+slug+"/");
    const cta=h.page.locator('a[href="/order/?item='+slug+'"]');
    assert.equal(await cta.count(),1);
    await cta.click();await h.page.waitForURL(SITE+"/order/?item="+slug);await h.page.waitForLoadState("load");
    assert.equal(h.calls.tag,1);assert.deepEqual(await h.getCalls(),[]);
    assert.equal(await h.page.evaluate(flag=>window[flag],FLAG),true);
    await h.pref();assert.match(await h.page.getByRole("region",{name:"Настройки статистики посещений"}).innerText(),/На этой странице статистика не собирается/);
  });

  for (const route of ["/order/?item="+slug,"/order/done/","/catalog/?utm_source=vk","/catalog/#secret","/unknown-page/","/privacy/","/oferta/"]) {
    await scenario("stored grant does not load tracker on "+route,async h=>{
      await h.context.addInitScript(({key})=>localStorage.setItem(key,"allowed"),{key:KEY});
      await h.visit(route);
      assert.equal(h.calls.tag,0);assert.deepEqual(await h.getCalls(),[]);
      assert.equal(await h.page.evaluate(flag=>window[flag],FLAG),true);
    });
  }
  await scenario("public landing has sensitive checkout referrer: no tag",async h=>{
    await h.context.addInitScript(({key})=>localStorage.setItem(key,"allowed"),{key:KEY});
    await h.visit("/",{referer:SITE+"/order/?email=synthetic%40example.test"});
    assert.equal(h.calls.tag,0);assert.deepEqual(await h.getCalls(),[]);
  });
  await scenario("known search origin and newly published journal route", async h=>{
    await h.visit("/journal/kak-kupit-vintazh-s-dostavkoy-po-rossii/",{referer:"https://yandex.ru/"});
    await h.choice("Разрешить");await h.waitForTrack();
    const calls=await h.getCalls();
    assert.equal(calls[0][2].referrer,"https://yandex.ru/");
    assert.equal(calls[1][2],SITE+"/journal/kak-kupit-vintazh-s-dostavkoy-po-rossii/");
    assert.equal(calls[1][3].referer,"https://yandex.ru/");
  });
  console.log("BROWSER SCENARIOS",tests.length,"PASS; all network intercepted");
} finally { await browser.close(); }
