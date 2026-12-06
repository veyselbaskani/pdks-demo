import "server-only";
import { db } from "@/lib/db";
import { izinBakiyesi, kullanilanGun, type IzinBakiyesi, type IzinKullanimi } from "@/lib/pdks/izinBakiyesi";
import { bugun, gunEkle } from "@/lib/pdks/zaman";
import { kilitliMi } from "./kilit";

// ---------------------------------------------------------------------------
// İzinler

export const MAZERETLER = ["Hasta", "Yıllık İzin", "Görevli", "Raporlu", "Özel", "SSK Vizite", "Bayram Tatili", "Resmi Tatil"] as const;

export interface Izin {
  id: number;
  personel_id: number;
  tarih: string;
  ucretli: number;
  saatlik: number;
  bas: number | null;
  bit: number | null;
  sure: number;
  bordro_alani: number | null;
  mazeret: string | null;
  oto_cikis: number;
  kart_no?: string;
  ad?: string;
  soyad?: string;
  bolum_ad?: string | null;
  alan_ad?: string | null;
}

const IZIN_SQL = `SELECT i.*, p.kart_no, p.ad, p.soyad, b.ad AS bolum_ad, ba.ad AS alan_ad
  FROM izin i JOIN personel p ON p.id = i.personel_id
  LEFT JOIN tanim b ON b.tur = 'bolum' AND b.kod = p.bolum
  LEFT JOIN bordro_alani ba ON ba.kod = i.bordro_alani`;

export function izinler(f: { personelId?: number; idler?: number[]; bas?: string; son?: string } = {}): Izin[] {
  const k: string[] = [];
  const p: unknown[] = [];
  if (f.personelId) {
    k.push("i.personel_id = ?");
    p.push(f.personelId);
  }
  if (f.idler) k.push(`i.personel_id IN (${f.idler.join(",") || 0})`);
  if (f.bas) {
    k.push("i.tarih >= ?");
    p.push(f.bas);
  }
  if (f.son) {
    k.push("i.tarih <= ?");
    p.push(f.son);
  }
  return db().prepare(`${IZIN_SQL} ${k.length ? `WHERE ${k.join(" AND ")}` : ""} ORDER BY i.tarih DESC, p.kart_no`).all(...p) as Izin[];
}

/** Personelin yıllık izin bakiyesi. Planda tatil olan günler izinden düşmez (İş K. m.56). */
export function yillikIzinBakiyeleri<T extends { id: number; ise_giris: string | null; isten_cikis: string | null; dogum_tarihi: string | number | null; izin_duzeltme: string | number | null }>(personeller: T[]): Map<number, IzinBakiyesi | null> {
  const satirlar = db()
    .prepare(
      `SELECT i.personel_id, i.tarih, i.saatlik, i.sure, i.mazeret, g.gunluk_sure AS gunlukSure
       FROM izin i JOIN personel p ON p.id = i.personel_id LEFT JOIN calisma_grubu g ON g.kod = p.grup
       WHERE i.personel_id IN (${personeller.map((p) => Number(p.id)).join(",") || 0})
         AND NOT EXISTS (SELECT 1 FROM personel_plan_tatil k WHERE k.personel_id = i.personel_id AND k.tarih = i.tarih)
         AND (NOT EXISTS (SELECT 1 FROM plan_tatil t WHERE t.grup = p.grup AND t.tarih = i.tarih)
              OR EXISTS (SELECT 1 FROM personel_plan_mesai m WHERE m.personel_id = i.personel_id AND m.tarih = i.tarih))`,
    )
    .all() as (IzinKullanimi & { personel_id: number; mazeret: string | null })[];
  return new Map(
    personeller.map((p) => [
      p.id,
      izinBakiyesi(
        { iseGiris: p.ise_giris, istenCikis: p.isten_cikis, dogum: p.dogum_tarihi as string | null, duzeltme: Number(p.izin_duzeltme) || 0 },
        kullanilanGun(satirlar.filter((s) => s.personel_id === p.id && (s.mazeret ?? "").toLocaleLowerCase("tr-TR") === "yıllık izin")),
        bugun(),
      ),
    ]),
  );
}

