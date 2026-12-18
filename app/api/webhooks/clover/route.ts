import crypto from 'crypto';
import { NextResponse } from 'next/server';

function verifyCloverSignature(
    rawBody: string,
    signatureHeader: string | null,
    secret: string
): boolean {
  if (!signatureHeader) return false;

  // Format: "t=1642599079,v1=abcdef..."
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

    const isValid = verifyCloverSignature(rawBody, signature, webhookSecret);
    if (!isValid) {
      console.warn('[Clover Webhook] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    console.log('[Clover Webhook Verified]', JSON.stringify(event));

    // Only print when payment is approved/paid
    const status = String(event?.status || event?.data?.status || '').toUpperCase();
    const isPaid =
        status === 'APPROVED' ||
        status === 'PAID' ||
        status === 'SUCCESS' ||
        event?.type === 'PAYMENT';

    // Extract Clover Order ID from the Hosted Checkout webhook payload
    const orderId: string | undefined =
        event?.orderId ||
        event?.merchantOrderId ||
        event?.data?.orderId ||
        event?.data?.order?.id;

    if (!isPaid || !orderId) {
      return NextResponse.json({ received: true, printed: false });
    }

    const baseUrl = process.env.CLOVER_API_BASE_URL || 'https://api.clover.com';
    const merchantId = process.env.CLOVER_MERCHANT_ID;
    const restApiToken = process.env.CLOVER_REST_API_TOKEN;

    if (!merchantId || !restApiToken) {
      console.error('[Clover Print] Missing CLOVER_MERCHANT_ID or CLOVER_REST_API_TOKEN');
      return NextResponse.json({ received: true, printed: false });
    }

    // Fire the order to the merchant's default Clover order/kitchen printer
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
      // Still return 200 so Clover doesn't infinitely retry a printer config error
      return NextResponse.json({ received: true, printed: false, printError: printData });
    }

    console.log('[Clover Print Sent]', printData);
    return NextResponse.json({ received: true, printed: true, printEvent: printData });
  } catch (err) {
    console.error('[Clover Webhook Error]', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 400 });
  }
}
