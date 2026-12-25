"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { RomeReadout } from "@/components/home/RomeReadout";
import styles from "./Hero.module.css";

const SCENES = [
  { src: "/images/hero/boutique-case.webp", position: "center 44%" },
  { src: "/images/hero/wrist-outdoors.webp", position: "center 52%" },
  { src: "/images/hero/detail-steel-gold.webp", position: "center 46%" },
];

export function Hero() {
  const [scene, setScene] = useState(0);

  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      {SCENES.map((item, index) => (
        <Image
          key={item.src}
          src={item.src}
          alt=""
          fill
          priority={index === 0}
          loading={index === 0 ? "eager" : "lazy"}
          sizes="100vw"
          aria-hidden="true"
          className={styles.image}
          style={{ objectPosition: item.position, opacity: index === scene ? 1 : 0 }}
        />
      ))}
      <div className={styles.shade} aria-hidden="true" />

      <div className={styles.frame}>
        <div className={styles.copy}>
          <p className={styles.kicker}>OUDYN · Hong Kong & Guangzhou · Independent dealer</p>
          <h1 id="hero-title" className={styles.title}>
            Pre-owned Rolex, inspected and documented piece by piece.
          </h1>
          <p className={styles.sub}>
            Each listing describes the watch as we found it, with condition and set contents. Ask for
            current photographs before paying. Ships worldwide from Hong Kong.
          </p>

          <div className={styles.actions}>
            <Link href="/watches" className={styles.primary}>
              Shop the collection <span aria-hidden="true">→</span>
            </Link>
            <Link href="/sell" className={styles.secondary}>
              Sell your watch
            </Link>
          </div>

          <RomeReadout />

          <div className={styles.scenes} role="group" aria-label="Hero photographs">
            {SCENES.map((item, index) => (
              <button
                key={item.src}
                type="button"
                className={index === scene ? styles.sceneActive : styles.scene}
                aria-pressed={index === scene}
                aria-label={`Show photograph ${index + 1} of ${SCENES.length}`}
                onClick={() => setScene(index)}
              >
                {String(index + 1).padStart(2, "0")}
              </button>
            ))}
          </div>
        </div>

        <aside className={styles.studio} aria-label="Visit the studio">
          <p className={styles.studioLabel}>Visit by appointment</p>
          <p className={styles.studioTitle}>Hong Kong &amp; Guangzhou</p>
          <p className={styles.studioText}>
            The appointment address is shared before your visit.
            <br />
            Monday–Saturday, HKT / CST.
            <br />
            Private viewings only.
          </p>
          <Link href="/contact#visit" className={styles.studioLink}>
            Book a viewing <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </div>

      <p className={styles.footnote} aria-hidden="true">
        Independent reseller · Not affiliated with Rolex SA · Photography via Pexels
      </p>
    </section>
  );
}
