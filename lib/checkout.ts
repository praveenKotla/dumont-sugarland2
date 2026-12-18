export interface CheckoutCartItem {
  id: string;
  quantity: number;
  sizeId?: string;
  note?: string;
}

export interface CheckoutCustomer {
  firstName?: string;
  lastName?: string;
  email?: string;
}

export interface CheckoutResponse {
  href?: string;
  checkoutSessionId?: string;
  expirationTime?: number;
  demoMode?: boolean;
  payloadPreview?: Record<string, unknown>;
  error?: string;
}

export async function createCloverCheckout(
  items: CheckoutCartItem[],
  customer?: CheckoutCustomer
): Promise<CheckoutResponse> {
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, customer }),
  });

  const data: CheckoutResponse = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to start Clover checkout.');
  }
  return data;
}
