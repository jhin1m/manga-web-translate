/**
 * Giá vốn mỗi trang từ `usage_ledger` (tiền server đã tính lúc ghi): số trang = dòng `pages` (1 dòng mỗi lần
 * `page.prepare` xong), LLM = `llm_tokens_in` + `llm_tokens_out`, GPU = `gpu_seconds` (gắn user) + `gpu_idle_seconds`
 * (GPU rỗi của container Modal, chi phí nền tảng `user_id` null). Lọc theo user thì không có phần GPU rỗi vì không
 * gắn được cho ai.
 *
 * Trang và GPU bận tách theo nơi chạy của job: `jobs.dispatch_id` có giá trị = Modal, null = worker Mac (đơn giá GPU 0,
 * gộp chung sẽ làm giá GPU mỗi trang thấp đi). `dispatch_id` là của lần claim gần nhất, nên job chạy lại ở nơi khác
 * được tính trọn cho nơi sau. Dòng ledger của job đã xoá (`job_id` null) không biết chạy ở đâu → nhóm riêng.
 * Dùng bởi `pnpm cost-report`.
 */
import { type DbLike, isUuid, jobs, usageLedger, user } from "@mtl/db";
import { and, eq, gte, inArray, isNotNull, isNull, lt, type SQL, type SQLWrapper, sql } from "drizzle-orm";

export type CostRange = { from: Date; to: Date };

/** Trang và GPU bận của các job chạy ở cùng một nơi. */
export type PlaceTotals = { pages: number; gpuSeconds: number; gpuUsd: number };

export type CostTotals = {
  llmUsd: number;
  llmTokensIn: number;
  llmTokensOut: number;
  modal: PlaceTotals;
  mac: PlaceTotals;
  /** Job đã xoá nên không biết chạy ở đâu. */
  unknown: PlaceTotals;
  gpuIdleUsd: number;
  gpuIdleSeconds: number;
};

