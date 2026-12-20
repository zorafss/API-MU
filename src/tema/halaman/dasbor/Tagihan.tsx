'use client';
// Tagihan QRIS: QR, total, hitung mundur, status langsung, simpan QR, batalkan. MILIK ANDA.
import type { Customer, Order } from '@bangunweb/toko';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { urlAman } from '@/inti/alamat';
import { pantauPesanan, simpanQr, sumberQr } from '@/inti/bayar';
import { angka, batasWaktu, hitungMundur, rupiah } from '@/inti/format';
import { dibatalkan, kodeGalat, pesanGalat } from '@/inti/galat';
import { useMuat } from '@/inti/hooks';
import { useSesi } from '@/inti/sesi';
import { t, tDaftar } from '@/inti/teks';
import { Ikon, type NamaIkon } from '../../ikon';
import { formatNilaiToken, JudulDasbor, KotakGalat, Memuat } from '../../Komponen';
import { useToast } from '../../Toast';
import { Tombol } from '../../Tombol';

export default function Tagihan() {
  const { toko } = useSesi();
  const { toast, konfirmasi } = useToast();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const sah = Number.isInteger(id) && id > 0;
  const { data, galat, muatUlang, setData } = useMuat<Order>(() => toko.orders.get(id), [toko, id], { aktif: sah });
  const paket = useMuat(() => toko.store.packages(), [toko]).data;
  const [pelanggan, setPelanggan] = useState<Customer | null>(null);
  const [sekarang, setSekarang] = useState(() => Date.now());
  const [sibukBatal, setSibukBatal] = useState(false);
  const status = data?.status;

  // Pantau sampai lunas/kedaluwarsa/batal (sekali per pesanan pending).
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya dipicu id/status pesanan
  useEffect(() => {
    if (data?.status !== 'pending') return;
    const henti = new AbortController();
    pantauPesanan(toko, data, { signal: henti.signal })
      .then((r) => {
        setPelanggan(r.pelanggan);
        setData(r.pesanan);
      })
      .catch(async (e) => {
        if (dibatalkan(e) || henti.signal.aborted) return;
        if (kodeGalat(e) === 'timeout') {
          const baru = await toko.orders.get(data.id).catch(() => null);
          if (baru && baru.status !== 'pending') return setData(baru);
        }
        toast(pesanGalat(e), 'galat');
      });
    return () => henti.abort();
  }, [data?.id, status, toko]);

  // Detak hitung mundur + segarkan QR sesudah qris_expires_at.
  useEffect(() => {
    if (status !== 'pending') return;
    const x = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(x);
  }, [status]);
  const qrAkhir = data?.payment?.qris_expires_at ? new Date(data.payment.qris_expires_at).getTime() : 0;
  const akhir = data?.expires_at ? new Date(data.expires_at).getTime() : 0;
  const perluQrBaru = status === 'pending' && qrAkhir > 0 && sekarang > qrAkhir + 2000 && sekarang < akhir;
  // biome-ignore lint/correctness/useExhaustiveDependencies: sekali saat QR kedaluwarsa
  useEffect(() => {
    if (!perluQrBaru || !data) return;
    toko.orders
      .get(data.id)
      .then((baru) => {
        if (baru.payment?.qris_png_url !== data.payment?.qris_png_url || baru.status !== 'pending') setData(baru);
      })
      .catch(() => undefined);
  }, [perluQrBaru]);

  // Saldo terbaru saat dibuka langsung dalam keadaan lunas.
  useEffect(() => {
    if (status === 'paid' && !pelanggan)
      toko.me
        .get()
        .then(setPelanggan)
        .catch(() => undefined);
  }, [status, pelanggan, toko]);

  const judul = (
    <JudulDasbor
      judul={t('tagihan.judul', { id: sah ? id : '' })}
      sub={status === 'pending' ? t('tagihan.sub') : null}
    />
  );
  if (!sah)
    return (
      <>
        {judul}
        <KotakGalat galat={null} />
      </>
    );
  if (galat)
    return (
      <>
        {judul}
        <KotakGalat galat={galat} ulang={muatUlang} />
      </>
    );
  if (!data)
    return (
      <>
        {judul}
        <Memuat baris={6} />
      </>
    );

  if (data.status !== 'pending') {
    const peta: Record<string, [NamaIkon, string, string | null, string]> = {
      paid: ['centang', 'tagihan.lunas_judul', null, ''],
      expired: ['waktu', 'tagihan.kedaluwarsa_judul', 'tagihan.kedaluwarsa_isi', 'lingkar-gagal'],
      cancelled: ['tutup', 'tagihan.batal_judul', 'tagihan.batal_isi', 'lingkar-gagal'],
      refunded: ['segar', 'tagihan.dikembalikan_judul', null, 'lingkar-gagal'],
    };
    const [ik, kJudul, kIsi, kelas] = peta[data.status] || peta.expired;
    const teks =
      data.status === 'paid'
        ? t('tagihan.lunas_isi', {
            nilai: data.display_value ? formatNilaiToken(data) : rupiah(data.price),
            saldo: pelanggan?.balance ? `${angka(pelanggan.balance.tokens)} ${t('harga.satuan_token')}` : '-',
          })
        : kIsi
          ? t(kIsi)
          : '';
    return (
      <>
        {judul}
        <div className="kartu hasil-bayar" role="status" data-uji={`status-${data.status}`}>
          <div className={`lingkar ${kelas}`}>
            <Ikon nama={ik} kelas="ikon-besar" />
          </div>
          <h2>{t(kJudul)}</h2>
          {teks ? (
            <p className="redup" style={{ maxWidth: 440 }}>
              {teks}
            </p>
          ) : null}
          <div className="hero-aksi" style={{ marginTop: 8, justifyContent: 'center' }}>
            {data.status === 'paid' ? (
              <>
                <Link className="tombol tombol-utama" href="/dasbor">
                  {t('tagihan.ke_dasbor')}
                </Link>
                <Link className="tombol" href="/dasbor/kunci">
                  {t('dasbor.buat_kunci')}
                </Link>
              </>
            ) : (
              <>
                <Link className="tombol tombol-utama" href="/dasbor/isi-saldo">
                  {t('tagihan.buat_baru')}
                </Link>
                <Link className="tombol" href="/dasbor">
                  {t('tagihan.ke_dasbor')}
                </Link>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  const p = data.payment;
  const qr = sumberQr(p);
  // Mode contoh tidak punya halaman bayar sungguhan: tombol disembunyikan.
  const cadangan = toko.isDemo ? null : urlAman(p?.fallback_url);
  const namaPaket = data.package
    ? paket?.packages.find((x) => x.slug === data.package)?.name || data.package
    : t('tagihan.nominal_bebas');
  const baris = (a: string, b: string, kuat?: boolean) => (
    <div className="baris">
      <span>{a}</span>
      {kuat ? <strong>{b}</strong> : <span>{b}</span>}
    </div>
  );

  return (
    <>
      {judul}
      <div className="tagihan">
        <div className="qr-bingkai">
          {qr ? (
            // biome-ignore lint/performance/noImgElement: gambar QR bertanda tangan dari server toko
            <img src={qr} alt="QRIS" width={280} height={280} data-uji="qr" />
          ) : (
            <p className="kecil" style={{ textAlign: 'center' }}>
              {t('tagihan.qr_tidak_ada')}
            </p>
          )}
          {p?.merchant_name || p?.nmid ? (
            <div className="qr-merchant">
              {p.merchant_name ? <strong>{p.merchant_name}</strong> : null}
              {p.nmid ? `NMID ${p.nmid}` : null}
            </div>
          ) : null}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {qr ? (
              <button type="button" className="tombol tombol-kecil" onClick={() => simpanQr(qr, `qris-${data.id}`)}>
                <Ikon nama="unduh" kelas="ikon-kecil" />
                {t('tagihan.simpan_qr')}
              </button>
            ) : null}
            {cadangan ? (
              <a className="tombol tombol-kecil" href={cadangan} target="_blank" rel="noopener">
                <Ikon nama="eksternal" kelas="ikon-kecil" />
                {t('tagihan.halaman_bayar')}
              </a>
            ) : null}
          </div>
        </div>
        <div style={{ display: 'grid', gap: 20, minWidth: 0 }}>
          <section className="kartu kartu-isi" style={{ display: 'grid', gap: 14 }}>
            <div className="status-hidup" role="status">
              <span className="titik" />
              {t('tagihan.menunggu')}
            </div>
            <div>
              <div className="saldo-label">{t('tagihan.total')}</div>
              <div className="tagihan-total" data-uji="total">
                {rupiah(data.total)}
              </div>
            </div>
            {akhir ? (
              <div className="redup kecil">
                {t('tagihan.sisa')} <span className="hitung-mundur">{hitungMundur(akhir - sekarang)}</span> ·{' '}
                {t('tagihan.berlaku')} {batasWaktu(data.expires_at)}
              </div>
            ) : null}
            {toko.isDemo ? (
              <div className="pesan pesan-info">
                <Ikon nama="info" kelas="ikon-kecil" />
                <span>{t('tagihan.contoh')}</span>
              </div>
            ) : null}
            <ol className="langkah-bayar">
              {tDaftar<string>('tagihan.langkah').map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </section>
          <section className="kartu">
            <div className="kartu-kepala">
              <h2>{t('tagihan.rincian')}</h2>
            </div>
            <div className="rincian">
              {baris(t('tagihan.paket'), namaPaket)}
              {data.coupon ? baris(t('tagihan.kupon'), data.coupon) : null}
              {baris(t('isi_saldo.harga'), rupiah(data.price))}
              {baris(t('isi_saldo.biaya'), rupiah(data.fee))}
              {baris(t('isi_saldo.total'), rupiah(data.total), true)}
              {data.display_value ? baris(t('isi_saldo.diterima'), formatNilaiToken(data), true) : null}
            </div>
            <div className="kartu-kaki">
              <Tombol
                varian="bahaya"
                sibuk={sibukBatal}
                onClick={async () => {
                  const ya = await konfirmasi({
                    judul: t('tagihan.batalkan_tanya'),
                    isi: t('tagihan.batalkan_isi'),
                    ya: t('tagihan.batalkan_ya'),
                    bahaya: true,
                  });
                  if (!ya) return;
                  setSibukBatal(true);
                  try {
                    await toko.orders.cancel(data.id);
                    setData({ ...data, status: 'cancelled', payment: null });
                  } catch (e) {
                    setSibukBatal(false);
                    toast(pesanGalat(e), 'galat');
                  }
                }}
              >
                {t('tagihan.batalkan')}
              </Tombol>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
