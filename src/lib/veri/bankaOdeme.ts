import "server-only";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { bankaDosyasiOku, eslesmeAnahtari, eslestir, type BankaDosyasi, type EslesmeNedeni, type EslesmePersoneli, type Hucre } from "@/lib/pdks/bankaBordrosu";
import { ayinGunleri, bugun } from "@/lib/pdks/zaman";
import { kilitliMi } from "./kilit";
import { kartGoster } from "./personel";
import { donemler } from "./tanimlar";

/** Excel hücresinin görünen değeri (formülün sonucu, zengin metin, tarih) */
function hucreDegeri(v: ExcelJS.CellValue): Hucre {
  if (v == null) return null;
  if (typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v) return hucreDegeri(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((p) => p.text).join("");
    if ("text" in v) return String(v.text);
  }
  return null;
}

/** .xlsx dosyasını okur; tutar sütunu bulunan ilk sayfayı alır */
export async function bankaExceliOku(dosya: ArrayBuffer): Promise<BankaDosyasi> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(dosya);
  } catch {
    throw new Error("Dosya okunamadı. Mali müşavirden gelen .xlsx dosyasını ya da programın şablonunu seçin (.xls eski biçimi okunmaz; Excel'de 'Farklı Kaydet → .xlsx' yapın).");
  }
  let ilkHata: unknown;
  for (const ws of wb.worksheets) {
    const izgara: Hucre[][] = [];
    ws.eachRow({ includeEmpty: true }, (r, i) => {
      const s: Hucre[] = [];
      r.eachCell({ includeEmpty: true }, (c, j) => (s[j - 1] = hucreDegeri(c.value)));
      izgara[i - 1] = s;
    });
    for (let i = 0; i < izgara.length; i++) izgara[i] ??= [];
    try {
      return bankaDosyasiOku(izgara, ws.name);
    } catch (e) {
      ilkHata ??= e;
    }
  }
  throw ilkHata instanceof Error ? ilkHata : new Error("Dosyada okunabilir sayfa yok.");
}

interface PersonelKaydi {
  id: number;
  kart_no: string;
  ad: string;
  soyad: string;
  tc_kimlik: string | null;
  isten_cikis: string | null;
  grup: number | null;
}

function personeller(): PersonelKaydi[] {
  return db().prepare(`SELECT id, kart_no, ad, soyad, tc_kimlik, isten_cikis, grup FROM personel ORDER BY ad, soyad`).all() as PersonelKaydi[];
}

/** Personelin o ayki bordro dönemi: grubunun dönemi, yoksa herhangi bir dönem, o da yoksa takvim ayı */
function personelDonemi(grup: number | null, ay: string): { bas: string; son: string } {
  const orta = `${ay}-15`;
  const dl = donemler().filter((d) => d.baslangic <= orta && orta <= d.bitis);
  const d = dl.find((x) => x.grup === grup) ?? dl[0];
  return d ? { bas: d.baslangic, son: d.bitis } : { bas: `${ay}-01`, son: ayinGunleri(ay).at(-1)! };
}

export interface OnizlemeSatiri {
  satirNo: number;
  ad: string;
  tckn: string | null;
  net: number;
  anahtar: string;
  personelId: number | null;
  neden: EslesmeNedeni | null;
}

export interface BankaOnizleme {
  ay: string | null;
  dosyaAdi: string;
  satirlar: OnizlemeSatiri[];
  uyarilar: string[];
  personeller: { id: number; ad: string; aktif: boolean }[];
}

export async function bankaOnizle(dosya: File): Promise<BankaOnizleme> {
  const d = await bankaExceliOku(await dosya.arrayBuffer());
  const pl = personeller();
  const bgn = bugun();
  const ep: EslesmePersoneli[] = pl.map((p) => ({ id: p.id, kart: p.kart_no, ad: p.ad, soyad: p.soyad ?? "", tckn: p.tc_kimlik?.replace(/\D/g, "") || null, aktif: !p.isten_cikis || p.isten_cikis > bgn }));
  const hatirlanan = new Map((db().prepare(`SELECT anahtar, personel_id FROM banka_eslesme`).all() as { anahtar: string; personel_id: number }[]).map((r) => [r.anahtar, r.personel_id]));
  const es = eslestir(d.satirlar, ep, hatirlanan);
  return {
    ay: d.ay,
    dosyaAdi: dosya.name,
    uyarilar: d.uyarilar,
    satirlar: d.satirlar.map((s, i) => ({ satirNo: s.satirNo, ad: s.ad, tckn: s.tckn, net: s.net, anahtar: eslesmeAnahtari(s), ...es[i] })),
    personeller: ep.map((p) => ({ id: p.id, ad: `${kartGoster(p.kart)} ${p.ad} ${p.soyad}`.trim(), aktif: p.aktif })),
  };
}

export interface KaydedilecekSatir {
  personelId: number;
  net: number;
  anahtar: string;
}

