import type { GunSonucu } from "./hesap";

type KisiGunleri = { personel: { id: number }; gunler: GunSonucu[] };

export interface PuantajDurumu {
  eskiKisi: number;
  eskiGun: number;
  eksikKisi: number;
  eksikGun: number;
}

function gunImzasi(g: GunSonucu): string {
  return JSON.stringify([
    g.mesaiTablo, g.tatilTablo, g.durum, g.giris, g.cikis, g.okumalar, g.alanlar, g.gunler, g.gec, g.erken, g.eksik,
    g.devamsizlik, g.devamsizGun, g.gecCeza, g.erkenCeza, g.eksikCeza, g.devamsizlikCeza, g.eksikOkuma,
  ]);
}

/**
 * Güncel hesabı kayıtlı puantajla karşılaştırır: yeniden hesap gereken ve eksik okuması olan günleri sayar.
 * Bugün ve sonrası sayılmaz; gün bitmeden tek okuma ve yeni gelen okuma olağandır.
 */
export function puantajDurumuBul(guncel: KisiGunleri[], kayitli: KisiGunleri[], bugun: string): PuantajDurumu {
  const kayit = new Map(kayitli.flatMap((k) => k.gunler.map((g) => [`${k.personel.id}|${g.tarih}`, gunImzasi(g)] as const)));
  const durum: PuantajDurumu = { eskiKisi: 0, eskiGun: 0, eksikKisi: 0, eksikGun: 0 };
  for (const k of guncel) {
    const gunler = k.gunler.filter((g) => g.tarih < bugun);
    const eski = gunler.filter((g) => kayit.get(`${k.personel.id}|${g.tarih}`) !== gunImzasi(g)).length;
    const eksik = gunler.filter((g) => g.eksikOkuma).length;
    durum.eskiGun += eski;
    durum.eskiKisi += eski ? 1 : 0;
    durum.eksikGun += eksik;
    durum.eksikKisi += eksik ? 1 : 0;
  }
  return durum;
}
