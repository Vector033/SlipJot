import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthKeyOf, monthLabel, shiftMonth, type MonthKey } from "@/lib/core/month";

/** ‹ month › switcher that keeps other query params. */
export function MonthNav({ month, path, params = {} }: { month: MonthKey; path: string; params?: Record<string, string> }) {
  const href = (m: MonthKey) => `${path}?${new URLSearchParams({ ...params, month: m })}`;
  const isCurrent = month === monthKeyOf(new Date());
  const arrow = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-white text-ink transition-colors hover:border-ink";
  return (
    <div className="flex max-w-full min-w-0 items-center gap-1.5" role="group" aria-label="เลือกเดือน">
      <Link href={href(shiftMonth(month, -1))} className={arrow} aria-label="เดือนก่อน">
        <ChevronLeft className="size-5" aria-hidden />
      </Link>
      <span className="min-w-0 text-center font-semibold leading-tight sm:min-w-36 sm:whitespace-nowrap" aria-live="polite">
        {monthLabel(month)}
      </span>
      {isCurrent ? (
        <button
          type="button"
          disabled
          aria-label="เดือนถัดไป"
          className="inline-flex size-11 shrink-0 cursor-not-allowed items-center justify-center rounded-xl border-2 border-line bg-white/70 text-chrome-dark opacity-60"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      ) : (
        <Link href={href(shiftMonth(month, 1))} className={arrow} aria-label="เดือนถัดไป">
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      )}
    </div>
  );
}
