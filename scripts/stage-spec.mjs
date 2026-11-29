// ステージ追加に必要な情報だけを抜き出した仕様書HTMLを作る。
// Gemini に渡して新しい勢力（＝新しいステージ群）を書かせるのが目的なので、
// ゲーム本体のコードやアセットは含めず、データ定義の形と実例だけを載せる。

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', 'game-deploy-v2');
const OUT = join(ROOT, 'outputs', 'stage-authoring-spec.html')
    || process.argv[2];

const outPath = process.argv[2]
    || join(process.env.USERPROFILE || '.', 'Downloads', 'stage-authoring-spec.html');

const read = p => readFile(join(ROOT, p), 'utf8');

// ---- 実データから実例を抜く -------------------------------------------
const dataJs = await read('js/data.js');

function section(src, startMarker, endMarker) {
    const s = src.indexOf(startMarker);
    if (s < 0) return '';
    const e = endMarker ? src.indexOf(endMarker, s) : -1;
    return (e > s ? src.slice(s, e) : src.slice(s)).trim();
}

// FACTIONS から1件ぶんの実例を取り出す
const factionsSrc = section(dataJs, 'const FACTIONS = [', '\n];');

// オブジェクト定義ブロックを、波括弧の対応を数えて切り出す。
// 正規表現で1行だけ拾うと閉じ括弧が落ちるため、深さを追う。
// 起点は「宣言の直後の { 」。配列（[）で始まる定義でも同じように扱える。
function extractBlocks(src, startMarker, count) {
    const start = src.indexOf(startMarker);
    if (start < 0) return [];
    const blocks = [];
    const open = src.indexOf('{', start);
    if (open < 0) return [];
    let i = open;
    let depth = 0;
    let blockStart = -1;

    while (i < src.length && blocks.length < count) {
        const ch = src[i];
        if (ch === '{') {
            if (depth === 0) blockStart = i;
            depth++;
        } else if (ch === '}') {
            depth--;
            if (depth === 0 && blockStart >= 0) {
                const text = src.slice(blockStart, i + 1).trim();
                // 中のキーが3つ以上あるものだけ（壊れた断片を除く）
                if ((text.match(/:/g) || []).length >= 3) blocks.push(text);
                blockStart = -1;
            }
            if (depth < 0) break;
        }
        i++;
    }
    return blocks;
}

// 目的のキーを含むブロックだけを、字下げを整えて返す。
function pickBlocks(src, startMarker, requiredKey, count) {
    return extractBlocks(src, startMarker, 400)
        .filter(b => b.includes(requiredKey))
        .slice(0, count)
        .map(b => b.split('\n').map(l => l.replace(/^\s{4}/, '')).join('\n'))
        .join('\n\n');
}

// 勢力ボス（天候ボスは除外）を、中ボスと大ボスの組み合わせで見せる。
function pickFactionBossBlocks(src, count) {
    return extractBlocks(src, 'const ENEMY_TYPES = {', 400)
        .filter(b => b.includes('isBoss: true') && !b.includes('isWeatherBoss'))
        .slice(0, count)
        .map(b => b.split('\n').map(l => l.replace(/^\s{4}/, '')).join('\n'))
        .join('\n\n');
}

const enemySample = pickFactionBossBlocks(dataJs, 3);

// 1件ぶんの実例（国連防衛軍）を、先頭の字下げを落として整える。
const oneFaction = (() => {
    const blocks = extractBlocks(dataJs, 'const FACTIONS = [', 400);
    const target = blocks.find(b => b.includes("id: 'un'"));
    if (!target) return '';
    const lines = target.split('\n');
    // 2行目以降で最も浅い字下げに揃える（1行目は "{" 単体）。
    const indent = Math.min(...lines.slice(1).filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length));
    return lines.map((l, i) => (i === 0 ? l : l.slice(indent))).join('\n');
})();

const traitSample = pickBlocks(dataJs, 'const BOSS_TRAITS = {', 'damageTakenMult', 2);
const ultSample = pickBlocks(dataJs, 'const GRAND_BOSS_ULTIMATES = {', 'dmgMult', 1);
const weatherSample = pickBlocks(dataJs, 'const WEATHERS = {', 'enemyHpMult', 1);

