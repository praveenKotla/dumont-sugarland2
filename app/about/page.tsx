import React from 'react';
import Link from 'next/link';
import { Jost } from 'next/font/google';

const logoFont = Jost({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  fallback: ['Futura', 'Century Gothic', 'Avenir Next', 'sans-serif'],
});
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { isAboutPagePublic, isOwnerRequest } from '@/lib/ownerAccess';
import {
  MapPin,
  Clock,
  ArrowLeft,
  Coffee,
  Trees,
  Sparkles,
  Camera,
} from 'lucide-react';
import StoreVideoPlayer from '@/components/StoreVideoPlayer';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const isPublic = isAboutPagePublic();
  return {
    title: 'About Us | Dumont Creamery & Café — Sugar Land',
    description:
      'Discover the story of Dumont Creamery & Café in Sugar Land, our shade-grown Karafa coffee pulled on a La Marzocco, and our world-inspired ice cream.',
    robots: isPublic ? undefined : { index: false, follow: false },
  };
}

const STORE_PHOTOS = [
  {
    src: '/images/store/store-1.jpg',
    title: 'Our Sugar Land Counter',
    caption: '30+ world-inspired & classic ice cream flavors with unlimited free samples.',
  },
  {
    src: '/images/store/store-2.jpg',
    title: 'Craft Espresso & Boba Bar',
    caption: 'Freshly pulled Karafa espresso, ceremonial matcha, boba milk teas & faloodas.',
  },
  {
    src: '/images/store/store-3.jpg',
    title: 'Warm, Welcoming Seating',
    caption: 'Built for family dessert runs, coffee dates, and late-night hangouts in Sugar Land.',
  },
];

