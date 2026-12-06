/**
 * Ulusal bayram ve genel tatiller (2429 sayılı Kanun). Bu günlerde çalışılırsa
 * 4857 m.47'ye göre ayrıca bir günlük ücret ödenir (%100).
 * Arife ve 28 Ekim 13:00'ten itibaren yarım gün tatildir.
 */

export interface Tatil {
  /** "YYYY-MM-DD" */
  tarih: string;
  ad: string;
  /** true ise 13:00'ten sonrası tatil */
  yarimGun?: boolean;
}

const SABIT: { ay: number; gun: number; ad: string; yarimGun?: boolean }[] = [
  { ay: 1, gun: 1, ad: "Yılbaşı" },
  { ay: 4, gun: 23, ad: "Ulusal Egemenlik ve Çocuk Bayramı" },
  { ay: 5, gun: 1, ad: "Emek ve Dayanışma Günü" },
  { ay: 5, gun: 19, ad: "Atatürk'ü Anma, Gençlik ve Spor Bayramı" },
  { ay: 7, gun: 15, ad: "Demokrasi ve Milli Birlik Günü" },
  { ay: 8, gun: 30, ad: "Zafer Bayramı" },
  { ay: 10, gun: 28, ad: "Cumhuriyet Bayramı arifesi", yarimGun: true },
  { ay: 10, gun: 29, ad: "Cumhuriyet Bayramı" },
];

/**
 * Dini bayramların 1. günü. Arife bir önceki gün (yarım gün).
 * Ramazan Bayramı 3, Kurban Bayramı 4 gün sürer.
 * Kaynak: Diyanet takvimi; 2026–2027 haber kaynaklarıyla teyit edildi, yeni yıllar eklenmeli.
 */
const DINI_BAYRAMLAR: Record<number, { ramazan: string; kurban: string }> = {
  2021: { ramazan: "2021-05-13", kurban: "2021-07-20" },
  2022: { ramazan: "2022-05-02", kurban: "2022-07-09" },
  2023: { ramazan: "2023-04-21", kurban: "2023-06-28" },
  2024: { ramazan: "2024-04-10", kurban: "2024-06-16" },
  2025: { ramazan: "2025-03-30", kurban: "2025-06-06" },
  2026: { ramazan: "2026-03-20", kurban: "2026-05-27" },
  2027: { ramazan: "2027-03-09", kurban: "2027-05-16" },
};

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function gunEkle(tarih: string, n: number): string {
  const d = new Date(`${tarih}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

function bayram(ilkGun: string, gunSayisi: number, ad: string): Tatil[] {
  const sonuc: Tatil[] = [{ tarih: gunEkle(ilkGun, -1), ad: `${ad} arifesi`, yarimGun: true }];
  for (let i = 0; i < gunSayisi; i++) {
    sonuc.push({ tarih: gunEkle(ilkGun, i), ad: `${ad} ${i + 1}. gün` });
  }
  return sonuc;
}

export function yilinTatilleri(yil: number): Tatil[] {
  const liste: Tatil[] = SABIT.map((t) => ({
    tarih: `${yil}-${String(t.ay).padStart(2, "0")}-${String(t.gun).padStart(2, "0")}`,
    ad: t.ad,
    yarimGun: t.yarimGun,
  }));
  const dini = DINI_BAYRAMLAR[yil];
  if (dini) {
    liste.push(...bayram(dini.ramazan, 3, "Ramazan Bayramı"));
    liste.push(...bayram(dini.kurban, 4, "Kurban Bayramı"));
  }
  return liste.sort((a, b) => a.tarih.localeCompare(b.tarih));
}

export function diniBayramTanimliMi(yil: number): boolean {
  return yil in DINI_BAYRAMLAR;
}

/** "YYYY-MM-DD" tarihindeki tatil (varsa) */
export function tatilBul(tarih: string): Tatil | undefined {
  return yilinTatilleri(Number(tarih.slice(0, 4))).find((t) => t.tarih === tarih);
}
