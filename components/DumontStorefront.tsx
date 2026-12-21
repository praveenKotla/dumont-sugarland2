'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  ShoppingBag,
  Sparkles,
  Coffee,
  MapPin,
  Clock,
  ChevronDown,
  Plus,
  Minus,
  X,
  SlidersHorizontal,
  Download,
  ExternalLink,
  Check,
  Leaf,
  Maximize2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { createCloverCheckout } from '@/lib/checkout';

export interface MenuItem {
  id: string;
  category: 'scoops' | 'coffee' | 'matcha' | 'sips';
  subcategory: string;
  name: string;
  origin: string;
  priceCents: number;
  description: string;
  dietary: string[];
  image: string;
  featured: boolean;
  inStock: boolean;
}

export interface MenuData {
  store: {
    name: string;
    shortName: string;
    tagline: string;
    address: string;
    mapsUrl: string;
    phone: string;
    instagram: string;
    taxRatePercent: number;
    taxRateCloverUnits: number;
    hours: { days: string; time: string }[];
  };
  heroPillars: {
    id: string;
    label: string;
    audience: string;
    caption: string;
    image: string;
  }[];
  scoopSizes: { id: string; label: string; priceCents: number }[];
  matchaLayers: { step: number; title: string; detail: string }[];
  items: MenuItem[];
  faqs: { q: string; a: string }[];
}

interface CartEntry {
  key: string;
  item: MenuItem;
  sizeId?: string;
  sizeLabel?: string;
  unitPriceCents: number;
  quantity: number;
  note?: string;
}

const formatMoney = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function OptimizedImage({
                          src,
                          alt,
                          sizes,
                          priority = false,
                          className = '',
                        }: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const canOptimize =
      src.startsWith('/') || src.startsWith('https://images.unsplash.com/');

  if (!canOptimize) {
    return (
        <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            className={`absolute inset-0 w-full h-full ${className}`}
        />
    );
  }

  return (
      <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          quality={80}
          className={className}
      />
  );
}

