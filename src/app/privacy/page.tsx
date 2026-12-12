import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThaiPhrases } from "@/components/thai-phrases";
import { getOptionalUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "ความเป็นส่วนตัวและเงื่อนไขการใช้งาน",
  description: "นโยบายความเป็นส่วนตัว การลบรูปสลิป และรายชื่อผู้ให้บริการที่ SlipJot ใช้งาน",
};

const SUBPROCESSORS = [
  { name: "Vercel (สิงคโปร์ sin1)", role: "โฮสต์หน้าเว็บและประมวลผล API" },
  { name: "Supabase", role: "ฐานข้อมูล Postgres และระบบยืนยันตัวตน" },
  { name: "Google Gemini API", role: "อ่านข้อความจากรูปสลิปและช่วยจัดหมวดเมื่อเปิดใช้" },
  { name: "Have I Been Pwned API", role: "ตรวจรหัสผ่านรั่วด้วย k-anonymity (ส่งเฉพาะ 5 ตัวแรกของ SHA-1)" },
] as const;

export default async function PrivacyPage() {
  const user = await getOptionalUser();

  return (
    <div className="flex flex-1 flex-col">
      <header className="on-red songthaew-enamel text-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <Link href="/" aria-label="SlipJot หน้าแรก" className="inline-flex min-h-11 items-center">
            <Logo tone="white" />
          </Link>
          <Link
            href={user ? "/app" : "/login"}
            className="inline-flex min-h-11 items-center rounded-xl border-2 border-white/40 px-4 text-sm font-semibold whitespace-nowrap hover:border-white"
          >
            {user ? "เปิดแอป" : "เข้าสู่ระบบ"}
          </Link>
        </div>
        <div className="trim" />
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <Link href={user ? "/app/settings" : "/"} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden />
          {user ? "กลับไปหน้าตั้งค่า" : "กลับหน้าแรก"}
        </Link>

        <header>
          <h1 className="sign text-3xl text-ink sm:text-4xl">ความเป็นส่วนตัวและเงื่อนไขการใช้งาน</h1>
          <p className="mt-2 text-ink-2">
            <ThaiPhrases text="สรุปสั้น ๆ ว่า SlipJot เก็บอะไรบ้าง| ลบรูปสลิปเมื่อไหร่| และส่งข้อมูลผ่านบริการไหน" />
          </p>
        </header>

        <section className="board paper-texture overflow-hidden">
          <div className="board-head">
            <h2>1. ข้อมูลที่เราเก็บ</h2>
          </div>
          <ul className="space-y-2.5 p-5 text-sm leading-relaxed text-ink-2 sm:text-base">
            <li>• <strong className="text-ink">ข้อมูลบัญชี:</strong> อีเมลที่ใช้สมัคร หรือข้อมูลบัญชี Google เมื่อคุณเลือกเชื่อม</li>
            <li>• <strong className="text-ink">ข้อมูลรายจ่าย:</strong> ยอดเงิน วันเวลา ชื่อผู้รับ ธนาคาร เลขบัญชีเฉพาะ 4 ตัวท้ายตามที่สลิปแสดง บันทึกช่วยจำ และหมวดหมู่</li>
            <li>• <strong className="text-ink">ลายนิ้วมือรูป (Hash):</strong> ค่า SHA-256 และ dHash สำหรับเช็กสลิปซ้ำ ซึ่งแปลงกลับเป็นรูปไม่ได้</li>
            <li>• <strong className="text-ink">การป้องกันใช้งานถี่เกินไป:</strong> แฮชด้วยกุญแจลับแบบทางเดียว ไม่เก็บ IP จริง ไม่มีตัวติดตามโฆษณาหรือ analytics จากภายนอก</li>
          </ul>
        </section>

        <section className="board paper-texture overflow-hidden">
          <div className="board-head">
            <h2>2. รูปสลิปและการลบรูปอัตโนมัติ</h2>
          </div>
          <ul className="space-y-2.5 p-5 text-sm leading-relaxed text-ink-2 sm:text-base">
            <li>• <strong className="text-ink">ล้างข้อมูลแฝงก่อนเสมอ:</strong> ทุกรูปที่อัปโหลดจะถูกแปลงใหม่เพื่อลบ EXIF และพิกัด GPS ออกก่อนส่งอ่าน</li>
            <li>• <strong className="text-ink">ค่าเริ่มต้นไม่เก็บรูป:</strong> เมื่ออ่านผ่านหรือคุณกดยืนยันรายการแล้ว รูปสลิปจะถูกลบทันที</li>
            <li>• <strong className="text-ink">คิวรอตรวจ:</strong> รูปที่ยังไม่ได้กดยืนยันจะถูกลบอัตโนมัติภายใน 7 วัน</li>
            <li>• หากคุณเปิด &quot;เก็บรูปสลิปไว้&quot; ในหน้าตั้งค่า ระบบจะเก็บไว้จนกว่าคุณจะปิดตัวเลือกนั้นหรือลบรายการ</li>
          </ul>
        </section>

        <section className="board paper-texture overflow-hidden">
          <div className="board-head">
            <h2>3. การใช้ AI และขอบเขตของระบบ</h2>
          </div>
          <ul className="space-y-2.5 p-5 text-sm leading-relaxed text-ink-2 sm:text-base">
            <li>• เมื่อเปิดใช้ Gemini ระบบจะส่งภาพสลิปที่ล้าง EXIF แล้วไปอ่านรายละเอียด และส่งเฉพาะชื่อผู้รับ/บันทึกช่วยจำไปจัดหมวดเมื่อกฎในแอปยังไม่รู้จัก</li>
            <li>• หากไม่ได้ตั้งค่าหรือเรียก Gemini ไม่ได้ ระบบจะใช้อ่านตัวอักษร (OCR) บนเซิร์ฟเวอร์แทน</li>
            <li>• <strong className="text-ink">แสดงสถิติเท่านั้น:</strong> SlipJot ไม่ได้เชื่อมต่อธนาคาร ไม่ได้ยืนยันความถูกต้องของสลิปกับธนาคาร และไม่ได้ให้คำแนะนำทางการเงิน</li>
          </ul>
        </section>

        <section className="board paper-texture overflow-hidden">
          <div className="board-head">
            <h2>4. ผู้ให้บริการภายนอก (Subprocessors)</h2>
          </div>
          <dl className="rows p-5 text-sm sm:text-base">
            {SUBPROCESSORS.map((s) => (
              <div key={s.name} className="py-3 first:pt-0 last:pb-0 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                <dt className="font-semibold text-ink">{s.name}</dt>
                <dd className="text-ink-2 sm:text-right">{s.role}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="board paper-texture overflow-hidden">
          <div className="board-head">
            <h2>5. สิทธิ์จัดการข้อมูลของคุณ</h2>
          </div>
          <div className="space-y-3 p-5 text-sm leading-relaxed text-ink-2 sm:text-base">
            <p>
              คุณเป็นเจ้าของข้อมูลทั้งหมด สามารถส่งออกรายการเป็นไฟล์ CSV ลบรายการและกฎที่ระบบจำไว้ทั้งหมด หรือลบบัญชีถาวรได้เองทุกเมื่อใน{" "}
              <Link href={user ? "/app/settings" : "/login"} className="font-semibold text-ink underline">
                {user ? "หน้าตั้งค่า" : "หน้าตั้งค่าหลังเข้าสู่ระบบ"}
              </Link>
            </p>
            <p className="text-xs text-ink-3">
              หมายเหตุ: บัญชีเดโมใช้ข้อมูลสมมติร่วมกันสำหรับผู้เยี่ยมชม กรุณาอย่าอัปโหลดสลิปจริงเข้าบัญชีเดโม
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
