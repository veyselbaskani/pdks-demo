import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/lib/auth";
import { kayitEkle, yedekAl } from "@/lib/db";

export async function GET() {
  const k = await mevcutKullanici();
  if (!k || k.rol !== "yonetici") return NextResponse.json({ hata: "Yetkisiz" }, { status: 403 });
  const gecici = path.join(os.tmpdir(), `pdks-yedek-${Date.now()}.db`);
  let veri: Buffer<ArrayBuffer>;
  try {
    await yedekAl(gecici);
    veri = fs.readFileSync(gecici);
  } catch (e) {
    console.error("Yedek alınamadı:", e);
    return new Response("Yedek alınamadı, dosya inmedi. Verileriniz değişmedi; sunucunun diskinde yer olduğunu kontrol edip yeniden deneyin.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  } finally {
    fs.rmSync(gecici, { force: true });
  }
  kayitEkle("Yedek indirildi", null, k.id);
  const ad = `pdks-yedek-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.db`;
  return new NextResponse(veri, {
    headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${ad}"` },
  });
}
