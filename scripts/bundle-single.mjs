// game-deploy-v2 一式を 1つの HTML にまとめる（オフラインで開ける単一ファイル）。
//
// - index.html の <link>/<script> 参照を、実ファイルの中身で置き換える
// - 任務のミニゲームは iframe ではなく、srcdoc で埋め込む
// - file:// で開くと localStorage が使えない環境があるため、
//   使えない場合だけメモリに退避するフォールバックを先頭に入れる
//
// 使い方: node scripts/bundle-single.mjs [出力先]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', 'game-deploy-v2');

const outPath = process.argv[2]
    || join(process.env.USERPROFILE || '.', 'Downloads', 'great-railway-republic.html');

// file:// でも落ちないようにする。localStorage が例外を投げる環境では
// メモリ上の Map で代替する（保存はされないが、起動と操作は継続できる）。
const STORAGE_SHIM = `(function(){
  try {
    var k = '__probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return;
  } catch (e) {}
  console.warn('[bundle] localStorage が使えないため、このセッション内だけ保持します');
  var mem = Object.create(null);
  var store = {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function(k, v){ mem[k] = String(v); },
    removeItem: function(k){ delete mem[k]; },
    clear: function(){ mem = Object.create(null); },
    key: function(i){ return Object.keys(mem)[i] || null; }
  };
  Object.defineProperty(store, 'length', { get: function(){ return Object.keys(mem).length; } });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true });
})();`;

const read = p => readFile(join(ROOT, p), 'utf8');

let html = await read('index.html');

// ---- CSS ----------------------------------------------------------------
const styleTag = (css, label) =>
    `<style data-source="${label}">\n${css}\n</style>`;

html = html.replace(
    /<link rel="stylesheet" href="css\/([^"?]+)(?:\?[^"]*)?">/g,
    (m, file) => `<!-- inlined css/${file} -->`
);
for (const file of ['styles.css', 'tailwind.css']) {
    const css = await read(`css/${file}`);
    const marker = `<!-- inlined css/${file} -->`;
    if (!html.includes(marker)) {
        console.warn(`(css not referenced: ${file})`);
        continue;
    }
    html = html.replace(marker, styleTag(css, `css/${file}`));
}

// ---- JS -----------------------------------------------------------------
for (const file of [
    'data.js', 'state.js', 'progression.js', 'weapon-names.js',
    'tutorial.js', 'missions.js', 'gacha.js', 'game.js'
]) {
    const re = new RegExp(`<script src="js/${file.replace('.', '\\.')}(?:\\?[^"]*)?"><\\/script>`);
    if (!re.test(html)) {
        console.warn(`(script not referenced: ${file})`);
        continue;
    }
    const js = await read(`js/${file}`);
    // </script> がソース内に現れても途中で閉じないよう分割する。
    const safe = js.replace(/<\/script/gi, '<\\/script');
    html = html.replace(re, () => `<script data-source="js/${file}">\n${safe}\n</script>`);
}

// ---- 外部CDNの除去 -------------------------------------------------------
// Tailwind はビルド済みCSSを同梱済みなのでCDNは不要。フォントは
// オフラインだと取得できないが、指定が残っていても代替フォントで表示される。
// ネットワークに一切出ないよう、両方のタグを取り除く。
html = html.replace(/<script[^>]+src="https:\/\/cdn\.tailwindcss\.com"[^>]*><\/script>\s*/g, '');
html = html.replace(/<link[^>]+href="https:\/\/fonts\.googleapis\.com[^"]*"[^>]*>\s*/g, '');

// ミニゲーム側にも同じCDN参照があるので落とす。
const minigame = (await read('minigames/night-watch/index.html'))
    .replace(/<script[^>]+src="https:\/\/cdn\.tailwindcss\.com"[^>]*><\/script>\s*/g, '')
    .replace(/<link[^>]+href="https:\/\/fonts\.googleapis\.com[^"]*"[^>]*>\s*/g, '');
const escaped = minigame
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');

// missions.js は相対URLを iframe.src に入れるので、単一ファイルでは
// srcdoc に切り替える。ここでは iframe 要素に srcdoc を持たせ、
// 起動時に src を消す小さな差し替えを入れる。
html = html.replace(
    '<iframe id="night-watch-frame" title="Night Watch 夜間警備"',
    `<iframe id="night-watch-frame" title="Night Watch 夜間警備" srcdoc="${escaped}"`
);

const singleFilePatch = `
<script data-source="bundle-patch">
(function(){
  // 単一ファイル版では、任務のミニゲームは srcdoc で埋め込んである。
  // missions.js が src を差し替えると外部ファイルを探して失敗するので、
  // srcdoc を維持したまま表示だけ切り替える。
  var origOpen = window.openNightWatch;
  window.openNightWatch = function(){
    var overlay = document.getElementById('night-watch-overlay');
    var frame = document.getElementById('night-watch-frame');
    if (!overlay || !frame) return;
    // 前回の状態を持ち越さないよう、srcdoc を入れ直す。
    var doc = frame.getAttribute('srcdoc');
    frame.removeAttribute('srcdoc');
    frame.setAttribute('srcdoc', doc);
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    if (typeof startBackgroundFarming === 'function') startBackgroundFarming();
  };
  window.closeNightWatch = function(){
    var overlay = document.getElementById('night-watch-overlay');
    if (overlay) { overlay.classList.add('hidden'); overlay.classList.remove('flex'); }
    if (typeof stopBackgroundFarming === 'function') stopBackgroundFarming();
    if (typeof renderMissionTab === 'function') renderMissionTab();
  };
})();
</script>`;

// ---- localStorage フォールバックを先頭に -------------------------------
html = html.replace(
    /<head([^>]*)>/i,
    `<head$1>\n<script data-source="localstorage-shim">${STORAGE_SHIM}</script>`
);

// パッチは game.js の後（末尾 </body> の直前）に置く。
html = html.replace(/<\/body>/i, `${singleFilePatch}\n</body>`);

// 外部参照が残っていないか確認する（https も含めて単一ファイルにする）。
const leftovers = [...html.matchAll(/<(?:script[^>]+src|link[^>]+href)="(?!data:)([^"]+)"/g)]
    .map(m => m[1]);
if (leftovers.length) {
    console.error('未処理の外部参照:', leftovers);
    process.exit(1);
}

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, html, 'utf8');

console.log('output :', outPath);
console.log('bytes  :', Buffer.byteLength(html, 'utf8'));
console.log('css    :', (html.match(/<style data-source=/g) || []).length);
console.log('js     :', (html.match(/<script data-source="js\//g) || []).length);
