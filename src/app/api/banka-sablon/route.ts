import ExcelJS from "exceljs";
import { mevcutKullanici } from "@/lib/auth";
import { ayAdi, buAy } from "@/lib/pdks/zaman";
import { sablonPersoneli } from "@/lib/veri/bankaOdeme";
import { firmaAdi } from "@/lib/veri/tanimlar";

/**
 * Banka maaşı aktarım şablonu: mali müşavir bordrosu olmayan işletmeler (ya da müşavire gönderilecek liste) için.
 * Çalışan personel ad, TCKN ve kart no ile doldurulmuş gelir; yalnız "N.Ödenen" sütunu doldurulur.
 */
export async function GET() {
  if (!(await mevcutKullanici())) return new Response("Oturum açın.", { status: 401 });
  const wb = new ExcelJS.Workbook();
  wb.creator = "PDKS";
  const ws = wb.addWorksheet("Banka Maaşları");
  ws.columns = [{ width: 6 }, { width: 32 }, { width: 15 }, { width: 10 }, { width: 16 }];
  ws.addRow(["Kurum Adı", firmaAdi()]).font = { size: 10 };
  const ayS = ws.addRow(["Ay / Yıl", ayAdi(buAy()).toLocaleUpperCase("tr-TR").replace(" ", " / ")]);
  ayS.getCell(2).font = { bold: true };
  ws.addRow(["Not: Ay / Yıl hücresini bordronun ayına göre değiştirin (ay adı / yıl). Yalnız N.Ödenen sütununu doldurun; boş bırakılan satırlar aktarılmaz."]).font = { size: 9, italic: true, color: { argb: "FF5E6878" } };
  ws.addRow([]);
  const bas = ws.addRow(["#", "Adı Soyadı", "TCKN", "Kart No", "N.Ödenen"]);
  bas.font = { bold: true };
  bas.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEEAFB" } };
    c.border = { bottom: { style: "thin" } };
  });
  ws.views = [{ state: "frozen", ySplit: bas.number }];
  sablonPersoneli().forEach((p, i) => {
    const r = ws.addRow([i + 1, p.ad, p.tckn, p.kart, null]);
    r.getCell(3).numFmt = "@";
    r.getCell(4).numFmt = "@";
    r.getCell(5).numFmt = "#,##0.00";
  });
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="banka-maas-sablonu.xlsx"; filename*=UTF-8''${encodeURIComponent("banka-maaş-şablonu.xlsx")}`,
    },
  });
}