const districtSrc = section(await read('js/game.js'), 'const FACTION_DISTRICTS = {', '\n};');
const districtSample = districtSrc
    .split('\n')
    .filter(l => /^\s{4}\w+: \[/.test(l))
    .slice(0, 2)
    .join('\n');

// ボスの描画コードを全件抜き出す。
// switch 文の `case 'id': {` から、対応する波括弧の終わりまで。
const gameJs = await read('js/game.js');

// drawEnemySprite の関数本体を切り出す（次の関数の手前まで）。
function getSpriteFnBody(src) {
    const start = src.indexOf('function drawEnemySprite');
    const next = src.indexOf('\nfunction ', start + 10);
    return src.slice(start, next > 0 ? next : src.length);
}

function extractCaseBlock(src, id) {
    // drawEnemySprite の中だけを探す（武器や UI の case を拾わない）。
    const fnBody = getSpriteFnBody(src);
    const marker = `case '${id}':`;
    const start = fnBody.indexOf(marker);
    if (start < 0) return '';
    const open = fnBody.indexOf('{', start);
    if (open < 0) return '';
    let depth = 0;
    for (let i = open; i < fnBody.length; i++) {
        if (fnBody[i] === '{') depth++;
        else if (fnBody[i] === '}') {
            depth--;
            if (depth === 0) {
                const body = fnBody.slice(open + 1, i);
                const lines = body.split('\n').filter(l => l.trim());
                const indent = Math.min(...lines.map(l => l.match(/^\s*/)[0].length));
                return lines.map(l => l.slice(indent)).join('\n');
            }
        }
    }
    return '';
}

// drawEnemySprite の switch にある case の id を、出現順にすべて集める。
function listSpriteIds(src) {
    const body = getSpriteFnBody(src);
    return [...body.matchAll(/case '([^']+)':/g)].map(m => m[1]);
}

const spriteIds = listSpriteIds(gameJs);

// 兵（ボス以外）の描画は drawEnemySprite の前半にまとまっている。
function extractMobSprites(src) {
    const startFn = src.indexOf('function drawEnemySprite');
    const ifStart = src.indexOf('if (!unit.isBoss)', startFn);
    const open = src.indexOf('{', ifStart);
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') {
            depth--;
            if (depth === 0) {
                const body = src.slice(open + 1, i);
                const lines = body.split('\n').filter(l => l.trim());
                const indent = Math.min(...lines.map(l => l.match(/^\s*/)[0].length));
                return lines.map(l => l.slice(indent)).join('\n');
            }
        }
    }
    return '';
}

const mobSpriteCode = extractMobSprites(gameJs);

// ボスの描画コードを、id・分類・コードの組でまとめる。
// 天候ボスと暗黒世界のボスも「参考」として全部載せる（流用できるため）。
const bossGallery = spriteIds
    .filter(id => !['infantry', 'tank', 'jet', 'gunship', 'destroyer'].includes(id))
    .map(id => {
    const typeLine = (dataJs.match(new RegExp(`^\\s*${id}: \\{.*$`, 'm')) || [''])[0];
    const nameMatch = typeLine.match(/name: '([^']+)'/);
    const kind =
        id.startsWith('wboss') ? '天候ボス' :
        id.startsWith('drk') ? '暗黒世界' :
        id.startsWith('gwb') ? '暗黒世界ボス' :
        id.endsWith('_final') ? '大ボス' :
        id.endsWith('_n10') || id.endsWith('_n20') ? 'ネームド' : '中ボス';
    return {
        id,
        kind,
        name: nameMatch ? nameMatch[1] : '',
        code: extractCaseBlock(gameJs, id)
    };
});

const kindCounts = bossGallery.reduce((acc, b) => {
    acc[b.kind] = (acc[b.kind] || 0) + 1;
    return acc;
}, {});

