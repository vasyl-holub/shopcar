"use client";

import { useState } from "react";
import { LoadMore } from "@/components/ui/load-more";
import { Pagination } from "@/components/ui/pagination";
import {
  ArticleCardView,
  type ArticleCardData,
} from "@/components/blog/article-card-view";

/**
 * Список новин: сторінки з номерами і кнопка «Показати ще», що дописує
 * наступну сторінку під уже показаними. Номери в пагінації підсвічують
 * усі дозавантажені сторінки.
 */
export function BlogListing({
  items,
  page,
  pages,
  basePath,
  loadMore,
}: {
  items: ArticleCardData[];
  page: number;
  pages: number;
  basePath: string;
  loadMore: (page: number) => Promise<ArticleCardData[]>;
}) {
  const [more, setMore] = useState<{
    page: number;
    items: ArticleCardData[];
    count: number;
  }>({ page: 0, items: [], count: 0 });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  /* Дозавантажене належить поточній сторінці: інша сторінка — свіжий список */
  const loaded = more.page === page ? more : { page, items: [], count: 0 };
  const through = page + loaded.count;

  const shown = new Set(items.map((a) => a.id));
  const all = [...items, ...loaded.items.filter((a) => !shown.has(a.id))];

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
    <>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 md:mt-[30px] lg:grid-cols-3 lg:gap-10">
        {all.map((card) => (
          <ArticleCardView key={card.id} card={card} />
        ))}
      </div>

      <div className="mt-[30px] flex flex-col items-center gap-[30px] lg:mt-[60px]">
        {through < pages && (
          <LoadMore onClick={showMore} loading={loading}>
            {failed ? "Не вдалося, ще раз" : "Показати ще новини"}
          </LoadMore>
        )}
        <Pagination
          current={page}
          through={through}
          total={pages}
          hrefFor={hrefFor}
          className="w-full justify-between md:justify-center"
        />
      </div>
    </>
  );
}
