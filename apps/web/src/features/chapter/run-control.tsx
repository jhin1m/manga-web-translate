/**
 * Cụm Chạy trên thanh trên (kiểu Koharu): `[🤖 model ▾]` mở popover Phạm vi / Bước / Model / Ngôn ngữ (mỗi dòng mở một
 * màn con, `‹` quay lại), `[▶ nhãn]` chạy lựa chọn hiện tại (run-options.ts). Lựa chọn không nhớ giữa các lần mở trang:
 * về mặc định khi trạng thái chương đổi hoặc khi bắt đầu / bỏ chọn trang ở cột trang.
 */
import { autoSlotModel } from "@mtl/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useT } from "../../i18n/t.ts";
import { ApiError, api } from "../../lib/api.ts";
import {
  type AdminSettings,
  adminSettingsKey,
  type ProvidersResponse,
  providersKey,
  SLOT_LABEL,
} from "../admin/api.ts";
import type { Series } from "../series/api.ts";
import { pairLabel } from "../series/lang-labels.ts";
import { LangForm } from "./chapter-meta-popover.tsx";
import {
  modeLabel,
  normalize,
  type RunChoice,
  type RunInput,
  type RunOptions,
  type RunRequest,
  type RunScope,
  redoOptions,
  runPlan,
  type StageState,
  scopePages,
  stageStates,
} from "./run-options.ts";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, PlayIcon, RobotIcon } from "./tool-icons.tsx";
import "./run-control.css";

type Screen = "main" | "scope" | "steps" | "model" | "lang";

