"use client";

import { formatPrice } from "@/lib/price";
import { confirmOrder, getShop, type ShopOrderStatus } from "@/lib/shop";
import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./PaymentReturn.module.css";

export function PaymentReturn() {
  const [orderNo, setOrderNo] = useState("");
  const [order, setOrder] = useState<ShopOrderStatus | null>(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const [continuing, setContinuing] = useState(false);

  useEffect(() => {
    setOrderNo(new URLSearchParams(window.location.search).get("orderNo") ?? "");
  }, []);

  useEffect(() => {
    if (!orderNo) return;
    let cancelled = false;
    let attempts = 0;
    void confirmOrder(orderNo).catch(() => {
      /* confirm is best-effort; order polling is authoritative */
    });

    const check = async () => {
      try {
        const shop = await getShop();
        const data = await shop.orders.get(orderNo);
        if (cancelled) return;
        setOrder(data);
        setTries(attempts);
        if (data.paymentStatus !== "paid" && attempts < 39) {
          attempts += 1;
          window.setTimeout(check, 3000);
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "We could not read this order.");
      }
    };

    check();
    return () => {
      cancelled = true;
    };
  }, [orderNo]);

  const paid = order?.paymentStatus === "paid";

  const continuePayment = async () => {
    if (!orderNo) return;
    setContinuing(true);
    setError("");
    try {
      const shop = await getShop();
      const methods = await shop.payments.methods();
      const provider = order?.paymentProvider || methods.providers[0]?.provider;
      if (!provider) throw new Error("No payment provider is available. Write to studio@oudyn.com.");
      const session = await shop.payments.pay(orderNo, provider);
      window.location.assign(session.checkoutUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The payment page could not be opened.");
    } finally {
      setContinuing(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <p className={styles.label}>{paid ? "Payment received" : "Payment pending"}</p>
      <h2 className={styles.title}>{paid ? "Thank you. Your watch is secured." : "We are confirming your payment."}</h2>
      {error ? <p className={styles.error}>{error}</p> : null}
      {!orderNo ? (
        <p className={styles.body}>No order number was supplied. Write to studio@oudyn.com with your payment receipt.</p>
      ) : (
        <p className={styles.body}>
          {paid
            ? "Your payment is confirmed. We will email the dispatch date, tracking and insured shipping details."
            : `Order ${orderNo} is being checked with the payment provider. This page refreshes automatically; you can also wait for the confirmation email.`}
        </p>
      )}
      {order ? (
        <dl className={styles.rows}>
          <div><dt>Order number</dt><dd>{order.orderNo ?? orderNo}</dd></div>
          <div><dt>Payment status</dt><dd>{order.paymentStatus ?? "pending"}</dd></div>
          {typeof order.totalAmountUsd === "number" ? (
            <div><dt>Order total</dt><dd>{formatPrice(order.totalAmountUsd)}</dd></div>
          ) : null}
        </dl>
      ) : null}
      {!paid && orderNo && tries >= 39 ? (
        <p className={styles.body}>Payment confirmation is taking longer than usual. Email studio@oudyn.com with order {orderNo}.</p>
      ) : null}
      <div className={styles.actions}>
        {!paid && orderNo ? (
          <button type="button" className={styles.button} onClick={continuePayment} disabled={continuing}>
            {continuing ? "Opening payment…" : "Continue payment"}
          </button>
        ) : (
          <Link href="/products" className={styles.button}>Back to watches</Link>
        )}
        <a href="mailto:studio@oudyn.com" className={styles.link}>studio@oudyn.com</a>
      </div>
    </div>
  );
}
