import Link from 'next/link';
import { CheckCircle2, MapPin, ArrowLeft } from 'lucide-react';

export default function CheckoutSuccessPage() {
  return (
    <main className="min-h-screen bg-cream flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-espresso/10 rounded-3xl p-8 md:p-10 text-center shadow-sm">
        <div className="w-14 h-14 rounded-full bg-olive/10 text-olive flex items-center justify-center mx-auto mb-5">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="font-serif text-3xl text-espresso mb-3">
          Order Confirmed!
        </h1>
        <p className="text-espresso/75 mb-6 leading-relaxed">
          Thank you for ordering from <strong>Dumont Creamery &amp; Café — Sugar Land</strong>.
          Your order is being prepared fresh at the counter.
        </p>
        <div className="bg-cream rounded-2xl p-4 text-sm text-espresso/80 mb-8 flex items-center justify-center gap-2">
          <MapPin className="w-4 h-4 text-olive shrink-0" />
          <span>4734 LJ Parkway, Ste. 300, Sugar Land, TX 77479</span>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-olive text-cream px-6 py-3 rounded-full font-medium hover:bg-olive-dark transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Menu
        </Link>
      </div>
    </main>
  );
}
