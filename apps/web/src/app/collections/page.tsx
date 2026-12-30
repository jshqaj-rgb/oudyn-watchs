import type { Metadata } from "next";
import { CollectionIndex } from "@/components/collection/CollectionIndex";
import { PageHeader } from "@/components/layout/PageHeader";
import { getAllProducts, getCollections } from "@/lib/api";

export const metadata: Metadata = {
  title: "Collections",
  description: "Pre-owned references grouped by brand — every watch currently listed by OUDYN WATCHS.",
};

export default async function CollectionsPage() {
  const [collections, catalog] = await Promise.all([getCollections(), getAllProducts()]);

  const total = collections.reduce((sum, collection) => sum + collection.count, 0);

  return (
    <main id="main" className="pageMain">
      <div className="container">
        <PageHeader
          title="Collections"
          intro="Every reference in stock, grouped by the brand stated on its reference. Counts come from the live catalogue; a brand disappears when nothing in it is available."
          meta={
            <>
              <span>{collections.length} brands</span>
              <span>{total} references</span>
              <span>Hong Kong &amp; Guangzhou</span>
            </>
          }
        />
        <CollectionIndex collections={collections} products={catalog} />
      </div>
    </main>
  );
}
