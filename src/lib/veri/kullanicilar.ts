import "server-only";
import { sifreKuraliHatasi, sifreOzeti, YETKILER, type Rol, type Yetki } from "@/lib/auth";
import { db } from "@/lib/db";
import { demodaKapali } from "@/lib/demo";

export interface KullaniciKaydi {
  id: number;
  kullanici_adi: string;
  ad_soyad: string;
  rol: Rol;
  yetkiler: string;
  aktif: number;
  son_giris: string | null;
  olusturma: string;
}

export const kullanicilar = () =>
  db().prepare(`SELECT id, kullanici_adi, ad_soyad, rol, yetkiler, aktif, son_giris, olusturma FROM kullanici ORDER BY kullanici_adi`).all() as KullaniciKaydi[];

export function yetkiListesi(k: { yetkiler: string }): Record<Yetki, boolean> {
  let j: Record<string, boolean> = {};
  try {
    j = JSON.parse(k.yetkiler || "{}");
  } catch {}
  return Object.fromEntries(Object.keys(YETKILER).map((y) => [y, !!j[y]])) as Record<Yetki, boolean>;
}

export function kullaniciKaydet(
  v: { kullanici_adi: string; ad_soyad: string; rol: Rol; yetkiler: Partial<Record<Yetki, boolean>>; aktif: boolean; sifre: string | null },
  id?: number,
): number {
  demodaKapali("kullanıcı ekleme ve değiştirme");
  const d = db();
  if (v.sifre) {
    const h = sifreKuraliHatasi(v.sifre);
    if (h) throw new Error(h);
  }
  const yetki = JSON.stringify(v.yetkiler);
  if (id) {
    if (v.rol !== "yonetici" || !v.aktif) yoneticiKalmaliKontrol(id);
    d.prepare(`UPDATE kullanici SET kullanici_adi=?, ad_soyad=?, rol=?, yetkiler=?, aktif=? WHERE id=?`).run(v.kullanici_adi, v.ad_soyad, v.rol, yetki, v.aktif ? 1 : 0, id);
    if (v.sifre) {
      d.prepare(`UPDATE kullanici SET sifre_ozeti=? WHERE id=?`).run(sifreOzeti(v.sifre), id);
      d.prepare(`DELETE FROM oturum WHERE kullanici_id=?`).run(id);
    }
    if (!v.aktif) d.prepare(`DELETE FROM oturum WHERE kullanici_id=?`).run(id);
    return id;
  }
  if (!v.sifre) throw new Error("Yeni kullanıcı için şifre girin.");
  if (d.prepare(`SELECT 1 FROM kullanici WHERE kullanici_adi = ?`).get(v.kullanici_adi)) throw new Error("Bu kullanıcı adı zaten var.");
  return Number(
    d.prepare(`INSERT INTO kullanici (kullanici_adi, ad_soyad, sifre_ozeti, rol, yetkiler, aktif) VALUES (?,?,?,?,?,?)`).run(v.kullanici_adi, v.ad_soyad, sifreOzeti(v.sifre), v.rol, yetki, v.aktif ? 1 : 0)
      .lastInsertRowid,
  );
}

function yoneticiKalmaliKontrol(id: number) {
  const n = (db().prepare(`SELECT COUNT(*) n FROM kullanici WHERE rol='yonetici' AND aktif=1 AND id<>?`).get(id) as { n: number }).n;
  if (!n) throw new Error("En az bir aktif yönetici kalmalı.");
}

export function kullaniciSil(id: number) {
  demodaKapali("kullanıcı silme");
  yoneticiKalmaliKontrol(id);
  db().prepare(`DELETE FROM kullanici WHERE id=?`).run(id);
}

export interface IslemKaydi {
  id: number;
  zaman: string;
  kullanici_id: number | null;
  kullanici_adi: string | null;
  tur: string;
  islem: string;
  detay: string | null;
}

export function islemKayitlari(f: { kullaniciId?: number; bas?: string; son?: string; tur?: string; ara?: string; sinir?: number }): IslemKaydi[] {
  const k: string[] = [];
  const p: unknown[] = [];
  if (f.kullaniciId) {
    k.push("i.kullanici_id = ?");
    p.push(f.kullaniciId);
  }
  if (f.bas) {
    k.push("i.zaman >= ?");
    p.push(f.bas);
  }
  if (f.son) {
    k.push("i.zaman < date(?, '+1 day')");
    p.push(f.son);
  }
  if (f.tur) {
    k.push("i.tur = ?");
    p.push(f.tur);
  }
  if (f.ara) {
    k.push("(i.islem LIKE ? OR i.detay LIKE ?)");
    p.push(`%${f.ara}%`, `%${f.ara}%`);
  }
  return db()
    .prepare(
      `SELECT i.*, u.kullanici_adi FROM islem_kaydi i LEFT JOIN kullanici u ON u.id = i.kullanici_id
       ${k.length ? `WHERE ${k.join(" AND ")}` : ""} ORDER BY i.zaman DESC, i.id DESC LIMIT ?`,
    )
    .all(...p, f.sinir ?? 2000) as IslemKaydi[];
}

export const islemTurleri = () => (db().prepare(`SELECT DISTINCT tur FROM islem_kaydi ORDER BY tur`).all() as { tur: string }[]).map((x) => x.tur);

export function islemKayitlariniSil(once: string) {
  return db().prepare(`DELETE FROM islem_kaydi WHERE zaman < ?`).run(once).changes;
}
