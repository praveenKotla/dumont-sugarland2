import Link from 'next/link';
import { AlertCircle, ArrowLeft } from 'lucide-react';

export default function CheckoutCancelPage() {
  return (
    <main className="min-h-screen bg-cream flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-espresso/10 rounded-3xl p-8 md:p-10 text-center shadow-sm">
        <div className="w-14 h-14 rounded-full bg-honey/15 text-honey flex items-center justify-center mx-auto mb-5">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h1 className="font-serif text-3xl text-espresso mb-3">
          Checkout Canceled
        </h1>
        <p className="text-espresso/75 mb-8 leading-relaxed">
          No payment was processed. You can return to the menu to adjust your order or try again whenever you&apos;re ready.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-espresso text-cream px-6 py-3 rounded-full font-medium hover:opacity-90 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Dumont Sugar Land
        </Link>
      </div>
    </main>
  );
}
