import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { mevcutKullanici } from "@/lib/auth";
import { RAPORLAR } from "@/lib/raporlar";
import { firmaAdi } from "@/lib/veri/tanimlar";

/** Ekrandaki raporu aynı süzgeçlerle Excel dosyası olarak verir (DigiAccess "Aktar / Transfer") */
export async function GET(req: NextRequest) {
  try {
    return await excelUret(req);
  } catch (e) {
    console.error("Excel oluşturulamadı:", e);
    return new Response("Excel dosyası oluşturulamadı. Verileriniz değişmedi; bu sekmeyi kapatıp yeniden deneyin.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function excelUret(req: NextRequest) {
  const k = await mevcutKullanici();
  if (!k) return new Response("Oturum açın.", { status: 401 });
  const q = req.nextUrl.searchParams;
  const ad = q.get("rapor") ?? "";
  const uret = RAPORLAR[ad];
  if (!uret) return new Response("Bilinmeyen rapor.", { status: 404 });
  const sp: Record<string, string | string[]> = {};
  for (const k of new Set(q.keys())) {
    const v = q.getAll(k);
    sp[k] = v.length > 1 ? v : v[0];
  }
  const r = uret(sp);
  const g = r.grupSutunu;
  const sutunlar = r.sutunlar.filter((_, i) => i !== g);
  const kes = (s: (string | number | null)[]) => s.filter((_, i) => i !== g);

  const wb = new ExcelJS.Workbook();
  wb.creator = "PDKS";
  const ws = wb.addWorksheet(r.baslik.slice(0, 31).replace(/[\\/?*[\]:]/g, " "));
  ws.addRow([firmaAdi()]).font = { size: 9 };
  ws.addRow([r.baslik]).font = { bold: true, size: 13 };
  if (r.altBaslik) ws.addRow([r.altBaslik]).font = { size: 9 };
  ws.addRow([]);
  const bas = ws.addRow(sutunlar.map((s) => s.ad));
  bas.font = { bold: true };
  bas.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    c.border = { bottom: { style: "thin" } };
  });
  ws.views = [{ state: "frozen", ySplit: bas.number }];

  // Sağa yaslı sütunlardaki "1.234,56" ve "12:30" değerleri Excel'de sayı olarak kalsın
  const sayiya = (v: string | number | null, sag?: boolean): string | number | null => {
    if (!sag || typeof v !== "string" || !v) return v;
    if (/^-?[\d.]+,\d+$/.test(v)) return Number(v.replace(/\./g, "").replace(",", "."));
    if (/^-?\d+$/.test(v)) return Number(v);
    return v;
  };
  let onceki: unknown;
  for (const s of r.satirlar) {
    if (g !== undefined && s[g] !== onceki) {
      onceki = s[g];
      const gr = ws.addRow([s[g]]);
      gr.font = { bold: true };
      gr.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
    }
    const satir = kes(s);
    ws.addRow(satir.map((v, i) => sayiya(v, sutunlar[i]?.sag)));
  }
  if (r.toplam) {
    const t = kes(r.toplam);
    const tr = ws.addRow(t.map((v, i) => sayiya(v, sutunlar[i]?.sag)));
    tr.font = { bold: true };
    tr.eachCell((c) => (c.border = { top: { style: "thin" } }));
  }
  if (r.dipnot) ws.addRow([r.dipnot]).font = { italic: true, size: 9 };
  sutunlar.forEach((s, i) => {
    const c = ws.getColumn(i + 1);
    let en = s.ad.length;
    c.eachCell({ includeEmpty: false }, (h) => {
      if (Number(h.row) > bas.number) en = Math.max(en, String(h.value ?? "").length);
    });
    c.width = Math.min(Math.max(en + 2, 6), 50);
    if (s.sag) c.alignment = { horizontal: "right" };
  });

  const buf = await wb.xlsx.writeBuffer();
  const dosya = `${r.baslik.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "rapor"}.xlsx`;
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="rapor.xlsx"; filename*=UTF-8''${encodeURIComponent(dosya)}`,
    },
  });
}
