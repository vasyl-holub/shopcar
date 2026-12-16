import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPromoPage } from "@/lib/api/product";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { RecommendedListing } from "@/components/shop/recommended-listing";
import { PromoBanner, PromoStrip } from "@/components/shop/promo";

import { loadMoreRecommendedAction } from "./load-more-action";
import { RECOMMENDED_PER_PAGE as PER_PAGE } from "./per-page";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Рекомендуємо — усі товари",
  description:
    "Рекомендовані товари магазину Shopcar: автозапчастини за вигідними цінами з наявністю та швидкою доставкою по Україні.",
  alternates: { canonical: "/recommended" },
};

export default async function RecommendedPage({
  searchParams,
}: PageProps<"/recommended">) {
  const params = await searchParams;
  const raw = Number(Array.isArray(params.page) ? params.page[0] : params.page);
  const page = Number.isInteger(raw) && raw > 0 ? raw : 1;

  const { items, pagesCount } = await getPromoPage(page, PER_PAGE);

  /* Сторінка поза діапазоном — 404, а не порожній список */
  if (page > 1 && items.length === 0) notFound();

  return (
    <>
      <PromoStrip />

      <PageContainer className="lg:mt-10">
        <div className="flex flex-col gap-5">
          <Breadcrumbs
            items={[{ label: "Головна", href: "/" }, { label: "Рекомендуємо" }]}
          />
          <h1 className="text-h1 font-semibold leading-[1.2] text-black md:text-h2 md:leading-none lg:text-h1 lg:leading-[1.2]">
            Рекомендуємо
          </h1>
        </div>

        {items.length === 0 ? (
          <p className="mt-5 rounded-lg bg-white px-6 py-12 text-center text-[16px] text-muted md:mt-[30px]">
            Рекомендованих товарів поки немає. Зазирніть трохи згодом.
          </p>
        ) : (
          <RecommendedListing
            items={items}
            page={page}
            pages={pagesCount}
            basePath="/recommended"
            loadMore={loadMoreRecommendedAction}
          />
        )}
      </PageContainer>

      <PageContainer className="mt-[50px] empty:hidden lg:mt-20">
        <PromoBanner />
      </PageContainer>
    </>
  );
}
