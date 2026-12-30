import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { SuccessView } from "@/components/store/SuccessView";

export const metadata: Metadata = {
  title: "Order confirmation",
  description:
    "Confirmation for an OUDYN WATCHS order: the PayPal approval is captured here and the order status shown.",
  robots: { index: false, follow: false },
};

export default function SuccessPage() {
  return (
    <main id="main">
      <div className="container">
        <PageHeader
          title="Order confirmation"
          intro="PayPal returns to this page after approval. The order is only reserved once the payment is confirmed."
          meta={
            <>
              <span>PayPal</span>
              <span>USD</span>
            </>
          }
        />
      </div>
      <div className="container">
        <Suspense
          fallback={
            <p role="status" style={{ padding: "40px 0", fontSize: 13 }}>
              Reading the order…
            </p>
          }
        >
          <SuccessView />
        </Suspense>
      </div>
    </main>
  );
}