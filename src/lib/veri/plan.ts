import "server-only";
import { db } from "@/lib/db";
import { gunEkle, haftaGunu } from "@/lib/pdks/zaman";

/** Haftanın günleri 1 = Pazartesi … 7 = Pazar → tablo kodu (boş = atanmaz) */
export type HaftalikAtama = Partial<Record<1 | 2 | 3 | 4 | 5 | 6 | 7, number | null>>;

function aralik(bas: string, son: string): string[] {
  if (son < bas) throw new Error("Bitiş tarihi başlangıçtan önce olamaz.");
  const l: string[] = [];
  for (let t = bas; t <= son; t = gunEkle(t, 1)) l.push(t);
  if (l.length > 3700) throw new Error("En fazla 10 yıllık plan aktarılabilir.");
  return l;
}

/** Yıllık plan: tarih aralığında haftanın günlerine göre mesai tablosu atar (DigiAccess "Çalışma Planı → Aktar") */
export function mesaiPlaniAktar(grup: number, altGrup: number, bas: string, son: string, a: HaftalikAtama): number {
  const d = db();
  let n = 0;
  d.transaction(() => {
    for (const t of aralik(bas, son)) {
      const kod = a[haftaGunu(t)];
      if (kod === undefined) continue;
      if (kod === null) d.prepare(`DELETE FROM plan_mesai WHERE grup = ? AND alt_grup = ? AND tarih = ?`).run(grup, altGrup, t);
      else d.prepare(`INSERT OR REPLACE INTO plan_mesai (grup, alt_grup, tarih, tablo) VALUES (?, ?, ?, ?)`).run(grup, altGrup, t, kod);
      n++;
    }
  })();
  return n;
}

/** Yıllık plan: tarih aralığında haftanın günlerine göre tatil tablosu atar (DigiAccess "Tatil Tanımlamaları → Aktar") */
export function tatilPlaniAktar(grup: number, bas: string, son: string, a: HaftalikAtama): number {
  const d = db();
  let n = 0;
  d.transaction(() => {
    for (const t of aralik(bas, son)) {
      const kod = a[haftaGunu(t)];
      if (kod === undefined) continue;
      if (kod === null) d.prepare(`DELETE FROM plan_tatil WHERE grup = ? AND tarih = ?`).run(grup, t);
      else d.prepare(`INSERT OR REPLACE INTO plan_tatil (grup, tarih, tablo) VALUES (?, ?, ?)`).run(grup, t, kod);
      n++;
    }
  })();
  return n;
}

/** Tek tarihe tatil tablosu ve mesai tablosu atar (resmi tatiller için) */
export function gunPlaniAta(grup: number, altGrup: number, tarih: string, mesai: number | null, tatil: number | null) {
  const d = db();
  if (mesai) d.prepare(`INSERT OR REPLACE INTO plan_mesai (grup, alt_grup, tarih, tablo) VALUES (?, ?, ?, ?)`).run(grup, altGrup, tarih, mesai);
  if (tatil) d.prepare(`INSERT OR REPLACE INTO plan_tatil (grup, tarih, tablo) VALUES (?, ?, ?)`).run(grup, tarih, tatil);
  else d.prepare(`DELETE FROM plan_tatil WHERE grup = ? AND tarih = ?`).run(grup, tarih);
}

export interface PlanSatiri {
  tarih: string;
  tablo: number;
  ad: string;
}

export function mesaiPlani(grup: number, altGrup: number, bas: string, son: string): PlanSatiri[] {
  return db()
    .prepare(
      `SELECT p.tarih, p.tablo, t.ad FROM plan_mesai p LEFT JOIN puantaj_tablosu t ON t.kod = p.tablo
       WHERE p.grup = ? AND p.alt_grup = ? AND p.tarih BETWEEN ? AND ? ORDER BY p.tarih`,
    )
    .all(grup, altGrup, bas, son) as PlanSatiri[];
}

export function tatilPlani(grup: number, bas: string, son: string): PlanSatiri[] {
  return db()
    .prepare(
      `SELECT p.tarih, p.tablo, t.ad FROM plan_tatil p LEFT JOIN tatil_tablosu t ON t.kod = p.tablo
       WHERE p.grup = ? AND p.tarih BETWEEN ? AND ? ORDER BY p.tarih`,
    )
    .all(grup, bas, son) as PlanSatiri[];
}

