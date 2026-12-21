import staticMenu from '@/data/menu.json';
import type { MenuData, MenuItem } from '@/components/DumontStorefront';

interface CloverItem {
  id: string;
  name?: string;
  alternateName?: string;
  price?: number;
  hidden?: boolean;
  available?: boolean;
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Fetches live item prices & availability from Clover Inventory API
 * (GET /v3/merchants/{merchantId}/items) and merges them onto data/menu.json.
 * - Cached for 5 minutes (300s) via Next.js fetch revalidation.
 * - If a product price cannot be found in Clover, logs a warning in Vercel
 *   and marks the item as Sold Out (inStock: false).
 */
export async function getLiveMenu(): Promise<MenuData> {
  const baseMenu: MenuData = JSON.parse(JSON.stringify(staticMenu));

  const baseUrl = process.env.CLOVER_API_BASE_URL || 'https://api.clover.com';
  const merchantId = process.env.CLOVER_MERCHANT_ID;
  const restApiToken = process.env.CLOVER_REST_API_TOKEN;

  if (!merchantId || !restApiToken) {
    console.warn(
      '[Clover Menu Sync] Missing CLOVER_MERCHANT_ID or CLOVER_REST_API_TOKEN. Marking unpriced items as Sold Out.'
    );
    baseMenu.items = baseMenu.items.map((item) =>
      item.priceCents <= 0 ? { ...item, inStock: false } : item
    );
    return baseMenu;
  }

  try {
    const res = await fetch(
      `${baseUrl}/v3/merchants/${merchantId}/items?limit=1000`,
      {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${restApiToken}`,
        },
        next: { revalidate: 300 },
      }
    );

    if (!res.ok) {
      console.error('[Clover Menu Sync] API request failed:', res.status, await res.text().catch(() => ''));
      baseMenu.items = baseMenu.items.map((item) =>
        item.priceCents <= 0 ? { ...item, inStock: false } : item
      );
      return baseMenu;
    }

    const data = await res.json();
    const elements: CloverItem[] = Array.isArray(data?.elements) ? data.elements : [];

    const byId = new Map<string, CloverItem>();
    const byName = new Map<string, CloverItem>();

    for (const ci of elements) {
      if (ci.hidden) continue;
      if (ci.id) byId.set(ci.id, ci);
      if (ci.name) byName.set(normalizeName(ci.name), ci);
      if (ci.alternateName) byName.set(normalizeName(ci.alternateName), ci);
    }

    const missingPriceItems: string[] = [];

    // 1. Sync individual menu items
    baseMenu.items = baseMenu.items.map((item: MenuItem & { cloverItemId?: string }) => {
      // Scoops use scoopSizes pricing rather than per-flavor Clover item prices
      if (item.category === 'scoops') {
        const match =
          (item.cloverItemId ? byId.get(item.cloverItemId) : undefined) ||
          byName.get(normalizeName(item.name));
        if (!match) return item;
        return {
          ...item,
          priceCents: typeof match.price === 'number' && match.price > 0 ? match.price : item.priceCents,
          inStock: match.available === false ? false : item.inStock,
        };
      }

      const match =
        (item.cloverItemId ? byId.get(item.cloverItemId) : undefined) ||
        byName.get(normalizeName(item.name));

      const hasValidPrice = match && typeof match.price === 'number' && match.price > 0;

      if (!hasValidPrice) {
        missingPriceItems.push(`${item.name} (${item.id})`);
        console.warn(
          `[Clover Price Missing] Item "${item.name}" (id: ${item.id}, category: ${item.category}) not found or has no price in Clover. Showing as Sold Out.`
        );
        return {
          ...item,
          priceCents: 0,
          inStock: false,
        };
      }

      return {
        ...item,
        priceCents: match.price as number,
        inStock: match.available === false ? false : item.inStock,
      };
    });

    if (missingPriceItems.length > 0) {
      console.warn(
        `[Clover Price Missing Summary] ${missingPriceItems.length} item(s) marked Sold Out due to missing Clover price: ${missingPriceItems.join(', ')}`
      );
    }

    // 2. Sync scoop sizes if matching size items exist in Clover
    const sizeAliases: Record<string, string[]> = {
      small: ['single scoop', 'small scoop', '1 scoop', 'regular scoop'],
      double: ['double scoop', '2 scoops', 'regular double scoop'],
      flight: ['4 scoop flight', 'flight', 'four scoop sampler', 'scoop flight'],
      shake: ['craft milkshake', 'milkshake', 'ice cream milkshake'],
    };

    baseMenu.scoopSizes = baseMenu.scoopSizes.map((size) => {
      const candidates = [normalizeName(size.label), ...(sizeAliases[size.id] || [])];
      for (const cand of candidates) {
        const match = byName.get(cand);
        if (match && typeof match.price === 'number' && match.price > 0) {
          return { ...size, priceCents: match.price };
        }
      }
      return size;
    });

    return baseMenu;
  } catch (err) {
    console.error('[Clover Menu Sync] Unexpected error, marking unpriced items as Sold Out:', err);
    baseMenu.items = baseMenu.items.map((item) =>
      item.priceCents <= 0 ? { ...item, inStock: false } : item
    );
    return baseMenu;
  }
}