/**
 * Bankaya yatan tutarları personelin o ayki dönemine yazar. Aynı ay yeniden aktarılırsa o dönemlerdeki önceki
 * banka tutarları silinip dosyadakiler yazılır (dosya esastır). Elle girilen maaş/mesai ödemelerine dokunulmaz.
 * Seçilen eşleşmeler hatırlanır.
 */
export function bankaKaydet(ay: string, satirlar: KaydedilecekSatir[]): { personel: number; toplam: number } {
  if (!/^\d{4}-\d{2}$/.test(ay)) throw new Error("Ay seçin.");
  if (!satirlar.length) throw new Error("Kaydedilecek satır yok: en az bir satırı bir personelle eşleştirin.");
  const ids = new Set<number>();
  for (const s of satirlar) {
    if (ids.has(s.personelId)) throw new Error("Aynı personel iki satırda seçilmiş. Her personeli bir kez seçin.");
    ids.add(s.personelId);
  }
  const pl = new Map(personeller().map((p) => [p.id, p]));
  const d = db();
  const yaz = d.transaction(() => {
    const donemler = new Map<string, { bas: string; son: string }>();
    const hedef = satirlar.map((s) => {
      const p = pl.get(s.personelId);
      if (!p) throw new Error("Seçilen personel bulunamadı; sayfayı yenileyip yeniden deneyin.");
      const dn = personelDonemi(p.grup, ay);
      if (kilitliMi(dn.bas) || kilitliMi(dn.son)) throw new Error(`${ay.slice(5)}/${ay.slice(0, 4)} dönemi kapatılmış; banka tutarları değiştirilemez. Önce Dönem Devir İşlemi'nden dönemi açın.`);
      donemler.set(`${dn.bas}|${dn.son}`, dn);
      return { ...s, ...dn };
    });
    for (const dn of donemler.values()) d.prepare(`UPDATE odeme SET banka_odenen = 0, banka_tarihi = NULL WHERE baslangic = ? AND bitis = ?`).run(dn.bas, dn.son);
    const tarih = bugun();
    for (const h of hedef) {
      const g = d.prepare(`UPDATE odeme SET banka_odenen = ?, banka_tarihi = ? WHERE personel_id = ? AND baslangic = ? AND bitis = ?`).run(h.net, tarih, h.personelId, h.bas, h.son);
      if (!g.changes) d.prepare(`INSERT INTO odeme (personel_id, baslangic, bitis, banka_odenen, banka_tarihi) VALUES (?,?,?,?,?)`).run(h.personelId, h.bas, h.son, h.net, tarih);
      d.prepare(`INSERT INTO banka_eslesme (anahtar, personel_id) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET personel_id = excluded.personel_id`).run(h.anahtar, h.personelId);
    }
  });
  yaz();
  return { personel: satirlar.length, toplam: satirlar.reduce((a, s) => a + s.net, 0) };
}

export interface BankaKaydi {
  personelId: number;
  ad: string;
  bas: string;
  son: string;
  net: number;
  tarih: string | null;
}

/** O aya düşen dönemlerde kayıtlı banka tutarları */
export function bankaKayitlari(ay: string): BankaKaydi[] {
  const orta = `${ay}-15`;
  return (
    db()
      .prepare(
        `SELECT o.personel_id personelId, p.kart_no kart, p.ad, p.soyad, o.baslangic bas, o.bitis son, o.banka_odenen net, o.banka_tarihi tarih
           FROM odeme o JOIN personel p ON p.id = o.personel_id
          WHERE o.banka_odenen <> 0 AND o.baslangic <= ? AND o.bitis >= ?
          ORDER BY p.ad, p.soyad`,
      )
      .all(orta, orta) as (BankaKaydi & { kart: string; soyad: string })[]
  ).map((r) => ({ ...r, ad: `${kartGoster(r.kart)} ${r.ad} ${r.soyad ?? ""}`.trim() }));
}

/** O ayın banka tutarlarını siler (yanlış dosya yüklendiyse) */
export function bankaSil(ay: string): number {
  const orta = `${ay}-15`;
  const l = bankaKayitlari(ay);
  if (l.some((r) => kilitliMi(r.bas) || kilitliMi(r.son))) throw new Error("Bu dönem kapatılmış; banka tutarları silinemez.");
  return db().prepare(`UPDATE odeme SET banka_odenen = 0, banka_tarihi = NULL WHERE banka_odenen <> 0 AND baslangic <= ? AND bitis >= ?`).run(orta, orta).changes;
}

/** Şablon için çalışan personel listesi */
export function sablonPersoneli(): { ad: string; tckn: string; kart: string }[] {
  const bgn = bugun();
  return personeller()
    .filter((p) => !p.isten_cikis || p.isten_cikis > bgn)
    .map((p) => ({ ad: `${p.ad} ${p.soyad ?? ""}`.trim(), tckn: p.tc_kimlik ?? "", kart: kartGoster(p.kart_no) }));
}
