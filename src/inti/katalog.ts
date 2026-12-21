// INTI — jangan diedit. Alat bantu daftar model (beranda, model, detail, panduan, dasbor). Fungsi murni tanpa DOM:
//   jenis(m)               'text' | 'image' | 'video' | 'music' | 'audio' (suara) | 'embedding'
//   media(m)               true bila harga per satuan (price + unit_label), bukan per 1 jt token
//   penyedia(m)            { kunci, nama, logo, mono } dari field API `provider`/`logo` (cadangan: tebak dari nama)
//   logoAman(u)            URL logo hanya https:// atau relatif /… (tolak javascript:/data:/http:)
//   hargaUrut(m)           angka untuk mengurutkan termurah
//   kelompokPenyedia(ms)   [{ kunci, nama, logo, mono, jumlah }] urut terbanyak
//   kode(jenis, bahasa, o) contoh kode (teks polos) chat/gambar/musik/video/suara/embedding/stream
//   warnai(teks, bahasa)   token [teks, kelas?] untuk pewarnaan kode (dirender sebagai teks React, tanpa HTML)
// Semua teks dari server dirender sebagai teks React oleh pemanggil.
import type { Model, Package, Usage } from '@bangunweb/toko';
import { angka, ringkas, rupiah } from './format';
import { t } from './teks';

/** Info model media (v1.1). Kunci hanya ada bila datanya ada; klien wajib toleran. */
export interface InfoMedia {
  duration_seconds?: number;
  durations?: { seconds?: number; price?: number | null }[];
  aspect_ratios?: string[];
  resolutions?: string[];
  image_input?: 'tidak' | 'opsional' | 'wajib' | string;
  songs_per_request?: number;
  formats?: string[];
  voices_count?: number;
  voices?: { id: string; name?: string }[];
  max_characters?: number;
  language?: string;
}

/** Model + field v1.1 (provider, logo, deskripsi, media). Server lama tidak mengirimnya. */
export type ModelEtalase = Model & {
  provider?: string | null;
  provider_name?: string | null;
  logo?: string | null;
  logo_mono?: boolean;
  description?: string | null;
  media?: InfoMedia | null;
};

/** Paket + nilai saldo (v1.1, Rupiah) untuk bonus dan kalkulator. */
export type PaketEtalase = Package & { balance_value?: number };

/** Pemakaian + biaya Rupiah (v1.1). */
export type PemakaianEtalase = Omit<Usage, 'by_day' | 'by_model'> & {
  rupiah?: number | null;
  by_day: { date?: string; tokens?: number; rupiah?: number | null; display?: string }[];
  by_model: {
    model?: string;
    name?: string | null;
    tokens?: number;
    requests?: number;
    rupiah?: number | null;
    display?: string;
  }[];
};

export type Jenis = 'text' | 'image' | 'video' | 'music' | 'audio' | 'embedding';
export type JenisKode = Jenis | 'stream';
export type Bahasa = 'curl' | 'python' | 'js';

export const URUTAN: readonly Jenis[] = ['text', 'image', 'video', 'music', 'audio', 'embedding'];

/** Nama ikon per jenis (lihat src/tema/ikon). */
export const IKON_JENIS: Record<Jenis, string> = {
  text: 'teks',
  image: 'gambar',
  video: 'video',
  music: 'musik',
  audio: 'suara',
  embedding: 'sematan',
};

export const ENDPOINT: Record<JenisKode, string> = {
  text: '/chat/completions',
  image: '/images/generations',
  video: '/videos/generations',
  music: '/music/generations',
  audio: '/audio/speech',
  embedding: '/embeddings',
  stream: '/chat/completions',
};

type ModelLonggar = Partial<ModelEtalase> & { id?: string; name?: string };

export function jenis(m: ModelLonggar | null | undefined): Jenis {
  const k = m?.kind || 'text';
  if (k === 'audio' && m?.category === 'music') return 'music';
  return (URUTAN as readonly string[]).includes(k) ? (k as Jenis) : 'text';
}

export function adalahJenis(x: string | null | undefined): x is Jenis {
  return !!x && (URUTAN as readonly string[]).includes(x);
}

/** Model media = harga per satuan (`price`). */
export function media(m: ModelLonggar | null | undefined): m is ModelLonggar & { price: number } {
  return typeof m?.price === 'number';
}

