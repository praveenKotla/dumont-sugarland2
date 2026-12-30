'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ShoppingBag,
  Sparkles,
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
  category: 'scoops' | 'coffee' | 'coffees' | 'matcha' | 'sips' | 'bakery';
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
    itemId?: string;
    targetCategory?: TopCategoryId;
    label: string;
    audience: string;
    caption: string;
    image: string;
    bgColor?: string;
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

type TopCategoryId =
    | 'featured'
    | 'scoops'
    | 'world-flavors'
    | 'coffees'
    | 'specialty-drinks'
    | 'milk-teas'
    | 'fruit-teas'
    | 'smoothies'
    | 'slushes-falooda'
    | 'bakery';

const TOP_CATEGORIES: { id: TopCategoryId; label: string; subtitle: string }[] = [
  {
    id: 'featured',
    label: 'Featured',
    subtitle: 'Featured scoops — limited-time flavors & fan favorites.',
  },
  {
    id: 'scoops',
    label: 'Scoops',
    subtitle: 'World-inspired & classic ice cream with unlimited free samples.',
  },
  {
    id: 'world-flavors',
    label: 'World Flavors',
    subtitle: 'Signature global flavors from South Asia, Italy, Belgium, New Zealand & beyond.',
  },
  {
    id: 'coffees',
    label: 'Coffees',
    subtitle: 'Classic Karafa espresso, lattes, cappuccinos, chai & seasonal winter drinks.',
  },
  {
    id: 'specialty-drinks',
    label: 'Specialty Drinks',
    subtitle: 'Signature Karafa espresso creations & hand-whisked ceremonial matcha.',
  },
  {
    id: 'milk-teas',
    label: 'Milk Teas',
    subtitle: 'Creamy brewed milk teas served chilled over chewy boba.',
  },
  {
    id: 'fruit-teas',
    label: 'Fruit Teas',
    subtitle: 'Bright, refreshing fruit teas brewed fresh over ice.',
  },
  {
    id: 'smoothies',
    label: 'Smoothies',
    subtitle: 'Thick, creamy blended smoothies crafted fresh to order.',
  },
  {
    id: 'slushes-falooda',
    label: 'Slushes & Falooda',
    subtitle: 'Icy fruit slushes with chamoy & Tajín, plus layered Royal Falooda.',
  },
  {
    id: 'bakery',
    label: 'Bakery',
    subtitle: 'Flaky croissants, warm muffins, brownies, cake pops & French macarons.',
  },
];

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