export default function DumontStorefront({ initialMenu }: { initialMenu: MenuData }) {
  const [menu, setMenu] = useState<MenuData>(initialMenu);
  const [activePillar, setActivePillar] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [scoopFilter, setScoopFilter] = useState<string>('All');
  const [selectedScoopSize, setSelectedScoopSize] = useState<string>('small');
  const [selectedScoopId, setSelectedScoopId] = useState<string>(
      initialMenu.items.find((i) => i.category === 'scoops')?.id || ''
  );
  const [coffeeTemp, setCoffeeTemp] = useState<'Iced' | 'Hot'>('Iced');
  const [sipsTab, setSipsTab] = useState<string>('Boba Milk Tea');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);

  // Cart & Checkout state
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customer, setCustomer] = useState({ firstName: '', lastName: '', email: '' });
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [demoPayload, setDemoPayload] = useState<Record<string, unknown> | null>(null);

  // Owner Studio (local photo & description customizer)
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioItemId, setStudioItemId] = useState(initialMenu.items[0]?.id || '');

  const directCloverUrl = process.env.NEXT_PUBLIC_CLOVER_ONLINE_ORDER_URL || '';

  const scoops = useMemo(() => {
    const allScoops = menu.items.filter((i) => i.category === 'scoops' && i.inStock);
    if (scoopFilter === 'All') return allScoops;
    if (scoopFilter === 'World Flavors' || scoopFilter === 'Classics') {
      return allScoops.filter((i) => i.subcategory === scoopFilter);
    }
    return allScoops.filter((i) =>
        i.dietary.some((d) => d.toLowerCase().includes(scoopFilter.toLowerCase()))
    );
  }, [menu.items, scoopFilter]);

  const activeScoop =
      scoops.find((s) => s.id === selectedScoopId) || scoops[0] || menu.items[0];

  const coffees = useMemo(
      () => menu.items.filter((i) => i.category === 'coffee'),
      [menu.items]
  );

  const matchas = useMemo(
      () => menu.items.filter((i) => i.category === 'matcha'),
      [menu.items]
  );

  const sipsTabs = ['Boba Milk Tea', 'Fruit Tea', 'Slushes', 'Falooda'];
  const activeSips = useMemo(
      () => menu.items.filter((i) => i.category === 'sips' && i.subcategory === sipsTab && i.inStock),
      [menu.items, sipsTab]
  );

  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotalCents = cart.reduce((sum, entry) => sum + entry.unitPriceCents * entry.quantity, 0);
  const taxCents = Math.round(subtotalCents * (menu.store.taxRatePercent / 100));
  const totalCents = subtotalCents + taxCents;

  const addToCart = (item: MenuItem, opts?: { sizeId?: string; note?: string }) => {
    const sizeObj =
        item.category === 'scoops'
            ? menu.scoopSizes.find((s) => s.id === (opts?.sizeId || selectedScoopSize))
            : undefined;
    const unitPriceCents = sizeObj ? sizeObj.priceCents : item.priceCents;
    const key = `${item.id}::${sizeObj?.id || 'std'}::${opts?.note || ''}`;

    setCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [
        ...prev,
        {
          key,
          item,
          sizeId: sizeObj?.id,
          sizeLabel: sizeObj?.label,
          unitPriceCents,
          quantity: 1,
          note: opts?.note,
        },
      ];
    });
    setCartOpen(true);
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
        prev
            .map((e) => (e.key === key ? { ...e, quantity: e.quantity + delta } : e))
            .filter((e) => e.quantity > 0)
    );
  };

  const handleSurpriseMe = () => {
    if (!scoops.length) return;
    const random = scoops[Math.floor(Math.random() * scoops.length)];
    setSelectedScoopId(random.id);
  };

  const handleCloverCheckout = async () => {
    setCheckingOut(true);
    setCheckoutError(null);
    setDemoPayload(null);
    try {
      const result = await createCloverCheckout(
          cart.map((c) => ({
            id: c.item.id,
            quantity: c.quantity,
            sizeId: c.sizeId,
            note: c.note,
          })),
          customer
      );

      if (result.href) {
        window.location.href = result.href;
        return;
      }

      if (result.demoMode && result.payloadPreview) {
        setDemoPayload(result.payloadPreview);
      }
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setCheckingOut(false);
    }
  };

  const updateStudioItem = (field: 'image' | 'description' | 'name', value: string) => {
    setMenu((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
          item.id === studioItemId ? { ...item, [field]: value } : item
      ),
    }));
  };

  const exportMenuJson = () => {
    const blob = new Blob([JSON.stringify(menu, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'menu.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const studioItem = menu.items.find((i) => i.id === studioItemId) || menu.items[0];
  const currentPillar = menu.heroPillars[activePillar] || menu.heroPillars[0];
  const totalSlides = menu.heroPillars.length;

  useEffect(() => {
    if (sliderPaused || totalSlides <= 1) return;
    const timer = window.setInterval(() => {
      setActivePillar((prev) => (prev + 1) % totalSlides);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [sliderPaused, totalSlides]);

  const goPrevSlide = () =>
      setActivePillar((prev) => (prev - 1 + totalSlides) % totalSlides);
  const goNextSlide = () =>
      setActivePillar((prev) => (prev + 1) % totalSlides);

  return (
      <div className="min-h-screen flex flex-col">
        {/* Sticky Navigation */}
        <header className="sticky top-0 z-40 bg-cream/90 backdrop-blur-md border-b border-espresso/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <a href="#" className="flex flex-col">
            <span className="font-serif text-xl font-semibold tracking-tight text-olive leading-none">
              Dumont
            </span>
              <span className="text-[11px] uppercase tracking-[0.18em] text-espresso/60 mt-0.5">
              Sugar Land · TX
            </span>
            </a>

            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-espresso/80">
              <a href="#scoops" className="hover:text-olive transition">Ice Cream</a>
              <a href="#matcha" className="hover:text-olive transition">Matcha</a>
              <a href="#coffee" className="hover:text-olive transition">Specialty Drinks</a>
              <a href="#sips" className="hover:text-olive transition">Boba &amp; Falooda</a>
              <a href="#visit" className="hover:text-olive transition">Visit</a>
            </nav>

            <div className="flex items-center gap-2.5">
              <button
                  onClick={() => setStudioOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-full border border-espresso/15 text-espresso/80 hover:border-olive hover:text-olive transition"
                  title="Customize photos & descriptions"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Customize
              </button>
              <button
                  onClick={() => setCartOpen(true)}
                  className="inline-flex items-center gap-2 bg-olive text-cream text-sm font-medium px-4 py-2 rounded-full hover:bg-olive-dark transition shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Order</span>
                {cartCount > 0 && (
                    <span className="bg-honey text-white text-xs font-bold px-2 py-0.5 rounded-full">
                  {cartCount}
                </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-16 md:pt-12 md:pb-20 space-y-6">
          {/* Compact Editorial Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-olive bg-olive-light px-3.5 py-1.5 rounded-full">
                <MapPin className="w-3.5 h-3.5 text-honey" />
                4734 LJ Parkway, Ste. 300 · Sugar Land
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl leading-[1.06] text-espresso">
                One counter for the whole table.
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                  href={`#${currentPillar.id === 'falooda' ? 'sips' : currentPillar.id}`}
                  className="bg-olive text-cream px-6 py-3 rounded-full text-sm font-semibold hover:bg-olive-dark transition shadow-sm"
              >
                Explore {currentPillar.label}
              </a>
              <a
                  href={menu.store.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-3 rounded-full text-sm font-semibold border border-espresso/20 text-espresso hover:border-olive hover:text-olive transition bg-white"
              >
                Get Directions
              </a>
            </div>
          </div>

          {/* Modern Full-Width Showcase Slider (Matched to Matcha Edition bg-olive) */}
          <div
              className="group relative w-full rounded-[2rem] overflow-hidden border border-olive/20 bg-olive shadow-xl"
              onMouseEnter={() => setSliderPaused(true)}
              onMouseLeave={() => setSliderPaused(false)}
          >
            {/* Top Floating Glass Bar: Category Pill & Slide Counter */}
            <div className="absolute top-4 inset-x-4 sm:top-5 sm:inset-x-6 z-30 flex items-center justify-between pointer-events-none">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-olive-dark/80 backdrop-blur-md text-cream text-xs font-semibold tracking-wider uppercase border border-white/15 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-honey" />
              {currentPillar.label}
            </span>
              <span className="px-3.5 py-1.5 rounded-full bg-cream/95 backdrop-blur-md text-olive text-xs font-bold tracking-widest shadow-sm">
              0{activePillar + 1} / 0{totalSlides}
            </span>
            </div>

            {/* Stage: Matcha Edition Olive Background + Uncropped Crisp Foreground */}
            <div className="relative w-full h-[300px] sm:h-[440px] lg:h-[520px] overflow-hidden bg-olive">
              {menu.heroPillars.map((slide, idx) => {
                const isActive = idx === activePillar;
                return (
                    <div
                        key={`${slide.image}-${idx}`}
                        className={`absolute inset-0 transition-all duration-700 ease-out ${
                            isActive
                                ? 'opacity-100 scale-100 z-10'
                                : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
                        }`}
                    >
                      {/* Subtle ambient glow over bg-olive */}
                      <div className="absolute inset-0 overflow-hidden">
                        <OptimizedImage
                            src={slide.image}
                            alt=""
                            sizes="100vw"
                            className="object-cover scale-110 blur-2xl opacity-15"
                        />
                        <div className="absolute inset-0 bg-olive/70" />
                      </div>

                      {/* Crisp Full-Picture Foreground (zero cropping) */}
                      <div className="relative w-full h-full">
                        <OptimizedImage
                            src={slide.image}
                            alt={slide.label}
                            priority={idx === 0}
                            sizes="(max-width: 1152px) 100vw, 1152px"
                            className="object-contain p-4 sm:p-8 drop-shadow-[0_18px_36px_rgba(0,0,0,0.3)]"
                        />
                      </div>
                    </div>
                );
              })}

              {/* Glassmorphic Prev / Next Controls */}
              <button
                  type="button"
                  onClick={goPrevSlide}
                  aria-label="Previous slide"
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-cream/90 hover:bg-cream backdrop-blur-md text-olive flex items-center justify-center shadow-lg transition hover:scale-105"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                  type="button"
                  onClick={goNextSlide}
                  aria-label="Next slide"
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-cream/90 hover:bg-cream backdrop-blur-md text-olive flex items-center justify-center shadow-lg transition hover:scale-105"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Modern Bottom Editorial Dock (White + Olive + Honey Progress Rail) */}
            <div className="bg-cream border-t border-olive/10 px-5 py-5 sm:px-8 sm:py-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.2em] text-honey font-bold">
                    {currentPillar.audience}
                  </p>
                  <p className="font-serif text-xl sm:text-2xl text-espresso leading-snug">
                    {currentPillar.caption}
                  </p>
                </div>
                <a
                    href={`#${currentPillar.id === 'falooda' ? 'sips' : currentPillar.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-olive hover:text-honey transition shrink-0"
                >
                  View {currentPillar.label} →
                </a>
              </div>

              {/* Interactive Story Progress Filmstrip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {menu.heroPillars.map((slide, idx) => {
                  const isActive = idx === activePillar;
                  return (
                      <button
                          key={`rail-${slide.label}-${idx}`}
                          type="button"
                          onClick={() => setActivePillar(idx)}
                          className={`group/tab text-left rounded-2xl p-2.5 transition border ${
                              isActive
                                  ? 'bg-olive text-cream border-olive shadow-md'
                                  : 'bg-white text-espresso/80 border-espresso/10 hover:border-olive/40 hover:bg-olive-light/60'
                          }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold mb-2">
                          <span className="truncate">{slide.label}</span>
                          <span
                              className={`text-[10px] font-bold ${
                                  isActive ? 'text-honey' : 'text-espresso/40'
                              }`}
                          >
                        0{idx + 1}
                      </span>
                        </div>
                        {/* Animated Progress Track */}
                        <div
                            className={`h-1 w-full rounded-full overflow-hidden ${
                                isActive ? 'bg-white/20' : 'bg-espresso/10'
                            }`}
                        >
                          {isActive && (
                              <div
                                  key={`prog-${activePillar}-${sliderPaused}`}
                                  className={`h-full bg-honey rounded-full ${
                                      sliderPaused ? 'w-full' : 'animate-slide-progress'
                                  }`}
                              />
                          )}
                        </div>
                      </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Scoop Case */}
        <section id="scoops" className="bg-white border-y border-espresso/10 py-16 md:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-2">
                  World-Inspired Ice Cream · Unlimited Free Samples
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                  Scooped to order on LJ Parkway
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['All', 'World Flavors', 'Classics', 'Gluten Free', 'Vegan'].map((filter) => (
                    <button
                        key={filter}
                        onClick={() => setScoopFilter(filter)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                            scoopFilter === filter
                                ? 'bg-olive text-cream'
                                : 'bg-cream text-espresso/80 hover:bg-espresso/10'
                        }`}
                    >
                      {filter}
                    </button>
                ))}
                <button
                    onClick={handleSurpriseMe}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-honey/15 text-espresso hover:bg-honey/25 transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-honey" />
                  Surprise Me
                </button>
              </div>
            </div>

            {/* Scoop Size Bar */}
            <div className="flex flex-wrap gap-2 mb-8">
              {menu.scoopSizes.map((size) => (
                  <button
                      key={size.id}
                      onClick={() => setSelectedScoopSize(size.id)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border transition ${
                          selectedScoopSize === size.id
                              ? 'border-olive bg-olive-light text-olive font-semibold'
                              : 'border-espresso/10 bg-cream/60 text-espresso/75 hover:border-espresso/30'
                      }`}
                  >
                    {size.label} · {formatMoney(size.priceCents)}
                  </button>
              ))}
            </div>

            {/* Active Scoop Spotlight + Flavor Grid */}
            {activeScoop && (
                <div className="grid lg:grid-cols-12 gap-8 items-start">
                  <div className="hidden lg:block lg:col-span-6 bg-cream rounded-3xl overflow-hidden border border-espresso/10 lg:sticky lg:top-24 shadow-sm">
                    <button
                        type="button"
                        onClick={() => setDetailItem(activeScoop)}
                        className="group relative block w-full aspect-[4/4] sm:aspect-[5/4] overflow-hidden bg-[#F3EDE3] text-left"
                        title="Open full product panel"
                    >
                      <OptimizedImage
                          src={activeScoop.image}
                          alt={activeScoop.name}
                          sizes="(max-width: 1024px) 100vw, 50vw"
                          className="object-contain p-3 transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 bg-white/90 backdrop-blur-xs text-espresso text-xs font-semibold px-3 py-1.5 rounded-full shadow-sm">
                    <Maximize2 className="w-3.5 h-3.5 text-olive" />
                    Full View
                  </span>
                    </button>
                    <div className="p-6 sm:p-7 space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs uppercase tracking-widest text-olive font-semibold">
                            {activeScoop.origin}
                          </p>
                          <h3 className="font-serif text-2xl sm:text-3xl text-espresso mt-1">
                            {activeScoop.name}
                          </h3>
                        </div>
                        <span className="text-lg font-semibold text-olive shrink-0">
                      {formatMoney(
                          menu.scoopSizes.find((s) => s.id === selectedScoopSize)?.priceCents ||
                          activeScoop.priceCents
                      )}
                    </span>
                      </div>
                      <p className="text-sm sm:text-base text-espresso/80 leading-relaxed">
                        {activeScoop.description}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeScoop.dietary.map((tag) => (
                            <span
                                key={tag}
                                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-espresso/10 text-espresso/75"
                            >
                        {tag}
                      </span>
                        ))}
                      </div>
                      <div className="flex gap-2.5 pt-1">
                        <button
                            onClick={() => addToCart(activeScoop, { sizeId: selectedScoopSize })}
                            className="flex-1 bg-olive text-cream py-3.5 rounded-full text-sm font-semibold hover:bg-olive-dark transition flex items-center justify-center gap-2"
                        >
                          <Plus className="w-4 h-4" />
                          Add to Order
                        </button>
                        <button
                            type="button"
                            onClick={() => setDetailItem(activeScoop)}
                            className="px-4 py-3.5 rounded-full border border-espresso/15 bg-white text-espresso text-xs font-semibold hover:border-olive hover:text-olive transition"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-6 grid sm:grid-cols-2 gap-3">
                    {scoops.map((scoop) => {
                      const isSelected = scoop.id === activeScoop.id;
                      return (
                          <button
                              key={scoop.id}
                              onClick={() => {
                                setSelectedScoopId(scoop.id);
                                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                                  setDetailItem(scoop);
                                }
                              }}
                              className={`text-left p-4 rounded-2xl border transition flex items-center gap-4 ${
                                  isSelected
                                      ? 'border-olive bg-olive-light/60 shadow-sm'
                                      : 'border-espresso/10 bg-cream/40 hover:bg-cream'
                              }`}
                          >
                            <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-espresso/5">
                              <OptimizedImage
                                  src={scoop.image}
                                  alt={scoop.name}
                                  sizes="56px"
                                  className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-serif text-base font-medium text-espresso truncate">
                                {scoop.name}
                              </p>
                              <p className="text-xs text-espresso/60 truncate">{scoop.origin}</p>
                              {scoop.dietary.includes('Vegan') && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-olive mt-1">
                            <Leaf className="w-3 h-3" /> 100% Plant-Based
                          </span>
                              )}
                            </div>
                          </button>
                      );
                    })}
                  </div>
                </div>
            )}
          </div>
        </section>

        {/* Matcha Edition Section */}
        <section id="matcha" className="bg-white border-b border-espresso/10 py-16 md:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="mb-10">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-2">
                Hand-Whisked Ceremonial Matcha
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                Matcha Edition
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {matchas.map((drink) => {
                const isSoldOut = !drink.inStock || drink.priceCents <= 0;
                return (
                    <div
                        key={drink.id}
                        className={`bg-cream/60 border border-espresso/10 rounded-3xl overflow-hidden flex flex-col justify-between transition ${
                            isSoldOut ? 'opacity-75' : 'hover:shadow-md'
                        }`}
                    >
                      <div className="relative w-full h-56 overflow-hidden bg-[#F3EDE3]">
                        <OptimizedImage
                            src={drink.image}
                            alt={drink.name}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className={`object-contain p-2 ${isSoldOut ? 'grayscale-[40%]' : ''}`}
                        />
                        {isSoldOut && (
                            <span className="absolute top-3 right-3 bg-espresso/90 text-cream text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm">
                        Sold Out
                      </span>
                        )}
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-serif text-xl text-espresso">{drink.name}</h3>
                            <span className={`text-sm font-semibold shrink-0 ${isSoldOut ? 'text-espresso/50' : 'text-olive'}`}>
                          {isSoldOut ? 'Sold Out' : formatMoney(drink.priceCents)}
                        </span>
                          </div>
                          <p className="text-sm text-espresso/75 mt-2 leading-relaxed">
                            {drink.description}
                          </p>
                        </div>
                        <button
                            disabled={isSoldOut}
                            onClick={() => addToCart(drink)}
                            className={`w-full py-2.5 rounded-full font-semibold text-xs transition flex items-center justify-center gap-1.5 ${
                                isSoldOut
                                    ? 'bg-espresso/10 text-espresso/50 border border-espresso/10 cursor-not-allowed'
                                    : 'border border-olive text-olive hover:bg-olive hover:text-cream'
                            }`}
                        >
                          {isSoldOut ? 'Sold Out' : 'Add to Order'}
                        </button>
                      </div>
                    </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Specialty Drinks */}
        <section id="coffee" className="bg-white border-y border-espresso/10 py-16 md:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-2">
                  Shade-Grown Karafa Espresso · Ceremonial Matcha · Signature Lattes
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                  Specialty Drinks
                </h2>
              </div>
              <div className="inline-flex bg-cream p-1 rounded-full border border-espresso/10 self-start">
                {(['Iced', 'Hot'] as const).map((temp) => (
                    <button
                        key={temp}
                        onClick={() => setCoffeeTemp(temp)}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                            coffeeTemp === temp ? 'bg-espresso text-cream' : 'text-espresso/70'
                        }`}
                    >
                      {temp}
                    </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {coffees.map((drink) => {
                const isSoldOut = !drink.inStock || drink.priceCents <= 0;
                return (
                    <div
                        key={drink.id}
                        className={`bg-cream/60 border border-espresso/10 rounded-3xl overflow-hidden flex flex-col justify-between transition ${
                            isSoldOut ? 'opacity-75' : 'hover:shadow-md'
                        }`}
                    >
                      <div className="relative w-full h-56 overflow-hidden bg-[#F3EDE3]">
                        <OptimizedImage
                            src={drink.image}
                            alt={drink.name}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className={`object-contain p-2 ${isSoldOut ? 'grayscale-[40%]' : ''}`}
                        />
                        {isSoldOut && (
                            <span className="absolute top-3 right-3 bg-espresso/90 text-cream text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm">
                        Sold Out
                      </span>
                        )}
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-serif text-xl text-espresso">{drink.name}</h3>
                            <span className={`text-sm font-semibold shrink-0 ${isSoldOut ? 'text-espresso/50' : 'text-olive'}`}>
                          {isSoldOut ? 'Sold Out' : formatMoney(drink.priceCents)}
                        </span>
                          </div>
                          <p className="text-sm text-espresso/75 mt-2 leading-relaxed">
                            {drink.description}
                          </p>
                        </div>
                        <button
                            disabled={isSoldOut}
                            onClick={() =>
                                addToCart(drink, {
                                  note: drink.dietary.includes('Iced Only') ? 'Iced' : coffeeTemp,
                                })
                            }
                            className={`w-full py-2.5 rounded-full font-semibold text-xs transition flex items-center justify-center gap-1.5 ${
                                isSoldOut
                                    ? 'bg-espresso/10 text-espresso/50 border border-espresso/10 cursor-not-allowed'
                                    : 'border border-olive text-olive hover:bg-olive hover:text-cream'
                            }`}
                        >
                          <Coffee className="w-3.5 h-3.5" />
                          {isSoldOut
                              ? 'Sold Out'
                              : `Order ${drink.dietary.includes('Iced Only') ? 'Iced' : coffeeTemp}`}
                        </button>
                      </div>
                    </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Boba, Fruit Teas, Slushes & Falooda */}
        <section id="sips" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-2">
                Crafted to Order
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                Boba, Slushes &amp; Royal Falooda
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {sipsTabs.map((tab) => (
                  <button
                      key={tab}
                      onClick={() => setSipsTab(tab)}
                      className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition ${
                          sipsTab === tab
                              ? 'bg-espresso text-cream'
                              : 'bg-white border border-espresso/15 text-espresso/80 hover:border-espresso/40'
                      }`}
                  >
                    {tab}
                  </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeSips.map((drink) => (
                <div
                    key={drink.id}
                    className="bg-white border border-espresso/10 rounded-3xl overflow-hidden flex flex-col justify-between"
                >
                  <div className="relative w-full h-48 overflow-hidden bg-espresso/5">
                    <OptimizedImage
                        src={drink.image}
                        alt={drink.name}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif text-xl text-espresso">{drink.name}</h3>
                        <span className="text-sm font-semibold text-olive">
                      {formatMoney(drink.priceCents)}
                    </span>
                      </div>
                      <p className="text-sm text-espresso/75 mt-2 leading-relaxed">
                        {drink.description}
                      </p>
                    </div>
                    <button
                        onClick={() => addToCart(drink)}
                        className="w-full py-2.5 rounded-full bg-olive text-cream font-semibold text-xs hover:bg-olive-dark transition"
                    >
                      Add to Order
                    </button>
                  </div>
                </div>
            ))}
          </div>
        </section>

        {/* Visit Us & FAQ */}
        <section id="visit" className="bg-white border-t border-espresso/10 py-16 md:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive">
                Visit Dumont Sugar Land
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                4734 LJ Parkway, Ste. 300
              </h2>
              <p className="text-espresso/75 text-sm leading-relaxed">
                Sugar Land, TX 77479. Stop in for morning Karafa espresso, afternoon boba, or late-night scoops and faloodas with the family.
              </p>
              <div className="bg-cream rounded-2xl p-5 space-y-3 border border-espresso/10">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-olive">
                  <Clock className="w-4 h-4" /> Store Hours
                </div>
                {menu.store.hours.map((h) => (
                    <div key={h.days} className="flex justify-between text-sm">
                      <span className="font-medium text-espresso">{h.days}</span>
                      <span className="text-espresso/75">{h.time}</span>
                    </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <a
                    href={menu.store.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 bg-olive text-cream px-5 py-3 rounded-full text-sm font-semibold hover:bg-olive-dark transition"
                >
                  <MapPin className="w-4 h-4" />
                  Open in Google Maps
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-serif text-2xl text-espresso mb-4">Questions People Ask</h3>
              {menu.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                    <div
                        key={faq.q}
                        className="border border-espresso/10 rounded-2xl bg-cream/40 overflow-hidden"
                    >
                      <button
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-sm sm:text-base text-espresso"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                            }`}
                        />
                      </button>
                      {isOpen && (
                          <div className="px-5 pb-4 text-sm text-espresso/75 leading-relaxed">
                            {faq.a}
                          </div>
                      )}
                    </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-espresso text-cream/80 py-10 mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <p>© {new Date().getFullYear()} {menu.store.name}. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <button onClick={() => setStudioOpen(true)} className="hover:text-cream underline">
                Owner Studio (Customize Photos)
              </button>
              <span>{menu.store.instagram}</span>
            </div>
          </div>
        </footer>

        {/* Slide-out Cart & Clover Checkout Drawer */}
        {cartOpen && (
            <div className="fixed inset-0 z-50 flex justify-end bg-espresso/40 backdrop-blur-xs">
              <div className="w-full max-w-md bg-cream h-full flex flex-col shadow-2xl">
                <div className="px-6 py-5 border-b border-espresso/10 flex items-center justify-between bg-white">
                  <h3 className="font-serif text-xl text-espresso">Your Sugar Land Order</h3>
                  <button
                      onClick={() => setCartOpen(false)}
                      className="p-1.5 rounded-full hover:bg-cream text-espresso/70"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {cart.length === 0 ? (
                      <p className="text-sm text-espresso/60 text-center py-12">
                        Your bag is empty. Pick a scoop, latte, boba, or falooda to start your order.
                      </p>
                  ) : (
                      <>
                        {cart.map((entry) => (
                            <div
                                key={entry.key}
                                className="bg-white p-4 rounded-2xl border border-espresso/10 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-sm text-espresso truncate">
                                  {entry.item.name}
                                </p>
                                <p className="text-xs text-espresso/60">
                                  {[entry.sizeLabel, entry.note].filter(Boolean).join(' · ') || 'Standard'}
                                </p>
                                <p className="text-xs font-semibold text-olive mt-1">
                                  {formatMoney(entry.unitPriceCents * entry.quantity)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                    onClick={() => updateQty(entry.key, -1)}
                                    className="w-7 h-7 rounded-full border border-espresso/15 flex items-center justify-center hover:bg-cream"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-sm font-semibold w-5 text-center">
                          {entry.quantity}
                        </span>
                                <button
                                    onClick={() => updateQty(entry.key, 1)}
                                    className="w-7 h-7 rounded-full border border-espresso/15 flex items-center justify-center hover:bg-cream"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                        ))}

                        {/* Optional Customer Info for Clover Receipt */}
                        <div className="bg-white p-4 rounded-2xl border border-espresso/10 space-y-2.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-espresso/60">
                            Customer Info (For Clover Receipt)
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                placeholder="First name"
                                value={customer.firstName}
                                onChange={(e) => setCustomer({ ...customer, firstName: e.target.value })}
                                className="text-xs px-3 py-2 rounded-xl border border-espresso/15 bg-cream/40"
                            />
                            <input
                                type="text"
                                placeholder="Last name"
                                value={customer.lastName}
                                onChange={(e) => setCustomer({ ...customer, lastName: e.target.value })}
                                className="text-xs px-3 py-2 rounded-xl border border-espresso/15 bg-cream/40"
                            />
                          </div>
                          <input
                              type="email"
                              placeholder="Email for receipt"
                              value={customer.email}
                              onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                              className="w-full text-xs px-3 py-2 rounded-xl border border-espresso/15 bg-cream/40"
                          />
                        </div>
                      </>
                  )}

                  {checkoutError && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                        {checkoutError}
                      </div>
                  )}

                  {demoPayload && (
                      <div className="p-4 rounded-2xl bg-olive-light border border-olive/20 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-olive">
                          <Check className="w-4 h-4" />
                          Local Test Mode: Clover Payload Verified
                        </div>
                        <p className="text-[11px] text-espresso/75">
                          Add your Clover Sandbox keys to <code className="font-mono">.env.local</code> to redirect to Clover&apos;s live Hosted Checkout page.
                        </p>
                        <pre className="text-[10px] bg-white p-2.5 rounded-xl overflow-x-auto max-h-40 text-espresso/80">
                    {JSON.stringify(demoPayload, null, 2)}
                  </pre>
                      </div>
                  )}
                </div>

                {cart.length > 0 && (
                    <div className="p-6 bg-white border-t border-espresso/10 space-y-3">
                      <div className="space-y-1 text-xs text-espresso/75">
                        <div className="flex justify-between">
                          <span>Subtotal</span>
                          <span>{formatMoney(subtotalCents)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Est. TX Sales Tax ({menu.store.taxRatePercent}%)</span>
                          <span>{formatMoney(taxCents)}</span>
                        </div>
                        <div className="flex justify-between text-base font-semibold text-espresso pt-1.5 border-t border-espresso/10">
                          <span>Total</span>
                          <span>{formatMoney(totalCents)}</span>
                        </div>
                      </div>

                      <button
                          onClick={handleCloverCheckout}
                          disabled={checkingOut}
                          className="w-full bg-olive text-cream py-3.5 rounded-full text-sm font-semibold hover:bg-olive-dark transition disabled:opacity-50"
                      >
                        {checkingOut ? 'Connecting to Clover...' : 'Pay with Clover Hosted Checkout'}
                      </button>

                      {directCloverUrl && (
                          <a
                              href={directCloverUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="w-full py-2.5 rounded-full border border-espresso/15 text-xs font-medium text-espresso/80 flex items-center justify-center gap-1.5 hover:bg-cream transition"
                          >
                            Or Open Clover Online Store <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                      )}
                    </div>
                )}
              </div>
            </div>
        )}

        {/* Full-Picture Product Detail Panel */}
        {detailItem && (
            <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/60 backdrop-blur-xs"
                onClick={() => setDetailItem(null)}
            >
              <div
                  className="bg-cream rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-espresso/10 grid md:grid-cols-12 max-h-[90vh]"
                  onClick={(e) => e.stopPropagation()}
              >
                <div className="md:col-span-6 relative min-h-[280px] sm:min-h-[360px] bg-[#F3EDE3]">
                  <OptimizedImage
                      src={detailItem.image}
                      alt={detailItem.name}
                      sizes="(max-width: 768px) 100vw, 400px"
                      className="object-contain p-4"
                  />
                </div>
                <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between overflow-y-auto space-y-5 bg-white">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-olive font-semibold">
                          {detailItem.origin}
                        </p>
                        <h3 className="font-serif text-2xl sm:text-3xl text-espresso mt-1">
                          {detailItem.name}
                        </h3>
                      </div>
                      <button
                          onClick={() => setDetailItem(null)}
                          className="p-1.5 rounded-full hover:bg-cream text-espresso/70"
                          aria-label="Close product panel"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <p className="text-sm sm:text-base text-espresso/80 leading-relaxed">
                      {detailItem.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {detailItem.dietary.map((tag) => (
                          <span
                              key={tag}
                              className="text-xs font-medium px-3 py-1 rounded-full bg-cream border border-espresso/10 text-espresso/80"
                          >
                      {tag}
                    </span>
                      ))}
                    </div>

                    {detailItem.category === 'scoops' && (
                        <div className="space-y-2 pt-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-espresso/60">
                            Choose Size
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            {menu.scoopSizes.map((size) => (
                                <button
                                    key={size.id}
                                    type="button"
                                    onClick={() => setSelectedScoopSize(size.id)}
                                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition text-left ${
                                        selectedScoopSize === size.id
                                            ? 'border-olive bg-olive-light text-olive'
                                            : 'border-espresso/10 bg-cream/50 text-espresso/80 hover:border-espresso/30'
                                    }`}
                                >
                                  <div>{size.label}</div>
                                  <div className="text-olive mt-0.5">{formatMoney(size.priceCents)}</div>
                                </button>
                            ))}
                          </div>
                        </div>
                    )}
                  </div>

                  <button
                      onClick={() => {
                        addToCart(detailItem, {
                          sizeId: detailItem.category === 'scoops' ? selectedScoopSize : undefined,
                        });
                        setDetailItem(null);
                      }}
                      className="w-full bg-olive text-cream py-3.5 rounded-full text-sm font-semibold hover:bg-olive-dark transition flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add to Order ·{' '}
                    {formatMoney(
                        detailItem.category === 'scoops'
                            ? menu.scoopSizes.find((s) => s.id === selectedScoopSize)?.priceCents ||
                            detailItem.priceCents
                            : detailItem.priceCents
                    )}
                  </button>
                </div>
              </div>
            </div>
        )}

        {/* Owner Studio Modal */}
        {studioOpen && studioItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/50 backdrop-blur-xs">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-xl text-espresso">Owner Studio · Customize Menu</h3>
                  <button onClick={() => setStudioOpen(false)} className="p-1 text-espresso/60">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-espresso/70">
                  Preview custom photo URLs or updated descriptions live, then export <code className="font-mono">menu.json</code> and drop it into <code className="font-mono">data/menu.json</code>.
                </p>

                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-espresso/70">
                    Select Product
                    <select
                        value={studioItemId}
                        onChange={(e) => setStudioItemId(e.target.value)}
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-espresso/15 bg-cream/40 text-sm"
                    >
                      {menu.items.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({item.category})
                          </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-semibold text-espresso/70">
                    Image URL (or /images/your-photo.webp)
                    <input
                        type="text"
                        value={studioItem.image}
                        onChange={(e) => updateStudioItem('image', e.target.value)}
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-espresso/15 text-xs"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-espresso/70">
                    Product Description
                    <textarea
                        rows={3}
                        value={studioItem.description}
                        onChange={(e) => updateStudioItem('description', e.target.value)}
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-espresso/15 text-xs"
                    />
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                      onClick={exportMenuJson}
                      className="inline-flex items-center gap-1.5 bg-olive text-cream px-4 py-2.5 rounded-full text-xs font-semibold hover:bg-olive-dark transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export menu.json
                  </button>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}