export interface Penyedia {
  kunci: string;
  nama: string;
  logo: string | null;
  mono: boolean;
  /** Model racikan toko sendiri (server v1.1 mengirim provider: null). */
  racikan?: boolean;
}

/** Cadangan bila server belum mengirim `provider` (server lama / mode contoh lama): tebak dari id + nama. */
const TEBAK: [RegExp, string, string][] = [
  [/^(gpt|o\d|chatgpt|dall-?e|whisper|text-embedding|openai|sora)/, 'openai', 'OpenAI'],
  [/claude|anthropic/, 'claude', 'Claude'],
  [/gemini|gemma|veo|lyria|imagen|nano-banana|google/, 'google', 'Google'],
  [/deepseek/, 'deepseek', 'DeepSeek'],
  [/qwen|qwq|alibaba/, 'qwen', 'Qwen'],
  [/^wan|wan-?\d/, 'wan', 'Wan'],
  [/grok|xai/, 'grok', 'xAI Grok'],
  [/kimi|moonshot/, 'kimi', 'Kimi'],
  [/glm|zhipu|chatglm/, 'glm', 'GLM'],
  [/minimax|hailuo|abab/, 'minimax', 'MiniMax'],
  [/mistral|codestral|devstral|magistral|ministral|pixtral/, 'mistral', 'Mistral'],
  [/hunyuan|tencent/, 'hunyuan', 'Hunyuan'],
  [/seedance|seedream|bytedance/, 'bytedance', 'ByteDance'],
  [/doubao/, 'doubao', 'Doubao'],
  [/suno/, 'suno', 'Suno'],
  [/eleven/, 'elevenlabs', 'ElevenLabs'],
  [/kling/, 'kling', 'Kling'],
  [/vidu/, 'vidu', 'Vidu'],
  [/nemotron|nvidia/, 'nvidia', 'NVIDIA'],
  [/mimo|xiaomi/, 'xiaomi', 'Xiaomi'],
  [/llama|meta/, 'meta', 'Meta'],
  [/step-?\d|stepfun/, 'stepfun', 'StepFun'],
];

const BUKAN_KELUARGA = /^(lainnya|lain|other|others)$/i;

export function penyedia(m: ModelLonggar | null | undefined): Penyedia {
  if (!m) return { kunci: 'lain', nama: '', logo: null, mono: false };
  const logo = logoAman(m.logo);
  const mono = !!m.logo_mono;
  if (m.provider) {
    return { kunci: String(m.provider), nama: m.provider_name || m.family || String(m.provider), logo, mono };
  }
  // Server v1.1 mengirim `provider: null` untuk model racikan toko sendiri: jangan ditebak.
  if ('provider' in m) {
    const nama = m.family && !BUKAN_KELUARGA.test(m.family) ? m.family : '';
    return { kunci: 'lain', nama, logo, mono, racikan: true };
  }
  const cari = `${m.id || ''} ${m.name || ''} ${m.family || ''}`.toLowerCase();
  for (const [re, kunci, nama] of TEBAK) {
    if (re.test(cari)) return { kunci, nama, logo, mono };
  }
  const nama = m.family && !BUKAN_KELUARGA.test(m.family) ? m.family : '';
  return { kunci: nama ? nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'lain', nama, logo, mono };
}

/** Logo hanya dari https:// atau alamat relatif (tanpa skema): mencegah javascript:/data: dari data server. */
export function logoAman(u: unknown): string | null {
  if (!u || typeof u !== 'string') return null;
  if (/^https:\/\//i.test(u)) return u;
  if (/^\/(?!\/)/.test(u) && !u.includes('\\')) return u;
  return null;
}

export function hargaUrut(m: ModelLonggar): number {
  if (media(m)) return m.price;
  if (typeof m.input_per_million === 'number') return m.input_per_million;
  if (typeof m.output_per_million === 'number') return m.output_per_million;
  return Number.POSITIVE_INFINITY;
}

export type KelompokPenyedia = Penyedia & { jumlah: number };

export function kelompokPenyedia(models: readonly ModelLonggar[] | null | undefined): KelompokPenyedia[] {
  const peta = new Map<string, KelompokPenyedia>();
  for (const m of models || []) {
    const p = penyedia(m);
    if (!p.nama || p.racikan) continue;
    const ada = peta.get(p.kunci);
    if (ada) {
      ada.jumlah++;
      if (!ada.logo && p.logo) Object.assign(ada, { logo: p.logo, mono: p.mono });
    } else peta.set(p.kunci, { ...p, jumlah: 1 });
  }
  return [...peta.values()].sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama));
}

