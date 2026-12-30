"use client";

import { formatPrice } from "@/lib/price";
import { getShop, ShopSdkError, type ShopPaymentMethods } from "@/lib/shop";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/components/store/StoreProvider";

import styles from "./CheckoutView.module.css";

const COUNTRIES = [
  "Hong Kong",
  "China",
  "Taiwan",
  "Singapore",
  "Japan",
  "South Korea",
  "United Kingdom",
  "United States",
  "Canada",
  "Australia",
  "France",
  "Germany",
  "Italy",
  "Spain",
  "Netherlands",
  "Switzerland",
  "United Arab Emirates",
];

type ManualOrder = {
  orderNo: string;
  email: string;
};

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : "The checkout could not be completed.";
}



export function CheckoutView() {
  const { hydrated, cart, subtotal, cartCount, clearCart } = useStore();
  const [form, setForm] = useState({
    email: "",
    name: "",
    phone: "",
    address: "",
    city: "",
    postalCode: "",
    country: "Hong Kong",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState<ManualOrder | null>(null);
  const [methods, setMethods] = useState<ShopPaymentMethods | null>(null);
  const confirmationRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let alive = true;
    getShop()
      .then((shop) => shop.payments.methods())
      .then((list) => alive && setMethods(list))
      .catch(() => alive && setMethods({ providers: [], currency: "USD", displayCurrency: "USD" }));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!manual) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    confirmationRef.current?.focus({ preventScroll: true });
  }, [manual]);

  const paypalEnabled = methods?.providers.some((item) => item.provider === "paypal") ?? false;

  if (!hydrated) return <p className={styles.status}>Reading the bag…</p>;

  if (manual) {
    return (
      <div className={styles.modalBackdrop}>
        <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="manual-title">
          <p className={styles.confirmLabel}>Order request received</p>
          <h2 ref={confirmationRef} tabIndex={-1} id="manual-title" className={styles.confirmTitle}>
            Check your email.
          </h2>
          <p className={styles.emptyText}>
            We have logged request <strong>{manual.orderNo}</strong>. Nothing has been charged.
          </p>
          <ol className={styles.manualSteps}>
            <li>A copy of this request is sent to <strong>{manual.email}</strong>.</li>
            <li>We confirm availability, the final USD total and how to pay by email.</li>
            <li>Dispatch follows once payment is agreed and received.</li>
          </ol>
          <div className={styles.confirmActions}>
            <Link href="/" className={styles.continue}>
              Return home
            </Link>
          </div>
          <p className={styles.payNote}>
            Keep order number {manual.orderNo}. Write to studio@oudyn.com if the email does not arrive.
          </p>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Your bag is empty.</p>
        <p className={styles.emptyText}>Choose a watch first; delivery and confirmation come next.</p>
        <Link href="/watches" className={styles.continue}>
          Browse watches
        </Link>
      </div>
    );
  }

  const update =
    (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((current) => ({ ...current, [key]: event.target.value }));
    };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const address = [form.address, form.city, form.postalCode, form.country]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(", ");

    try {
      const shop = await getShop();
      const idempotencyKey = crypto.randomUUID();
      const missing = cart.find((line) => !line.productId);
      if (missing) throw new ShopSdkError("One item is no longer available. Refresh the bag.", 409, "INSUFFICIENT_STOCK");

      const order = await shop.orders.create({
        lines: cart.map((line) => ({ productId: line.productId as string, quantity: line.quantity })),
        customer: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          address,
        },
        idempotencyKey,
      });

      if (!order?.orderNo) throw new Error("The order was created without an order number.");

      clearCart();

      if (paypalEnabled) {
        const session = await shop.payments.pay(order.orderNo, "paypal");
        if (!session?.checkoutUrl) {
          throw new ShopSdkError("PayPal did not return an approval link. Please retry.", 502, "PAYPAL_NO_LINK");
        }
        sessionStorage.setItem("oudyn.pendingOrder", order.orderNo);
        window.location.assign(session.checkoutUrl);
        return;
      }

      setManual({ orderNo: order.orderNo, email: form.email });
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.layout}>
      <form className={styles.form} onSubmit={submit}>
        <section className={styles.block}>
          <p className={styles.blockTitle}>Payment and delivery</p>
          <p className={styles.paymentNote}>
            {paypalEnabled
              ? "Complete your delivery details, then approve the total on PayPal. The watch is reserved once PayPal confirms the payment."
              : "Complete your delivery details and send the request. We confirm the watch, the total and how to pay by email; nothing is charged on this site."}
          </p>

          <div className={styles.fields}>
            <label className={`${styles.field} ${styles.wide}`}>
              <span>Email for order confirmation</span>
              <input type="email" name="email" autoComplete="email" required value={form.email} onChange={update("email")} placeholder="you@example.com" />
            </label>
            <label className={`${styles.field} ${styles.wide}`}>
              <span>Full name</span>
              <input name="name" autoComplete="name" required maxLength={50} value={form.name} onChange={update("name")} placeholder="Name on the delivery" />
            </label>
            <label className={`${styles.field} ${styles.wide}`}>
              <span>Phone</span>
              <input type="tel" name="phone" autoComplete="tel" required value={form.phone} onChange={update("phone")} placeholder="+852 0000 0000" />
            </label>
            <label className={`${styles.field} ${styles.wide}`}>
              <span>Delivery address</span>
              <input name="address" autoComplete="street-address" required maxLength={200} value={form.address} onChange={update("address")} placeholder="Street and building" />
            </label>
            <label className={styles.field}>
              <span>City</span>
              <input name="city" autoComplete="address-level2" required value={form.city} onChange={update("city")} placeholder="City" />
            </label>
            <label className={styles.field}>
              <span>Postal code</span>
              <input name="postalCode" autoComplete="postal-code" value={form.postalCode} onChange={update("postalCode")} placeholder="Postal code" />
            </label>
            <label className={`${styles.field} ${styles.wide}`}>
              <span>Country or region</span>
              <select name="country" value={form.country} onChange={update("country")}>
                {COUNTRIES.map((country) => (<option key={country}>{country}</option>))}
              </select>
            </label>
          </div>

          <div className={styles.payBox}>
            <div className={styles.payHead}>
              <span>{paypalEnabled ? "PayPal checkout" : "Order request"}</span>
              <span>{paypalEnabled ? "Secure approval on PayPal" : "No payment online"}</span>
            </div>
            <button className={styles.submit} type="submit" disabled={submitting || !methods}>
              {submitting
                ? paypalEnabled
                  ? "Opening PayPal…"
                  : "Sending your request…"
                : paypalEnabled
                  ? "Continue to PayPal"
                  : methods
                    ? "Send order request"
                    : "Checking payment options…"}
            </button>
            <p className={styles.payNote}>
              {paypalEnabled
                ? "You approve the USD total on PayPal, then return here for confirmation. Nothing is charged before you approve."
                : "Nothing is charged here. We reply from studio@oudyn.com with availability, the final total and payment instructions."}
            </p>
          </div>
          <p className={styles.terms}>
            By continuing you agree to the <Link href="/terms">terms</Link> and confirm you have
            read the <Link href="/shipping">shipping and returns</Link> page. The amount below
            covers the watch; insured shipping and import taxes are confirmed before dispatch.
          </p>
          {error ? <p className={styles.error}>{error}</p> : null}
        </section>
      </form>

      <aside className={styles.summary}>
        <div className={styles.summaryHead}>
          <p className={styles.blockTitle}>Your selection</p>
          <span>{String(cartCount).padStart(2, "0")} {cartCount === 1 ? "piece" : "pieces"}</span>
        </div>

        <ul className={styles.lines}>
          {cart.map((line) => (
            <li key={line.key} className={styles.line}>
              <span className={styles.thumb}>
                <Image src={line.image ?? "/images/placeholder-watch.svg"} alt="" fill sizes="52px" className={styles.thumbImage} />
              </span>
              <span className={styles.lineBody}>
                <span className={styles.lineName}>{line.name}</span>
                <span className={styles.lineMeta}>{line.ref}{line.addOnLabel ? ` · ${line.addOnLabel}` : ""}</span>
              </span>
              <span className={styles.linePrice}>{formatPrice(line.price)}</span>
            </li>
          ))}
        </ul>

        <dl className={styles.totals}>
          <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
          <div><dt>Shipping and insurance</dt><dd>Quoted separately</dd></div>
          <div className={styles.grand}><dt>Watch total</dt><dd>{formatPrice(subtotal)}</dd></div>
        </dl>
        <p className={styles.summaryNote}>
          USD. No payment is taken on this site; payment is arranged by email. Insured shipping, duties and any bank fees are confirmed before dispatch.
        </p>
        <Link href="/watches" className={styles.continue}>Add another watch</Link>
      </aside>
    </div>
  );
}
