// Stages public static frontend files into ./dist-cf/ for Cloudflare Workers Static Assets
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'dist-cf');
const PUBLIC_FILES = ['index.html', 'studio.html', 'manifest.json'];
const PUBLIC_DIRS = ['css', 'js', 'assets', 'topics'];
const MAX_CF_FILE_BYTES = 25 * 1024 * 1024;

let copiedCount = 0;
let totalBytes = 0;

function copyFileChecked(src, dest) {
  const st = fs.statSync(src);
  if (st.size > MAX_CF_FILE_BYTES) {
    throw new Error(`File exceeds Cloudflare Workers 25 MiB asset limit: ${src} (${st.size} bytes)`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  copiedCount += 1;
  totalBytes += st.size;
}

function copyDirClean(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirClean(src, dest);
    } else if (entry.isFile()) {
      copyFileChecked(src, dest);
    }
  }
}

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const file of PUBLIC_FILES) {
  const src = path.join(ROOT_DIR, file);
  if (fs.existsSync(src)) {
    copyFileChecked(src, path.join(OUT_DIR, file));
  }
}

for (const dir of PUBLIC_DIRS) {
  copyDirClean(path.join(ROOT_DIR, dir), path.join(OUT_DIR, dir));
}

const headersContent = `/assets/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/
  Cache-Control: no-cache

/*.html
  Cache-Control: no-cache

/js/*
  Cache-Control: no-cache

/css/*
  Cache-Control: no-cache

/manifest.json
  Cache-Control: no-cache
`;

fs.writeFileSync(path.join(OUT_DIR, '_headers'), headersContent, 'utf8');

const mb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`CF_ASSETS_PREPARED files=${copiedCount} sizeMB=${mb} out=${OUT_DIR}`);
