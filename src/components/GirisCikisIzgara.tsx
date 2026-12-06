"use client";

import { useEffect, useMemo, useState } from "react";
import { gcKaydetIslem, gcSilIslem, gcTopluEkleIslem, gcTumunuSilIslem } from "@/app/(uygulama)/personel/actions";
import { onayIste } from "./Onay";
import { Pencerecik } from "./Pencerecik";
import { PersonelSecici } from "./PersonelSecici";
import { haftaSonuMu } from "@/lib/pdks/zaman";
import { Alan, Buton, Damga, Girdi, Secim, TarihGun } from "./ui";

export interface GcSatiri {
  anahtar: string;
  kart: string;
  kartGoster: string;
  ad: string;
  soyad: string;
  giris: string | null;
  girisTur: string;
  cikis: string | null;
  cikisTur: string;
  /** Puantaj günü (okuması eksik tarafta tarih ve gün adı bundan yazılır) */
  gun?: string;
  grup: string | null;
  bolum: string | null;
}

export interface EklePersoneli {
  id: number;
  kart: string;
  ad: string;
  org: Record<"grup" | "bolum" | "servis" | "durum" | "gorev" | "firma", number | null>;
}

type Secenek = { deger: string | number; ad: string };
const ORG = [
  ["grup", "Grup"],
  ["bolum", "Bölüm"],
  ["servis", "Servis"],
  ["durum", "Durum"],
  ["gorev", "Görev"],
  ["firma", "Firma"],
] as const;

const tarih = (z: string | null) => (z ? `${z.slice(8, 10)}.${z.slice(5, 7)}.${z.slice(0, 4)}` : "");
const saat = (z: string | null) => (z ? z.slice(11, 16) : "");
const bugun = () => new Date().toLocaleDateString("sv-SE");

/**
 * DigiAccess "Giriş ve Çıkışlar" ızgarası: satır seçilir, çift tık veya Değiştir ile Giriş Çıkış Düzeltme
 * penceresi açılır; İşlemler menüsü ve sağ tık menüsünde Sil, Tümünü Sil, Listedeki Kayıtları Sil, Yeni Ekle,
 * Değiştir, Rapor ve Transfer (Excel) bulunur.
 */
