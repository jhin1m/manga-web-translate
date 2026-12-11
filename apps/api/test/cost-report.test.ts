/**
 * `pnpm cost-report`: khoảng ngày UTC, cộng ledger tách LLM / GPU (gồm GPU rỗi khi không lọc user), tách job Modal
 * (`jobs.dispatch_id` có giá trị) với job worker Mac (null): GPU mỗi trang chỉ tính trên phần Modal. Dòng ledger đặt ở
 * năm 2001 để không lẫn với dòng các file test khác ghi ở thời điểm hiện tại.
 */
import { dispatches, jobs, usageLedger } from "@mtl/db";
import { inArray } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type CostTotals,
  costRange,
  costTotals,
  findReportUser,
  formatCostReport,
  summarizeCost,
} from "../src/billing/cost-report.ts";
import { db, seedUser } from "./helpers.ts";

const NONE = { pages: 0, gpuSeconds: 0, gpuUsd: 0 };
const ZERO: CostTotals = {
  llmUsd: 0,
  llmTokensIn: 0,
  llmTokensOut: 0,
  modal: NONE,
  mac: NONE,
  unknown: NONE,
  gpuIdleUsd: 0,
  gpuIdleSeconds: 0,
};

describe("costRange", () => {
  const now = new Date("2026-12-11T05:00:00Z");

  it("defaults to the last 7 days ending now", () => {
    const r = costRange({ now });
    expect(r.to).toEqual(now);
    expect(r.from).toEqual(new Date("2026-12-04T05:00:00Z"));
    expect(costRange({ days: 1, now }).from).toEqual(new Date("2026-12-10T05:00:00Z"));
  });

  it("--to includes that whole UTC day; --from starts at 00:00 UTC", () => {
    const r = costRange({ from: "2026-12-01", to: "2026-12-10", now });
    expect(r.from).toEqual(new Date("2026-12-01T00:00:00Z"));
    expect(r.to).toEqual(new Date("2026-12-11T00:00:00Z"));
    expect(costRange({ to: "2026-12-10", days: 2, now }).from).toEqual(new Date("2026-12-09T00:00:00Z"));
  });

  it("rejects bad dates, non-positive days and an empty range", () => {
    expect(() => costRange({ from: "2026-02-30", now })).toThrow(RangeError);
    expect(() => costRange({ to: "11/12/2026", now })).toThrow(RangeError);
    expect(() => costRange({ days: 0, now })).toThrow(RangeError);
    expect(() => costRange({ days: Number.NaN, now })).toThrow(RangeError);
    expect(() => costRange({ from: "2026-12-10", to: "2026-12-09", now })).toThrow(RangeError);
  });
});

describe("summarizeCost", () => {
  const range = costRange({ from: "2026-12-01", to: "2026-12-01" });

  it("splits per-page averages into LLM and GPU (busy + idle)", () => {
    const r = summarizeCost(
      {
        ...ZERO,
        modal: { pages: 4, gpuSeconds: 270, gpuUsd: 0.06 },
        llmUsd: 0.02,
        gpuIdleUsd: 0.02,
        gpuIdleSeconds: 90,
      },
      range,
    );
    expect(r.totalUsd).toBeCloseTo(0.1, 12);
    expect(r.perPage.llm).toBeCloseTo(0.005, 12);
    expect(r.perPage.gpu).toBeCloseTo(0.02, 12);
    expect(r.perPage.total).toBeCloseTo(0.025, 12);
  });

  it("Mac pages do not dilute the GPU cost per page and are printed on their own line", () => {
    const r = summarizeCost(
      {
        ...ZERO,
        llmUsd: 0.2,
        modal: { pages: 50, gpuSeconds: 300, gpuUsd: 0.0666 },
        mac: { pages: 150, gpuSeconds: 900, gpuUsd: 0 },
      },
      range,
    );
    expect(r.pages).toBe(200);
    expect(r.perPage.llm).toBeCloseTo(0.001, 12);
    expect(r.perPage.gpu).toBeCloseTo(0.0666 / 50, 12);
    expect(r.perPage.total).toBeCloseTo(0.001 + 0.0666 / 50, 12);
    const lines = formatCostReport(r);
    expect(lines[1]).toBe("Trang đã xử lý: 200 (Modal 50 · Mac 150)");
    expect(lines[3]).toBe("GPU Modal: $0.0666 (bận 300.0s $0.0666 + rỗi 0.0s $0.0000) · 50 trang → $0.0013/trang");
    expect(lines[4]).toBe("Mac: 150 trang · bận 900.0s $0.0000 (không tính vào GPU/trang)");
    expect(lines.join("\n")).not.toContain("job đã xoá");
  });

  it("only Mac pages → LLM average still shown, no GPU or total average", () => {
    const r = summarizeCost({ ...ZERO, llmUsd: 0.01, mac: { pages: 10, gpuSeconds: 60, gpuUsd: 0 } }, range);
    expect(r.perPage).toEqual({ llm: 0.001, gpu: null, total: null });
  });

  it("no pages → no average (not a division by zero), totals still shown", () => {
    const r = summarizeCost({ ...ZERO, gpuIdleUsd: 0.013 }, range);
    expect(r.perPage).toEqual({ llm: null, gpu: null, total: null });
    const lines = formatCostReport(r);
    expect(lines[1]).toBe("Trang đã xử lý: 0 (Modal 0 · Mac 0)");
    expect(lines.at(-1)).toBe("Tổng: $0.0130 → mỗi trang Modal (LLM + GPU): —");
  });

  it("user-filtered report says platform idle GPU is not included", () => {
    const one = { ...ZERO, modal: { ...NONE, pages: 1 } };
    const lines = formatCostReport(summarizeCost(one, range, "u1"), "a@example.com");
    expect(lines[0]).toContain("a@example.com");
    expect(lines.at(-1)).toMatch(/không gồm GPU rỗi/);
  });
});

