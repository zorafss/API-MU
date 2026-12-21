'use client';
// INTI — jangan diedit. Penyedia sesi & data toko untuk seluruh situs:
// <SesiProvider> (di layout), useSesi(), <WajibMasuk> (dasbor). Login Google ditangani halaman /masuk.
import type { SessionInfo, Store, Toko } from '@bangunweb/toko';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { warnaMerek } from './alamat';
import { cabutKunciChat, hapusJejakChat } from './chat';
import { t } from './teks';
import { tokoBrowser } from './toko';

interface NilaiSesi {
  toko: Toko;
  /** Data toko (dari server saat SSR, diperbarui di browser). */
  store: Store | null;
  /** Galat saat memuat toko di browser (mis. origin_not_allowed). */
  galatToko: unknown;
  sesi: SessionInfo | null;
  /** true sesudah sesi dari storage selesai dibaca. */
  siap: boolean;
  /** Keluar lalu ke beranda (tanpa dialihkan ke /masuk oleh WajibMasuk). */
  keluar: (semua?: boolean) => Promise<void>;
  /** true selama proses keluar yang disengaja. */
  sedangKeluar: { current: boolean };
}

const Konteks = createContext<NilaiSesi | null>(null);

export function SesiProvider({ storeAwal, children }: { storeAwal: Store | null; children: ReactNode }) {
  const toko = useMemo(() => tokoBrowser(), []);
  const [store, setStore] = useState<Store | null>(storeAwal);
  const [galatToko, setGalatToko] = useState<unknown>(null);
  const [sesi, setSesi] = useState<SessionInfo | null>(null);
  const [siap, setSiap] = useState(false);
  const sedangKeluar = useRef(false);
  const router = useRouter();

  const keluar = useCallback(
    async (semua = false) => {
      sedangKeluar.current = true;
      try {
        // Kunci chat (rahasia penuh) dicabut dulu selagi sesi masih ada, lalu jejak chat dihapus dari perangkat.
        // Keluar dari semua perangkat: kunci chat perangkat lain ikut dicabut.
        const id = toko.auth.session()?.customer.id;
        if (id) await cabutKunciChat(toko, id, semua, t('chat.nama_kunci'));
        await toko.auth.logout({ all: semua });
      } finally {
        hapusJejakChat(toko);
        router.replace('/');
        // Lepas penanda sesudah navigasi berjalan.
        setTimeout(() => {
          sedangKeluar.current = false;
        }, 1500);
      }
    },
    [toko, router],
  );

  useEffect(() => {
    let hidup = true;
    toko.auth.ready().then((s) => {
      if (!s) hapusJejakChat(toko);
      if (!hidup) return;
      setSesi(s);
      setSiap(true);
    });
    // Sesi berakhir (keluar di tab lain / kedaluwarsa) → jejak chat ikut dihapus.
    const lepas = toko.auth.onChange((s) => {
      if (!s) hapusJejakChat(toko);
      setSesi(s);
    });
    // Selalu cek toko dari browser: memastikan origin terdaftar dan data terbaru.
    toko.store
      .get()
      .then((s) => hidup && setStore(s))
      .catch((e) => hidup && setGalatToko(e));
    return () => {
      hidup = false;
      lepas();
    };
  }, [toko]);

  // Warna merek dari toko → variabel CSS.
  useEffect(() => {
    const w = warnaMerek(store?.color);
    if (!w) return;
    const akar = document.documentElement.style;
    akar.setProperty('--warna-merek', w.merek);
    akar.setProperty('--merek-teks', w.teks);
    if (w.tautan) akar.setProperty('--tautan-terang', w.tautan);
    else akar.removeProperty('--tautan-terang');
  }, [store?.color]);

  const nilai = useMemo(
    () => ({ toko, store, galatToko, sesi, siap, keluar, sedangKeluar }),
    [toko, store, galatToko, sesi, siap, keluar],
  );
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useSesi(): NilaiSesi {
  const k = useContext(Konteks);
  if (!k) throw new Error('useSesi() harus dipakai di dalam <SesiProvider>.');
  return k;
}

/** Pelindung halaman dasbor: belum masuk → /masuk?ke=<halaman ini>. */
export function WajibMasuk({ children, memuat }: { children: ReactNode; memuat?: ReactNode }) {
  const { siap, sesi, sedangKeluar } = useSesi();
  const router = useRouter();
  const jalur = usePathname();
  useEffect(() => {
    if (siap && !sesi && !sedangKeluar.current) {
      const ke = jalur + (typeof window !== 'undefined' ? window.location.search : '');
      router.replace(`/masuk?ke=${encodeURIComponent(ke)}`);
    }
  }, [siap, sesi, jalur, router, sedangKeluar]);
  if (!siap || !sesi) return <>{memuat ?? null}</>;
  return <>{children}</>;
}