export type CostReport = CostTotals & {
  range: CostRange;
  /** null = mọi người dùng (gồm chi phí nền tảng). */
  userId: string | null;
  /** Mọi trang, bất kể chạy ở đâu. */
  pages: number;
  totalUsd: number;
  /**
   * USD / trang. `llm` chia cho mọi trang; `gpu` (bận + rỗi) chỉ tính trên trang Modal; `total` = llm + gpu = giá vốn
   * một trang chạy trên Modal. null khi không có trang để chia.
   */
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

type Kind = (typeof usageLedger.$inferSelect)["kind"];

const sumOf = (expr: SQLWrapper, kinds: Kind[], extra?: SQL) =>
  sql<string>`coalesce(sum(${expr}) filter (where ${and(inArray(usageLedger.kind, kinds), extra)}), 0)`;

/** Cộng ledger trong khoảng, tuỳ chọn chỉ 1 user. */
export async function costTotals(t: DbLike, range: CostRange, userId?: string): Promise<CostTotals> {
  const q = usageLedger.quantity;
  const usd = usageLedger.costUsd;
  const place = (where: SQL | undefined) => ({
    pages: sumOf(q, ["pages"], where),
    gpuSeconds: sumOf(q, ["gpu_seconds"], where),
    gpuUsd: sumOf(usd, ["gpu_seconds"], where),
  });
  const [row] = await t
    .select({
      llmUsd: sumOf(usd, ["llm_tokens_in", "llm_tokens_out"]),
      llmTokensIn: sumOf(q, ["llm_tokens_in"]),
      llmTokensOut: sumOf(q, ["llm_tokens_out"]),
      modal: place(and(isNotNull(usageLedger.jobId), isNotNull(jobs.dispatchId))),
      mac: place(and(isNotNull(usageLedger.jobId), isNull(jobs.dispatchId))),
      unknown: place(isNull(usageLedger.jobId)),
      gpuIdleUsd: sumOf(usd, ["gpu_idle_seconds"]),
      gpuIdleSeconds: sumOf(q, ["gpu_idle_seconds"]),
    })
    .from(usageLedger)
    .leftJoin(jobs, eq(jobs.id, usageLedger.jobId))
    .where(
      and(
        gte(usageLedger.createdAt, range.from),
        lt(usageLedger.createdAt, range.to),
        userId ? eq(usageLedger.userId, userId) : undefined,
      ),
    );
  const numbers = (p: Record<keyof PlaceTotals, string> | undefined): PlaceTotals => ({
    pages: Number(p?.pages ?? 0),
    gpuSeconds: Number(p?.gpuSeconds ?? 0),
    gpuUsd: Number(p?.gpuUsd ?? 0),
  });
  return {
    llmUsd: Number(row?.llmUsd ?? 0),
    llmTokensIn: Number(row?.llmTokensIn ?? 0),
    llmTokensOut: Number(row?.llmTokensOut ?? 0),
    modal: numbers(row?.modal),
    mac: numbers(row?.mac),
    unknown: numbers(row?.unknown),
    gpuIdleUsd: Number(row?.gpuIdleUsd ?? 0),
    gpuIdleSeconds: Number(row?.gpuIdleSeconds ?? 0),
  };
}

/** Tổng + trung bình mỗi trang. */
export function summarizeCost(totals: CostTotals, range: CostRange, userId: string | null = null): CostReport {
  const { modal, mac, unknown } = totals;
  const pages = modal.pages + mac.pages + unknown.pages;
  const totalUsd = totals.llmUsd + modal.gpuUsd + mac.gpuUsd + unknown.gpuUsd + totals.gpuIdleUsd;
  const per = (usd: number, n: number) => (n > 0 ? usd / n : null);
  const llm = per(totals.llmUsd, pages);
  const gpu = per(modal.gpuUsd + totals.gpuIdleUsd, modal.pages);
  return {
    ...totals,
    range,
    userId,
    pages,
    totalUsd,
    perPage: { llm, gpu, total: llm === null || gpu === null ? null : llm + gpu },
  };
}

const usd = (v: number) => `$${v.toFixed(4)}`;
const perPage = (v: number | null) => (v === null ? "—" : `${usd(v)}/trang`);
const day = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const busy = (p: PlaceTotals) => `bận ${p.gpuSeconds.toFixed(1)}s ${usd(p.gpuUsd)}`;
const outsideModal = (label: string, p: PlaceTotals) =>
  `${label}: ${p.pages} trang · ${busy(p)} (không tính vào GPU/trang)`;

/** Các dòng in ra terminal. `who` = nhãn người dùng đã lọc (email), null = mọi người dùng. */
export function formatCostReport(r: CostReport, who: string | null = null): string[] {
  const { modal, mac, unknown } = r;
  const idle = `rỗi ${r.gpuIdleSeconds.toFixed(1)}s ${usd(r.gpuIdleUsd)}`;
  return [
    `Chi phí ${day(r.range.from)} → ${day(r.range.to)} UTC · ${who ?? "mọi người dùng"}`,
    `Trang đã xử lý: ${r.pages} (Modal ${modal.pages} · Mac ${mac.pages})`,
    `LLM:  ${usd(r.llmUsd)} (vào ${r.llmTokensIn} token, ra ${r.llmTokensOut} token) → ${perPage(r.perPage.llm)}`,
    `GPU Modal: ${usd(modal.gpuUsd + r.gpuIdleUsd)} (${busy(modal)} + ${idle}) · ${modal.pages} trang → ${perPage(r.perPage.gpu)}`,
    outsideModal("Mac", mac),
    ...(unknown.pages > 0 || unknown.gpuSeconds > 0 ? [outsideModal("Không rõ nơi chạy (job đã xoá)", unknown)] : []),
    `Tổng: ${usd(r.totalUsd)} → mỗi trang Modal (LLM + GPU): ${perPage(r.perPage.total)}`,
    ...(r.userId ? ["(lọc theo user: không gồm GPU rỗi của container — chi phí nền tảng, không gắn user)"] : []),
  ];
}