/** Model termurah per jenis (hanya yang punya harga). */
export function termurahPerJenis<T extends ModelLonggar>(
  models: readonly T[] | null | undefined,
): Partial<Record<Jenis, T>> {
  const o: Partial<Record<Jenis, T>> = {};
  for (const m of models || []) {
    const j = jenis(m);
    const h = hargaUrut(m);
    if (!Number.isFinite(h)) continue;
    const ada = o[j];
    if (!ada || h < hargaUrut(ada)) o[j] = m;
  }
  return o;
}

export function hitungPerJenis(models: readonly ModelLonggar[] | null | undefined): Partial<Record<Jenis, number>> {
  const o: Partial<Record<Jenis, number>> = {};
  for (const m of models || []) {
    const j = jenis(m);
    o[j] = (o[j] || 0) + 1;
  }
  return o;
}

/** Model yang cocok untuk contoh: tak perlu pembelian khusus, murah, dari penyedia besar yang dikenal. */
export function contohModel<T extends ModelLonggar>(
  models: readonly T[] | null | undefined,
  j: Jenis = 'text',
): T | null {
  const cocok = (models || []).filter((m) => jenis(m) === j);
  const bebas = cocok.filter((m) => !m.requires_purchase);
  const urut = (bebas.length ? bebas : cocok).slice().sort((a, b) => hargaUrut(a) - hargaUrut(b));
  const besar = new Set(
    kelompokPenyedia(models)
      .filter((p) => p.jumlah >= 3)
      .map((p) => p.kunci),
  );
  const dikenal = (m: T) => {
    const p = penyedia(m);
    return !!p.nama && !p.racikan;
  };
  return urut.find((m) => dikenal(m) && besar.has(penyedia(m).kunci)) || urut.find(dikenal) || urut[0] || null;
}

/** Alamat halaman detail model (/model/<id>; id boleh berisi titik atau garis miring). */
export function urlDetail(m: string | { id: string }): string {
  return `/model/${encodeURIComponent(typeof m === 'string' ? m : m.id)}`;
}

/** Harga ringkas: { nilai: 'Rp28', satuan: 'per 1 jt token masuk' } atau null. */
export function hargaRingkas(m: ModelLonggar): { nilai: string; satuan: string } | null {
  if (media(m)) return { nilai: rupiah(m.price), satuan: m.unit_label || '' };
  if (typeof m.input_per_million === 'number') return { nilai: rupiah(m.input_per_million), satuan: t('model.per_jt') };
  if (typeof m.output_per_million === 'number')
    return { nilai: rupiah(m.output_per_million), satuan: t('model.per_jt') };
  return null;
}

/** Persen bonus saldo paket (perkiraan tampilan): saldo diterima ÷ harga − 1. null bila tak bisa dihitung. */
export function bonusPersen(p: PaketEtalase): number | null {
  // Toko bersatuan token bisa mengirim balance_value 0 (nilai Rupiah tak diketahui) → tanpa bonus.
  if (typeof p.balance_value !== 'number' || p.balance_value <= 0 || !p.price) return null;
  return Math.max(0, Math.round((p.balance_value / p.price - 1) * 100));
}

/** Nilai saldo Rupiah paket bila diketahui (> 0), selain itu null. */
export function nilaiSaldo(p: PaketEtalase): number | null {
  return typeof p.balance_value === 'number' && p.balance_value > 0 ? p.balance_value : null;
}

/** Paket disorot (label populer/terlaris/rekomendasi). */
export function paketSorot(p: Package): boolean {
  return !!p.badge && /populer|terlaris|rekomendasi/i.test(p.badge);
}

/* ---------- contoh kode ---------- */

const amanId = (s: unknown) => String(s || 'model').replace(/[^A-Za-z0-9._:/-]/g, '') || 'model';

export interface OpsiKode {
  /** base URL …/v1 */
  base: string;
  /** id model */
  model?: string;
  durasi?: number;
  rasio?: string;
  suara?: string;
}

/** Opsi kode dari info media model (durasi, rasio, suara pertama). */
export function opsiMedia(m: ModelLonggar | null | undefined): Omit<OpsiKode, 'base'> {
  const md = m?.media || {};
  return { durasi: md.duration_seconds, rasio: md.aspect_ratios?.[0], suara: md.voices?.[0]?.id };
}

