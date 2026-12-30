"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/price";
import { getShop, ShopSdkError, type ShopOrderStatus } from "@/lib/shop";
import styles from "./OrderLookup.module.css";

const COOLDOWN_MS = 30_000;

function messageOf(cause: unknown): string {
  if (cause instanceof ShopSdkError && cause.status === 403) {
    return "That order number and email do not match.";
  }
  return cause instanceof Error ? cause.message : "The order could not be looked up.";
}

export function OrderLookup() {
  const [orderNo, setOrderNo] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [order, setOrder] = useState<ShopOrderStatus | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cooldown > 0) return;
    setError("");
    setBusy(true);
    try {
      const shop = await getShop();
      const found = await shop.orders.get(orderNo.trim(), email.trim());
      setOrder(found);
    } catch (cause) {
      setOrder(null);
      setError(messageOf(cause));
      setCooldown(COOLDOWN_MS);
      window.setTimeout(() => setCooldown(0), COOLDOWN_MS);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <form className={styles.form} onSubmit={submit}>
        <p className={styles.label}>Order lookup</p>
        <p className={styles.note}>
          Use the order number from the confirmation email and the email address used at
          checkout. The email is checked against the order and never placed in the URL.
        </p>
        <label className={styles.field}>
          <span>Order number</span>
          <input
            name="orderNo"
            required
            autoComplete="off"
            value={orderNo}
            onChange={(event) => setOrderNo(event.target.value)}
            placeholder="SO-20261230-XXXXXX"
          />
        </label>
        <label className={styles.field}>
          <span>Email used at checkout</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <button className={styles.submit} type="submit" disabled={busy || cooldown > 0}>
          {busy ? "Looking up…" : cooldown > 0 ? `Try again in ${Math.ceil(cooldown / 1000)}s` : "Look up order"}
        </button>
        {error ? <p className={styles.error}>{error}</p> : null}
      </form>

      {order ? (
        <section className={styles.result} aria-live="polite">
          <p className={styles.label}>Order {order.orderNo}</p>
          <h2 className={styles.title}>
            {order.paymentStatus === "paid" ? "Paid and confirmed." : "Not paid yet."}
          </h2>
          <dl className={styles.facts}>
            <div>
              <dt>Status</dt>
              <dd>{order.paymentStatus}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{formatPrice(order.totalAmountUsd)}</dd>
            </div>
            {order.paymentProvider ? (
              <div>
                <dt>Paid with</dt>
                <dd>{order.paymentProvider}</dd>
              </div>
            ) : null}
            {order.paidAt ? (
              <div>
                <dt>Paid</dt>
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

          {order.paymentStatus === "paid" ? (
            <p className={styles.note}>
              Dispatch follows the shipping note on the confirmation email. Insured shipping
              and import charges are confirmed before dispatch.
            </p>
          ) : (
            <p className={styles.note}>
              No payment is recorded. If PayPal was approved, <Link href={`/success?orderNo=${encodeURIComponent(order.orderNo)}`}>reopen the confirmation</Link>{" "}
              or write to <a href="mailto:studio@oudyn.com">studio@oudyn.com</a>.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}