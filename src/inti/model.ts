// INTI — jangan diedit. Pembantu daftar model: tab jenis + harga per satuan untuk model media.
// Teks/gambar/embedding: harga per 1 juta token. Musik, suara (TTS), video: `price` per `unit_label` (mis. "per video").
// Server lama tanpa `category`: musik ikut tab Suara (seperti sebelumnya).
import type { Model } from '@bangunweb/toko';

/** Urutan tab jenis di halaman model. `music` dan `audio` (suara) sama-sama kind audio di API. */
export const URUTAN_JENIS = ['text', 'image', 'music', 'audio', 'video', 'embedding'] as const;

/** Tab sebuah model: musik dipisah dari suara. */
export function kelompokModel(m: Model): string {
  const k = m.kind || 'text';
  return k === 'audio' && m.category === 'music' ? 'music' : k;
}

/** Model media = punya harga per satuan (`price`). */
export function modelMedia(m: Model): m is Model & { price: number } {
  return typeof m.price === 'number';
}