export function planSil(tur: "mesai" | "tatil", grup: number, tarihler?: string[]) {
  const tablo = tur === "mesai" ? "plan_mesai" : "plan_tatil";
  if (!tarihler) db().prepare(`DELETE FROM ${tablo} WHERE grup = ?`).run(grup);
  else for (const t of tarihler) db().prepare(`DELETE FROM ${tablo} WHERE grup = ? AND tarih = ?`).run(grup, t);
}

// --- Süreli personel kaydırma

export function personelPlaniAktar(tur: "mesai" | "tatil", personelId: number, bas: string, son: string, a: HaftalikAtama): number {
  const tablo = tur === "mesai" ? "personel_plan_mesai" : "personel_plan_tatil";
  const d = db();
  let n = 0;
  d.transaction(() => {
    for (const t of aralik(bas, son)) {
      const kod = a[haftaGunu(t)];
      if (kod === undefined) continue;
      if (kod === null) d.prepare(`DELETE FROM ${tablo} WHERE personel_id = ? AND tarih = ?`).run(personelId, t);
      else d.prepare(`INSERT OR REPLACE INTO ${tablo} (personel_id, tarih, tablo) VALUES (?, ?, ?)`).run(personelId, t, kod);
      n++;
    }
  })();
  return n;
}

export function personelPlani(tur: "mesai" | "tatil", personelId: number): PlanSatiri[] {
  const tablo = tur === "mesai" ? "personel_plan_mesai" : "personel_plan_tatil";
  const ref = tur === "mesai" ? "puantaj_tablosu" : "tatil_tablosu";
  return db()
    .prepare(`SELECT p.tarih, p.tablo, t.ad FROM ${tablo} p LEFT JOIN ${ref} t ON t.kod = p.tablo WHERE p.personel_id = ? ORDER BY p.tarih DESC`)
    .all(personelId) as PlanSatiri[];
}

export function personelPlanSil(tur: "mesai" | "tatil", personelId: number, tarihler?: string[]) {
  const tablo = tur === "mesai" ? "personel_plan_mesai" : "personel_plan_tatil";
  if (!tarihler) db().prepare(`DELETE FROM ${tablo} WHERE personel_id = ?`).run(personelId);
  else for (const t of tarihler) db().prepare(`DELETE FROM ${tablo} WHERE personel_id = ? AND tarih = ?`).run(personelId, t);
}

// ---------------------------------------------------------------------------
// Yeni yılın hazırlanması (DigiAccess "Dönem Oluşturma")

const AY_ADLARI = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];

/** Bir yıldaki tarihlerde haftanın her günü için en çok kullanılan tablo; gün çoğunlukla boşsa atanmaz */
function haftalikDuzen(satirlar: { tarih: string; tablo: number }[], yil: number): HaftalikAtama {
  const say: Record<number, Map<number, number>> = {};
  for (const r of satirlar) {
    const g = haftaGunu(r.tarih);
    (say[g] ??= new Map()).set(r.tablo, (say[g].get(r.tablo) ?? 0) + 1);
  }
  const gunSayisi = (g: number) => {
    let n = 0;
    for (let t = `${yil}-01-01`; t <= `${yil}-12-31`; t = gunEkle(t, 1)) if (haftaGunu(t) === g) n++;
    return n;
  };
  const a: HaftalikAtama = {};
  for (const g of [1, 2, 3, 4, 5, 6, 7] as const) {
    const m = say[g];
    if (!m) continue;
    const [tablo, n] = [...m.entries()].sort((x, y) => y[1] - x[1])[0];
    if (n * 2 >= gunSayisi(g)) a[g] = tablo;
  }
  return a;
}

export interface YilHazirlikSonucu {
  donem: number;
  mesaiGun: number;
  tatilGun: number;
  kaynakYil: number | null;
}

/**
 * Yılın 12 aylık dönemini her çalışma grubu için açar; grubun o yıl için planı yoksa bir önceki
 * planlı yılın haftalık düzenini (hafta içi / cumartesi / pazar tabloları ve hafta tatilleri) kopyalar.
 * Var olan dönem ve planlara dokunmaz.
 */
