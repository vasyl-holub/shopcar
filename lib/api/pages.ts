import type { Metadata } from "next";
import { gql } from "@/lib/api/graphql";
import { defaultTopNav, type NavLink } from "@/lib/site";

/**
 * Контентні сторінки веде замовник в адмінці бекенда (`sitePageAll`).
 * Беремо звідти метадані: так SEO-тексти живуть в одному місці й
 * редагуються без нас. Верстку лишаємо свою — CMS зберігає тексти
 * старого сайту, а ми їх перегрупували під новий дизайн.
 */
export type SitePage = {
  slug: string;
  /** Назва сторінки в адмінці: заголовок і пункт меню */
  name: string;
  title: string | null;
  description: string | null;
  keywords: string | null;
  text: string | null;
};

const SITE_PAGE = /* GraphQL */ `
  query SitePage($slug: String) {
    sitePageAll(slug: $slug) {
      edges {
        slug
        name
        title
        description
        keywords
        text
        isActive
      }
    }
  }
`;

export async function getSitePage(slug: string): Promise<SitePage | null> {
  try {
    const data = await gql<{
      sitePageAll: {
        edges: (SitePage & { isActive: boolean })[];
      } | null;
    }>(SITE_PAGE, {
      variables: { slug },
      /* Тексти сторінок клієнт правляє в адмінці й чекає змін на сайті,
         тож тримаємо кеш недовго */
      revalidate: 60 * 5,
      tags: ["site-page", `site-page:${slug}`],
    });

    const page = data.sitePageAll?.edges?.find((p) => p.isActive);
    if (!page) return null;

    return {
      slug: page.slug,
      name: page.name?.trim() || page.slug,
      title: page.title?.trim() || null,
      description: page.description?.trim() || null,
      keywords: page.keywords?.trim() || null,
      text: page.text?.trim() || null,
    };
  } catch {
    return null;
  }
}

/**
 * Сторінки адмінки, які на сайті мають власну верстку: slug у адмінці →
 * адреса тут. Решта сторінок відкривається як `/pages/<slug>` із текстом
 * із адмінки. Ті самі адреси були на старому сайті, тож старі посилання
 * (банери, закладки) ведуть куди треба.
 */
const PAGE_ROUTES: Record<string, string> = {
  contacts: "/contacts",
  company: "/about",
  /* Нова сторінка «Компанія»: з неї береться текст сторінки /about */
  about: "/about",
  info: "/delivery",
  payment: "/payment",
  news: "/blog",
};

export const pageHref = (slug: string) =>
  PAGE_ROUTES[slug] ?? `/pages/${encodeURIComponent(slug)}`;

/** Адреса нашої сторінки для slug з адмінки, якщо вона має власну верстку */
export const ownPageRoute = (slug: string) => PAGE_ROUTES[slug];

const MENU_PAGES = /* GraphQL */ `
  query MenuPages {
    sitePageAll(perPage: 100) {
      edges {
        slug
        name
        isActive
        isMenu
        text
      }
    }
  }
`;

/** Службовий розділ «Боковое меню»: контейнер бічного меню, у верхнє не входить */
const SIDE_MENU_SLUG = "SIDE_MENU";

/** «Новини» — не сторінка адмінки, а окремий розділ, тому завжди в кінці */
const NEWS_LINK: NavLink = { label: "Новини", href: "/blog" };

/**
 * Верхнє меню: сторінки адмінки з прапорцем «М» (меню) і «А» (активна), у
 * порядку адмінки. Прапорець «Т» означає інше («топ») і тут не береться.
 *
 * Сторінку, яку нема чим показати (немає ні нашої верстки, ні тексту в
 * адмінці — наприклад, службовий розділ «Боковое меню»), з меню прибираємо:
 * інакше пункт вів би на 404. Якщо бекенд недоступний або в меню нічого
 * немає — наш стандартний перелік, щоб шапка не лишалась порожньою.
 */
export async function getTopMenu(): Promise<NavLink[]> {
  let fromAdmin: NavLink[] = [];

  try {
    const data = await gql<{
      sitePageAll: {
        edges: ({
          slug: string;
          name: string | null;
          isActive: boolean | null;
          isMenu: boolean | null;
          text: string | null;
        } | null)[];
      } | null;
    }>(MENU_PAGES, { revalidate: 60 * 5, tags: ["site-page"] });

    fromAdmin = (data.sitePageAll?.edges ?? [])
      .filter(
        (p) =>
          p?.isActive &&
          p.isMenu &&
          p.slug !== SIDE_MENU_SLUG &&
          p.name?.trim() &&
          (ownPageRoute(p.slug) || p.text?.trim()),
      )
      .map((p) => ({ label: p!.name!.trim(), href: pageHref(p!.slug) }));
  } catch {
    /* Лишаємо стандартний перелік */
  }

  const links = fromAdmin.length ? fromAdmin : [...defaultTopNav];
  const unique = links.filter(
    (link, i) => links.findIndex((l) => l.href === link.href) === i,
  );

  return unique.some((l) => l.href === NEWS_LINK.href)
    ? unique
    : [...unique, NEWS_LINK];
}

/**
 * Метадані сторінки: спершу з CMS, інакше наші власні.
 *
 * `title` з адмінки вже містить « | WestPart», а кореневий layout додає
 * свій шаблон — тому такий заголовок віддаємо як `absolute`, щоб суфікс
 * не подвоївся.
 */
export async function cmsMetadata(
  slug: string,
  fallback: { title: string; description: string },
): Promise<Metadata> {
  const page = await getSitePage(slug);

  return {
    title: page?.title ? { absolute: page.title } : fallback.title,
    description: page?.description ?? fallback.description,
    ...(page?.keywords ? { keywords: page.keywords } : {}),
  };
}
