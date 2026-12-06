"use server";

import { redirect } from "next/navigation";
import { girisYap, yetki } from "@/lib/auth";
import { DEMO, DEMO_KULLANICI, DEMO_SIFRE } from "@/lib/demo";
import { demoSifirla } from "@/lib/demo/tohum";

/** Giriş sayfasındaki "Demo hesabıyla gir" düğmesi */
export async function demoGirisIslem() {
  if (!DEMO) redirect("/giris");
  const hata = await girisYap(DEMO_KULLANICI, DEMO_SIFRE);
  if (hata) redirect(`/giris?hata=${encodeURIComponent(hata)}`);
  redirect("/");
}

/** Bütün değişiklikleri silip örnek veriyi baştan yükler; oturumlar da silindiği için girişe döner */
export async function demoSifirlaIslem() {
  await yetki();
  if (!DEMO) redirect("/");
  const oldu = demoSifirla();
  redirect(`/giris?${oldu ? "mesaj" : "hata"}=${encodeURIComponent(oldu ? "Örnek veri yeniden yüklendi. Demo hesabıyla tekrar girebilirsiniz." : "Veri az önce sıfırlandı; bir dakika sonra yeniden deneyin.")}`);
}
