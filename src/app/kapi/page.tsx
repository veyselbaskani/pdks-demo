import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SifreGirdi } from "@/components/SifreGirdi";
import { Bildirim, Buton, Girdi } from "@/components/ui";
import { kayitEkle } from "@/lib/db";
import { disErisimMi, KAPI_CEREZI, KAPI_SURESI_SAAT, kapiAyari, kapiCereziUret } from "@/lib/disKapi";
import { metin, param, type AramaParametreleri } from "@/lib/form";
import { sifreDogrula } from "@/lib/sifre";

export const metadata = { title: "Dışarıdan erişim – PDKS" };

// Kaba kuvvet denemelerine karşı: 15 dakikada 5 hatalı deneme (sunucu belleğinde)
const denemeler = new Map<string, { sayi: number; ilk: number }>();
const PENCERE = 15 * 60_000;

async function kapiGiris(fd: FormData) {
  "use server";
  const h = await headers();
  const kim = h.get("x-forwarded-for")?.split(",")[0].trim() || "dis";
  const donus = metin(fd, "donus");
  const hedef = donus && donus.startsWith("/") && !donus.startsWith("//") ? donus : "/";
  const geri = (hata: string) => redirect(`/kapi?hata=${encodeURIComponent(hata)}${donus ? `&donus=${encodeURIComponent(donus)}` : ""}`);

  const d = denemeler.get(kim);
  if (d && Date.now() - d.ilk < PENCERE && d.sayi >= 5) geri("Çok sayıda hatalı deneme. 15 dakika sonra yeniden deneyin.");
  const ayar = kapiAyari();
  if (!ayar) geri("Dışarıdan erişim henüz açılmadı.");
  const eposta = (metin(fd, "eposta") ?? "").toLocaleLowerCase("tr-TR");
  const dogru = eposta === ayar!.eposta.toLocaleLowerCase("tr-TR") && sifreDogrula(metin(fd, "sifre") ?? "", ayar!.sifreOzeti);
  if (!dogru) {
    const v = denemeler.get(kim);
    if (!v || Date.now() - v.ilk > PENCERE) denemeler.set(kim, { sayi: 1, ilk: Date.now() });
    else v.sayi++;
    kayitEkle("Dışarıdan erişim: hatalı deneme", `${eposta} (${kim})`, null, "program");
    geri("E-posta veya şifre hatalı.");
  }
  denemeler.delete(kim);
  (await cookies()).set(KAPI_CEREZI, kapiCereziUret(ayar!.anahtar), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: KAPI_SURESI_SAAT * 3600,
  });
  kayitEkle("Dışarıdan erişim: kapı açıldı", kim, null, "program");
  redirect(hedef);
}

export default async function KapiSayfasi({ searchParams }: { searchParams: AramaParametreleri }) {
  await connection();
  // Ofis içinden gelindiyse kapıya gerek yok
  if (!disErisimMi(await headers())) redirect("/");
  const sp = await searchParams;
  const ayarli = !!kapiAyari();
  return (
    <main className="grid min-h-screen place-items-center bg-murekkep px-4 py-10">
      <form action={kapiGiris} className="w-full max-w-sm overflow-hidden rounded-[6px] bg-white shadow-[0_24px_64px_rgba(0,0,0,.35)]">
        <div className="flex items-center justify-between border-b border-cizgi px-6 py-3 text-[13px] text-soluk">
          <span>Dışarıdan erişim</span>
          <span className="rounded-[3px] border border-damga/40 px-1.5 font-dar text-[12px] font-semibold tabular-nums text-damga">PDKS</span>
        </div>
        <div className="px-6 pt-5 pb-6">
          <h1 className="font-dar text-[22px] leading-tight font-semibold">İş yeri dışından bağlanıyorsunuz</h1>
          <p className="mb-5 text-sm text-slate-600">Önce dışarıdan erişim e-postası ve şifresiyle girin; ardından program girişi açılır.</p>
          {param(sp, "hata") && <Bildirim tur="hata">{param(sp, "hata")}</Bildirim>}
          {ayarli ? (
            <>
              <input type="hidden" name="donus" value={param(sp, "donus") ?? ""} />
              <label className="mb-3 grid gap-1 text-sm">
                E-posta
                <Girdi name="eposta" type="email" autoComplete="username" required autoFocus />
              </label>
              <label className="mb-5 grid gap-1 text-sm">
                Şifre
                <SifreGirdi name="sifre" autoComplete="current-password" required />
              </label>
              <Buton tur="ana" className="w-full">Devam</Buton>
            </>
          ) : (
            <Bildirim tur="uyari">Dışarıdan erişim henüz açılmadı. İş yerindeki bilgisayarda Ayarlar → Dışarıdan Erişim bölümünden e-posta ve şifre belirleyin.</Bildirim>
          )}
        </div>
      </form>
    </main>
  );
}
