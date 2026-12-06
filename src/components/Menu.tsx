"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Oge = { ad: string; href?: string; ayrac?: boolean };
type Baslik = { ad: string; ikon: string; ogeler: Oge[] };
type Kisayol = { ad: string; ipucu: string; href: string; ikon: string };

/**
 * DigiAccess ana penceresindeki menü (TAnaf.AdvMainMenu1). Öğeler ve adları DigiAccess'le aynıdır;
 * yalnızca yerleşim farklıdır: kullanıcı isteğiyle üst menü çubuğu yerine sol kenar çubuğunda,
 * her başlık açılır/kapanır bölüm olarak gösterilir (DigiAccess'ten bilinçli sapma).
 */
export const MENU: Baslik[] = [
  {
    ad: "Ayarlar",
    ikon: "M10.3 4.3a1.7 1.7 0 013.4 0 1.7 1.7 0 002.6 1.1 1.7 1.7 0 012.4 2.4 1.7 1.7 0 001.1 2.6 1.7 1.7 0 010 3.4 1.7 1.7 0 00-1.1 2.6 1.7 1.7 0 01-2.4 2.4 1.7 1.7 0 00-2.6 1.1 1.7 1.7 0 01-3.4 0 1.7 1.7 0 00-2.6-1.1 1.7 1.7 0 01-2.4-2.4 1.7 1.7 0 00-1.1-2.6 1.7 1.7 0 010-3.4 1.7 1.7 0 001.1-2.6 1.7 1.7 0 012.4-2.4 1.7 1.7 0 002.6-1.1zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
    ogeler: [
      { ad: "Terminal Ayarları", href: "/bilgi-aktar?sekme=cihaz" },
      { ad: "Yuvarlatmalar", href: "/ayarlar/yuvarlatmalar" },
      { ad: "Çıkışta Yedek Al", href: "/ayarlar/yedek" },
      { ad: "", ayrac: true },
      { ad: "Program Ayarları", href: "/ayarlar" },
      { ad: "DigiAccess'ten Aktar", href: "/ayarlar/digiaccess" },
    ],
  },
  {
    ad: "Tanımlamalar",
    ikon: "M4 6h16M4 10h16M4 14h10M4 18h7",
    ogeler: [
      { ad: "Çalışma Grupları", href: "/tanimlar/gruplar" },
      { ad: "", ayrac: true },
      { ad: "Bölüm Tanımları", href: "/tanimlar/calisma-sistemleri?sekme=bolum" },
      { ad: "Servis Tanımları", href: "/tanimlar/calisma-sistemleri?sekme=servis" },
      { ad: "Görev Tanımları", href: "/tanimlar/calisma-sistemleri?sekme=gorev" },
      { ad: "Durum Tanımları", href: "/tanimlar/calisma-sistemleri?sekme=durum" },
      { ad: "", ayrac: true },
      { ad: "Firma Bilgileri", href: "/tanimlar/calisma-sistemleri?sekme=firma" },
      { ad: "Bordro Alanları", href: "/tanimlar/calisma-sistemleri?sekme=bordro" },
      { ad: "", ayrac: true },
      { ad: "Dönemler", href: "/tanimlar/donemler" },
      { ad: "Kesinti ve Kazanç Türleri", href: "/tanimlar/kazanc-kesinti" },
      { ad: "Genel Tatiller", href: "/tanimlar/tatiller" },
      { ad: "Günlük Çalışma Saatleri", href: "/tanimlar/calisma-saatleri" },
      { ad: "Yıllık Çalışma Planı", href: "/tanimlar/yillik-plan" },
      { ad: "Ceza Kesintileri", href: "/tanimlar/ceza" },
      { ad: "", ayrac: true },
      { ad: "Özel Geçiş Kartları", href: "/tanimlar/ozel-kartlar" },
    ],
  },
  {
    ad: "İşlemler",
    ikon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
    ogeler: [
      { ad: "Terminalden Gelen Bilgileri Aktar", href: "/bilgi-aktar" },
      { ad: "Giriş ve Çıkışlar", href: "/giris-cikis" },
      { ad: "Personel Bilgileri", href: "/personel" },
      { ad: "", ayrac: true },
      { ad: "Ek Kazanç ve Kesinti Girişi", href: "/avanslar" },
      { ad: "Banka Maaşı Aktarımı (Mali Müşavir)", href: "/banka-maasi" },
      { ad: "İzin Girişi", href: "/izinler" },
      { ad: "Personel Maaş Zammı", href: "/maas-zammi" },
      { ad: "Dönem Devir İşlemi", href: "/donem-devir" },
      { ad: "Asgari Geçim İndirimi Hesaplama", href: "/agi" },
      { ad: "", ayrac: true },
      { ad: "Puantaj", href: "/puantaj" },
      { ad: "", ayrac: true },
      { ad: "Kullanıcı Bilgileri", href: "/kullanicilar" },
    ],
  },
  {
    ad: "Raporlar",
    ikon: "M9 17v-2m3 2v-4m3 4v-6M5 3h14a1 1 0 011 1v16a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z",
    ogeler: [
      { ad: "Personel Listesi", href: "/raporlar/personel-listesi" },
      { ad: "Puantaj Sonuçları", href: "/puantaj-sonuclari" },
      { ad: "Genel Maaş Bordrosu", href: "/bordro" },
      { ad: "Genel Maaş Pusulası", href: "/pusula" },
      { ad: "Eksik Günler", href: "/bordro/eksik-gunler" },
      { ad: "Mesai Raporu", href: "/bordro/eksik-gunler?gorunum=mesai" },
      { ad: "Ek Kazanç ve Kesinti Raporu", href: "/raporlar/ek-kazanc-kesinti" },
      { ad: "İzinli Personel Raporu", href: "/raporlar/izinli-personel" },
      { ad: "Yıllık İzin Bakiyesi", href: "/raporlar/izin-bakiyesi?calisma=aktif" },
      { ad: "Çalışma Sistemine Göre Personel Sayısı", href: "/raporlar/personel-sayisi" },
      { ad: "Personel Çalışma Süresi", href: "/raporlar/calisma-suresi" },
      { ad: "Personel Genel Bordrosu", href: "/raporlar/personel-genel-bordro" },
    ],
  },
  {
    ad: "Araçlar",
    ikon: "M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.5-.5-.5-2.5 2.5-2.5z",
    ogeler: [
      { ad: "Yedekle", href: "/ayarlar/yedek" },
      { ad: "İşlem Kayıtları", href: "/kullanicilar/kayitlar" },
    ],
  },
  { ad: "Transfer", ikon: "M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4", ogeler: [{ ad: "Logo İçin Transfer", href: "/transfer/logo" }] },
  { ad: "Hakkında", ikon: "M12 16v-4m0-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", ogeler: [{ ad: "Hakkında", href: "/hakkinda" }] },
];

