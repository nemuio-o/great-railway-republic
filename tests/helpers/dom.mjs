import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const GAME_DIR = path.join(ROOT, 'game-deploy-v2');
export const SAVE_KEY = 'great_railway_republic_save_v1';

export const JS_FILES = [
    'util.js', 'data.js', 'state.js', 'progression.js', 'weapon-names.js',
    'tutorial.js', 'missions.js', 'report.js', 'gacha.js', 'train-design.js', 'gacha-stage.js', 'ai-tutorial.js', 'game.js'
];

function makeCtx() {
    const noop = () => {};
    const base = {
        measureText: () => ({ width: 0 }),
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
        createPattern: () => ({}),
        getImageData: () => ({ data: [] }),
        createImageData: () => ({ data: [] }),
        putImageData: noop,
        canvas: { width: 1206, height: 120 }
    };
    return new Proxy(base, {
        get(t, p) {
            if (p in t) return t[p];
            return noop;
        },
        set(t, p, v) { t[p] = v; return true; }
    });
}

export function createGameDom(options = {}) {
    const html = fs.readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
    const dom = new JSDOM(html, {
        runScripts: 'outside-only',
        url: 'https://great-railway-republic.test/',
        pretendToBeVisual: true
    });
    const { window } = dom;

    // Browser API stubs (jsdom lacks canvas 2d / audio / some APIs).
    window.requestAnimationFrame = () => 0;
    window.cancelAnimationFrame = () => {};
    window.setInterval = () => 0;
    window.clearInterval = () => {};
    window.setTimeout = (fn) => { return 0; };
    window.fetch = async () => ({ ok: true, json: async () => ({ ok: true }) });
    window.matchMedia = window.matchMedia || (() => ({
        matches: false, addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {}
    }));
    window.HTMLCanvasElement.prototype.getContext = function () { return makeCtx(); };
    window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
    if (!window.crypto || !window.crypto.getRandomValues) {
        window.crypto = { getRandomValues: (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = (i * 37) % 256; return arr; } };
    }
    if (options.save !== undefined) {
        window.localStorage.setItem(SAVE_KEY, typeof options.save === 'string' ? options.save : JSON.stringify(options.save));
    }

    const context = dom.getInternalVMContext();
    for (const file of JS_FILES) {
        const code = fs.readFileSync(path.join(GAME_DIR, 'js', file), 'utf8');
        try {
            vm.runInContext(code, context, { filename: file });
        } catch (e) {
            throw new Error(`Failed evaluating js/${file}: ${e && e.stack ? e.stack : e}`);
        }
    }

    if (options.init !== false) {
        try {
            window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
        } catch (e) {
            throw new Error(`DOMContentLoaded init failed: ${e && e.stack ? e.stack : e}`);
        }
    }

    const run = (expr) => vm.runInContext(expr, context);
    return { dom, window, run };
}

export function loadFixture(name) {
    const p = path.join(ROOT, 'tests', 'fixtures', name);
    return JSON.parse(fs.readFileSync(p, 'utf8'));
}
