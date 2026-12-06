import Link from "next/link";
import { puantajYenile } from "@/app/(uygulama)/puantaj/actions";
import { Bildirim, Buton } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { kilitliMi } from "@/lib/veri/kilit";
import type { PersonelFiltresi } from "@/lib/veri/personel";
import { hesaplanmamisVarMi, puantajDurumu } from "@/lib/veri/puantaj";

/** Bordro, pusula ve puantaj sonuçlarının üstünde: hesap yok/eski ya da eksik okuma varsa uyarır. Kapalı dönemde sessizdir. */
export async function PuantajUyarilari({ bas, son, filtre, donus }: { bas: string; son: string; filtre: PersonelFiltresi; donus: string }) {
  if (kilitliMi(bas) || kilitliMi(son)) return null;
  const k = await yetki();
  const hic = hesaplanmamisVarMi(bas, son);
  const d = puantajDurumu(bas, son, filtre);
  const yenile = yetkiliMi(k, "puantaj") && (
    <form action={puantajYenile} className="mt-1.5">
      <input type="hidden" name="bas" value={bas} />
      <input type="hidden" name="son" value={son} />
      <input type="hidden" name="donus" value={donus} />
      <Buton kucuk>{hic ? "Hesapla" : "Yeniden Hesapla"}</Buton>
    </form>
  );

  return (
    <>
      {hic ? (
        <Bildirim tur="uyari">Bu tarih aralığı için puantaj hesaplanmamış; aşağıdaki sonuçlar boş görünür.{yenile}</Bildirim>
      ) : d.eskiGun > 0 && (
        <Bildirim tur="uyari">
          {d.eskiKisi} kişinin {d.eskiGun} gününde kayıtlar son hesaptan sonra değişmiş; aşağıdaki süre ve tutarlar eski olabilir. Yeniden hesaplayın.{yenile}
        </Bildirim>
      )}
      {d.eksikGun > 0 && (
        <Bildirim tur="uyari">
          {d.eksikKisi} kişinin {d.eksikGun} gününde eksik okuma var; bu günlerin süresi eksik hesaplanır.{" "}
          <Link className="font-medium underline" href={`/giris-cikis?basma=herhangi&bas=${bas}&son=${son}`}>Eksikleri düzelt</Link>
        </Bildirim>
      )}
    </>
  );
}