describe("costTotals (usage_ledger)", () => {
  const range = costRange({ from: "2001-03-01", to: "2001-03-07" });
  const at = new Date("2001-03-03T10:00:00Z");
  const ids: string[] = [];
  const jobIds: string[] = [];
  let dispatchId = "";
  let userA = "";
  let emailA = "";
  let userB = "";

  beforeAll(async () => {
    const a = await seedUser("cost-a");
    const b = await seedUser("cost-b");
    userA = a.userId;
    emailA = a.email;
    userB = b.userId;
    const [d] = await db.insert(dispatches).values({ status: "ended" }).returning({ id: dispatches.id });
    dispatchId = d?.id ?? "";
    /** Job đã xong; `dispatch` null = worker Mac nhận. */
    const job = async (userId: string, dispatch: string | null) => {
      const [j] = await db
        .insert(jobs)
        .values({
          userId,
          type: "page.prepare",
          status: "succeeded",
          payload: { type: "page.prepare" } as never,
          inputRev: "r",
          idempotencyKey: uuidv7(),
          dispatchId: dispatch,
        })
        .returning({ id: jobs.id });
      const id = j?.id ?? "";
      jobIds.push(id);
      return id;
    };
    const modalA = await job(userA, dispatchId);
    const modalB = await job(userB, dispatchId);
    const macA = await job(userA, null);
    const row = (
      userId: string | null,
      jobId: string | null,
      kind: string,
      quantity: number,
      unit: number,
      seq: number,
      createdAt = at,
    ) => ({
      userId,
      jobId,
      dispatchId: userId ? null : dispatchId,
      seq,
      kind: kind as "pages",
      quantity,
      unitCostUsd: unit,
      costUsd: quantity * unit,
      createdAt,
    });
    const rows = await db
      .insert(usageLedger)
      .values([
        row(userA, modalA, "pages", 3, 0, 0),
        row(userA, modalA, "llm_tokens_in", 10_000, 0.1 / 1e6, 1),
        row(userA, modalA, "llm_tokens_out", 2_000, 0.5 / 1e6, 1),
        row(userA, modalA, "gpu_seconds", 30, 0.000222, 1),
        row(userB, modalB, "pages", 1, 0, 0),
        row(userB, modalB, "gpu_seconds", 10, 0.000222, 1),
        row(userA, macA, "pages", 6, 0, 0),
        row(userA, macA, "gpu_seconds", 600, 0, 1),
        // Job đã bị xoá (xoá chương): `job_id` thành null, không biết đã chạy ở đâu.
        row(userB, null, "pages", 2, 0, 0),
        row(userB, null, "gpu_seconds", 5, 0.000222, 1),
        row(null, null, "gpu_idle_seconds", 80, 0.000222, 0),
        // Ngoài khoảng (ngay tại mốc `to`, khoảng là nửa mở) → không tính.
        row(userA, modalA, "pages", 100, 0, 2, range.to),
      ])
      .returning({ id: usageLedger.id });
    ids.push(...rows.map((r) => r.id));
  });

  afterAll(async () => {
    await db.delete(usageLedger).where(inArray(usageLedger.id, ids));
    if (jobIds.length > 0) await db.delete(jobs).where(inArray(jobs.id, jobIds));
    if (dispatchId) await db.delete(dispatches).where(inArray(dispatches.id, [dispatchId]));
  });

  it("all users: pages and busy GPU split by where the job ran, plus LLM and platform idle GPU", async () => {
    const t = await costTotals(db, range);
    expect(t.llmTokensIn).toBe(10_000);
    expect(t.llmTokensOut).toBe(2_000);
    expect(t.llmUsd).toBeCloseTo(0.001 + 0.001, 9);
    expect(t.modal).toMatchObject({ pages: 4, gpuSeconds: 40 });
    expect(t.modal.gpuUsd).toBeCloseTo(40 * 0.000222, 9);
    expect(t.mac).toEqual({ pages: 6, gpuSeconds: 600, gpuUsd: 0 });
    expect(t.unknown).toMatchObject({ pages: 2, gpuSeconds: 5 });
    expect(t.gpuIdleSeconds).toBe(80);
    expect(t.gpuIdleUsd).toBeCloseTo(80 * 0.000222, 9);
    const r = summarizeCost(t, range);
    expect(r.pages).toBe(12);
    expect(r.perPage.gpu).toBeCloseTo((120 * 0.000222) / 4, 9);
    expect(r.perPage.llm).toBeCloseTo(0.002 / 12, 9);
    expect(r.totalUsd).toBeCloseTo(0.002 + 125 * 0.000222, 9);
    expect(formatCostReport(r).join("\n")).toContain("Không rõ nơi chạy (job đã xoá): 2 trang · bận 5.0s $0.0011");
  });

  it("one user: only that user's rows, no idle GPU", async () => {
    const t = await costTotals(db, range, userA);
    expect(t).toMatchObject({
      modal: { pages: 3, gpuSeconds: 30 },
      mac: { pages: 6, gpuSeconds: 600 },
      unknown: NONE,
      gpuIdleSeconds: 0,
      gpuIdleUsd: 0,
    });
    expect(t.llmUsd).toBeCloseTo(0.002, 9);
    expect((await costTotals(db, range, userB)).llmUsd).toBe(0);
  });

  it("finds the user by email (any case) or id", async () => {
    expect((await findReportUser(db, emailA.toUpperCase()))?.id).toBe(userA);
    expect((await findReportUser(db, userB))?.id).toBe(userB);
    expect(await findReportUser(db, "nobody@example.com")).toBeNull();
  });
});
