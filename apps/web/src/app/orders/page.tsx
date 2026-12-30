import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrderLookup } from "@/components/store/OrderLookup";

export const metadata: Metadata = {
  title: "Order lookup",
  description:
    "Look up an OUDYN WATCHS order with the order number and the email used at checkout.",
};

export default function OrdersPage() {
  return (
    <main id="main">
      <div className="container">
        <PageHeader
          title="Order lookup"
          intro="Check the payment status and contents of an order. Both the order number and the checkout email are required."
          meta={
            <>
              <span>Order status</span>
              <span>USD</span>
            </>
          }
        />
      </div>
      <div className="container">
        <OrderLookup />
      </div>
    </main>
  );
}