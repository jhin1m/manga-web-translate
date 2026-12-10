/**
 * Giá vốn mỗi trang từ `usage_ledger` (tiền server đã tính lúc ghi): số trang = dòng `pages` (1 dòng mỗi lần
 * `page.prepare` xong), LLM = `llm_tokens_in` + `llm_tokens_out`, GPU = `gpu_seconds` (gắn user) + `gpu_idle_seconds`
 * (GPU rỗi của container Modal, chi phí nền tảng `user_id` null). Lọc theo user thì không có phần GPU rỗi vì không
 * gắn được cho ai. Dùng bởi `pnpm cost-report`.
 */
import { type DbLike, isUuid, usageLedger, user } from "@mtl/db";
import { and, eq, gte, lt, type SQLWrapper, sql } from "drizzle-orm";

export type CostRange = { from: Date; to: Date };

export type CostTotals = {
  pages: number;
  llmUsd: number;
  llmTokensIn: number;
  llmTokensOut: number;
  gpuUsd: number;
  gpuSeconds: number;
  gpuIdleUsd: number;
  gpuIdleSeconds: number;
};

export type CostReport = CostTotals & {
  range: CostRange;
  /** null = mọi người dùng (gồm chi phí nền tảng). */
  userId: string | null;
  totalUsd: number;
  /** USD / trang; null khi chưa có trang nào trong khoảng. */
  perPage: { llm: number | null; gpu: number | null; total: number | null };
};

const DAY_MS = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD` → 00:00 UTC của ngày đó; sai định dạng / ngày không có thật → RangeError. */
function utcDay(value: string, flag: string): Date {
  const d = new Date(`${value}T00:00:00Z`);
  if (!DATE_RE.test(value) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw new RangeError(`${flag} cần dạng YYYY-MM-DD: ${value}`);
  }
  return d;
}

/**
 * Khoảng [from, to): `to` = hết ngày `--to` (gồm cả ngày đó) hoặc bây giờ; `from` = 00:00 UTC ngày `--from` hoặc
 * `to` lùi `days` ngày (mặc định 7).
 */
export function costRange(opts: { days?: number; from?: string; to?: string; now?: Date }): CostRange {
  const days = opts.days ?? 7;
  if (!Number.isFinite(days) || days <= 0) throw new RangeError(`--days phải > 0: ${days}`);
  const to = opts.to ? new Date(utcDay(opts.to, "--to").getTime() + DAY_MS) : (opts.now ?? new Date());
  const from = opts.from ? utcDay(opts.from, "--from") : new Date(to.getTime() - days * DAY_MS);
  if (from >= to) throw new RangeError("--from phải trước --to");
  return { from, to };
}

/** `--user`: email (không phân biệt hoa thường) hoặc id → id + email; không có → null. */
export async function findReportUser(t: DbLike, who: string): Promise<{ id: string; email: string } | null> {
  const where = isUuid(who) ? eq(user.id, who) : sql`lower(${user.email}) = ${who.trim().toLowerCase()}`;
  const [row] = await t.select({ id: user.id, email: user.email }).from(user).where(where).limit(1);
  return row ?? null;
}

const sumOf = (expr: SQLWrapper, kinds: string[]) =>
  sql<string>`coalesce(sum(${expr}) filter (where ${usageLedger.kind} in (${sql.join(
    kinds.map((k) => sql`${k}`),
    sql`, `,
  )})), 0)`;

/** Cộng ledger trong khoảng, tuỳ chọn chỉ 1 user. */
export async function costTotals(t: DbLike, range: CostRange, userId?: string): Promise<CostTotals> {
  const q = usageLedger.quantity;
  const usd = usageLedger.costUsd;
  const [row] = await t
    .select({
      pages: sumOf(q, ["pages"]),
      llmUsd: sumOf(usd, ["llm_tokens_in", "llm_tokens_out"]),
      llmTokensIn: sumOf(q, ["llm_tokens_in"]),
      llmTokensOut: sumOf(q, ["llm_tokens_out"]),
      gpuUsd: sumOf(usd, ["gpu_seconds"]),
      gpuSeconds: sumOf(q, ["gpu_seconds"]),
      gpuIdleUsd: sumOf(usd, ["gpu_idle_seconds"]),
      gpuIdleSeconds: sumOf(q, ["gpu_idle_seconds"]),
    })
    .from(usageLedger)
    .where(
      and(
        gte(usageLedger.createdAt, range.from),
        lt(usageLedger.createdAt, range.to),
        userId ? eq(usageLedger.userId, userId) : undefined,
      ),
    );
  return {
    pages: Number(row?.pages ?? 0),
    llmUsd: Number(row?.llmUsd ?? 0),
    llmTokensIn: Number(row?.llmTokensIn ?? 0),
    llmTokensOut: Number(row?.llmTokensOut ?? 0),
    gpuUsd: Number(row?.gpuUsd ?? 0),
    gpuSeconds: Number(row?.gpuSeconds ?? 0),
    gpuIdleUsd: Number(row?.gpuIdleUsd ?? 0),
    gpuIdleSeconds: Number(row?.gpuIdleSeconds ?? 0),
  };
}

/** Tổng + trung bình mỗi trang (GPU gồm cả phần rỗi). */
export function summarizeCost(totals: CostTotals, range: CostRange, userId: string | null = null): CostReport {
  const gpuAll = totals.gpuUsd + totals.gpuIdleUsd;
  const totalUsd = totals.llmUsd + gpuAll;
  const per = (usd: number) => (totals.pages > 0 ? usd / totals.pages : null);
  return {
    ...totals,
    range,
    userId,
    totalUsd,
    perPage: { llm: per(totals.llmUsd), gpu: per(gpuAll), total: per(totalUsd) },
  };
}

const usd = (v: number) => `$${v.toFixed(4)}`;
const perPage = (v: number | null) => (v === null ? "—" : `${usd(v)}/trang`);
const day = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

/** Các dòng in ra terminal. `who` = nhãn người dùng đã lọc (email), null = mọi người dùng. */
export function formatCostReport(r: CostReport, who: string | null = null): string[] {
  const gpuAll = r.gpuUsd + r.gpuIdleUsd;
  return [
    `Chi phí ${day(r.range.from)} → ${day(r.range.to)} UTC · ${who ?? "mọi người dùng"}`,
    `Trang đã xử lý: ${r.pages}`,
    `LLM:  ${usd(r.llmUsd)} (vào ${r.llmTokensIn} token, ra ${r.llmTokensOut} token) → ${perPage(r.perPage.llm)}`,
    `GPU:  ${usd(gpuAll)} (bận ${r.gpuSeconds.toFixed(1)}s ${usd(r.gpuUsd)} + rỗi ${r.gpuIdleSeconds.toFixed(1)}s ${usd(r.gpuIdleUsd)}) → ${perPage(r.perPage.gpu)}`,
    `Tổng: ${usd(r.totalUsd)} → ${perPage(r.perPage.total)}`,
    ...(r.userId ? ["(lọc theo user: không gồm GPU rỗi của container — chi phí nền tảng, không gắn user)"] : []),
  ];
}