export function yilHazirla(yil: number): YilHazirlikSonucu {
  const d = db();
  const s: YilHazirlikSonucu = { donem: 0, mesaiGun: 0, tatilGun: 0, kaynakYil: null };
  const gruplar = d.prepare(`SELECT kod, ad, alt_gruplar FROM calisma_grubu ORDER BY kod`).all() as { kod: number; ad: string; alt_gruplar: string }[];
  d.transaction(() => {
    for (const g of gruplar) {
      for (let m = 1; m <= 12; m++) {
        const bas = `${yil}-${String(m).padStart(2, "0")}-01`;
        const son = new Date(Date.UTC(yil, m, 0)).toISOString().slice(0, 10);
        if (d.prepare(`SELECT 1 FROM donem WHERE grup = ? AND baslangic = ?`).get(g.kod, bas)) continue;
        const kod = ((d.prepare(`SELECT MAX(kod) m FROM donem`).get() as { m: number | null }).m ?? 0) + 1;
        d.prepare(`INSERT INTO donem (kod, ad, grup, baslangic, bitis) VALUES (?, ?, ?, ?, ?)`).run(kod, `${yil} ${AY_ADLARI[m - 1]} - ${g.ad}`, g.kod, bas, son);
        s.donem++;
      }
      let altSayi = 1;
      try {
        altSayi = Math.max(1, (JSON.parse(g.alt_gruplar) as unknown[]).length);
      } catch {}
      const yilAraligi = (y: number) => [`${y}-01-01`, `${y}-12-31`] as const;
      for (let alt = 1; alt <= altSayi; alt++) {
        if (d.prepare(`SELECT 1 FROM plan_mesai WHERE grup = ? AND alt_grup = ? AND tarih BETWEEN ? AND ?`).get(g.kod, alt, ...yilAraligi(yil))) continue;
        const kaynak = (d.prepare(`SELECT MAX(substr(tarih, 1, 4)) y FROM plan_mesai WHERE grup = ? AND alt_grup = ? AND tarih < ?`).get(g.kod, alt, `${yil}-01-01`) as { y: string | null }).y;
        if (!kaynak) continue;
        s.kaynakYil = Number(kaynak);
        const satir = d.prepare(`SELECT tarih, tablo FROM plan_mesai WHERE grup = ? AND alt_grup = ? AND tarih BETWEEN ? AND ?`).all(g.kod, alt, ...yilAraligi(Number(kaynak))) as { tarih: string; tablo: number }[];
        s.mesaiGun += mesaiPlaniAktar(g.kod, alt, ...yilAraligi(yil), haftalikDuzen(satir, Number(kaynak)));
      }
      if (!d.prepare(`SELECT 1 FROM plan_tatil WHERE grup = ? AND tarih BETWEEN ? AND ?`).get(g.kod, ...yilAraligi(yil))) {
        const kaynak = (d.prepare(`SELECT MAX(substr(tarih, 1, 4)) y FROM plan_tatil WHERE grup = ? AND tarih < ?`).get(g.kod, `${yil}-01-01`) as { y: string | null }).y;
        if (kaynak) {
          const satir = d.prepare(`SELECT tarih, tablo FROM plan_tatil WHERE grup = ? AND tarih BETWEEN ? AND ?`).all(g.kod, ...yilAraligi(Number(kaynak))) as { tarih: string; tablo: number }[];
          s.tatilGun += tatilPlaniAktar(g.kod, ...yilAraligi(yil), haftalikDuzen(satir, Number(kaynak)));
        }
      }
    }
  })();
  return s;
}

/** İçinde bulunulan yılı (Aralık'ta gelecek yılı da) bir kez hazırlar; her sayfa açılışında çağrılabilir */
export function yillariHazirla(bugun = new Date().toISOString().slice(0, 10)): void {
  const yil = Number(bugun.slice(0, 4));
  const yillar = bugun.slice(5, 7) === "12" ? [yil, yil + 1] : [yil];
  for (const y of yillar) {
    const anahtar = `yil_hazirlandi_${y}`;
    if (db().prepare(`SELECT 1 FROM ayar WHERE anahtar = ?`).get(anahtar)) continue;
    const s = yilHazirla(y);
    db().prepare(`INSERT OR REPLACE INTO ayar (anahtar, deger) VALUES (?, ?)`).run(anahtar, JSON.stringify(s));
    if (s.donem || s.mesaiGun || s.tatilGun)
      db().prepare(`INSERT INTO islem_kaydi (tur, islem, detay) VALUES ('puantaj', 'Yeni yıl hazırlandı', ?)`).run(`${y}: ${s.donem} dönem, ${s.mesaiGun} gün mesai planı, ${s.tatilGun} gün tatil planı (${s.kaynakYil ?? "-"} düzeninden)`);
  }
}
