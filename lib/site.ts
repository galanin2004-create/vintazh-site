/**
 * Адрес сайта — для canonical, Open Graph и sitemap.
 *
 * По умолчанию текущий публичный домен. При переезде менять значение
 * NEXT_PUBLIC_SITE_URL в workflow и одновременно проверять canonical и sitemap.
 */
export const SITE =
  (process.env.NEXT_PUBLIC_SITE_URL ?? "https://vintazh.site-chas.ru").replace(/\/+$/, "");

/** Статика на хостинге использует завершающий слеш. Без query и hash. */
export function canonicalUrl(path = "/"): string {
  const clean = path.split(/[?#]/, 1)[0].replace(/^\/+|\/+$/g, "");
  return clean ? `${SITE}/${clean}/` : `${SITE}/`;
}

/** Абсолютный адрес публичного файла, без завершающего слеша. */
export const publicAssetUrl = (path: string) => `${SITE}/${path.replace(/^\/+/, "")}`;
