import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";

/** Кнопка «Показати ще товари»: дописує наступну сторінку під уже показаними */
export function LoadMore({
  onClick,
  loading = false,
  children = "Показати ще товари",
  className,
}: {
  onClick: () => void;
  loading?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={cn(
        "flex cursor-pointer items-center gap-2.5 px-2.5 py-2 text-[16px] font-semibold uppercase leading-[1.5] text-orange transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-60",
        className,
      )}
    >
      <RefreshCw
        aria-hidden
        className={cn("size-6", loading && "animate-spin")}
      />
      {children}
    </button>
  );
}
