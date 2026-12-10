/**
 * Tiến độ chương cho UI polling 2–3s (không SSE, red team #13): trạng thái chapter + từng page + job đang/vừa chạy.
 * Một lượt gồm 4 truy vấn cố định (chapter, pages, jobs, page_states), không N+1; chương bận thêm truy vấn trạng thái
 * chờ worker (jobs/queue-state.ts).
 */
import { chapters, jobs, pageStates, pages } from "@mtl/db";
import { ACTIVE_JOB_STATUSES } from "@mtl/shared";
import { and, eq, gt, inArray, or } from "drizzle-orm";
import { Hono } from "hono";
import { chapterQueueView } from "../jobs/queue-state.ts";
import { hasManualCleanup, planBatches, regionCount } from "../jobs/translate-chain.ts";
import type { AppEnv } from "../middleware/user.ts";
import { jobView } from "./jobs.ts";

/** Thao tác editor trên 1 page — không quyết định trạng thái / lỗi của trang khi đã kết thúc. */
const EDITOR_OP_JOBS = new Set(["page.reinpaint", "page.ocr_region"]);

const RECENT_MS = 24 * 60 * 60 * 1000;

export const progressRoutes = new Hono<AppEnv>();

progressRoutes.get("/chapters/:chapterId/progress", async (c) => {
  const sdb = c.get("sdb");
  const ch = await sdb.byId(chapters, c.req.param("chapterId"), "chapter");
  const [pageRows, jobRows] = await Promise.all([
    sdb.select(pages, eq(pages.chapterId, ch.id)),
    // Chỉ job đang hoạt động hoặc vừa kết thúc (24h) — lịch sử job của chương không phình theo thời gian poll.
    sdb.select(
      jobs,
      and(
        eq(jobs.chapterId, ch.id),
        or(inArray(jobs.status, [...ACTIVE_JOB_STATUSES]), gt(jobs.updatedAt, new Date(Date.now() - RECENT_MS))),
      ),
    ),
  ]);
  const states = pageRows.length
    ? await sdb.select(
        pageStates,
        inArray(
          pageStates.pageId,
          pageRows.map((p) => p.id),
        ),
      )
    : [];
  const stateBy = new Map(states.map((s) => [s.pageId, s]));
  // Job mới nhất theo page (đang chạy ưu tiên). Job dịch là job cấp chương (page_id null) → gắn cho từng page trong
  // page_ids: page còn `prepared`/`ready` tới lúc worker nhận job, rail vẫn thấy "Đang dịch" + % của job.
  const sorted = [...jobRows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const active = (s: string) => (ACTIVE_JOB_STATUSES as readonly string[]).includes(s);
  const latestByPage = new Map<string, (typeof jobRows)[number]>();
  for (const j of sorted) {
    // Thao tác editor (xoá chữ theo mask/khung, OCR vùng) xong rồi thì không phải trạng thái trang: lỗi của chúng
    // (VD "không thấy chữ trong khung") đã báo ngay trong editor, không được hiện thành "trang lỗi, dịch lại".
    if (EDITOR_OP_JOBS.has(j.type) && !active(j.status)) continue;
    const ids = j.pageId ? [j.pageId] : j.payload.type === "chapter.translate" ? j.payload.page_ids : [];
    for (const id of ids) {
      const cur = latestByPage.get(id);
      if (!cur || (!active(cur.status) && active(j.status))) latestByPage.set(id, j);
    }
  }
  const chapterJobs = sorted.filter((j) => j.type === "chapter.ingest" || j.type === "chapter.translate").slice(0, 5);
  const counts: Record<string, number> = {};
  // Trang ẩn vẫn trả về (rail lọc "Đã xoá" để khôi phục) nhưng không đếm.
  for (const p of pageRows) if (!p.skipped) counts[p.status] = (counts[p.status] ?? 0) + 1;
  // Lượt dịch theo lô: lô đang chạy = số job dịch tạo từ đầu lượt; trang chờ ngoài lô đó chia lô dự kiến như server
  // sẽ cắt (trang chưa có OCR tạm tính 1 khối).
  const runBatch = new Map<string, number>();
  let run = null;
  if (ch.runTarget) {
    const started = ch.runStartedAt;
    const runJobs = started
      ? sorted.filter((j) => j.type === "chapter.translate" && j.createdAt.getTime() >= started.getTime())
      : [];
    const batch = runJobs.length;
    const current = runJobs.find((j) => active(j.status));
    const inCurrent = new Set(current?.payload.type === "chapter.translate" ? current.payload.page_ids : []);
    const queued = pageRows.filter((p) => p.translateQueued && !p.skipped).sort((a, b) => a.ord - b.ord);
    const rest = planBatches(
      queued
        .filter((p) => !inCurrent.has(p.id))
        .map((p) => ({ id: p.id, regions: p.ocrResult ? regionCount(p.ocrResult) : 1 })),
    );
    for (const p of queued) if (inCurrent.has(p.id)) runBatch.set(p.id, batch);
    rest.forEach((b, i) => {
      for (const p of b) runBatch.set(p.id, batch + 1 + i);
    });
    run = { target: ch.runTarget, total: ch.runTotal, remaining: queued.length, batch, batches: batch + rest.length };
  }
  // Chương bận mà không job nào chạy → đang xếp hàng chờ worker (UI hiện "Đang chờ lượt" thay vì "Đang xử lý").
  const queue = await chapterQueueView(ch);
  return c.json({
    chapter: { id: ch.id, status: ch.status, ingest_rev: ch.ingestRev, run, queue },
    counts,
    pages: pageRows
      .sort((a, b) => a.ord - b.ord)
      .map((p) => {
        const j = latestByPage.get(p.id);
        const st = stateBy.get(p.id);
        return {
          id: p.id,
          ord: p.ord,
          status: p.status,
          width: p.width,
          height: p.height,
          clean_rev: p.cleanRev,
          cut_flag: p.cutFlag,
          skipped: p.skipped,
          translate_queued: p.translateQueued,
          run_batch: runBatch.get(p.id) ?? null,
          // Đã qua xoá chữ + OCR — đúng điều kiện server nhận trang vào lượt dịch (không phụ thuộc job còn trả về).
          ocr_ready: !!p.ocrResult && !!p.prepareInputRev,
          // Đã tẩy chữ tay trên ảnh — `rescan` từ chối trang này (409 page_has_manual_cleanup).
          manual_cleanup: hasManualCleanup(p),
          ai_update_available: st?.aiUpdateAvailable ?? false,
          version: st?.version ?? 0,
          job: j ? jobView({ ...j, result: null }) : null,
        };
      }),
    jobs: chapterJobs.map((j) => jobView({ ...j, result: null })),
  });
});
