import { describe, expect, it } from "vitest";
import { disErisimMi, kapiCereziGecerli, kapiCereziUret } from "./disKapi";

const h = (o: Record<string, string>) => new Headers(o);

describe("dışarıdan erişim kapısı", () => {
  it("yalnız Tailscale Funnel (….ts.net) istekleri dış erişimdir", () => {
    expect(disErisimMi(h({ host: "pdks.ornek-ag.ts.net" }))).toBe(true);
    expect(disErisimMi(h({ host: "127.0.0.1:3000", "x-forwarded-host": "pdks.ornek-ag.ts.net" }))).toBe(true);
    expect(disErisimMi(h({ host: "localhost:3000", "tailscale-funnel-request": "?1" }))).toBe(true);
    expect(disErisimMi(h({ host: "localhost:3000" }))).toBe(false);
    expect(disErisimMi(h({ host: "192.168.1.50:3000" }))).toBe(false);
    expect(disErisimMi(h({ host: "pdks:3000" }))).toBe(false);
  });

  it("imzalı çerez: doğru anahtarla geçerli, süresi dolunca ve kurcalanınca geçersiz", () => {
    const c = kapiCereziUret("anahtar-1", 1_000);
    expect(kapiCereziGecerli(c, "anahtar-1", 2_000)).toBe(true);
    expect(kapiCereziGecerli(c, "anahtar-2", 2_000)).toBe(false);
    expect(kapiCereziGecerli(c, "anahtar-1", 1_000 + 13 * 3600_000)).toBe(false);
    const [bitis, imza] = c.split(".");
    expect(kapiCereziGecerli(`${Number(bitis) + 1}.${imza}`, "anahtar-1", 2_000)).toBe(false);
    expect(kapiCereziGecerli(undefined, "anahtar-1")).toBe(false);
  });
});
