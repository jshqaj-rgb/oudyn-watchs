import { getCollections, getProducts } from "@/lib/api";
import { Hero } from "@/components/home/Hero";
import { NewArrivals } from "@/components/home/NewArrivals";
import { CollectionGrid } from "@/components/home/CollectionGrid";
import { ModelDetail } from "@/components/home/ModelDetail";
import { QualityPromise } from "@/components/home/QualityPromise";

export default async function HomePage() {
  const [{ items }, collections] = await Promise.all([
    getProducts({ limit: 100, sort: "newest" }),
    getCollections(),
  ]);

  const watches = items.filter((product) => product.category === "watches");
  const newArrivals = watches.slice(0, 4);
  const references = [...watches]
    .sort(
      (a, b) =>
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.price - b.price,
    )
    .slice(0, 5);
  const tiles = collections
    .filter((collection) => collection.handle !== "accessories" && collection.count > 0)
    .slice(0, 4)
    .map((collection) => {
      const product =
        watches.find((item) => item.slug === collection.previewSlug) ??
        watches.find((item) => item.collection === collection.handle);
      return { collection, image: product?.images[0] ?? "" };
    })
    .filter((tile) => Boolean(tile.image));

  return (
    <main id="main">
      <Hero />
      {newArrivals.length > 0 ? <NewArrivals products={newArrivals} /> : null}
      <CollectionGrid tiles={tiles} />
      <ModelDetail products={references} />
      <QualityPromise />
    </main>
  );
}
