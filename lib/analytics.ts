/** Phase 1: aggregate public page views only. No raw search, hash or referrer. */
export const ANALYTICS_ORIGIN = "https://vintazh.site-chas.ru";
export const CONSENT_KEY = "vintazh.analytics.choice.v1";
export const CHOICE_EVENT = "vintazh:analytics-settings";
const SCRIPT_URL = "https://mc.yandex.ru/metrika/tag.js";
export type ConsentChoice = "allowed" | "denied" | null;
type Ym = ((id: number, method: string, ...args: unknown[]) => void) & {
  a?: unknown[][];
  l?: number;
};

const baseRoutes = ["/", "/catalog/", "/sold/", "/about/", "/visit/", "/contacts/", "/journal/"];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function publicAnalyticsPaths(
  itemSlugs: readonly string[], collectionSlugs: readonly string[], journalSlugs: readonly string[],
): string[] {
  return [
    ...baseRoutes,
    ...itemSlugs.filter((slug) => slugPattern.test(slug)).map((slug) => "/catalog/" + slug + "/"),
    ...collectionSlugs.filter((slug) => slugPattern.test(slug)).map((slug) => "/collections/" + slug + "/"),
    ...journalSlugs.filter((slug) => slugPattern.test(slug)).map((slug) => "/journal/" + slug + "/"),
  ];
}

/** Exact canonical allowlist. Deliberately skip all querystrings (including UTM)
 * and fragments, as well as legal, checkout, preview and unknown URLs. */
export function safePublicUrl(href: string, paths: ReadonlySet<string>): string | null {
  try {
    const u = new URL(href);
    if (u.origin !== ANALYTICS_ORIGIN || u.username || u.password ||
        u.href.includes("?") || u.href.includes("#")) return null;
    const canonicalPath = u.pathname.endsWith("/") ? u.pathname : u.pathname + "/";
    return paths.has(canonicalPath) ? ANALYTICS_ORIGIN + canonicalPath : null;
  } catch {
    return null;
  }
}

// Only admit documents with no referrer, a known public gallery route, or a
// well-known origin-only referrer. Only the exact allowlisted origin can be sent.
const originOnlyReferrers = new Set([
  "https://yandex.ru/", "https://ya.ru/", "https://www.google.com/", "https://www.google.ru/",
  "https://www.bing.com/", "https://search.mail.ru/", "https://vk.com/", "https://t.me/",
]);
export function safeDocumentReferrer(referrer: string, paths: ReadonlySet<string>) {
  return !referrer || Boolean(safePublicUrl(referrer, paths)) || originOnlyReferrers.has(referrer);
}

export const DISABLED_INIT_OPTIONS = Object.freeze({
  defer: true,
  clickmap: false,
  trackLinks: false,
  accurateTrackBounce: false,
  webvisor: false,
  ecommerce: false,
  trackHash: false,
  sendTitle: false,
  disableYtm: true,
  childIframe: false,
});

type AnalyticsWindow = Window & { ym?: Ym } & Record<string, unknown>;

/** Fail closed: no storage access, no script, no tracking, no fallback beacon.
 * Once the tag has been requested and revoked, or a document reaches a nonpublic
 * or query/hash URL, never reinitialise in that document. A fresh public page
 * load is needed (including when navigating back from checkout).
 *
 * The history guard runs BEFORE ordinary pushState/replaceState, including
 * catalog filters, while the actual checkout link uses a full navigation.
 * The documented disable flag plus destruct stop the SDK on unsafe transitions.
 */
