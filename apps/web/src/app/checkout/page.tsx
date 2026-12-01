import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { CheckoutView } from "@/components/store/CheckoutView";

export const metadata: Metadata = {
  title: "Secure checkout",
  description:
    "Complete your OUDYN order. Payment is handled by our payment provider; order details are confirmed by email.",
};

export default function CheckoutPage() {
  return (
    <main id="main">
      <div className="container">
        <PageHeader
          title="Secure checkout"
          intro="Complete delivery details and pay on the provider’s secure page. We confirm the watch, insured shipping and the final USD total by email."
          meta={
            <>
              <span>Card payment</span>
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