// 勢力一覧は「id と名前とステージ数」だけを表にする。
// 文字列中に別の id が現れるので、1ブロックずつ切り出してから読む。
const factionRows = extractBlocks(dataJs, 'const FACTIONS = [', 400)
    .map(block => {
        const id = block.match(/^\{\s*\n\s*id: '([^']+)'/m) || block.match(/id: '([^']+)'/);
        const name = block.match(/\n\s*name: '([^']+)'/);
        const stages = block.match(/\n\s*stageCount: (\d+)/);
        return id && name && stages
            ? { id: id[1], name: name[1], stages: stages[1] }
            : null;
    })
    .filter(Boolean);

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>大鉄道共和国 — 新ステージ追加 仕様書</title>
<style>
  :root {
    --bg: #0b1220; --panel: #121c2e; --line: #2a3a52; --text: #e2e8f0;
    --dim: #93a4bb; --brass: #d9a63c; --ok: #56d39a; --warn: #ef7272;
    --mono: ui-monospace, "SFMono-Regular", Consolas, monospace;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 24px;
    background: var(--bg); color: var(--text);
    font: 14px/1.7 system-ui, "Segoe UI", "Hiragino Sans", "Noto Sans JP", sans-serif;
  }
  main { max-width: 980px; margin: 0 auto; }
  h1 {
    font-size: 22px; margin: 0 0 4px; color: var(--brass);
    letter-spacing: .04em;
  }
  .sub { color: var(--dim); font-size: 12px; margin-bottom: 24px; }
  h2 {
    font-size: 16px; margin: 32px 0 10px; padding: 6px 10px;
    border-left: 4px solid var(--brass); background: #16203300;
    color: var(--brass);
  }
  h3 { font-size: 13px; margin: 20px 0 6px; color: #cdd9ea; }
  p, li { color: #cfdae9; }
  ul, ol { padding-left: 22px; }
  code {
    font-family: var(--mono); font-size: 12px;
    background: #0d1727; border: 1px solid var(--line);
    padding: 1px 5px; border-radius: 3px; color: #9fd0ff;
  }
  pre {
    font-family: var(--mono); font-size: 11.5px; line-height: 1.55;
    background: #0a1220; border: 1px solid var(--line); border-radius: 6px;
    padding: 12px 14px; overflow-x: auto; color: #c8d6e8; margin: 8px 0 4px;
  }
  pre .k { color: #ffcf70; }
  pre .s { color: #7ee0a8; }
  pre .c { color: #6b7f99; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0 4px; font-size: 12.5px; }
  th, td { border: 1px solid var(--line); padding: 6px 9px; text-align: left; vertical-align: top; }
  th { background: #16223a; color: #bcd0e8; font-weight: 600; }
  td code { background: none; border: none; padding: 0; }
  .note {
    border: 1px solid #4a3a18; background: #1d1708;
    border-radius: 6px; padding: 10px 12px; margin: 12px 0;
    font-size: 12.5px; color: #f0dfb8;
  }
  .note strong { color: var(--brass); }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  @media (max-width: 760px) { .grid { grid-template-columns: 1fr; } }
  .card {
    background: var(--panel); border: 1px solid var(--line);
    border-radius: 6px; padding: 10px 12px;
  }
  .card h4 { margin: 0 0 4px; font-size: 12px; color: var(--brass); }
  .tag {
    display: inline-block; font-size: 10px; font-weight: 700;
    padding: 1px 6px; border-radius: 3px;
    border: 1px solid var(--line); color: var(--dim); margin-right: 4px;
  }
  .tag.req { border-color: #6b2f2f; color: #f0a0a0; background: #2a1414; }
  .tag.opt { border-color: #2f5a41; color: #9fe0bd; background: #12251b; }
</style>
</head>
<body>
<main>

<h1>大鉄道共和国 — 新ステージ追加 仕様書</h1>
<div class="sub">
  装甲列車タワーディフェンス／新勢力（新しいステージ群）を追加するためのデータ仕様。
  この文書に書かれた形のデータだけを出力すれば、そのまま組み込めます。
</div>

<h2>1. ステージの構成単位</h2>
<p>
  このゲームの「ステージ」は<strong>勢力（faction）</strong>ごとにまとまっています。
  1勢力＝30ステージ（チュートリアルのみ10）で、10・20・30 にボスが配置されます。
  したがって<strong>新ステージを追加する＝新しい勢力を1つ追加する</strong>のが基本単位です。
</p>

<div class="grid">
  <div class="card">
    <h4>1勢力に含まれるステージ</h4>
    <table>
      <tr><th>ステージ</th><th>内容</th></tr>
      <tr><td>1〜29</td><td>雑魚ウェーブ</td></tr>
      <tr><td>5, 15, 25</td><td>中ボス（<code>mid</code>）</td></tr>
      <tr><td>10</td><td>ネームド（<code>n10</code>）</td></tr>
      <tr><td>20</td><td>ネームド（<code>n20</code>）</td></tr>
      <tr><td>30</td><td>大ボス（<code>final</code>）</td></tr>
    </table>
  </div>
  <div class="card">
    <h4>難易度は自動で決まる</h4>
    <p style="font-size:12.5px;margin:0">
      HP・攻撃力・報酬は<strong>通しステージ番号</strong>から自動計算されます
      （1ステージごとに ×1.12）。<br>
      つまり<strong>バランス調整の数値を書く必要はありません</strong>。
      書くのは「どの勢力に、どんな名前・見た目・敵構成を与えるか」だけです。
    </p>
  </div>
</div>

<div class="note">
  <strong>重要:</strong> 新しい勢力は既存の最後の勢力より後ろに並ぶため、
  相対的に最も強いステージになります。既存ステージの数値は変更しません。
</div>

<h2>2. 追加する際に必要なデータ</h2>
<p>1つの新勢力につき、次の5点を出力してください。</p>

<table>
  <tr><th>#</th><th>データ</th><th>必須</th><th>内容</th></tr>
  <tr><td>1</td><td>勢力定義（FACTIONS）</td><td><span class="tag req">必須</span></td><td>id・名前・キャッチコピー・テーマ色・空の色・説明・カットイン台詞</td></tr>
  <tr><td>2</td><td>地区名（FACTION_DISTRICTS）</td><td><span class="tag req">必須</span></td><td>地名3つ（10ステージごとに切り替わる）</td></tr>
  <tr><td>3</td><td>ボス4体（ENEMY_TYPES）</td><td><span class="tag req">必須</span></td><td>中ボス・ネームド2体・大ボス</td></tr>
  <tr><td>4</td><td>ボスの見た目（描画コード）</td><td><span class="tag opt">推奨</span></td><td>4体ぶんの Canvas 描画コード。無いと代用グラフィックになる</td></tr>
  <tr><td>5</td><td>大ボス固有特性（BOSS_TRAITS）</td><td><span class="tag opt">推奨</span></td><td>大ボス1体ぶんの特殊能力</td></tr>
  <tr><td>6</td><td>大ボス必殺技（GRAND_BOSS_ULTIMATES）</td><td><span class="tag opt">推奨</span></td><td>発動間隔・威力倍率・台詞</td></tr>
</table>

<h2>3. 勢力定義（FACTIONS）</h2>
<p>配列に1オブジェクト追加します。<code>id</code> は英小文字3〜4文字の一意な名前。</p>

<pre><span class="c">// 既存の実例（国連防衛軍）</span>
${esc(oneFaction)}</pre>

<table>
  <tr><th>キー</th><th>型</th><th>説明</th></tr>
  <tr><td><code>id</code></td><td>string</td><td>一意なID（例: <code>aus</code>, <code>bra</code>, <code>ind</code>）</td></tr>
  <tr><td><code>world</code></td><td>string</td><td>現実世界なら <code>'real'</code></td></tr>
  <tr><td><code>name</code></td><td>string</td><td>勢力名（日本語）</td></tr>
  <tr><td><code>subtitle</code></td><td>string</td><td>英字の副題（大文字推奨）</td></tr>
  <tr><td><code>stageCount</code></td><td>number</td><td>30 を指定（新勢力は 30 で統一）</td></tr>
  <tr><td><code>powerMult</code> / <code>rewardMult</code></td><td>number</td><td>表示用。既存の並びに合わせて大きめの値（実際の難易度には未使用）</td></tr>
  <tr><td><code>themeColor</code></td><td>string</td><td>勢力のテーマ色（<code>#rrggbb</code>）</td></tr>
  <tr><td><code>skyTop</code> / <code>skyBottom</code></td><td>string</td><td>戦場の空のグラデーション（暗い色調で指定）</td></tr>
  <tr><td><code>bosses</code></td><td>object</td><td><code>{ mid, n10, n20, final }</code> に、後述の敵IDを指定</td></tr>
  <tr><td><code>cutinQuote</code></td><td>string</td><td>戦闘開始時の台詞（「」で囲む）</td></tr>
  <tr><td><code>desc</code></td><td>string</td><td>勢力の説明（1〜2文）</td></tr>
</table>

<h2>4. 地区名（FACTION_DISTRICTS）</h2>
<p>10ステージごとに地名が切り替わるため、3つ書きます。</p>
<pre>${esc(`const FACTION_DISTRICTS = {
${districtSample}
    ...
};`)}</pre>
<p>新勢力の行は <code>id: ['第1地区線', '第2地区線', '第3地区線'],</code> の形です。</p>

<h2>5. ボス4体（ENEMY_TYPES）</h2>
<p>
  雑魚敵（歩兵・戦車・戦闘機・ヘリ・駆逐艦）は既存のものを全勢力で共用するため、
  <strong>新しく書くのはボス4体だけ</strong>です。
</p>

<pre><span class="c">// 既存の実例（敵の定義。hp/damage/reward は基準値で、実際は通し番号で自動スケール）</span>
${esc(enemySample)}</pre>

<table>
  <tr><th>キー</th><th>型</th><th>説明</th></tr>
  <tr><td><code>id</code></td><td>string</td><td><code>勢力ID_mid</code> / <code>_n10</code> / <code>_n20</code> / <code>_final</code></td></tr>
  <tr><td><code>name</code></td><td>string</td><td><code>【中ボス】</code><code>【ネームド】</code><code>【大ボス】</code> を先頭に付ける</td></tr>
  <tr><td><code>attr</code></td><td>string</td><td><code>'LAND'</code> / <code>'SEA'</code> / <code>'AIR'</code> のいずれか</td></tr>
  <tr><td><code>hp</code></td><td>number</td><td>勢力内での相対値。既存例では中ボス &lt; ネームド &lt; 大ボス の順</td></tr>
  <tr><td><code>speed</code></td><td>number</td><td>0.24〜0.6 程度（小さいほど遅い）</td></tr>
  <tr><td><code>reward</code></td><td>number</td><td>撃破時の資金（hp に比例させる）</td></tr>
  <tr><td><code>damage</code></td><td>number</td><td>接触ダメージ（hp の 2〜3% 程度）</td></tr>
  <tr><td><code>color</code></td><td>string</td><td>機体色</td></tr>
  <tr><td><code>radius</code></td><td>number</td><td>28〜50（大きいほど描画が大きい）</td></tr>
  <tr><td><code>isBoss</code></td><td>boolean</td><td>4体すべて <code>true</code></td></tr>
  <tr><td><code>isGrandBoss</code></td><td>boolean</td><td>大ボス（<code>_final</code>）のみ <code>true</code></td></tr>
</table>

<h3>属性の使い分け</h3>
<ul>
  <li><code>LAND</code> … 戦車・要塞系。<code>destroyer</code> や対地兵装が刺さる</li>
  <li><code>AIR</code> … 航空機・浮遊要塞系。対空兵装が必須になる</li>
  <li><code>SEA</code> … 艦船系。対艦兵装が刺さる</li>
</ul>
<p>3属性を偏らせず、4体中2体以上を別属性にすると編成の組み替えが発生して面白くなります。</p>

<h2>6. ボスと兵の見た目（描画コード）</h2>
<p>
  見た目は画像ではなく<strong>Canvas 2D の描画コード</strong>で描いています。
  データ側が持つのは <code>color</code> と <code>radius</code> だけで、
  形そのものは <code>drawEnemySprite()</code> の switch 文に書かれています。
</p>

<div class="note">
  <strong>重要な制約:</strong> 新しいボスの描画コードを書かないと、
  そのボスは<strong>汎用の「円＋星型」の代用グラフィック</strong>で表示されます。
  データを追加するだけでは見た目は増えません。
</div>

<div class="grid">
  <div class="card">
    <h4>兵（雑魚敵）は追加不要</h4>
    <p style="font-size:12.5px;margin:0">
      歩兵・戦車・戦闘機・ヘリ・駆逐艦の5種は<strong>全勢力で共通</strong>のものを
      使い回します。新しい兵のデザインを書く必要はありません。<br>
      勢力の色味を変えたい場合は、勢力の <code>themeColor</code> と
      ボスの <code>color</code> で表現します。
    </p>
  </div>
  <div class="card">
    <h4>ボス4体は個別に描く</h4>
    <p style="font-size:12.5px;margin:0">
      中ボス・ネームド2体・大ボスの4体は、それぞれ固有の形を持ちます。<br>
      新勢力ぶんとして<strong>4つの <code>case</code> ブロック</strong>を
      書いてもらう形になります。
    </p>
  </div>
</div>

<h3>描画のルール</h3>
<table>
  <tr><th>項目</th><th>内容</th></tr>
  <tr><td>座標</td><td>原点は<strong>敵の中心</strong>。右が進行方向（自陣側）、上が空。ローカル座標で描く</td></tr>
  <tr><td>大きさ</td><td><code>r</code>（=<code>radius</code>）を基準に <code>r * 0.8</code> のように倍率で指定する</td></tr>
  <tr><td>使えるAPI</td><td><code>fillRect</code> / <code>beginPath</code> / <code>moveTo</code> / <code>lineTo</code> / <code>arc</code> / <code>ellipse</code> / <code>closePath</code> / <code>fill</code> / <code>stroke</code> のみ</td></tr>
  <tr><td>禁止</td><td>外部画像の読み込み、<code>requestAnimationFrame</code>、乱数、時間依存の値、DOM操作</td></tr>
  <tr><td>回転</td><td>呼び出し側で <code>ctx.save()/restore()</code> 済み。自分で translate しない</td></tr>
  <tr><td>色</td><td>直値（<code>#rrggbb</code>）で書く。勢力のテーマ色と喧嘩しない暗色を基調に</td></tr>
</table>

<h3>全デザイン一覧</h3>
<p>
  現在のゲームに入っている描画コードを<strong>すべて</strong>載せます。
  新勢力を書くときは、近い形のものを複製して色と寸法を変えるのが最短です。
</p>
<p style="font-size:12.5px;color:#93a4bb">
  内訳: ${Object.entries(kindCounts).map(([k, v]) => `${k} ${v}`).join(' / ')}
</p>

<h3>A. 兵（雑魚敵・全勢力共通）</h3>
<p><code>drawEnemySprite()</code> の前半。<code>id</code> ごとに形が決まっています。</p>
<pre>${esc(mobSpriteCode)}</pre>

<h3>B. ボス（全 ${bossGallery.length} 体）</h3>
${bossGallery.map((b, i) => `<h4 style="font-size:12px;color:#cdd9ea;margin:16px 0 4px">
  ${i + 1}. <code>${esc(b.id)}</code>
  <span class="tag">${esc(b.kind)}</span>
  ${esc(b.name)}
</h4>
<pre>${esc(`case '${b.id}': {\n${b.code.split('\n').map(l => '    ' + l).join('\n')}\n}`)}</pre>`).join('\n')}

<p>新勢力では、このうち4体ぶん（<code>_mid</code> / <code>_n10</code> / <code>_n20</code> / <code>_final</code>）を書きます。</p>

<h2>7. 大ボス固有特性（BOSS_TRAITS）</h2>
<p>大ボスだけが持つ常時効果です。使えるキーは次のとおり。</p>

<pre>${esc(traitSample)}</pre>

<table>
  <tr><th>キー</th><th>効果</th></tr>
  <tr><td><code>damageTakenMult</code></td><td>受けるダメージ倍率（0.8 で2割軽減）</td></tr>
  <tr><td><code>contactDmgMult</code></td><td>接触ダメージ倍率</td></tr>
  <tr><td><code>attackIntervalMult</code></td><td>攻撃間隔の倍率（0.75 で攻撃が早くなる）</td></tr>
  <tr><td><code>speedMult</code></td><td>移動速度倍率</td></tr>
  <tr><td><code>regenPct</code> / <code>regenInterval</code></td><td>一定間隔で最大HPの何%を自己回復するか</td></tr>
  <tr><td><code>enrageHp</code> / <code>enrageAtkMult</code> / <code>enrageSpeedMult</code></td><td>HPが一定割合を切ったら強化</td></tr>
  <tr><td><code>reflectPct</code></td><td>受けたダメージの反射率</td></tr>
  <tr><td><code>rewardMult</code></td><td>撃破時の資金倍率</td></tr>
</table>

<h2>8. 大ボス必殺技（GRAND_BOSS_ULTIMATES）</h2>
<p>大ボスが一定間隔で放つ大技です。演出スタイルは <code>missiles</code> / <code>beam</code> / <code>laser</code> など既存のものを指定します。</p>

<pre>${esc(ultSample)}</pre>

<table>
  <tr><th>キー</th><th>説明</th></tr>
  <tr><td><code>name</code></td><td>技名</td></tr>
  <tr><td><code>style</code></td><td>演出種別（<code>missiles</code> / <code>beam</code> など）</td></tr>
  <tr><td><code>color</code> / <code>secondaryColor</code></td><td>エフェクト色</td></tr>
  <tr><td><code>interval</code></td><td>発動間隔（フレーム。30 = 約1秒）</td></tr>
  <tr><td><code>dmgMult</code></td><td>威力倍率（1.3〜1.8 程度）</td></tr>
  <tr><td><code>entranceQuote</code> / <code>castQuote</code></td><td>登場時・発動時の台詞</td></tr>
</table>

<h2>9. 天候（参考）</h2>
<p>天候は全勢力共通で、新規に追加する必要はありません。参考までに定義を載せます。</p>
<pre>${esc(weatherSample)}</pre>

<h2>10. 出力してほしいもの</h2>
<p>以下の形式で、そのまま貼り付けられる形で出してください。</p>

<ol>
  <li><strong>新勢力のコンセプト</strong>（2〜3行。どこの国・地域か、どんな戦い方か）</li>
  <li><strong>FACTIONS に追加する1オブジェクト</strong></li>
  <li><strong>FACTION_DISTRICTS に追加する1行</strong></li>
  <li><strong>ENEMY_TYPES に追加する4オブジェクト</strong></li>
  <li><strong>4体それぞれの描画コード</strong>（<code>case</code> ブロック4つ）</li>
  <li><strong>BOSS_TRAITS に追加する1オブジェクト</strong></li>
  <li><strong>GRAND_BOSS_ULTIMATES に追加する1オブジェクト</strong></li>
</ol>

<div class="note">
  <strong>守ってほしいこと</strong>
  <ul style="margin:6px 0 0">
    <li>既存の勢力・敵・ボスのデータは変更しない（追加のみ）</li>
    <li>新しい <code>id</code> が既存と重複しないようにする</li>
    <li>数値（hp/damage/reward）は既存の並びと釣り合う範囲に収める</li>
    <li>台詞は既存と同じ口調（軍事的・やや芝居がかった日本語）に合わせる</li>
    <li>描画コードは外部画像・乱数・時間依存を使わず、座標と図形だけで描く</li>
    <li>4体が互いに似すぎないよう、シルエットを変える（丸・四角・翼・砲塔など）</li>
  </ul>
</div>

<h2>11. 既存勢力の一覧（参考）</h2>
<p>どのあたりに追加するかの目安です。数値は表示用の値で、実際の難易度は通し番号で決まります。</p>
<table>
  <tr><th>ID</th><th>勢力名</th><th>ステージ数</th></tr>
${factionRows.map(r => `  <tr><td><code>${esc(r.id)}</code></td><td>${esc(r.name)}</td><td>${esc(r.stages)}</td></tr>`).join('\n')}
</table>

</main>
</body>
</html>
`;

await writeFile(outPath, html, 'utf8');

console.log('output :', outPath);
console.log('bytes  :', Buffer.byteLength(html, 'utf8'));
