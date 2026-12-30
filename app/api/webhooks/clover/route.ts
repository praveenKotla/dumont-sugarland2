import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { markOrderAsOnlinePickup } from '@/lib/cloverOrderType';

function verifyCloverSignature(
    rawBody: string,
    signatureHeader: string | null,
    secret: string
): boolean {
  if (!signatureHeader) return false;

  const parts = Object.fromEntries(
      signatureHeader.split(',').map((part) => {
        const [key, ...rest] = part.trim().split('=');
        return [key, rest.join('=')];
      })
  );

  const timestamp = parts.t;
  const receivedSig = parts.v1;
  if (!timestamp || !receivedSig) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(signedPayload, 'utf8')
      .digest('hex');

  const expectedBuf = Buffer.from(expectedSig, 'hex');
  const receivedBuf = Buffer.from(receivedSig, 'hex');

  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('clover-signature');
    const webhookSecret = process.env.CLOVER_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error('[Clover Webhook] Missing CLOVER_WEBHOOK_SECRET');
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
    }

    if (!verifyCloverSignature(rawBody, signature, webhookSecret)) {
      console.warn('[Clover Webhook] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    console.log('[Clover Webhook Verified]', JSON.stringify(event));

    // Hosted Checkout webhook sends: { status: "APPROVED", type: "PAYMENT", id: "<paymentId>", ... }
    const status = String(event?.status || '').toUpperCase();
    const paymentId: string | undefined = event?.id;

    if (status !== 'APPROVED' || !paymentId) {
      console.log('[Clover Webhook] Skipping print (not APPROVED or missing payment id)', {
        status,
        paymentId,
      });
      return NextResponse.json({ received: true, printed: false });
    }

    const baseUrl = process.env.CLOVER_API_BASE_URL || 'https://api.clover.com';
    const merchantId = process.env.CLOVER_MERCHANT_ID;
    const restApiToken = process.env.CLOVER_REST_API_TOKEN;

    if (!merchantId || !restApiToken) {
      console.error('[Clover Print] Missing CLOVER_MERCHANT_ID or CLOVER_REST_API_TOKEN');
      return NextResponse.json({ received: true, printed: false });
    }

    // Step 1: Fetch the Payment from Clover to get the associated Order ID
    const paymentRes = await fetch(
        `${baseUrl}/v3/merchants/${merchantId}/payments/${paymentId}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${restApiToken}`,
          },
          cache: 'no-store',
        }
    );

    const paymentData = await paymentRes.json().catch(() => ({}));
    const orderId: string | undefined = paymentData?.order?.id;

    if (!paymentRes.ok || !orderId) {
      console.error('[Clover Payment Lookup Failed]', paymentRes.status, paymentData);
      return NextResponse.json({ received: true, printed: false });
    }

    console.log('[Clover Order Resolved]', { paymentId, orderId });

    // Step 1b: Put ONLINE PICKUP + PREPAID in the order title before printing
    await markOrderAsOnlinePickup(orderId, {
      baseUrl,
      merchantId,
      token: restApiToken,
      title: 'ONLINE PICKUP - PREPAID',
      note: 'PREPAID (dumontsugarland.com)',
    });

    // Step 2: Send the Order to the merchant's default Clover order/kitchen printer
    const printRes = await fetch(
        `${baseUrl}/v3/merchants/${merchantId}/print_event`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${restApiToken}`,
          },
          body: JSON.stringify({
            orderRef: { id: orderId },
          }),
        }
    );

    const printData = await printRes.json().catch(() => ({}));

    if (!printRes.ok) {
      console.error('[Clover Print Failed]', printRes.status, printData);
      return NextResponse.json({ received: true, printed: false, printError: printData });
    }

    console.log('[Clover Print Sent]', printData);
    return NextResponse.json({ received: true, printed: true, printEvent: printData });
  } catch (err) {
    console.error('[Clover Webhook Error]', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 400 });
  }
}
