'use client';
// Komponen tampilan yang dipakai beberapa halaman. MILIK ANDA.
import type { Model, Order, Package } from '@bangunweb/toko';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { angka, ringkas, rupiah, tanggalJam, tanggalPendek } from '@/inti/format';
import { pesanGalat } from '@/inti/galat';
import { useSesi } from '@/inti/sesi';
import { t } from '@/inti/teks';
import { Ikon, type NamaIkon } from './ikon';

/* ---------- status muat / galat ---------- */

export function Memuat({ baris = 3 }: { baris?: number }) {
  return (
    <div className="kartu kartu-isi" role="status" aria-busy="true" aria-label={t('umum.memuat')}>
      {Array.from({ length: baris }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: kerangka statis
        <span key={i} className="muat" style={{ width: `${90 - i * 18}%`, marginTop: i ? 12 : 0 }} />
      ))}
    </div>
  );
}

export function KotakGalat({ galat, ulang }: { galat: unknown; ulang?: () => void }) {
  return (
    <div className="kartu kosong" role="alert">
      <Ikon nama="peringatan" />
      <strong>{t('umum.gagal_muat')}</strong>
      <span>{pesanGalat(galat)}</span>
      {ulang ? (
        <button type="button" className="tombol" onClick={ulang}>
          <Ikon nama="segar" kelas="ikon-kecil" />
          {t('umum.coba_lagi')}
        </button>
      ) : null}
    </div>
  );
}

export function Kosong({
  ikon,
  judul,
  isi,
  children,
}: {
  ikon: NamaIkon;
  judul?: string;
  isi?: string;
  children?: ReactNode;
}) {
  return (
    <div className="kosong">
      <Ikon nama={ikon} />
      {judul ? <strong>{judul}</strong> : null}
      {isi ? <span>{isi}</span> : null}
      {children}
    </div>
  );
}

const KELAS_STATUS: Record<string, string> = {
  pending: 'lencana-peringatan',
  paid: 'lencana-sukses',
  refunded: 'lencana-merek',
};

export function LencanaStatus({ status }: { status: string }) {
  return (
    <span className={`lencana ${KELAS_STATUS[status] ?? ''}`}>
      <span className="titik" />
      {t(`riwayat.status.${status}`)}
    </span>
  );
}

/* ---------- paket ---------- */

/**
 * Opsional: isi konversi token per Rp1 bila API paket hanya mengirim display_value berformat "Rp...".
 * Contoh: bila Rp1 = 2.000 token, isi 2000.
 * Biarkan null bila server sudah mengirim token di display_value / total_tokens / base_tokens.
 */
export const TOKEN_PER_RUPIAH: number | null = null;

const POLA_RUPIAH = /^\s*(rp|idr)\b/i;

