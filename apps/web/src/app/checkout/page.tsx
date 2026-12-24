import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { CheckoutView } from "@/components/store/CheckoutView";

export const metadata: Metadata = {
  title: "Order request",
  description:
    "Send OUDYN your delivery details and the reference you want. Nothing is charged on this site; availability, the final total and payment instructions follow by email.",
};

export default function CheckoutPage() {
  return (
    <main id="main">
      <div className="container">
        <PageHeader
          title="Order request"
          intro="Complete your delivery details and submit the order request. We confirm the watch, insured shipping and the final USD total by email; nothing is charged on this site."
          meta={
            <>
              <span>No online payment</span>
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
