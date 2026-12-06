"use server";

import { yetkiGerekli } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { islem, metin, zorunlu } from "@/lib/form";
import { tarihYaz } from "@/lib/pdks/zaman";
import { kilitliMi } from "@/lib/veri/kilit";
import { puantajKaydet } from "@/lib/veri/puantaj";

/** Uyarıdaki "Yeniden Hesapla": aralığın tamamını hesaplar ve aynı ekrana döner */
export async function puantajYenile(fd: FormData) {
  const k = await yetkiGerekli("puantaj");
  await islem(metin(fd, "donus") ?? "/puantaj", () => {
    const bas = zorunlu(fd, "bas", "Başlangıç tarihi");
    const son = zorunlu(fd, "son", "Bitiş tarihi");
    if (kilitliMi(bas) || kilitliMi(son)) throw new Error("Bu dönem kapalı. Yeniden hesaplamak için önce dönemi açın.");
    const r = puantajKaydet(bas, son);
    kayitEkle("Puantaj yeniden hesaplandı", `${tarihYaz(bas)} – ${tarihYaz(son)}: ${r.personel} personel, ${r.gun} gün`, k.id, "puantaj");
    return `Puantaj hesaplandı: ${tarihYaz(bas)} – ${tarihYaz(son)}, ${r.personel} personel.`;
  });
}
