import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import menuData from '@/data/menu.json';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Dumont Creamery & Café — Sugar Land, TX | Ice Cream, Coffee, Boba & Falooda',
  description:
    'World-inspired ice cream with unlimited samples, shade-grown Karafa espresso, ceremonial matcha, boba tea, and royal falooda at 4734 LJ Parkway, Ste. 300 in Sugar Land, TX.',
  openGraph: {
    title: 'Dumont Creamery & Café — Sugar Land, TX',
    description:
      'World-inspired scoops, specialty coffee, ceremonial matcha, boba & falooda in Sugar Land. Order ahead with Clover.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CafeOrCoffeeShop',
    name: menuData.store.name,
    address: {
      '@type': 'PostalAddress',
      streetAddress: '4734 LJ Parkway, Ste. 300',
      addressLocality: 'Sugar Land',
      addressRegion: 'TX',
      postalCode: '77479',
      addressCountry: 'US',
    },
    servesCuisine: ['Ice Cream', 'Coffee', 'Boba Tea', 'Desserts', 'Falooda'],
    priceRange: '$',
  };

  return (
    <html lang="en" className={`${fraunces.variable} ${jakarta.variable}`}>
      <body className="font-sans bg-cream text-espresso selection:bg-olive selection:text-cream">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
