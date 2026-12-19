import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, GAME_DIR, loadFixture, createGameDom } from './helpers/dom.mjs';

function walk(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else out.push(p);
    }
    return out;
}

test('index.html のローカルアセット参照がすべて存在する', () => {
    const html = fs.readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)"/g)].map(m => m[1]);
    assert.ok(refs.length >= 10, `refs=${refs.length}`);
    for (const ref of refs) {
        assert.ok(fs.existsSync(path.join(GAME_DIR, ref)), `missing ${ref}`);
    }
    // スクリプトの読み込み順: util が最初、game が最後
    const scripts = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
    assert.equal(scripts[0], 'js/util.js');
    assert.equal(scripts[scripts.length - 1], 'js/game.js');
});

test('util の共通関数が期待通りに動く', () => {
    const { run } = createGameDom({ save: loadFixture('new-player.json') });
    assert.equal(run(`formatNumber(1200)`), '1.2K');
    assert.equal(run(`formatNumber(3400000)`), '3.4M');
    assert.equal(run(`formatNumber(1e21)`), '1.0Zz');
    assert.equal(run(`formatMoney(3400000)`), '$3.4M');
    assert.equal(run(`clampInt('bad', 2, 5, 3)`), 3);
    assert.equal(run(`clampInt(9, 2, 5)`), 5);
    assert.equal(run(`toNonNegativeInt(-2)`), 0);
    assert.equal(run(`toNonNegativeInt('7.9')`), 7);
    assert.equal(run(`clampFinite(Infinity, 10)`), 10);
    assert.equal(run(`clampFinite(NaN, 10)`), 0);
});

function assertInlineScriptsParse(html, label) {
    const re = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;
    let m, n = 0;
    while ((m = re.exec(html))) {
        n++;
        assert.doesNotThrow(() => new vm.Script(m[1], { filename: `${label}#${n}` }), `${label} inline script #${n}`);
    }
    assert.ok(n > 0, `${label} has inline scripts`);
}

test('全ミニゲームが基本構造と構文を満たす', () => {
    const dirs = fs.readdirSync(path.join(GAME_DIR, 'minigames'), { withFileTypes: true })
        .filter(e => e.isDirectory()).map(e => e.name);
    assert.deepEqual(dirs.sort(), ['ain-soph-aur', 'ain-soph-net', 'gun-turret', 'night-watch']);
    for (const name of dirs) {
        const file = path.join(GAME_DIR, 'minigames', name, 'index.html');
        const html = fs.readFileSync(file, 'utf8');
        assert.ok(html.trimStart().startsWith('<!DOCTYPE html>'), `${name} doctype`);
        assert.match(html, /<meta\s+charset=/i, `${name} charset`);
        assert.match(html, /name="viewport"/i, `${name} viewport`);
        assert.match(html, /window\.parent\.postMessage/, `${name} bridge`);
        assertInlineScriptsParse(html, name);
    }
});

test('内政モジュールが基本構造と構文を満たす', () => {
    const html = fs.readFileSync(path.join(GAME_DIR, 'interior', 'index.html'), 'utf8');
    assert.ok(html.trimStart().startsWith('<!DOCTYPE html>'));
    assert.match(html, /<meta\s+charset=/i);
    assert.match(html, /window\.parent\.postMessage/);
    assertInlineScriptsParse(html, 'interior');
});

test('内政モジュールにテスト無限資金モードが残っていない', () => {
    const html = fs.readFileSync(path.join(GAME_DIR, 'interior', 'index.html'), 'utf8');
    assert.equal(html.includes('btn-toggle-money-mode'), false);
    assert.equal(html.includes('テスト用無限'), false);
    assert.equal(html.includes('テスト無限'), false);
    assert.equal(html.includes('money-mode-badge'), false);
    assert.equal(/gameState\.infiniteMoney\s*(\|\||&&|[!=]=)/.test(html), false);
    assert.equal(html.includes("'∞'"), false);
});

test('内政モジュールが本編資金との同期処理を持つ', () => {
    const html = fs.readFileSync(path.join(GAME_DIR, 'interior', 'index.html'), 'utf8');
    assert.match(html, /MAIN_SAVE_STORAGE_KEY\s*=\s*'great_railway_republic_save_v1'/);
    assert.match(html, /function pullMoneyFromMain\(/);
    assert.match(html, /function pushMoneyToMain\(/);
    assert.match(html, /window\.parent\.__grrGoldBridge/);
    assert.match(html, /function runSimulationTick\(\) \{\s*pullMoneyFromMain\(\);/);
    assert.match(html, /pushMoneyToMain\(\);/);
});

test('共有デザイン取り込みにテスト用UI・仮アイテムが残っていない', () => {
    const train = fs.readFileSync(path.join(GAME_DIR, 'src', 'train-design.ts'), 'utf8');
    for (const ng of ['DESIGN SANDBOX', '全砲射撃', '選択砲射撃', 'テスト・コード抽出', 'TEST TARGET ONLY']) {
        assert.equal(train.includes(ng), false, `train-design contains ${ng}`);
    }
    const gacha = fs.readFileSync(path.join(GAME_DIR, 'src', 'gacha-stage.ts'), 'utf8');
    for (const ng of ['PLACEHOLDER_SPECIAL_ITEMS', '試作戦術ライフル', 'アメリカ製PU [神話的]', 'DROP x1', 'rollSingleItem', 'startGacha(']) {
        assert.equal(gacha.includes(ng), false, `gacha-stage contains ${ng}`);
    }
    assert.match(gacha, /function getAircraftVisual\(/);
    assert.match(gacha, /function getCrateSVG\(/);
    const html = fs.readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
    assert.match(html, /<script src="js\/train-design\.js"><\/script>/);
    assert.match(html, /<script src="js\/gacha-stage\.js"><\/script>/);
});


test('内政の本編帰還導線が存在し、ミニゲーム上部の中断ボタンはない', () => {
    const interior = fs.readFileSync(path.join(GAME_DIR, 'interior', 'index.html'), 'utf8');
    assert.ok(interior.includes('id="btn-return-main-game"'));
    assert.ok(interior.includes("id: 'bridge', label: 'BRIDGE (本編帰還)'"));
    assert.ok(interior.includes('BRIDGE (本編帰還)</button>'));
    const html = fs.readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
    assert.equal(html.includes('任務を中断して戻る'), false);
});

test('Gemini由来の注入残骸（data-bard）が存在しない', () => {
    const files = walk(GAME_DIR).filter(f => /\.(html|ts|js|css)$/.test(f));
    for (const f of files) {
        const text = fs.readFileSync(f, 'utf8');
        assert.equal(text.includes('data-bard'), false, `data-bard found in ${path.relative(ROOT, f)}`);
    }
});
