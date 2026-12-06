import type { Metadata } from "next";
import "./yazi-tipleri.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Personel Devam Kontrol Sistemi",
  description: "Personel devam kontrol, puantaj ve bordro",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
