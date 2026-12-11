/**
 * Thanh trên màn chương: nút "Gốc" (xem ảnh gốc; thay `[Gốc | Dịch | Chia đôi]`) kèm `▾` mở menu xem (Chia đôi gốc /
 * dịch), và menu "⋯" chỉ còn Hoạt động + Phím tắt (thao tác chạy nằm ở cụm Chạy, Xuất là nút riêng).
 * Điện thoại: thanh trên chỉ còn ‹, tên chương, cụm Chạy và ⋯ — menu ⋯ thêm Xuất (đầu menu; chương xong thì nút ⋯ có
 * chấm nhấn), Xem gốc và Chia đôi gốc / dịch.
 */
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { useT } from "../../i18n/t.ts";
import { chapterStore, effectiveMode, useChapterStore } from "../editor/chapter-store.ts";
import { useEditor } from "../editor/store.ts";
import { ContextMenu, type MenuAt, type MenuItem } from "./context-menu.tsx";
import { EyeIcon, MoreIcon } from "./tool-icons.tsx";

/** Nút mở menu thả xuống neo theo góc phải dưới của chính nó. */
function MenuButton(props: {
  className: string;
  label: string;
  items: MenuItem[];
  /** Ref của chính nút (mục menu cần neo thứ khác theo nút, VD menu Xuất). */
  btnRef?: RefObject<HTMLButtonElement | null>;
  /** Chấm nhấn trên nút: trong menu có việc nên làm tiếp. */
  attention?: boolean;
  children: ReactNode;
}) {
  const own = useRef<HTMLButtonElement>(null);
  const btn = props.btnRef ?? own;
  const [at, setAt] = useState<MenuAt | null>(null);
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={props.className}
        aria-label={props.label}
        title={props.label}
        aria-haspopup="menu"
        aria-expanded={!!at}
        data-attention={props.attention || undefined}
        onClick={(e) => {
          if (at) return setAt(null);
          const r = e.currentTarget.getBoundingClientRect();
          setAt({ x: r.right, y: r.bottom + 4 });
        }}
      >
        {props.children}
      </button>
      {at && (
        <ContextMenu
          at={at}
          alignRight
          anchor={btn.current}
          label={props.label}
          items={props.items}
          onClose={() => setAt(null)}
        />
      )}
    </>
  );
}

/** Chế độ xem cho nút Gốc / mục xem của ⋯: `shown` = trang có bản dịch hoặc đang ở Gốc / Chia đôi (phải có lối ra). */
function useViewState() {
  const on = useChapterStore(effectiveMode) === "original";
  const translated = useEditor((s) => !!s.doc?.regions.some((r) => r.translation.trim()));
  const viewMode = useChapterStore((s) => s.viewMode);
  return { on, split: viewMode === "split", shown: translated || viewMode !== "translated" };
}

const toggleOriginal = () => {
  const s = chapterStore.getState();
  s.setViewMode(s.viewMode === "original" ? "translated" : "original");
};

/**
 * Sáng khi đang hiện ảnh gốc (kể cả lúc giữ `O`). Bấm: Gốc ↔ Dịch; đang Chia đôi → sang Gốc. Phím `\` cùng tác dụng.
 * `▾` bật/tắt Chia đôi. Trang chưa có bản dịch thì Gốc và Dịch như nhau nên không hiện, trừ khi đang ở Gốc / Chia đôi
 * (vẫn phải có lối ra).
 */
export function OriginalToggle() {
  const { t } = useT();
  const { on, split, shown } = useViewState();
  if (!shown) return null;
  return (
    <span className="cw-orig-group">
      <button
        type="button"
        className="cw-orig"
        aria-pressed={on}
        aria-label={t("chapter.moreMenu.originalAria")}
        title={t("chapter.moreMenu.originalTitle")}
        onClick={toggleOriginal}
      >
        <EyeIcon size={16} />
        {t("chapter.moreMenu.original")}
      </button>
      <MenuButton
        className="cw-orig-more"
        label={t("chapter.moreMenu.viewMenu")}
        items={[
          {
            label: t("chapter.moreMenu.split"),
            checked: split,
            title: t("chapter.moreMenu.splitTitle"),
            run: () => chapterStore.getState().setViewMode(split ? "translated" : "split"),
          },
        ]}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </MenuButton>
    </span>
  );
}

export function MoreMenu(props: {
  /** Mở Hoạt động — lối vào cố định (nút riêng đã bỏ khỏi thanh trên). */
  onActivity(): void;
  /** Số việc đang chạy (upload, job chương, xuất) — ghi cạnh mục Hoạt động. */
  activityCount: number;
  onHelp(): void;
  /**
   * Điện thoại: thêm Xuất (khi có; `primary` = chương xong → chấm nhấn trên ⋯; `anchor` = nút ⋯ để menu Xuất căn và
   * trả focus) và mục xem Gốc / Chia đôi (thanh trên không còn chỗ cho các nút đó).
   */
  compact?: { exportButton: "primary" | "secondary" | null; onExport(anchor: HTMLElement | null): void };
}) {
  const { t } = useT();
  const btn = useRef<HTMLButtonElement>(null);
  const view = useViewState();
  const { compact } = props;
  const items: MenuItem[] = [];
  if (compact?.exportButton) {
    items.push({
      label: t("chapter.primaryAction.export"),
      title: t("chapter.runControl.exportTitle"),
      run: () => compact.onExport(btn.current),
    });
  }
  if (compact && view.shown) {
    items.push(
      {
        label: t("chapter.moreMenu.originalAria"),
        checked: view.on,
        title: t("chapter.moreMenu.originalTitle"),
        run: toggleOriginal,
      },
      {
        label: t("chapter.moreMenu.split"),
        checked: view.split,
        title: t("chapter.moreMenu.splitTitle"),
        run: () => chapterStore.getState().setViewMode(view.split ? "translated" : "split"),
      },
    );
  }
  items.push(
    {
      label:
        props.activityCount > 0
          ? t("chapter.moreMenu.activityRunning", { count: props.activityCount })
          : t("chapter.moreMenu.activity"),
      run: props.onActivity,
    },
    { label: t("chapter.moreMenu.shortcuts"), run: props.onHelp },
  );
  const attention = compact?.exportButton === "primary";
  return (
    <MenuButton
      className="icon-btn cw-more"
      label={attention ? t("chapter.moreMenu.moreExportReady") : t("chapter.moreMenu.more")}
      items={items}
      btnRef={btn}
      attention={attention}
    >
      <MoreIcon />
    </MenuButton>
  );
}
