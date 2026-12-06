import type { CSSProperties } from "react";
import { ciftle, saatDk, type BordroAlani, type GunSonucu, type PuantajTablosu } from "@/lib/pdks/hesap";
import { alanKategorisi, izinMi, KATEGORI_ADI, type Kategori } from "@/lib/pdks/kategori";

export type { Kategori } from "@/lib/pdks/kategori";
export { alanKategorisi } from "@/lib/pdks/kategori";

/** Kategori → renk sınıfları (ekranda ve baskıda aynı) */
export const KATEGORI: Record<Kategori | "devamsiz" | "eksik" | "bos", { ad: string; dolgu: string; acik: string; yazi: string }> = {
  normal: { ad: KATEGORI_ADI.normal, dolgu: "bg-k-normal", acik: "bg-k-normal-acik", yazi: "text-k-normal" },
  m50: { ad: KATEGORI_ADI.m50, dolgu: "bg-k-m50", acik: "bg-k-m50-acik", yazi: "text-k-m50" },
  m100: { ad: KATEGORI_ADI.m100, dolgu: "bg-k-m100", acik: "bg-k-m100-acik", yazi: "text-k-m100" },
  tatil: { ad: KATEGORI_ADI.tatil, dolgu: "bg-k-tatil", acik: "bg-k-tatil-acik", yazi: "text-k-tatil" },
  izin: { ad: KATEGORI_ADI.izin, dolgu: "bg-k-izin", acik: "bg-k-izin-acik", yazi: "text-k-izin" },
  devamsiz: { ad: "Devamsız", dolgu: "bg-k-devamsiz", acik: "bg-k-devamsiz-acik", yazi: "text-k-devamsiz" },
  eksik: { ad: "Eksik okuma", dolgu: "bg-k-uyari", acik: "bg-k-uyari-acik", yazi: "text-k-uyari" },
  bos: { ad: "Plan yok", dolgu: "bg-slate-200", acik: "bg-slate-100", yazi: "text-soluk" },
};

type Parca = { bas: number; bit: number; kategori: Kategori | "mola" };

const BAS = 6 * 60;

/**
 * Çalışılan aralıkları puantaj tablosunun dilimlerine göre böler (dilimin bordro alanı rengi alır);
 * molalar taranır. Dilim tanımı olmayan günde (tablo yok) bütün çalışma normal sayılır.
 */
function parcala(araliklar: [number, number][], tablo: PuantajTablosu | null | undefined, alanlar: Map<number, BordroAlani>): Parca[] {
  const p: Parca[] = [];
  for (const [g, c] of araliklar) {
    const dilimler = tablo?.dilimler.length ? tablo.dilimler : [{ alan: 1, bas: 0, bit: 48 * 60, min: 0, mak: 0 }];
    for (const d of dilimler) {
      const s = Math.max(g, d.bas);
      const e = Math.min(c, d.bit);
      if (e <= s) continue;
      // Molaları ayır
      let t = s;
      const molalar = (tablo?.molalar ?? []).filter((m) => m.bit > s && m.bas < e).sort((a, b) => a.bas - b.bas);
      for (const m of molalar) {
        const mb = Math.max(m.bas, s);
        const me = Math.min(m.bit, e);
        if (mb > t) p.push({ bas: t, bit: mb, kategori: alanKategorisi(alanlar.get(d.alan)) });
        p.push({ bas: mb, bit: me, kategori: "mola" });
        t = Math.max(t, me);
      }
      if (e > t) p.push({ bas: t, bit: e, kategori: alanKategorisi(alanlar.get(d.alan)) });
    }
  }
  return p;
}

/**
 * Gün çizgisi: 06:00'dan 24:00'e (gerekirse ertesi sabaha) günün planı ve çalışması.
 * Plan açık çerçeve, çalışma dolgu (kategori rengi), mola tarama, uçlarda saat damgası.
 */
