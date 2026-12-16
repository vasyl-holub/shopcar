"use client";

import { useState } from "react";
import Image from "next/image";
import { isRemoteImage, mediaMirrors } from "@/lib/images";

/**
 * Фото плитки категорії з запасною адресою. Файл категорії лежить або на
 * публічному домені, або лише на manage (залежно від того, як його
 * завантажили), тож пробуємо обидва. Коли не спрацював жоден, лишається
 * тло плитки, а не зламана іконка браузера.
 */
export function CategoryImage({
  src,
  alt = "",
  sizes,
  className,
}: {
  src: string;
  alt?: string;
  sizes: string;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const sources = mediaMirrors(src);
  const current = sources[index];

  if (!current) return null;

  return (
    <Image
      key={current}
      src={current}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      unoptimized={isRemoteImage(current)}
      onError={() => setIndex((i) => i + 1)}
    />
  );
}
