import type postgres from "postgres";
import { DEFAULT_CATEGORIES } from "./core/categories.ts";

const OFFSET_MS = 7 * 3600_000;
const DAY_MS = 24 * 3600_000;

export const DEMO_BUDGETS: Record<string, number> = {
  food: 4500,
  transport: 1200,
  shopping: 1500,
  entertainment: 400,
};

type PayeeSpec = {
  name: string;
  slug: string;
  min: number;
  max: number;
  perWeek: number;
  bank: string;
  source: "keyword" | "rule" | "llm";
};

const DEMO_PAYEES: PayeeSpec[] = [
  { name: "ร้านข้าวมันไก่ป้าแดง", slug: "food", min: 45, max: 60, perWeek: 3, bank: "KBANK", source: "keyword" },
  { name: "ก๋วยเตี๋ยวเรือลุงชัย", slug: "food", min: 50, max: 70, perWeek: 2, bank: "SCB", source: "keyword" },
  { name: "ร้านกาแฟดอยช้างมูบ", slug: "food", min: 55, max: 85, perWeek: 3, bank: "KTB", source: "keyword" },
  { name: "ร้านอาหารตามสั่งครัวคุณยาย", slug: "food", min: 50, max: 90, perWeek: 2, bank: "BAY", source: "keyword" },
  { name: "นาง มณีรัตน์ ทองดี", slug: "food", min: 30, max: 50, perWeek: 2, bank: "GSB", source: "rule" },
  { name: "GRAB TAXI", slug: "transport", min: 60, max: 180, perWeek: 1.5, bank: "KBANK", source: "keyword" },
  { name: "รถแดงนิมมาน", slug: "transport", min: 30, max: 40, perWeek: 1, bank: "SCB", source: "llm" },
  { name: "SHOPEE", slug: "shopping", min: 120, max: 690, perWeek: 0.7, bank: "SCB", source: "keyword" },
  { name: "ร้านเครื่องเขียนหน้ามอ", slug: "shopping", min: 25, max: 120, perWeek: 0.5, bank: "KTB", source: "keyword" },
  { name: "บจก. สตรีมมิ่ง ไทย", slug: "entertainment", min: 149, max: 149, perWeek: 0.25, bank: "BBL", source: "llm" },
  { name: "ร้านหนังสือเชียงใหม่บุ๊ค", slug: "education", min: 180, max: 450, perWeek: 0.3, bank: "BBL", source: "keyword" },
  { name: "นาย ณัฐพล วงศ์คำ", slug: "people", min: 100, max: 400, perWeek: 0.5, bank: "KBANK", source: "rule" },
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function demoPayeeKey(name: string) {
  return name
    .replace(/^(นาย|นาง|นางสาว)\s+/, "")
    .replace(/\s+/g, "")
    .replace(/[ัิ-ฺ็-๎]/g, "")
    .toLowerCase();
}

export function buildDemoDataset(userId: string, catIds: Record<string, string>, now = new Date()) {
  const r = rng(42);
  const nowMs = now.getTime();
  const bkkNow = new Date(nowMs + OFFSET_MS);
  const curY = bkkNow.getUTCFullYear();
  const curM = bkkNow.getUTCMonth();
  const curD = bkkNow.getUTCDate();
  const currentMonthStartMs = Date.UTC(curY, curM, 1) - OFFSET_MS;
  const startMs = Date.UTC(curY, curM, curD - 90) - OFFSET_MS;

  const makeExpense = (
    name: string,
    slug: string,
    amount: number,
    at: Date,
    bank: string,
    source: string,
    memo: string | null = null,
  ) => ({
    user_id: userId,
    amount,
    occurred_at: at,
    payee_name: name,
    payee_key: demoPayeeKey(name),
    payee_bank: bank,
    payee_last4: String(1000 + Math.floor(r() * 9000)),
    sender_bank: "KBANK",
    sender_last4: "4821",
    memo,
    category_id: catIds[slug] ?? null,
    category_source: source,
    auto_category_source: source,
    status: "confirmed",
    read_source: "ocr",
    confidence: 0.85 + r() * 0.1,
  });

  const rows: Record<string, unknown>[] = [];
  for (let day = startMs; day < nowMs; day += DAY_MS) {
    for (const p of DEMO_PAYEES) {
      if (r() > p.perWeek / 7) continue;
      const hour = p.slug === "food" ? 8 + Math.floor(r() * 12) : 9 + Math.floor(r() * 13);
      const t = new Date(day + hour * 3600_000 + Math.floor(r() * 60) * 60_000);
      if (t.getTime() > nowMs) continue;
      rows.push(makeExpense(p.name, p.slug, p.min + Math.round(r() * (p.max - p.min)), t, p.bank, p.source));
    }
  }

  // Monthly bills across the rolling ~90-day window (including current month).
  const powerAmounts = [412.5, 455.75, 398.25, 428.5];
  for (const [idx, back] of [3, 2, 1, 0].entries()) {
    const md = new Date(Date.UTC(curY, curM - back, 1));
    const my = md.getUTCFullYear();
    const mm = md.getUTCMonth();
    const rawRentMs = Date.UTC(my, mm, 1, 3); // 10:00 Bangkok on the 1st
    const rentMs = back === 0 && rawRentMs > nowMs ? Math.max(currentMonthStartMs, nowMs - 5 * 60_000) : rawRentMs;
    if (back === 0 || rentMs >= startMs) {
      rows.push(makeExpense("หอพักบ้านสวนนิมมาน", "housing", 3500, new Date(rentMs), "KTB", "keyword", "ค่าหอ"));
    }
    const powerMs = Date.UTC(my, mm, 6, 4); // 11:00 Bangkok on the 6th
    if (powerMs >= startMs && powerMs <= nowMs) {
      rows.push(makeExpense("การไฟฟ้าส่วนภูมิภาค", "bills", powerAmounts[idx], new Date(powerMs), "KTB", "keyword"));
    }
  }

  // Two unsure reads waiting in the review queue inside the current Bangkok month.
  const reviewT1 = new Date(Math.max(currentMonthStartMs, nowMs - 48 * 60_000));
  const reviewT2 = new Date(Math.max(currentMonthStartMs, nowMs - 20 * 3600_000));
  const reviewRows = [
    {
      ...makeExpense("ร้านข้าวมันไก่ป่าแดง", "food", 55, reviewT1, "KBANK", "keyword"),
      status: "review",
      confidence: 0.62,
      issues: JSON.stringify(["ไม่แน่ใจ: ชื่อผู้รับ"]),
    },
    {
      ...makeExpense("", "other", 0, reviewT2, "SCB", "none"),
      category_id: null,
      category_source: "none",
      auto_category_source: "none",
      status: "review",
      confidence: 0,
      issues: JSON.stringify(["อ่านยอดเงินไม่ได้", "อ่านชื่อผู้รับไม่ได้"]),
    },
  ];

  const rules = DEMO_PAYEES.filter((p) => p.source !== "keyword").map((p) => ({
    user_id: userId,
    payee_key: demoPayeeKey(p.name),
    category_id: catIds[p.slug],
    source: p.source === "llm" ? "llm" : "user",
    hits: 5,
  }));

  return { rows, reviewRows, rules };
}

/**
 * Resets all SlipJot data for the demo user inside a single transaction while keeping
 * auth.users (and active demo sessions) intact.
 */
export async function resetDemoAccountInPlace(sql: postgres.Sql, email: string, now = new Date()) {
  const [user] = await sql<{ id: string }[]>`select id from auth.users where lower(email) = lower(${email})`;
  if (!user) return { reset: false as const, reason: "demo_user_not_found" as const };
  const userId = user.id;

  return sql.begin(async (tx) => {
    const q = tx as unknown as postgres.Sql;
    await q`delete from slipjot.slip_images where user_id = ${userId}`;
    await q`delete from slipjot.expenses where user_id = ${userId}`;
    await q`delete from slipjot.payee_rules where user_id = ${userId}`;
    await q`delete from slipjot.ai_usage where user_id = ${userId}`;
    await q`delete from slipjot.categories where user_id = ${userId}`;
    await q`
      insert into slipjot.settings (user_id, keep_images)
      values (${userId}, false)
      on conflict (user_id) do update set keep_images = false
    `;

    const catIds: Record<string, string> = {};
    for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
      const [row] = await q<{ id: string }[]>`
        insert into slipjot.categories (user_id, slug, name, icon, color, sort, monthly_budget)
        values (${userId}, ${c.slug}, ${c.name}, ${c.icon}, ${c.color}, ${i}, ${DEMO_BUDGETS[c.slug] ?? null})
        returning id
      `;
      catIds[c.slug] = row.id;
    }

    const { rows, reviewRows, rules } = buildDemoDataset(userId, catIds, now);
    await q`insert into slipjot.expenses ${q(rows)}`;
    await q`insert into slipjot.expenses ${q(reviewRows)}`;
    await q`insert into slipjot.payee_rules ${q(rules)}`;

    return { reset: true as const, expenses: rows.length + reviewRows.length };
  });
}
