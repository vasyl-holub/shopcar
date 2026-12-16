import type { Metadata } from "next";
import Link from "next/link";
import { cmsMetadata } from "@/lib/api/pages";
import { getPromoProducts } from "@/lib/api/product";
import { getLatestNews } from "@/lib/api/content";
import { getTopCategories } from "@/lib/api/catalog";
import { cn } from "@/lib/cn";
import { Container } from "@/components/ui/container";
import { ShopIcon } from "@/components/ui/shop-icon";
import { CategoryCard } from "@/components/shop/category-card";
import { ProductCard } from "@/components/shop/product-card";
import { NewsCard } from "@/components/shop/news-card";
import { PromoBanner, PromoStrip } from "@/components/shop/promo";
import { SectionLine, SectionTitle } from "@/components/shop/section-heading";
import { Slider } from "@/components/shop/slider";

export async function generateMetadata(): Promise<Metadata> {
  /* Заголовок і опис веде замовник в адмінці — сторінка "main" */
  const meta = await cmsMetadata("main", {
    title: "Автозапчастини в Україні — інтернет-магазин",
    description:
      "Автозапчастини, шини, мастила, акумулятори та аксесуари. Підбір за артикулом або VIN-кодом, швидка доставка по Україні.",
  });

  return meta;
}

/** Відступ між секціями: 50px на планшеті, 80px на desktop */
const SECTION = "mt-[50px] lg:mt-20";

export default async function Home() {
  const [products, news, categories] = await Promise.all([
    getPromoProducts(12),
    getLatestNews(2),
    getTopCategories(9),
  ]);

  /* «Акції» — позиції зі знижкою, «Рекомендуємо» — решта спецпропозицій.
     Якщо знижкових немає, блок акцій не показуємо порожнім */
  const sale = products.filter((p) => p.oldPrice != null);
  const recommended = products;

  return (
    <>
      <PromoStrip />

      {/* Плитки — категорії з прапорцем TOP з адмінки. Рядки ставимо flex-ом
          по центру: неповний нижній ряд (8 плиток — дві внизу) центрується,
          а коли плиток менше, порожнього рядка немає. На мобільному
          непарна остання плитка займає всю ширину. */}
      {categories.length > 0 && (
        <Container className="mt-5 md:mt-6 lg:mt-10">
          <ul className="flex flex-wrap justify-center gap-2 lg:gap-6">
            {categories.map((c, i) => (
              <li
                key={c.id}
                className={cn(
                  "w-[calc((100%-8px)/2)] sm:w-[calc((100%-16px)/3)] lg:w-[calc((100%-48px)/3)]",
                  i === categories.length - 1 &&
                    categories.length % 2 === 1 &&
                    "max-sm:w-full",
                )}
              >
                <CategoryCard
                  title={c.name}
                  href={`/catalog/category/${c.slug}`}
                  image={c.image}
                />
              </li>
            ))}
          </ul>
        </Container>
      )}

      {recommended.length > 0 && (
        <section className={SECTION}>
          <SectionLine />
          <Container className="mt-[22px]">
            <div className="flex items-center justify-between">
              <SectionTitle>Рекомендуємо</SectionTitle>
              <Link
                href="/recommended"
                className="flex items-center gap-2 py-[9px] text-[14px] font-semibold leading-[1.4] transition-colors hover:text-orange"
              >
                УСІ ТОВАРИ
                <ShopIcon name="chevron-right" />
              </Link>
            </div>
            <Slider label="Рекомендуємо" className="mt-[30px]">
              {recommended.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </Slider>
          </Container>
        </section>
      )}

      <Container className={`${SECTION} empty:hidden`}>
        <PromoBanner />
      </Container>

      {sale.length > 0 && (
        <section className={SECTION}>
          <SectionLine />
          <Container className="mt-[22px]">
            <SectionTitle>Акції</SectionTitle>
            <Slider label="Акції" className="mt-[30px]">
              {sale.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </Slider>
          </Container>
        </section>
      )}

      {news.length > 0 && (
        <section className={SECTION}>
          <SectionLine />
          <Container className="mt-[22px]">
            <div className="flex items-center justify-between">
              <SectionTitle>Новини</SectionTitle>
              <Link
                href="/blog"
                className="flex items-center gap-2 py-[9px] text-[14px] font-semibold leading-[1.4] transition-colors hover:text-orange"
              >
                УСІ НОВИНИ
                <ShopIcon name="chevron-right" />
              </Link>
            </div>
            <div className="mt-[30px] grid gap-[30px] md:grid-cols-2 md:gap-2.5 lg:gap-6">
              {news.map((item) => (
                <NewsCard key={item.id} item={item} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
