/**
 * Lớp chữ của page đang sửa (đặt tại `offset` trên strip chương; `viewport` là toạ độ trong page): box trong vùng
 * nhìn (± lề) + Transformer cho box đang chọn. Kéo/đổi khung ghi vào store khi thả
 * (1 bước undo mỗi thao tác); kích thước mới = khung × scale của Transformer, rồi trả scale về 1. Ngón thứ hai chạm
 * giữa chừng (chụm) = huỷ, khối về khung cũ, không ghi gì (`cancel-box-gesture.ts`).
 */
import type { TextBox } from "@mtl/shared";
import type Konva from "konva";
import { useCallback, useEffect, useRef } from "react";
import { Group, Layer, Transformer } from "react-konva";
import { moveBox, resizeBox } from "../actions.ts";
import type { FontKit } from "../fonts.ts";
import { editorStore, useEditor } from "../store.ts";
import { COARSE_QUERY, useMedia, usePhone } from "../use-media.ts";
import { boxGestureCancelling, cancelBoxGestures, duringPinch } from "./cancel-box-gesture.ts";
import { SELECT_STROKE } from "./colors.ts";
import { TextBoxNode } from "./TextBoxNode.tsx";

const MARGIN = 600;
const NO_BOXES: TextBox[] = [];

/** Box giao vùng nhìn theo trục y (box xoay: dùng đường chéo làm bán kính). */
export function boxInView(b: TextBox, top: number, bottom: number) {
  const r = Math.hypot(b.w, b.h) / 2;
  const cy = b.y + b.h / 2;
  return cy + r >= top - MARGIN && cy - r <= bottom + MARGIN;
}

export function TextLayer({
  kit,
  viewport,
  offset = 0,
}: {
  kit: FontKit;
  viewport: { y: number; h: number };
  offset?: number;
}) {
  const boxes = useEditor((s) => s.doc?.text_boxes ?? NO_BOXES);
  const selection = useEditor((s) => s.selection);
  const tool = useEditor((s) => s.tool);
  const readOnly = useEditor((s) => s.readOnly);
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const editable = tool === "select" && !readOnly;
  // Ngón tay: tay nắm đổi cỡ / xoay to hơn để chạm trúng.
  const coarse = useMedia(COARSE_QUERY);
  const phone = usePhone();
  const touch = coarse || phone;

  const visible = boxes.filter((b) => b.id === selection || boxInView(b, viewport.y, viewport.y + viewport.h));

  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node =
      selection && editable ? layerRef.current?.findOne<Konva.Group>((n: Konva.Node) => n.id() === selection) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  });

  const onSelect = useCallback((id: string) => {
    const s = editorStore.getState();
    if (s.tool === "select") s.select(id);
  }, []);
  const onDragEnd = useCallback((id: string, x: number, y: number) => {
    editorStore.getState().apply(moveBox(id, Math.round(x * 100) / 100, Math.round(y * 100) / 100));
  }, []);
  const onEdit = useCallback((id: string) => {
    const s = editorStore.getState();
    if (s.readOnly) return;
    // Lần bấm đầu của nhấp đúp đã chọn khối: chọn lại lần nữa bị tính là "bấm lại khối đang chọn" và mở panel khối đè
    // lên ô sửa chữ.
    if (s.selection !== id) s.select(id);
    s.setEditing(id);
  }, []);

  /** Khung khối lúc bắt đầu đổi cỡ / xoay: ngón thứ hai chạm (chụm) thì trả khối về đúng khung này. */
  const transformFrom = useRef<Konva.NodeConfig | null>(null);
  const onTransformStart = (e: Konva.KonvaEventObject<Event>) => {
    const tr = trRef.current;
    const n = tr?.nodes()[0];
    transformFrom.current = n
      ? {
          x: n.x(),
          y: n.y(),
          scaleX: n.scaleX(),
          scaleY: n.scaleY(),
          rotation: n.rotation(),
          skewX: n.skewX(),
          skewY: n.skewY(),
        }
      : null;
    // Ngón chạm tay nắm khi đã có ngón khác trên canvas (đang chụm): không đổi cỡ.
    const stage = tr?.getStage();
    if (stage && duringPinch(e.evt)) cancelBoxGestures(stage);
  };
  const onTransformEnd = () => {
    const s = editorStore.getState();
    const node = trRef.current?.nodes()[0];
    if (boxGestureCancelling()) {
      if (node && transformFrom.current) node.setAttrs(transformFrom.current);
      trRef.current?.forceUpdate();
      return;
    }
    const box = s.doc?.text_boxes.find((b) => b.id === s.selection);
    if (!node || !box || !s.layout) return;
    const w = Math.max(8, box.w * node.scaleX());
    const h = Math.max(8, box.h * node.scaleY());
    node.scale({ x: 1, y: 1 });
    const r2 = (v: number) => Math.round(v * 100) / 100;
    s.apply(
      resizeBox(
        box.id,
        { x: r2(node.x() - w / 2), y: r2(node.y() - h / 2), w: r2(w), h: r2(h), rotation: r2(node.rotation()) },
        s.layout,
      ),
    );
  };

  return (
    <Layer ref={layerRef}>
      <Group y={offset}>
        {visible.map((b) => (
          <TextBoxNode
            key={b.id}
            box={b}
            kit={kit}
            draggable={editable}
            selected={b.id === selection}
            onSelect={onSelect}
            onDragEnd={onDragEnd}
            onEdit={onEdit}
          />
        ))}
      </Group>
      <Transformer
        ref={trRef}
        rotateEnabled
        // Núm xoay gần khung → thanh thao tác nổi phía trên khối (block-toolbar.tsx) không che núm.
        rotateAnchorOffset={touch ? 32 : 20}
        keepRatio={false}
        ignoreStroke
        borderStroke={SELECT_STROKE}
        anchorStroke={SELECT_STROKE}
        anchorSize={touch ? 20 : 8}
        rotationSnaps={[0, 90, 180, 270]}
        boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)}
        onTransformStart={onTransformStart}
        onTransformEnd={onTransformEnd}
      />
    </Layer>
  );
}
