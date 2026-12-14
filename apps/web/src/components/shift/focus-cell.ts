/** Cuộn tới ô lịch và đưa focus vào ô; trả false khi ô không có trên màn (đang xem dạng danh sách) */
export function focusCell(id: string): boolean {
  const cell = document.getElementById(id);
  if (!cell) return false;
  cell.scrollIntoView({ block: "center", inline: "center" });
  cell.focus({ preventScroll: true });
  return true;
}
