/** Sunucu açılırken bir kez çalışır: saat dilimini sabitler ve demo verisini hazırlar. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Tarih ve saatler yerel (Türkiye) kabul edilir; barındırma sunucusu başka dilimde olsa da program bu dilimde çalışır
  process.env.TZ = process.env.PDKS_SAAT_DILIMI || "Europe/Istanbul";
  const { demoHazirla } = await import("@/lib/demo/tohum");
  try {
    demoHazirla();
  } catch (e) {
    console.error("Demo verisi hazırlanamadı:", e);
  }
}
