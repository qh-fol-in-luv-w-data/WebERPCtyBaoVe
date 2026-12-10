import { averageHash } from "@/lib/domain/photo-hash";

export interface CapturedPhoto { dataUrl: string; aHash: string; takenAt: number }

/** Chụp một khung hình: JPEG rộng 960px, dải đóng dấu (mã điểm + giờ thiết bị) ở cuối ảnh; aHash tính trên khung gốc */
export function capturePhoto(video: HTMLVideoElement, watermark: string): CapturedPhoto {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const w = 960;
  const h = Math.round((w * vh) / vw);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.drawImage(video, 0, 0, w, h);
  const bar = 40;
  g.fillStyle = "rgba(0, 0, 0, 0.6)";
  g.fillRect(0, h - bar, w, bar);
  g.fillStyle = "#ffffff";
  g.font = "600 22px system-ui, sans-serif";
  g.textBaseline = "middle";
  g.fillText(watermark, 14, h - bar / 2);

  const small = document.createElement("canvas");
  small.width = 8;
  small.height = 8;
  const sg = small.getContext("2d", { willReadFrequently: true })!;
  sg.drawImage(video, 0, 0, 8, 8);
  const px = sg.getImageData(0, 0, 8, 8).data;
  const gray = Array.from({ length: 64 }, (_, i) => Math.round(0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!));
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.75), aHash: averageHash(gray), takenAt: Date.now() };
}
