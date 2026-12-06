import { demoSifirlaIslem } from "@/app/demo/actions";
import { OnayliButon } from "@/components/OnayliButon";

/** Demo sürümünde her sayfanın üstünde duran bilgi şeridi */
export function DemoSeridi() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-[13px] text-amber-950 print:hidden">
      <p>
        <b>Demo sürümü.</b> Kişiler ve bütün kayıtlar kurgusaldır. Dilediğiniz gibi deneyin; değişiklikler sunucu yeniden başladığında silinir.
      </p>
      <form action={demoSifirlaIslem}>
        <OnayliButon kucuk soru="Yaptığınız bütün değişiklikler silinip örnek veri baştan yüklenecek. Devam edilsin mi?">
          Örnek veriyi sıfırla
        </OnayliButon>
      </form>
    </div>
  );
}
