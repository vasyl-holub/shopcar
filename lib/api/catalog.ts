import { gql, mediaUrl } from "@/lib/api/graphql";

/* Довідники каталогу змінюються рідко, тож тримаємо їх у кеші Next
   на годину — інакше кожен захід на сторінку бив би по бекенду. */
const REVALIDATE = 60 * 60;

/* Гілки каталогу замовник вмикає й вимикає в адмінці будь-коли, а меню,
   плитки й сторінки категорій мають це одразу відображати. Тому саме
   вони живуть у кеші хвилину: це один легкий запит на хвилину, а не на
   кожен перегляд сторінки. */
const GROUPS_REVALIDATE = 60;

/** Як часто міняємо мітку версії в адресі картинки категорії */
const IMAGE_VERSION_MS = 5 * 60 * 1000;

/**
 * Картинка категорії.
 *
 * Адмінка пише файл на домен manage, а на публічному shopcar.ua лишається
 * стара копія (з минулої синхронізації) — тому беремо саме manage: тільки там
 * лежить те, що клієнт завантажив щойно. Ім'я файлу при заміні фото не
 * змінюється (`groups/1361_400x300.webp`), а Cloudflare і браузер тримають
 * його до 30 днів, тож додаємо мітку версії, що міняється раз на 5 хвилин:
 * нове фото з'являється на сайті за кілька хвилин, без чекання місяць.
 * Якщо файла на manage немає, CategoryImage сам спробує публічний домен.
 */
function withVersion(url: string) {
  const version = Math.floor(Date.now() / IMAGE_VERSION_MS);
  return `${url}${url.includes("?") ? "&" : "?"}v=${version}`;
}

/**
 * Мініатюри, які бекенд згенерував для старих категорій у 2022–січні 2023,
 * — це заглушки-іконки (ключ, каністра «15W» тощо), а справжнє фото
 * лежить в оригіналі `media/groups/<id>.jpg` (саме його показує старий
 * сайт). Тож для таких груп беремо оригінал. Якщо ж клієнт у адмінці
 * завантажив фото пізніше (мініатюра свіжіша за цю дату), то мініатюра
 * актуальна, а jpg — стара, і беремо мініатюру.
 */
const PLACEHOLDER_THUMBS_BEFORE = Date.UTC(2023, 5, 1);

async function lastModified(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const date = Date.parse(res.headers.get("last-modified") ?? "");
    return Number.isNaN(date) ? 0 : date;
  } catch {
    return null;
  }
}

async function groupImage(path?: string | null) {
  const thumb = mediaUrl(path, { keepHost: true });
  if (!thumb) return null;

  const id = /\/groups\/(\d+)_[^/?]+$/.exec(thumb.split("?")[0])?.[1];
  if (!id) return withVersion(thumb);

  const thumbDate = await lastModified(thumb);
  /* Мініатюра свіжа (або недоступна) — лишаємо її, як віддає API */
  if (thumbDate === null || thumbDate >= PLACEHOLDER_THUMBS_BEFORE) {
    return withVersion(thumb);
  }

  const original = `${new URL(thumb).origin}/media/groups/${id}.jpg`;
  return (await lastModified(original)) !== null
    ? withVersion(original)
    : withVersion(thumb);
}

/**
 * Чи показувати гілку каталогу: єдине правило для випадайки «Каталог»,
 * плиток, пошуку й мапи сайту, щоб вони ніколи не розходились.
 *
 * Вимкнена в адмінці гілка (isActive === false) не показується, решта —
 * так, як у адмінці (і група «Каталог» теж: на старому сайті вона є
 * плиткою). `null` вважаємо увімкненою, як і раніше.
 */
function isShownGroup(group: {
  slug: string | null;
  name: string | null;
  isActive: boolean | null;
}) {
  return (
    group.isActive !== false &&
    Boolean(group.slug) &&
    Boolean(group.name?.trim())
  );
}

export type CatalogCategory = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
};

export type CarBrand = {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
  carsCount: number;
};

const CATEGORIES = /* GraphQL */ `
  query CatalogCategories {
    productGroupAll(level: 0) {
      edges {
        id
        slug
        name
        image(size: "400x300")
        isActive
      }
    }
  }
`;

const CAR_BRANDS = /* GraphQL */ `
  query CatalogCarBrands {
    brandAll {
      edges {
        id
        slug
        name
        image(size: "300x300")
        carsCount
      }
    }
    carSimpleBrands
  }
`;

