"use client";

import { useSearchParams } from "next/navigation";

export function DeletedBanner() {
  const params = useSearchParams();
  if (!params.get("deleted")) return null;
  return (
    <p
      className="relative z-10 mx-auto mb-2 max-w-6xl px-4 text-sm font-semibold text-white sm:px-6 lg:px-8"
      role="status"
    >
      ลบบัญชีและข้อมูลทั้งหมดแล้ว
    </p>
  );
}