export function GunCizgisi({
  gun,
  tablo,
  alanlar,
  kompakt,
  tolerans = 5,
}: {
  gun: Pick<GunSonucu, "okumalar" | "durum" | "tatilTablo">;
  tablo: PuantajTablosu | null | undefined;
  alanlar: Map<number, BordroAlani>;
  kompakt?: boolean;
  tolerans?: number;
}) {
  const { ciftler, tek, temiz } = ciftle(gun.okumalar, tolerans);
  const son = Math.max(24 * 60, ...temiz.map((x) => Math.ceil(x / 120) * 120));
  const genislik = son - BAS;
  const x = (dk: number) => `${((Math.min(Math.max(dk, BAS), son) - BAS) / genislik) * 100}%`;
  const w = (a: number, b: number) => `${((Math.min(b, son) - Math.max(a, BAS)) / genislik) * 100}%`;
  const parcalar = parcala(ciftler, tablo, alanlar);
  const plan = tablo && tablo.giris !== null && tablo.cikis !== null && tablo.calisilmasiGereken > 0 ? { bas: tablo.giris, bit: tablo.cikis } : null;
  const saatler: number[] = [];
  for (let s = BAS; s <= son; s += 120) saatler.push(s);
  const yukseklik = kompakt ? "h-[6px]" : "h-[8px]";
  const izinli = izinMi(gun.durum);

  return (
    <div className={`relative ${kompakt ? "h-5" : "h-8"} w-full min-w-[260px]`} aria-label={`Gün çizgisi: ${temiz.map(saatDk).join(", ") || "okuma yok"}`}>
      {/* Saat çizgileri */}
      {saatler.map((s) => (
        <span key={s} className="absolute top-0 bottom-0 w-px bg-kagit" style={{ left: x(s) }} />
      ))}
      {plan && <span className={`absolute top-1/2 ${yukseklik} -translate-y-1/2 rounded-[2px] border border-cizgi-koyu/70`} style={{ left: x(plan.bas), width: w(plan.bas, plan.bit) }} />}
      {parcalar.map((p, i) => (
        <span
          key={i}
          className={`absolute top-1/2 ${yukseklik} -translate-y-1/2 ${p.kategori === "mola" ? "mola-tarama" : KATEGORI[p.kategori].dolgu}`}
          style={{ left: x(p.bas), width: w(p.bas, p.bit) }}
          title={p.kategori === "mola" ? "Mola" : `${KATEGORI[p.kategori].ad} ${saatDk(p.bas)}–${saatDk(p.bit)}`}
        />
      ))}
      {!kompakt &&
        ciftler.map(([g, c], i) => (
          <span key={i}>
            <Damga dk={g} style={{ left: x(g), transform: "translate(calc(-100% - 4px), -50%)" }} />
            <Damga dk={c} style={{ left: x(c), transform: "translate(4px, -50%)" }} />
          </span>
        ))}
      {tek !== null && (
        <>
          <span className="absolute top-1/2 h-3 w-[2px] -translate-y-1/2 bg-k-devamsiz" style={{ left: x(tek) }} />
          {!kompakt && <Damga dk={tek} uyari style={{ left: x(tek), transform: "translate(4px, -50%)" }} />}
        </>
      )}
      {!temiz.length && !kompakt && (
        <span
          className={`absolute top-1/2 -translate-y-1/2 text-xs font-medium ${izinli ? "text-k-izin" : gun.tatilTablo ? "text-k-tatil" : plan ? "text-k-devamsiz" : "text-soluk"}`}
          style={{ left: plan ? x(plan.bas) : "1%" }}
        >
          <span className="bg-white px-1">{izinli ? gun.durum : gun.tatilTablo ? gun.durum || "Tatil" : plan ? "Okuma yok" : "Plan yok"}</span>
        </span>
      )}
    </div>
  );
}

function Damga({ dk, style, uyari }: { dk: number; style: CSSProperties; uyari?: boolean }) {
  return (
    <span
      className={`absolute top-1/2 rounded-[3px] border bg-white px-1 font-dar text-[12px] leading-[16px] font-semibold tabular-nums ${
        uyari ? "border-k-devamsiz/40 text-k-devamsiz" : "border-damga/40 text-damga"
      }`}
      style={style}
    >
      {saatDk(((dk % 1440) + 1440) % 1440)}
    </span>
  );
}

/** Gün çizgisinin üstündeki saat cetveli */
export function SaatCetveli({ son = 24 }: { son?: number }) {
  const saatler: number[] = [];
  for (let s = 6; s <= son; s += 2) saatler.push(s);
  return (
    <div className="relative h-4 min-w-[260px] font-dar text-[11px] tabular-nums text-slate-400">
      {saatler.map((s) => (
        <span key={s} className="absolute -translate-x-1/2" style={{ left: `${((s - 6) / (son - 6)) * 100}%` }}>
          {String(s).padStart(2, "0")}
        </span>
      ))}
    </div>
  );
}

/** Kategori renk açıklaması */
export function KategoriAciklamasi({ kategoriler = ["normal", "m50", "m100", "tatil", "izin"] as Kategori[] }: { kategoriler?: Kategori[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-soluk">
      {kategoriler.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-3 rounded-[2px] ${KATEGORI[k].dolgu}`} />
          {KATEGORI[k].ad}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="mola-tarama h-2 w-3 rounded-[2px]" />
        Mola
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-3 rounded-[2px] border border-cizgi-koyu" />
        Planlanan mesai
      </span>
    </div>
  );
}