/**
 * Sık kullanılanlar: eski araç çubuğunun (TAnaf.ToolBar2) sık kullanılan düğmeleri, kenar çubuğunun en üstünde.
 * Araç çubuğundaki "Diğer" listesinin ekranları (Gruplar, Dönemler, Bölümler, Avanslar, Puantaj Sonuçları,
 * Banka Maaşı) menü başlıklarının altında zaten bulunduğu için ayrıca tekrarlanmaz.
 */
const KISAYOL: Kisayol[] = [
  // Ana pencere (Bugün); DigiAccess'te yok, kullanıcı isteğiyle eklendi
  { ad: "Bugün", ipucu: "Ana Pencere: bugün gelenler", href: "/", ikon: "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" },
  { ad: "Bilgi Aktar", ipucu: "Terminalden Gelen Bilgileri Aktar", href: "/bilgi-aktar", ikon: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" },
  { ad: "Giriş-Çıkışlar", ipucu: "Genel Giriş Çıkışlar", href: "/giris-cikis", ikon: "M11 16l-4-4m0 0l4-4m-4 4h14M13 20H5a2 2 0 01-2-2V6a2 2 0 012-2h8" },
  { ad: "Per. Bilgileri", ipucu: "Personel Bilgileri", href: "/personel", ikon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
  { ad: "Puantaj", ipucu: "Günlük ve Aylık Puantaj", href: "/puantaj", ikon: "M9 7h6m-6 4h6m-6 4h4M5 3h14a1 1 0 011 1v16a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z" },
  { ad: "Bordro", ipucu: "Genel Maaş Bordrosu", href: "/bordro", ikon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" },
  { ad: "Pusula", ipucu: "Genel Maaş Pusulası", href: "/pusula", ikon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.6a1 1 0 01.7.3l5.4 5.4a1 1 0 01.3.7V19a2 2 0 01-2 2z" },
];

const BOLUM = { menu: MENU, kisayol: KISAYOL, rozet: "PDKS", alt: "Personel Devam Kontrol", ana: "/" };

function Ikon({ d, className = "h-[18px] w-[18px]" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden>
      <path d={d} />
    </svg>
  );
}

/**
 * Bağlantının şu anki adrese uygunluğu: aynı yol + bağlantıdaki bütün arama parametreleri tutuyorsa en yüksek
 * (parametresi çok olan daha özel), alt sayfadaysa (ör. /personel/kaydirma → /personel) yol uzunluğu kadar, değilse -1.
 */
function uygunluk(href: string, yol: string, arama: URLSearchParams) {
  const [y, q] = href.split("?");
  const p = new URLSearchParams(q ?? "");
  for (const [ad, deger] of p) if (arama.get(ad) !== deger) return -1;
  if (yol === y) return 1000 + p.size;
  if (y !== "/" && yol.startsWith(y + "/")) return y.length;
  return -1;
}

/** Listedeki bağlantılardan şu anki sayfaya en uygun olanı (yoksa null) */
function enUygun(hrefler: string[], yol: string, arama: URLSearchParams) {
  let en: string | null = null;
  let puan = -1;
  for (const h of hrefler) {
    const u = uygunluk(h, yol, arama);
    if (u > puan) {
      puan = u;
      en = h;
    }
  }
  return en;
}

const menuHref = (menu: Baslik[]) => menu.flatMap((m) => m.ogeler.flatMap((o) => (o.href ? [o.href] : [])));
const acikBasliklar = (menu: Baslik[], href: string | null) => menu.filter((m) => m.ogeler.some((o) => o.href === href)).map((m) => m.ad);

const ogeSinifi = (aktif: boolean) =>
  `flex items-center gap-2.5 rounded-[4px] px-2.5 py-1.5 text-[13px] leading-snug ${
    aktif ? "bg-damga font-semibold text-white" : "text-white/85 hover:bg-white/10 hover:text-white"
  }`;

/** Sol kenar çubuğu: masaüstünde sabit, dar ekranda üst çubuktaki "Menü" düğmesiyle açılan çekmece */
export function AnaMenu({ firma, kullanici }: { firma: string; kullanici: string }) {
  const b = BOLUM;
  const menu = b.menu;
  const kisayol = b.kisayol;
  const yol = usePathname();
  const arama = useSearchParams();
  const aramaMetni = arama.toString();

  const aktifMenu = enUygun(menuHref(menu), yol, arama);
  const aktifKisayol = enUygun(
    kisayol.map((k) => k.href),
    yol,
    arama,
  );

  // Açık başlıklar: başta etkin sayfanın başlığı; sayfa değişince yenisinin başlığı da açılır, kullanıcının açtıkları açık kalır
  const [acik, setAcik] = useState<string[]>(() => acikBasliklar(menu, aktifMenu));
  const [cekmece, setCekmece] = useState(false);
  const menuDugmesi = useRef<HTMLButtonElement>(null);

  const [oncekiAdres, setOncekiAdres] = useState(`${yol}?${aramaMetni}`);
  if (`${yol}?${aramaMetni}` !== oncekiAdres) {
    setOncekiAdres(`${yol}?${aramaMetni}`);
    setCekmece(false);
    const yeni = acikBasliklar(menu, aktifMenu).filter((a) => !acik.includes(a));
    if (yeni.length) setAcik([...acik, ...yeni]);
  }

  // Esc çekmeceyi kapatır ve odağı "Menü" düğmesine geri verir
  useEffect(() => {
    if (!cekmece) return;
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setCekmece(false);
      menuDugmesi.current?.focus();
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [cekmece]);

  const degistir = (ad: string) => setAcik(acik.includes(ad) ? acik.filter((a) => a !== ad) : [...acik, ad]);

  return (
    <>
      {/* Dar ekran: üst çubuk */}
      <div className="sticky top-0 z-30 flex items-center gap-2 bg-murekkep px-3 py-1.5 text-white md:hidden print:hidden">
        <button
          ref={menuDugmesi}
          type="button"
          onClick={() => setCekmece(true)}
          aria-expanded={cekmece}
          aria-controls="ana-menu"
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/30 px-2.5 text-xs hover:bg-white/10"
        >
          <Ikon d="M4 6h16M4 12h16M4 18h16" className="h-4 w-4" />
          Menü
        </button>
        <Link href={b.ana} className="flex min-w-0 items-center gap-2 font-semibold">
          <span className="rounded-[3px] border border-white/30 px-1.5 font-dar text-[12px] font-semibold tabular-nums">{b.rozet}</span>
          <span className="truncate font-dar text-[15px]">{firma || "Personel Devam Kontrol Sistemi"}</span>
        </Link>
      </div>

      {/* Dar ekran: çekmece açıkken arka plan; tıklayınca kapanır */}
      {cekmece && <div className="fixed inset-0 z-40 bg-murekkep/40 md:hidden print:hidden" onClick={() => setCekmece(false)} aria-hidden />}

      <aside
        id="ana-menu"
        aria-label="Ana menü"
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col bg-murekkep text-white transition-transform duration-150 md:sticky md:top-0 md:z-auto md:h-screen md:w-[248px] md:max-w-none md:shrink-0 md:translate-x-0 md:visible print:hidden ${
          cekmece ? "translate-x-0 shadow-[0_8px_24px_rgba(24,32,46,.3)]" : "invisible -translate-x-full"
        }`}
      >
        {/* Başlık */}
        <div className="flex items-start justify-between gap-2 border-b border-white/10 px-3 py-3">
          <Link href={b.ana} className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="rounded-[3px] border border-white/30 px-1.5 font-dar text-[12px] font-semibold tabular-nums">{b.rozet}</span>
              <span className="truncate font-dar text-[13px] text-white/70">{b.alt}</span>
            </span>
            {firma && <span className="mt-1 block truncate font-dar text-[15px] font-semibold">{firma}</span>}
          </Link>
          <button
            type="button"
            onClick={() => {
              setCekmece(false);
              menuDugmesi.current?.focus();
            }}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-white/80 hover:bg-white/10 md:hidden"
            aria-label="Menüyü kapat"
          >
            <Ikon d="M6 6l12 12M18 6L6 18" className="h-4 w-4" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
          {/* Sık kullanılanlar (eski araç çubuğu) */}
          <p className="px-2.5 pb-1 text-[11px] text-white/55">Sık kullanılanlar</p>
          <ul className="space-y-0.5">
            {kisayol.map((k) => (
              <li key={k.href}>
                <Link href={k.href} title={k.ipucu} aria-current={aktifKisayol === k.href ? "page" : undefined} className={ogeSinifi(aktifKisayol === k.href)}>
                  <Ikon d={k.ikon} />
                  <span className="truncate">{k.ad}</span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Menü (PDKS'te DigiAccess menüsü): başlıklar açılır/kapanır */}
          <p className="mt-4 border-t border-white/10 px-2.5 pt-3 pb-1 text-[11px] text-white/55">Menü</p>
          <ul className="space-y-0.5">
            {menu.map((m) => {
              const tek = m.ogeler.length === 1 && m.ogeler[0].ad === m.ad ? m.ogeler[0] : null;
              if (tek) {
                const aktif = aktifMenu === tek.href;
                return (
                  <li key={m.ad}>
                    <Link href={tek.href!} aria-current={aktif ? "page" : undefined} className={ogeSinifi(aktif)}>
                      <Ikon d={m.ikon} />
                      <span className="truncate">{m.ad}</span>
                    </Link>
                  </li>
                );
              }
              const acikMi = acik.includes(m.ad);
              const icindeAktif = m.ogeler.some((o) => o.href === aktifMenu);
              const kimlik = `menu-${menu.indexOf(m)}`;
              return (
                <li key={m.ad}>
                  <button
                    type="button"
                    onClick={() => degistir(m.ad)}
                    aria-expanded={acikMi}
                    aria-controls={kimlik}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-1.5 text-left text-[13px] hover:bg-white/10 ${icindeAktif ? "font-semibold text-white" : "text-white/85"}`}
                  >
                    <Ikon d={m.ikon} />
                    <span className="flex-1 truncate">{m.ad}</span>
                    <Ikon d="M9 6l6 6-6 6" className={`h-3.5 w-3.5 text-white/55 transition-transform duration-150 ${acikMi ? "rotate-90" : ""}`} />
                  </button>
                  <ul id={kimlik} hidden={!acikMi} className="mt-0.5 mb-1 ml-[19px] space-y-0.5 border-l border-white/15 pl-2">
                    {m.ogeler.map((o, i) =>
                      o.ayrac ? (
                        <li key={i} role="separator" className="mx-2.5 my-1 border-t border-white/10" />
                      ) : (
                        <li key={o.ad}>
                          <Link href={o.href!} aria-current={aktifMenu === o.href ? "page" : undefined} className={ogeSinifi(aktifMenu === o.href)}>
                            {o.ad}
                          </Link>
                        </li>
                      ),
                    )}
                  </ul>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Kullanıcı ve çıkış */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3 py-2.5 text-xs">
          <span className="min-w-0 truncate text-white/80" title={kullanici}>
            {kullanici}
          </span>
          <form action="/cikis" method="post">
            <button className="h-7 shrink-0 cursor-pointer rounded-[4px] border border-white/30 px-2.5 hover:bg-white/10">Çıkış</button>
          </form>
        </div>
      </aside>
    </>
  );
}
