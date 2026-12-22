/**
 * Cột ảnh gốc bên phải canvas khi chương chưa có page (nháp, đang cắt trang, cắt lỗi), cùng cỡ thumbnail với cột trang
 * (52×72): thumbnail từng ảnh theo thứ tự upload + số, hiện ngay khi thả file (Blob local). Bấm = xem ảnh đó ở canvas.
 * Trạng thái (Đã xoá / Credit · tự bỏ / Đang tải / Tải lỗi / Chưa tải / Có thể là credit) = cờ ở góc thumbnail + tên
 * truy cập + tooltip, không chữ dưới thumbnail. Xoá / Khôi phục ảnh bằng nút góc thumbnail (hiện khi rê chuột / focus)
 * hoặc menu chuột phải (Shift+F10 / phím Menu) khi còn sửa được bộ ảnh (trước khi cắt trang). Máy cảm ứng không có nút góc
 * (vùng chạm 44px của nó sẽ đè lên thumbnail — chạm xem ảnh thành xoá ảnh): ảnh đang mở có nút ⋯ ngoài thumbnail mở
 * cùng menu, như dải trang. ⋯ hiện ở chỗ ảnh nhỏ vừa chạm nên bỏ qua lần bấm ngay sau khi nó hiện / dời chỗ
 * (`tap-guard.ts`), và menu mở phía trên dải (bố cục tablet và máy tính: bên trái cột), không che ⋯ hay ảnh nhỏ nào (thiếu chỗ thì
 * menu thấp lại và cuộn bên trong). Ảnh bỏ qua mờ đi, lúc cắt trang không ghép chúng. Ảnh đã cắt mép (cắt ở panel Cắt mép của rail trái) có cờ ✂ ở góc thumbnail. Cũng khi còn sửa được: kéo-thả thumbnail (vạch báo chỗ thả), menu "Đưa lên đầu / Lên 1 /
 * Xuống 1 / Đưa xuống cuối" hoặc Alt+↑/↓ trên thumbnail đang focus để đổi thứ tự ghép. Đang cắt trang → đầu cột hiện
 * bước + đếm ("Đang tải ảnh 3/10"), ảnh được ghép có viền "đang xử lý" và cờ Đã tải / Đang tải / Chờ / Đang xử lý.
 */
import { memo, useEffect, useRef, useState } from "react";
import { useT } from "../../i18n/t.ts";
import { useTouch } from "../editor/use-media.ts";
import { ContextMenu, isMenuKey, type MenuAt, type MenuItem, menuAtElement } from "./context-menu.tsx";
import {
  type IngestView,
  ingestTag,
  moveItem,
  type SourceItem,
  sourceCounts,
  sourceLabel,
} from "./source-rail-model.ts";
import { useTapGuard } from "./tap-guard.ts";
import { ThumbFlagBadge, type ThumbFlagTone } from "./thumb-flag.tsx";
import { MoreIcon, TrashIcon, UndoIcon } from "./tool-icons.tsx";

const FLAG_GLYPH: Record<string, { glyph: string; tone: ThumbFlagTone }> = {
  danger: { glyph: "×", tone: "danger" },
  warn: { glyph: "!", tone: "warn" },
  busy: { glyph: "…", tone: "busy" },
  idle: { glyph: "…", tone: "idle" },
  ok: { glyph: "✓", tone: "ok" },
  trim: { glyph: "✂", tone: "idle" },
};

