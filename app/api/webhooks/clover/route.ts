import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('clover-signature') || req.headers.get('x-clover-signature');

    // TODO: Verify HMAC signature with process.env.CLOVER_WEBHOOK_SECRET in production
    const event = JSON.parse(rawBody);
    console.log('[Clover Webhook Received]', {
      hasSignature: Boolean(signature),
      type: event?.type || 'unknown',
      id: event?.id || null,
    });

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error('[Clover Webhook Error]', err);
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }
}