import { BasariBildirimi } from "./BasariBildirimi";
import { Bildirim } from "./ui";

// Her sunucu çiziminde artan sayı: bildirim her işlemden sonra yeniden kurulur
let sayac = 0;
const istekNo = () => ++sayac;

export function Mesajlar({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const m = typeof sp.mesaj === "string" ? sp.mesaj : undefined;
  const h = typeof sp.hata === "string" ? sp.hata : undefined;
  const y = sp.yetki === "yok";
  return (
    <>
      {/* Başarı: sağ altta kısa süreli bildirim. Hata ve yetki uyarısı: sayfada kalır, ne yapılacağını söyler */}
      {m && <BasariBildirimi key={`${m}|${istekNo()}`} mesaj={m} />}
      {h && <Bildirim tur="hata">{h}</Bildirim>}
      {y && <Bildirim tur="uyari">Bu işlem için yetkiniz yok.</Bildirim>}
    </>
  );
}
