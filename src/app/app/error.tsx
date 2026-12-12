"use client";

import Link from "next/link";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="board p-6" role="alert">
      <h2 className="font-bold">เปิดหน้านี้ไม่สำเร็จ</h2>
      <p className="mt-2 text-sm text-ink-2">
        <span className="inline-block">ระบบอาจกำลังเชื่อมต่อฐานข้อมูลช้าลงชั่วคราว</span>{" "}
        <span className="inline-block">รอสักครู่แล้วกดลองอีกครั้ง</span>{" "}
        <span className="inline-block">ข้อมูลที่บันทึกไว้แล้วไม่หาย</span>
      </p>
      {error.digest && <p className="num mt-1 text-xs text-ink-3">รหัสอ้างอิง {error.digest}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={reset} className="btn-primary">
          ลองอีกครั้ง
        </button>
        <Link href="/app" className="btn">
          กลับหน้าภาพรวม
        </Link>
      </div>
    </div>
  );
}