/** Contoh kode (teks polos) mengikuti format gerbang toko (kompatibel OpenAI). */
export function kode(j: JenisKode, bahasa: Bahasa, opsi: OpsiKode): string {
  const base = String(opsi.base || '').replace(/\/+$/, '');
  const model = amanId(opsi.model);
  const k = t('kode.pesan');
  const env = bahasa === 'python' ? 'os.environ["API_KEY"]' : 'process.env.API_KEY';
  if (j === 'image') {
    const p = t('kode.prompt_gambar');
    if (bahasa === 'curl')
      return `curl ${base}/images/generations \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "model": "${model}",\n    "prompt": "${p}",\n    "size": "1024x1024"\n  }'`;
    if (bahasa === 'python')
      return `import os\nfrom openai import OpenAI\n\nclient = OpenAI(\n    base_url="${base}",\n    api_key=${env},\n)\n\nimg = client.images.generate(\n    model="${model}",\n    prompt="${p}",\n    size="1024x1024",\n)\nprint(img.data[0].url or img.data[0].b64_json[:40])`;
    return `import OpenAI from "openai";\n\nconst client = new OpenAI({\n  baseURL: "${base}",\n  apiKey: ${env},\n});\n\nconst img = await client.images.generate({\n  model: "${model}",\n  prompt: "${p}",\n  size: "1024x1024",\n});\nconsole.log(img.data[0].url ?? img.data[0].b64_json);`;
  }
  if (j === 'music') {
    const p = t('kode.prompt_musik');
    const l = t('kode.lirik');
    if (bahasa === 'curl')
      return `# Selesai dalam 1-3 menit; data[].b64_json = MP3 (base64)\ncurl ${base}/music/generations \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  --max-time 900 -o lagu.json \\\n  -d '{\n    "model": "${model}",\n    "prompt": "${p}",\n    "lyrics": "${l}"\n  }'`;
    if (bahasa === 'python')
      return `import os, base64, requests\n\nr = requests.post(\n    "${base}/music/generations",\n    headers={"Authorization": "Bearer " + ${env}},\n    json={"model": "${model}", "prompt": "${p}", "lyrics": "${l}"},\n    timeout=900,\n)\nhasil = r.json()\nfor i, x in enumerate(hasil["data"], 1):\n    open(f"lagu-{i}." + x["format"], "wb").write(base64.b64decode(x["b64_json"]))`;
    return `import { writeFileSync } from "node:fs";\n\nconst r = await fetch("${base}/music/generations", {\n  method: "POST",\n  headers: {\n    Authorization: "Bearer " + ${env},\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify({ model: "${model}", prompt: "${p}", lyrics: "${l}" }),\n});\nconst hasil = await r.json();\nif (hasil.error) throw new Error(hasil.error.message);\nhasil.data.forEach((x, i) => writeFileSync(\`lagu-\${i + 1}.\${x.format}\`, Buffer.from(x.b64_json, "base64")));`;
  }
  if (j === 'video') {
    const p = t('kode.prompt_video');
    const d = Number.isInteger(opsi.durasi) && (opsi.durasi as number) > 0 ? (opsi.durasi as number) : 0;
    const r = String(opsi.rasio || '').replace(/[^0-9:]/g, '');
    if (bahasa === 'curl')
      return `# 1) Buat pekerjaan (balasan berisi id)\ncurl ${base}/videos/generations \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "model": "${model}",\n    "prompt": "${p}"${d ? `,\n    "duration": ${d}` : ''}${r ? `,\n    "aspect_ratio": "${r}"` : ''}\n  }'\n\n# 2) Cek status sampai "done"\ncurl ${base}/videos/ID_VIDEO -H "Authorization: Bearer $API_KEY"\n\n# 3) Unduh MP4\ncurl -L ${base}/videos/ID_VIDEO/content -H "Authorization: Bearer $API_KEY" -o video.mp4`;
    if (bahasa === 'python')
      return `import os, time, requests\n\nB = "${base}"\nH = {"Authorization": "Bearer " + ${env}}\njob = requests.post(B + "/videos/generations", headers=H, json={\n    "model": "${model}",\n    "prompt": "${p}",${d ? `\n    "duration": ${d},` : ''}${r ? `\n    "aspect_ratio": "${r}",` : ''}\n}, timeout=240).json()\n\nwhile job.get("status") == "rendering":\n    time.sleep(10)\n    job = requests.get(B + "/videos/" + job["id"], headers=H).json()\n\nif job["status"] == "done":\n    mp4 = requests.get(B + "/videos/" + job["id"] + "/content", headers=H)\n    open("video.mp4", "wb").write(mp4.content)\nelse:\n    print(job.get("failure_reason"), job.get("refunded"))`;
    return `import { writeFileSync } from "node:fs";\n\nconst B = "${base}";\nconst H = { Authorization: "Bearer " + ${env}, "Content-Type": "application/json" };\nlet job = await (await fetch(B + "/videos/generations", {\n  method: "POST",\n  headers: H,\n  body: JSON.stringify({ model: "${model}", prompt: "${p}"${d ? `, duration: ${d}` : ''}${r ? `, aspect_ratio: "${r}"` : ''} }),\n})).json();\n\nwhile (job.status === "rendering") {\n  await new Promise((s) => setTimeout(s, 10_000));\n  job = await (await fetch(B + "/videos/" + job.id, { headers: H })).json();\n}\nif (job.status === "done") {\n  const mp4 = await fetch(B + "/videos/" + job.id + "/content", { headers: H });\n  writeFileSync("video.mp4", Buffer.from(await mp4.arrayBuffer()));\n} else console.log(job.failure_reason, job.refunded);`;
  }
  if (j === 'audio') {
    const p = t('kode.teks_suara');
    const v = String(opsi.suara || '').replace(/[^A-Za-z0-9._-]/g, '');
    if (bahasa === 'curl')
      return `curl ${base}/audio/speech \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -o suara.mp3 \\\n  -d '{\n    "model": "${model}",\n    "input": "${p}"${v ? `,\n    "voice": "${v}"` : ''}\n  }'`;
    if (bahasa === 'python')
      return `import os, requests\n\nr = requests.post(\n    "${base}/audio/speech",\n    headers={"Authorization": "Bearer " + ${env}},\n    json={"model": "${model}", "input": "${p}"${v ? `, "voice": "${v}"` : ''}},\n    timeout=130,\n)\nr.raise_for_status()\nopen("suara.mp3", "wb").write(r.content)`;
    return `import { writeFileSync } from "node:fs";\n\nconst r = await fetch("${base}/audio/speech", {\n  method: "POST",\n  headers: {\n    Authorization: "Bearer " + ${env},\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify({ model: "${model}", input: "${p}"${v ? `, voice: "${v}"` : ''} }),\n});\nif (!r.ok) throw new Error((await r.json()).error?.message);\nwriteFileSync("suara.mp3", Buffer.from(await r.arrayBuffer()));`;
  }
  if (j === 'stream') {
    if (bahasa === 'curl')
      return `# -N = tampilkan potongan jawaban begitu tiba (Server-Sent Events)\ncurl -N ${base}/chat/completions \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "model": "${model}",\n    "stream": true,\n    "messages": [{"role": "user", "content": "${k}"}]\n  }'`;
    if (bahasa === 'python')
      return `import os\nfrom openai import OpenAI\n\nclient = OpenAI(base_url="${base}", api_key=${env})\n\nstream = client.chat.completions.create(\n    model="${model}",\n    messages=[{"role": "user", "content": "${k}"}],\n    stream=True,\n)\nfor bagian in stream:\n    print(bagian.choices[0].delta.content or "", end="", flush=True)`;
    return `import OpenAI from "openai";\n\nconst client = new OpenAI({ baseURL: "${base}", apiKey: ${env} });\n\nconst stream = await client.chat.completions.create({\n  model: "${model}",\n  messages: [{ role: "user", content: "${k}" }],\n  stream: true,\n});\nfor await (const bagian of stream) {\n  process.stdout.write(bagian.choices[0]?.delta?.content ?? "");\n}`;
  }
  if (j === 'embedding') {
    if (bahasa === 'curl')
      return `curl ${base}/embeddings \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model": "${model}", "input": "${k}"}'`;
    if (bahasa === 'python')
      return `import os\nfrom openai import OpenAI\n\nclient = OpenAI(base_url="${base}", api_key=${env})\nv = client.embeddings.create(model="${model}", input="${k}")\nprint(len(v.data[0].embedding))`;
    return `import OpenAI from "openai";\n\nconst client = new OpenAI({ baseURL: "${base}", apiKey: ${env} });\nconst v = await client.embeddings.create({ model: "${model}", input: "${k}" });\nconsole.log(v.data[0].embedding.length);`;
  }
  if (bahasa === 'curl')
    return `curl ${base}/chat/completions \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "model": "${model}",\n    "messages": [{"role": "user", "content": "${k}"}]\n  }'`;
  if (bahasa === 'python')
    return `# pip install openai\nimport os\nfrom openai import OpenAI\n\nclient = OpenAI(\n    base_url="${base}",\n    api_key=${env},\n)\n\nresp = client.chat.completions.create(\n    model="${model}",\n    messages=[{"role": "user", "content": "${k}"}],\n)\nprint(resp.choices[0].message.content)`;
  return `// npm install openai\nimport OpenAI from "openai";\n\nconst client = new OpenAI({\n  baseURL: "${base}",\n  apiKey: ${env},\n});\n\nconst resp = await client.chat.completions.create({\n  model: "${model}",\n  messages: [{ role: "user", content: "${k}" }],\n});\nconsole.log(resp.choices[0].message.content);`;
}

