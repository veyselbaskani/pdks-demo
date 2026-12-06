/**
 * 4857 sayılı İş Kanunu'ndan çalışma süresine ilişkin sınırlar.
 * Kaynak: mevzuat.gov.tr güncel metin (Ekim 2026 itibarıyla kontrol edildi).
 * Tüm süreler dakika cinsindendir.
 */

export const SAAT = 60;

export const MEVZUAT = {
  /** m.63/1 – Haftalık en çok çalışma süresi */
  haftalikAzami: 45 * SAAT,
  /** m.63/2 – Farklı dağıtımda bile günlük en çok çalışma süresi */
  gunlukAzami: 11 * SAAT,
  /** m.63/2 – Denkleştirme dönemi (ay). TİS ile 4 aya, turizmde 4 ay / TİS ile 6 aya çıkabilir. */
  denklestirmeAy: 2,
  denklestirmeAyTis: 4,
  /** m.63/1 – Yer altı maden işleri */
  madenGunlukAzami: 7.5 * SAAT,
  madenHaftalikAzami: 37.5 * SAAT,

  /** m.68 – Asgari ara dinlenmesi (çalışma süresinden sayılmaz) */
  araDinlenmesi: [
    { netSureEnCok: 4 * SAAT, mola: 15 },
    { netSureEnCok: 7.5 * SAAT, mola: 30 },
    { netSureEnCok: Infinity, mola: 60 },
  ],

  /** m.69/1 – Gece dönemi en geç 20:00'de başlar, en erken 06:00'da biter, en fazla 11 saat */
  geceBaslangic: 20 * SAAT,
  geceBitis: 6 * SAAT,
  /** m.69/3 – Gece çalışması 7,5 saati geçemez (turizm, özel güvenlik, sağlık, petrol: yazılı onayla aşılabilir) */
  geceAzami: 7.5 * SAAT,
  /** m.69 – Posta değişiminde kesintisiz en az dinlenme */
  postaDegisimDinlenmesi: 11 * SAAT,

  /** m.46 – 7 günlük dönemde kesintisiz en az hafta tatili */
  haftaTatili: 24 * SAAT,

  /** m.41 – Fazla çalışma: 45 saati aşan, %50 zamlı; yılda en çok 270 saat */
  fazlaCalismaZam: 0.5,
  /** m.41 – Fazla sürelerle çalışma: sözleşme süresi ile 45 saat arası, %25 zamlı */
  fazlaSurelerleZam: 0.25,
  yillikFazlaCalismaAzami: 270 * SAAT,
  /** m.41 – Zamlı ücret yerine serbest zaman (dakika karşılığı), 6 ay içinde kullanılır */
  serbestZamanFazlaCalisma: 90,
  serbestZamanFazlaSurelerle: 75,

  /** m.64 – Telafi çalışması: günde en çok 3 saat, 4 ay içinde, tatil günlerinde yapılamaz */
  telafiGunlukAzami: 3 * SAAT,
  telafiAy: 4,

  /** m.71 – Okula gitmeyen çocuklar: günde 7, haftada 35 saat */
  cocukGunlukAzami: 7 * SAAT,
  cocukHaftalikAzami: 35 * SAAT,
} as const;

/** m.69/3 istisnası: yazılı onayla 7,5 saatin üzerinde gece çalışması yaptırılabilen sektörler */
export const GECE_ISTISNA_SEKTORLER = [
  "turizm",
  "ozel_guvenlik",
  "saglik",
  "petrol",
] as const;
export type GeceIstisnaSektor = (typeof GECE_ISTISNA_SEKTORLER)[number];

/** m.68 – Net çalışma süresine göre asgari ara dinlenmesi (dakika) */
export function gerekliAraDinlenmesi(netDakika: number): number {
  for (const kural of MEVZUAT.araDinlenmesi) {
    if (netDakika <= kural.netSureEnCok) return kural.mola;
  }
  return 60;
}
