/**
 * Bảng văn bản cả chương (tab "Bản dịch" của panel Văn bản, 560px): 1 dòng / khối (Vị trí "trang·khối", Gốc, Dịch, cờ),
 * sửa bản dịch tại chỗ, song song canvas.
 * Virtualize (`@tanstack/react-virtual`) — dòng đang focus luôn được render để textarea không mất focus khi cuộn.
 *
 * Đồng bộ 2 chiều: focus/click dòng → `onPick` (kích hoạt page, chọn box, cuộn canvas); dòng `current` đổi từ
 * ngoài (chọn box trên canvas, nhảy từ Tìm/Thay) → bảng cuộn tới dòng đó. Dòng của page chưa active chỉ đọc tới
 * khi kích hoạt xong. Phím trong ô Dịch: Enter → dòng sau (xuyên trang), Shift+Enter → dòng trước, Alt+Enter →
 * xuống dòng trong ô, Esc → bỏ focus.
 */
import type { PageState, TextBox } from "@mtl/shared";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { type KeyboardEvent, useEffect, useMemo, useRef } from "react";
import { useT } from "../../../i18n/t.ts";
import { editText, setRegionTranslation } from "../../editor/actions.ts";
import { useChapterStore } from "../../editor/chapter-store.ts";
import type { FontKit } from "../../editor/fonts.ts";
import { boxOverflows } from "../../editor/measure.ts";
import { TextField } from "../../editor/panels/TextField.tsx";
import { editorStore, useEditor } from "../../editor/store.ts";
import { usePhone } from "../../editor/use-media.ts";
import { buildRows, FLAG_LABEL, KIND_LABEL, type Row, type TableFilter } from "./rows.ts";

/** Cao dòng ảo; điện thoại: ô Dịch cao 44px (vùng chạm ngón tay, CSS `.cw-tr textarea`) + lề 4px trên dưới. */
const ROW_H = 40;
const ROW_H_PHONE = 52;

/**
 * Dòng của cả chương: page active đọc `editorStore.doc`, page khác đọc cache; nhớ theo object state. `ignore` = chữ bỏ
 * qua của series (vùng watermark không thành dòng).
 */
export function useChapterRows(kit: FontKit | null, ignore: readonly string[]): Row[] {
  const pages = useChapterStore((s) => s.pages);
  const cache = useChapterStore((s) => s.cache);
  const pageId = useEditor((s) => s.pageId);
  const doc = useEditor((s) => s.doc);
  const overflowOf = useMemo(
    () => (kit ? (b: TextBox) => boxOverflows(b, kit.metrics(b.font_family), kit.measure) : () => false),
    [kit],
  );
  // Nhớ dòng theo object state; font đổi (kit nạp xong) hoặc danh sách chữ bỏ qua đổi → dựng lại từ đầu.
  const ignoreKey = ignore.join("\n");
  const memo = useRef({
    of: overflowOf,
    ignoreKey,
    rows: new WeakMap<PageState, { ord: number; ai: boolean; rows: Row[] }>(),
  });
  if (memo.current.of !== overflowOf || memo.current.ignoreKey !== ignoreKey) {
    memo.current = { of: overflowOf, ignoreKey, rows: new WeakMap() };
  }
  const rowsMemo = memo.current.rows;
  return useMemo(
    () => buildRows(pages, cache, { pageId, doc }, overflowOf, rowsMemo, ignore),
    [pages, cache, pageId, doc, overflowOf, rowsMemo, ignore],
  );
}

/** Sửa bản dịch của 1 khối (bảng hoặc panel Chọn) trên page đang sửa; gõ liên tục = 1 bước undo. */
export function setRowTranslation(row: Pick<Row, "pageId" | "regionId" | "boxId">, text: string) {
  const s = editorStore.getState();
  if (s.pageId !== row.pageId || !s.layout) return;
  if (row.regionId) s.apply(setRegionTranslation(row.regionId, text, s.layout), `region:${row.regionId}`);
  else if (row.boxId) s.apply(editText(row.boxId, text, s.layout), `text:${row.boxId}`);
}

export function TableFilters(props: { value: TableFilter; onChange(f: TableFilter): void }) {
  const { value, onChange } = props;
  const { t } = useT();
  return (
    <>
      <label className="cw-check">
        <input
          type="checkbox"
          checked={value.review}
          onChange={(e) => onChange({ ...value, review: e.target.checked })}
        />
        {t("chapter.textTable.onlyReview")}
      </label>
      <label className="cw-check">
        <input type="checkbox" checked={value.page} onChange={(e) => onChange({ ...value, page: e.target.checked })} />
        {t("chapter.textTable.onlyPage")}
      </label>
      <span className="muted small">{t("chapter.textTable.hint")}</span>
    </>
  );
}

/**
 * Cờ của dòng: "!" cần xem, "↻" chỉ còn AI có bản mới. Tên + tooltip nói rõ lý do (không chỉ dựa vào màu); dòng ổn
 * thì không có cờ.
 */
function flagOf(r: Row): { mark: string; text: string; tone: "warn" | "busy" } | null {
  const flags = r.flags.filter((f) => f !== "sfx");
  if (flags.length === 0) return null;
  const aiOnly = flags.includes("ai_update") && flags.length === 1;
  return {
    mark: aiOnly ? "↻" : "!",
    text: flags.map((f) => FLAG_LABEL[f]).join(" · "),
    tone: aiOnly ? "busy" : "warn",
  };
}

