"use client";

import { formatPrice } from "@/lib/price";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ProductListResponse } from "@oudyn/contracts";
import { clientProducts } from "@/lib/client-api";

import { CloseIcon, SearchIcon } from "@/components/visual/Icons";
import styles from "./SearchOverlay.module.css";

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductListResponse | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setResults(null);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.dataset.locked = "true";
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      delete document.body.dataset.locked;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void clientProducts(new URLSearchParams({ limit: "1" }))
      .then((data) => {
        if (cancelled) return;
        const families = [...data.facets.collections]
          .sort((a, b) => b.count - a.count)
          .slice(0, 3)
          .map((collection) => collection.title);
        const tags = [...data.facets.tags]
          .sort((a, b) => b.count - a.count)
          .slice(0, 3)
          .map((tag) => tag.value);
        setSuggestions([...families, ...tags].slice(0, 6));
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ search: trimmed, limit: "6", sort: "featured" });
        const data = await clientProducts(params);
        if (!cancelled) setResults(data);
      } catch {
        if (!cancelled) setResults(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onClose();
    router.push(`/watches?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Search OUDYN WATCHS">
      <div className={styles.top}>
        <span className="mono">Search</span>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close search">
          <CloseIcon size={18} />
          <span className="monoSmall">Close</span>
        </button>
      </div>

      <div className={styles.body}>
        <form className={styles.form} onSubmit={submit} role="search">
          <SearchIcon size={20} className={styles.fieldIcon} />
          <label htmlFor="site-search" className="visuallyHidden">
            Search products
          </label>
          <input
            id="site-search"
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={styles.input}
            type="search"
            placeholder="Reference, model or material"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className={styles.submit} aria-label="Submit search">
            Enter
          </button>
        </form>

        {suggestions.length > 0 ? (
          <div className={styles.suggestions}>
            <span className="monoSmall">In stock now</span>
            {suggestions.map((item) => (
              <button key={item} type="button" className={styles.suggestion} onClick={() => setQuery(item)}>
                {item}
              </button>
            ))}
          </div>
        ) : null}

        <div className={styles.results} aria-live="polite">
          {loading && <p className={styles.status}>Searching the catalogue…</p>}
          {!loading && results && results.items.length === 0 && (
            <p className={styles.status}>No pieces match “{query.trim()}”.</p>
          )}
          {!loading &&
            results?.items.map((product) => (
              <Link key={product.id} href={`/watches/${product.slug}`} className={styles.result} onClick={onClose}>
                <span className={styles.thumb}>
                  <Image
                    src={product.images[0] ?? "/images/placeholder-watch.svg"}
                    alt=""
                    fill
                    sizes="64px"
                    className={styles.thumbImage}
                  />
                </span>
                <span className={styles.resultInfo}>
                  <span className={styles.resultName}>{product.name}</span>
                  <span className="monoSmall">{product.specLabel}</span>
                </span>
                <span className={styles.resultPrice}>{formatPrice(product.price)}</span>
              </Link>
            ))}
          {!loading && results && results.items.length > 0 && (
            <Link href={`/watches?q=${encodeURIComponent(query.trim())}`} className={styles.all} onClick={onClose}>
              View all results
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
