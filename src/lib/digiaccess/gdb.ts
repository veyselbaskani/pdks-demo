/**
 * DigiAccess'in Firebird 2.x (ODS 11) veritabanı dosyasını sunucu kurmadan, salt okunur çözer.
 * Sayfa yapısı: 5 = veri sayfası. Kayıtlar RLE ile sıkıştırılmıştır.
 * Tablo yapıları sistem tablolarından (RDB$RELATION_FIELDS, RDB$FIELDS) okunur.
 */

const REL_ILISKILER = 6; // RDB$RELATIONS
const REL_ALANLAR = 5; // RDB$RELATION_FIELDS
const REL_TURLER = 2; // RDB$FIELDS

const TUR = { VARCHAR: 37, CHAR: 14, SHORT: 7, LONG: 8, INT64: 16, FLOAT: 10, DOUBLE: 27, TIMESTAMP: 35, DATE: 12, TIME: 13, BLOB: 261 };
const HIZA: Record<number, number> = { 37: 2, 14: 1, 7: 2, 8: 4, 16: 8, 10: 4, 27: 8, 35: 4, 12: 4, 13: 4, 261: 4 };

function boyut(tur: number, uz: number): number {
  switch (tur) {
    case TUR.VARCHAR: return uz + 2;
    case TUR.CHAR: return uz;
    case TUR.SHORT: return 2;
    case TUR.LONG: case TUR.FLOAT: case TUR.DATE: case TUR.TIME: return 4;
    default: return 8;
  }
}

const cp1254 = new TextDecoder("windows-1254");
const latin = new TextDecoder("latin1");

export type Deger = string | number | null;
export type Satir = Record<string, Deger>;

interface Alan {
  id: number;
  ad: string;
  tur: number;
  uz: number;
  ofset: number;
}

export class GdbOkuyucu {
  private b: Buffer;
  private ps: number;
  private np: number;
  private turler?: Map<string, [number, number]>;
  private tablolar?: Map<string, number>;

  constructor(veri: Buffer) {
    this.b = veri;
    if (veri.length < 1024 || veri[0] !== 1) throw new Error("Bu dosya bir Firebird/DigiAccess veritabanı değil.");
    this.ps = veri.readUInt16LE(16);
    const ods = veri.readUInt16LE(18) & 0x7fff;
    if (![1024, 2048, 4096, 8192, 16384].includes(this.ps) || ods < 10 || ods > 11) {
      throw new Error(`Desteklenmeyen veritabanı sürümü (ODS ${ods}).`);
    }
    this.np = Math.floor(veri.length / this.ps);
  }

  private static ac(v: Buffer): Buffer {
    const out: number[] = [];
    let i = 0;
    while (i < v.length) {
      const n = v[i] > 127 ? v[i] - 256 : v[i];
      i++;
      if (n > 0) {
        for (let k = 0; k < n && i < v.length; k++) out.push(v[i++]);
      } else if (n < 0) {
        if (i >= v.length) break;
        const x = v[i++];
        for (let k = 0; k < -n; k++) out.push(x);
      }
    }
    return Buffer.from(out);
  }

  private satirOku(sayfa: number, satir: number): Buffer {
    const o = sayfa * this.ps;
    const off = this.b.readUInt16LE(o + 24 + satir * 4);
    const ln = this.b.readUInt16LE(o + 26 + satir * 4);
    return this.b.subarray(o + off, o + off + ln);
  }

  /** İlişkinin güncel kayıtları (silinmiş, eski sürüm ve blob kayıtları hariç) */
  *kayitlar(rel: number): Generator<{ format: number; veri: Buffer }> {
    for (let p = 0; p < this.np; p++) {
      const o = p * this.ps;
      if (this.b[o] !== 5 || this.b.readUInt16LE(o + 20) !== rel) continue;
      const sayi = this.b.readUInt16LE(o + 22);
      for (let s = 0; s < sayi; s++) {
        const off = this.b.readUInt16LE(o + 24 + s * 4);
        const ln = this.b.readUInt16LE(o + 26 + s * 4);
        if (!off || !ln) continue;
        const r = this.b.subarray(o + off, o + off + ln);
        const bayrak = r.readUInt16LE(10);
        if (bayrak & (1 | 2 | 4 | 16 | 32)) continue;
        let veri: Buffer;
        if (bayrak & 8) {
          // Kayıt sayfalara bölünmüş: parçaları sırayla ekle
          const parca: Buffer[] = [r.subarray(22)];
          let fp = r.readInt32LE(16);
          let fl = r.readUInt16LE(20);
          for (let g = 0; g < 1000; g++) {
            const r2 = this.satirOku(fp, fl);
            if (r2.readUInt16LE(10) & 8) {
              parca.push(r2.subarray(22));
              fp = r2.readInt32LE(16);
              fl = r2.readUInt16LE(20);
            } else {
              parca.push(r2.subarray(13));
              break;
            }
          }
          veri = Buffer.concat(parca);
        } else veri = r.subarray(13);
        yield { format: r[12], veri: GdbOkuyucu.ac(veri) };
      }
    }
  }

