/** Düğme görünümleri (DESIGN-SYSTEM.md → Bileşenler). Sunucu ve istemci bileşenleri ortak kullanır. */
const BUTON = {
  ana: "bg-damga text-white hover:bg-damga-koyu",
  ikincil: "border border-cizgi bg-white text-murekkep hover:border-cizgi-koyu hover:bg-slate-50",
  tehlike: "bg-k-devamsiz text-white hover:bg-[#a6291a]",
  /** Silme gibi geri alınamaz işlemlerin çerçeveli hâli (araç çubuklarında, ana düğmenin yanında) */
  tehlikeCizgi: "border border-k-devamsiz/40 bg-white text-k-devamsiz hover:border-k-devamsiz hover:bg-k-devamsiz-acik",
  sade: "text-damga hover:bg-damga-acik",
};
export type ButonTuru = keyof typeof BUTON;

export function butonSinifi(tur: ButonTuru = "ikincil", kucuk = false) {
  return `inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 aria-busy:disabled:opacity-80 whitespace-nowrap print:hidden ${
    kucuk ? "h-7 px-2.5 text-[13px]" : "h-[34px] px-3.5 text-sm"
  } ${BUTON[tur]}`;
}
