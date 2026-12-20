'use client';
// Dasbor/Ringkasan: sisa token, perkiraan hari, statistik, rincian per model, pesanan terakhir, grafik 7 hari. MILIK ANDA.
import type { Customer, Order, Usage } from '@bangunweb/toko';
import Link from 'next/link';
import { angka } from '@/inti/format';
import { useMuat } from '@/inti/hooks';
import { useSesi } from '@/inti/sesi';
import { t } from '@/inti/teks';
import { Ikon, type NamaIkon } from '../../ikon';
import { BannerVerifikasi, BarisPesanan, GrafikBatang, JudulDasbor, Kosong, KotakGalat, Memuat } from '../../Komponen';

const AKSI: [string, NamaIkon, string][] = [
  ['/dasbor/isi-saldo', 'isi', 'dasbor.aksi.isi'],
  ['/dasbor/kunci', 'kunci', 'dasbor.aksi.kunci'],
  ['/dasbor/chat', 'chat', 'dasbor.aksi.chat'],
  ['/model', 'model', 'dasbor.aksi.model'],
];

export default function Ringkasan() {
  const { toko, sesi } = useSesi();
  const { data, galat, muatUlang } = useMuat<[Customer, { orders: Order[] }, Usage | null]>(
    () => Promise.all([toko.me.get(), toko.orders.list({ limit: 5 }), toko.me.usage({ days: 7 }).catch(() => null)]),
    [toko],
  );
  const nama = data?.[0].name || sesi?.customer.name || '';
  const kepala = <JudulDasbor judul={t('dasbor.halo', { nama })} sub={t('dasbor.sub')} />;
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
        <Memuat baris={3} />
        <Memuat baris={4} />
      </>
    );
  const [p, pesanan, pakai] = data;
  const b = p.balance;
  const modelTop = [...(pakai?.by_model || [])].sort((x, y) => (y.tokens || 0) - (x.tokens || 0)).slice(0, 5);
  const maksModel = Math.max(1, ...modelTop.map((m) => Number(m.tokens) || 0));

  return (
    <>
      {kepala}
      {p.email_verified ? null : <BannerVerifikasi />}
      <div className="kartu kartu-isi saldo">
        <div>
          <div className="saldo-label">{t('dasbor.saldo')}</div>
          <div className="saldo-token-baris">
            <span className="saldo-angka" data-uji="saldo">
              {angka(b.tokens)}
            </span>
            <span className="saldo-satuan">{t('dasbor.satuan_token')}</span>
            {b.days_left === null || b.days_left === undefined ? (
              <span className="lencana">{t('dasbor.perkiraan_kosong')}</span>
            ) : b.days_left > 365 ? (
              <span className="lencana lencana-sukses">{t('dasbor.cukup_lama')}</span>
            ) : (
              <span className="lencana lencana-sukses">{t('dasbor.cukup_hari', { hari: angka(b.days_left) })}</span>
            )}
          </div>
        </div>
        <div className="saldo-aksi">
          <Link className="tombol tombol-utama" href="/dasbor/isi-saldo">
            <Ikon nama="tambah" kelas="ikon-kecil" />
            {t('dasbor.isi_saldo')}
          </Link>
        </div>
      </div>

      {pakai ? (
        <section className="kartu kartu-isi panel-pakai">
          <div className="statistik-grid">
            <div className="statistik-kotak">
              <span>{t('dasbor.token_terpakai')}</span>
              <strong>{angka(pakai.tokens)}</strong>
            </div>
            <div className="statistik-kotak">
              <span>{t('dasbor.biaya')}</span>
              <strong>{pakai.display ? (pakai.tokens > 0 ? `≈ ${pakai.display}` : pakai.display) : '-'}</strong>
            </div>
            <div className="statistik-kotak">
              <span>{t('dasbor.permintaan')}</span>
              <strong>{angka(pakai.requests)}</strong>
            </div>
          </div>

          <div className="rincian-model-blok">
            <div className="rincian-model-kepala">
              <h2>{t('dasbor.rincian_model')}</h2>
              <Link href="/dasbor/pemakaian" className="kecil">
                {t('dasbor.lihat_semua')}
              </Link>
            </div>
            {modelTop.length ? (
              <ul className="rincian-model">
                {modelTop.map((m) => {
                  const jml = Number(m.tokens) || 0;
                  const persen = jml > 0 ? Math.max(2, Math.round((jml / maksModel) * 100)) : 0;
                  return (
                    <li key={m.model || '-'}>
                      <div className="rincian-model-baris">
                        <span className="mono rincian-model-nama">{m.model || '-'}</span>
                      </div>
                      <span className="rincian-model-sub">
                        {t('dasbor.per_model_baris', {
                          token: angka(jml),
                          permintaan: angka(m.requests || 0),
                        })}
                      </span>
                      <div className="model-progres" aria-hidden="true">
                        <span style={{ width: `${persen}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="redup kecil">{t('dasbor.belum_pemakaian_model')}</p>
            )}
          </div>
        </section>
      ) : null}

      <div className="aksi-cepat">
        {AKSI.map(([j, i, k]) => (
          <Link key={j} href={j}>
            <Ikon nama={i} />
            {t(k)}
          </Link>
        ))}
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="kartu">
          <div className="kartu-kepala">
            <h2>{t('dasbor.pesanan_terakhir')}</h2>
            {pesanan.orders.length ? (
              <Link href="/dasbor/riwayat" className="kecil">
                {t('dasbor.lihat_semua')}
              </Link>
            ) : null}
          </div>
          {pesanan.orders.length ? (
            <ul className="daftar">
              {pesanan.orders.map((o) => (
                <BarisPesanan key={o.id} o={o} />
              ))}
            </ul>
          ) : (
            <Kosong ikon="riwayat" judul={t('dasbor.belum_pesanan')} isi={t('dasbor.belum_pesanan_sub')}>
              <Link className="tombol tombol-utama" href="/dasbor/isi-saldo">
                {t('dasbor.isi_saldo')}
              </Link>
            </Kosong>
          )}
        </section>
        {pakai ? (
          <section className="kartu">
            <div className="kartu-kepala">
              <h2>{t('dasbor.pemakaian_7')}</h2>
              <Link href="/dasbor/pemakaian" className="kecil">
                {t('dasbor.lihat_semua')}
              </Link>
            </div>
            <div className="kartu-isi">
              <GrafikBatang perHari={pakai.by_day} label={t('dasbor.pemakaian_7')} />
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
