import type { Metadata } from "next";
import { canonicalUrl } from "@/lib/site";
import Link from "next/link";
import CatalogView from "@/components/CatalogView";
import { collections } from "@/lib/collections";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/catalog") },
  title: "Купить винтажную одежду, сумки и украшения онлайн",
  description:
    "Интернет-каталог винтажной одежды, сумок, украшений и предметов интерьера в единственном экземпляре с отправкой по России. Фильтры по стране и типу вещи.",
};

export default function CatalogPage() {
  return (
    <>
      <div className="shell">
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <span aria-hidden="true">·</span>
          <span>Каталог</span>
        </nav>

        <div className="pageHead" style={{ borderBottom: 0 }}>
          <p className="rubric">Витрина</p>
          <h1>Каталог</h1>
          <p className="lede">
            Каждая позиция — одна. Повтора не будет: когда вещь уходит, она
            переезжает в <Link href="/sold">«Уже куплено»</Link> — витрина
            показывает то, что ещё можно забрать. Выбирайте онлайн с отправкой по России; условия для хрупких и крупных вещей согласуются отдельно.
          </p>
        </div>
      </div>

      <section className="section section--tight" style={{ paddingTop: 0 }}>
        <div className="shell">
          <nav className="hero__actions" aria-label="Тематические подборки" style={{ marginBottom: 24 }}>
            {collections.map((entry) => <Link className="link" href={`/collections/${entry.slug}`} key={entry.slug}>{entry.title}</Link>)}
          </nav>
          <p className="text" style={{ marginBottom: 24 }}>Как выбирать винтаж и на что смотреть перед покупкой: <Link className="link" href="/journal/">журнал галереи</Link>.</p>
          <CatalogView />
        </div>
      </section>
    </>
  );
}
