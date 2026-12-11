import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** `text-title`, `text-group` là @utility cỡ chữ trong globals.css. Khai báo vào nhóm cỡ chữ,
 *  nếu không tailwind-merge coi là màu chữ và xóa khi ghép với `text-<màu>`. */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["title", "group"] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
