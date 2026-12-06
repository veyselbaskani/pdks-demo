"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Sayfa yüklenirken ekranın en üstünde ince ilerleme çubuğu. Ekranlar sunucuda hazırlandığı için bir bağlantıya
 * veya süzgeç formunun "Göster"ine basıldığında yeni sayfa gelene kadar hiçbir şey olmuyormuş gibi görünürdü.
 * Yeni adres yüklenince (yol ya da arama parametreleri değişince) kaybolur; 15 sn içinde değişmezse de kapanır.
 * Sunucu işlemi gönderen formlar bunu değil, basılan düğmedeki dönen işareti kullanır (Buton).
 */
export function GezinmeCubugu() {
  const yol = usePathname();
  const arama = useSearchParams();
  const adres = `${yol}?${arama}`;
  const [yukleniyor, setYukleniyor] = useState(false);

  // Yeni sayfa geldi
  const [oncekiAdres, setOncekiAdres] = useState(adres);
  if (adres !== oncekiAdres) {
    setOncekiAdres(adres);
    setYukleniyor(false);
  }

  useEffect(() => {
    const simdiki = () => `${location.pathname}?${new URLSearchParams(location.search)}`;
    const basla = (hedef: URL) => {
      if (hedef.origin !== location.origin) return;
      if (`${hedef.pathname}?${new URLSearchParams(hedef.search)}` === simdiki()) return;
      // Excel / yedek indirmeleri sayfa değiştirmez
      if (hedef.pathname.startsWith("/api/")) return;
      setYukleniyor(true);
    };
    const tik = (e: MouseEvent) => {
      // Yakalama aşamasında dinlenir: Link tıklamayı kendisi işleyip preventDefault çağırır
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      basla(new URL(a.href));
    };
    const gonder = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      // Yalnızca adres çubuğuna giden (GET) formlar; sunucu işlemleri düğmede gösterilir
      const yontem = (e.submitter?.getAttribute("formmethod") ?? f.getAttribute("method") ?? "get").toLowerCase();
      const eylem = e.submitter?.getAttribute("formaction") ?? f.getAttribute("action");
      if (yontem !== "get" || (eylem && eylem.startsWith("javascript:"))) return;
      try {
        const u = new URL(eylem || location.pathname, location.href);
        u.search = new URLSearchParams(new FormData(f, e.submitter) as unknown as Record<string, string>).toString();
        basla(u);
      } catch {
        setYukleniyor(true);
      }
    };
    document.addEventListener("click", tik, true);
    document.addEventListener("submit", gonder, true);
    return () => {
      document.removeEventListener("click", tik, true);
      document.removeEventListener("submit", gonder, true);
    };
  }, []);

  useEffect(() => {
    if (!yukleniyor) return;
    const t = setTimeout(() => setYukleniyor(false), 15000);
    return () => clearTimeout(t);
  }, [yukleniyor]);

  return (
    <div role="progressbar" aria-label="Sayfa yükleniyor" aria-hidden={!yukleniyor} className={`pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden print:hidden ${yukleniyor ? "" : "hidden"}`}>
      <div className="gezinme-cubugu h-full w-1/3 bg-damga" />
    </div>
  );
}
