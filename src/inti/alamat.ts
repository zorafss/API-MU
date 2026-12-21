// INTI — jangan diedit. Alamat aman: ?ke= hanya jalur di situs ini (cegah open redirect), URL luar hanya http(s)/mailto/tg.

/** Origin semu untuk memeriksa jalur (tidak pernah dihubungi). */
const ASAL_UJI = 'https://situs.invalid';

/** Ada karakter kontrol (C0, DEL, C1) atau spasi apa pun (termasuk pemisah baris Unicode)? */
function adaKontrol(s: string): boolean {
  for (const c of s) {
    const k = c.codePointAt(0) ?? 0;
    if (k < 0x20 || (k >= 0x7f && k <= 0x9f)) return true;
  }
  return /\s/.test(s);
}

/**
 * 'dasbor/kunci' atau '/dasbor/kunci' → '/dasbor/kunci'; URL/skema lain → cadangan.
 * Karakter kontrol/spasi ditolak: browser membuang tab/baris baru dari URL, sehingga '/\t/evil.com' menjadi
 * '//evil.com' (domain luar). Hasil akhir selalu dinormalkan lewat URL dan wajib tetap di origin yang sama.
 */
export function jalurAman(ke: string | null | undefined, cadangan = '/dasbor'): string {
  if (!ke) return cadangan;
  if (adaKontrol(ke) || ke.includes('\\')) return cadangan;
  if (/^[a-z][a-z0-9+.-]*:/i.test(ke) || ke.startsWith('//')) return cadangan;
  const jalur = ke.startsWith('/') ? ke : `/${ke}`;
  try {
    const u = new URL(jalur, ASAL_UJI);
    if (u.origin !== ASAL_UJI || u.pathname.startsWith('//')) return cadangan;
    return u.pathname + u.search + u.hash;
  } catch {
    return cadangan;
  }
}

export function urlAman(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const x = new URL(u);
    return ['https:', 'http:', 'mailto:', 'tg:'].includes(x.protocol) ? x.href : null;
  } catch {
    return null;
  }
}

/**
 * Warna merek sah (#rrggbb) + warna teks tombol (putih atau gelap, mana yang kontrasnya lebih tinggi).
 * `tautan` (v1.1) hanya ada bila warna merek kurang kontras sebagai teks di latar putih: warna merek digelapkan
 * bertahap sampai kontras ≥ 4,6 (AA) → isi ke --tautan-terang.
 */
export function warnaMerek(warna?: string | null): { merek: string; teks: string; tautan?: string } | null {
  if (!warna || !/^#[0-9a-f]{6}$/i.test(warna)) return null;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const kontras = (a: number, c: number) => (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(warna.slice(i, i + 2), 16) / 255);
  const L = lum(r, g, b);
  const teks = kontras(L, 1) >= kontras(L, 0.0088) ? '#ffffff' : '#0e1726';
  let k = 0;
  while (k < 0.9 && kontras(lum(r * (1 - k), g * (1 - k), b * (1 - k)), 1) < 4.6) k += 0.04;
  if (k <= 0) return { merek: warna, teks };
  const hx = (c: number) =>
    Math.round(c * (1 - k) * 255)
      .toString(16)
      .padStart(2, '0');
  return { merek: warna, teks, tautan: `#${hx(r)}${hx(g)}${hx(b)}` };
}

/** Bot Telegram toko → tautan t.me (username divalidasi). */
export function tautanBot(nama?: string | null): string | null {
  return nama && /^[A-Za-z0-9_]{3,64}$/.test(nama) ? `https://t.me/${nama}` : null;
}
