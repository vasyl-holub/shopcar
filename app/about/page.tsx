import type { Metadata } from "next";
import { cmsMetadata, getSitePage } from "@/lib/api/pages";
import { cleanArticleHtml } from "@/lib/api/content";
import { mediaUrl } from "@/lib/api/graphql";
import { CategoryImage } from "@/components/shop/category-image";
import { company, companyGallery } from "@/lib/company";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PromoBanner, PromoStrip } from "@/components/shop/promo";

export async function generateMetadata(): Promise<Metadata> {
  /* Заголовок і опис веде замовник в адмінці: нова сторінка "about",
     а коли її не заповнено — стара "company" */
  const about = await getSitePage("about");
  const meta = await cmsMetadata(
    about?.title || about?.description ? "about" : "company",
    {
      title: "Компанія — мережа магазинів автозапчастин Shopcar",
      description:
        "Мережа магазинів Shopcar: понад 15 000 автозапчастин в наявності, оригінальні запчастини та якісні аналоги, система знижок, акції та оптові ціни.",
    },
  );

  return meta;
}

type CmsImage = { src: string; alt: string };

/**
 * Фото для галереї беремо з тексту сторінки: у редакторі адмінки їх
 * вставляють як <img>. Із тексту вони прибираються — виходять у плитки
 * внизу сторінки за порядком (зверху вниз по колонках).
 */
function takeImages(html: string) {
  const images: CmsImage[] = [];
  const body = html
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const src = tag.match(/\ssrc=["']([^"']+)["']/i)?.[1];
      const alt = tag.match(/\salt=["']([^"']*)["']/i)?.[1] ?? "";
      const url = src && mediaUrl(src, { keepHost: true });
      if (url) images.push({ src: url, alt });
      return "";
    })
    .replace(/<a\b[^>]*>\s*<\/a>/gi, "");
  return { body, images };
}

/** Заголовок і решта тексту з адмінки: провідний <h1> стає заголовком сторінки */
function splitHeading(html: string) {
  const match = html.match(/^\s*<h1[^>]*>([\s\S]*?)<\/h1>\s*/i);
  const heading = match?.[1].replace(/<[^>]+>/g, "").trim() ?? "";
  return {
    heading,
    body: cleanArticleHtml(match ? html.slice(match[0].length) : html, ""),
  };
}

export default async function AboutPage() {
  /* Текст веде замовник у сторінці "about" в адмінці. Поки там порожньо —
     показуємо наші тексти з макета, щоб сторінка не лишалась порожньою */
  const page = await getSitePage("about");
  const withImages = page?.text ? takeImages(page.text) : null;
  const cms = withImages ? splitHeading(withImages.body) : null;
  const photos = withImages?.images ?? [];
  /* Фото роздаємо плиткам за порядком: колонка за колонкою */
  let photoIndex = 0;

  return (
    <>
      <PromoStrip />

      <PageContainer className="lg:mt-10">
        <Breadcrumbs
          items={[{ label: "Головна", href: "/" }, { label: "Компанія" }]}
        />

        <section className="-mx-2.5 flex flex-col gap-4 bg-white px-2.5 pb-4 pt-5 md:gap-[30px] md:pb-5 lg:mx-0 lg:mt-5 lg:p-[50px]">
          <h1 className="mb-1 text-h1 font-semibold leading-[1.2] text-black md:mb-0 md:text-h2 md:leading-none lg:text-h1 lg:leading-[1.2]">
            {cms?.heading || company.title}
          </h1>

          {cms ? (
            /* Дві колонки на desktop, як у макеті: текст з адмінки тече з
               першої колонки в другу */
            <div
              className="article-body text-justify text-[16px] leading-[1.5] text-black lg:columns-2 lg:gap-10"
              dangerouslySetInnerHTML={{ __html: cms.body }}
            />
          ) : (
            <div className="grid gap-4 text-justify md:gap-10 text-[16px] leading-[1.5] text-black lg:grid-cols-2">
              <div className="flex flex-col gap-4 md:gap-0 lg:gap-6">
                {company.left.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <p>{company.right}</p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-y-10 md:grid-cols-2 md:gap-x-10 lg:grid-cols-4">
            {companyGallery.map((column, i) => (
              <div key={i} className="flex flex-col justify-between gap-10">
                {column.map((tile, j) => {
                  const photo = photos[photoIndex++];
                  return (
                    <div
                      key={j}
                      style={{ height: tile.height }}
                      className="relative w-full overflow-hidden rounded-[4px] bg-line"
                    >
                      {photo && (
                        <CategoryImage
                          src={photo.src}
                          alt={photo.alt}
                          sizes="(min-width: 1024px) 320px, (min-width: 768px) 354px, 340px"
                          className="object-cover"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </PageContainer>

      <PageContainer className="mt-[50px] lg:mt-20 empty:hidden">
        <PromoBanner />
      </PageContainer>
    </>
  );
}
