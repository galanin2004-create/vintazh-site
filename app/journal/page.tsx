import type { Metadata } from "next";
import Link from "next/link";
import { journalArticles, journalGroups, journalGroup } from "@/lib/journal";
import { canonicalUrl } from "@/lib/site";
import { asset } from "@/lib/asset";
import "./journal.css";

export const metadata: Metadata = {
  title: "Журнал о винтаже: выбор и покупка онлайн",
  description: "Практические заметки Галереи Галаниной: как выбрать винтажную одежду, сумки, украшения и предметы интерьера с доставкой по России.",
  alternates: { canonical: canonicalUrl("/journal") },
};

export default function JournalPage() {
  const groups = journalGroups.map((label, index) => ({ label, id: "journal-group-" + index, articles: journalArticles.filter((article) => journalGroup(article) === label) })).filter((group) => group.articles.length);
  return (
    <div className="shell">
      <nav className="crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span aria-hidden="true">·</span><span>Журнал</span></nav>
      <header className="pageHead"><p className="rubric">Заметки галереи</p><h1>Журнал</h1><p className="lede">Вещи, детали и вопросы, которые стоит задать перед покупкой винтажа. Выбирайте онлайн из любого города России.</p></header>
      <nav className="hero__actions" aria-label="Темы журнала" style={{ paddingBlock: 24 }}>{groups.map((group) => <a className="link" key={group.id} href={"#" + group.id}>{group.label}</a>)}</nav>
      {groups.map((group) => <section id={group.id} className="section section--tight journalGroup" key={group.id}>
        <h2>{group.label}</h2><div className="journalGrid">
        {group.articles.map((article) => <article className={article.image ? "journalCard" : "journalCard journalCard--text"} key={article.slug}>
          {article.image && <Link className="journalCard__visual" href={"/journal/" + article.slug}><img className="journalCard__backdrop" src={asset(article.image.src)} alt="" aria-hidden="true" loading="lazy" decoding="async" /><img className="journalCard__image" src={asset(article.image.src)} alt={article.image.alt} loading="lazy" decoding="async" /></Link>}
          <p className="rubric">{article.category}</p>
          <h3><Link href={"/journal/" + article.slug}>{article.title}</Link></h3>
          <p className="text">{article.description}</p>
          <Link className="link" href={"/journal/" + article.slug}>Читать</Link>
        </article>)}
        </div>
      </section>)}
      <section className="section section--tight"><Link className="btn btn--primary" href="/catalog/">Посмотреть каталог</Link></section>
    </div>
  );
}