export default function DumontStorefront({
                                           initialMenu,
                                           showOwnerTools = false,
                                           showAboutUs = false,
                                         }: {
  initialMenu: MenuData;
  showOwnerTools?: boolean;
  showAboutUs?: boolean;
}) {
  const [menu, setMenu] = useState<MenuData>(initialMenu);
  const [activeCategory, setActiveCategory] = useState<TopCategoryId>('featured');
  const [activePillar, setActivePillar] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);

  // Category-specific quick filters
  const [scoopFilter, setScoopFilter] = useState<string>('All');
  const [selectedScoopSize, setSelectedScoopSize] = useState<string>('small');
  const [coffeeSubFilter, setCoffeeSubFilter] = useState<'All' | 'Specialty Drinks' | 'Matcha'>('All');
  const [coffeeTemp, setCoffeeTemp] = useState<'Iced' | 'Hot'>('Iced');
  const [slushSubFilter, setSlushSubFilter] = useState<'All' | 'Slushes' | 'Falooda'>('All');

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

  const menuSectionRef = useRef<HTMLElement | null>(null);
  const directCloverUrl = process.env.NEXT_PUBLIC_CLOVER_ONLINE_ORDER_URL || '';

  // Read initial ?category= from URL on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category') as TopCategoryId | null;
    if (cat && TOP_CATEGORIES.some((c) => c.id === cat)) {
      setActiveCategory(cat);
    }
  }, []);

  const selectCategory = (catId: TopCategoryId, scrollToMenu = false) => {
    setActiveCategory(catId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('category', catId);
      window.history.replaceState({}, '', url.toString());
    }
    if (scrollToMenu && menuSectionRef.current) {
      menuSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Map hero pillar clicks to the corresponding top category
  const mapPillarToCategory = (label: string, id: string): TopCategoryId => {
    const l = label.toLowerCase();
    if (id === 'featured' || l.includes('featured')) return 'featured';
    if (l.includes('world')) return 'world-flavors';
    if (id === 'scoops') return 'scoops';
    if (id === 'coffees' || l === 'coffees') return 'coffees';
    if (id === 'coffee' || l.includes('matcha') || l.includes('specialty')) return 'specialty-drinks';
    if (l.includes('fruit')) return 'fruit-teas';
    if (l.includes('milk')) return 'milk-teas';
    return 'slushes-falooda';
  };

  const selectedScoopSizeObj =
      menu.scoopSizes.find((s) => s.id === selectedScoopSize) || menu.scoopSizes[0];

  // Items for the currently active category
  const visibleItems = useMemo(() => {
    if (activeCategory === 'featured') {
      return menu.items.filter((i) => i.featured);
    }

    if (activeCategory === 'scoops') {
      const allScoops = menu.items.filter((i) => i.category === 'scoops');
      if (scoopFilter === 'All') return allScoops;
      if (scoopFilter === 'World Flavors' || scoopFilter === 'Classics') {
        return allScoops.filter((i) => i.subcategory === scoopFilter);
      }
      return allScoops.filter((i) =>
          i.dietary.some((d) => d.toLowerCase().includes(scoopFilter.toLowerCase()))
      );
    }

    if (activeCategory === 'world-flavors') {
      return menu.items.filter(
          (i) => i.category === 'scoops' && i.subcategory === 'World Flavors'
      );
    }

    if (activeCategory === 'coffees') {
      return menu.items.filter((i) => i.category === 'coffees');
    }

    if (activeCategory === 'specialty-drinks') {
      if (coffeeSubFilter === 'Matcha') {
        return menu.items.filter((i) => i.category === 'matcha');
      }
      if (coffeeSubFilter === 'Specialty Drinks') {
        return menu.items.filter((i) => i.category === 'coffee');
      }
      return menu.items.filter((i) => i.category === 'matcha' || i.category === 'coffee');
    }

    if (activeCategory === 'milk-teas') {
      return menu.items.filter(
          (i) => i.category === 'sips' && i.subcategory === 'Boba Milk Tea'
      );
    }

    if (activeCategory === 'fruit-teas') {
      return menu.items.filter(
          (i) => i.category === 'sips' && i.subcategory === 'Fruit Tea'
      );
    }

    if (activeCategory === 'smoothies') {
      return menu.items.filter(
          (i) => i.category === 'sips' && i.subcategory === 'Smoothies'
      );
    }

    if (activeCategory === 'bakery') {
      return menu.items.filter((i) => i.category === 'bakery');
    }

    // slushes-falooda
    if (slushSubFilter === 'Slushes') {
      return menu.items.filter(
          (i) => i.category === 'sips' && i.subcategory === 'Slushes'
      );
    }
    if (slushSubFilter === 'Falooda') {
      return menu.items.filter(
          (i) => i.category === 'sips' && i.subcategory === 'Falooda'
      );
    }
    return menu.items.filter(
        (i) =>
            i.category === 'sips' &&
            (i.subcategory === 'Slushes' || i.subcategory === 'Falooda')
    );
  }, [menu.items, activeCategory, scoopFilter, coffeeSubFilter, slushSubFilter]);

  const currentCategoryMeta =
      TOP_CATEGORIES.find((c) => c.id === activeCategory) || TOP_CATEGORIES[0];

  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotalCents = cart.reduce((sum, entry) => sum + entry.unitPriceCents * entry.quantity, 0);
  const taxCents = Math.round(subtotalCents * (menu.store.taxRatePercent / 100));
  const totalCents = subtotalCents + taxCents;

  const getDisplayPriceCents = (item: MenuItem) =>
      item.category === 'scoops'
          ? selectedScoopSizeObj?.priceCents || item.priceCents
          : item.priceCents;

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
    const inStockScoops = visibleItems.filter((i) => i.inStock && getDisplayPriceCents(i) > 0);
    if (!inStockScoops.length) return;
    const random = inStockScoops[Math.floor(Math.random() * inStockScoops.length)];
    setDetailItem(random);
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
  const currentSlideItem = currentPillar?.itemId
      ? menu.items.find((i) => i.id === currentPillar.itemId) || null
      : null;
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
      <div className="min-h-screen flex flex-col bg-white">
        {/* Sticky Top Header + Starbucks-Style Category Menu Bar */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-espresso/10">
          {/* Top Row: Brand, Location, Customize & Order Bag */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <a href="#" className="flex flex-col">
            <span className="font-serif text-xl font-semibold tracking-tight text-olive leading-none">
              Dumont
            </span>
              <span className="text-[11px] uppercase tracking-[0.18em] text-espresso/60 mt-0.5">
              Sugar Land · TX
            </span>
            </a>

            <div className="flex items-center gap-2.5">
              {showAboutUs && (
                  <a
                      href="/about"
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-full text-espresso/80 hover:text-olive transition"
                  >
                    About Us
                  </a>
              )}
              <a
                  href="#visit"
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-full text-espresso/80 hover:text-olive transition"
              >
                <MapPin className="w-3.5 h-3.5 text-olive" />
                Visit Us
              </a>
              {showOwnerTools && (
                  <button
                      onClick={() => setStudioOpen(true)}
                      className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-full border border-espresso/15 text-espresso/80 hover:border-olive hover:text-olive transition"
                      title="Customize photos & descriptions"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Customize
                  </button>
              )}
              <button
                  onClick={() => setCartOpen(true)}
                  className="inline-flex items-center gap-2 bg-olive text-cream text-sm font-medium px-4 py-2 rounded-full hover:bg-olive-dark transition shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Bag</span>
                {cartCount > 0 && (
                    <span className="bg-honey text-white text-xs font-bold px-2 py-0.5 rounded-full">
                  {cartCount}
                </span>
                )}
              </button>
            </div>
          </div>

          {/* Second Row: Persistent Top Category Navigation Bar */}
          <div className="border-t border-espresso/10 bg-white">
            <div className="max-w-6xl mx-auto px-4 sm:px-6">
              <nav
                  aria-label="Menu categories"
                  className="flex flex-wrap items-center gap-1.5 lg:gap-2 py-2.5"
              >
                {TOP_CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                      <button
                          key={cat.id}
                          type="button"
                          onClick={() => selectCategory(cat.id, true)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                              isActive
                                  ? 'bg-olive text-cream shadow-sm'
                                  : 'bg-espresso/5 text-espresso/80 hover:bg-olive-light hover:text-olive'
                          }`}
                      >
                        {cat.label}
                      </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </header>

        {/* Compact Hero Showcase Slider */}
        <section className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-6 pb-10 md:pt-10 md:pb-12 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-olive bg-olive-light px-3.5 py-1.5 rounded-full self-start">
              <MapPin className="w-3.5 h-3.5 text-honey" />
              4734 LJ Parkway, Ste. 300 · Sugar Land
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                  type="button"
                  onClick={() =>
                      selectCategory(
                          currentPillar.targetCategory ||
                          mapPillarToCategory(currentPillar.label, currentPillar.id),
                          true
                      )
                  }
                  className="bg-olive text-cream px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-olive-dark transition shadow-sm"
              >
                Explore {currentPillar.label}
              </button>
              <a
                  href={menu.store.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2.5 rounded-full text-sm font-semibold border border-espresso/20 text-espresso hover:border-olive hover:text-olive transition bg-white"
              >
                Get Directions
              </a>
            </div>
          </div>

          {/* Full-Panel Uniform Hero Slider */}
          <div
              className="group relative w-full rounded-[2rem] overflow-hidden border border-espresso/10 bg-white shadow-lg"
              onMouseEnter={() => setSliderPaused(true)}
              onMouseLeave={() => setSliderPaused(false)}
          >
            {/* Floating Category Badge & Slide Counter */}
            <div className="absolute top-4 inset-x-4 sm:top-5 sm:inset-x-6 z-30 flex items-center justify-between pointer-events-none">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-semibold tracking-wider uppercase border border-white/15 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-honey" />
              {currentPillar.label}
            </span>
              <span className="px-3 py-1 rounded-full bg-white/95 backdrop-blur-md text-espresso text-xs font-bold tracking-widest shadow-sm">
              0{activePillar + 1} / 0{totalSlides}
            </span>
            </div>

            {/* Tall Full-Width Stretched Slider Stage */}
            <div
                className="relative w-full overflow-hidden bg-white"
                style={{ height: 'clamp(242px, 26.4vw, 418px)' }}
            >
              {menu.heroPillars.map((slide, idx) => {
                const isActive = idx === activePillar;
                const imgLower = slide.image.toLowerCase();
                const slideBgColor =
                    slide.bgColor ||
                    (slide.itemId === 'scoop-ube' || imgLower.includes('ube')
                        ? '#B39BC2'
                        : slide.itemId === 'scoop-grasshopper-pie' || imgLower.includes('grasshopper') || imgLower.includes('grosshopper')
                            ? '#616F26'
                            : slide.itemId === 'scoop-maple-cinnamon-shortbread' || imgLower.includes('maple')
                                ? '#73090C'
                                : slide.itemId === 'scoop-vanilla-plum-cake-delight' || imgLower.includes('plum')
                                    ? '#7D0A0E'
                                    : '#F7F5F0');
                return (
                    <div
                        key={`${slide.image}-${idx}`}
                        className={`absolute inset-0 flex items-center justify-center transition-opacity duration-700 ease-out ${
                            isActive
                                ? 'opacity-100 z-10'
                                : 'opacity-0 z-0 pointer-events-none'
                        }`}
                        style={{ backgroundColor: slideBgColor }}
                    >
                      <img
                          src={slide.image}
                          alt={slide.label}
                          loading={idx === 0 ? 'eager' : 'lazy'}
                          className="h-full w-full object-contain object-center"
                      />
                    </div>
                );
              })}

              <button
                  type="button"
                  onClick={goPrevSlide}
                  aria-label="Previous slide"
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/90 hover:bg-white backdrop-blur-md text-espresso flex items-center justify-center shadow-lg transition hover:scale-105"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                  type="button"
                  onClick={goNextSlide}
                  aria-label="Next slide"
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/90 hover:bg-white backdrop-blur-md text-espresso flex items-center justify-center shadow-lg transition hover:scale-105"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Featured Caption, Direct Order Button & Indicator Dots Bar */}
            <div className="bg-white border-t border-olive/10 px-5 py-4 sm:px-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[11px] uppercase tracking-wider text-olive/80 font-semibold">
                  {currentPillar.audience}
                </p>
                <p className="text-sm sm:text-base font-medium text-espresso/85 leading-relaxed">
                  {currentPillar.caption}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {currentSlideItem ? (() => {
                  const slidePrice = getDisplayPriceCents(currentSlideItem);
                  const slideSoldOut = !currentSlideItem.inStock || slidePrice <= 0;
                  return (
                      <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={slideSoldOut}
                            onClick={() =>
                                addToCart(currentSlideItem, {
                                  sizeId:
                                      currentSlideItem.category === 'scoops'
                                          ? selectedScoopSize
                                          : undefined,
                                })
                            }
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition ${
                                slideSoldOut
                                    ? 'bg-espresso/10 text-espresso/50 cursor-not-allowed'
                                    : 'bg-olive text-cream hover:bg-olive-dark shadow-sm'
                            }`}
                        >
                          {!slideSoldOut && <Plus className="w-4 h-4" />}
                          {slideSoldOut
                              ? 'Sold Out'
                              : `Order ${currentSlideItem.name} · ${formatMoney(slidePrice)}`}
                        </button>
                        <button
                            type="button"
                            onClick={() => setDetailItem(currentSlideItem)}
                            className="px-3.5 py-2 rounded-full border border-espresso/15 text-xs font-semibold text-espresso/80 hover:border-olive hover:text-olive transition"
                        >
                          Sizes &amp; Info
                        </button>
                      </div>
                  );
                })() : currentPillar.targetCategory ? (
                    <button
                        type="button"
                        onClick={() => selectCategory(currentPillar.targetCategory!, true)}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs sm:text-sm font-semibold bg-olive text-cream hover:bg-olive-dark shadow-sm transition"
                    >
                      Order {currentPillar.label}
                    </button>
                ) : null}

                <div className="flex items-center gap-1.5">
                  {menu.heroPillars.map((slide, idx) => (
                      <button
                          key={`dot-${idx}`}
                          type="button"
                          onClick={() => setActivePillar(idx)}
                          aria-label={`Show ${slide.label}`}
                          className={`h-2 rounded-full transition-all ${
                              idx === activePillar
                                  ? 'w-7 bg-olive'
                                  : 'w-2 bg-espresso/20 hover:bg-olive/50'
                          }`}
                      />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Unified Menu Section (Shows ONLY Active Category — Keeps Page Clean & Fast) */}
        <section
            id="menu"
            ref={menuSectionRef}
            className="scroll-mt-44 sm:scroll-mt-32 bg-white border-t border-espresso/10 py-12 md:py-16 flex-1"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            {/* Category Header & Contextual Controls */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-1.5">
                  Dumont Sugar Land Menu · {visibleItems.length}{' '}
                  {visibleItems.length === 1 ? 'Item' : 'Items'}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-espresso">
                  {currentCategoryMeta.label}
                </h2>
                <p className="text-sm text-espresso/70 mt-1.5">
                  {currentCategoryMeta.subtitle}
                </p>
              </div>

              {/* Category-Specific Sub-Filters */}
              {activeCategory === 'scoops' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {['All', 'World Flavors', 'Classics', 'Gluten Free', 'Vegan'].map((filter) => (
                        <button
                            key={filter}
                            type="button"
                            onClick={() => setScoopFilter(filter)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                                scoopFilter === filter
                                    ? 'bg-olive text-cream'
                                    : 'bg-espresso/5 text-espresso/80 hover:bg-espresso/10'
                            }`}
                        >
                          {filter}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={handleSurpriseMe}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-honey/15 text-espresso hover:bg-honey/25 transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-honey" />
                      Surprise Me
                    </button>
                  </div>
              )}

              {activeCategory === 'coffees' && (
                  <div className="inline-flex bg-white p-1 rounded-full border border-espresso/15 self-start">
                    {(['Iced', 'Hot'] as const).map((temp) => (
                        <button
                            key={temp}
                            type="button"
                            onClick={() => setCoffeeTemp(temp)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                                coffeeTemp === temp
                                    ? 'bg-espresso text-cream'
                                    : 'text-espresso/70'
                            }`}
                        >
                          {temp}
                        </button>
                    ))}
                  </div>
              )}

              {activeCategory === 'specialty-drinks' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex bg-espresso/5 p-1 rounded-full">
                      {(['All', 'Specialty Drinks', 'Matcha'] as const).map((tab) => (
                          <button
                              key={tab}
                              type="button"
                              onClick={() => setCoffeeSubFilter(tab)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                                  coffeeSubFilter === tab
                                      ? 'bg-olive text-cream'
                                      : 'text-espresso/75 hover:text-espresso'
                              }`}
                          >
                            {tab}
                          </button>
                      ))}
                    </div>
                    <div className="inline-flex bg-white p-1 rounded-full border border-espresso/15">
                      {(['Iced', 'Hot'] as const).map((temp) => (
                          <button
                              key={temp}
                              type="button"
                              onClick={() => setCoffeeTemp(temp)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                                  coffeeTemp === temp
                                      ? 'bg-espresso text-cream'
                                      : 'text-espresso/70'
                              }`}
                          >
                            {temp}
                          </button>
                      ))}
                    </div>
                  </div>
              )}

              {activeCategory === 'slushes-falooda' && (
                  <div className="inline-flex bg-espresso/5 p-1 rounded-full self-start">
                    {(['All', 'Slushes', 'Falooda'] as const).map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setSlushSubFilter(tab)}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                                slushSubFilter === tab
                                    ? 'bg-olive text-cream'
                                    : 'text-espresso/75 hover:text-espresso'
                            }`}
                        >
                          {tab}
                        </button>
                    ))}
                  </div>
              )}
            </div>

            {/* Scoop Size Selector Bar (for Scoops & World Flavors) */}
            {(activeCategory === 'featured' || activeCategory === 'scoops' || activeCategory === 'world-flavors') && (
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[#F7F5F0] border border-espresso/10">
              <span className="text-xs font-semibold uppercase tracking-wider text-espresso/60 px-2">
                Select Size:
              </span>
                  {menu.scoopSizes.map((size) => (
                      <button
                          key={size.id}
                          type="button"
                          onClick={() => setSelectedScoopSize(size.id)}
                          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border transition ${
                              selectedScoopSize === size.id
                                  ? 'border-olive bg-olive text-cream font-semibold shadow-xs'
                                  : 'border-espresso/10 bg-white text-espresso/80 hover:border-olive/40'
                          }`}
                      >
                        {size.label} · {formatMoney(size.priceCents)}
                      </button>
                  ))}
                </div>
            )}

            {/* Unified Product Card Grid — Identical Look & Behavior Across All Categories */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleItems.map((item) => {
                const displayPrice = getDisplayPriceCents(item);
                const isSoldOut = !item.inStock || displayPrice <= 0;
                const isCoffee = item.category === 'coffee' || item.category === 'coffees';
                const isScoop = item.category === 'scoops';
                const orderNote = isCoffee
                    ? item.dietary.includes('Iced Only')
                        ? 'Iced'
                        : item.dietary.includes('Hot')
                            ? 'Hot'
                            : coffeeTemp
                    : undefined;

                return (
                    <div
                        key={item.id}
                        className={`bg-white border border-espresso/10 rounded-3xl overflow-hidden flex flex-col justify-between transition ${
                            isSoldOut ? 'opacity-75' : 'hover:shadow-md hover:border-olive/30'
                        }`}
                    >
                      {/* Clickable Uncropped Photo Stage -> Opens Full Details Modal */}
                      <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="group relative block w-full h-56 overflow-hidden bg-[#F3EDE3] text-left"
                          title={`View details for ${item.name}`}
                      >
                        <OptimizedImage
                            src={item.image}
                            alt={item.name}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className={`object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03] ${
                                isSoldOut ? 'grayscale-[40%]' : ''
                            }`}
                        />
                        {isSoldOut ? (
                            <span className="absolute top-3 right-3 bg-espresso/90 text-cream text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm">
                        Sold Out
                      </span>
                        ) : (
                            <span className="absolute top-3 right-3 inline-flex items-center gap-1 bg-white/90 backdrop-blur-xs text-espresso text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs opacity-90 group-hover:opacity-100">
                        <Maximize2 className="w-3 h-3 text-olive" />
                        Details
                      </span>
                        )}
                        {item.dietary.includes('Vegan') && (
                            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 bg-white/90 text-olive text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs">
                        <Leaf className="w-3 h-3" /> Vegan
                      </span>
                        )}
                      </button>

                      {/* Card Body + Quick Order Button */}
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-serif text-xl text-espresso leading-snug">
                              {item.name}
                            </h3>
                            <span
                                className={`text-sm font-semibold shrink-0 ${
                                    isSoldOut ? 'text-espresso/50' : 'text-olive'
                                }`}
                            >
                          {isSoldOut ? 'Sold Out' : formatMoney(displayPrice)}
                        </span>
                          </div>
                          <p className="text-[11px] uppercase tracking-wider text-olive/80 font-semibold">
                            {item.origin}
                          </p>
                          <p className="text-sm text-espresso/75 leading-relaxed line-clamp-2">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                              type="button"
                              disabled={isSoldOut}
                              onClick={() =>
                                  addToCart(item, {
                                    sizeId: isScoop ? selectedScoopSize : undefined,
                                    note: orderNote,
                                  })
                              }
                              className={`flex-1 py-2.5 px-4 rounded-full font-semibold text-xs transition flex items-center justify-center gap-1.5 ${
                                  isSoldOut
                                      ? 'bg-espresso/10 text-espresso/50 border border-espresso/10 cursor-not-allowed'
                                      : 'bg-olive text-cream hover:bg-olive-dark shadow-xs'
                              }`}
                          >
                            {!isSoldOut && <Plus className="w-3.5 h-3.5" />}
                            {isSoldOut
                                ? 'Sold Out'
                                : isScoop
                                    ? `Order ${selectedScoopSizeObj?.label || 'Scoop'}`
                                    : isCoffee
                                        ? `Order ${orderNote}`
                                        : 'Add to Order'}
                          </button>
                          <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              className="px-3.5 py-2.5 rounded-full border border-espresso/15 text-xs font-semibold text-espresso/80 hover:border-olive hover:text-olive transition"
                          >
                            Info
                          </button>
                        </div>
                      </div>
                    </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Visit Us & FAQ */}
        <section id="visit" className="bg-white border-t border-espresso/10 py-16 md:py-20">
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
              <div className="bg-[#F7F5F0] rounded-2xl p-5 space-y-3 border border-espresso/10">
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
                        className="border border-espresso/10 rounded-2xl bg-[#F7F5F0]/60 overflow-hidden"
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
              {showAboutUs && (
                  <a href="/about" className="hover:text-cream underline">
                    About Us
                  </a>
              )}
              {showOwnerTools && (
                  <button onClick={() => setStudioOpen(true)} className="hover:text-cream underline">
                    Owner Studio (Customize Photos)
                  </button>
              )}
              <span>{menu.store.instagram}</span>
            </div>
          </div>
        </footer>

        {/* Slide-out Cart & Clover Checkout Drawer */}
        {cartOpen && (
            <div className="fixed inset-0 z-50 flex justify-end bg-espresso/40 backdrop-blur-xs">
              <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
                <div className="px-6 py-5 border-b border-espresso/10 flex items-center justify-between bg-white">
                  <h3 className="font-serif text-xl text-espresso">Your Sugar Land Order</h3>
                  <button
                      onClick={() => setCartOpen(false)}
                      className="p-1.5 rounded-full hover:bg-espresso/5 text-espresso/70"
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
                                className="bg-[#F7F5F0] p-4 rounded-2xl border border-espresso/10 flex items-center justify-between gap-3"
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
                                    className="w-7 h-7 rounded-full border border-espresso/15 bg-white flex items-center justify-center hover:bg-espresso/5"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-sm font-semibold w-5 text-center">
                          {entry.quantity}
                        </span>
                                <button
                                    onClick={() => updateQty(entry.key, 1)}
                                    className="w-7 h-7 rounded-full border border-espresso/15 bg-white flex items-center justify-center hover:bg-espresso/5"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                        ))}

                        {/* Optional Customer Info for Clover Receipt */}
                        <div className="bg-[#F7F5F0] p-4 rounded-2xl border border-espresso/10 space-y-2.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-espresso/60">
                            Customer Info (For Clover Receipt)
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                placeholder="First name"
                                value={customer.firstName}
                                onChange={(e) => setCustomer({ ...customer, firstName: e.target.value })}
                                className="text-xs px-3 py-2 rounded-xl border border-espresso/15 bg-white"
                            />
                            <input
                                type="text"
                                placeholder="Last name"
                                value={customer.lastName}
                                onChange={(e) => setCustomer({ ...customer, lastName: e.target.value })}
                                className="text-xs px-3 py-2 rounded-xl border border-espresso/15 bg-white"
                            />
                          </div>
                          <input
                              type="email"
                              placeholder="Email for receipt"
                              value={customer.email}
                              onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                              className="w-full text-xs px-3 py-2 rounded-xl border border-espresso/15 bg-white"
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
                              className="w-full py-2.5 rounded-full border border-espresso/15 text-xs font-medium text-espresso/80 flex items-center justify-center gap-1.5 hover:bg-espresso/5 transition"
                          >
                            Or Open Clover Online Store <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                      )}
                    </div>
                )}
              </div>
            </div>
        )}

        {/* Full-Picture Product Detail Panel (Consistent Across Every Product) */}
        {detailItem && (() => {
          const detailPrice = getDisplayPriceCents(detailItem);
          const detailSoldOut = !detailItem.inStock || detailPrice <= 0;
          const isCoffee = detailItem.category === 'coffee' || detailItem.category === 'coffees';
          const isScoop = detailItem.category === 'scoops';
          const orderNote = isCoffee
              ? detailItem.dietary.includes('Iced Only')
                  ? 'Iced'
                  : detailItem.dietary.includes('Hot')
                      ? 'Hot'
                      : coffeeTemp
              : undefined;

          return (
              <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/60 backdrop-blur-xs"
                  onClick={() => setDetailItem(null)}
              >
                <div
                    className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-espresso/10 grid md:grid-cols-12 max-h-[90vh]"
                    onClick={(e) => e.stopPropagation()}
                >
                  <div className="md:col-span-6 relative min-h-[260px] sm:min-h-[360px] bg-[#F3EDE3]">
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
                            className="p-1.5 rounded-full hover:bg-espresso/5 text-espresso/70"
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
                                className="text-xs font-medium px-3 py-1 rounded-full bg-[#F7F5F0] border border-espresso/10 text-espresso/80"
                            >
                        {tag}
                      </span>
                        ))}
                      </div>

                      {isScoop && (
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
                                              : 'border-espresso/10 bg-[#F7F5F0] text-espresso/80 hover:border-espresso/30'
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
                        disabled={detailSoldOut}
                        onClick={() => {
                          addToCart(detailItem, {
                            sizeId: isScoop ? selectedScoopSize : undefined,
                            note: orderNote,
                          });
                          setDetailItem(null);
                        }}
                        className={`w-full py-3.5 rounded-full text-sm font-semibold transition flex items-center justify-center gap-2 ${
                            detailSoldOut
                                ? 'bg-espresso/10 text-espresso/50 cursor-not-allowed'
                                : 'bg-olive text-cream hover:bg-olive-dark'
                        }`}
                    >
                      {!detailSoldOut && <Plus className="w-4 h-4" />}
                      {detailSoldOut
                          ? 'Sold Out'
                          : `Add to Order · ${formatMoney(detailPrice)}`}
                    </button>
                  </div>
                </div>
              </div>
          );
        })()}

        {/* Owner Studio Modal */}
        {showOwnerTools && studioOpen && studioItem && (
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
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-espresso/15 bg-[#F7F5F0] text-sm"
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
