import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPromoPage } from "@/lib/api/product";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Pagination } from "@/components/ui/pagination";
import { ProductCard } from "@/components/shop/product-card";
import { PromoBanner, PromoStrip } from "@/components/shop/promo";

/** 20 ділиться і на 4 колонки (планшет), і на 5 (desktop) — без неповних рядів */
const PER_PAGE = 20;

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Рекомендуємо — усі товари",
  description:
    "Рекомендовані товари магазину Shopcar: автозапчастини за вигідними цінами з наявністю та швидкою доставкою по Україні.",
  alternates: { canonical: "/recommended" },
};

function hrefFor(page: number) {
  return page === 1 ? "/recommended" : `/recommended?page=${page}`;
}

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
          <div className="mt-5 flex flex-col items-center gap-[30px] md:mt-[30px] lg:gap-[60px]">
            <div className="grid w-full grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-5 lg:gap-4">
              {items.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  className="w-full lg:w-full"
                />
              ))}
            </div>

            <Pagination
              current={page}
              total={pagesCount}
              hrefFor={hrefFor}
              className="max-md:w-full max-md:justify-between md:justify-center"
            />
          </div>
        )}
      </PageContainer>

      <PageContainer className="mt-[50px] empty:hidden lg:mt-20">
        <PromoBanner />
      </PageContainer>
    </>
  );
}
