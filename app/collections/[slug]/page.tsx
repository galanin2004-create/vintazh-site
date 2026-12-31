import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductCard from "@/components/ProductCard";
import { collections, collectionBySlug } from "@/lib/collections";
import { liveItems } from "@/lib/sold";
import { sortNewestFirst } from "@/data/items";
import { contacts, plural } from "@/lib/brand";
import { canonicalUrl } from "@/lib/site";

type Params = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return collections.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const collection = collectionBySlug(slug);
  if (!collection) return { title: "Подборка не найдена" };
  const url = canonicalUrl(`/collections/${slug}`);
  return {
    title: `${collection.title} с доставкой по России`,
    description: collection.description,
    alternates: { canonical: url },
    openGraph: { url, title: `${collection.title} — Галерея Галаниной`, description: collection.description },
  };
}
export default async function CollectionPage({ params }: Params) {
  const { slug } = await params;
  const collection = collectionBySlug(slug);
  if (!collection) notFound();
  const selected = sortNewestFirst(liveItems.filter((item) => item.kind === collection.kind));
  return (
    <>
      <div className="shell">
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link><span aria-hidden="true">·</span>
          <Link href="/catalog">Каталог</Link><span aria-hidden="true">·</span>
          <span>{collection.title}</span>
        </nav>
        <div className="pageHead" style={{ borderBottom: 0 }}>
          <p className="rubric">Подборка · Интернет-галерея</p>
          <h1>{collection.title}</h1>
          <p className="lede">{collection.description}</p>
          <p className="text">{selected.length ? `${selected.length} ${plural(selected.length)} в витрине. Наличие уточняется при выборе.` : "Сейчас в этой подборке нет доступных вещей. Можно посмотреть весь каталог или спросить о новом поступлении."}</p>
        </div>
      </div>
      <section className="section section--tight" style={{ paddingTop: 0 }}>
        <div className="shell">
          {selected.length ? <div className="grid">{selected.map((item, index) => <ProductCard key={item.slug} item={item} priority={index < 4} />)}</div> : <Link className="btn btn--primary" href="/catalog">Весь каталог</Link>}
        </div>
      </section>
      <section className="section band">
        <div className="shell">
          <div className="head">
            <h2>Как выбрать вещь</h2>
            <p className="text">{collection.advice}</p>
            {slug === "vintazhnye-zhilety" && <Link className="link" href="/journal/yaponskie-vintazhnye-zhilety/">Как подобрать японский винтажный жилет</Link>}
            {slug === "vintazhnye-ukrasheniya" && <Link className="link" href="/journal/kak-vybrat-vintazhnye-broshi-i-zaponki/">Как выбрать брошь или запонки онлайн</Link>}
            <h2>Где посмотреть и как купить</h2>
            <p className="text">Галерея Галаниной: Владимир, {contacts.address}. Смотрите актуальные фото и условия покупки в карточке вещи. Подробности о визите и отправке по России — в разделе <Link href="/visit">«Визит и покупка»</Link>.</p>
            <p className="text">Если нужны дополнительные кадры или мерки, <a href={contacts.telegramHref} rel="noreferrer" target="_blank">напишите в Telegram</a>.</p>
          </div>
        </div>
      </section>
      <section className="section section--tight"><div className="shell"><h2>Другие подборки</h2><div className="hero__actions">{collections.filter((entry) => entry.slug !== slug).map((entry) => <Link className="link" key={entry.slug} href={`/collections/${entry.slug}`}>{entry.title}</Link>)}<Link className="link" href="/catalog">Весь каталог</Link></div></div></section>
    </>
  );
}