export function izinGetir(id: number): Izin | undefined {
  return db().prepare(`${IZIN_SQL} WHERE i.id = ?`).get(id) as Izin | undefined;
}

export function avansGetir(id: number): Avans | undefined {
  return db().prepare(`${AVANS_SQL} WHERE a.id = ?`).get(id) as Avans | undefined;
}

export type IzinGirdisi = Omit<Izin, "id" | "personel_id" | "tarih">;

/** Tarih aralığındaki her gün için izin kaydı açar (DigiAccess "Personel İzin Girişi") */
export function izinEkle(personelIdler: number[], bas: string, son: string, v: IzinGirdisi): number {
  if (son < bas) throw new Error("Bitiş tarihi başlangıçtan önce olamaz.");
  const d = db();
  const st = d.prepare(`INSERT INTO izin (personel_id, tarih, ucretli, saatlik, bas, bit, sure, bordro_alani, mazeret, oto_cikis) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  let n = 0;
  d.transaction(() => {
    for (let t = bas; t <= son; t = gunEkle(t, 1)) {
      if (kilitliMi(t)) throw new Error(`${t.slice(0, 7)} dönemi kapatılmış.`);
      for (const pid of personelIdler) {
        st.run(pid, t, v.ucretli, v.saatlik, v.bas, v.bit, v.sure, v.bordro_alani, v.mazeret, v.oto_cikis);
        n++;
      }
    }
  })();
  return n;
}

export function izinGuncelle(id: number, tarih: string, v: IzinGirdisi) {
  if (kilitliMi(tarih)) throw new Error("Kapatılmış dönemdeki izin değiştirilemez.");
  db()
    .prepare(`UPDATE izin SET tarih=?, ucretli=?, saatlik=?, bas=?, bit=?, sure=?, bordro_alani=?, mazeret=?, oto_cikis=? WHERE id=?`)
    .run(tarih, v.ucretli, v.saatlik, v.bas, v.bit, v.sure, v.bordro_alani, v.mazeret, v.oto_cikis, id);
}

export function izinSil(idler: number[]) {
  const d = db();
  for (const id of idler) {
    const r = d.prepare(`SELECT tarih FROM izin WHERE id = ?`).get(id) as { tarih: string } | undefined;
    if (r && kilitliMi(r.tarih)) throw new Error("Kapatılmış dönemdeki izin silinemez.");
  }
  d.prepare(`DELETE FROM izin WHERE id IN (${idler.map(Number).join(",") || 0})`).run();
}

// ---------------------------------------------------------------------------
// Ek kazanç ve kesintiler (avans)

export interface Avans {
  id: number;
  personel_id: number;
  islem_tarihi: string;
  verilis_tarihi: string | null;
  tur: number;
  tutar: number;
  aciklama: string | null;
  tur_ad?: string;
  isaret?: "+" | "-";
  kart_no?: string;
  ad?: string;
  soyad?: string;
  bolum_ad?: string | null;
}

const AVANS_SQL = `SELECT a.*, t.ad AS tur_ad, t.isaret, p.kart_no, p.ad, p.soyad, b.ad AS bolum_ad
  FROM avans a JOIN personel p ON p.id = a.personel_id
  LEFT JOIN kazanc_kesinti_turu t ON t.kod = a.tur
  LEFT JOIN tanim b ON b.tur = 'bolum' AND b.kod = p.bolum`;

export function avanslar(f: { personelId?: number; idler?: number[]; bas?: string; son?: string; tur?: number } = {}): Avans[] {
  const k: string[] = [];
  const p: unknown[] = [];
  if (f.personelId) {
    k.push("a.personel_id = ?");
    p.push(f.personelId);
  }
  if (f.idler) k.push(`a.personel_id IN (${f.idler.join(",") || 0})`);
  if (f.bas) {
    k.push("a.islem_tarihi >= ?");
    p.push(f.bas);
  }
  if (f.son) {
    k.push("a.islem_tarihi <= ?");
    p.push(f.son);
  }
  if (f.tur) {
    k.push("a.tur = ?");
    p.push(f.tur);
  }
  return db().prepare(`${AVANS_SQL} ${k.length ? `WHERE ${k.join(" AND ")}` : ""} ORDER BY a.islem_tarihi DESC, p.kart_no`).all(...p) as Avans[];
}

export function avansEkle(personelId: number, v: { islem_tarihi: string; verilis_tarihi: string | null; tur: number; tutar: number; aciklama: string | null }) {
  db()
    .prepare(`INSERT INTO avans (personel_id, islem_tarihi, verilis_tarihi, tur, tutar, aciklama) VALUES (?,?,?,?,?,?)`)
    .run(personelId, v.islem_tarihi, v.verilis_tarihi, v.tur, v.tutar, v.aciklama);
}

export function avansGuncelle(id: number, v: { islem_tarihi: string; verilis_tarihi: string | null; tur: number; tutar: number; aciklama: string | null }) {
  db().prepare(`UPDATE avans SET islem_tarihi=?, verilis_tarihi=?, tur=?, tutar=?, aciklama=? WHERE id=?`).run(v.islem_tarihi, v.verilis_tarihi, v.tur, v.tutar, v.aciklama, id);
}

export function avansSil(idler: number[]) {
  db().prepare(`DELETE FROM avans WHERE id IN (${idler.map(Number).join(",") || 0})`).run();
}

/** Dönemdeki ek kazanç (+) ve kesinti (−) toplamları: personel → {kazanc, kesinti, tur: {kod: tutar}} */
export function donemAvanslari(bas: string, son: string): Map<number, { kazanc: number; kesinti: number; turler: Record<number, number> }> {
  const m = new Map<number, { kazanc: number; kesinti: number; turler: Record<number, number> }>();
  for (const a of avanslar({ bas, son })) {
    const x = m.get(a.personel_id) ?? { kazanc: 0, kesinti: 0, turler: {} };
    if (a.isaret === "+") x.kazanc += a.tutar;
    else x.kesinti += a.tutar;
    x.turler[a.tur] = (x.turler[a.tur] ?? 0) + a.tutar;
    m.set(a.personel_id, x);
  }
  return m;
}

// ---------------------------------------------------------------------------
// Maaş ve mesai ödemeleri

export interface Odeme {
  id: number;
  personel_id: number;
  baslangic: string;
  bitis: string;
  maas_odenen: number;
  maas_tarihi: string | null;
  mesai_odenen: number;
  mesai_tarihi: string | null;
  devir: number;
  /** Mali müşavir bordrosundan aktarılan, bankaya yatan net maaş (kuruş) */
  banka_odenen: number;
  banka_tarihi: string | null;
}

export function odemeGetir(personelId: number, bas: string, son: string): Odeme | undefined {
  return db().prepare(`SELECT * FROM odeme WHERE personel_id = ? AND baslangic = ? AND bitis = ?`).get(personelId, bas, son) as Odeme | undefined;
}

export function donemOdemeleri(bas: string, son: string): Map<number, Odeme> {
  const r = db().prepare(`SELECT * FROM odeme WHERE baslangic = ? AND bitis = ?`).all(bas, son) as Odeme[];
  return new Map(r.map((o) => [o.personel_id, o]));
}

export function odemeKaydet(personelId: number, bas: string, son: string, v: Partial<Omit<Odeme, "id" | "personel_id" | "baslangic" | "bitis">>) {
  const d = db();
  const var_ = odemeGetir(personelId, bas, son);
  const o = { maas_odenen: 0, maas_tarihi: null, mesai_odenen: 0, mesai_tarihi: null, devir: 0, ...var_, ...v };
  if (var_) {
    d.prepare(`UPDATE odeme SET maas_odenen=?, maas_tarihi=?, mesai_odenen=?, mesai_tarihi=?, devir=? WHERE id=?`).run(
      o.maas_odenen, o.maas_tarihi, o.mesai_odenen, o.mesai_tarihi, o.devir, var_.id,
    );
  } else {
    d.prepare(`INSERT INTO odeme (personel_id, baslangic, bitis, maas_odenen, maas_tarihi, mesai_odenen, mesai_tarihi, devir) VALUES (?,?,?,?,?,?,?,?)`).run(
      personelId, bas, son, o.maas_odenen, o.maas_tarihi, o.mesai_odenen, o.mesai_tarihi, o.devir,
    );
  }
}

// ---------------------------------------------------------------------------
// Para biçimi

export { tlOku, tlYaz } from "@/lib/pdks/para";
