import type { Metadata } from "next";
import { CollectionIndex } from "@/components/collection/CollectionIndex";
import { PageHeader } from "@/components/layout/PageHeader";
import { getCollections, getProducts } from "@/lib/api";

export const metadata: Metadata = {
  title: "Collections",
  description: "Pre-owned references grouped by family — every watch currently listed by OUDYN WATCHS.",
};

export default async function CollectionsPage() {
  const [collections, catalog] = await Promise.all([
    getCollections(),
    getProducts({ limit: 100 }),
  ]);

  const total = collections.reduce((sum, collection) => sum + collection.count, 0);

  return (
    <main id="main" className="pageMain">
      <div className="container">
        <PageHeader
          title="Collections"
          intro="Every reference in stock, grouped by the model family it belongs to. Counts come from the live catalogue; a family disappears when nothing in it is available."
          meta={
            <>
              <span>{collections.length} families</span>
              <span>{total} references</span>
              <span>Hong Kong &amp; Guangzhou</span>
            </>
          }
        />
        <CollectionIndex collections={collections} products={catalog.items} />
      </div>
    </main>
  );
}