export function TextTable(props: {
  rows: Row[];
  /** Tổng số dòng trước khi lọc (để báo "không có khối cần xem"). */
  total: number;
  current: string | null;
  activeId: string | null;
  onPick(row: Row): void;
}) {
  const { rows, current, activeId, onPick } = props;
  const { t } = useT();
  const readOnly = useEditor((s) => !!s.readOnly);
  const scrollRef = useRef<HTMLDivElement>(null);
  const focusedKey = useRef<string | null>(null);
  const indexOf = useMemo(() => new Map(rows.map((r, i) => [r.key, i])), [rows]);
  const rowH = usePhone() ? ROW_H_PHONE : ROW_H;

  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowH,
    overscan: 8,
    getItemKey: (i) => rows[i]?.key ?? i,
    // Dòng đang focus luôn render (cuộn xa bằng chuột không unmount textarea đang gõ).
    rangeExtractor: (range) => {
      const out = defaultRangeExtractor(range);
      const f = focusedKey.current ? indexOf.get(focusedKey.current) : undefined;
      if (f !== undefined && !out.includes(f)) {
        out.push(f);
        out.sort((a, b) => a - b);
      }
      return out;
    },
  });

  // Qua lại breakpoint điện thoại (xoay máy, đổi cỡ cửa sổ): virtualizer không tự tính lại vị trí dòng theo cao mới.
  const sizedFor = useRef(rowH);
  useEffect(() => {
    if (sizedFor.current === rowH) return;
    sizedFor.current = rowH;
    virt.measure();
  }, [rowH, virt]);

  // Dòng hiện tại đổi từ ngoài bảng (canvas, Tìm/Thay) → cuộn bảng tới dòng đó.
  useEffect(() => {
    if (!current || current === focusedKey.current) return;
    const i = indexOf.get(current);
    if (i !== undefined) virt.scrollToIndex(i, { align: "auto" });
  }, [current, indexOf, virt]);

  /** Focus ô Dịch của dòng `i` (cuộn tới, đợi dòng được render). */
  const focusRow = (i: number) => {
    const row = rows[i];
    if (!row) return;
    virt.scrollToIndex(i, { align: "auto" });
    let tries = 0;
    const tick = () => {
      const el = scrollRef.current?.querySelector<HTMLTextAreaElement>(`textarea[data-key="${CSS.escape(row.key)}"]`);
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      } else if (tries++ < 30) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    // Safari kết thúc bộ gõ (Telex/IME) bằng Enter với isComposing=false nhưng keyCode 229.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && e.altKey) {
      e.preventDefault();
      // insertText giữ undo của textarea và phát sự kiện input như gõ thường.
      document.execCommand("insertText", false, "\n");
    } else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      focusRow(i + (e.shiftKey ? -1 : 1));
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  if (props.total === 0) return <p className="muted small cw-pad">{t("chapter.textTable.noBlocks")}</p>;

  return (
    <div className="cw-table">
      <div className="cw-tr cw-th" aria-hidden="true">
        <span>{t("chapter.textTable.colPosition")}</span>
        <span>{t("chapter.textTable.colSource")}</span>
        <span>{t("chapter.textTable.colTranslation")}</span>
        <span />
      </div>
      <div className="cw-tbody" ref={scrollRef}>
        {rows.length === 0 && <p className="muted small cw-pad">{t("chapter.textTable.noReview")}</p>}
        <div style={{ height: virt.getTotalSize(), position: "relative" }}>
          {virt.getVirtualItems().map((v) => {
            const r = rows[v.index] as Row;
            const flag = flagOf(r);
            const cls = ["cw-tr", r.key === current && "on", r.pageId === activeId && "active"].filter(Boolean);
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: bàn phím đi qua ô Dịch (focus = chọn dòng).
              // biome-ignore lint/a11y/noStaticElementInteractions: dòng bảng ảo (div), click chỉ là lối tắt chuột.
              <div
                key={v.key}
                data-row={r.key}
                className={cls.join(" ")}
                title={t("chapter.textTable.rowTitle", { page: r.ord + 1, index: r.index, kind: KIND_LABEL[r.kind] })}
                style={{ transform: `translateY(${v.start}px)`, height: rowH }}
                onClick={(e) => {
                  if (!(e.target instanceof HTMLTextAreaElement)) onPick(r);
                }}
              >
                <span className="num">
                  {r.ord + 1}·{r.index}
                </span>
                <span className="cw-src" title={r.source || undefined}>
                  {r.source || <span className="muted">—</span>}
                </span>
                <span>
                  <TextField
                    data-key={r.key}
                    aria-label={t("chapter.textTable.rowLabel", { page: r.ord + 1, index: r.index })}
                    rows={1}
                    value={r.translation}
                    readOnly={readOnly || r.pageId !== activeId}
                    onValue={(text) => setRowTranslation(r, text)}
                    onFocus={() => {
                      focusedKey.current = r.key;
                      onPick(r);
                    }}
                    onBlur={() => {
                      if (focusedKey.current === r.key) focusedKey.current = null;
                    }}
                    onKeyDown={(e) => onKey(e, v.index)}
                  />
                </span>
                <span>
                  {flag && (
                    <span
                      className="cw-rowflag"
                      data-tone={flag.tone}
                      role="img"
                      aria-label={flag.text}
                      title={flag.text}
                    >
                      {flag.mark}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
