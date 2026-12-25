import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchase } from "@/components/product/ProductPurchase";
import { ProductSpecs } from "@/components/product/ProductSpecs";
import { ProductAssurance } from "@/components/product/ProductAssurance";
import { ProductFaq } from "@/components/product/ProductFaq";
import {getProduct, getProducts} from "@/lib/api";
import styles from "./page.module.css";

import { formatPrice } from "@/lib/price";
type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const data = await getProducts({ limit: 100 });
  return data.items.map((product) => ({ slug: product.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProduct(slug);
    return {
      title: [product.name, product.subtitle].filter(Boolean).join(" — "),
      description: product.shortDescription || `Pre-owned ${product.name}, listed by OUDYN WATCHS.`,
    };
  } catch {
    return { title: "Watch" };
  }
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;

  let product: Awaited<ReturnType<typeof getProduct>>;
  try {
    product = await getProduct(slug);
  } catch {
    notFound();
  }

  const pool = await getProducts({ limit: 100, sort: "featured" });
  const candidates = pool.items.filter((item) => item.slug !== product.slug);
  const related = [
    ...candidates.filter((item) => item.collection === product.collection),
    ...candidates.filter((item) => item.brand === product.brand),
    ...candidates,
  ]
    .filter(
      (item, index, list) => list.findIndex((entry) => entry.slug === item.slug) === index,
    )
    .slice(0, 4);

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.oudyn.com").replace(/\/$/, "");
  const productUrl = `${base}/watches/${product.slug}/`;
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description[0] || undefined,
    sku: product.id,
    image: product.images.map((src) => (/^https?:/i.test(src) ? src : `${base}${src}`)),
    itemCondition: "https://schema.org/UsedCondition",
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "USD",
      price: product.price,
      itemCondition: "https://schema.org/UsedCondition",
      availability:
        product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      seller: { "@type": "Organization", name: "OUDYN WATCHS", url: `${base}/` },
    },
    additionalProperty: [
      product.year > 0
        ? { "@type": "PropertyValue", name: "Year", value: product.year }
        : null,
      { "@type": "PropertyValue", name: "Condition", value: product.condition },
      { "@type": "PropertyValue", name: "Set", value: product.setLabel },
    ].filter(Boolean),
  };

  return (
    <main id="main" className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <div className={styles.shell}>
        <ProductGallery product={product} />
        <ProductPurchase product={product} />
        <div className={styles.mobileGallery} aria-hidden="true">
          {product.images.slice(1).map((src, index) => (
            <div className={styles.mobileShot} key={`${src}-${index}`}>
              <Image src={src} alt="" fill sizes="100vw" className={styles.bandImage} />
            </div>
          ))}
        </div>
      </div>

      <ProductAssurance />

      <ProductSpecs product={product} />

      <div className={styles.bands} aria-hidden="true">
        <div className={styles.band}>
          <Image
            src="/images/hero/boutique-case.webp"
            alt=""
            fill
            sizes="100vw"
            className={styles.bandImage}
          />
        </div>
        <div className={styles.band}>
          <Image
            src="/images/hero/wrist-outdoors.webp"
            alt=""
            fill
            sizes="100vw"
            className={styles.bandImage}
          />
        </div>
      </div>

      {product.category === "watches" && <ProductFaq />}

      {related.length > 0 && (
        <section className={styles.related} aria-labelledby="related-title">
          <div className={styles.relatedInner}>
            <div className={styles.relatedHead}>
              <h2 id="related-title" className={styles.relatedTitle}>
                Other references
              </h2>
              <Link href="/watches" className={styles.relatedLink}>
                View all
              </Link>
            </div>
            <div className={styles.relatedGrid}>
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