type CategoriesResponse = {
  productGroupAll: {
    edges: {
      id: string;
      slug: string | null;
      name: string | null;
      image: string | null;
      isActive: boolean | null;
    }[];
  };
};

type BrandsResponse = {
  brandAll: {
    edges: {
      id: string;
      slug: string | null;
      name: string | null;
      image: string | null;
      carsCount: number | null;
    }[];
  };
};

export type CatalogTreeNode = CategoryNode & { children: CatalogTreeNode[] };

const CATALOG_TREE = /* GraphQL */ `
  query CatalogTree {
    productGroupAll(level: 0) {
      edges {
        slug
        name
        isActive
        children {
          edges {
            slug
            name
            isActive
            children {
              edges {
                slug
                name
                isActive
              }
            }
          }
        }
      }
    }
  }
`;

type TreeEdge = {
  slug: string | null;
  name: string | null;
  isActive: boolean | null;
  children?: { edges: TreeEdge[] } | null;
};

/**
 * Дерево каталогу до трьох рівнів для меню «Каталог»: бекенд віддає його
 * одним запитом (близько 10 КБ), тож підкатегорії відкриваються миттєво.
 */
export async function getCatalogTree(): Promise<CatalogTreeNode[]> {
  try {
    const data = await gql<{ productGroupAll: { edges: TreeEdge[] } }>(
      CATALOG_TREE,
      { revalidate: GROUPS_REVALIDATE, tags: ["catalog-categories"] },
    );
    return buildCatalogTree(data.productGroupAll.edges);
  } catch {
    return [];
  }
}

/**
 * Лишає в дереві тільки показувані гілки. Вимкнена гілка зникає разом з
 * усім, що під нею, навіть якщо вкладені гілки в адмінці лишились увімкненими.
 */
export function buildCatalogTree(
  edges: TreeEdge[] | undefined,
): CatalogTreeNode[] {
  return (edges ?? [])
    .filter((c) => isShownGroup(c))
    .map((c) => ({
      id: c.slug!,
      slug: c.slug!,
      name: c.name!.trim(),
      children: buildCatalogTree(c.children?.edges),
    }));
}

/** Групи товарів верхнього рівня. Порожній масив, якщо API недоступний */
export async function getCatalogCategories(): Promise<CatalogCategory[]> {
  try {
    const data = await gql<CategoriesResponse>(CATEGORIES, {
      revalidate: GROUPS_REVALIDATE,
      tags: ["catalog-categories"],
    });

    return await Promise.all(
      data.productGroupAll.edges
        .filter((c) => isShownGroup(c))
        .map(async (c) => ({
          id: c.id,
          slug: c.slug!,
          name: c.name!.trim(),
          image: await groupImage(c.image),
        })),
    );
  } catch {
    return [];
  }
}

const TOP_CATEGORIES = /* GraphQL */ `
  query TopCategories {
    productGroupAll(isTop: true, perPage: 50) {
      edges {
        id
        slug
        name
        image(size: "400x300")
        isActive
        treeId
        lft
        parent {
          isActive
        }
      }
    }
  }
`;

/**
 * Категорії для плиток на головній: ті, що в адмінці позначені «TOP» і
 * увімкнені, у порядку каталогу. Показуємо перші `limit`; скільки їх
 * насправді (більше чи менше), вирішує адмінка.
 */
export async function getTopCategories(limit = 9): Promise<CatalogCategory[]> {
  try {
    const data = await gql<{
      productGroupAll: {
        edges: (CategoriesResponse["productGroupAll"]["edges"][number] & {
          treeId: number | null;
          lft: number | null;
          parent: { isActive: boolean | null } | null;
        })[];
      } | null;
    }>(TOP_CATEGORIES, {
      revalidate: GROUPS_REVALIDATE,
      tags: ["catalog-categories"],
    });

    return await Promise.all(
      (data.productGroupAll?.edges ?? [])
        .filter((c) => isShownGroup(c) && c.parent?.isActive !== false)
        .sort(
          (a, b) =>
            (a.treeId ?? 0) - (b.treeId ?? 0) || (a.lft ?? 0) - (b.lft ?? 0),
        )
        .slice(0, limit)
        .map(async (c) => ({
          id: c.id,
          slug: c.slug!,
          name: c.name!.trim(),
          image: await groupImage(c.image),
        })),
    );
  } catch {
    return [];
  }
}

