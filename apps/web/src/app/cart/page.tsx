import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { CartView } from "@/components/store/CartView";

export const metadata: Metadata = { title: "Bag", description: "Review the watches in your OUDYN bag." };

export default function CartPage() {
  return (
    <main id="main">
      <PageHeader title="Bag" intro="Review your selection before continuing to delivery and payment." meta={<><span>USD</span><span>Stock checked at checkout</span></>} />
      <div className="container"><CartView /></div>
    </main>
  );
}
