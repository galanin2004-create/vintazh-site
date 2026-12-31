import type { Metadata } from "next";
import { Manrope, Prata } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CursorGlow from "@/components/ui/CursorGlow";
import Metrika from "@/components/Metrika";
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
    default: `${brand.full} — винтажная одежда во Владимире`,
    template: `%s · ${brand.name}`,
  },
  description: "Галерея винтажной одежды, украшений, сумок и предметов интерьера во Владимире. Вещи в единственном экземпляре, фотографии, состав, цены и доставка по России.",
  keywords: [
    "винтаж",
    "винтажная одежда",
    "Владимир",
    "галерея винтажа",
    "одежда в единственном экземпляре",
  ],
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: brand.full,
    title: `${brand.full} — винтажная одежда во Владимире`,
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
        <Metrika />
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