export function GirisCikisIzgara({
  satirlar,
  yaz,
  donus,
  excelHref,
  personeller,
  secenekler,
  ilkPencere,
}: {
  satirlar: GcSatiri[];
  yaz: boolean;
  donus: string;
  excelHref: string;
  personeller: EklePersoneli[];
  secenekler: Record<(typeof ORG)[number][0], Secenek[]>;
  ilkPencere?: "ekle";
}) {
  const [seciliAnahtar, setSecili] = useState<string | null>(satirlar[0]?.anahtar ?? null);
  // Liste yenilenince (kayıt sonrası) seçili satır kaybolursa ilk satır seçilir
  const secili = satirlar.some((s) => s.anahtar === seciliAnahtar) ? seciliAnahtar : (satirlar[0]?.anahtar ?? null);
  const [isaretli, setIsaretli] = useState<Set<string>>(new Set());
  const [pencere, setPencere] = useState<null | "duzelt" | "ekle" | "tumunu">(ilkPencere ?? null);
  const [sagTik, setSagTik] = useState<{ x: number; y: number } | null>(null);
  const [silinecek, setSilinecek] = useState<{ tum: boolean; ciftler: string[] }>({ tum: false, ciftler: [] });
  const satir = satirlar.find((s) => s.anahtar === secili);

  useEffect(() => {
    if (!sagTik) return;
    const kapat = () => setSagTik(null);
    window.addEventListener("click", kapat);
    window.addEventListener("scroll", kapat, true);
    return () => {
      window.removeEventListener("click", kapat);
      window.removeEventListener("scroll", kapat, true);
    };
  }, [sagTik]);

  const cift = (s: GcSatiri) => `${s.kart}|${[s.giris, s.cikis].filter(Boolean).join("|")}`;
  const sil = async (tum: boolean) => {
    const hedef = tum ? satirlar : satirlar.filter((s) => isaretli.has(s.anahtar) || (!isaretli.size && s.anahtar === secili));
    if (!hedef.length) return;
    const soru = tum ? `Listedeki ${hedef.length} kaydın tümü silinsin mi?` : hedef.length === 1 ? `${hedef[0].kartGoster} ${hedef[0].ad} ${hedef[0].soyad} — ${tarih(hedef[0].giris ?? hedef[0].cikis)} kaydı silinsin mi?` : `Seçilen ${hedef.length} kayıt silinsin mi?`;
    if (!(await onayIste(`${soru}\nSilinen okumalar iz bırakarak iptal edilir.`, { evet: "Sil" }))) return;
    setSilinecek({ tum, ciftler: hedef.map(cift) });
    setTimeout(() => (document.getElementById("gc-sil-formu") as HTMLFormElement | null)?.requestSubmit(), 0);
  };

  const menu: { ad: string; tus?: string; yap: () => void; kapali?: boolean; tehlike?: boolean }[] = [
    { ad: "Yeni Ekle", yap: () => setPencere("ekle"), kapali: !yaz },
    { ad: "Değiştir", tus: "Enter", yap: () => satir && setPencere("duzelt"), kapali: !yaz || !satir },
    { ad: "Sil", tus: "Del", yap: () => void sil(false), kapali: !yaz || (!satir && !isaretli.size), tehlike: true },
    { ad: "Listedeki Kayıtları Sil", yap: () => void sil(true), kapali: !yaz || !satirlar.length, tehlike: true },
    { ad: "Tümünü Sil", yap: () => setPencere("tumunu"), kapali: !yaz, tehlike: true },
    { ad: "Rapor", yap: () => window.print() },
    { ad: "Transfer (Microsoft Excel)", yap: () => (window.location.href = excelHref) },
  ];

  const tusIsle = (e: React.KeyboardEvent) => {
    const i = satirlar.findIndex((s) => s.anahtar === secili);
    if (e.key === "ArrowDown" && i < satirlar.length - 1) setSecili(satirlar[i + 1].anahtar);
    else if (e.key === "ArrowUp" && i > 0) setSecili(satirlar[i - 1].anahtar);
    else if (e.key === "Enter" && satir && yaz) setPencere("duzelt");
    else if (e.key === "Delete" && yaz) void sil(false);
    else return;
    e.preventDefault();
  };

  return (
    <div>
      {/* Pencerenin İşlemler menüsü */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-t-[6px] border border-b-0 border-cizgi bg-kagit px-2 py-1.5 print:hidden">
        <span className="px-1 text-[13px] font-medium text-soluk">İşlemler:</span>
        {menu.map((m) => (
          <Buton key={m.ad} type="button" kucuk tur={m.ad === "Yeni Ekle" ? "ana" : m.tehlike ? "tehlikeCizgi" : "ikincil"} disabled={m.kapali} onClick={m.yap}>
            {m.ad}
          </Buton>
        ))}
      </div>

      <div
        tabIndex={0}
        onKeyDown={tusIsle}
        className="max-h-[62vh] overflow-auto rounded-b-[6px] border border-cizgi bg-white outline-none focus-visible:ring-2 focus-visible:ring-damga/30 print:max-h-none print:overflow-visible print:border-0"
      >
        <table className="w-full border-collapse text-[13px] select-none print:text-[9px]">
          <thead>
            <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-[1] [&>th]:border-b [&>th]:border-cizgi [&>th]:bg-kagit [&>th]:px-2.5 [&>th]:py-2 [&>th]:text-left [&>th]:text-xs [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-soluk print:[&>th]:static">
              <th className="w-8 print:hidden">
                <input
                  type="checkbox"
                  aria-label="Hepsini seç"
                  className="accent-damga"
                  checked={!!satirlar.length && isaretli.size === satirlar.length}
                  onChange={(e) => setIsaretli(e.target.checked ? new Set(satirlar.map((s) => s.anahtar)) : new Set())}
                />
              </th>
              <th>Kart No</th><th>Adı</th><th>Soyadı</th><th>Giriş Tarihi</th><th>Giriş Saati</th><th>Tuş</th><th>Çıkış Tarihi</th><th>Çıkış Saati</th><th>Tuş</th><th>Grubu</th><th>Bölümü</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map((s) => {
              const on = s.anahtar === secili;
              return (
                <tr
                  key={s.anahtar}
                  onClick={() => setSecili(s.anahtar)}
                  onDoubleClick={() => {
                    setSecili(s.anahtar);
                    if (yaz) setPencere("duzelt");
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setSecili(s.anahtar);
                    setSagTik({ x: e.clientX, y: e.clientY });
                  }}
                  aria-selected={on}
                  className={`cursor-default [&>td]:border-b [&>td]:border-cizgi [&>td]:px-2.5 [&>td]:py-[5px] [&>td]:whitespace-nowrap print:[&>td]:py-[2px] ${
                    on ? "bg-damga-acik [&>td:first-child]:shadow-[inset_3px_0_0_var(--damga)]" : haftaSonuMu(s.gun) ? "bg-kagit/70 hover:bg-slate-50" : "hover:bg-slate-50"
                  }`}
                >
                  <td className="print:hidden" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Seç: ${s.kartGoster} ${s.ad} ${s.soyad}`}
                      className="h-4 w-4 accent-damga"
                      checked={isaretli.has(s.anahtar)}
                      onChange={(e) => {
                        const y = new Set(isaretli);
                        if (e.target.checked) y.add(s.anahtar);
                        else y.delete(s.anahtar);
                        setIsaretli(y);
                      }}
                    />
                  </td>
                  <td className="rakam">{s.kartGoster}</td>
                  <td>{s.ad}</td>
                  <td>{s.soyad}</td>
                  <td><TarihGun tarih={s.giris ?? s.gun} /></td>
                  <td><Damga saat={saat(s.giris)} elle={s.girisTur === "E"} eksik={!s.giris || !s.cikis} /></td>
                  <td className="rakam text-soluk">{s.giris && s.girisTur !== "E" ? "0" : ""}</td>
                  <td><TarihGun tarih={s.cikis ?? s.gun} /></td>
                  <td><Damga saat={saat(s.cikis)} elle={s.cikisTur === "E"} eksik={!s.giris || !s.cikis} /></td>
                  <td className="rakam text-soluk">{s.cikis && s.cikisTur !== "E" ? "0" : ""}</td>
                  <td>{s.grup}</td>
                  <td>{s.bolum}</td>
                </tr>
              );
            })}
            {!satirlar.length && (
              <tr>
                <td colSpan={12} className="px-3 py-10 text-center text-soluk">
                  Bu seçimle kayıt bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Sağ tık menüsü */}
      {sagTik && (
        <div
          role="menu"
          className="fixed z-50 min-w-56 rounded-[6px] border border-cizgi bg-white py-1 text-sm shadow-[0_8px_24px_rgba(24,32,46,.16)]"
          style={{ left: Math.min(sagTik.x, window.innerWidth - 240), top: Math.min(sagTik.y, window.innerHeight - 260) }}
        >
          {menu.map((m) => (
            <button
              key={m.ad}
              type="button"
              role="menuitem"
              disabled={m.kapali}
              onClick={() => {
                setSagTik(null);
                m.yap();
              }}
              className={`flex w-full items-center justify-between gap-6 px-3 py-1.5 text-left hover:bg-damga hover:text-white disabled:text-slate-400 disabled:hover:bg-transparent ${m.tehlike ? "text-k-devamsiz" : ""}`}
            >
              {m.ad}
              {m.tus && <span className="text-xs opacity-60">{m.tus}</span>}
            </button>
          ))}
        </div>
      )}

      {/* Silme formu (Sil / Listedeki Kayıtları Sil) */}
      <form id="gc-sil-formu" action={gcSilIslem} className="hidden">
        <input type="hidden" name="donus" value={donus} />
        {silinecek.tum && <input type="hidden" name="hepsi" value="on" />}
        {silinecek.ciftler.map((c, i) => (
          <input key={i} type="hidden" name={silinecek.tum ? "tum" : "cift"} value={c} />
        ))}
      </form>

      {/* Giriş Çıkış Düzeltme (TGCDUZELTF) */}
      <Pencerecik baslik="Giriş Çıkış Düzeltme" acik={pencere === "duzelt" && !!satir} kapat={() => setPencere(null)}>
        {satir && <DuzeltFormu s={satir} donus={donus} kapat={() => setPencere(null)} />}
      </Pencerecik>

      {/* Giriş Çıkış Ekleme (TGCEKLEF) */}
      <Pencerecik baslik="Giriş Çıkış Ekleme" acik={pencere === "ekle"} kapat={() => setPencere(null)} genislik="max-w-3xl">
        <EkleFormu personeller={personeller} secenekler={secenekler} donus={donus} kapat={() => setPencere(null)} />
      </Pencerecik>

      {/* Tümünü Sil onayı */}
      <Pencerecik baslik="Tümünü Sil" acik={pencere === "tumunu"} kapat={() => setPencere(null)} genislik="max-w-md">
        <form action={gcTumunuSilIslem} className="space-y-3 text-sm">
          <input type="hidden" name="donus" value={donus} />
          <p>Kapatılmamış dönemlerdeki <b>bütün personelin bütün giriş-çıkışları</b> silinir (yalnız bu listedekiler değil). Okumalar iz bırakarak iptal edilir.</p>
          <Alan etiket="Onaylamak için TÜMÜNÜ SİL yazın"><Girdi name="onay" autoComplete="off" required /></Alan>
          <div className="flex justify-end gap-2">
            <Buton type="button" onClick={() => setPencere(null)}>İptal</Buton>
            <Buton tur="tehlike">Tümünü Sil</Buton>
          </div>
        </form>
      </Pencerecik>
    </div>
  );
}

export function DuzeltFormu({ s, donus, kapat }: { s: GcSatiri; donus: string; kapat: () => void }) {
  const t0 = (s.giris ?? s.cikis ?? "").slice(0, 10) || bugun();
  return (
    <form action={gcKaydetIslem} className="space-y-3">
      <input type="hidden" name="donus" value={donus} />
      <input type="hidden" name="kart" value={s.kart} />
      <input type="hidden" name="eski_giris" value={s.giris ?? ""} />
      <input type="hidden" name="eski_cikis" value={s.cikis ?? ""} />
      <div className="grid grid-cols-[110px_1fr_1fr] gap-3">
        <Alan etiket="Kart Numarası"><Girdi value={s.kartGoster} disabled className="rakam" /></Alan>
        <Alan etiket="Adı"><Girdi value={s.ad} disabled /></Alan>
        <Alan etiket="Soyadı"><Girdi value={s.soyad} disabled /></Alan>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Alan etiket="Giriş Tarihi"><Girdi type="date" name="gtarih" defaultValue={(s.giris ?? "").slice(0, 10) || t0} /></Alan>
        <Alan etiket="Giriş Saati"><Girdi type="time" name="gsaat" defaultValue={saat(s.giris)} autoFocus /></Alan>
        <Alan etiket="Çıkış Tarihi"><Girdi type="date" name="ctarih" defaultValue={(s.cikis ?? "").slice(0, 10) || t0} /></Alan>
        <Alan etiket="Çıkış Saati"><Girdi type="time" name="csaat" defaultValue={saat(s.cikis)} /></Alan>
      </div>
      <p className="text-xs text-soluk">Değiştirilen okumalar silinmez, iz bırakarak iptal edilir; yeni saatler &quot;E&quot; (elle) olarak işaretlenir.</p>
      <div className="flex justify-end gap-2">
        <Buton type="button" onClick={kapat}>İptal</Buton>
        <Buton tur="ana">Kaydet</Buton>
      </div>
    </form>
  );
}

function EkleFormu({ personeller, secenekler, donus, kapat }: { personeller: EklePersoneli[]; secenekler: Record<(typeof ORG)[number][0], Secenek[]>; donus: string; kapat: () => void }) {
  const [suzgec, setSuzgec] = useState<Partial<Record<(typeof ORG)[number][0], string>>>({});
  const gorunur = useMemo(
    () => new Set(personeller.filter((p) => ORG.every(([k]) => !suzgec[k] || String(p.org[k] ?? "") === suzgec[k])).map((p) => p.id)),
    [personeller, suzgec],
  );
  return (
    <form action={gcTopluEkleIslem} className="space-y-4">
      <input type="hidden" name="donus" value={donus} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
        {ORG.map(([k, ad]) => (
          <Alan key={k} etiket={ad}>
            <Secim value={suzgec[k] ?? ""} onChange={(e) => setSuzgec({ ...suzgec, [k]: e.target.value || undefined })} bos="Tümü" secenekler={secenekler[k]} />
          </Alan>
        ))}
      </div>
      <PersonelSecici personeller={personeller} gorunur={gorunur} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid grid-cols-[1fr_1fr_90px] gap-2">
          <Alan etiket="Giriş Tarihi"><Girdi type="date" name="gtarih" defaultValue={bugun()} /></Alan>
          <Alan etiket="Giriş Saati"><Girdi type="time" name="gsaat" /></Alan>
          <Alan etiket="Tolerans ± dk"><Girdi type="number" name="gtol" min={0} max={60} defaultValue={0} /></Alan>
        </div>
        <div className="grid grid-cols-[1fr_1fr_90px] gap-2">
          <Alan etiket="Çıkış Tarihi"><Girdi type="date" name="ctarih" defaultValue={bugun()} /></Alan>
          <Alan etiket="Çıkış Saati"><Girdi type="time" name="csaat" /></Alan>
          <Alan etiket="Tolerans ± dk"><Girdi type="number" name="ctol" min={0} max={60} defaultValue={0} /></Alan>
        </div>
      </div>
      <p className="text-xs text-soluk">Tolerans verilirse her personelin saati bu kadar dakika içinde rastgele kaydırılır (herkes aynı dakikada görünmesin diye).</p>
      <div className="flex justify-end gap-2">
        <Buton type="button" onClick={kapat}>Kapat</Buton>
        <Buton tur="ana">Ekle</Buton>
      </div>
    </form>
  );
}

/** Personel kartından: "Değiştir" (satır) ya da "Yeni Ekle" (boş) düğmesi ve Giriş Çıkış Düzeltme penceresi */
export function GcDuzeltDugmesi({ s, donus, etiket, ana, vurgu }: { s: GcSatiri; donus: string; etiket: string; ana?: boolean; vurgu?: boolean }) {
  const [acik, setAcik] = useState(false);
  return (
    <>
      {ana ? (
        <Buton type="button" tur="ana" onClick={() => setAcik(true)}>{etiket}</Buton>
      ) : vurgu ? (
        // Eksik okumalı satır: doğrudan tamamlamaya çağıran düğme
        <button type="button" onClick={() => setAcik(true)} className="rounded-[4px] border border-k-uyari/50 bg-k-uyari-acik px-2 py-0.5 text-xs font-semibold text-k-uyari hover:border-k-uyari focus-visible:outline-2 focus-visible:outline-damga">{etiket}</button>
      ) : (
        <button type="button" onClick={() => setAcik(true)} className="text-xs font-medium text-damga hover:underline">{etiket}</button>
      )}
      <Pencerecik baslik={s.giris || s.cikis ? "Giriş Çıkış Düzeltme" : "Giriş Çıkış Ekleme"} acik={acik} kapat={() => setAcik(false)}>
        <DuzeltFormu s={s} donus={donus} kapat={() => setAcik(false)} />
      </Pencerecik>
    </>
  );
}
