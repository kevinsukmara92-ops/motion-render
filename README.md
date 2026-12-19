# motion-render

Jalur render utama motion graphic berbasis kode milik Iqbal, dijalankan di
GitHub Actions. Film dipecah menjadi segmen-segmen yang dirender paralel di
beberapa runner, lalu disambung dengan ffmpeg.

## Alur kerja

1. **Muse menyiapkan proyek** di `projects/<nama>/`: `index.html` yang
   mengekspos `window.render(tDetik)`, `window.DUR`, `window.READY = true`,
   plus `project.json` berisi durasi, fps, dan resolusi. Aset besar/sensitif
   (voice-over, musik final) **tidak** diunggah ke repo publik ini — yang
   dirender di sini hanya gambarnya (*picture-only*); audio dimixing lokal.
2. **Dispatch render**, salah satu cara:
   - Manual: tab **Actions → Render motion graphic → Run workflow**, isi
     nama proyek, jumlah segmen, fps, dan resolusi.
   - Lewat Muse: ubah `render-request.json` (ganti `nonce`-nya) dan push;
     workflow berjalan otomatis dengan parameter dari file itu.
3. **Unduh hasil**: artifact `<proyek>-picture` di halaman run, atau aset
   release `render-<proyek>-<nomor run>` yang bisa diunduh publik.
4. **QC lokal**: Muse memeriksa durasi/fps/resolusi dengan ffprobe,
   membandingkan frame contoh, lalu mixing audio dan menyerahkan film final.

## Struktur

- `.github/workflows/render.yml` — workflow render (setup → matrix segmen → sambung + release)
- `tools/render-segment.mjs` — render rentang frame satu segmen (Playwright + ffmpeg)
- `tools/plan.mjs` — membagi total frame menjadi matriks segmen
- `core/lib.js` — helper bersama untuk proyek canvas
- `projects/<nama>/` — kode adegan tiap film; `fetch-assets.sh` opsional
  untuk mengunduh font/aset berlisensi bebas saat render

## Catatan

- Repo ini publik: jangan simpan kredensial, voice-over, atau aset pribadi
  di sini.
- Runner standar repo publik: 4 vCPU / 16 GB per job; makin banyak segmen,
  makin paralel — 8 segmen adalah bawaan yang wajar untuk film 1–3 menit.
