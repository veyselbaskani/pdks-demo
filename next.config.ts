import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tüm sayfalar oturuma ve canlı veritabanına bağlı; istek anında üretilir.
  cacheComponents: false,
  serverExternalPackages: ["better-sqlite3", "exceljs"],
  // Demo sürümü herkese açık olduğu için yüklenebilecek dosya boyutu küçük tutulur (personel resmi, bordro Excel'i, okuma dosyası).
  experimental: { serverActions: { bodySizeLimit: "4mb" }, proxyClientMaxBodySize: "4mb" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