/** Token pewarnaan: [teks, kelas?] (k1 kata kunci, k2 string, k3 komentar, k4 fungsi, k5 angka). */
export type TokenKode = [string, string?];

export function warnai(teks: string, bahasa: Bahasa): TokenKode[] {
  const kunci =
    bahasa === 'python'
      ? 'from|import|print|while|if|else|for|in|None|True|False|open'
      : bahasa === 'js'
        ? 'import|from|const|let|await|new|if|else|while|throw|process'
        : 'curl';
  const re = new RegExp(
    `((?:^|(?<=\\n))[ \\t]*(?:#|//)[^\\n]*)|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|\\b(${kunci})\\b|(\\.\\w+)(?=\\()|\\b(\\d[\\d_]*)\\b|(\\s-[HdLoX]\\b)`,
    'g',
  );
  const o: TokenKode[] = [];
  let pos = 0;
  for (const m of teks.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > pos) o.push([teks.slice(pos, i)]);
    const kelas = m[1] ? 'k3' : m[2] ? 'k2' : m[3] ? 'k1' : m[4] ? 'k4' : m[5] ? 'k5' : 'k1';
    if (m[4]) {
      o.push(['.']);
      o.push([m[4].slice(1), kelas]);
    } else o.push([m[0], kelas]);
    pos = i + m[0].length;
  }
  if (pos < teks.length) o.push([teks.slice(pos)]);
  return o;
}

