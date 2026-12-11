/**
 * Giá vốn mỗi trang theo khoảng ngày (UTC) từ usage_ledger: số trang đã xử lý, tổng + trung bình mỗi trang tách LLM / GPU.
 * GPU mỗi trang chỉ tính trên job chạy trên Modal; phần worker Mac in riêng.
 *   pnpm cost-report                                  # 7 ngày gần nhất, mọi người dùng (gồm GPU rỗi của Modal)
 *   pnpm cost-report --days 30
 *   pnpm cost-report --from 2026-12-01 --to 2026-12-10   # gồm cả ngày --to
 *   pnpm cost-report --user a@example.com             # hoặc user id; không gồm GPU rỗi (chi phí nền tảng)
 */
import { parseArgs } from "node:util";
import {
  costRange,
  costTotals,
  findReportUser,
  formatCostReport,
  summarizeCost,
} from "../apps/api/src/billing/cost-report.ts";
import { closeDb, db } from "../apps/api/src/db.ts";

type DbLike = Parameters<typeof costTotals>[0];

try {
  const { values } = parseArgs({
    options: {
      days: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      user: { type: "string" },
    },
  });
  const range = costRange({
    days: values.days === undefined ? undefined : Number(values.days),
    from: values.from,
    to: values.to,
  });
  const t = db as unknown as DbLike;
  const who = values.user ? await findReportUser(t, values.user) : null;
  if (values.user && !who) throw new Error(`không tìm thấy user ${values.user}`);
  const report = summarizeCost(await costTotals(t, range, who?.id), range, who?.id ?? null);
  for (const line of formatCostReport(report, who?.email ?? null)) console.info(line);
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = err instanceof RangeError || (err as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
} finally {
  await closeDb();
}