export const SourceRail = memo(function SourceRail(props: {
  items: SourceItem[];
  activeId: string | null;
  /** Còn đổi được bộ ảnh (chưa bấm "Dịch chương", hoặc cắt trang lỗi). */
  editable: boolean;
  /** Đang cắt trang (bước + đếm + tiến độ job); undefined = không chạy. */
  ingest?: IngestView;
  onPick(id: string): void;
  onSkip(it: SourceItem, skip: "user" | null): void;
  /** Đưa ảnh `id` tới vị trí `to` (0-based). */
  onMove(id: string, to: number): void;
}) {
  const { t, tp } = useT();
  const touch = useTouch();
  const guard = useTapGuard(touch);
  const { total, skipped } = sourceCounts(props.items);
  const ingest = props.ingest;
  // Vị trí trong các ảnh không bỏ qua = thứ tự worker tải khi cắt trang.
  const activeIndex = new Map(props.items.filter((it) => !it.skip).map((it, i) => [it.id, i]));
  const listRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ item: SourceItem; at: MenuAt; anchor: HTMLElement } | null>(null);

  /** Ảnh đang kéo + khe thả (0..số ảnh): vạch hiện ở khe đó. */
  const [drag, setDrag] = useState<{ id: string; gap: number | null } | null>(null);
  /** Ảnh vừa đổi chỗ bằng phím / menu: DOM bị dời nên trả focus lại sau khi rail vẽ xong. */
  const refocus = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: props.items chỉ dùng để chạy lại sau khi rail đổi thứ tự
  useEffect(() => {
    if (!refocus.current) return;
    listRef.current?.querySelector<HTMLElement>(`[data-source="${refocus.current}"] .cw-thumb`)?.focus();
    refocus.current = null;
  }, [props.items]);

  const last = props.items.length - 1;
  const moveTo = (id: string, to: number) => {
    // Không đổi chỗ thật (đầu/cuối danh sách) → không đặt refocus, tránh kéo focus về ảnh cũ ở lần vẽ lại sau.
    if (
      moveItem(
        props.items,
        props.items.findIndex((x) => x.id === id),
        to,
      ) === props.items
    )
      return;
    refocus.current = id;
    props.onMove(id, to);
  };
  /** Mục menu đổi chỗ của ảnh `id` (vô hiệu khi đã ở đầu / cuối). */
  const moveItems = (id: string): MenuItem[] => {
    const i = props.items.findIndex((x) => x.id === id);
    const at = (label: string, to: number): MenuItem => {
      const target = Math.max(0, Math.min(last, to));
      return { label, disabled: i < 0 || i === target, run: () => moveTo(id, target) };
    };
    return [
      at(t("chapter.sourceRail.moveFirst"), 0),
      at(t("chapter.sourceRail.moveUp"), i - 1),
      at(t("chapter.sourceRail.moveDown"), i + 1),
      at(t("chapter.sourceRail.moveLast"), last),
    ];
  };

  // Ảnh đang xem đổi (←/→, nút ‹ ›) → đưa vào tầm nhìn của cột.
  useEffect(() => {
    if (!props.activeId) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-source="${props.activeId}"]`);
    // `inline`: dải trang cuộn ngang trên điện thoại.
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [props.activeId]);

  return (
    <aside className="cw-thumbs" aria-label={t("chapter.sourceRail.list")}>
      <div className="cw-thumbs-head">
        <span>
          {skipped > 0
            ? tp("chapter.sourceRail.countSkipped", total, { skipped })
            : tp("chapter.sourceRail.count", total)}
        </span>
        {ingest && (
          <>
            <span className="cw-thumbs-busy" role="status">
              {ingest.label}
            </span>
            <span className="cw-thumb-bar" data-wait={ingest.progress === null || undefined} aria-hidden="true">
              <span className="cw-thumb-bar-fill" style={{ width: `${Math.round((ingest.progress ?? 1) * 100)}%` }} />
            </span>
          </>
        )}
      </div>
      <div className="cw-thumbs-list" ref={listRef}>
        {props.items.map((it) => {
          const on = it.id === props.activeId;
          const at = activeIndex.get(it.id);
          const tag = ingest && at !== undefined ? ingestTag(at, ingest) : sourceLabel(it);
          const openMenu = (at: MenuAt, anchor: HTMLElement) => {
            if (props.editable) setMenu({ item: it, at, anchor });
          };
          const flag = tag ? FLAG_GLYPH[tag.tone] : undefined;
          const i = props.items.indexOf(it);
          const drop = drag?.gap === i ? "before" : drag?.gap === last + 1 && i === last ? "after" : undefined;
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: kéo-thả chỉ là đường tắt cho chuột; bàn phím dùng Alt+↑/↓ và menu
            <div
              key={it.id}
              className="cw-thumb-item"
              data-source={it.id}
              data-dragging={drag?.id === it.id || undefined}
              data-drop={drop}
              draggable={props.editable}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", it.id);
                setDrag({ id: it.id, gap: null });
              }}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                const r = e.currentTarget.getBoundingClientRect();
                const gap = e.clientY < r.top + r.height / 2 ? i : i + 1;
                if (gap !== drag.gap) setDrag({ ...drag, gap });
              }}
              onDrop={(e) => {
                if (!drag || drag.gap === null) return;
                e.preventDefault();
                const from = props.items.findIndex((x) => x.id === drag.id);
                // Khe nằm sau vị trí cũ → bỏ ảnh ra rồi mọi chỉ số sau nó lùi 1.
                const to = drag.gap > from ? drag.gap - 1 : drag.gap;
                setDrag(null);
                if (moveItem(props.items, from, to) !== props.items) props.onMove(drag.id, to);
              }}
              onDragEnd={() => setDrag(null)}
            >
              <button
                type="button"
                className="cw-thumb"
                data-tone={it.skip ? "hidden" : ingest ? "busy" : tag?.tone}
                aria-current={on ? "page" : undefined}
                aria-label={
                  tag
                    ? t("chapter.sourceRail.imageTagged", { n: it.n, tag: tag.label })
                    : t("chapter.sourceRail.image", { n: it.n })
                }
                title={
                  [
                    tag?.label,
                    props.editable
                      ? t(it.skip ? "chapter.sourceRail.dragHintRestore" : "chapter.sourceRail.dragHintDelete")
                      : null,
                  ]
                    .filter(Boolean)
                    .join("\n") || undefined
                }
                onClick={() => props.onPick(it.id)}
                onContextMenu={(e) => {
                  if (!props.editable) return;
                  e.preventDefault();
                  openMenu({ x: e.clientX, y: e.clientY }, e.currentTarget);
                }}
                onKeyDown={(e) => {
                  if (!props.editable) return;
                  if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                    e.preventDefault();
                    moveTo(it.id, i + (e.key === "ArrowUp" ? -1 : 1));
                    return;
                  }
                  if (!isMenuKey(e)) return;
                  e.preventDefault();
                  openMenu(menuAtElement(e.currentTarget), e.currentTarget);
                }}
              >
                <img className="cw-thumb-img" src={it.url} alt="" loading="lazy" decoding="async" />
                <span className="cw-thumb-num" aria-hidden="true">
                  {it.n}
                </span>
              </button>
              {props.editable && !touch && (
                <button
                  type="button"
                  className="cw-thumb-act"
                  data-danger={!it.skip || undefined}
                  aria-label={t(it.skip ? "chapter.sourceRail.restoreN" : "chapter.sourceRail.deleteN", { n: it.n })}
                  title={t(it.skip ? "chapter.sourceRail.restore" : "chapter.sourceRail.deleteTitle")}
                  onClick={() => props.onSkip(it, it.skip ? null : "user")}
                >
                  {it.skip ? <UndoIcon size={14} /> : <TrashIcon size={14} />}
                </button>
              )}
              {props.editable && touch && on && (
                <button
                  ref={guard.ref}
                  type="button"
                  className="cw-thumb-act"
                  data-always
                  aria-label={t("chapter.sourceRail.actionsAria", { n: it.n })}
                  aria-haspopup="menu"
                  aria-expanded={menu?.item.id === it.id}
                  onClick={(e) => {
                    // Chạm đúp vào ảnh nhỏ bên phải ảnh đang mở: lần chạm sau rơi vào ⋯ vừa hiện ở đó.
                    if (guard.ignore(e)) return;
                    const anchor = e.currentTarget;
                    // Bấm lại nút khi menu của nó đang mở = đóng.
                    setMenu((m) => (m?.anchor === anchor ? null : { item: it, at: menuAtElement(anchor), anchor }));
                  }}
                >
                  <MoreIcon size={16} />
                </button>
              )}
              {tag && flag && <ThumbFlagBadge glyph={flag.glyph} tone={flag.tone} text={tag.label} />}
            </div>
          );
        })}
      </div>
      {menu && (
        <ContextMenu
          at={menu.at}
          anchor={menu.anchor}
          keepClear={touch ? menu.anchor.closest<HTMLElement>(".cw-thumbs") : null}
          label={t("chapter.sourceRail.image", { n: menu.item.n })}
          items={[
            ...moveItems(menu.item.id),
            menu.item.skip
              ? {
                  label: t("chapter.sourceRail.restoreN", { n: menu.item.n }),
                  run: () => props.onSkip(menu.item, null),
                }
              : {
                  label: t("chapter.sourceRail.deleteN", { n: menu.item.n }),
                  danger: true,
                  title: t("chapter.sourceRail.skipTitle"),
                  run: () => props.onSkip(menu.item, "user"),
                },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </aside>
  );
});
