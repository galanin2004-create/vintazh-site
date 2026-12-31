import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { journalArticles, journalBySlug, journalDate, journalGroup } from "@/lib/journal";
import { canonicalUrl, publicAssetUrl } from "@/lib/site";
import { brand } from "@/lib/brand";
import { asset } from "@/lib/asset";
import { itemBySlug } from "@/data/items";
import { isSold } from "@/lib/sold";
import "../journal.css";

type Params = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return journalArticles.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const article = journalBySlug(slug);
  if (!article) return { title: "Материал не найден" };
  const path = canonicalUrl("/journal/" + slug);
  return {
    title: article.seoTitle,
    description: article.description,
    alternates: { canonical: path },
    openGraph: {
      type: "article", url: path, title: article.title, description: article.description,
      publishedTime: journalDate(article), ...(article.image ? { images: [{ url: publicAssetUrl(article.image.src), alt: article.image.alt }] } : {}),
    },
  };
}

export default async function JournalArticlePage({ params }: Params) {
  const { slug } = await params;
  const article = journalBySlug(slug);
  if (!article) notFound();
  const examples = article.examples.map(itemBySlug).filter((item) => item !== undefined);
  const pageUrl = canonicalUrl("/journal/" + slug);
  const ld = {
    "@context": "https://schema.org", "@type": "Article",
    headline: article.title, description: article.description, inLanguage: "ru",
    mainEntityOfPage: pageUrl, url: pageUrl, datePublished: journalDate(article),
    author: { "@type": "Organization", name: brand.full, url: canonicalUrl() },
    publisher: { "@type": "Organization", "@id": canonicalUrl() + "#gallery", name: brand.full, url: canonicalUrl() },
    ...(article.image ? { image: publicAssetUrl(article.image.src) } : {}),
  };
  return (
    <div className="shell">
      <nav className="crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span aria-hidden="true">·</span><Link href="/journal/">Журнал</Link><span aria-hidden="true">·</span><span>{article.category}</span></nav>
      <article className="journalArticle">
        <header className="pageHead">
          <p className="rubric">{article.category}</p><h1>{article.title}</h1>
          <p className="meta"><time dateTime={journalDate(article)}>{new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(journalDate(article) + "T00:00:00Z"))}</time> · {brand.full}</p>
          <p className="lede">{article.intro}</p>
        </header>
        {article.image && <figure className="journalArticle__image"><img src={asset(article.image.src)} alt={article.image.alt} /><figcaption className="meta">Из коллекции галереи</figcaption></figure>}
        <div className="journalArticle__body">
          {article.sections.map((section) => <section key={section.title}><h2>{section.title}</h2>{section.paragraphs.map((p) => <p className="text" key={p}>{p}</p>)}</section>)}
          {!!examples.length && <section><h2>Примеры из коллекции</h2><p className="text">Это отдельные экземпляры. Наличие проверяйте на карточке: уже купленные вещи остаются в архиве.</p><ul className="journalExamples">{examples.map((item) => <li key={item.slug}><Link className="link" href={"/catalog/" + item.slug + "/"}>{item.title}</Link>{isSold(item) && <span className="meta"> · Из архива</span>}</li>)}</ul></section>}
          <section><h2>Продолжить знакомство</h2><div className="journalLinks">{article.links.map((link) => link.href.startsWith("https://") ? <a className="link" href={link.href} key={link.href} target="_blank" rel="noreferrer">{link.label}</a> : <Link className="link" href={link.href} key={link.href}>{link.label}</Link>)}</div></section>
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      </article>
      <section className="section section--tight"><h2>Читайте также</h2><div className="journalLinks">{[...journalArticles.filter((a) => a.slug !== slug && journalGroup(a) === journalGroup(article)), ...journalArticles.filter((a) => a.slug !== slug && journalGroup(a) !== journalGroup(article))].slice(0, 3).map((a) => <Link className="link" href={"/journal/" + a.slug + "/"} key={a.slug}>{a.title}</Link>)}<Link className="link" href="/journal/">Все статьи</Link></div></section>
    </div>
  );
}
