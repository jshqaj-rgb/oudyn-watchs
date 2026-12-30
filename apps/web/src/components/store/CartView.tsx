"use client";

import { formatPrice } from "@/lib/price";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/components/store/StoreProvider";

import styles from "./CartView.module.css";

export function CartView() {
  const { hydrated, cart, subtotal, setQuantity, removeLine, cartCount } = useStore();

  if (!hydrated) return <p className={styles.status}>Reading the bag…</p>;

  if (!cart.length) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>Your bag is empty.</p>
        <Link href="/watches" className={styles.button}>Browse watches</Link>
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      <ul className={styles.lines}>
        {cart.map((line) => (
          <li key={line.key} className={styles.line}>
            <span className={styles.thumb}>
              <Image src={line.image ?? "/images/placeholder-watch.svg"} alt="" fill sizes="96px" className={styles.image} />
            </span>
            <span className={styles.body}>
              <Link href={`/watches/${line.slug}`} className={styles.name}>{line.name}</Link>
              <span className={styles.meta}>{line.ref}{line.addOnLabel ? ` · ${line.addOnLabel}` : ""}</span>
              <span className={styles.controls}>
                <button type="button" onClick={() => setQuantity(line.key, line.quantity - 1)} aria-label="Decrease quantity">−</button>
                <span>{line.quantity}</span>
                <button type="button" onClick={() => setQuantity(line.key, line.quantity + 1)} aria-label="Increase quantity">+</button>
              </span>
            </span>
            <span className={styles.price}>{formatPrice(line.price * line.quantity)}</span>
            <button type="button" className={styles.remove} onClick={() => removeLine(line.key)}>Remove</button>
          </li>
        ))}
      </ul>
      <aside className={styles.summary}>
        <p className={styles.label}>Order summary</p>
        <dl>
          <div><dt>{cartCount} {cartCount === 1 ? "piece" : "pieces"}</dt><dd>{formatPrice(subtotal)}</dd></div>
          <div><dt>Shipping and insurance</dt><dd>Quoted separately</dd></div>
          <div className={styles.total}><dt>Watch total</dt><dd>{formatPrice(subtotal)}</dd></div>
        </dl>
        <Link href="/checkout" className={styles.button}>Checkout</Link>
        <p className={styles.note}>Payment is approved on PayPal at checkout. Insured shipping and import charges are confirmed before dispatch.</p>
      </aside>
    </div>
  );
}
