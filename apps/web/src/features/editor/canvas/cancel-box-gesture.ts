/**
 * Ngón thứ hai chạm canvas (chuyển sang chụm zoom): bỏ việc kéo / đổi cỡ khối mà ngón đầu đang làm dở. Khối về chỗ cũ,
 * không ghi lịch sử, không tự lưu. Konva bắn `dragend` / `transformend` ngay trong `stopDrag()` / `stopTransform()`;
 * handler của chúng hỏi `boxGestureCancelling()` để biết lần kết thúc đó là huỷ chứ không phải thả tay.
 */
import type Konva from "konva";

let cancelling = false;

export const boxGestureCancelling = () => cancelling;

/**
 * Sự kiện chạm xảy ra khi đã có ngón khác trên canvas (`targetTouches`: chỉ ngón đặt trên cùng phần tử, không tính ngón
 * tì lên thanh công cụ) — ngón này thuộc cử chỉ chụm, không chọn / kéo / đổi cỡ khối.
 */
export const duringPinch = (evt: Event | undefined) =>
  typeof TouchEvent !== "undefined" && evt instanceof TouchEvent && evt.targetTouches.length > 1;

export function cancelBoxGestures(stage: Konva.Stage) {
  cancelling = true;
  try {
    for (const tr of stage.find<Konva.Transformer>("Transformer")) tr.stopTransform();
    // Dừng cả khối mới "sẵn sàng kéo" (ngón chưa di quá `Konva.dragDistance`): để lại thì nó bắt đầu kéo khi hai ngón di,
    // và lúc khối đang kéo Konva bỏ mọi pointermove của Stage nên canvas không chụm được.
    for (const n of stage.find(".text-box")) n.stopDrag();
  } finally {
    cancelling = false;
  }
}
