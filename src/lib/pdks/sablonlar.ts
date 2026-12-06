import { SAAT } from "./mevzuat";
import type { Gun, PostaSistemi, Vardiya, VardiyaGunu } from "./vardiya";

function gunler(
  gunListesi: Gun[],
  baslangic: string,
  bitis: string,
  mola: number,
): VardiyaGunu[] {
  return gunListesi.map((gun) => ({ gun, baslangic, bitis, mola }));
}

const PZT_CUMA: Gun[] = [1, 2, 3, 4, 5];
const PZT_CMT: Gun[] = [1, 2, 3, 4, 5, 6];

/** Tek düzen (herkes aynı saatte) çalışma şablonları */
export const VARDIYA_SABLONLARI: Vardiya[] = [
  {
    kod: "STD-5G",
    ad: "Haftada 5 gün (45 saat)",
    aciklama: "Pazartesi–Cuma 08:00–18:00, 1 saat öğle arası. Cumartesi ve pazar tatil.",
    gunler: gunler(PZT_CUMA, "08:00", "18:00", 60),
  },
  {
    kod: "STD-5.5G",
    ad: "Haftada 5,5 gün (45 saat)",
    aciklama: "Hafta içi 08:00–17:30, cumartesi yarım gün 08:00–10:45.",
    gunler: [
      ...gunler(PZT_CUMA, "08:00", "17:30", 60),
      ...gunler([6], "08:00", "10:45", 15),
    ],
  },
  {
    kod: "STD-6G",
    ad: "Haftada 6 gün (45 saat)",
    aciklama: "Pazartesi–Cumartesi 08:00–16:30, 1 saat öğle arası. Pazar tatil.",
    gunler: gunler(PZT_CMT, "08:00", "16:30", 60),
  },
  {
    kod: "OFIS-40",
    ad: "Ofis düzeni (40 saat)",
    aciklama: "Pazartesi–Cuma 09:00–18:00. 40–45 saat arası çalışma fazla sürelerle çalışmadır (%25).",
    gunler: gunler(PZT_CUMA, "09:00", "18:00", 60),
    haftalikSozlesme: 40 * SAAT,
  },
  {
    kod: "KISMI-20",
    ad: "Kısmi süreli (20 saat)",
    aciklama: "Pazartesi–Cuma 09:00–13:15, 15 dk ara.",
    gunler: gunler(PZT_CUMA, "09:00", "13:15", 15),
    haftalikSozlesme: 20 * SAAT,
  },
  {
    kod: "MEVCUT-0819",
    ad: "Mevcut düzen (08:00–19:00)",
    aciklama:
      "DigiAccess kayıtlarından çıkarıldı: hafta içi 08:00–19:00, cumartesi 08:00–13:00. Mola süreleri tahmini, doğrulanmalı.",
    gunler: [
      ...gunler(PZT_CUMA, "08:00", "19:00", 60),
      ...gunler([6], "08:00", "13:00", 30),
    ],
  },
];

/** Postalar halinde (vardiyalı) çalışma sistemleri */
export const POSTA_SISTEMLERI: PostaSistemi[] = [
  {
    kod: "2X8",
    ad: "2 vardiya × 8 saat",
    aciklama: "Sabah 06:00–14:00, akşam 14:00–22:00. Haftada 6 gün, postalar haftalık döner.",
    rotasyonHafta: 1,
    postalar: [
      { kod: "2X8-S", ad: "Sabah", gunler: gunler(PZT_CMT, "06:00", "14:00", 30) },
      { kod: "2X8-A", ad: "Akşam", gunler: gunler(PZT_CMT, "14:00", "22:00", 30) },
    ],
  },
  {
    kod: "3X8",
    ad: "3 vardiya × 8 saat (07-15-23)",
    aciklama:
      "Sanayide en yaygın düzen. Haftada 6 gün, 7,5 saat net. Gece postası 23:00–07:00 (7,5 saat sınırına uygun).",
    rotasyonHafta: 1,
    postalar: [
      { kod: "3X8-S", ad: "Sabah", gunler: gunler(PZT_CMT, "07:00", "15:00", 30) },
      { kod: "3X8-A", ad: "Akşam", gunler: gunler(PZT_CMT, "15:00", "23:00", 30) },
      { kod: "3X8-G", ad: "Gece", gunler: gunler(PZT_CMT, "23:00", "07:00", 30) },
    ],
  },
  {
    kod: "3X8-B",
    ad: "3 vardiya × 8 saat (08-16-24)",
    aciklama: "08:00–16:00, 16:00–24:00, 00:00–08:00. Haftada 6 gün.",
    rotasyonHafta: 1,
    postalar: [
      { kod: "3X8B-S", ad: "Sabah", gunler: gunler(PZT_CMT, "08:00", "16:00", 30) },
      { kod: "3X8B-A", ad: "Akşam", gunler: gunler(PZT_CMT, "16:00", "24:00", 30) },
      { kod: "3X8B-G", ad: "Gece", gunler: gunler(PZT_CMT, "00:00", "08:00", 30) },
    ],
  },
  {
    kod: "2X12",
    ad: "2 vardiya × 12 saat (güvenlik/sağlık)",
    aciklama:
      "08:00–20:00 ve 20:00–08:00, haftada 4 gün. Gece postası 7,5 saati aştığı için yalnızca turizm, özel güvenlik, sağlık ve petrol işlerinde işçinin yazılı onayıyla uygulanabilir.",
    rotasyonHafta: 1,
    postalar: [
      { kod: "2X12-G", ad: "Gündüz", gunler: gunler([1, 2, 3, 4], "08:00", "20:00", 60) },
      {
        kod: "2X12-N",
        ad: "Gece",
        gunler: gunler([1, 2, 3, 4], "20:00", "08:00", 60),
        sektor: "ozel_guvenlik",
        geceYaziliOnay: true,
      },
    ],
  },
];
