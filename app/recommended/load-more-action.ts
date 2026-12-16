"use server";

import { getPromoPage } from "@/lib/api/product";
import { RECOMMENDED_PER_PAGE } from "./per-page";

/** Наступна сторінка «Рекомендуємо» для кнопки «Показати ще товари» */
export async function loadMoreRecommendedAction(page: number) {
  if (!Number.isInteger(page) || page < 1) return [];
  const { items } = await getPromoPage(page, RECOMMENDED_PER_PAGE);
  return items;
}
