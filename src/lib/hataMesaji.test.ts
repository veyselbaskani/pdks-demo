import Database from "better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hataMesaji } from "./hataMesaji";

const sqliteHatasi = (sql: string) => {
  const d = new Database(":memory:");
  d.exec("CREATE TABLE tanim (ad TEXT UNIQUE); INSERT INTO tanim VALUES ('a')");
  try {
    d.exec(sql);
  } catch (e) {
    return e;
  } finally {
    d.close();
  }
  throw new Error("SQL hata vermedi");
};

describe("hataMesaji", () => {
  afterEach(() => vi.restoreAllMocks());

  it("kodun kendi metnini aynen geçirir", () => {
    expect(hataMesaji(new Error("Ad boş bırakılamaz."))).toBe("Ad boş bırakılamaz.");
  });

  it("bilinen veritabanı kısıtını Türkçeye çevirir", () => {
    expect(hataMesaji(sqliteHatasi("INSERT INTO tanim VALUES ('a')"))).toBe("Bu ad zaten tanımlı.");
  });

  it.each([
    ["SqliteError", () => sqliteHatasi("SELECT * FROM yok")],
    ["TypeError", () => new TypeError("Cannot read properties of undefined")],
    ["dosya hatası", () => Object.assign(new Error("ENOSPC: no space left"), { code: "ENOSPC" })],
    ["hata olmayan değer", () => "metin"],
  ])("%s teknik ayrıntıyı göstermez, günlüğe yazar", (_, uret) => {
    const gunluk = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(hataMesaji(uret())).toContain("İşlem tamamlanamadı");
    expect(gunluk).toHaveBeenCalledOnce();
  });
});
