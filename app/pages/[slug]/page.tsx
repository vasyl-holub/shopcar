import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cmsMetadata, getSitePage, ownPageRoute } from "@/lib/api/pages";
import { cleanArticleHtml } from "@/lib/api/content";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PromoBanner, PromoStrip } from "@/components/shop/promo";

/**
 * Довільна сторінка адмінки без власної верстки: пункти верхнього меню,
 * які замовник додає сам. Заголовок і текст беремо з адмінки.
 * Сторінки, що мають власну верстку (контакти, компанія, оплата…),
 * ведуть на неї — так працюють і старі посилання виду /pages/payment/.
 */
export async function generateMetadata({
  params,
}: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getSitePage(slug);

  if (!page) return { title: "Сторінку не знайдено" };

  return cmsMetadata(slug, { title: page.name, description: page.name });
}

export default async function CmsPage({ params }: PageProps<"/pages/[slug]">) {
  const { slug } = await params;

  const own = ownPageRoute(slug);
  if (own) permanentRedirect(own);

  const page = await getSitePage(slug);
  if (!page?.text) notFound();

  return (
    <>
      <PromoStrip />

      <PageContainer className="lg:mt-10">
        <Breadcrumbs
          items={[{ label: "Головна", href: "/" }, { label: page.name }]}
        />

        <article className="-mx-2.5 bg-white px-2.5 pb-5 pt-5 lg:mx-0 lg:mt-5 lg:p-[50px]">
          <div className="mx-auto max-w-[1000px]">
            <h1 className="pb-5 text-h1 font-semibold leading-[1.2] text-black">
              {page.name}
            </h1>

            {/* Текст приходить готовим HTML із адмінки бекенду */}
            <div
              className="article-body"
              dangerouslySetInnerHTML={{
                __html: cleanArticleHtml(page.text, page.name),
              }}
            />
          </div>
        </article>
      </PageContainer>

      <PageContainer className="mt-[50px] lg:mt-20 empty:hidden">
        <PromoBanner />
      </PageContainer>
    </>
  );
}
