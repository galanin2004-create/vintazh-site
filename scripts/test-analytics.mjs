/** Pure tests: no browser or network, fake tag and history only. */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ANALYTICS_ORIGIN as SITE, CONSENT_KEY, createPublicAnalytics, publicAnalyticsPaths,
  safePublicUrl, safeDocumentReferrer, DISABLED_INIT_OPTIONS,
} from "../lib/analytics.ts";

const paths = publicAnalyticsPaths(["one-item", "crm-real-item", "not/valid", "x?secret"], ["real-group"], ["real-guide"]);
const allow = new Set(paths);
const id = 116562940;
const disable = "disableYaCounter" + id;

function harness({ url = SITE + "/", consent, referrer = "", storageFailure = false } = {}) {
  const values = new Map(consent ? [[CONSENT_KEY, consent]] : []);
  const scripts = [], calls = [], choices = [];
  let active;
  const win = Object.assign(new EventTarget(), {
    location: { href: url },
    localStorage: {
      getItem(key) { if (storageFailure) throw Error("blocked"); return values.get(key) ?? null; },
      setItem(key, value) { if (storageFailure) throw Error("blocked"); values.set(key, value); },
      removeItem(key) { if (storageFailure) throw Error("blocked"); values.delete(key); },
    },
  });
  const navigate = (state, title, to) => { if (to != null) win.location.href = new URL(String(to), win.location.href).href; };
  win.history = { pushState: navigate, replaceState: navigate };
  const doc = {
    referrer,
    querySelector() { return active ?? null; },
    createElement(tag) {
      assert.equal(tag, "script");
      return { remove() { if (active === this) active = undefined; } };
    },
    head: { appendChild(s) { scripts.push(s); active = s; } },
  };
  const load = () => {
    const node = scripts.at(-1);
    win.ym = (...args) => { calls.push({ args, href: win.location.href, disabled: win[disable] }); };
    node.onload?.();
  };
  const controller = createPublicAnalytics(win, doc, id, paths, (...args) => choices.push(args));
  const emit = (name, key = CONSENT_KEY) => { const e = new Event(name); Object.defineProperty(e, "key", { value: key }); win.dispatchEvent(e); };
  return { win, doc, values, scripts, calls, choices, controller, load, emit };
}

test("only exact known production public paths are accepted", () => {
  for (const route of paths) {
    assert.equal(safePublicUrl(SITE + route, allow), SITE + route);
    if (route !== "/") assert.equal(safePublicUrl(SITE + route.slice(0, -1), allow), SITE + route);
  }
  for (const route of [
    "/order/", "/order/?item=one-item", "/order/done/", "/order/done/?id=123456",
    "/catalog/fake/", "/collections/fake/", "/journal/fake/", "/privacy/", "/oferta/",
    "/catalog/one-item/more/", "/catalog//one-item/", "/catalog/%6fne-item/",
    "/catalog/?utm_source=vk", "/catalog/?email=private@example.test", "/catalog/#token", "/?",
    "/#", "/api/secret/", "/crm/secret/", "/admin/", "/items.json", "/404/",
  ]) assert.equal(safePublicUrl(SITE + route, allow), null, route);
  for (const origin of ["http://vintazh.site-chas.ru", "https://vintazh-crm.site-chas.ru", "https://example.test", "https://user:pass@vintazh.site-chas.ru"]) {
    assert.equal(safePublicUrl(origin + "/", allow), null);
  }
  assert.ok(!paths.some(p => p.includes("not/valid") || p.includes("?")));
});

test("dangerous source URLs cannot load analytics even on a public destination", () => {
  for (const referrer of [SITE + "/order/?email=private@example.test", SITE + "/order/", SITE + "/catalog/?secret=1", "https://unknown.example.test/", "https://yandex.ru/search/?text=secret"]) {
    assert.equal(safeDocumentReferrer(referrer, allow), false);
    const h = harness({ consent: "allowed", referrer });
    assert.equal(h.scripts.length, 0);
    h.controller.choose("allowed");
    assert.equal(h.scripts.length, 0);
  }
  for (const referrer of ["", SITE + "/catalog/", "https://yandex.ru/", "https://www.google.com/"]) {
    assert.equal(safeDocumentReferrer(referrer, allow), true);
  }
});

test("first visit and refusal do not request the tag, even after navigation", () => {
  const h = harness();
  assert.equal(h.scripts.length, 0);
  assert.equal(h.win[disable], true);
  assert.equal(h.controller.choose("denied"), true);
  assert.equal(h.values.get(CONSENT_KEY), "denied");
  h.win.history.pushState(null, "", "/catalog/");
  assert.equal(h.scripts.length, 0);
  assert.equal(h.calls.length, 0);
  assert.equal(harness({ consent: "denied" }).scripts.length, 0);
});

