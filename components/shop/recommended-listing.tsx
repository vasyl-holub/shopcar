"use client";

import { useState } from "react";
import { LoadMore } from "@/components/ui/load-more";
import { Pagination } from "@/components/ui/pagination";
import { ProductCard } from "@/components/shop/product-card";
import type { ProductListItem } from "@/lib/api/product";

/**
 * Сітка «Рекомендуємо»: сторінки з номерами внизу і кнопка «Показати ще
 * товари», що дописує наступну сторінку під уже показаними (як у каталозі).
 * Номери в пагінації підсвічують усі дозавантажені сторінки.
 */
export function RecommendedListing({
  items,
  page,
  pages,
  basePath,
  loadMore,
}: {
  items: ProductListItem[];
  page: number;
  pages: number;
  basePath: string;
  /** Товари вказаної сторінки */
  loadMore: (page: number) => Promise<ProductListItem[]>;
}) {
  /* Дозавантажене належить поточній сторінці: інша сторінка — свіжий список */
  const [more, setMore] = useState<{
    page: number;
    items: ProductListItem[];
    count: number;
  }>({ page: 0, items: [], count: 0 });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const loaded = more.page === page ? more : { page, items: [], count: 0 };
  const through = page + loaded.count;

  const shown = new Set(items.map((p) => p.id));
  const all = [...items, ...loaded.items.filter((p) => !shown.has(p.id))];

  const showMore = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const next = await loadMore(through + 1);
      setMore({
        page,
        items: [...loaded.items, ...next],
        count: loaded.count + 1,
      });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const hrefFor = (p: number) => (p === 1 ? basePath : `${basePath}?page=${p}`);

  return (
    <div className="mt-5 flex flex-col items-center gap-[30px] md:mt-[30px] lg:gap-[60px]">
      <div className="grid w-full grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-5 lg:gap-4">
        {all.map((p) => (
          <ProductCard key={p.id} product={p} className="w-full lg:w-full" />
        ))}
      </div>

      {through < pages && (
        <LoadMore onClick={showMore} loading={loading}>
          {failed ? "Не вдалося, ще раз" : "Показати ще товари"}
        </LoadMore>
      )}

      <Pagination
        current={page}
        through={through}
        total={pages}
        hrefFor={hrefFor}
        className="max-md:w-full max-md:justify-between md:justify-center"
      />
    </div>
  );
}
