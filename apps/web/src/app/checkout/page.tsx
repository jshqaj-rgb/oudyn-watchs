import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { CheckoutView } from "@/components/store/CheckoutView";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Pay for a pre-owned watch from OUDYN by PayPal after entering your delivery details. If PayPal cannot open for the order, the studio sends payment instructions by email.",
};

export default function CheckoutPage() {
  return (
    <main id="main">
      <div className="container">
        <PageHeader
          title="Checkout"
          intro="Enter your delivery details, then approve the USD total on PayPal. Nothing is charged before you approve. If PayPal cannot open for the order, the studio confirms the total and payment by email."
          meta={
            <>
              <span>PayPal</span>
              <span>USD</span>
            </>
          }
        />
      </div>
      <div className="container">
        <CheckoutView />
      </div>
    </main>
  );
}