function parseNominalRupiah(teks?: string | null): number | null {
  if (!teks || !POLA_RUPIAH.test(teks)) return null;
  const bersih = teks.replace(/,\d+$/, '').replace(/[^\d]/g, '');
  if (!bersih) return null;
  const n = Number(bersih);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Konversi nominal Rupiah ke teks token memakai TOKEN_PER_RUPIAH (bila diisi). */
export function formatTokenDariRupiah(nominal?: number | null): string | null {
  if (!TOKEN_PER_RUPIAH || TOKEN_PER_RUPIAH <= 0) return null;
  if (typeof nominal !== 'number' || !Number.isFinite(nominal) || nominal <= 0) return null;
  return `${angka(Math.round(nominal * TOKEN_PER_RUPIAH))} ${t('harga.satuan_token')}`;
}

/** Ambil tampilan token diterima secara live dari paket/pesanan. */
export function formatNilaiToken(item: {
  display_value?: string | null;
  bonus_tokens?: number | null;
}): string {
  const raw = item as unknown as Record<string, unknown>;
  const satuan = t('harga.satuan_token');
  if (typeof raw.total_tokens === 'number' && Number.isFinite(raw.total_tokens) && raw.total_tokens > 0) {
    return `${angka(raw.total_tokens)} ${satuan}`;
  }
  const tampil = item.display_value?.trim();
  if (tampil && !POLA_RUPIAH.test(tampil)) {
    return /^[\d.,\s]+$/.test(tampil) ? `${tampil} ${satuan}` : tampil;
  }
  if (typeof raw.base_tokens === 'number' && Number.isFinite(raw.base_tokens) && raw.base_tokens > 0) {
    const bonus =
      typeof item.bonus_tokens === 'number' && Number.isFinite(item.bonus_tokens) && item.bonus_tokens > 0
        ? item.bonus_tokens
        : 0;
    return `${angka(raw.base_tokens + bonus)} ${satuan}`;
  }
  const nominal = parseNominalRupiah(tampil);
  const konversi = formatTokenDariRupiah(nominal);
  if (konversi) return konversi;
  return tampil || '-';
}

const sorot = (p: Package) => !!p.badge && /populer|terlaris|rekomendasi/i.test(p.badge);

function IsiPaket({ p }: { p: Package }) {
  return (
    <>
      <div className="paket-atas">
        <span className="paket-nama">{p.name}</span>
        {p.badge ? <span className={`lencana ${sorot(p) ? 'lencana-merek' : ''}`}>{p.badge}</span> : null}
      </div>
      <div className="paket-harga">{rupiah(p.price)}</div>
      <div className="paket-terima">
        <span className="paket-terima-label">{t('harga.diterima')}:</span>
        <strong className="paket-terima-nilai">{formatNilaiToken(p)}</strong>
        {(p.bonus_tokens ?? 0) > 0 ? (
          <span className="lencana lencana-sukses paket-terima-bonus">
            {t('harga.bonus_token', { token: ringkas(p.bonus_tokens) })}
          </span>
        ) : null}
      </div>
      <div className="paket-rinci">
        <div className="baris">
          <span>{t('harga.harga')}</span>
          <span>{rupiah(p.price)}</span>
        </div>
        <div className="baris">
          <span>{t('harga.biaya')}</span>
          <span>{rupiah(p.fee)}</span>
        </div>
        <div className="baris">
          <span>{t('harga.total')}</span>
          <strong className="angka">{rupiah(p.total)}</strong>
        </div>
      </div>
    </>
  );
}

/** Kartu paket dengan tombol beli (ke isi saldo; belum masuk → masuk dulu). */
export function KartuPaket({ p }: { p: Package }) {
  const { sesi } = useSesi();
  const tujuan = `/dasbor/isi-saldo?paket=${encodeURIComponent(p.slug)}`;
  return (
    <article className={`kartu paket${sorot(p) ? ' paket-sorot' : ''}`}>
      <IsiPaket p={p} />
      <Link
        className={`tombol ${sorot(p) ? 'tombol-utama' : ''} tombol-penuh`}
        href={sesi ? tujuan : `/masuk?ke=${encodeURIComponent(tujuan)}`}
      >
        {t('harga.beli')}
      </Link>
    </article>
  );
}

/** Kartu paket yang bisa dipilih (halaman isi saldo). */
export function PilihPaket({ p, terpilih, onPilih }: { p: Package; terpilih: boolean; onPilih: () => void }) {
  return (
    <button
      type="button"
      className="kartu paket paket-pilih"
      aria-pressed={terpilih}
      data-slug={p.slug}
      onClick={onPilih}
    >
      <IsiPaket p={p} />
    </button>
  );
}

/* ---------- contoh kode ---------- */

type Token = [string, string?];

export function contohKode(baseUrl: string, model: string, kunci = 'KUNCI_API_ANDA'): Record<string, Token[]> {
  return {
    Python: [
      ['from', 'k1'],
      [' openai '],
      ['import', 'k1'],
      [' OpenAI\n\nklien = OpenAI(\n    base_url='],
      [`"${baseUrl}"`, 'k2'],
      [',\n    api_key='],
      [`"${kunci}"`, 'k2'],
      [',\n)\njawab = klien.chat.completions.create(\n    model='],
      [`"${model}"`, 'k2'],
      [',\n    messages=[{'],
      ['"role"', 'k2'],
      [': '],
      ['"user"', 'k2'],
      [', '],
      ['"content"', 'k2'],
      [': '],
      ['"Halo!"', 'k2'],
      ['}],\n)\n'],
      ['print', 'k1'],
      ['(jawab.choices[0].message.content)'],
    ],
    JavaScript: [
      ['import', 'k1'],
      [' OpenAI '],
      ['from', 'k1'],
      [' '],
      ["'openai'", 'k2'],
      [';\n\n'],
      ['const', 'k1'],
      [' klien = '],
      ['new', 'k1'],
      [' OpenAI({\n  baseURL: '],
      [`'${baseUrl}'`, 'k2'],
      [',\n  apiKey: '],
      [`'${kunci}'`, 'k2'],
      [',\n});\n'],
      ['const', 'k1'],
      [' jawab = '],
      ['await', 'k1'],
      [' klien.chat.completions.create({\n  model: '],
      [`'${model}'`, 'k2'],
      [",\n  messages: [{ role: 'user', content: 'Halo!' }],\n});\nconsole.log(jawab.choices[0].message.content);"],
    ],
    cURL: [
      ['curl', 'k1'],
      [` ${baseUrl}/chat/completions \\\n  -H `],
      [`"Authorization: Bearer ${kunci}"`, 'k2'],
      [' \\\n  -H '],
      ['"Content-Type: application/json"', 'k2'],
      [' \\\n  -d '],
      [`'{"model": "${model}", "messages": [{"role": "user", "content": "Halo!"}]}'`, 'k2'],
    ],
  };
}

/** Model teks pertama yang bisa dipakai semua pelanggan (untuk contoh kode). */
export function modelContoh(models: Model[] | null | undefined): string {
  const daftar = models || [];
  const teks = daftar.filter((m) => (m.kind || 'text') === 'text');
  return (teks.find((m) => !m.requires_purchase) || teks[0] || daftar[0] || { id: 'nama-model' }).id;
}

export function TombolSalin({ teks, label, kelas = 'tombol' }: { teks: string; label?: string; kelas?: string }) {
  const [tersalin, setTersalin] = useState(false);
  return (
    <button
      type="button"
      className={kelas}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(teks);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = teks;
          ta.style.cssText = 'position:fixed;opacity:0';
          document.body.append(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        setTersalin(true);
        setTimeout(() => setTersalin(false), 1600);
      }}
    >
      <Ikon nama={tersalin ? 'centang' : 'salin'} kelas="ikon-kecil" />
      <span>{tersalin ? t('umum.tersalin') : label || t('umum.salin')}</span>
    </button>
  );
}

