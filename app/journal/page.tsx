import type { Metadata } from "next";
import Link from "next/link";
import { journalArticles } from "@/lib/journal";
import { canonicalUrl } from "@/lib/site";
import { asset } from "@/lib/asset";
import "./journal.css";

export const metadata: Metadata = {
  title: "Журнал галереи",
  description: "Практические заметки Галереи Галаниной о винтаже: как выбрать одежду, украшения и посетить галерею во Владимире.",
  alternates: { canonical: canonicalUrl("/journal") },
};

export default function JournalPage() {
  return (
    <div className="shell">
      <nav className="crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span aria-hidden="true">·</span><span>Журнал</span></nav>
      <header className="pageHead"><p className="rubric">Заметки галереи</p><h1>Журнал</h1><p className="lede">Вещи, детали и вопросы, которые стоит задать перед покупкой винтажа.</p></header>
      <section className="section section--tight journalGrid" aria-label="Статьи">
        {journalArticles.map((article, i) => <article className="journalCard" key={article.slug}>
          <Link className="journalCard__visual" href={"/journal/" + article.slug}>
            {article.image ? <img src={asset(article.image.src)} alt={article.image.alt} loading="lazy" /> : <span aria-hidden="true" className="journalCard__number">В<span>·</span>Г</span>}
          </Link>
          <p className="rubric">{String(i + 1).padStart(2, "0")} · {article.category}</p>
          <h2><Link href={"/journal/" + article.slug}>{article.title}</Link></h2>
          <p className="text">{article.description}</p>
          <Link className="link" href={"/journal/" + article.slug}>Читать</Link>
        </article>)}
      </section>
      <section className="section section--tight"><Link className="btn btn--primary" href="/catalog/">Посмотреть каталог</Link></section>
    </div>
  );
}
