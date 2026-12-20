'use client';
// Isi saldo: pilih paket / nominal bebas, kupon, ringkasan, pop-up bayar QRIS. MILIK ANDA.
import type { CouponResult, Package } from '@bangunweb/toko';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { buatPesanan } from '@/inti/bayar';
import { angka, ringkas, rupiah } from '@/inti/format';
import { kodeGalat, pesanGalat } from '@/inti/galat';
import { usePaket } from '@/inti/hooks';
import { useSesi } from '@/inti/sesi';
import { t } from '@/inti/teks';
import { Isian, Pesan } from '../../Isian';
import { Ikon } from '../../ikon';
import {
  BannerVerifikasi,
  formatNilaiToken,
  formatTokenDariRupiah,
  JudulDasbor,
  KotakGalat,
  Memuat,
  PilihPaket,
} from '../../Komponen';
import { Tombol } from '../../Tombol';

const sorot = (p: Package) => !!p.badge && /populer|terlaris|rekomendasi/i.test(p.badge);

export default function IsiSaldo() {
  const { toko, store, sesi } = useSesi();
  const router = useRouter();
  const { data, galat, muatUlang } = usePaket();
  const [slug, setSlug] = useState<string | null>(null);
  const [nominal, setNominal] = useState('');
  const [kodeKupon, setKodeKupon] = useState('');
  const [kupon, setKupon] = useState<{ slug: string; kode: string; hasil: CouponResult } | null>(null);
  const [pesanKupon, setPesanKupon] = useState<{ jenis: 'sukses' | 'galat'; teks: string } | null>(null);
  const [sibukKupon, setSibukKupon] = useState(false);
  const [pesanBayar, setPesanBayar] = useState<{ jenis: 'galat' | 'peringatan'; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [modeBebas, setModeBebas] = useState(false);
  const [popupBuka, setPopupBuka] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const kuponReqRef = useRef(0);

  // Sinkronisasi state React dengan native Top Layer <dialog> (selalu di atas badge Netlify).
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (popupBuka) {
      if (!d.open) d.showModal();
    } else if (d.open) {
      d.close();
    }
  }, [popupBuka]);

  // Pilihan awal dari ?paket= atau ?bebas=1, selain itu paket berlabel / pertama.
  useEffect(() => {
    if (!data) return;
    const p = new URLSearchParams(window.location.search);
    const dariUrl = p.get('paket');
    if (dariUrl && data.packages.some((x) => x.slug === dariUrl)) setSlug(dariUrl);
    else if (p.get('bebas') && data.custom_amount) setModeBebas(true);
    else setSlug((data.packages.find((x) => x.badge) || data.packages[0])?.slug ?? null);
  }, [data]);

  const kepala = <JudulDasbor judul={t('isi_saldo.judul')} sub={t('isi_saldo.sub')} />;
  if (galat)
    return (
      <>
        {kepala}
        <KotakGalat galat={galat} ulang={muatUlang} />
      </>
    );
  if (!data)
    return (
      <>
        {kepala}
        <Memuat baris={5} />
      </>
    );

  const bebas = store?.features?.custom_amount !== false ? data.custom_amount : null;
  const paket = data.packages.find((x) => x.slug === slug) || null;
  const n = Number(nominal);
  const nominalSah =
    !!bebas &&
    Number.isFinite(n) &&
    n >= (bebas.min ?? 0) &&
    n <= (bebas.max ?? Infinity) &&
    n % (bebas.step || 1) === 0;
  const bantuBebas = bebas
    ? t('isi_saldo.bebas_bantu', {
        min: rupiah(bebas.min),
        maks: rupiah(bebas.max),
        langkah: rupiah(bebas.step || 1000),
      })
    : '';

  async function cekKupon(kode: string, s: string | null) {
    if (!kode || !s) return;
    const reqId = ++kuponReqRef.current;
    setSibukKupon(true);
    try {
      const r = await toko.store.checkCoupon(kode, s);
      if (reqId !== kuponReqRef.current) return;
      setKupon(r.valid ? { slug: s, kode, hasil: r } : null);
      setPesanKupon(
        r.valid
          ? { jenis: 'sukses', teks: t('harga.kupon_berlaku', { total: rupiah(r.total) }) }
          : { jenis: 'galat', teks: r.message || t('harga.kupon_tidak') },
      );
    } catch (e) {
      if (reqId !== kuponReqRef.current) return;
      setKupon(null);
      setPesanKupon({ jenis: 'galat', teks: pesanGalat(e) });
    } finally {
      if (reqId === kuponReqRef.current) setSibukKupon(false);
    }
  }

  const kuponAktif = !modeBebas && kupon && kupon.slug === slug ? kupon : null;

  async function bayar() {
    setPesanBayar(null);
    setSibuk(true);
    try {
      const o = await buatPesanan(
        toko,
        paket && !modeBebas ? { package: paket.slug, coupon: kuponAktif?.kode } : { amount: n },
      );
      router.push(`/dasbor/tagihan/${o.id}`);
    } catch (e) {
      setSibuk(false);
      setPesanBayar({ jenis: kodeGalat(e) === 'email_unverified' ? 'peringatan' : 'galat', teks: pesanGalat(e) });
    }
  }

  function bukaPopupJikaKecil() {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1080px)').matches) {
      setPopupBuka(true);
    }
  }

  function tutupPopup() {
    if (!sibuk) setPopupBuka(false);
  }

  const k = kuponAktif?.hasil;
  const bisaBayar = modeBebas ? nominalSah : !!paket;
  const totalTampil = modeBebas ? (nominal ? rupiah(n) : '-') : paket ? rupiah(k ? k.total : paket.total) : '-';
  const judulPopup = modeBebas ? t('isi_saldo.bebas') : paket ? paket.name : t('isi_saldo.ringkasan');
  const estimasiBebas = modeBebas && nominalSah ? formatTokenDariRupiah(n) : null;

  const baris = (a: string, b: string, kuat?: boolean) => (
    <div className="baris">
      <span>{a}</span>
      {kuat ? <strong>{b}</strong> : <span>{b}</span>}
    </div>
  );

  const isiRincian = modeBebas ? (
    <>
      {baris(t('isi_saldo.harga'), nominal ? rupiah(n) : '-')}
      {estimasiBebas ? baris(t('isi_saldo.estimasi_token'), estimasiBebas, true) : null}
      <p className="redup kecil">{t('isi_saldo.biaya_bebas')}</p>
    </>
  ) : paket ? (
    <>
      {baris(t('isi_saldo.harga'), rupiah(paket.price))}
      {k ? baris(t('isi_saldo.potongan_kupon'), rupiah(k.price)) : null}
      {baris(t('isi_saldo.biaya'), rupiah(k ? k.fee : paket.fee))}
      <div className="rincian-garis" />
      {baris(t('isi_saldo.total'), rupiah(k ? k.total : paket.total), true)}
      {baris(t('isi_saldo.diterima'), formatNilaiToken(paket), true)}
      {(paket.bonus_tokens ?? 0) > 0
        ? baris(t('isi_saldo.bonus_token'), `+${angka(paket.bonus_tokens)} ${t('harga.satuan_token')}`)
        : null}
    </>
  ) : (
    <p className="redup kecil">{t('isi_saldo.belum_pilih')}</p>
  );

  return (
    <>
      {kepala}
      {sesi && !sesi.customer.email_verified ? <BannerVerifikasi /> : null}
      <div className="isi-saldo-tata">
        <div style={{ display: 'grid', gap: 20, minWidth: 0 }}>
          <h2 className="label">{t('isi_saldo.pilih')}</h2>
          <div className="grid-paket">
            {data.packages.map((p) => (
              <PilihPaket
                key={p.slug}
                p={p}
                terpilih={!modeBebas && p.slug === slug}
                onPilih={() => {
                  const samaPaket = !modeBebas && p.slug === slug;
                  setSlug(p.slug);
                  setModeBebas(false);
                  setNominal('');
                  setPesanBayar(null);
                  if (!samaPaket) {
                    if (kupon) void cekKupon(kupon.kode, p.slug);
                    else {
                      kuponReqRef.current += 1;
                      setSibukKupon(false);
                      setPesanKupon(null);
                    }
                  }
                  bukaPopupJikaKecil();
                }}
              />
            ))}
          </div>
          {paket && !modeBebas ? (
            <div className="hanya-hp-tablet">
              <Tombol
                varian="utama"
                besar
                penuh
                onClick={() => {
                  setPesanBayar(null);
                  setPopupBuka(true);
                }}
              >
                <Ikon nama="qr" kelas="ikon-kecil" />
                {t('isi_saldo.bayar_singkat')} · {totalTampil}
              </Tombol>
            </div>
          ) : null}
          {bebas ? (
            <section className="kartu kartu-isi" style={{ display: 'grid', gap: 14 }}>
              <h2 style={{ fontSize: 16 }}>{t('isi_saldo.bebas')}</h2>
              <Isian
                label={t('isi_saldo.bebas_isian')}
                type="number"
                inputMode="numeric"
                min={bebas.min}
                max={bebas.max}
                step={bebas.step || 1000}
                value={nominal}
                autoFocus={modeBebas}
                bantu={bantuBebas}
                galat={modeBebas && nominal && !nominalSah ? bantuBebas : undefined}
                onChange={(e) => {
                  setNominal(e.target.value);
                  const ada = !!e.target.value;
                  setModeBebas(ada);
                  if (ada) {
                    kuponReqRef.current += 1;
                    setSibukKupon(false);
                    setKupon(null);
                    setPesanKupon(null);
                  }
                }}
              />
              {modeBebas ? (
                <div className="hanya-hp-tablet">
                  <Tombol
                    varian="utama"
                    penuh
                    disabled={!nominalSah}
                    onClick={() => {
                      setPesanBayar(null);
                      setPopupBuka(true);
                    }}
                  >
                    <Ikon nama="qr" kelas="ikon-kecil" />
                    {nominalSah ? `${t('isi_saldo.bayar_singkat')} · ${totalTampil}` : t('isi_saldo.bayar_singkat')}
                  </Tombol>
                </div>
              ) : null}
            </section>
          ) : null}
          {data.coupons_enabled ? (
            <section className="kartu kartu-isi" style={{ display: 'grid', gap: 12 }}>
              <label htmlFor="kupon" className="label">
                {t('isi_saldo.kupon')}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="kupon"
                  className="input"
                  autoComplete="off"
                  maxLength={40}
                  style={{ flex: 1 }}
                  value={kodeKupon}
                  onChange={(e) => setKodeKupon(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void cekKupon(kodeKupon.trim(), modeBebas ? null : slug);
                    }
                  }}
                />
                <Tombol sibuk={sibukKupon} onClick={() => cekKupon(kodeKupon.trim(), modeBebas ? null : slug)}>
                  {t('isi_saldo.kupon_pakai')}
                </Tombol>
              </div>
              <div aria-live="polite">
                {pesanKupon ? <Pesan jenis={pesanKupon.jenis}>{pesanKupon.teks}</Pesan> : null}
              </div>
            </section>
          ) : null}
        </div>
        <aside className="kartu" style={{ position: 'sticky', top: 'calc(var(--tinggi-kepala) + 72px)' }}>
          <div className="kartu-kepala">
            <h2>{t('isi_saldo.ringkasan')}</h2>
          </div>
          <div className="kartu-isi" style={{ display: 'grid', gap: 16 }}>
            <div className="rincian" style={{ padding: 0 }}>
              {isiRincian}
            </div>
            <div aria-live="polite">
              {pesanBayar ? <Pesan jenis={pesanBayar.jenis}>{pesanBayar.teks}</Pesan> : null}
            </div>
            <Tombol varian="utama" besar penuh sibuk={sibuk} disabled={!bisaBayar} onClick={() => bayar()}>
              <Ikon nama="qr" kelas="ikon-kecil" />
              {t('isi_saldo.bayar')}
            </Tombol>
          </div>
        </aside>
      </div>

      {/* Pop-up bayar di tengah layar (menggantikan bilah lengket bawah agar bebas dari badge Netlify). */}
      <dialog
        ref={dialogRef}
        className="popup-beli"
        aria-labelledby="popup-beli-judul"
        onCancel={(e) => {
          if (sibuk) {
            e.preventDefault();
            return;
          }
          setPopupBuka(false);
        }}
        onClose={() => setPopupBuka(false)}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const diLuar =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (diLuar) tutupPopup();
        }}
      >
        <div className="popup-beli-isi">
          <div className="popup-beli-kepala">
            <div className="popup-beli-judul-grup">
              <h2 id="popup-beli-judul">{judulPopup}</h2>
              {!modeBebas && paket && (paket.badge || (paket.bonus_tokens ?? 0) > 0) ? (
                <div className="popup-beli-lencana">
                  {paket.badge ? (
                    <span className={`lencana ${sorot(paket) ? 'lencana-merek' : ''}`}>{paket.badge}</span>
                  ) : null}
                  {(paket.bonus_tokens ?? 0) > 0 ? (
                    <span className="lencana lencana-sukses">
                      {t('harga.bonus_token', { token: ringkas(paket.bonus_tokens) })}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="popup-beli-tutup"
              aria-label={t('umum.tutup')}
              disabled={sibuk}
              onClick={tutupPopup}
            >
              <Ikon nama="tutup" kelas="ikon-kecil" />
            </button>
          </div>

          <div className="popup-beli-sorotan">
            <span>{modeBebas ? t('isi_saldo.harga') : t('isi_saldo.total')}</span>
            <strong className="angka">{totalTampil}</strong>
          </div>

          <div className="popup-beli-rincian">{isiRincian}</div>

          {data.coupons_enabled && !modeBebas ? (
            <div className="popup-beli-kupon">
              <label htmlFor="kupon-popup" className="label">
                {t('isi_saldo.kupon')}
              </label>
              <div className="popup-beli-kupon-baris">
                <input
                  id="kupon-popup"
                  className="input"
                  autoComplete="off"
                  maxLength={40}
                  value={kodeKupon}
                  onChange={(e) => setKodeKupon(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void cekKupon(kodeKupon.trim(), slug);
                    }
                  }}
                />
                <Tombol sibuk={sibukKupon} onClick={() => cekKupon(kodeKupon.trim(), slug)}>
                  {t('isi_saldo.kupon_pakai')}
                </Tombol>
              </div>
              <div aria-live="polite">
                {pesanKupon ? <Pesan jenis={pesanKupon.jenis}>{pesanKupon.teks}</Pesan> : null}
              </div>
            </div>
          ) : null}

          <div aria-live="polite">
            {pesanBayar ? <Pesan jenis={pesanBayar.jenis}>{pesanBayar.teks}</Pesan> : null}
          </div>

          <div className="popup-beli-aksi">
            <Tombol varian="utama" besar penuh sibuk={sibuk} disabled={!bisaBayar} onClick={() => bayar()}>
              <Ikon nama="qr" kelas="ikon-kecil" />
              {t('isi_saldo.bayar')}
            </Tombol>
            <button
              type="button"
              className="tombol tombol-hantu tombol-penuh"
              disabled={sibuk}
              onClick={tutupPopup}
            >
              {t('isi_saldo.pilih_lain')}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
