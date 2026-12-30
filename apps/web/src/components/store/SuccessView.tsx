"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/price";
import { getShop, ShopSdkError, type ShopOrderStatus } from "@/lib/shop";
import styles from "./SuccessView.module.css";

type Phase = "reading" | "capturing" | "paid" | "unpaid" | "failed";

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : "The confirmation could not be completed.";
}

function codeOf(cause: unknown): string {
  return cause instanceof ShopSdkError ? cause.code : "";
}

export function SuccessView() {
  const params = useSearchParams();
  const orderNo = (params.get("orderNo") ?? "").trim();
  const token = (params.get("token") ?? "").trim();
  const started = useRef(false);

  const [phase, setPhase] = useState<Phase>("reading");
  const [order, setOrder] = useState<ShopOrderStatus | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!orderNo) {
      setPhase("failed");
      setMessage("This page has no order number.");
      return;
    }

    let alive = true;
    const run = async () => {
      const shop = await getShop();

      if (token) {
        setPhase("capturing");
        try {
          await shop.orders.capture(orderNo, token);
        } catch (cause) {
          const code = codeOf(cause);
          if (code === "PAYPAL_ALREADY_CAPTURED") {
            // The approval was already captured; the order status is the source of truth.
          } else if (code === "PAYPAL_NOT_COMPLETED") {
            if (alive) {
              setPhase("unpaid");
              setMessage("PayPal did not record an approval for this order. Nothing was charged.");
            }
            return;
          } else if (code === "PAYPAL_ORDER_MISMATCH") {
            if (alive) {
              setPhase("failed");
              setMessage("This PayPal approval does not belong to this order.");
            }
            return;
          } else {
            if (alive) {
              setPhase("failed");
              setMessage(messageOf(cause));
            }
            return;
          }
        }
      }

      try {
        const status = await shop.orders.get(orderNo);
        if (!alive) return;
        setOrder(status);
        if (status.paymentStatus === "paid") {
          setPhase("paid");
        } else {
          setPhase("unpaid");
          setMessage("No payment has been confirmed for this order yet.");
        }
      } catch (cause) {
        if (!alive) return;
        setPhase("unpaid");
        setMessage(messageOf(cause));
      }
    };

    void run();
    return () => {
      alive = false;
    };
  }, [orderNo, token]);

  if (phase === "reading" || phase === "capturing") {
    return (
      <section className={styles.panel} aria-live="polite">
        <p className={styles.label}>{phase === "reading" ? "Order confirmation" : "Confirming payment"}</p>
        <h2 className={styles.title}>
          {phase === "reading" ? "Reading the order…" : "Waiting for PayPal to confirm."}
        </h2>
        <p className={styles.note}>
          {phase === "reading"
            ? "Looking up the order you just placed."
            : "This usually takes a moment. Do not close this page."}
        </p>
      </section>
    );
  }

  if (phase === "paid" && order) {
    return (
      <section className={styles.panel} aria-live="polite">
        <p className={styles.label}>Payment confirmed</p>
        <h2 className={styles.title}>Thank you. The watch is reserved.</h2>
        <dl className={styles.facts}>
          <div>
            <dt>Order</dt>
            <dd>{order.orderNo}</dd>
          </div>
          <div>
            <dt>Paid</dt>
            <dd>{formatPrice(order.totalAmountUsd)}</dd>
          </div>
          {order.paidAt ? (
            <div>
              <dt>Confirmed</dt>
              <dd>{new Date(order.paidAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</dd>
            </div>
          ) : null}
        </dl>

        <ul className={styles.items}>
          {order.items.map((item) => (
            <li key={`${item.sku ?? item.name}-${item.quantity}`}>
              <span>{item.name}</span>
              <span>
                {item.quantity} × {formatPrice(item.priceUsd)}
              </span>
            </li>
          ))}
        </ul>

        <p className={styles.note}>
          A receipt is sent to the email used at checkout. Insured shipping and any import
          charges are confirmed before dispatch.
        </p>
        <div className={styles.actions}>
          <Link href="/orders" className={styles.secondary}>
            Look up this order
          </Link>
          <Link href="/watches" className={styles.primary}>
            Continue browsing
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-live="polite">
      <p className={styles.label}>{phase === "unpaid" ? "Payment not confirmed" : "Confirmation issue"}</p>
      <h2 className={styles.title}>
        {phase === "unpaid" ? "The order is open, but no payment was taken." : "We could not confirm this order."}
      </h2>
      {message ? <p className={styles.note}>{message}</p> : null}
      {orderNo ? (
        <p className={styles.note}>
          Order <strong>{orderNo}</strong>. Keep the number; the studio can check it by email.
        </p>
      ) : null}
      <p className={styles.note}>
        Nothing is charged without your approval on PayPal. Write to{" "}
        <a href="mailto:studio@oudyn.com">studio@oudyn.com</a> if you expected a payment to
        appear.
      </p>
      <div className={styles.actions}>
        <Link href="/orders" className={styles.secondary}>
          Look up an order
        </Link>
        <Link href="/contact" className={styles.primary}>
          Contact the studio
        </Link>
      </div>
    </section>
  );
}