import { NextResponse, type NextRequest } from "next/server";
import { disAdres, disErisimMi, KAPI_CEREZI, kapiAyari, kapiCereziGecerli } from "@/lib/disKapi";

// Oturum gerektirmeyen yollar (dışarıdan gelindiğinde bunlar da kapının arkasındadır)
const ACIK = /^\/(giris|kurulum|api\/ajan)(\/|$)/;

// 1) İnternetten (Tailscale Funnel) gelen istek önce dış erişim kapısından geçer.
// 2) Hızlı ön kontrol: oturum çerezi yoksa giriş sayfasına yönlendir.
//    Asıl oturum doğrulaması her sayfa ve işlemde yetki() ile yapılır.
export function proxy(request: NextRequest) {
  const yol = request.nextUrl.pathname;
  const dis = disErisimMi(request.headers);
  // Funnel isteği uygulamaya yerelden http olarak gelir; dışarıya verilen adres https ve ts.net olmalı
  const tsAdresi = disAdres(request.headers);
  const kok = tsAdresi ? `https://${tsAdresi}` : request.url;
  if (dis && yol !== "/kapi") {
    const ayar = kapiAyari();
    if (!ayar || !kapiCereziGecerli(request.cookies.get(KAPI_CEREZI)?.value, ayar.anahtar)) {
      if (yol.startsWith("/api/")) return new NextResponse("Dışarıdan erişim kapısı", { status: 401 });
      const url = new URL("/kapi", kok);
      if (yol !== "/") url.searchParams.set("donus", yol + request.nextUrl.search);
      return NextResponse.redirect(url);
    }
  }
  if (yol === "/kapi" || ACIK.test(yol)) return NextResponse.next();
  if (!request.cookies.has("pdks_oturum")) {
    const url = new URL("/giris", kok);
    if (yol !== "/") url.searchParams.set("donus", yol);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Yazı tipleri giriş sayfasında da (oturum yokken) yüklenebilmeli
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|fonts/).*)"],
};