export function createPublicAnalytics(
  browser: Window,
  document: Document,
  id: number,
  publicPaths: readonly string[],
  onChoice: (choice: ConsentChoice, failed?: boolean) => void,
) {
  const win = browser as unknown as AnalyticsWindow;
  const paths = new Set(publicPaths);
  const flag = "disableYaCounter" + id;
  let choice: ConsentChoice = null;
  let blockedDocument = !safeDocumentReferrer(document.referrer, paths);
  const initialSource = originOnlyReferrers.has(document.referrer) ? document.referrer : "";
  let disposed = false;
  let everRequested = false;
  let script: HTMLScriptElement | undefined;
  let stub: Ym | undefined;
  let installed = false;
  let lastUrl: string | null = null;
  win[flag] = true;

  const safeNow = () => safePublicUrl(browser.location.href, paths);
  const consenting = () => !disposed && !blockedDocument && choice === "allowed" && readChoice() === "allowed" && safeNow() !== null;

  function stop(permanent = false) {
    if (permanent || everRequested) blockedDocument = true;
    // The documented SDK stop method, then block any later sends/re-init.
    // Run before history commits a prohibited URL whenever possible.
    if (installed && typeof win.ym === "function" && win.ym !== stub) {
      try { win.ym(id, "destruct"); } catch { /* still disable below */ }
    }
    installed = false;
    win[flag] = true;
    lastUrl = null;
    if (script) {
      script.onload = null;
      script.onerror = null;
      script.remove();
      script = undefined;
    }
    if (stub) {
      stub.a = [];
      if (win.ym === stub) delete win.ym;
    }
  }

  function hit(url: string) {
    if (!installed || !consenting() || safeNow() !== url || url === lastUrl) return;
    if (typeof win.ym !== "function" || win.ym === stub) { stop(true); return; }
    try {
      // Only a fixed origin from the allowlist or the previous canonical public route.
      win.ym(id, "hit", url, { referer: lastUrl ?? initialSource, title: "" });
      lastUrl = url;
    } catch { stop(true); }
  }

  function load() {
    if (!consenting() || everRequested) return;
    if (typeof win.ym === "function" || document.querySelector('script[src="' + SCRIPT_URL + '"]')) {
      // Another owner of the SDK is unexpected on this site; don't touch it.
      stop(true);
      return;
    }
    everRequested = true;
    // Existing standard queue shape, without queuing a hit or init during load:
    // revoke/unsafe navigation before load completes cannot flush pending data.
    stub = ((...args: unknown[]) => { if (stub) (stub.a ??= []).push(args); }) as Ym;
    stub.l = Date.now();
    win.ym = stub;
    script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = SCRIPT_URL;
    script.onload = () => {
      const current = safeNow();
      if (!current || !consenting() || typeof win.ym !== "function" || win.ym === stub) {
        stop(true);
        return;
      }
      try {
        win[flag] = false;
        installed = true;
        win.ym(id, "init", { ...DISABLED_INIT_OPTIONS, url: current, referrer: initialSource });
        hit(current);
      } catch { stop(true); }
    };
    script.onerror = () => stop(true);
    // Keep disable flag true while the third-party library loads. Clear it only
    // synchronously before explicit init if consent/location still qualify.
    document.head.appendChild(script);
  }

  function routeChanged() {
    const current = safeNow();
    if (!current) { stop(true); return; }
    if (consenting()) {
      if (installed) hit(current);
      else load();
    } else if (everRequested && !blockedDocument) stop(true);
  }

  function readChoice(): ConsentChoice {
    try {
      const stored = browser.localStorage.getItem(CONSENT_KEY);
      return stored === "allowed" || stored === "denied" ? stored : null;
    } catch { return null; }
  }

  function grantOrRefuse(next: Exclude<ConsentChoice, null>) {
    if (disposed) return false;
    let failed = false;
    try {
      browser.localStorage.setItem(CONSENT_KEY, next);
      if (readChoice() !== next) throw new Error("storage unavailable");
    } catch {
      failed = true;
      // Try removing any previous grant if storing refusal failed.
      try { browser.localStorage.removeItem(CONSENT_KEY); } catch { /* fail closed now */ }
    }
    choice = failed ? "denied" : next;
    if (choice !== "allowed") stop();
    onChoice(choice, failed);
    routeChanged();
    return !failed;
  }

  function storageChanged(event: StorageEvent) {
    if (event.key !== CONSENT_KEY && event.key !== null) return;
    choice = readChoice();
    if (choice !== "allowed") stop();
    onChoice(choice);
    routeChanged();
  }

  // Capture before the history change. Preserve Next.js native wrappers and args.
  const historyRestorers: (() => void)[] = [];
  for (const method of ["pushState", "replaceState"] as const) {
    const original = browser.history[method];
    const guarded = function (this: History, ...args: Parameters<History[typeof method]>) {
      if (args[2] !== null && args[2] !== undefined) {
        try {
          const destination = new URL(String(args[2]), browser.location.href).href;
          if (!safePublicUrl(destination, paths)) stop(true);
        } catch { stop(true); }
      }
      const result = original.apply(this, args);
      routeChanged();
      return result;
    };
    browser.history[method] = guarded;
    historyRestorers.push(() => {
      if (browser.history[method] === guarded) browser.history[method] = original;
    });
  }

  const onPageHide = () => stop(true);
  browser.addEventListener("popstate", routeChanged);
  browser.addEventListener("hashchange", routeChanged);
  browser.addEventListener("vintazh:urlchange", routeChanged);
  browser.addEventListener("storage", storageChanged);
  browser.addEventListener("pagehide", onPageHide);
  browser.addEventListener("pageshow", routeChanged);

  choice = readChoice();
  onChoice(choice);
  routeChanged();

  return {
    routeChanged,
    choose: grantOrRefuse,
    eligible: () => !blockedDocument && safeNow() !== null,
    dispose: () => {
      disposed = true;
      stop(true);
      browser.removeEventListener("popstate", routeChanged);
      browser.removeEventListener("hashchange", routeChanged);
      browser.removeEventListener("vintazh:urlchange", routeChanged);
      browser.removeEventListener("storage", storageChanged);
      browser.removeEventListener("pagehide", onPageHide);
      browser.removeEventListener("pageshow", routeChanged);
      historyRestorers.reverse().forEach((restore) => restore());
    },
  };
}