/**
 * Марки авто. У бекенді два дерева авто: brandAll має логотипи, а фільтр
 * товарів працює лише через carSimple*. Вони не збігаються, тому показуємо
 * перетин — інакше частина марок вела б у глухий кут.
 */
export async function getCarBrands(): Promise<CarBrand[]> {
  try {
    const data = await gql<
      BrandsResponse & { carSimpleBrands: [string, string][] }
    >(CAR_BRANDS, { revalidate: REVALIDATE, tags: ["catalog-car-brands"] });

    const withProducts = new Set(data.carSimpleBrands.map(([slug]) => slug));

    return data.brandAll.edges
      .filter((b) => b.slug && b.name && withProducts.has(b.slug))
      .map((b) => ({
        id: b.id,
        slug: b.slug!,
        name: b.name!,
        logo: mediaUrl(b.image),
        carsCount: b.carsCount ?? 0,
      }));
  } catch {
    return [];
  }
}

/**
 * Усі марки з логотипами для сторінки «Виробники». На відміну від
 * getCarBrands не відсікаємо марки без підбору за моделями, а позначаємо
 * їх: лише з `hasModels` є куди вести.
 */
export async function getAllCarBrands(): Promise<
  (CarBrand & { hasModels: boolean })[]
> {
  try {
    const data = await gql<
      BrandsResponse & { carSimpleBrands: [string, string][] }
    >(CAR_BRANDS, { revalidate: REVALIDATE, tags: ["catalog-car-brands"] });

    const withProducts = new Set(data.carSimpleBrands.map(([slug]) => slug));

    return data.brandAll.edges
      .filter((b) => b.slug && b.name)
      .map((b) => ({
        id: b.id,
        slug: b.slug!,
        name: b.name!,
        logo: mediaUrl(b.image),
        carsCount: b.carsCount ?? 0,
        hasModels: withProducts.has(b.slug!),
      }));
  } catch {
    return [];
  }
}

export type CategoryNode = {
  id: string;
  slug: string;
  name: string;
};

export type CategoryDetails = CategoryNode & {
  /** Шлях від кореня — для хлібних крихт */
  breadcrumbs: CategoryNode[];
  /** Підкатегорії. Порожньо означає, що це листок з товарами */
  children: (CategoryNode & { image: string | null })[];
};

const CATEGORY = /* GraphQL */ `
  query CatalogCategory($slug: String!) {
    productGroup(slug: $slug) {
      id
      slug
      name
      isActive
      breadCrumbs {
        id
        slug
        name
      }
      children {
        edges {
          id
          slug
          name
          image(size: "400x300")
          isActive
        }
      }
    }
  }
`;

type CategoryResponse = {
  productGroup: {
    id: string;
    slug: string | null;
    name: string | null;
    isActive: boolean | null;
    breadCrumbs:
      { id: string; slug: string | null; name: string | null }[] | null;
    children: {
      edges: {
        id: string;
        slug: string | null;
        name: string | null;
        image: string | null;
        isActive: boolean | null;
      }[];
    } | null;
  } | null;
};

function clean(
  list:
    | { id: string; slug: string | null; name: string | null }[]
    | undefined
    | null,
): CategoryNode[] {
  return (list ?? [])
    .filter((c) => c.slug && c.name)
    .map((c) => ({ id: c.id, slug: c.slug!, name: c.name! }));
}

/** Категорія з підкатегоріями. null, якщо такої немає або API недоступний */
export async function getCategory(
  slug: string,
): Promise<CategoryDetails | null> {
  try {
    const data = await gql<CategoryResponse>(CATEGORY, {
      variables: { slug },
      revalidate: GROUPS_REVALIDATE,
      tags: ["catalog-categories"],
    });

    const g = data.productGroup;
    /* Вимкнена гілка за прямим посиланням теж не відкривається */
    if (!g || !isShownGroup(g)) return null;

    return {
      id: g.id,
      slug: g.slug!,
      name: g.name!,
      breadcrumbs: clean(g.breadCrumbs),
      children: await Promise.all(
        (g.children?.edges ?? [])
          .filter((c) => isShownGroup(c))
          .map(async (c) => ({
            id: c.id,
            slug: c.slug!,
            name: c.name!,
            image: await groupImage(c.image),
          })),
      ),
    };
  } catch {
    return null;
  }
}

