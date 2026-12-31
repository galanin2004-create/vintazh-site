import type { Metadata } from "next";
import { Manrope, Prata } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CursorGlow from "@/components/ui/CursorGlow";
import Metrika from "@/components/Metrika";
import { publicAnalyticsPaths } from "@/lib/analytics";
import { items } from "@/data/items";
import { collections } from "@/lib/collections";
import { journalArticles } from "@/lib/journal";
import AvailabilityProvider from "@/components/AvailabilityProvider";
import { brand, contacts } from "@/lib/brand";
import { SITE, canonicalUrl, publicAssetUrl } from "@/lib/site";
import "./globals.css";
import "./components.css";

/* Две гарнитуры, больше никаких. Бренд-бук, полоса 06. */
const prata = Prata({
  weight: "400",
  subsets: ["cyrillic", "latin"],
  display: "swap",
  variable: "--font-prata",
});

const manrope = Manrope({
  weight: ["300", "400", "500", "600"],
  subsets: ["cyrillic", "latin"],
  display: "swap",
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: `${brand.full} — винтаж с доставкой по России`,
    template: `%s · ${brand.name}`,
  },
  description: "Интернет-магазин винтажной одежды, украшений, сумок и предметов интерьера с отправкой по России. Вещи в единственном экземпляре. Галерея во Владимире.",
  keywords: [
    "винтаж",
    "винтажная одежда",
    "Владимир",
    "винтаж с доставкой по России",
    "галерея винтажа",
    "одежда в единственном экземпляре",
  ],
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: brand.full,
    title: `${brand.full} — винтаж с доставкой по России`,
    description: brand.formula,
  },
  icons: { icon: "/logo-source.jpg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    "@id": `${canonicalUrl()}#gallery`,
    url: canonicalUrl(),
    name: brand.full,
    image: publicAssetUrl("/hero-gallery.jpg"),
    logo: publicAssetUrl("/logo-source.jpg"),
    description: brand.formula,
    telephone: contacts.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: contacts.address,
      addressLocality: brand.city,
      addressCountry: "RU",
    },
    openingHours: contacts.openingHours,
    areaServed: { "@type": "Country", name: "Россия" },
    hasMap: contacts.mapHref,
    sameAs: [contacts.vkHref, contacts.telegramHref, contacts.mapHref],
  };

  return (
    <html lang="ru" className={`${prata.variable} ${manrope.variable}`}>
      <body>
        <a className="skip" href="#main">
          К содержанию
        </a>
        <CursorGlow />
        <Metrika publicPaths={publicAnalyticsPaths(items.map(({ slug }) => slug), collections.map(({ slug }) => slug), journalArticles.map(({ slug }) => slug))} />
        <AvailabilityProvider>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </AvailabilityProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
        />
      </body>
    </html>
  );
}
