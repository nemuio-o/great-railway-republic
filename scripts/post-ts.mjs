// tsc が出力する先頭の "use strict"; を除去し、元の非strictスクリプトと挙動を揃える。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'game-deploy-v2', 'js');
let changed = 0;
for (const file of fs.readdirSync(JS_DIR)) {
    if (!file.endsWith('.js')) continue;
    const p = path.join(JS_DIR, file);
    let s = fs.readFileSync(p, 'utf8');
    const next = s.replace(/^"use strict";\r?\n/, '');
    if (next !== s) {
        fs.writeFileSync(p, next, 'utf8');
        changed++;
    }
}
console.log('post-ts: stripped use strict from', changed, 'files');