test("explicit valid opt-in loads once; no queued hits while loading; safe init and deduplicated hit", () => {
  const h = harness();
  assert.equal(h.controller.choose("allowed"), true);
  assert.equal(h.scripts.length, 1);
  assert.equal(h.scripts[0].referrerPolicy, "no-referrer");
  assert.equal(h.scripts[0].src, "https://mc.yandex.ru/metrika/tag.js");
  assert.equal(h.win[disable], true);
  assert.equal(h.win.ym.a?.length ?? 0, 0);
  assert.equal(h.calls.length, 0);
  h.load();
  assert.deepEqual(h.calls.map(x => x.args), [
    [id, "init", { ...DISABLED_INIT_OPTIONS, url: SITE + "/", referrer: "" }],
    [id, "hit", SITE + "/", { referer: "", title: "" }],
  ]);
  h.controller.routeChanged(); h.emit("popstate");
  assert.equal(h.calls.length, 2);
  h.win.history.pushState(null, "", "/catalog/one-item/");
  assert.deepEqual(h.calls.at(-1).args, [id, "hit", SITE + "/catalog/one-item/", { referer: SITE + "/", title: "" }]);
  assert.equal(h.scripts.length, 1);
  for (const call of h.calls) assert.equal(call.disabled, false);
});

test("opt-in is not queued during delayed load and revocation aborts pending activation", () => {
  const h = harness({ consent: "allowed" });
  const lateLoad = h.scripts[0].onload;
  h.controller.choose("denied");
  h.load();
  lateLoad?.(); // callback even after removing element
  assert.equal(h.calls.length, 0);
  assert.equal(h.win[disable], true);
  h.controller.choose("allowed");
  assert.equal(h.scripts.length, 1);
  assert.equal(h.calls.length, 0);
});

test("revocation and cross-tab refusal destruct and disable; reopening cannot reload this document", () => {
  for (const crossTab of [false, true]) {
    const h = harness({ consent: "allowed" });
    h.load();
    if (crossTab) { h.values.set(CONSENT_KEY, "denied"); h.emit("storage"); }
    else h.controller.choose("denied");
    assert.deepEqual(h.calls.at(-1).args, [id, "destruct"]);
    assert.equal(h.win[disable], true);
    h.win.history.pushState(null, "", "/catalog/");
    h.controller.routeChanged();
    assert.equal(h.calls.filter(c=>c.args[1] === "hit").length, 1);
    h.controller.choose("allowed");
    assert.equal(h.scripts.length, 1);
  }
});

test("query/hash/private/unknown navigation destructs before URL change and never sends a prohibited hit", () => {
  for (const dest of ["/catalog/?email=private@example.test", "/order/?phone=secret", "/order/done/", "/unknown/", "/#private"]) {
    const h = harness({ consent: "allowed" }); h.load();
    h.win.history.replaceState(null, "", dest);
    assert.deepEqual(h.calls.at(-1).args, [id, "destruct"]);
    assert.equal(h.calls.at(-1).href, SITE + "/"); // before change
    assert.ok(h.win[disable]);
    h.win.history.pushState(null, "", "/catalog/");
    h.controller.routeChanged();
    assert.equal(h.calls.filter(x=>x.args[1] === "hit").length, 1);
  }
});

test("unknown direct loads never request SDK; transition from checkout to public remains off", () => {
  for (const url of [SITE + "/order/?id=secret", SITE + "/order/done/", SITE + "/catalog/missing/", SITE + "/catalog/?sort=price-asc", SITE + "/#secret", "http://localhost:3220/"]) {
    const h = harness({ url, consent: "allowed" });
    assert.equal(h.scripts.length, 0);
    h.win.history.pushState(null, "", SITE + "/catalog/");
    assert.equal(h.scripts.length, 0);
  }
});

test("popstate, hashchange and bfcache pagehide stop active tracker", () => {
  for (const event of ["popstate", "hashchange", "pagehide"]) {
    const h = harness({ consent: "allowed" }); h.load();
    if (event !== "pagehide") h.win.location.href = SITE + "/order/?secret=1";
    h.emit(event);
    assert.equal(h.calls.at(-1).args[1], "destruct");
    assert.equal(h.win[disable], true);
    h.win.location.href = SITE + "/"; h.emit("pageshow");
    assert.equal(h.calls.filter(x=>x.args[1] === "hit").length, 1);
  }
});

test("storage read/write failure means disabled and no script", () => {
  const h = harness({ consent: "allowed", storageFailure: true });
  assert.equal(h.scripts.length, 0);
  assert.equal(h.controller.choose("allowed"), false);
  assert.equal(h.scripts.length, 0);
  assert.deepEqual(h.choices.at(-1), ["denied", true]);
});

test("only fixed known referrer origins are sent for consenting public landings", () => {
  for (const source of ["https://yandex.ru/", "https://www.google.com/", "https://vk.com/"]) {
    const h = harness({ consent: "allowed", referrer: source });
    h.load();
    assert.equal(h.calls[0].args[2].referrer, source);
    assert.equal(h.calls[1].args[3].referer, source);
  }
  const internal = harness({consent: "allowed", referrer: SITE + "/catalog/"}); internal.load();
  assert.equal(internal.calls[1].args[3].referer, "");
  const query = harness({consent: "allowed", referrer: "https://yandex.ru/search/?text=private"});
  assert.equal(query.scripts.length, 0);
});
