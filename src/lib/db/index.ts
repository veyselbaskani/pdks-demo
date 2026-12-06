import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { demodaKapali } from "@/lib/demo";
import { GOCLER } from "./sema";

export type DB = Database.Database;

export function veritabaniYolu(): string {
  return process.env.PDKS_VERITABANI ?? path.join(process.cwd(), "veri", "pdks.db");
}

function goc(db: DB) {
  // Her göç, sürümü kilit altında yeniden okuyarak uygulanır: aynı dosyayı aynı anda açan iki süreç aynı göçü iki kez çalıştıramaz
  let ilkKurulum = false;
  for (;;) {
    const bitti = db
      .transaction(() => {
        const surum = db.pragma("user_version", { simple: true }) as number;
        if (surum >= GOCLER.length) return true;
        db.exec(GOCLER[surum]);
        db.pragma(`user_version = ${surum + 1}`);
        if (surum === 0) ilkKurulum = true;
        return false;
      })
      .immediate();
    if (bitti) break;
  }
  if (ilkKurulum) ilkVeriler(db);
}

/** İlk kurulumda DigiAccess'in varsayılan tanımları (DigiAccess'ten aktarım yapılırsa üzerine yazılır) */
function ilkVeriler(db: DB) {
  db.transaction(() => {
    const ba = db.prepare(`INSERT OR IGNORE INTO bordro_alani (kod, ad, kisa_ad, tur, katsayi, calisma_alani) VALUES (?, ?, ?, ?, ?, ?)`);
    ba.run(1, "Normal Çalışma", "N.Ç.", "N", 0, 1);
    ba.run(2, "% 50 Mesai", "%50", "M", 50, 2);
    ba.run(3, "% 100 Mesai", "%100", "M", 100, 2);
    ba.run(4, "Ücretsiz İzin", "Üsz.İ", "B", 0, 1);
    ba.run(5, "Resmi Tatil", "R.T", "N", 0, 1);
    const kk = db.prepare(`INSERT OR IGNORE INTO kazanc_kesinti_turu (kod, ad, isaret) VALUES (?, ?, ?)`);
    kk.run(1, "AVANS", "-");
    kk.run(2, "BANKA", "-");
    kk.run(3, "YOL PARASI", "+");
    const t = db.prepare(`INSERT OR IGNORE INTO tanim (tur, kod, ad) VALUES (?, ?, ?)`);
    t.run("durum", 1, "Çalışan Personel");
    t.run("durum", 2, "İşten Ayrılan Personel");
    db.prepare(`INSERT OR IGNORE INTO cihaz (no, ad, ip, port) VALUES (1, 'Cihaz1', '192.168.1.100', 5005)`).run();
  })();
}

export function veritabaniAc(dosya = veritabaniYolu()): DB {
  if (dosya !== ":memory:") fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(dosya), { recursive: true });
  const db = new Database(dosya);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  goc(db);
  return db;
}

const g = globalThis as unknown as { __pdksDb?: DB };

/** Uygulama boyunca tek bağlantı (geliştirmede sıcak yeniden yüklemeye dayanıklı) */
export function db(): DB {
  if (!g.__pdksDb) g.__pdksDb = veritabaniAc();
  return g.__pdksDb;
}

/** Veritabanını kapatıp dosyalarını siler; sonraki db() çağrısı boş bir veritabanı açar (demo verisini sıfırlamak için) */
export function veritabaniSifirla(): void {
  const yol = veritabaniYolu();
  g.__pdksDb?.close();
  g.__pdksDb = undefined;
  for (const ek of ["", "-wal", "-shm"]) fs.rmSync(/*turbopackIgnore: true*/ yol + ek, { force: true });
}

/** Çalışan veritabanının tutarlı bir kopyasını dosyaya yazar */
export async function yedekAl(hedef: string): Promise<void> {
  await db().backup(hedef);
}

/** Yüklenen yedeği doğrular ve mevcut veritabanının yerine koyar */
export async function yedektenDon(kaynak: string): Promise<void> {
  demodaKapali("yedekten geri yükleme");
  const deneme = new Database(kaynak, { readonly: true, fileMustExist: true });
  try {
    const surum = deneme.pragma("user_version", { simple: true }) as number;
    if (surum < 1 || surum > GOCLER.length) throw new Error("Bu dosya geçerli bir PDKS yedeği değil.");
    deneme.prepare(`SELECT COUNT(*) FROM personel`).get();
    deneme.prepare(`SELECT COUNT(*) FROM kullanici`).get();
  } catch (e) {
    throw new Error(e instanceof Error && e.message.includes("PDKS") ? e.message : "Bu dosya geçerli bir PDKS yedeği değil.");
  } finally {
    deneme.close();
  }
  const yol = veritabaniYolu();
  // Geri dönmeden önce mevcut veriyi de kenara al
  const onceki = `${yol}.geri-donus-oncesi-${Date.now()}`;
  const oncekiVar = fs.existsSync(/*turbopackIgnore: true*/ yol);
  if (oncekiVar) await db().backup(onceki);
  const degistir = (dosya: string) => {
    g.__pdksDb?.close();
    g.__pdksDb = undefined;
    for (const ek of ["-wal", "-shm"]) fs.rmSync(/*turbopackIgnore: true*/ yol + ek, { force: true });
    fs.copyFileSync(/*turbopackIgnore: true*/ dosya, yol);
    db();
  };
  try {
    degistir(kaynak);
  } catch (e) {
    console.error("Yedekten dönülemedi:", e);
    if (oncekiVar) degistir(onceki);
    throw new Error("Bu yedek yüklenemedi (dosya eksik veya bozuk olabilir). Verileriniz yüklemeden önceki haline döndürüldü; başka bir yedek dosyası deneyin.");
  }
}

/** İşlem kaydı. tur: program (giriş-çıkış), giris-cikis (personel okumaları), personel, puantaj, genel */
export function kayitEkle(islem: string, detay: string | null, kullaniciId: number | null, tur = "genel") {
  db().prepare(`INSERT INTO islem_kaydi (kullanici_id, tur, islem, detay) VALUES (?, ?, ?, ?)`).run(kullaniciId, tur, islem, detay);
}

export function ayarOku(anahtar: string): string | undefined {
  const r = db().prepare(`SELECT deger FROM ayar WHERE anahtar = ?`).get(anahtar) as { deger: string } | undefined;
  return r?.deger;
}

export function ayarYaz(anahtar: string, deger: string) {
  db().prepare(`INSERT INTO ayar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger`).run(anahtar, deger);
}
