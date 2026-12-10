import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WebERP Bảo vệ", template: "%s · WebERP Bảo vệ" },
  description: "Hệ thống quản lý công ty dịch vụ bảo vệ (bản demo, dữ liệu giả)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
