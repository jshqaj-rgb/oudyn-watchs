"use client";

import { formatPrice } from "@/lib/price";
import { getShop, notifyOrder, ShopSdkError, type ShopPaymentMethods } from "@/lib/shop";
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

type Placed = {
  orderNo: string;
  total: number;
  email: string;
  payment: "failed";
  message: string;
};

type ManualOrder = {
  orderNo: string;
  total: number;
  email: string;
  notice?: string;
};

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : "The checkout could not be completed.";
}

function codeOf(cause: unknown): string {
  return cause instanceof ShopSdkError ? cause.code : "";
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
  const [methods, setMethods] = useState<ShopPaymentMethods | null>(null);
  const [methodsError, setMethodsError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [manual, setManual] = useState<ManualOrder | null>(null);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  const confirmationRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    getShop()
      .then((shop) => shop.payments.methods())
      .then((result) => {
        if (!cancelled) setMethods(result);
      })
      .catch((cause) => {
        if (!cancelled) setMethodsError(messageOf(cause));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!placed) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    confirmationRef.current?.focus({ preventScroll: true });
  }, [placed]);

  if (!hydrated) return <p className={styles.status}>Reading the bag…</p>;

  if (manual) {
    return (
      <div className={styles.modalBackdrop}>
        <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="manual-title">
          <p className={styles.confirmLabel}>Order created</p>
          <h2 id="manual-title" className={styles.confirmTitle}>
            Check your email to pay.
          </h2>
          <p className={styles.emptyText}>
            Payment for order <strong>{manual.orderNo}</strong> is arranged by email.
          </p>
          <ol className={styles.manualSteps}>
            <li>We will email a secure payment link to <strong>{manual.email}</strong>.</li>
            <li>Complete payment using the link in that email.</li>
            <li>We dispatch within one business day after payment clears.</li>
          </ol>
          {manual.notice ? <p className={styles.error}>{manual.notice}</p> : null}
          {resendNotice ? <p className={styles.payNote}>{resendNotice}</p> : null}
          <div className={styles.confirmActions}>
            <button
              type="button"
              className={styles.modalButton}
              disabled={resending}
              onClick={async () => {
                setResending(true);
                setResendNotice("");
                try {
                  await notifyOrder(manual.orderNo);
                  setResendNotice("The order email has been sent again.");
                } catch (cause) {
                  setResendNotice(`Email could not be sent: ${messageOf(cause)}`);
                } finally {
                  setResending(false);
                }
              }}
            >
              {resending ? "Sending…" : "Resend email"}
            </button>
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

  if (placed) {
    return (
      <div className={styles.confirmation}>
        <p className={styles.confirmLabel}>Order created</p>
        <h2 ref={confirmationRef} tabIndex={-1} className={styles.confirmTitle}>
          Payment could not start.
        </h2>
        <p className={styles.emptyText}>{placed.message}</p>
        <dl className={styles.confirmRows}>
          <div>
            <dt>Order number</dt>
            <dd>{placed.orderNo}</dd>
          </div>
          <div>
            <dt>Order total</dt>
            <dd>{formatPrice(placed.total)}</dd>
          </div>
          <div>
            <dt>Confirmation email</dt>
            <dd>{placed.email}</dd>
          </div>
        </dl>
        <div className={styles.confirmActions}>
          <Link href="/products" className={styles.continue}>
            Back to watches
          </Link>
          <a href="mailto:studio@oudyn.com" className={styles.textLink}>
            studio@oudyn.com
          </a>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Your bag is empty.</p>
        <p className={styles.emptyText}>Choose a watch first; delivery and payment come next.</p>
        <Link href="/products" className={styles.continue}>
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
      const liveMethods = methods ?? (await shop.payments.methods());
      setMethods(liveMethods);
      const idempotencyKey = crypto.randomUUID();

      const buildLines = async () => {
        const products = await Promise.all(
          cart.map((line) => shop.products.get(line.productId ?? line.slug)),
        );
        return cart.map((line, index) => {
          const live = products[index];
          if (!live.available || live.stock < line.quantity) {
            throw new ShopSdkError(
              `${line.name} is no longer available in this quantity.`,
              409,
              "INSUFFICIENT_STOCK",
            );
          }
          return {
            productId: live.id,
            quantity: line.quantity,
            ...(live.snapshot ? { snapshot: live.snapshot } : {}),
          };
        });
      };

      let lines = await buildLines();
      let order;
      try {
        order = await shop.orders.create({
          lines,
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            address,
          },
          idempotencyKey,
        });
      } catch (cause) {
        if (codeOf(cause) !== "SNAPSHOT_EXPIRED") throw cause;
        lines = await buildLines();
        order = await shop.orders.create({
          lines,
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            address,
          },
          idempotencyKey,
        });
      }

      if (!order?.orderNo) throw new Error("The order was created without an order number.");

      if (liveMethods.providers.length === 0) {
        clearCart();
        let notice = "";
        try {
          await notifyOrder(order.orderNo);
        } catch (cause) {
          notice = `The order email could not be sent yet: ${messageOf(cause)}. Use “Resend email”.`;
        }
        setManual({
          orderNo: order.orderNo,
          total: Number(order.totalAmountUsd ?? subtotal),
          email: form.email,
          notice,
        });
        return;
      }

      const session = await shop.payments.pay(order.orderNo, liveMethods.providers[0].provider);
      if (!session.checkoutUrl) throw new Error("The payment page could not be opened.");
      clearCart();
      window.location.assign(session.checkoutUrl);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSubmitting(false);
    }
  };

  const hasPayment = methods ? methods.providers.length > 0 : true;

  return (
    <div className={styles.layout}>
      <form className={styles.form} onSubmit={submit}>
        <section className={styles.block}>
          <p className={styles.blockTitle}>Payment and delivery</p>
          <p className={styles.paymentNote}>
            {hasPayment
              ? "Complete delivery details, then pay on the provider’s secure page. We confirm the watch and send the order details by email."
              : "Complete delivery details and place the order. We will email a secure payment link after confirming the watch and delivery cost."}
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
              <span>{hasPayment ? "Online payment" : "Order by email"}</span>
              <span>{hasPayment ? "Secure provider page" : "No payment online"}</span>
            </div>
            <button className={styles.submit} type="submit" disabled={submitting}>
              {submitting
                ? "Creating your order…"
                : hasPayment
                  ? `Pay online — ${formatPrice(subtotal)}`
                  : "Place order request"}
            </button>
            <p className={styles.payNote}>
              {hasPayment
                ? "Pay by card or a local payment method on the provider’s secure page. OUDYN does not receive or store your card details."
                : "No payment is taken online. We email a secure payment link after confirming availability and delivery."}
            </p>
          </div>
          {methodsError ? <p className={styles.error}>Payment check failed: {methodsError}</p> : null}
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
          USD. {hasPayment ? "Payment is taken on the provider’s secure page." : "No payment is taken online."} Insured shipping, duties and any bank fees are confirmed before dispatch.
        </p>
        <Link href="/products" className={styles.continue}>Add another watch</Link>
      </aside>
    </div>
  );
}