/* ---------- grafik & pemakaian ---------- */

/** Skala sumbu "bagus" (0, 500, 1.000, …). */
export function skalaBagus(maks: number): { atas: number; langkah: number } {
  if (maks <= 0) return { atas: 1, langkah: 1 };
  const kasar = maks / 5;
  const p = 10 ** Math.floor(Math.log10(kasar));
  const langkah = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= kasar) || 10 * p;
  return { atas: Math.ceil(maks / langkah) * langkah, langkah };
}

export interface TitikHarian {
  date: string;
  nilai: number;
  label: string;
}

/** Data per hari dari /me/usage: Rupiah bila server mengirim (v1.1), selain itu token. */
export function dataHarian(u: PemakaianEtalase | Usage): { rupiah: boolean; data: TitikHarian[] } {
  const perHari = (u.by_day || []) as PemakaianEtalase['by_day'];
  const pakaiRp = perHari.some((d) => typeof d.rupiah === 'number');
  return {
    rupiah: pakaiRp,
    data: perHari.map((d) => {
      const nilai = pakaiRp ? Number(d.rupiah) || 0 : Number(d.tokens) || 0;
      return {
        date: d.date || '',
        nilai,
        label: d.display || (pakaiRp ? rupiah(nilai) : `${angka(nilai)} token`),
      };
    }),
  };
}

/** Nilai biaya sebuah baris pemakaian: Rupiah (v1.1) atau teks dari server / token. */
export function biayaTampil(x: { rupiah?: number | null; display?: string; tokens?: number }): string {
  return typeof x.rupiah === 'number' ? rupiah(x.rupiah) : x.display || `${ringkas(x.tokens || 0)} token`;
}

/** Inisial nama untuk avatar (maks 2 huruf). */
export function inisial(nama: string | null | undefined): string {
  const kata = String(nama || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((kata[0]?.[0] || '') + (kata[1]?.[0] || '')).toUpperCase() || '?';
}