/* ---------------------------------------------- Підбір за автомобілем ---
   Гілка carSimple* — єдина, за якою бекенд уміє фільтрувати товари
   (через productAll(simpleCarId:)). Усі кроки повертають пари [slug, назва]
   або прості значення, тому нормалізуємо їх тут. */

export type NamedSlug = { slug: string; name: string };

export type CarModification = {
  id: string;
  name: string;
};

const CAR_MODELS = /* GraphQL */ `
  query CarModels($brandSlug: String!) {
    carSimpleModels(brandSlug: $brandSlug)
  }
`;

const CAR_YEARS = /* GraphQL */ `
  query CarYears($brandSlug: String!, $modelSlug: String!) {
    carSimpleYears(brandSlug: $brandSlug, modelSlug: $modelSlug)
  }
`;

const CAR_MODIFICATIONS = /* GraphQL */ `
  query CarModifications($brandSlug: String, $modelSlug: String, $year: Int) {
    carSimpleAll(
      brandSlug: $brandSlug
      modelSlug: $modelSlug
      year: $year
      first: 200
    ) {
      edges {
        node {
          id
          modification
        }
      }
    }
  }
`;

export async function getCarModels(brandSlug: string): Promise<NamedSlug[]> {
  try {
    const data = await gql<{ carSimpleModels: [string, string][] }>(
      CAR_MODELS,
      {
        variables: { brandSlug },
        revalidate: REVALIDATE,
        tags: ["catalog-cars"],
      },
    );
    return data.carSimpleModels.map(([slug, name]) => ({ slug, name }));
  } catch {
    return [];
  }
}

/** Роки випуску моделі. Бекенд віддає їх масивами з одного елемента */
export async function getCarYears(
  brandSlug: string,
  modelSlug: string,
): Promise<number[]> {
  try {
    const data = await gql<{ carSimpleYears: string[][] }>(CAR_YEARS, {
      variables: { brandSlug, modelSlug },
      revalidate: REVALIDATE,
      tags: ["catalog-cars"],
    });
    return data.carSimpleYears.map(([y]) => Number(y)).filter(Boolean);
  } catch {
    return [];
  }
}

export async function getCarModifications(
  brandSlug: string,
  modelSlug: string,
  year: number,
): Promise<CarModification[]> {
  try {
    const data = await gql<{
      carSimpleAll: {
        edges: { node: { id: string; modification: string | null } }[];
      };
    }>(CAR_MODIFICATIONS, {
      variables: { brandSlug, modelSlug, year },
      revalidate: REVALIDATE,
      tags: ["catalog-cars"],
    });

    return data.carSimpleAll.edges
      .filter((e) => e.node.modification)
      .map((e) => ({ id: e.node.id, name: e.node.modification! }));
  } catch {
    return [];
  }
}

/* --------------------------------------------- Заявка на підбір деталі ---
   Довідники для форми запиту. Бекенд віддає їх парами [значення, підпис]. */

const REQUEST_OPTIONS = /* GraphQL */ `
  query RequestOptions {
    carBodies
    carTransmission
    carDrive
    brandAll {
      edges {
        id
        name
      }
    }
  }
`;

export type RequestFormOptions = {
  brands: { id: string; name: string }[];
  bodies: { value: string; label: string }[];
  transmissions: { value: string; label: string }[];
  drives: { value: string; label: string }[];
};

const pairs = (list: [string, string][] | undefined) =>
  (list ?? []).map(([value, label]) => ({ value, label }));

export async function getRequestFormOptions(): Promise<RequestFormOptions> {
  try {
    const data = await gql<{
      carBodies: [string, string][];
      carTransmission: [string, string][];
      carDrive: [string, string][];
      brandAll: { edges: { id: string; name: string | null }[] };
    }>(REQUEST_OPTIONS, { revalidate: REVALIDATE, tags: ["request-options"] });

    return {
      brands: data.brandAll.edges
        .filter((b) => b.name)
        .map((b) => ({ id: b.id, name: b.name! })),
      bodies: pairs(data.carBodies),
      transmissions: pairs(data.carTransmission),
      drives: pairs(data.carDrive),
    };
  } catch {
    return { brands: [], bodies: [], transmissions: [], drives: [] };
  }
}
