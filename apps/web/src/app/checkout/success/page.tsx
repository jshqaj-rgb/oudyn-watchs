import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { PaymentReturn } from "@/components/store/PaymentReturn";

export const metadata: Metadata = {
  title: "Payment confirmation",
  description: "Confirm the status of your OUDYN order payment.",
};

export default function CheckoutSuccessPage() {
  return (
    <main id="main">
      <PageHeader
        title="Payment confirmation"
        intro="The payment provider has returned you to OUDYN. We check the order status below and email the next steps."
        meta={<><span>Secure payment</span><span>Email confirmation follows</span></>}
      />
      <div className="container">
        <PaymentReturn />
      </div>
    </main>
  );
}
