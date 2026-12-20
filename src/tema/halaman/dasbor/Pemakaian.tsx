'use client';
// Pemakaian 7/30/90 hari: ringkasan token, rincian per model, grafik per hari. MILIK ANDA.
import { useState } from 'react';
import { angka } from '@/inti/format';
import { usePemakaian } from '@/inti/hooks';
import { t } from '@/inti/teks';
import { GrafikBatang, JudulDasbor, Kosong, KotakGalat, Memuat } from '../../Komponen';

const PILIHAN = [7, 30, 90];

export default function Pemakaian() {
  const [hari, setHari] = useState(7);
  const { data: u, galat, memuat, muatUlang } = usePemakaian(hari);
  const model = [...(u?.by_model || [])].sort((a, b) => (b.tokens || 0) - (a.tokens || 0));
  const maksModel = Math.max(1, ...model.map((m) => Number(m.tokens) || 0));
  return (
    <>
      <JudulDasbor judul={t('pemakaian.judul')} sub={t('pemakaian.sub')}>
        <fieldset className="filter">
          <legend className="sr-only">{t('pemakaian.judul')}</legend>
          {PILIHAN.map((n) => (
            <button key={n} type="button" aria-pressed={n === hari} onClick={() => setHari(n)}>
              {t('pemakaian.hari', { n })}
            </button>
          ))}
        </fieldset>
      </JudulDasbor>
      {galat ? <KotakGalat galat={galat} ulang={muatUlang} /> : null}
      {memuat && !u ? <Memuat baris={4} /> : null}
      {u ? (
        <>
          <section className="kartu kartu-isi panel-pakai">
            <div className="statistik-grid">
              <div className="statistik-kotak">
                <span>{t('pemakaian.total_token')}</span>
                <strong>{angka(u.tokens)}</strong>
              </div>
              <div className="statistik-kotak">
                <span>{t('pemakaian.biaya')}</span>
                <strong>{u.display ? (u.tokens > 0 ? `≈ ${u.display}` : u.display) : '-'}</strong>
              </div>
              <div className="statistik-kotak">
                <span>{t('pemakaian.permintaan')}</span>
                <strong>{angka(u.requests)}</strong>
              </div>
            </div>

            <div className="rincian-model-blok">
              <div className="rincian-model-kepala">
                <h2>{t('pemakaian.per_model')}</h2>
              </div>
              {model.length ? (
                <ul className="rincian-model">
                  {model.map((m) => {
                    const jml = Number(m.tokens) || 0;
                    const persen = jml > 0 ? Math.max(2, Math.round((jml / maksModel) * 100)) : 0;
                    return (
                      <li key={m.model || '-'}>
                        <div className="rincian-model-baris">
                          <span className="mono rincian-model-nama">{m.model || '-'}</span>
                        </div>
                        <span className="rincian-model-sub">
                          {t('pemakaian.per_model_baris', {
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
                <Kosong ikon="grafik" isi={t('pemakaian.kosong')} />
              )}
            </div>
          </section>

          <section className="kartu">
            <div className="kartu-kepala">
              <h2>{t('pemakaian.per_hari')}</h2>
            </div>
            <div className="kartu-isi">
              <GrafikBatang perHari={u.by_day} label={t('pemakaian.per_hari')} />
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
