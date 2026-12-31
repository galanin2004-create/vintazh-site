import type { MetadataRoute } from "next";
import { items } from "@/data/items";
import { canonicalUrl } from "@/lib/site";
import { isSold } from "@/lib/sold";
import { collections } from "@/lib/collections";
import { journalArticles, journalDate } from "@/lib/journal";

/* Нужно для статической сборки (output: export). */
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/catalog", "/sold", "/about", "/visit", "/contacts", "/oferta", "/privacy", "/journal"].map((path) => ({
    url: canonicalUrl(path),
    changeFrequency: path === "/catalog" || path === "/sold" ? ("weekly" as const) : ("monthly" as const),
    priority: path === "" ? 1 : path === "/oferta" || path === "/privacy" ? 0.3 : 0.8,
  }));

  const cards = items.map((item) => ({
    url: canonicalUrl(`/catalog/${item.slug}`),
    lastModified: item.addedAt,
    changeFrequency: "weekly" as const,
    priority: isSold(item) ? 0.3 : 0.7,
  }));

  const groups = collections.map(({ slug }) => ({ url: canonicalUrl(`/collections/${slug}`), changeFrequency: "weekly" as const, priority: 0.8 }));
  const articles = journalArticles.map((article) => ({ url: canonicalUrl(`/journal/${article.slug}`), lastModified: journalDate(article), changeFrequency: "monthly" as const, priority: 0.7 }));
  return [...pages, ...groups, ...articles, ...cards];
}