export default async function AboutPage() {
  const canView = isAboutPagePublic() || (await isOwnerRequest());
  if (!canView) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-espresso">
      {/* Sticky Top Header */}
      <header
        className={`${logoFont.className} sticky top-0 z-40 border-b border-white/15 text-white shadow-sm`}
        style={{ backgroundColor: '#194C48' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center shrink-0" aria-label="Dumont Creamery & Café — Sugar Land">
            <img
              src="/images/dumont-logo.png"
              alt="Dumont Creamery & Café — Sugar Land"
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium tracking-[0.05em] px-4 py-2 rounded-full bg-white hover:bg-white/90 transition shadow-sm"
              style={{ color: '#194C48' }}
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Menu
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Intro */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-12 md:pt-14 md:pb-16 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-olive bg-olive-light px-3.5 py-1.5 rounded-full">
            <MapPin className="w-3.5 h-3.5 text-honey" />
            4734 LJ Parkway, Ste. 300 · Sugar Land, TX
          </div>
          <div className="max-w-3xl space-y-4">
            <h1 className="font-serif text-3xl sm:text-5xl text-espresso leading-[1.1]">
              World-inspired scoops, shade-grown coffee &amp; a table for everyone.
            </h1>
            <p className="text-base sm:text-lg text-espresso/75 leading-relaxed">
              Dumont Creamery &amp; Café brings together globally inspired ice cream flavors—from
              South Asian Kheer and Sitaphal to Belgian Biscoff, New Zealand Hokey Pokey, and
              Filipino Ube—alongside freshly brewed boba teas, layered Royal Falooda, and
              artisanal shade-grown Karafa coffee.
            </p>
          </div>
        </section>

        {/* Sugar Land Store Video Section */}
        <section className="bg-[#F7F5F0] border-y border-espresso/10 py-12 md:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid md:grid-cols-12 gap-10 items-center">
            <div className="md:col-span-6 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive">
                Take a Look Inside
              </p>
              <h2 className="font-serif text-2xl sm:text-4xl text-espresso leading-tight">
                Dumont Sugar Land Store Tour
              </h2>
              <p className="text-sm sm:text-base text-espresso/75 leading-relaxed">
                Step inside our Sugar Land counter—freshly baked croissants, 30+ world-inspired
                ice cream flavors with unlimited samples, crafted boba, and bold Karafa espresso
                served hot and iced.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/"
                  className="bg-olive text-cream px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-olive-dark transition shadow-sm"
                >
                  Order Online
                </Link>
                <a
                  href="https://maps.google.com/?q=4734+LJ+Parkway+Ste+300+Sugar+Land+TX+77479"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2.5 rounded-full border border-espresso/20 bg-white text-espresso hover:border-olive hover:text-olive transition"
                >
                  <MapPin className="w-4 h-4 text-olive" />
                  Get Directions
                </a>
              </div>
            </div>

            <div className="md:col-span-6">
              <StoreVideoPlayer
                src="/videos/sugarland-store.mp4"
                poster="/images/store/store-video-poster.jpg"
              />
            </div>
          </div>
        </section>

        {/* The Story of Karafa Coffee */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-olive bg-olive-light px-3.5 py-1.5 rounded-full">
                <Coffee className="w-3.5 h-3.5 text-honey" />
                The Story of Karafa
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl text-espresso leading-tight">
                Coffee is never an afterthought at Dumont.
              </h2>
              <p className="text-sm sm:text-base text-espresso/80 leading-relaxed">
                In most dessert shops, coffee is a side note. We wanted the coffee lovers at the
                table to have a cup just as memorable as our scoops—so we partnered with{' '}
                <strong className="font-semibold text-espresso">Karafa</strong> for our signature
                espresso beans.
              </p>
              <p className="text-sm sm:text-base text-espresso/80 leading-relaxed">
                Karafa coffee is <strong className="font-semibold text-espresso">artisanal and shade-grown</strong>{' '}
                in India, cultivated beneath lush natural forest canopies rather than cleared
                full-sun plantations. Growing under the trees slows bean maturation for a deeper,
                smoother flavor while protecting over{' '}
                <strong className="font-semibold text-espresso">2.5 million acres of tropical forest</strong>{' '}
                and supporting more than{' '}
                <strong className="font-semibold text-espresso">150 native bird species</strong>.
              </p>
              <p className="text-sm sm:text-base text-espresso/80 leading-relaxed">
                Every shot at our Sugar Land bar is pulled fresh on a{' '}
                <strong className="font-semibold text-espresso">La Marzocco</strong> espresso
                machine—hand-built in Florence, Italy since 1927—whether you order a classic
                Flat White, a Date Cardamom Latte, an Iced Kheer coffee, or our seasonal winter
                drinks.
              </p>

              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-espresso/10 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-olive">
                    <Trees className="w-4 h-4" /> Shade-Grown Impact
                  </div>
                  <p className="text-xs text-espresso/75 leading-relaxed">
                    Protects 2.5M+ acres of forest canopy &amp; 150+ bird species.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-espresso/10 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-olive">
                    <Sparkles className="w-4 h-4" /> Pulled on La Marzocco
                  </div>
                  <p className="text-xs text-espresso/75 leading-relaxed">
                    Rich, bold espresso crafted hot or iced in our signature Karafa cups.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/?category=coffees"
                  className="bg-olive text-cream px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-olive-dark transition shadow-sm"
                >
                  Explore Coffees
                </Link>
                <Link
                  href="/?category=specialty-drinks"
                  className="px-5 py-2.5 rounded-full text-sm font-semibold border border-espresso/20 text-espresso hover:border-olive hover:text-olive transition"
                >
                  Explore Specialty Drinks
                </Link>
              </div>
            </div>

            {/* Karafa Feature Photo */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-espresso/10 bg-[#00321A] shadow-lg">
                <img
                  src="/images/rcoffee/winter.avif"
                  alt="Karafa Coffee served hot and iced at Dumont Creamery & Café"
                  className="w-full h-auto object-contain"
                />
                <div className="bg-white px-5 py-4 border-t border-espresso/10">
                  <p className="text-[11px] uppercase tracking-wider text-olive/80 font-semibold">
                    Karafa at Dumont Sugar Land
                  </p>
                  <p className="text-sm text-espresso/80 mt-0.5">
                    Signature hot and iced Karafa espresso drinks crafted fresh to order.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Store Photo Gallery */}
        <section className="bg-[#F7F5F0] border-t border-espresso/10 py-14 md:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-1.5">
                  Sugar Land Gallery
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                  Inside Our Store
                </h2>
              </div>
              <p className="text-xs text-espresso/65 inline-flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-olive" />
                4734 LJ Parkway, Ste. 300 · Sugar Land, TX
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {STORE_PHOTOS.map((photo) => (
                <div
                  key={photo.src}
                  className="bg-white rounded-3xl overflow-hidden border border-espresso/10 shadow-xs flex flex-col"
                >
                  <div className="relative w-full h-64 bg-[#F3EDE3] overflow-hidden">
                    <img
                      src={photo.src}
                      alt={photo.title}
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                  <div className="p-5 space-y-1">
                    <h3 className="font-serif text-xl text-espresso">{photo.title}</h3>
                    <p className="text-sm text-espresso/75 leading-relaxed">{photo.caption}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Hours & Visit CTA */}
        <section className="bg-white border-t border-espresso/10 py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-olive">
                <Clock className="w-4 h-4" /> Open 7 Days a Week
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl text-espresso">
                Come say hello in Sugar Land.
              </h2>
              <p className="text-sm text-espresso/75">
                Mon–Thu 9 AM – 10 PM · Fri–Sat 9 AM – 12 AM · Sun 9 AM – 10 PM
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/"
                className="bg-olive text-cream px-6 py-3 rounded-full text-sm font-semibold hover:bg-olive-dark transition shadow-sm"
              >
                Order Online
              </Link>
              <a
                href="https://maps.google.com/?q=4734+LJ+Parkway+Ste+300+Sugar+Land+TX+77479"
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3 rounded-full text-sm font-semibold border border-espresso/20 text-espresso hover:border-olive hover:text-olive transition"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={`${logoFont.className} text-white/85 py-8 mt-auto tracking-[0.05em]`}
        style={{ backgroundColor: '#194C48' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} Dumont Creamery &amp; Café — Sugar Land. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-white underline">
              Menu
            </Link>
            <span>@dumont.sugarland</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
