import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SifreGirdi } from "@/components/SifreGirdi";
import { Bildirim, Buton, Girdi } from "@/components/ui";
import { girisYap, kullaniciVarMi, mevcutKullanici } from "@/lib/auth";
import { demoGirisIslem } from "@/app/demo/actions";
import { ayarOku } from "@/lib/db";
import { DEMO, DEMO_KULLANICI, DEMO_SIFRE } from "@/lib/demo";
import { demoHazirla } from "@/lib/demo/tohum";
import { metin, param, type AramaParametreleri } from "@/lib/form";

export const metadata = { title: "Giriş – PDKS" };

async function giris(fd: FormData) {
  "use server";
  const donus = metin(fd, "donus");
  const hata = await girisYap(metin(fd, "kullanici_adi") ?? "", metin(fd, "sifre") ?? "");
  // Sadece site içi adreslere dön
  const hedef = donus && donus.startsWith("/") && !donus.startsWith("//") ? donus : "/";
  if (hata) redirect(`/giris?hata=${encodeURIComponent(hata)}${donus ? `&donus=${encodeURIComponent(donus)}` : ""}`);
  redirect(hedef);
}

export default async function GirisSayfasi({ searchParams }: { searchParams: AramaParametreleri }) {
  // Kurulum durumu ve oturum her istekte kontrol edilmeli
  await connection();
  demoHazirla();
  if (!kullaniciVarMi()) redirect("/kurulum");
  if (await mevcutKullanici()) redirect("/");
  const sp = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center bg-murekkep px-4 py-10">
      <form action={giris} className="w-full max-w-sm overflow-hidden rounded-[6px] bg-white shadow-[0_24px_64px_rgba(0,0,0,.35)]">
        <div className="flex items-center justify-between border-b border-cizgi px-6 py-3 text-[13px] text-soluk"><span>Kullanıcı Girişi</span><span className="rounded-[3px] border border-damga/40 px-1.5 font-dar text-[12px] font-semibold tabular-nums text-damga">PDKS</span></div>
        <div className="px-6 pt-5 pb-6">
          <h1 className="font-dar text-[22px] leading-tight font-semibold">{ayarOku("firma_adi") ?? "PDKS"}</h1>
          <p className="mb-5 text-sm text-slate-600">Personel Devam Kontrol Sistemi</p>
          {param(sp, "hata") && <Bildirim tur="hata">{param(sp, "hata")}</Bildirim>}
          {param(sp, "mesaj") && <Bildirim tur="bilgi">{param(sp, "mesaj")}</Bildirim>}
          <input type="hidden" name="donus" value={param(sp, "donus") ?? ""} />
          <label className="mb-3 grid gap-1 text-sm">
            Kullanıcı adı
            <Girdi name="kullanici_adi" autoComplete="username" required autoFocus defaultValue={DEMO ? DEMO_KULLANICI : undefined} />
          </label>
          <label className="mb-5 grid gap-1 text-sm">
            Şifre
            <SifreGirdi name="sifre" autoComplete="current-password" required />
          </label>
          <Buton tur="ana" className="w-full">Giriş</Buton>
          {DEMO && (
            <div className="mt-5 rounded-[4px] border border-amber-300 bg-amber-50 px-3 py-3 text-[13px] text-amber-950">
              <p className="mb-2">
                <b>Demo sürümü.</b> Kişiler ve kayıtlar kurgusaldır. Kullanıcı adı <b>{DEMO_KULLANICI}</b>, şifre <b>{DEMO_SIFRE}</b>.
              </p>
              <Buton tur="ikincil" className="w-full" formAction={demoGirisIslem} formNoValidate>Demo hesabıyla gir</Buton>
            </div>
          )}
        </div>
      </form>
    </main>
  );
}