export function BlokKode({ contoh, judul }: { contoh: Record<string, Token[]>; judul?: string }) {
  const nama = Object.keys(contoh);
  const [aktif, setAktif] = useState(nama[0]);
  return (
    <div className="kode">
      <div className="kode-kepala">
        {judul ? <span className="kode-judul">{judul}</span> : null}
        <div role="tablist" style={{ display: 'flex', gap: 2 }}>
          {nama.map((n) => (
            <button
              key={n}
              type="button"
              role="tab"
              className="kode-tab"
              aria-selected={n === aktif}
              onClick={() => setAktif(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <TombolSalin teks={contoh[aktif].map((x) => x[0]).join('')} kelas="kode-salin" />
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: blok kode bisa digulir dengan papan ketik */}
      <pre tabIndex={0}>
        <code>
          {contoh[aktif].map(([teks, kelas], i) =>
            kelas ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: token statis
              <span key={i} className={kelas}>
                {teks}
              </span>
            ) : (
              teks
            ),
          )}
        </code>
      </pre>
    </div>
  );
}

/* ---------- grafik ---------- */

export function GrafikBatang({ perHari, label }: { perHari: { date?: string; tokens?: number }[]; label: string }) {
  const data = perHari.map((d) => ({ date: d.date || '', tokens: Number(d.tokens) || 0 }));
  const maks = Math.max(1, ...data.map((d) => d.tokens));
  const kosong = data.every((d) => d.tokens === 0);
  return (
    <figure style={{ margin: 0, position: 'relative' }}>
      {kosong ? <div className="grafik-kosong">{t('pemakaian.kosong')}</div> : null}
      <div className="grafik" role="img" aria-label={label}>
        {data.map((d) => (
          <div
            key={d.date}
            className="grafik-batang"
            title={`${tanggalPendek(d.date)}: ${angka(d.tokens)} token`}
            data-kosong={d.tokens === 0}
          >
            <span style={{ height: `${Math.max(2, Math.round((d.tokens / maks) * 100))}%` }} />
          </div>
        ))}
      </div>
      {data.length ? (
        <figcaption className="grafik-sumbu">
          <span>{tanggalPendek(data[0].date)}</span>
          <span>{tanggalPendek(data[data.length - 1].date)}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}

/* ---------- dasbor ---------- */

export function BarisPesanan({o.display_value ? ` · ${formatNilaiToken(o)}` : ''}) {
  const tujuan = `/dasbor/tagihan/${o.id}`;
  return (
    <li>
      <div className="daftar-utama">
        <Link className="daftar-tautan" href={tujuan}>
          <strong>{t('riwayat.pesanan', { id: o.id })}</strong>
        </Link>
        <span>
          {tanggalJam(o.created_at)}
          {o.display_value ? ` · ${o.display_value}` : ''}
        </span>
      </div>
      <div className="daftar-kanan">
        <strong>{rupiah(o.total)}</strong>
        <LencanaStatus status={o.status} />
      </div>
      {o.status === 'pending' ? (
        <Link className="tombol tombol-kecil tombol-utama" href={tujuan}>
          {t('riwayat.lanjut_bayar')}
        </Link>
      ) : null}
    </li>
  );
}

export function JudulDasbor({ judul, sub, children }: { judul: string; sub?: string | null; children?: ReactNode }) {
  return (
    <div className="dasbor-judul">
      <div>
        <h1>{judul}</h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {children ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div> : null}
    </div>
  );
}

export function BannerVerifikasi() {
  return (
    <div className="pesan pesan-peringatan" role="note" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Ikon nama="surat" kelas="ikon-kecil" />
      <span style={{ flex: 1, minWidth: 200 }}>
        <strong>{t('dasbor.verifikasi_judul')}</strong> {t('dasbor.verifikasi_isi')}
      </span>
      <Link className="tombol tombol-kecil" href="/verifikasi">
        {t('dasbor.verifikasi_tombol')}
      </Link>
    </div>
  );
}

const MENU: [string, string, NamaIkon][] = [
  ['/dasbor', 'ringkasan', 'rumah'],
  ['/dasbor/isi-saldo', 'isi_saldo', 'isi'],
  ['/dasbor/riwayat', 'riwayat', 'riwayat'],
  ['/dasbor/kunci', 'kunci', 'kunci'],
  ['/dasbor/pemakaian', 'pemakaian', 'grafik'],
  ['/dasbor/chat', 'chat', 'chat'],
  ['/dasbor/akun', 'akun', 'pengguna'],
];

export function MenuDasbor() {
  const jalur = usePathname();
  const ref = useRef<HTMLElement>(null);
  // Di HP menu bergulir mendatar: geser supaya item aktif terlihat.
  // biome-ignore lint/correctness/useExhaustiveDependencies: dipicu pindah halaman
  useEffect(() => {
    const sisi = ref.current;
    const a = sisi?.querySelector<HTMLElement>('[aria-current="page"]');
    if (sisi && a && sisi.scrollWidth > sisi.clientWidth)
      sisi.scrollLeft = a.offsetLeft - (sisi.clientWidth - a.offsetWidth) / 2;
  }, [jalur]);
  return (
    <nav className="dasbor-sisi" aria-label="Dasbor" ref={ref}>
      {MENU.map(([j, k, i]) => (
        <Link key={j} href={j} aria-current={jalur === j ? 'page' : undefined}>
          <Ikon nama={i} />
          {t(`dasbor.menu.${k}`)}
        </Link>
      ))}
    </nav>
  );
}

/** Kerangka auth (masuk/daftar/dll). */
export function KartuAuth({ judul, sub, children }: { judul: string; sub?: string | null; children: ReactNode }) {
  return (
    <div className="auth">
      <div className="kartu">
        <div className="kartu-isi">
          <h1>{judul}</h1>
          {sub ? <p className="auth-sub">{sub}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}
