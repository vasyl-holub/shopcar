"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import { isRemoteImage, publicImage } from "@/lib/images";
import { cn } from "@/lib/cn";

/**
 * Збільшене фото на весь екран: Esc, клік поза фото чи хрестик закривають,
 * стрілки (кнопки та клавіатура) гортають усі фото товару.
 */
function Lightbox({
  photos,
  index,
  alt,
  onChange,
  onClose,
  onBroken,
}: {
  photos: string[];
  index: number;
  alt: string;
  onChange: (index: number) => void;
  onClose: () => void;
  onBroken: (src: string) => void;
}) {
  const total = photos.length;
  const go = (step: number) => onChange((index + step + total) % total);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
      if (total > 1 && ev.key === "ArrowLeft")
        onChange((index - 1 + total) % total);
      if (total > 1 && ev.key === "ArrowRight") onChange((index + 1) % total);
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [index, total, onChange, onClose]);

  const arrow =
    "absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-black shadow transition-colors hover:text-orange";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-2.5 lg:p-10"
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрити"
        className="absolute right-2.5 top-2.5 z-10 flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/90 text-black shadow transition-colors hover:text-orange lg:right-5 lg:top-5"
      >
        <X aria-hidden className="size-6" />
      </button>

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Попереднє фото"
            className={`${arrow} left-2.5 lg:left-5`}
          >
            <ChevronLeft aria-hidden className="size-6" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Наступне фото"
            className={`${arrow} right-2.5 lg:right-5`}
          >
            <ChevronRight aria-hidden className="size-6" />
          </button>
        </>
      )}

      <div
        className="relative size-full max-h-[calc(100vh-80px)] max-lg:h-auto max-lg:aspect-square max-w-[1200px] rounded-[4px] bg-white"
        onMouseDown={(ev) => ev.stopPropagation()}
      >
        <Image
          key={photos[index]}
          src={photos[index]}
          alt={alt}
          fill
          sizes="(min-width: 1280px) 1200px, 100vw"
          className="object-contain p-2.5"
          unoptimized={isRemoteImage(photos[index])}
          onError={() => onBroken(photos[index])}
        />
        {total > 1 && (
          <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[14px] font-semibold text-white">
            {index + 1} / {total}
          </span>
        )}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Галерея товару за макетом: ліворуч колонка квадратних мініатюр 67px,
 * праворуч велике фото 375×375, усе в рамці #BBB із радіусом 4.
 * Биті джерела відсіюємо на ходу: частина файлів є в базі, а на диску немає.
 */
export function ProductGallery({
  photos,
  alt,
}: {
  photos: string[];
  alt: string;
}) {
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());

  const thumbs = photos
    .filter(Boolean)
    .map(publicImage)
    .filter((src) => !broken.has(src));
  const index = Math.min(active, Math.max(0, thumbs.length - 1));
  const current = thumbs[index];

  const markBroken = (src: string) =>
    setBroken((prev) => new Set(prev).add(src));

  /* Мініатюр більше п'яти — стрічка прокручується; активну (її міняють
     і стрілки у збільшеному фото) тримаємо в полі зору, не чіпаючи сторінку */
  const strip = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = strip.current;
    const item = list?.children[index] as HTMLElement | undefined;
    if (!list || !item) return;
    const fromTop = item.offsetTop - list.offsetTop;
    const fromLeft = item.offsetLeft - list.offsetLeft;
    if (list.scrollHeight > list.clientHeight) {
      if (fromTop < list.scrollTop) list.scrollTop = fromTop;
      else if (fromTop + item.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = fromTop + item.offsetHeight - list.clientHeight;
    }
    if (list.scrollWidth > list.clientWidth) {
      if (fromLeft < list.scrollLeft) list.scrollLeft = fromLeft;
      else if (fromLeft + item.offsetWidth > list.scrollLeft + list.clientWidth)
        list.scrollLeft = fromLeft + item.offsetWidth - list.clientWidth;
    }
  }, [index]);

  const scrolls = thumbs.length > 5;

  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start">
      {thumbs.length > 1 && (
        <ul
          ref={strip}
          className={cn(
            "scrollbar-orange relative order-2 flex gap-2.5 overflow-x-auto lg:order-1 lg:w-[67px] lg:shrink-0 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto",
            /* Висота — як у великого фото: видно п'ять мініатюр, решта — прокруткою */
            "lg:max-h-[375px]",
            scrolls && "max-lg:pb-2 lg:w-[79px] lg:pr-3",
          )}
        >
          {thumbs.map((src, i) => (
            <li
              key={`${i}-${src}`}
              className="w-[calc((100%-40px)/5)] shrink-0 lg:w-[67px]"
            >
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Фото ${i + 1} з ${thumbs.length}`}
                aria-pressed={i === index}
                className={cn(
                  "relative block aspect-square w-full cursor-pointer overflow-hidden rounded-[4px] border bg-white lg:size-[67px]",
                  i === index ? "border-orange" : "border-line",
                )}
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  sizes="67px"
                  className="object-contain"
                  unoptimized={isRemoteImage(src)}
                  onError={() => markBroken(src)}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative order-1 aspect-square w-full overflow-hidden rounded-[4px] border border-line bg-white lg:order-2 lg:size-[375px] lg:shrink-0">
        {current ? (
          <button
            type="button"
            onClick={() => setZoomed(true)}
            aria-label="Збільшити фото"
            className="absolute inset-0 cursor-zoom-in"
          >
            <Image
              key={current}
              src={current}
              alt={alt}
              fill
              sizes="375px"
              priority
              className="object-contain"
              unoptimized={isRemoteImage(current)}
              onError={() => markBroken(current)}
            />
          </button>
        ) : (
          <span className="flex size-full items-center justify-center">
            <ImageOff
              aria-hidden
              className="size-12 text-line"
              strokeWidth={1.25}
            />
          </span>
        )}
      </div>

      {zoomed && current && (
        <Lightbox
          photos={thumbs}
          index={index}
          alt={alt}
          onChange={setActive}
          onClose={() => setZoomed(false)}
          onBroken={markBroken}
        />
      )}
    </div>
  );
}
