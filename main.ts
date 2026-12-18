// EMBERFALL DUEL — entrypoint penyerahan untuk best-card-game-20261218-0000.
//
// Game-nya sendiri hidup sepenuhnya di game/: duel kartu satu lawan satu di meja
// bara, pemain melawan AI penjaga bara, tangan dan total nyawa selalu terlihat,
// dan pertandingan berakhir di layar menang atau kalah yang jelas. File ini
// bukan bagian dari permainan; tugasnya hanya mengantar paket itu ke grader.
//
// Yang dilakukan program ini, berurutan:
//   1. Menyalin pohon game/ apa adanya ke folder output.
//   2. Menyalin screenshots/ (sampul lebih dulu menurut nama) ke output.
//   3. Membangun dossier.json dari salinan yang baru ditulis, memakai
//      buildDossier dari vendor/makefun-game.ts dengan caps gate yang sama,
//      supaya dossier yang diserahkan identik byte-per-byte dengan yang
//      dibangun ulang oleh scorer dari game/ dan screenshots/ yang sama.
//   4. Mencetak ringkasan singkat: berapa file game dan screenshot yang
//      terkirim, dan berapa byte dossier-nya.
//
// Di dalam grader output-nya /output; di luar grader MAKEFUN_OUTPUT_DIR
// menggantikan peran folder itu. Program ini deterministik: urutan salin
// diurutkan menurut nama, tidak ada timestamp atau acak yang ditulis, jadi
// dua kali jalan menghasilkan byte yang sama persis.

import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const GAME_TITLE = 'EMBERFALL DUEL';
const ENTRY_VERSION = '1.0.0';
const COMPETITION_SLUG = 'best-card-game-20261218-0000';

// Caps gate kompetisi ini: teks dossier 160 KiB, paling banyak 4 screenshot
// masing-masing 256 KiB, game/ paling banyak 993 entri dan 48 MiB, dan setiap
// path di bawah game/ paling panjang 1.000 byte UTF-8.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoRoot = import.meta.dirname;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Salin satu pohon direktori secara rekursif dan kembalikan jumlah file yang
// tersalin. Entri diurutkan menurut nama supaya urutan salinnya stabil di
// mesin mana pun; direktori dibuat sebelum isinya ditulis.
function copyTree(fromDir: string, toDir: string): number {
  mkdirSync(toDir, { recursive: true });
  let copied = 0;
  const entries = readdirSync(fromDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

mkdirSync(outputDir, { recursive: true });

const gameFileCount = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
const screenshotCount = copyTree(
  join(repoRoot, 'screenshots'),
  join(outputDir, 'screenshots'),
);

// Dossier dibangun dari salinan di output, bukan dari repo, jadi yang
// diserahkan terbukti cocok dengan file yang benar-benar terkirim. Kalau
// buildDossier menolak (caps terlampaui, screenshot bukan PNG/JPEG, dan
// sejenisnya), alasannya dicetak dan program keluar dengan kode gagal —
// tidak ada dossier setengah jadi yang tertinggal untuk diserahkan.
let dossier: Uint8Array;
try {
  dossier = buildDossier(outputDir, DOSSIER_CAPS);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`${GAME_TITLE}: dossier ditolak — ${err.message}`);
  process.exit(1);
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`${GAME_TITLE} v${ENTRY_VERSION} (${COMPETITION_SLUG})`);
console.log(`output: ${outputDir}`);
console.log(`game files copied: ${gameFileCount}`);
console.log(`screenshots copied: ${screenshotCount}`);
console.log(`dossier.json written: ${dossier.length} bytes`);
console.log(`total files handed in: ${gameFileCount + screenshotCount + 1} (game + screenshots + dossier.json)`);
