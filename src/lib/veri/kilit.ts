import "server-only";
import { db } from "@/lib/db";

/** Kapatılmış (değişikliğe kilitli) ay mı */
export function kilitliMi(tarih: string): boolean {
  return !!db().prepare(`SELECT 1 FROM kilitli_donem WHERE ay = ?`).get(tarih.slice(0, 7));
}

export function kilitliAylar(): { ay: string; kapanma: string }[] {
  return db().prepare(`SELECT ay, kapanma FROM kilitli_donem ORDER BY ay DESC`).all() as { ay: string; kapanma: string }[];
}

export function ayKilitle(ay: string, kullaniciId: number) {
  db().prepare(`INSERT OR IGNORE INTO kilitli_donem (ay, kullanici_id) VALUES (?, ?)`).run(ay, kullaniciId);
}

export function ayKilitAc(ay: string) {
  db().prepare(`DELETE FROM kilitli_donem WHERE ay = ?`).run(ay);
}
