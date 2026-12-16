import { mediaUrl } from "@/lib/api/graphql";
import {
  articleImageUrl,
  formatDotDate,
  type ArticleListItem,
} from "@/lib/api/content";
import {
  ArticleCardView,
  type ArticleCardData,
} from "@/components/blog/article-card-view";

/** Текст анонсу приходить із розміткою й переносами — лишаємо чистий текст */
function excerpt(text: string | null) {
  return (text ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Дані для картки: усе, що залежить від сервера, готуємо тут */
export function articleCardData(article: ArticleListItem): ArticleCardData {
  return {
    id: article.id,
    slug: article.slug,
    name: article.name,
    cover: mediaUrl(articleImageUrl(article.image), { keepHost: true }),
    text: excerpt(article.textShort),
    created: article.created ?? null,
    dateLabel: formatDotDate(article.created),
  };
}

export function ArticleCard({ article }: { article: ArticleListItem }) {
  return <ArticleCardView card={articleCardData(article)} />;
}