export function RunControl(props: {
  options: RunOptions;
  input: RunInput;
  series: Series | undefined;
  pending: boolean;
  /** Lý do chỉ xem (khoá chương, đang tải…) — tắt nút Chạy. */
  off?: string;
  emphasis: "primary" | "secondary";
  onRun(req: RunRequest, scope: RunScope): void;
}) {
  const { t } = useT();
  const { options, input } = props;
  // Lựa chọn gắn với khoá reset: đổi trạng thái chương / có-không có trang chọn → về mặc định mà không cần effect.
  const resetKey = `${input.status}|${input.selectedIds.length > 0}`;
  const [saved, setSaved] = useState<{ key: string; choice: RunChoice } | null>(null);
  const choice = normalize(saved?.key === resetKey ? saved.choice : options.defaults, options);
  const set = (c: Partial<RunChoice>) => setSaved({ key: resetKey, choice: { ...choice, ...c } });
  const plan = runPlan(choice, input);
  const model = useTranslateModel();

  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<Screen>("main");
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = (refocus: boolean) => {
    setOpen(false);
    setScreen("main");
    if (refocus) trigger.current?.focus();
  };
  // Bấm ra ngoài → đóng (không giành focus của chỗ vừa bấm).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setOpen(false);
        setScreen("main");
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  // Mở / đổi màn → focus mục đầu bấm được của màn đó.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại theo màn, không theo nội dung
  useEffect(() => {
    if (open) pop.current?.querySelector<HTMLElement>("button:not(:disabled), input, select")?.focus();
  }, [open, screen]);

  const off = props.off ?? options.off ?? ("off" in plan ? plan.off : undefined);
  const disabled = props.pending || !!off;
  const scope = options.scopes.find((s) => s.value === choice.scope);
  const back = (
    <button type="button" className="cw-run-back" onClick={() => setScreen("main")}>
      <ChevronLeftIcon size={16} />
      {t("chapter.runControl.back")}
    </button>
  );

  return (
    <div className="cw-run" ref={wrap}>
      <button
        ref={trigger}
        type="button"
        className="cw-run-model"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t("chapter.runControl.aria")} · ${model.short}`}
        title={t("chapter.runControl.triggerTitle")}
        disabled={props.pending}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <RobotIcon size={16} />
        <span className="cw-run-model-name">{model.short}</span>
        <ChevronDownIcon />
      </button>
      <button
        type="button"
        className={props.emphasis === "primary" ? "btn-primary cw-run-go" : "cw-run-go"}
        disabled={disabled}
        title={off ?? plan.title}
        onClick={() => {
          if ("request" in plan) props.onRun(plan.request, choice.scope);
        }}
      >
        <PlayIcon size={14} />
        <span className="cw-run-go-label">{plan.label}</span>
      </button>
      {open && (
        <div
          ref={pop}
          className="cw-run-pop"
          role="dialog"
          aria-label={t("chapter.runControl.aria")}
          onKeyDown={(e) => {
            // Phím trong popover không tới phím tắt màn chương (←/→ đổi trang, V/T, Delete xoá khối…).
            e.stopPropagation();
            if (e.key !== "Escape") return;
            if (screen === "main") close(true);
            else setScreen("main");
          }}
        >
          {screen === "main" && (
            <>
              <MainRow
                label={t("chapter.runControl.row.scope")}
                value={scope?.label}
                onOpen={() => setScreen("scope")}
              />
              <MainRow
                label={t("chapter.runControl.row.steps")}
                value={modeLabel(choice, options.draft)}
                onOpen={() => setScreen("steps")}
              />
              <MainRow
                label={t("chapter.runControl.row.model")}
                value={model.short}
                onOpen={() => setScreen("model")}
              />
              <MainRow
                label={t("chapter.runControl.row.language")}
                value={props.series ? pairLabel(props.series) : "…"}
                disabled={!props.series}
                onOpen={() => setScreen("lang")}
              />
              {model.canSettings && (
                <Link className="cw-run-settings" to="/settings" search={{ section: "pipeline" }}>
                  {t("chapter.runControl.settingsLink")}
                </Link>
              )}
            </>
          )}
          {screen === "scope" && (
            <>
              {back}
              <div className="cw-run-group">
                {options.scopes.map((s) => (
                  <OptionRow
                    key={s.value}
                    label={s.label}
                    desc={s.desc}
                    off={s.off}
                    checked={s.value === choice.scope}
                    onPick={() => {
                      set({ scope: s.value as RunScope });
                      setScreen("main");
                    }}
                  />
                ))}
              </div>
            </>
          )}
          {screen === "steps" && (
            <StepsScreen
              back={back}
              choice={choice}
              input={input}
              draft={options.draft}
              summary={off ?? t("chapter.runControl.summary", { label: plan.label })}
              onChange={set}
            />
          )}
          {screen === "model" && (
            <>
              {back}
              <p className="cw-run-note small muted">{t("chapter.runControl.model.note")}</p>
              {model.rows.map((r) => (
                <div key={r.slot} className="cw-run-row cw-run-static">
                  <span className="cw-run-title">{r.slot}</span>
                  <span className="cw-run-value">{r.model}</span>
                </div>
              ))}
              {model.canSettings && (
                <Link className="cw-run-settings" to="/settings" search={{ section: "pipeline" }}>
                  {t("chapter.runControl.settingsLink")}
                </Link>
              )}
            </>
          )}
          {screen === "lang" && props.series && (
            <>
              {back}
              <LangForm series={props.series} embedded onClose={() => setScreen("main")} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MainRow(props: { label: string; value: ReactNode; disabled?: boolean; onOpen(): void }) {
  return (
    <button type="button" className="cw-run-row" disabled={props.disabled} onClick={props.onOpen}>
      <span className="cw-run-title">{props.label}</span>
      <span className="cw-run-value">{props.value}</span>
      <ChevronRightIcon size={16} />
    </button>
  );
}

/** Lựa chọn có tiêu đề + mô tả; tắt thì vẫn focus được (aria-disabled) để đọc lý do ở tooltip. */
function OptionRow(props: { label: string; desc: string; off?: string; checked: boolean; onPick(): void }) {
  return (
    <button
      type="button"
      className="cw-run-row cw-run-opt"
      aria-pressed={props.checked}
      aria-disabled={props.off ? true : undefined}
      title={props.off}
      onClick={() => {
        if (!props.off) props.onPick();
      }}
    >
      <span className="cw-run-check">{props.checked && <CheckIcon size={14} />}</span>
      <span className="cw-run-text">
        <span className="cw-run-title">{props.label}</span>
        <span className="small muted">{props.off ?? props.desc}</span>
      </span>
    </button>
  );
}

function StepsScreen(props: {
  back: ReactNode;
  choice: RunChoice;
  input: RunInput;
  draft: boolean;
  summary: string;
  onChange(c: Partial<RunChoice>): void;
}) {
  const { t } = useT();
  const { choice, input } = props;
  const st = stageStates(scopePages(choice.scope, input));
  // Chương nháp chưa có trang: đếm theo ảnh nguồn, cả 4 bước đều chưa xong.
  const draftState: StageState = { done: 0, failed: 0, running: 0, total: input.sourceFiles };
  const prepare = props.draft ? draftState : st.prepare;
  const translate = props.draft ? draftState : st.translate;
  const steps = [
    { key: "detect", title: t("chapter.runControl.step.detect"), desc: t("chapter.runControl.step.detectDesc") },
    { key: "ocr", title: t("chapter.runControl.step.ocr"), desc: t("chapter.runControl.step.ocrDesc") },
    { key: "clean", title: t("chapter.runControl.step.clean"), desc: t("chapter.runControl.step.cleanDesc") },
  ];
  return (
    <>
      {props.back}
      <div className="cw-run-steps" title={t("chapter.runControl.step.shared")}>
        {steps.map((s) => (
          <div key={s.key} className="cw-run-row cw-run-static cw-run-shared">
            <span className="cw-run-text">
              <span className="cw-run-title">{s.title}</span>
              <span className="small muted">{s.desc}</span>
            </span>
            <StageBadge state={prepare} />
          </div>
        ))}
      </div>
      {props.draft ? (
        <label className="cw-run-row cw-run-static">
          <input
            type="checkbox"
            checked={choice.translate}
            onChange={(e) => props.onChange({ translate: e.target.checked })}
          />
          <span className="cw-run-text">
            <span className="cw-run-title">{t("chapter.runControl.step.translate")}</span>
            <span className="small muted">{t("chapter.runControl.step.translateDraftDesc")}</span>
          </span>
          <StageBadge state={translate} />
        </label>
      ) : (
        <div className="cw-run-row cw-run-static">
          <span className="cw-run-text">
            <span className="cw-run-title">{t("chapter.runControl.step.translate")}</span>
            <span className="small muted">{t("chapter.runControl.step.translateDesc")}</span>
          </span>
          <StageBadge state={translate} />
        </div>
      )}
      {!props.draft && (
        <fieldset className="cw-run-redo">
          <legend className="cw-run-heading small muted">{t("chapter.runControl.redoHeading")}</legend>
          {redoOptions(choice.scope, input).map((o) => (
            <OptionRow
              key={o.value}
              label={o.label}
              desc={o.desc}
              off={choice.mode === o.value ? undefined : o.off}
              checked={choice.mode === o.value}
              // Bấm lại lựa chọn đang chọn → bỏ chọn, về Chạy tiếp.
              onPick={() => props.onChange({ mode: choice.mode === o.value ? "continue" : o.value })}
            />
          ))}
        </fieldset>
      )}
      {/* Bấm Chạy sẽ làm gì — hoặc vì sao đang tắt. */}
      <p className="cw-run-summary small">{props.summary}</p>
    </>
  );
}

/** ✓ xong hết / ⟳ có trang đang chạy / ✕ có trang lỗi / ○ chưa xong, kèm `done/tổng`. */
function StageBadge({ state }: { state: StageState }) {
  const { t } = useT();
  const kind =
    state.total > 0 && state.done === state.total
      ? "done"
      : state.running
        ? "running"
        : state.failed
          ? "failed"
          : "todo";
  const icon = { done: "✓", running: "⟳", failed: "✕", todo: "○" }[kind];
  const label = t("chapter.runControl.state.count", {
    state: t(`chapter.runControl.state.${kind}`),
    done: state.done,
    total: state.total,
  });
  return (
    <span className="cw-run-badge" data-state={kind} title={label}>
      <span aria-hidden="true">{icon}</span>
      <span aria-hidden="true">
        {state.done}/{state.total}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * Model đang dùng cho từng bước AI (chỉ xem): `short` = model của bước dịch cho nút mở popover. Bản hosted không phải
 * admin (403) → chỉ "Auto", không có link Cài đặt.
 */
function useTranslateModel(): { short: string; rows: { slot: string; model: string }[]; canSettings: boolean } {
  const { t } = useT();
  const forbidden = (e: unknown) => e instanceof ApiError && (e.status === 403 || e.status === 401);
  const retry = (n: number, e: unknown) => !forbidden(e) && n < 1;
  const settings = useQuery({
    queryKey: adminSettingsKey,
    queryFn: () => api<AdminSettings>("/api/admin/settings"),
    retry,
    staleTime: 60_000,
  });
  const providers = useQuery({
    queryKey: providersKey,
    queryFn: () => api<ProvidersResponse>("/api/admin/providers"),
    retry,
    staleTime: 60_000,
  });
  const auto = t("chapter.runControl.model.auto");
  // Không phải admin (403) → không có link Cài đặt; lỗi khác (mạng, 500) → vẫn hiện "Auto" thay vì "…" mãi.
  if (settings.error || providers.error) {
    const canSettings = !forbidden(settings.error) && !forbidden(providers.error);
    return { short: auto, rows: [{ slot: SLOT_LABEL.translate, model: auto }], canSettings };
  }
  if (!settings.data || !providers.data) {
    const loading = t("chapter.runControl.model.loading");
    return { short: loading, rows: [{ slot: SLOT_LABEL.translate, model: loading }], canSettings: true };
  }
  const list = providers.data.providers;
  const name = (slot: "ocr" | "translate" | "proofread") => {
    const id = settings.data.slots[slot];
    const picked = id ? list.flatMap((p) => p.models).find((m) => m.id === id) : undefined;
    const fallback = autoSlotModel(list, slot)?.model.model_id;
    return {
      short: picked?.model_id ?? fallback ?? auto,
      long: picked?.model_id ?? (fallback ? t("chapter.runControl.model.autoWith", { model: fallback }) : auto),
    };
  };
  // OCR chỉ dùng AI khi có ngôn ngữ nào chọn engine LLM.
  const ocrAi = Object.values(settings.data.pipeline.ocr_engines).includes("llm");
  const slots = [...(ocrAi ? (["ocr"] as const) : []), "translate", "proofread"] as const;
  return {
    short: name("translate").short,
    rows: slots.map((slot) => ({ slot: SLOT_LABEL[slot], model: name(slot).long })),
    canSettings: true,
  };
}

const ChevronDownIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);
