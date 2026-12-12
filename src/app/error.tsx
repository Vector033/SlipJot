"use client";

import Link from "next/link";
import { Logo } from "@/components/logo";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col">
      <header className="on-red songthaew-enamel text-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-4 sm:h-16 sm:px-6">
          <Link href="/" aria-label="SlipJot หน้าแรก" className="inline-flex min-h-11 items-center">
            <Logo tone="white" />
          </Link>
        </div>
        <div className="trim" />
      </header>
      <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12 sm:px-6">
        <section className="board paper-texture w-full overflow-hidden" role="alert">
          <div className="board-head">
            <span className="font-bold">SlipJot</span>
            <span className="meta whitespace-nowrap">สะดุดชั่วคราว</span>
          </div>
          <div className="p-6">
            <h1 className="text-xl font-bold">เปิดหน้านี้ไม่สำเร็จ</h1>
            <p className="mt-2 text-sm text-ink-2">
              ระบบอาจกำลังติดขัดหรือเชื่อมต่อช้าลงชั่วคราว รอสักครู่แล้วกดลองอีกครั้ง ข้อมูลของคุณยังอยู่ครบ
            </p>
            {error.digest && <p className="num mt-2 text-xs text-ink-3">รหัสอ้างอิง {error.digest}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={reset} className="btn-primary">
                ลองอีกครั้ง
              </button>
              <Link href="/" className="btn">
                กลับหน้าแรก
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