  private alanTurleri(): Map<string, [number, number]> {
    if (!this.turler) {
      this.turler = new Map();
      for (const { veri: v } of this.kayitlar(REL_TURLER)) {
        if (v.length < 126) continue;
        this.turler.set(latin.decode(v.subarray(4, 35)).trim(), [v.readInt16LE(124), v.readInt16LE(120)]);
      }
    }
    return this.turler;
  }

  /** Tablo adı → ilişki numarası. Kayıt uzunluğu, tablo yapısından hesaplananla eşleştirilerek bulunur. */
  tabloNo(tablo: string): number | undefined {
    if (!this.tablolar) {
      this.tablolar = new Map();
      for (const { veri: v } of this.kayitlar(REL_ILISKILER)) {
        if (v.length < 73) continue;
        // RDB$RELATIONS: RDB$RELATION_ID (smallint) @32, RDB$RELATION_NAME CHAR(31) @42
        this.tablolar.set(latin.decode(v.subarray(42, 73)).trim(), v.readInt16LE(32));
      }
    }
    return this.tablolar.get(tablo);
  }

  yapi(tablo: string): { alanlar: Alan[]; uzunluk: number } {
    const turler = this.alanTurleri();
    const ham: Omit<Alan, "ofset">[] = [];
    for (const { veri: v } of this.kayitlar(REL_ALANLAR)) {
      if (v.length < 308 || latin.decode(v.subarray(35, 66)).trim() !== tablo) continue;
      const kaynak = latin.decode(v.subarray(66, 97)).trim();
      const t = turler.get(kaynak);
      if (!t) continue;
      ham.push({ id: v.readInt16LE(306), ad: latin.decode(v.subarray(4, 35)).trim(), tur: t[0], uz: t[1] });
    }
    if (!ham.length) throw new Error(`${tablo} tablosu bulunamadı.`);
    ham.sort((a, b) => a.id - b.id);
    const n = ham[ham.length - 1].id + 1;
    let off = ((n + 32) & ~31) >> 3;
    const alanlar = ham.map((a) => {
      const h = HIZA[a.tur] ?? 4;
      off = Math.ceil(off / h) * h;
      const x = { ...a, ofset: off };
      off += boyut(a.tur, a.uz);
      return x;
    });
    return { alanlar, uzunluk: off };
  }

  /** Tablonun tüm satırları. Sadece yapısı güncel formatla aynı olan kayıtlar çözülür. */
  tablo(tablo: string): Satir[] {
    const { alanlar, uzunluk } = this.yapi(tablo);
    let rel = this.tabloNo(tablo);
    // İlişki numarası okunamazsa, uzunluğu eşleşen ilişkiyi ara
    if (rel === undefined) {
      for (let r = 128; r < 400 && rel === undefined; r++) {
        for (const k of this.kayitlar(r)) {
          if (k.veri.length === uzunluk) rel = r;
          break;
        }
      }
    }
    if (rel === undefined) return [];
    const sonuc: Satir[] = [];
    for (const { veri: v } of this.kayitlar(rel)) {
      // Eski formatlarda boş-değer haritası daha uzun olabilir; fark 4'ün katıysa veriyi kaydır
      const kayma = v.length - uzunluk;
      if (kayma < 0 || kayma % 4 !== 0 || kayma > 16) continue;
      const s: Satir = {};
      for (const a of alanlar) {
        if (v[a.id >> 3] & (1 << (a.id & 7))) {
          s[a.ad] = null;
          continue;
        }
        s[a.ad] = GdbOkuyucu.deger(v, { ...a, ofset: a.ofset + kayma });
      }
      sonuc.push(s);
    }
    return sonuc;
  }

  private static deger(v: Buffer, a: Alan): Deger {
    const o = a.ofset;
    switch (a.tur) {
      case TUR.VARCHAR: {
        const n = Math.min(v.readUInt16LE(o), a.uz);
        return cp1254.decode(v.subarray(o + 2, o + 2 + n)).trim();
      }
      case TUR.CHAR:
        return cp1254.decode(v.subarray(o, o + a.uz)).trim();
      case TUR.SHORT:
        return v.readInt16LE(o);
      case TUR.LONG:
        return v.readInt32LE(o);
      case TUR.INT64:
        return Number(v.readBigInt64LE(o));
      case TUR.FLOAT:
        return Math.round(v.readFloatLE(o) * 10000) / 10000;
      case TUR.DOUBLE:
        return Math.round(v.readDoubleLE(o) * 10000) / 10000;
      case TUR.TIMESTAMP:
      case TUR.DATE: {
        // Gün sayısı 17.11.1858'den itibaren
        const gun = v.readInt32LE(o);
        const d = new Date(Date.UTC(1858, 10, 17) + gun * 86400000);
        const y = d.getUTCFullYear();
        return y > 1900 && y < 2100 ? d.toISOString().slice(0, 10) : null;
      }
      case TUR.TIME:
        return Math.floor(v.readUInt32LE(o) / 10000);
      default:
        return null;
    }
  }
}
