import { type DbLike, systemSettings, user } from "@mtl/db";
import { type AiSlots, type PipelineSettings, resolvePipelineSettings } from "@mtl/shared";
import { and, count, eq, isNull, notInArray, sql } from "drizzle-orm";
import { env } from "../env.ts";
import { normalizeEmail } from "../middleware/admin.ts";

const ID = 1;

/** Hàng cài đặt hệ thống; thiếu hàng (DB mới reset) = undefined → mặc định. */
export async function readSystemSettings(t: DbLike) {
  const [row] = await t.select().from(systemSettings).where(eq(systemSettings.id, ID));
  return row;
}

/** Pipeline hệ thống (thiếu hàng / key → mặc định = hành vi cũ). */
export async function systemPipeline(t: DbLike): Promise<PipelineSettings> {
  return resolvePipelineSettings((await readSystemSettings(t))?.pipeline);
}

/**
 * Lưu đủ bộ pipeline (upsert, an toàn khi 2 admin lưu cùng lúc). Gộp vào jsonb cũ (`||`) thay vì ghi đè: key không còn
 * trong schema (cấp model hiệu đính `proofread_tier` của bản trước 0.10.0) được giữ để job hiệu đính chưa gán slot
 * vẫn dùng đúng cấp cũ.
 */
export async function saveSystemPipeline(t: DbLike, pipeline: PipelineSettings): Promise<PipelineSettings> {
  const [saved] = await t
    .insert(systemSettings)
    .values({ id: ID, pipeline })
    .onConflictDoUpdate({
      target: systemSettings.id,
      set: { pipeline: sql`${systemSettings.pipeline} || ${JSON.stringify(pipeline)}::jsonb`, updatedAt: sql`now()` },
    })
    .returning();
  return resolvePipelineSettings(saved?.pipeline);
}

/** 3 slot model AI (null = tự động: `autoSlotModel` lúc tạo job, không có thì env worker). */
export async function systemSlots(t: DbLike): Promise<AiSlots> {
  const row = await readSystemSettings(t);
  return {
    ocr: row?.ocrModelId ?? null,
    translate: row?.translateModelId ?? null,
    proofread: row?.proofreadModelId ?? null,
  };
}

/**
 * Khoá hàng cài đặt (tạo nếu thiếu) trong transaction của caller: tuần tự hoá đổi slot / xoá provider / model với
 * nhau (và với enqueue đọc slot `FOR SHARE`).
 */
export async function lockSystemSettings(t: DbLike): Promise<void> {
  await t.insert(systemSettings).values({ id: ID }).onConflictDoNothing();
  await t.select({ id: systemSettings.id }).from(systemSettings).where(eq(systemSettings.id, ID)).for("update");
}

/** Ghi đủ 3 slot (caller đã kiểm model tồn tại + vision). */
export async function saveSlots(t: DbLike, slots: AiSlots): Promise<AiSlots> {
  await t
    .update(systemSettings)
    .set({
      ocrModelId: slots.ocr,
      translateModelId: slots.translate,
      proofreadModelId: slots.proofread,
      updatedAt: sql`now()`,
    })
    .where(eq(systemSettings.id, ID));
  return systemSlots(t);
}

export type EffectiveLimits = {
  userDailyUsd: number | null;
  globalDailyUsd: number | null;
  signupEnabled: boolean;
  /** Đăng ký công khai mở thật sự: bật + đủ 2 hạn mức (khớp `/healthz.signup`). */
  signupOpen: boolean;
};

/**
 * Hạn mức + đăng ký chỉ cấu hình trong `.env` (USER_DAILY_USD, GLOBAL_DAILY_USD, SIGNUP_ENABLED), đọc env lúc gọi (test
 * đổi env lúc chạy vẫn có hiệu lực). `null` = không giới hạn.
 */
export function effectiveLimits(): EffectiveLimits {
  const userDailyUsd = env.USER_DAILY_USD ?? null;
  const globalDailyUsd = env.GLOBAL_DAILY_USD ?? null;
  const signupEnabled = env.SIGNUP_ENABLED;
  return {
    userDailyUsd,
    globalDailyUsd,
    signupEnabled,
    signupOpen: signupEnabled && userDailyUsd !== null && globalDailyUsd !== null,
  };
}

/** Đăng ký công khai đang mở thật sự: bật + đủ 2 hạn mức (fail-closed). */
export const isSignupOpen = (): boolean => effectiveLimits().signupOpen;

/**
 * Đã đủ `SIGNUP_MAX_USERS` tài khoản. Không tính email thuộc ADMIN_EMAILS và tài khoản bị khoá (admin khoá tài khoản
 * rác là trả lại suất). Không đặt trần = không bao giờ đủ.
 */
export async function isSignupFull(t: DbLike): Promise<boolean> {
  const max = env.SIGNUP_MAX_USERS;
  if (max === undefined) return false;
  const admins = env.ADMIN_EMAILS.map(normalizeEmail);
  const [row] = await t
    .select({ n: count() })
    .from(user)
    .where(
      and(isNull(user.disabledAt), admins.length > 0 ? notInArray(sql`lower(trim(${user.email}))`, admins) : undefined),
    );
  return (row?.n ?? 0) >= max;
}

export type SignupState = "open" | "closed" | "full";

/** Trạng thái đăng ký công khai: tắt (`closed`) được xét trước, rồi mới tới đủ suất (`full`). */
export async function signupState(t: DbLike, enabled: boolean = isSignupOpen()): Promise<SignupState> {
  if (!enabled) return "closed";
  return (await isSignupFull(t)) ? "full" : "open";
}

/** Hạn mức user dạng tham số SQL (`null` = không giới hạn). Dựng mỗi lần gọi để đổi env lúc chạy (test) có hiệu lực. */
export const userDailyLimitSql = () => sql`${env.USER_DAILY_USD ?? null}::numeric`;
