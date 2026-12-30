// lib/cloverOrderType.ts

export const ONLINE_PICKUP_ORDER_TYPE_ID =
  process.env.CLOVER_ORDER_TYPE_ID?.trim() || 'REQUIRED';

export const ONLINE_PICKUP_LABEL =
  process.env.CLOVER_ORDER_TYPE_LABEL?.trim() || 'ONLINE PICKUP';

const DEFAULT_TITLE = '*** ONLINE ORDER ***';
const DEFAULT_ORDER_NOTE = 'ONLINE PICKUP — PREPAID';

interface CloverOrderType {
  id: string;
  label?: string;
}

interface CloverConfig {
  baseUrl: string;
  merchantId: string;
  token: string;
}

let cachedOrderType: { cacheKey: string; id: string } | null = null;

function getCloverConfig(): CloverConfig | null {
  const merchantId = process.env.CLOVER_MERCHANT_ID?.trim();
  const token = (
    process.env.CLOVER_REST_API_TOKEN ||
    process.env.CLOVER_API_TOKEN ||
    ''
  ).trim();
  const baseUrl = (
    process.env.CLOVER_API_BASE_URL ||
    process.env.CLOVER_API_BASE ||
    process.env.CLOVER_REST_BASE_URL ||
    'https://api.clover.com'
  )
    .trim()
    .replace(/\/+$|^\/+|\/+$/g, '');

  if (!merchantId || !token) {
    console.warn('[Clover OrderType] Missing CLOVER_MERCHANT_ID or CLOVER_REST_API_TOKEN');
    return null;
  }

  return { baseUrl, merchantId, token };
}

export async function resolveOnlinePickupOrderTypeId(
  cfg?: CloverConfig
): Promise<string | null> {
  if (process.env.CLOVER_SKIP_ORDER_TYPE_ID === 'true') {
    return null;
  }

  const configuredId = ONLINE_PICKUP_ORDER_TYPE_ID;
  if (configuredId) return configuredId;

  const clover = cfg || getCloverConfig();
  if (!clover) return null;

  const cacheKey = `${clover.baseUrl}|${clover.merchantId}|${ONLINE_PICKUP_LABEL.toLowerCase()}`;
  if (cachedOrderType?.cacheKey === cacheKey) {
    return cachedOrderType.id;
  }

  try {
    const res = await fetch(
      `${clover.baseUrl}/v3/merchants/${encodeURIComponent(clover.merchantId)}/order_types?limit=100`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${clover.token}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      console.warn(
        `[Clover OrderType] Failed to list order_types (${res.status}): ${await res.text()}`
      );
      return null;
    }

    const data = (await res.json()) as { elements?: CloverOrderType[] };
    const match = (data.elements || []).find(
      (ot) => (ot.label || '').trim().toLowerCase() === ONLINE_PICKUP_LABEL.toLowerCase()
    );

    if (!match?.id) {
      console.warn(
        `[Clover OrderType Missing] No Order Type labeled "${ONLINE_PICKUP_LABEL}" found in Clover`
      );
      return null;
    }

    cachedOrderType = { cacheKey, id: match.id };
    return match.id;
  } catch (err) {
    console.warn('[Clover OrderType] Error looking up order_types:', err);
    return null;
  }
}

export async function markOrderAsOnlinePickup(
  orderId: string,
  options?: { title?: string; note?: string; baseUrl?: string; merchantId?: string; token?: string }
): Promise<{ ok: boolean; orderTypeId: string | null }> {
  const baseConfig = getCloverConfig();
  const clover: CloverConfig | null = baseConfig
    ? {
        baseUrl: (options?.baseUrl || baseConfig.baseUrl).replace(/\/+$/g, ''),
        merchantId: options?.merchantId || baseConfig.merchantId,
        token: options?.token || baseConfig.token,
      }
    : null;

  if (!clover || !orderId) {
    return { ok: false, orderTypeId: null };
  }

  const orderTypeId = await resolveOnlinePickupOrderTypeId(clover);
  const title = options?.title ?? DEFAULT_TITLE;
  const note = options?.note ?? DEFAULT_ORDER_NOTE;
  const orderUrl = `${clover.baseUrl}/v3/merchants/${encodeURIComponent(
    clover.merchantId
  )}/orders/${encodeURIComponent(orderId)}`;

  const postOrderUpdate = async (payload: Record<string, unknown>) =>
    fetch(orderUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${clover.token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

  try {
    const primaryPayload: Record<string, unknown> = { title, note };
    if (orderTypeId) {
      primaryPayload.orderType = { id: orderTypeId };
    }

    let res = await postOrderUpdate(primaryPayload);

    if (!res.ok && orderTypeId) {
      const errBody = await res.text();
      console.warn(
        `[Clover OrderType] Update with orderType ${orderTypeId} failed (${res.status}): ${errBody}. Retrying with title/note only.`
      );
      res = await postOrderUpdate({ title, note });
    }

    if (!res.ok) {
      console.warn(
        `[Clover OrderType] Failed to update order ${orderId} (${res.status}): ${await res.text()}`
      );
      return { ok: false, orderTypeId: null };
    }

    console.log(
      `[Clover OrderType] Marked order ${orderId} as ${ONLINE_PICKUP_LABEL}${
        orderTypeId ? ` (${orderTypeId})` : ' (title/note fallback)'
      }`
    );
    return { ok: true, orderTypeId };
  } catch (err) {
    console.warn(`[Clover OrderType] Error updating order ${orderId}:`, err);
    return { ok: false, orderTypeId: null };
  }
}

export function prefixOnlineItemNote(note?: string): string {
  const cleaned = note?.trim();
  if (!cleaned) return ONLINE_PICKUP_LABEL;
  return cleaned.toUpperCase().startsWith('ONLINE')
    ? cleaned
    : `${ONLINE_PICKUP_LABEL} | ${cleaned}`;
}
