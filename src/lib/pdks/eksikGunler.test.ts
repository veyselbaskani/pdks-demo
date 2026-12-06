import { describe, expect, it } from "vitest";
import { eksikGunMetni, eksikGunParcalari, maastanEksik } from "./eksikGunler";

const gun = (tarih: string, v: { devamsizGun?: number; eksikOkuma?: boolean; gec?: number; erken?: number; eksik?: number } = {}) => ({
  tarih, devamsizGun: 0, eksikOkuma: false, gec: 0, erken: 0, eksik: 0, ...v,
});

describe("bordro eksik günleri", () => {
  it("eksiksiz ayda boş kalır", () => {
    expect(eksikGunMetni([gun("2026-10-01")])).toBe("");
  });

  it("gelmediği günleri ay yazmadan verir", () => {
    expect(eksikGunMetni([gun("2026-10-07", { devamsizGun: 1 }), gun("2026-10-08"), gun("2026-10-21", { devamsizGun: 1 })])).toBe("Gelmedi: 07, 21");
  });

  it("ardışık günleri birleştirir, ay sonunu da tanır", () => {
    const g = ["01", "02", "03", "08", "10", "11"].map((d) => gun(`2026-09-${d}`, { devamsizGun: 1 }));
    expect(eksikGunMetni(g)).toBe("Gelmedi: 01-03, 08, 10-11");
    expect(eksikGunMetni([gun("2026-09-30", { eksikOkuma: true }), gun("2026-10-01", { eksikOkuma: true })])).toBe("Okuma eksik: 30.09-01.10");
  });

  it("eksik okumayı gelmedi saymaz, süresini eksik saat yazmaz", () => {
    expect(eksikGunMetni([gun("2026-10-07", { devamsizGun: 1 }), gun("2026-10-01", { eksikOkuma: true, eksik: 600 })])).toBe("Gelmedi: 07 · Okuma eksik: 01");
  });

  it("eksik saat gelen günü ve süresini yazar", () => {
    expect(eksikGunMetni([gun("2026-10-14", { gec: 24 }), gun("2026-10-15", { gec: 30, erken: 120 }), gun("2026-10-16", { eksik: 45 })])).toBe("Eksik saat: 14 (00:24), 15 (02:30), 16 (00:45)");
  });

  it("Eksik Günler raporu için üç listeyi ve eksik saat toplamını ayrı verir", () => {
    expect(
      eksikGunParcalari([gun("2026-10-07", { devamsizGun: 1 }), gun("2026-10-01", { eksikOkuma: true, eksik: 600 }), gun("2026-10-14", { gec: 24 }), gun("2026-10-15", { erken: 6 })]),
    ).toEqual({ gelmedi: ["07"], okuma: ["01"], saat: ["14 (00:24)", "15 (00:06)"], saatToplam: 30 });
  });

  it("dönem bir ayı aşarsa ayı da yazar", () => {
    expect(eksikGunMetni([gun("2026-09-29", { devamsizGun: 1 }), gun("2026-10-01", { devamsizGun: 1 })])).toBe("Gelmedi: 29.09, 01.10");
  });

  it("maaştan eksik tutarı", () => {
    expect(maastanEksik(3_500_000, 3_383_333)).toBe(116_667);
    expect(maastanEksik(3_500_000, 3_600_000)).toBe(0);
    expect(maastanEksik(0, 500_000)).toBe(0);
  });
});
