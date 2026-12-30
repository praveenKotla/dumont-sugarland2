import { NextResponse } from 'next/server';
import { getLiveMenu } from '@/lib/cloverMenu';
import { prefixOnlineItemNote } from '@/lib/cloverOrderType';

interface CartRequestItem {
  id: string;
  quantity: number;
  sizeId?: string;
  note?: string;
}

interface CheckoutRequestBody {
  items: CartRequestItem[];
  customer?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
}

export async function POST(req: Request) {
  try {
    const body: CheckoutRequestBody = await req.json();

    if (!body.items || body.items.length === 0) {
      return NextResponse.json({ error: 'Cart is empty.' }, { status: 400 });
    }

    const menuData = await getLiveMenu();
    const catalog = new Map(menuData.items.map((item) => [item.id, item]));
    const scoopSizes = new Map(menuData.scoopSizes.map((s) => [s.id, s]));
    const taxRateId = process.env.CLOVER_TAX_RATE_ID;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

    // Always calculate prices on the server from data/menu.json
    const lineItems = body.items.map((cartItem) => {
      const product = catalog.get(cartItem.id);
      if (!product || !product.inStock) {
        throw new Error(`Item unavailable: ${cartItem.id}`);
      }

      const qty = Math.max(1, Math.min(25, Math.floor(cartItem.quantity)));
      let unitPriceCents = product.priceCents;
      let itemName = product.name;

      if (product.category === 'scoops' && cartItem.sizeId) {
        const sizeObj = scoopSizes.get(cartItem.sizeId);
        if (sizeObj) {
          unitPriceCents = sizeObj.priceCents;
          itemName = `${product.name} (${sizeObj.label})`;
        }
      }

      return {
        name: itemName,
        price: unitPriceCents, // Integer in cents
        unitQty: qty,
        note: prefixOnlineItemNote(cartItem.note).slice(0, 120),
        ...(taxRateId
          ? {
              taxRates: [
                {
                  id: taxRateId,
                  name: 'TX Sales Tax',
                  rate: menuData.store.taxRateCloverUnits, // 825000 = 8.25%
                },
              ],
            }
          : {}),
      };
    });

    const cloverPayload: Record<string, unknown> = {
      customer: {
        ...(body.customer?.firstName ? { firstName: body.customer.firstName } : {}),
        ...(body.customer?.lastName ? { lastName: body.customer.lastName } : {}),
        ...(body.customer?.email ? { email: body.customer.email } : {}),
      },
      shoppingCart: { lineItems },
      tips: { enabled: true },
      redirectUrls: {
        success: `${siteUrl}/checkout/success`,
        failure: `${siteUrl}/checkout/cancel?status=failed`,
        cancel: `${siteUrl}/checkout/cancel`,
      },
    };

    if (process.env.CLOVER_PAGE_CONFIG_UUID) {
      cloverPayload.pageConfigUuid = process.env.CLOVER_PAGE_CONFIG_UUID;
    }

    const baseUrl = process.env.CLOVER_API_BASE_URL;
    const merchantId = process.env.CLOVER_MERCHANT_ID;
    const privateToken = process.env.CLOVER_PRIVATE_TOKEN;

    // Graceful local test mode when Clover credentials are not yet added to .env.local
    if (
      !baseUrl ||
      !merchantId ||
      !privateToken ||
      merchantId === 'your_merchant_id_here' ||
      privateToken === 'your_hosted_checkout_private_token_here'
    ) {
      return NextResponse.json({
        demoMode: true,
        payloadPreview: cloverPayload,
      });
    }

    const cloverRes = await fetch(
      `${baseUrl}/invoicingcheckoutservice/v1/checkouts`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${privateToken}`,
          'X-Clover-Merchant-Id': merchantId,
        },
        body: JSON.stringify(cloverPayload),
        cache: 'no-store',
      }
    );

    const data = await cloverRes.json();

    if (!cloverRes.ok) {
      return NextResponse.json(
        { error: data?.message || 'Clover checkout creation failed.' },
        { status: cloverRes.status }
      );
    }

    return NextResponse.json({
      href: data.href,
      checkoutSessionId: data.checkoutSessionId,
      expirationTime: data.expirationTime,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
