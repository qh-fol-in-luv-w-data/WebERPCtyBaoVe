import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

/** text-title, text-group là @utility cỡ chữ riêng (globals.css): tailwind-merge phải xếp vào nhóm cỡ chữ, không phải màu chữ */
describe("cn với utility chữ riêng", () => {
  it.each(["text-title", "text-group"])("%s giữ nguyên khi ghép với màu chữ", (size) => {
    expect(cn(size, "text-muted-foreground")).toBe(`${size} text-muted-foreground`);
    expect(cn("text-foreground", size)).toBe(`text-foreground ${size}`);
  });
  it("cn(\"text-group\", \"text-muted-foreground\") giữ cả hai class", () => {
    expect(cn("text-group", "text-muted-foreground").split(" ").sort()).toEqual(["text-group", "text-muted-foreground"]);
  });
  it("vẫn gộp cỡ chữ trùng nhóm: cỡ sau thắng", () => {
    expect(cn("text-group", "text-sm")).toBe("text-sm");
    expect(cn("text-lg", "text-title")).toBe("text-title");
  });
  it("vẫn gộp màu chữ như cũ", () => {
    expect(cn("text-foreground", "text-muted-foreground")).toBe("text-muted-foreground");
  });
});
