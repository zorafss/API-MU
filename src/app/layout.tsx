// Kerangka seluruh situs: huruf, metadata dari toko (SSR), penyedia sesi, kepala & kaki.
import type { Metadata, Viewport } from 'next';
import { Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { dataPublik } from '@/inti/server';
import { SesiProvider } from '@/inti/sesi';
import { t } from '@/inti/teks';
import { BannerContoh } from '@/tema/BannerContoh';
import { Kaki } from '@/tema/Kaki';
import { Kepala } from '@/tema/Kepala';
import { ToastProvider } from '@/tema/Toast';
import '@/tema/tokens.css';
import '@/tema/gaya.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
  weight: ['400', '500'],
});

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { store } = await dataPublik();
  const nama = store?.name || 'Toko';
  const situs = process.env.NEXT_PUBLIC_SITE_URL || store?.site_url || undefined;
  return {
    title: { default: store?.tagline ? `${nama} · ${store.tagline}` : nama, template: `%s · ${nama}` },
    description: store?.description || store?.tagline || undefined,
    metadataBase: situs ? new URL(situs) : undefined,
    icons: { icon: store?.logo_url || '/favicon.svg' },
    openGraph: { title: nama, description: store?.tagline || undefined, siteName: nama, type: 'website' },
  };
}

export async function generateViewport(): Promise<Viewport> {
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#1d4ed8',
  };
}

export default async function TataUtama({ children }: { children: ReactNode }) {
  const { store } = await dataPublik();
  return (
    <html lang="id" className={`${jakarta.variable} ${newsreader.variable}`}>
      <body>
        <SesiProvider storeAwal={store}>
          <ToastProvider>
            <a className="lompat" href="#isi">
              {t('umum.lewati')}
            </a>
            <BannerContoh />
            <Kepala />
            <main id="isi" tabIndex={-1}>
              {children}
            </main>
            <Kaki />
          </ToastProvider>
        </SesiProvider>
      </body>
    </html>
  );
}
