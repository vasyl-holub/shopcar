"use server";

import { getArticles } from "@/lib/api/content";
import { articleCardData } from "@/components/blog/article-card";

/** Наступна сторінка новин для кнопки «Показати ще» */
export async function loadMoreArticlesAction(page: number) {
  if (!Number.isInteger(page) || page < 1) return [];
  const { edges } = await getArticles(page);
  return edges.map(articleCardData);
}
