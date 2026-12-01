import { BannerRotator } from "@/components/shop/banner-rotator";
import { getBanners } from "@/lib/api/adverts";

/**
 * Банери повністю керуються з адмінки: якщо для місця немає жодного
 * увімкненого, нічого не показуємо — без заглушок.
 */

/** Верхній банер: вузька смуга під шапкою */
export async function PromoStrip() {
  const banners = await getBanners("top");
  if (!banners.length) return null;

  return (
    <BannerRotator
      items={banners}
      className="h-[133px] md:h-20 lg:h-auto"
      fit="cover"
      frameClassName="lg:h-auto lg:w-[calc(100%-80px)] lg:max-w-[1360px] lg:aspect-[1360/98]"
    />
  );
}

/**
 * Нижній банер між блоками товарів. Обгортці з відступом на сторінці
 * потрібен `empty:hidden`, щоб без банера не лишалося порожнього місця.
 */
export async function PromoBanner() {
  const banners = await getBanners("bottom");
  if (!banners.length) return null;

  return (
    <BannerRotator
      items={banners}
      className="h-[251px] rounded-[4px] md:h-auto md:min-h-[184px] md:rounded-lg lg:min-h-0"
    />
  );
}
