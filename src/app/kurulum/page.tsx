import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SifreGirdi } from "@/components/SifreGirdi";
import { Bildirim, Buton, Girdi } from "@/components/ui";
import { kullaniciVarMi, oturumAc, sifreKuraliHatasi, sifreOzeti } from "@/lib/auth";
import { ayarOku, ayarYaz, db, kayitEkle } from "@/lib/db";
import { metin, param, type AramaParametreleri } from "@/lib/form";

export const metadata = { title: "Kurulum – PDKS" };

async function kur(fd: FormData) {
  "use server";
  // Sadece hiç kullanıcı yokken çalışır
  if (kullaniciVarMi()) redirect("/giris");
  const ad = metin(fd, "ad_soyad");
  const kadi = metin(fd, "kullanici_adi");
  const sifre = metin(fd, "sifre") ?? "";
  const hata = !ad || !kadi ? "Tüm alanları doldurun." : sifre !== metin(fd, "sifre2") ? "Şifreler aynı değil." : sifreKuraliHatasi(sifre);
  if (hata) redirect(`/kurulum?hata=${encodeURIComponent(hata)}`);
  const r = db()
    .prepare(`INSERT INTO kullanici (kullanici_adi, ad_soyad, sifre_ozeti, rol) VALUES (?, ?, ?, 'yonetici')`)
    .run(kadi, ad, sifreOzeti(sifre));
  ayarYaz("firma_adi", metin(fd, "firma_adi") ?? "PDKS");
  kayitEkle("Kurulum tamamlandı", kadi, Number(r.lastInsertRowid));
  await oturumAc(Number(r.lastInsertRowid));
  redirect("/?mesaj=" + encodeURIComponent("Kurulum tamamlandı. Hoş geldiniz."));
}

export default async function KurulumSayfasi({ searchParams }: { searchParams: AramaParametreleri }) {
  // Kurulum durumu ve oturum her istekte kontrol edilmeli
  await connection();
  if (kullaniciVarMi()) redirect("/giris");
  const sp = await searchParams;
  // DigiAccess'ten aktarım yapıldıysa oradaki kullanıcı adı önerilir (şifreler aktarılmaz)
  const eskiKullanicilar = JSON.parse(ayarOku("digiaccess_kullanicilari") ?? "[]") as string[];
  const oneri = eskiKullanicilar.find((k) => k.toUpperCase() !== "ADMIN") ?? eskiKullanicilar[0] ?? "";
  const personelSayisi = (db().prepare(`SELECT COUNT(*) AS n FROM personel`).get() as { n: number }).n;
  return (
    <main className="grid min-h-screen place-items-center bg-murekkep px-4 py-10">
      <form action={kur} className="w-full max-w-md overflow-hidden rounded-[6px] bg-white shadow-[0_24px_64px_rgba(0,0,0,.35)]">
        <div className="flex items-center justify-between border-b border-cizgi px-6 py-3 text-[13px] text-soluk"><span>İlk Kurulum</span><span className="rounded-[3px] border border-damga/40 px-1.5 font-dar text-[12px] font-semibold tabular-nums text-damga">PDKS</span></div>
        <div className="px-6 pt-5 pb-6">
          <h1 className="font-dar text-[22px] leading-tight font-semibold">Yönetici hesabı</h1>
          <p className="mb-5 text-sm text-slate-600">Yönetici hesabını oluşturun. Bu sayfa yalnızca bir kez görünür.</p>
          {param(sp, "hata") && <Bildirim tur="hata">{param(sp, "hata")}</Bildirim>}
          {personelSayisi > 0 && (
            <Bildirim tur="bilgi">
              DigiAccess verileriniz ({personelSayisi} personel) aktarılmış durumda. Hesabınızı oluşturunca hepsini göreceksiniz.
              {oneri && ` Kullanıcı adınız DigiAccess'teki gibi "${oneri}" olarak önerildi; şifrenizi yeniden belirleyin.`}
            </Bildirim>
          )}
          <div className="grid gap-3">
            <label className="grid gap-1 text-sm">
              Firma adı
              <Girdi name="firma_adi" placeholder="Şirketinizin adı" required />
            </label>
            <label className="grid gap-1 text-sm">
              Adınız soyadınız
              <Girdi name="ad_soyad" required />
            </label>
            <label className="grid gap-1 text-sm">
              Kullanıcı adı
              <Girdi name="kullanici_adi" autoComplete="username" defaultValue={oneri} required />
            </label>
            <label className="grid gap-1 text-sm">
              Şifre <span className="text-xs text-slate-600">en az 8 karakter, harf ve rakam</span>
              <SifreGirdi name="sifre" autoComplete="new-password" required />
            </label>
            <label className="grid gap-1 text-sm">
              Şifre (tekrar)
              <SifreGirdi name="sifre2" autoComplete="new-password" required />
            </label>
            <Buton tur="ana" className="mt-2">Kurulumu tamamla</Buton>
          </div>
        </div>
      </form>
    </main>
  );
}
