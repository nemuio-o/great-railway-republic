// ==========================================================
// ガチャ演出ステージ（TACTICAL HELIPAD）
// ----------------------------------------------------------
// Gemini共有デザインからテスト用の抽選UI・仮アイテムを除去し、
// 実際の抽選結果（reward配列）をヘリポート投下〜コンテナ開封で演出する。
// ==========================================================
const GachaStage = (function () {
    const RARITIES = {
        common: { id: 'common', name: 'コモン', color: '#94a3b8', bg: '#1e293b', border: '#64748b', rank: 1 },
        uncommon: { id: 'uncommon', name: 'アンコモン', color: '#34d399', bg: '#064e3b', border: '#10b981', rank: 2 },
        rare: { id: 'rare', name: 'レア', color: '#38bdf8', bg: '#0c4a6e', border: '#0ea5e9', rank: 3 },
        epic: { id: 'epic', name: 'エピック', color: '#c084fc', bg: '#3b0764', border: '#a855f7', rank: 4 },
        legendary: { id: 'legendary', name: '伝説的', color: '#fbbf24', bg: '#451a03', border: '#f59e0b', rank: 5 },
        mythic: { id: 'mythic', name: '神話的', color: '#fb7185', bg: '#4c0519', border: '#f43f5e', rank: 6 }
    };
    const RARITY_KEY = {
        Common: 'common', Uncommon: 'uncommon', Rare: 'rare',
        Epic: 'epic', Legendary: 'legendary', Mythic: 'mythic'
    };
    function getItemIconSVG(item) {
        const rc = RARITIES[item.rarity].color;
        if (item.category === 'material') {
            return `<svg viewBox="0 0 64 64" class="w-11 h-11 sm:w-12 sm:h-12 item-float">
                    <polygon points="32,6 54,18 54,46 32,58 10,46 10,18" fill="#1e293b" stroke="${rc}" stroke-width="3"/>
                    <polygon points="32,14 46,22 46,42 32,50 18,42 18,22" fill="${rc}" fill-opacity="0.22"/>
                    <path d="M24,32 H40 M32,24 V40" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>
                </svg>`;
        }
        if (item.category === 'module') {
            return `<svg viewBox="0 0 64 64" class="w-11 h-11 sm:w-12 sm:h-12 item-float">
                    <rect x="12" y="12" width="40" height="40" rx="6" fill="#0f172a" stroke="${rc}" stroke-width="3"/>
                    <rect x="20" y="20" width="24" height="24" rx="2" fill="${rc}" fill-opacity="0.25" stroke="${rc}" stroke-width="1.8"/>
                    <circle cx="32" cy="32" r="5" fill="${rc}"/>
                    <path d="M22,6 V12 M32,6 V12 M42,6 V12 M22,52 V58 M32,52 V58 M42,52 V58 M6,22 H12 M6,32 H12 M6,42 H12 M52,22 H58 M52,32 H58 M52,42 H58" stroke="#94a3b8" stroke-width="2.5"/>
                </svg>`;
        }
        // 武装・特殊アイテム
        return `<svg viewBox="0 0 64 64" class="w-11 h-11 sm:w-12 sm:h-12 item-float">
                <polygon points="32,4 39,22 58,24 43,36 48,55 32,44 16,55 21,36 6,24 25,22" fill="${rc}" fill-opacity="0.25" stroke="${rc}" stroke-width="2.8"/>
                <circle cx="32" cy="31" r="7" fill="${rc}"/>
                <circle cx="32" cy="31" r="3" fill="#ffffff"/>
            </svg>`;
    }
    // 未開封軍用コンテナSVG（リアルな重鋼鉄・補強リブ・ラッチ・ステンシル造形）
    function getCrateSVG(item, isRare) {
        const rc = RARITIES[item.rarity].color;
        const upgradeGlow = (isRare && (item.rarity === 'legendary' || item.rarity === 'mythic')) ? `box-shadow:0 0 18px ${rc};` : '';
        const uid = item.id.slice(0, 6);
        return `<div class="relative w-full py-1 sm:py-2 flex flex-col items-center justify-center rounded-none" style="${upgradeGlow}">
                <svg viewBox="0 0 120 84" class="w-20 h-14 sm:w-28 sm:h-[76px]" style="filter: drop-shadow(0 6px 8px rgba(0,0,0,0.85));">
                    <defs>
                        <linearGradient id="crateBody_${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stop-color="#2c353f"/>
                            <stop offset="35%" stop-color="#1d242b"/>
                            <stop offset="100%" stop-color="#0f1317"/>
                        </linearGradient>
                        <linearGradient id="crateLid_${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stop-color="#3c4754"/>
                            <stop offset="100%" stop-color="#1a2027"/>
                        </linearGradient>
                    </defs>
                    <!-- 側面キャリーハンドル -->
                    <rect x="2" y="34" width="6" height="18" rx="1" fill="#111519" stroke="#475569" stroke-width="1"/>
                    <rect x="112" y="34" width="6" height="18" rx="1" fill="#111519" stroke="#475569" stroke-width="1"/>
                    <!-- 本体シェル -->
                    <rect x="8" y="10" width="104" height="64" rx="2" fill="url(#crateBody_${uid})" stroke="#475569" stroke-width="2"/>
                    <!-- 上蓋ライン -->
                    <rect x="8" y="10" width="104" height="18" rx="2" fill="url(#crateLid_${uid})" stroke="#64748b" stroke-width="1.2"/>
                    <!-- 補強リブ（プレス波板） -->
                    <g opacity="0.55">
                        <rect x="20" y="34" width="4" height="32" fill="#090c0f"/>
                        <rect x="24" y="34" width="1.5" height="32" fill="#475569"/>
                        <rect x="34" y="34" width="4" height="32" fill="#090c0f"/>
                        <rect x="38" y="34" width="1.5" height="32" fill="#475569"/>
                        <rect x="82" y="34" width="4" height="32" fill="#090c0f"/>
                        <rect x="86" y="34" width="1.5" height="32" fill="#475569"/>
                        <rect x="96" y="34" width="4" height="32" fill="#090c0f"/>
                        <rect x="100" y="34" width="1.5" height="32" fill="#475569"/>
                    </g>
                    <!-- 中央レアリティ認識ライン＆セキュリティ帯 -->
                    <rect x="9" y="25" width="102" height="4" fill="${rc}" opacity="0.9"/>
                    <rect x="44" y="36" width="32" height="28" fill="#11161c" stroke="#334155" stroke-width="1.5"/>
                    <!-- 重厚金属ラッチ（留め具） -->
                    <rect x="28" y="21" width="10" height="14" rx="1" fill="#1e293b" stroke="#94a3b8" stroke-width="1"/>
                    <rect x="30" y="28" width="6" height="4" fill="${rc}"/>
                    <rect x="82" y="21" width="10" height="14" rx="1" fill="#1e293b" stroke="#94a3b8" stroke-width="1"/>
                    <rect x="84" y="28" width="6" height="4" fill="${rc}"/>
                    <!-- 中央ステータスLED＆ステンシル -->
                    <circle cx="60" cy="45" r="4" fill="#090c0f" stroke="${rc}" stroke-width="1.5"/>
                    <circle cx="60" cy="45" r="2" fill="${rc}"/>
                    <line x1="49" y1="54" x2="71" y2="54" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 2"/>
                    <line x1="52" y1="59" x2="68" y2="59" stroke="#64748b" stroke-width="1"/>
                    <!-- 四隅の鋼鉄コーナーガード＆リベット -->
                    <path d="M8,18 L8,10 L18,10" fill="none" stroke="#94a3b8" stroke-width="2.5"/>
                    <path d="M102,10 L112,10 L112,18" fill="none" stroke="#94a3b8" stroke-width="2.5"/>
                    <path d="M8,66 L8,74 L18,74" fill="none" stroke="#94a3b8" stroke-width="2.5"/>
                    <path d="M102,74 L112,74 L112,66" fill="none" stroke="#94a3b8" stroke-width="2.5"/>
                    <circle cx="13" cy="15" r="1.4" fill="#cbd5e1"/>
                    <circle cx="107" cy="15" r="1.4" fill="#cbd5e1"/>
                    <circle cx="13" cy="69" r="1.4" fill="#cbd5e1"/>
                    <circle cx="107" cy="69" r="1.4" fill="#cbd5e1"/>
                </svg>
                <div class="text-[9px] font-mono-tech tracking-widest mt-1" style="color:${rc}">SUPPLY CRATE</div>
            </div>`;
    }
    // ==================== 桁数＆陣営テーマに応じた段階的巨大輸送機SVG生成 ====================
    function getAircraftVisual(count, isRare, bannerId) {
        const countLabel = count === 1 ? '1回' : `${count}連`;
        // 1. 地球連邦製PU：宇宙船・強襲揚陸艦デザイン（地球のマーク＆窓＆貨物扉）
        if (bannerId === 'ef') {
            const hull = '#f8fafc';
            const subHull = '#1e3a8a';
            const accent = '#10b981';
            const thruster = '#38bdf8';
            const earthEmblem = (cx, cy, r) => `
                    <g>
                        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#1d4ed8" stroke="#e2e8f0" stroke-width="${Math.max(1.2, r * 0.12)}"/>
                        <ellipse cx="${cx}" cy="${cy}" rx="${r * 0.45}" ry="${r}" fill="none" stroke="#93c5fd" stroke-width="${Math.max(0.8, r * 0.08)}"/>
                        <line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="#93c5fd" stroke-width="${Math.max(0.8, r * 0.08)}"/>
                        <path d="M${cx - r * 0.55},${cy - r * 0.35} Q${cx - r * 0.15},${cy - r * 0.55} ${cx + r * 0.1},${cy - r * 0.15} T${cx + r * 0.45},${cy + r * 0.25} Q${cx + r * 0.1},${cy + r * 0.55} ${cx - r * 0.35},${cy + r * 0.25} Z" fill="#10b981" opacity="0.9"/>
                    </g>`;
            if (count <= 10) {
                return {
                    label: `EF-SHUTTLE // 連邦軌道降下シャトル (${countLabel})`,
                    ringSize: 230,
                    ringColor: '#10b981',
                    heavyShake: false,
                    svg: `<svg width="220" height="220" viewBox="0 0 200 200">
                            <defs>
                                <linearGradient id="efHull10" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#cbd5e1"/>
                                    <stop offset="50%" stop-color="${hull}"/>
                                    <stop offset="100%" stop-color="#94a3b8"/>
                                </linearGradient>
                                <linearGradient id="efFlame10" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#e0f2fe"/>
                                    <stop offset="45%" stop-color="${thruster}"/>
                                    <stop offset="100%" stop-color="${thruster}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            <polygon points="78,150 72,188 92,154" fill="url(#efFlame10)" class="engine-flame"/>
                            <polygon points="122,150 128,188 108,154" fill="url(#efFlame10)" class="engine-flame"/>
                            <polygon points="100,22 38,138 78,152 122,152 162,138" fill="url(#efHull10)" stroke="${subHull}" stroke-width="3"/>
                            <polygon points="100,34 76,145 124,145" fill="${subHull}" stroke="#64748b" stroke-width="1.5"/>
                            <rect x="86" y="102" width="28" height="36" rx="2" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                            <line x1="100" y1="102" x2="100" y2="138" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3 2"/>
                            <polygon points="100,44 90,60 110,60" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1"/>
                            ${earthEmblem(100, 82, 11)}
                            <circle cx="44" cy="136" r="2.2" fill="#ef4444"/>
                            <circle cx="156" cy="136" r="2.2" fill="#10b981"/>
                        </svg>`
                };
            }
            else if (count <= 50) {
                return {
                    label: 'SALAMIS-X CRUISER // 連邦宇宙巡洋艦 (50連)',
                    ringSize: 320,
                    ringColor: '#10b981',
                    heavyShake: false,
                    svg: `<svg width="300" height="300" viewBox="0 0 260 260">
                            <defs>
                                <linearGradient id="efHull50" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#94a3b8"/>
                                    <stop offset="50%" stop-color="${hull}"/>
                                    <stop offset="100%" stop-color="#94a3b8"/>
                                </linearGradient>
                                <linearGradient id="efFlame50" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#e0f2fe"/>
                                    <stop offset="50%" stop-color="${thruster}"/>
                                    <stop offset="100%" stop-color="${thruster}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            <polygon points="100,214 94,252 118,216" fill="url(#efFlame50)" class="engine-flame"/>
                            <polygon points="160,214 166,252 142,216" fill="url(#efFlame50)" class="engine-flame"/>
                            <polygon points="130,22 95,75 88,215 172,215 165,75" fill="url(#efHull50)" stroke="${subHull}" stroke-width="3"/>
                            <polygon points="88,110 38,145 38,175 88,165" fill="${subHull}" stroke="#64748b" stroke-width="2"/>
                            <polygon points="172,110 222,145 222,175 172,165" fill="${subHull}" stroke="#64748b" stroke-width="2"/>
                            <rect x="110" y="65" width="40" height="135" rx="4" fill="${subHull}" stroke="#64748b" stroke-width="2"/>
                            <rect x="116" y="138" width="28" height="48" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
                            <line x1="130" y1="138" x2="130" y2="186" stroke="#cbd5e1" stroke-width="1.2"/>
                            <rect x="118" y="76" width="24" height="6" rx="1" fill="#38bdf8"/>
                            ${earthEmblem(130, 112, 13)}
                            <circle cx="42" cy="160" r="2.5" fill="#ef4444"/>
                            <circle cx="218" cy="160" r="2.5" fill="#10b981"/>
                        </svg>`
                };
            }
            else if (count <= 100) {
                return {
                    label: 'PEGASUS-CLASS // 強襲揚陸宇宙艦 (100連)',
                    ringSize: 410,
                    ringColor: '#10b981',
                    heavyShake: true,
                    svg: `<svg width="390" height="350" viewBox="0 0 360 320">
                            <defs>
                                <linearGradient id="efHull100" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#94a3b8"/>
                                    <stop offset="50%" stop-color="${hull}"/>
                                    <stop offset="100%" stop-color="#94a3b8"/>
                                </linearGradient>
                                <linearGradient id="efFlame100" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#e0f2fe"/>
                                    <stop offset="50%" stop-color="${thruster}"/>
                                    <stop offset="100%" stop-color="${thruster}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            <!-- ブースター噴射（船体後端へ正確に密着配置） -->
                            ${[87, 152, 208, 273].map(x => `<polygon points="${x - 10},235 ${x},288 ${x + 10},235" fill="url(#efFlame100)" class="engine-flame"/>`).join('')}
                            <!-- 中央艦体と左右ハンガー・主翼を繋ぐ重装甲パイロン（分離見えを完全解消） -->
                            <rect x="92" y="118" width="44" height="58" fill="${subHull}" stroke="#64748b" stroke-width="2"/>
                            <rect x="224" y="118" width="44" height="58" fill="${subHull}" stroke="#64748b" stroke-width="2"/>
                            <polygon points="109,125 22,165 22,195 109,175" fill="${subHull}" stroke="#64748b" stroke-width="2.5"/>
                            <polygon points="251,125 338,165 338,195 251,175" fill="${subHull}" stroke="#64748b" stroke-width="2.5"/>
                            <!-- 左右ハンガーブロック -->
                            <rect x="65" y="60" width="44" height="175" rx="6" fill="url(#efHull100)" stroke="${subHull}" stroke-width="3"/>
                            <rect x="251" y="60" width="44" height="175" rx="6" fill="url(#efHull100)" stroke="${subHull}" stroke-width="3"/>
                            <rect x="75" y="70" width="24" height="150" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
                            <rect x="261" y="70" width="24" height="150" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
                            <line x1="87" y1="74" x2="87" y2="216" stroke="${accent}" stroke-width="2" stroke-dasharray="6 4"/>
                            <line x1="273" y1="74" x2="273" y2="216" stroke="${accent}" stroke-width="2" stroke-dasharray="6 4"/>
                            <!-- 中央艦体 -->
                            <polygon points="180,28 132,95 122,250 238,250 228,95" fill="url(#efHull100)" stroke="${subHull}" stroke-width="3.5"/>
                            <rect x="160" y="92" width="40" height="8" rx="1.5" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1"/>
                            <rect x="150" y="182" width="60" height="52" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
                            <line x1="180" y1="182" x2="180" y2="234" stroke="#cbd5e1" stroke-width="1.5"/>
                            ${earthEmblem(180, 142, 18)}
                        </svg>`
                };
            }
            else {
                return {
                    label: 'SOLARIS-ARK // 地球連邦・超弩級軌道宇宙母艦 (1000連)',
                    ringSize: 530,
                    ringColor: '#10b981',
                    heavyShake: true,
                    svg: `<svg width="510" height="410" viewBox="0 0 480 380">
                            <defs>
                                <linearGradient id="efHull1000" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#94a3b8"/>
                                    <stop offset="50%" stop-color="${hull}"/>
                                    <stop offset="100%" stop-color="#94a3b8"/>
                                </linearGradient>
                                <linearGradient id="efFlame1000" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#e0f2fe"/>
                                    <stop offset="50%" stop-color="${thruster}"/>
                                    <stop offset="100%" stop-color="${thruster}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            <!-- ブースター噴射（左右端2基を船体後端の傾斜に合わせて密着配置） -->
                            <polygon points="77,264 90,342 103,264" fill="url(#efFlame1000)" class="engine-flame"/>
                            ${[145, 205, 275, 335].map(x => `<polygon points="${x - 13},292 ${x},362 ${x + 13},292" fill="url(#efFlame1000)" class="engine-flame"/>`).join('')}
                            <polygon points="377,264 390,342 403,264" fill="url(#efFlame1000)" class="engine-flame"/>
                            <polygon points="240,18 165,85 55,155 40,245 140,295 340,295 440,245 425,155 315,85" fill="url(#efHull1000)" stroke="${subHull}" stroke-width="4"/>
                            <polygon points="240,42 185,105 170,275 310,275 295,105" fill="${subHull}" stroke="#64748b" stroke-width="2.5"/>
                            <rect x="105" y="135" width="36" height="145" rx="4" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
                            <line x1="123" y1="138" x2="123" y2="276" stroke="${accent}" stroke-width="1.5" stroke-dasharray="8 4"/>
                            <rect x="339" y="135" width="36" height="145" rx="4" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
                            <line x1="357" y1="138" x2="357" y2="276" stroke="${accent}" stroke-width="1.5" stroke-dasharray="8 4"/>
                            <rect x="210" y="96" width="60" height="9" rx="2" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1"/>
                            <rect x="200" y="218" width="80" height="44" fill="#0f172a" stroke="#94a3b8" stroke-width="2"/>
                            <line x1="240" y1="218" x2="240" y2="262" stroke="#cbd5e1" stroke-width="1.5"/>
                            ${earthEmblem(240, 168, 25)}
                        </svg>`
                };
            }
        }
        // 2. Gewinner製PU：漆黒重装甲機＆赤い蛇の意匠
        if (bannerId === 'gewinner') {
            const armor = '#090d16';
            const plate = '#1f2937';
            const crimson = '#f43f5e';
            const iron = '#94a3b8';
            const snakeEmblem = (cx, cy, s) => `
                    <g transform="translate(${cx}, ${cy}) scale(${s})">
                        <path d="M-2,14 C-14,10 -12,-2 -2,-2 C8,-2 10,-10 0,-14 C-6,-16 -10,-11 -7,-7" fill="none" stroke="${crimson}" stroke-width="3.6" stroke-linecap="round"/>
                        <polygon points="-2,-18 6,-13 -3,-9" fill="#fb7185"/>
                        <circle cx="0" cy="-14" r="1.2" fill="#ffffff"/>
                    </g>`;
            if (count <= 10) {
                return {
                    label: `GO-229X NACHTJÄGER // 漆黒ステルス全翼機 (${countLabel})`,
                    ringSize: 230,
                    ringColor: '#f43f5e',
                    heavyShake: false,
                    svg: `<svg width="220" height="220" viewBox="0 0 200 200">
                            <defs>
                                <linearGradient id="gwHull10" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#334155"/>
                                    <stop offset="40%" stop-color="${plate}"/>
                                    <stop offset="100%" stop-color="${armor}"/>
                                </linearGradient>
                                <linearGradient id="gwFlame10" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#ffe4e6"/>
                                    <stop offset="50%" stop-color="${crimson}"/>
                                    <stop offset="100%" stop-color="${crimson}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            <polygon points="75,134 72,168 88,136" fill="url(#gwFlame10)" class="engine-flame"/>
                            <polygon points="125,134 128,168 112,136" fill="url(#gwFlame10)" class="engine-flame"/>
                            <polygon points="100,42 10,135 45,152 100,128 155,152 190,135" fill="url(#gwHull10)" stroke="#475569" stroke-width="2.5"/>
                            <polygon points="100,62 68,125 132,125" fill="${plate}" stroke="${iron}" stroke-width="1.5"/>
                            <polygon points="100,56 92,70 108,70" fill="#9f1239" stroke="#fda4af" stroke-width="1"/>
                            <rect x="88" y="106" width="24" height="16" fill="#090d16" stroke="#64748b" stroke-width="1"/>
                            ${snakeEmblem(100, 90, 0.9)}
                        </svg>`
                };
            }
            else if (count <= 50) {
                return {
                    label: 'HAUNEBU-IV // 試作円盤型戦術強襲機 (50連)',
                    ringSize: 320,
                    ringColor: '#f43f5e',
                    heavyShake: false,
                    svg: `<svg width="300" height="300" viewBox="0 0 260 260">
                            <defs>
                                <radialGradient id="gwHull50" cx="50%" cy="45%" r="55%">
                                    <stop offset="0%" stop-color="#374151"/>
                                    <stop offset="65%" stop-color="${plate}"/>
                                    <stop offset="100%" stop-color="${armor}"/>
                                </radialGradient>
                            </defs>
                            <circle cx="130" cy="130" r="102" fill="url(#gwHull50)" stroke="#475569" stroke-width="3.5"/>
                            <circle cx="130" cy="130" r="76" fill="none" stroke="${iron}" stroke-width="1.5" opacity="0.6"/>
                            <circle cx="130" cy="130" r="46" fill="${armor}" stroke="#64748b" stroke-width="2.5"/>
                            <rect x="116" y="72" width="28" height="7" rx="1.5" fill="#f43f5e" opacity="0.85"/>
                            <rect x="112" y="172" width="36" height="24" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
                            <polygon points="130,14 118,38 142,38" fill="${crimson}"/>
                            <polygon points="130,246 118,222 142,222" fill="${crimson}"/>
                            <polygon points="14,130 38,118 38,142" fill="${crimson}"/>
                            <polygon points="246,130 222,118 222,142" fill="${crimson}"/>
                            ${snakeEmblem(130, 132, 1.5)}
                        </svg>`
                };
            }
            else if (count <= 100) {
                return {
                    label: 'VALKYRIE-ZEPPELIN // 黒鉄重装甲飛行戦艦 (100連)',
                    ringSize: 410,
                    ringColor: '#f43f5e',
                    heavyShake: true,
                    svg: `<svg width="390" height="350" viewBox="0 0 360 320">
                            <defs>
                                <linearGradient id="gwFlame100" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#ffe4e6"/>
                                    <stop offset="50%" stop-color="${crimson}"/>
                                    <stop offset="100%" stop-color="${crimson}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            ${[131, 229].map(x => `<polygon points="${x - 12},238 ${x},288 ${x + 12},238" fill="url(#gwFlame100)" class="engine-flame"/>`).join('')}
                            <polygon points="180,35 20,120 35,175 135,155 180,275 225,155 325,175 340,120" fill="${armor}" stroke="#475569" stroke-width="3.5"/>
                            <rect x="115" y="65" width="32" height="175" rx="6" fill="${plate}" stroke="${iron}" stroke-width="2"/>
                            <rect x="213" y="65" width="32" height="175" rx="6" fill="${plate}" stroke="${iron}" stroke-width="2"/>
                            <polygon points="180,50 152,195 208,195" fill="${plate}" stroke="${crimson}" stroke-width="2"/>
                            <rect x="166" y="72" width="28" height="7" rx="1.5" fill="#fb7185"/>
                            <rect x="162" y="156" width="36" height="30" fill="#090d16" stroke="#64748b" stroke-width="1.5"/>
                            ${snakeEmblem(180, 122, 1.45)}
                        </svg>`
                };
            }
            else {
                return {
                    label: 'GÖTTERDÄMMERUNG // 戦略空中要塞「紅蛇」 (1000連)',
                    ringSize: 530,
                    ringColor: '#f43f5e',
                    heavyShake: true,
                    svg: `<svg width="510" height="410" viewBox="0 0 480 380">
                            <defs>
                                <linearGradient id="gwFlame1000" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stop-color="#ffe4e6"/>
                                    <stop offset="50%" stop-color="${crimson}"/>
                                    <stop offset="100%" stop-color="${crimson}" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            ${[110, 175, 305, 370].map(x => `<polygon points="${x - 14},232 ${x},295 ${x + 14},232" fill="url(#gwFlame1000)" class="engine-flame"/>`).join('')}
                            <polygon points="240,25 10,145 25,215 140,245 240,345 340,245 455,215 470,145" fill="${armor}" stroke="#475569" stroke-width="4"/>
                            <circle cx="240" cy="185" r="118" fill="${plate}" stroke="#64748b" stroke-width="3.5"/>
                            <circle cx="240" cy="185" r="90" fill="none" stroke="${iron}" stroke-width="1.5" opacity="0.5"/>
                            <rect x="210" y="90" width="60" height="10" rx="2" fill="#f43f5e"/>
                            <rect x="206" y="254" width="68" height="36" fill="#090d16" stroke="#64748b" stroke-width="2"/>
                            <circle cx="240" cy="185" r="46" fill="${armor}" stroke="${crimson}" stroke-width="3"/>
                            ${snakeEmblem(240, 188, 2.2)}
                        </svg>`
                };
            }
        }
        // 3. アメリカ製PU：ステルス全翼機・B-2/B-21系
        if (bannerId === 'usa') {
            const hull = '#0f172a';
            const plate = '#1e3a8a';
            const accent = '#38bdf8';
            if (count <= 10) {
                return {
                    label: `B-21X STEALTH DROP // 米国製ステルス全翼機 (${countLabel})`,
                    ringSize: 225,
                    ringColor: '#38bdf8',
                    heavyShake: false,
                    svg: `<svg width="215" height="215" viewBox="0 0 200 200">
                            <polygon points="100,42 12,135 55,148 100,125 145,148 188,135" fill="${hull}" stroke="${accent}" stroke-width="2.5"/>
                            <polygon points="100,60 72,122 128,122" fill="${plate}" stroke="${accent}" stroke-width="1.5"/>
                            <polygon points="100,54 90,68 110,68" fill="#38bdf8" opacity="0.85"/>
                            <rect x="86" y="106" width="28" height="14" fill="#020617" stroke="#64748b" stroke-width="1"/>
                            <polygon points="100,82 103,90 112,90 105,95 107,103 100,98 93,103 95,95 88,90 97,90" fill="#fbbf24"/>
                        </svg>`
                };
            }
            else if (count <= 50) {
                return {
                    label: 'C-17X GLOBEMASTER // 米国製戦略重輸送機 (50連)',
                    ringSize: 315,
                    ringColor: '#38bdf8',
                    heavyShake: false,
                    svg: `<svg width="295" height="295" viewBox="0 0 260 260">
                            <polygon points="130,85 12,145 12,172 130,145 248,172 248,145" fill="${hull}" stroke="${accent}" stroke-width="3"/>
                            <rect x="106" y="38" width="48" height="184" rx="22" fill="${plate}" stroke="${accent}" stroke-width="3"/>
                            <rect x="116" y="54" width="28" height="9" rx="2" fill="#38bdf8" opacity="0.85"/>
                            <rect x="116" y="148" width="28" height="44" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
                            <polygon points="130,198 82,235 178,235" fill="${hull}" stroke="${accent}" stroke-width="2.5"/>
                            ${[48, 86, 174, 212].map(x => `<rect x="${x - 6}" y="148" width="12" height="24" rx="4" fill="${accent}"/>`).join('')}
                            <polygon points="130,96 134,106 145,106 136,112 139,122 130,116 121,122 124,112 115,106 126,106" fill="#fbbf24"/>
                        </svg>`
                };
            }
            else if (count <= 100) {
                return {
                    label: 'B-2 SPIRIT WING // 米国製超大型ステルス爆撃輸送機 (100連)',
                    ringSize: 405,
                    ringColor: '#38bdf8',
                    heavyShake: true,
                    svg: `<svg width="385" height="345" viewBox="0 0 360 320">
                            <polygon points="180,45 12,165 55,195 110,172 150,202 180,182 210,202 250,172 305,195 348,165" fill="${hull}" stroke="${accent}" stroke-width="3.5"/>
                            <polygon points="180,68 125,165 235,165" fill="${plate}" stroke="${accent}" stroke-width="2"/>
                            <polygon points="180,62 162,82 198,82" fill="#38bdf8" opacity="0.85"/>
                            <rect x="160" y="148" width="40" height="22" fill="#020617" stroke="#64748b" stroke-width="1.5"/>
                            <polygon points="180,108 186,122 201,122 189,131 193,145 180,136 167,145 171,131 159,122 174,122" fill="#fbbf24"/>
                        </svg>`
                };
            }
            else {
                return {
                    label: 'ARSENAL-76 CARRIER // 米国製・戦略空中空母 (1000連)',
                    ringSize: 525,
                    ringColor: '#38bdf8',
                    heavyShake: true,
                    svg: `<svg width="505" height="405" viewBox="0 0 480 380">
                            <polygon points="240,30 10,160 35,220 135,205 185,245 240,220 295,245 345,205 445,220 470,160" fill="${hull}" stroke="${accent}" stroke-width="4"/>
                            <polygon points="240,55 150,195 330,195" fill="${plate}" stroke="${accent}" stroke-width="2.5"/>
                            <rect x="214" y="82" width="52" height="10" rx="2" fill="#38bdf8" opacity="0.85"/>
                            <rect x="206" y="168" width="68" height="28" fill="#020617" stroke="#64748b" stroke-width="2"/>
                            ${[70, 115, 160, 320, 365, 410].map(x => `<rect x="${x - 7}" y="185" width="14" height="28" rx="4" fill="${accent}" class="engine-flame"/>`).join('')}
                            <polygon points="240,105 249,126 272,126 254,139 260,160 240,147 220,160 226,139 208,126 231,126" fill="#fbbf24"/>
                        </svg>`
                };
            }
        }
        // 4. 通常補給：連数に応じて巨大化する戦術ヘリ／輸送機（固定軸ローター）
        const bodyColor = isRare ? '#334155' : '#27303a';
        const trimColor = isRare ? '#f59e0b' : '#94a3b8';
        if (count <= 10) {
            return {
                label: `UH-60V TACTICAL HELI // 小型汎用戦術ヘリ (${countLabel})`,
                ringSize: 220,
                ringColor: trimColor,
                heavyShake: false,
                svg: `<svg width="210" height="210" viewBox="0 0 200 200">
                        <rect x="92" y="128" width="16" height="52" fill="${bodyColor}" stroke="#0f172a" stroke-width="2"/>
                        <polygon points="78,176 122,176 116,184 84,184" fill="${bodyColor}" stroke="#475569" stroke-width="1.5"/>
                        <ellipse cx="100" cy="96" rx="28" ry="44" fill="${bodyColor}" stroke="${trimColor}" stroke-width="2.5"/>
                        <path d="M80,74 Q100,56 120,74 L116,86 L84,86 Z" fill="#0ea5e9" fill-opacity="0.7" stroke="#94a3b8" stroke-width="1.5"/>
                        <circle cx="100" cy="96" r="68" fill="none" stroke="#94a3b8" stroke-opacity="0.22" stroke-width="2"/>
                        <g class="rotor-spin-fast">
                            <rect x="28" y="93" width="144" height="6" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                            <rect x="97" y="24" width="6" height="144" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                        </g>
                        <circle cx="100" cy="96" r="8" fill="#1e293b" stroke="${trimColor}" stroke-width="2"/>
                    </svg>`
            };
        }
        else if (count <= 50) {
            return {
                label: 'CH-47X TANDEM // 大型タンデム重輸送ヘリ (50連)',
                ringSize: 310,
                ringColor: trimColor,
                heavyShake: false,
                svg: `<svg width="290" height="290" viewBox="0 0 260 260">
                        <rect x="98" y="48" width="64" height="164" rx="28" fill="${bodyColor}" stroke="${trimColor}" stroke-width="3"/>
                        <path d="M108,68 Q130,52 152,68 L148,82 L112,82 Z" fill="#0ea5e9" fill-opacity="0.7" stroke="#94a3b8" stroke-width="1.5"/>
                        <rect x="114" y="102" width="32" height="72" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
                        <g class="rotor-spin-fast">
                            <rect x="58" y="76" width="144" height="6" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                            <rect x="127" y="7" width="6" height="144" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                        </g>
                        <circle cx="130" cy="79" r="7" fill="#1e293b" stroke="${trimColor}" stroke-width="2"/>
                        <g class="rotor-spin-fast">
                            <rect x="58" y="178" width="144" height="6" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                            <rect x="127" y="109" width="6" height="144" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1"/>
                        </g>
                        <circle cx="130" cy="181" r="7" fill="#1e293b" stroke="${trimColor}" stroke-width="2"/>
                    </svg>`
            };
        }
        else if (count <= 100) {
            return {
                label: 'V-44 HEAVY TILT // 超大型4発ティルト輸送機 (100連)',
                ringSize: 400,
                ringColor: trimColor,
                heavyShake: true,
                svg: `<svg width="380" height="340" viewBox="0 0 360 320">
                        <polygon points="180,82 22,135 22,175 180,152 338,175 338,135" fill="${bodyColor}" stroke="${trimColor}" stroke-width="3"/>
                        <rect x="148" y="42" width="64" height="220" rx="28" fill="${bodyColor}" stroke="${trimColor}" stroke-width="3.5"/>
                        <rect x="158" y="64" width="44" height="12" rx="2" fill="#38bdf8" opacity="0.8"/>
                        <rect x="160" y="176" width="40" height="58" fill="#0f172a" stroke="#475569" stroke-width="2"/>
                        ${[58, 108, 252, 302].map(x => `
                            <circle cx="${x}" cy="152" r="24" fill="none" stroke="#94a3b8" stroke-opacity="0.35" stroke-width="2"/>
                            <circle cx="${x}" cy="152" r="8" fill="#0f172a" stroke="${trimColor}" stroke-width="2"/>
                        `).join('')}
                    </svg>`
            };
        }
        else {
            return {
                label: 'SKY-FORTRESS MK.IV // 戦略級空中母艦 (1000連)',
                ringSize: 520,
                ringColor: trimColor,
                heavyShake: true,
                svg: `<svg width="500" height="400" viewBox="0 0 480 380">
                        <polygon points="240,28 20,145 20,210 155,235 240,280 325,235 460,210 460,145" fill="${bodyColor}" stroke="${trimColor}" stroke-width="4"/>
                        <rect x="192" y="55" width="96" height="205" rx="20" fill="#1e293b" stroke="${trimColor}" stroke-width="3"/>
                        <rect x="210" y="76" width="60" height="12" rx="2" fill="#38bdf8" opacity="0.85"/>
                        <rect x="205" y="178" width="70" height="56" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
                        ${[65, 118, 170, 310, 362, 415].map(x => `
                            <circle cx="${x}" cy="182" r="22" fill="#0f172a" stroke="${trimColor}" stroke-width="2"/>
                            <circle cx="${x}" cy="182" r="10" fill="#334155"/>
                        `).join('')}
                    </svg>`
            };
        }
    }
    // ==================== ガチャ開始・演出実行 ====================
    const gs = {
        results: [],
        displayedCrates: [],
        totalCount: 0,
        count: 0,
        poolKey: 'normal',
        manufacturerId: null,
        poolLabel: '',
        isRare: false,
        bannerKey: 'standard',
        activeFilter: 'all',
        selectedPool: 'normal',
        selectedManufacturer: 'usa',
        isAnimating: false,
        timers: [],
        soundEnabled: true
    };
    let audioCtx = null;
    function ensureAudio() {
        try {
            if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx && audioCtx.state === 'suspended')
                audioCtx.resume().catch(() => { });
        }
        catch (e) { }
    }
    function playSound(type) {
        if (!gs.soundEnabled)
            return;
        ensureAudio();
        if (!audioCtx)
            return;
        const now = audioCtx.currentTime;
        const tone = (freq, endFreq, startOffset, duration, wave = 'sine', peak = 0.12) => {
            try {
                const o = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                o.type = wave;
                o.frequency.setValueAtTime(freq, now + startOffset);
                if (endFreq && endFreq !== freq)
                    o.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
                g.gain.setValueAtTime(0.0001, now + startOffset);
                g.gain.linearRampToValueAtTime(peak, now + startOffset + 0.012);
                g.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
                o.connect(g);
                g.connect(audioCtx.destination);
                o.start(now + startOffset);
                o.stop(now + startOffset + duration + 0.02);
            }
            catch (e) { }
        };
        if (type === 'inbound') {
            tone(55, 115, 0, 0.75, 'sawtooth', 0.14);
            tone(110, 82, 0.08, 0.65, 'triangle', 0.1);
        }
        else if (type === 'drop') {
            tone(130, 38, 0, 0.34, 'triangle', 0.42);
            tone(68, 30, 0.02, 0.3, 'sine', 0.36);
        }
        else if (type === 'alarm') {
            tone(320, 520, 0, 0.38, 'sawtooth', 0.11);
            tone(320, 520, 0.42, 0.38, 'sawtooth', 0.11);
        }
        else if (type === 'open') {
            tone(260, 140, 0, 0.14, 'triangle', 0.28);
            tone(392, 523.25, 0.03, 0.16, 'sine', 0.18);
        }
        else if (type === 'epic') {
            [261.63, 329.63, 392.00, 523.25].forEach((n, i) => {
                tone(n, n, i * 0.07, 0.38, 'triangle', 0.24);
                tone(n / 2, n / 2, i * 0.07, 0.42, 'sine', 0.18);
            });
        }
        else if (type === 'legendary') {
            tone(98, 49, 0, 0.42, 'triangle', 0.38);
            [220, 277.18, 329.63, 440, 554.37, 659.25].forEach((n, i) => {
                tone(n, n, i * 0.07, 0.58, 'sawtooth', 0.13);
                tone(n / 2, n / 2, i * 0.07, 0.62, 'triangle', 0.22);
            });
        }
        else if (type === 'mythic') {
            tone(73.42, 36.71, 0, 0.65, 'sawtooth', 0.4);
            tone(146.83, 73.42, 0.02, 0.55, 'triangle', 0.32);
            [196, 293.66, 369.99, 440, 587.33, 739.99].forEach((n, i) => {
                tone(n, n, i * 0.075, 0.85, 'sawtooth', 0.14);
                tone(n / 2, n / 2, i * 0.075 + 0.015, 0.9, 'triangle', 0.22);
            });
        }
    }
    function clearTimers() {
        (gs.timers || []).forEach(id => clearTimeout(id));
        gs.timers = [];
    }
    function toStageItem(reward, idx) {
        const id = 'gst_' + idx + '_' + Math.random().toString(36).slice(2, 8);
        if (reward && reward.type === 'weapon') {
            const rk = RARITY_KEY[reward.rarity] || 'common';
            let name = '';
            try {
                name = typeof getWeaponName === 'function' ? getWeaponName(reward.weaponId, reward.rarity) : String(reward.weaponId || '');
            }
            catch (e) {
                name = String(reward.weaponId || '');
            }
            if ((reward.plus || 0) > 0)
                name += ` +${reward.plus}`;
            return { id, category: 'weapon', rarity: rk, name, opened: false };
        }
        if (reward && reward.type === 'material') {
            return { id, category: 'material', rarity: 'common', neutral: true, rarityLabel: '強化素材', name: `強化素材 ×${reward.quantity || 1}`, opened: false };
        }
        return { id, category: 'module', rarity: 'common', neutral: true, rarityLabel: '鹵獲モジュール', name: `鹵獲機強化モジュール ×${reward && reward.quantity ? reward.quantity : 1}`, opened: false };
    }
    function itemLabel(item) {
        if (item.neutral)
            return item.rarityLabel || '';
        return RARITIES[item.rarity] ? RARITIES[item.rarity].name : '';
    }
    function bannerKeyFor(poolKey, manufacturerId) {
        if (poolKey === 'pickup') {
            if (manufacturerId === 'usa')
                return 'usa';
            if (manufacturerId === 'un')
                return 'ef';
            if (manufacturerId === 'gew')
                return 'gewinner';
        }
        return 'standard';
    }
    function poolLabelFor(poolKey, manufacturerId) {
        try {
            const pool = GACHA_POOLS[poolKey] || {};
            let label = pool.label || poolKey;
            if (poolKey === 'pickup' && typeof getManufacturer === 'function') {
                const man = getManufacturer(manufacturerId);
                if (man)
                    label += ' / ' + man.name;
            }
            return label;
        }
        catch (e) {
            return poolKey;
        }
    }
    const STAGE_MARKUP = `
        <div class="h-1.5 w-full hazard-stripe shrink-0"></div>
        <header class="steel-panel shrink-0 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 bg-amber-500/15 border border-amber-500/70 flex items-center justify-center font-mono-tech font-black text-amber-400 text-sm shadow-inner">H</div>
                <div>
                    <div class="text-xs sm:text-sm font-black tracking-widest text-slate-100 uppercase">TACTICAL HELIPAD // 補給投下指令盤</div>
                    <div id="gst-pool-label" class="text-[10px] font-mono-tech text-slate-400"></div>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button type="button" data-gst-rates class="console-btn px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-[11px] font-mono-tech text-slate-200">確率仕様</button>
                <button type="button" data-gst-close class="console-btn px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-[11px] font-mono-tech text-slate-200">閉じる</button>
            </div>
        </header>
        <main id="stage-root" class="relative flex-1 min-h-0 overflow-hidden helipad-surface helipad-grid">
            <div class="ambient-cloud"></div>
            <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div class="w-[320px] h-[320px] sm:w-[420px] sm:h-[420px] rounded-full border-4 border-dashed border-amber-500/35 flex items-center justify-center">
                    <div class="w-[240px] h-[240px] sm:w-[320px] sm:h-[320px] rounded-full border-2 border-slate-500/30 flex items-center justify-center">
                        <span class="font-black text-[120px] sm:text-[160px] text-amber-500/20 leading-none select-none">H</span>
                    </div>
                </div>
            </div>
            <div class="absolute inset-0 pointer-events-none">
                <div class="beacon-light absolute top-8 left-8 w-2.5 h-2.5 rounded-full bg-amber-400 text-amber-400"></div>
                <div class="beacon-light absolute top-8 right-8 w-2.5 h-2.5 rounded-full bg-amber-400 text-amber-400" style="animation-delay:0.4s"></div>
                <div class="beacon-light absolute bottom-8 left-8 w-2.5 h-2.5 rounded-full bg-emerald-400 text-emerald-400" style="animation-delay:0.8s"></div>
                <div class="beacon-light absolute bottom-8 right-8 w-2.5 h-2.5 rounded-full bg-emerald-400 text-emerald-400" style="animation-delay:1.2s"></div>
            </div>
            <div id="rare-flare-layer" class="hidden absolute inset-0 pointer-events-none">
                <div class="flare-glow absolute left-1/4 top-1/3 w-32 h-32 rounded-full bg-rose-600/20 blur-2xl"></div>
                <div class="flare-glow absolute right-1/4 bottom-1/3 w-36 h-36 rounded-full bg-amber-500/20 blur-2xl" style="animation-delay:0.45s"></div>
            </div>

            <div id="air-layer" class="absolute inset-0 pointer-events-none overflow-hidden z-10">
                <div id="downwash-container" class="absolute left-1/2 top-1/2 w-0 h-0"></div>
                <div id="aircraft-sprite" class="hidden absolute left-1/2 top-1/2"></div>
            </div>

            <div id="aircraft-banner-badge" class="hidden absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 bg-black/85 border border-amber-500/70 font-mono-tech text-[11px] sm:text-xs text-amber-300 tracking-wider uppercase whitespace-nowrap">
                AIRCRAFT INBOUND
            </div>
            <button id="btn-skip-anim" type="button" class="hidden console-btn absolute bottom-4 right-4 z-40 px-4 py-2 bg-slate-900/95 hover:bg-slate-800 border-amber-400 text-amber-300 font-mono-tech font-black text-xs tracking-widest">
                SKIP &gt;&gt;
            </button>

            <div id="crate-stage" class="hidden absolute inset-0 z-20 flex-col bg-black/65 backdrop-blur-[2px]">
                <div class="steel-panel px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700">
                    <div class="flex items-center gap-3">
                        <span id="crate-stage-title" class="text-xs sm:text-sm font-black tracking-wider text-amber-400 font-mono-tech">DROP CONFIRMED</span>
                        <span id="crate-remaining-badge" class="text-[11px] font-mono-tech text-slate-300 bg-slate-800 border border-slate-600 px-2 py-0.5">残り: 0</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <button id="btn-open-all" type="button" class="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-black font-black text-xs tracking-wider border border-amber-300">一括開封</button>
                        <button id="btn-to-results" type="button" class="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs tracking-wider border border-emerald-400">結果一覧</button>
                        <button id="gst-close-crates" type="button" class="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs tracking-wider border border-slate-500">閉じる</button>
                    </div>
                </div>
                <div class="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 flex items-start justify-center">
                    <div id="crate-grid" class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3.5 w-full max-w-5xl my-auto"></div>
                </div>
            </div>

            <div id="vfx-flash-layer" class="hidden absolute inset-0 z-40 pointer-events-none"></div>
            <div id="red-alert-layer" class="hidden absolute inset-0 z-30 pointer-events-none"></div>
            <div class="tactical-overlay absolute inset-0 z-10"></div>
            <div class="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-slate-500/50 pointer-events-none z-10"></div>
            <div class="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-slate-500/50 pointer-events-none z-10"></div>
            <div class="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-slate-500/50 pointer-events-none z-10"></div>
            <div class="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-slate-500/50 pointer-events-none z-10"></div>
        </main>
        <div class="h-2 w-full hazard-stripe shrink-0"></div>


        <footer class="steel-panel shrink-0 px-3 sm:px-5 pt-2 pb-4 border-t-2 border-slate-600">
            <div class="max-w-5xl mx-auto flex flex-col gap-2">
                <div class="flex flex-wrap items-center justify-between gap-2 px-2 py-1 bg-black/75 border border-slate-700 font-mono-tech text-[10px]">
                    <div id="gst-active-pool" class="text-amber-300 truncate"></div>
                    <div id="gst-ticket-counts" class="text-slate-400"></div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    <button type="button" data-gst-pool="normal" class="console-btn px-2.5 py-1 text-[11px] font-bold border border-slate-500 bg-slate-800 text-white">ノーマル</button>
                    <button type="button" data-gst-pool="rare" class="console-btn px-2.5 py-1 text-[11px] font-bold border border-slate-500 bg-slate-900 text-slate-300">レア</button>
                    <button type="button" data-gst-pool="pickup" class="console-btn px-2.5 py-1 text-[11px] font-bold border border-slate-500 bg-slate-900 text-slate-300">ピックアップ</button>
                    <span id="gst-manufacturer-wrap" class="hidden items-center gap-1 ml-1">
                        <button type="button" data-gst-man="usa" class="console-btn px-2 py-1 text-[10px] border border-sky-700 text-sky-300 bg-slate-900">アメリカ製</button>
                        <button type="button" data-gst-man="un" class="console-btn px-2 py-1 text-[10px] border border-emerald-700 text-emerald-300 bg-slate-900">地球連邦製</button>
                        <button type="button" data-gst-man="gew" class="console-btn px-2 py-1 text-[10px] border border-rose-700 text-rose-300 bg-slate-900">Gewinner製</button>
                    </span>
                </div>
                <div class="grid grid-cols-5 gap-1.5">
                    <button type="button" data-gst-draw="1" class="console-btn py-2 bg-emerald-800 hover:bg-emerald-700 border-emerald-500 text-emerald-100 font-black text-xs">1回</button>
                    <button type="button" data-gst-draw="10" class="console-btn py-2 bg-slate-700 hover:bg-slate-600 border-slate-400 text-white font-black text-xs">10連</button>
                    <button type="button" data-gst-draw="50" class="console-btn py-2 bg-sky-800 hover:bg-sky-700 border-sky-500 text-sky-100 font-black text-xs">50連</button>
                    <button type="button" data-gst-draw="100" class="console-btn py-2 bg-purple-800 hover:bg-purple-700 border-purple-500 text-purple-100 font-black text-xs">100連</button>
                    <button type="button" data-gst-draw="1000" class="console-btn py-2 bg-amber-600 hover:bg-amber-500 border-amber-300 text-black font-black text-xs">1000連</button>
                </div>
            </div>
        </footer>
        <div class="h-2 w-full hazard-stripe shrink-0"></div>

        <div id="results-modal" class="hidden fixed inset-0 z-50 bg-black/85 items-center justify-center p-2 sm:p-4">
            <div class="steel-panel w-full max-w-5xl max-h-[92vh] flex flex-col border border-slate-500">
                <div class="px-4 py-3 border-b border-slate-600 flex items-center justify-between bg-slate-900/90">
                    <div>
                        <h2 class="text-sm sm:text-base font-black tracking-wider text-amber-400 font-mono-tech">MISSION RESULT // 補給物資集計報告</h2>
                        <div id="result-meta" class="text-[11px] font-mono-tech text-slate-400"></div>
                    </div>
                    <button type="button" data-gst-close-results class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-400 text-xs font-bold text-white">閉じる</button>
                </div>
                <div id="result-stats" class="px-4 py-2 bg-black/60 border-b border-slate-700 flex flex-wrap gap-2 text-[11px] font-mono-tech"></div>
                <div class="px-4 py-2 bg-slate-900/70 border-b border-slate-700 flex flex-wrap gap-1.5">
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-slate-500 bg-slate-700 text-white" data-filter="all">すべて</button>
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-rose-700 bg-slate-900 text-rose-400" data-filter="mythic">神話的</button>
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-amber-700 bg-slate-900 text-amber-400" data-filter="legendary">伝説的</button>
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-purple-700 bg-slate-900 text-purple-400" data-filter="epic">エピック</button>
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-sky-700 bg-slate-900 text-sky-400" data-filter="weapon">武装</button>
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-emerald-700 bg-slate-900 text-emerald-400" data-filter="module">鹵獲モジュール</button>
                    <button type="button" class="filter-btn px-2 py-1 text-[11px] font-bold border border-slate-600 bg-slate-900 text-slate-300" data-filter="material">強化素材</button>
                </div>
                <div id="result-grid" class="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5"></div>
            </div>
        </div>

        <div id="rates-modal" class="hidden fixed inset-0 z-50 bg-black/85 items-center justify-center p-3">
            <div class="steel-panel w-full max-w-xl border border-slate-500 p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
                <div class="flex items-center justify-between border-b border-slate-600 pb-2">
                    <h3 class="font-black font-mono-tech text-amber-400">DROP RATES // 排出確率仕様</h3>
                    <button type="button" data-gst-close-rates class="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-500 text-xs font-bold">閉じる</button>
                </div>
                <div id="gst-rates-body" class="space-y-3 text-slate-300 leading-relaxed text-xs"></div>
            </div>
        </div>
    `;
    function ensureDom() {
        if (document.getElementById('gacha-stage-overlay'))
            return;
        const overlay = document.createElement('div');
        overlay.id = 'gacha-stage-overlay';
        overlay.className = 'hidden fixed inset-0 z-[80] flex-col bg-[#070b12] overflow-hidden';
        overlay.innerHTML = STAGE_MARKUP;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', (ev) => {
            const target = ev.target;
            if (!target || !target.closest)
                return;
            if (target.closest('[data-gst-close]')) {
                closeStage();
                return;
            }
            const poolBtn = target.closest('[data-gst-pool]');
            if (poolBtn && poolBtn.dataset) {
                gs.selectedPool = poolBtn.dataset.gstPool;
                syncControls();
                return;
            }
            const manBtn = target.closest('[data-gst-man]');
            if (manBtn && manBtn.dataset) {
                gs.selectedManufacturer = manBtn.dataset.gstMan;
                syncControls();
                return;
            }
            const drawBtn = target.closest('[data-gst-draw]');
            if (drawBtn && drawBtn.dataset) {
                startDraw(Number(drawBtn.dataset.gstDraw) || 1);
                return;
            }
            if (target.closest('[data-gst-close-results]')) {
                closeStage();
                return;
            }
            if (target.closest('#btn-skip-anim')) {
                skipAnimation();
                return;
            }
            if (target.closest('#btn-open-all')) {
                openAllCrates();
                return;
            }
            if (target.closest('#btn-to-results')) {
                openResultsModal();
                return;
            }
            if (target.closest('#gst-close-crates')) {
                closeStage();
                return;
            }
            if (target.closest('[data-gst-rates]')) {
                openRatesModal();
                return;
            }
            if (target.closest('[data-gst-close-rates]')) {
                const m = document.getElementById('rates-modal');
                if (m) {
                    m.classList.add('hidden');
                    m.classList.remove('flex');
                }
                return;
            }
            const filterBtn = target.closest('.filter-btn');
            if (filterBtn && filterBtn.dataset && filterBtn.dataset.filter) {
                filterResults(filterBtn.dataset.filter);
                return;
            }
            const crateBtn = target.closest('[data-crate-idx]');
            if (crateBtn && crateBtn.dataset && crateBtn.dataset.crateIdx !== undefined) {
                openSingleCrate(Number(crateBtn.dataset.crateIdx));
            }
        });
    }
    function syncControls() {
        document.querySelectorAll('#gacha-stage-overlay [data-gst-pool]').forEach((btn) => {
            const on = btn.dataset && btn.dataset.gstPool === gs.selectedPool;
            btn.className = 'console-btn px-2.5 py-1 text-[11px] font-bold border ' + (on ? 'border-amber-400 bg-amber-900/60 text-amber-200' : 'border-slate-500 bg-slate-900 text-slate-300');
        });
        document.querySelectorAll('#gacha-stage-overlay [data-gst-man]').forEach((btn) => {
            const on = btn.dataset && btn.dataset.gstMan === gs.selectedManufacturer;
            btn.classList.toggle('ring-1', on);
            btn.classList.toggle('ring-amber-400', on);
        });
        const wrap = document.getElementById('gst-manufacturer-wrap');
        if (wrap) {
            wrap.classList.toggle('hidden', gs.selectedPool !== 'pickup');
            wrap.classList.toggle('flex', gs.selectedPool === 'pickup');
        }
        const activePool = document.getElementById('gst-active-pool');
        if (activePool)
            activePool.textContent = poolLabelFor(gs.selectedPool, gs.selectedManufacturer) + ' // ' + (gs.selectedPool === 'normal' ? 'ノーマルチケット' : 'レアチケット');
        const counts = document.getElementById('gst-ticket-counts');
        if (counts) {
            try {
                counts.textContent = 'ノーマル ' + getGachaTicketCount('normal') + ' / レア ' + getGachaTicketCount('rare');
            }
            catch (e) {
                counts.textContent = '';
            }
        }
        const poolLabelEl = document.getElementById('gst-pool-label');
        if (poolLabelEl)
            poolLabelEl.textContent = poolLabelFor(gs.selectedPool, gs.selectedManufacturer);
    }
    function startDraw(count) {
        if (gs.isAnimating)
            return;
        const poolKey = gs.selectedPool;
        if (count <= 1) {
            if (typeof drawGachaFromPool === 'function')
                drawGachaFromPool(poolKey, gs.selectedManufacturer);
        }
        else if (typeof drawGachaBulk === 'function') {
            drawGachaBulk(poolKey, count, gs.selectedManufacturer);
        }
    }
    function open() {
        ensureDom();
        const overlay = document.getElementById('gacha-stage-overlay');
        if (!overlay)
            return;
        overlay.classList.remove('hidden');
        overlay.classList.add('flex');
        ['crate-stage', 'results-modal', 'rates-modal', 'vfx-flash-layer', 'red-alert-layer', 'aircraft-banner-badge', 'btn-skip-anim'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.classList.add('hidden');
                el.classList.remove('flex');
            }
        });
        const sprite = document.getElementById('aircraft-sprite');
        if (sprite)
            sprite.classList.add('hidden');
        gs.isAnimating = false;
        syncControls();
    }
    function showCrateStage() {
        const stage = document.getElementById('crate-stage');
        const title = document.getElementById('crate-stage-title');
        if (title) {
            title.textContent = gs.totalCount > 10
                ? `HIGH-PRIORITY SCAN // 優先10基を表示 (全${gs.totalCount}連)`
                : `DROP CONFIRMED // 補給コンテナ ${gs.displayedCrates.length}基`;
        }
        if (stage) {
            stage.classList.remove('hidden');
            stage.classList.add('flex');
        }
        renderCrates();
    }
    function finishAnimation() {
        clearTimers();
        const sprite = document.getElementById('aircraft-sprite');
        const badge = document.getElementById('aircraft-banner-badge');
        const alertLayer = document.getElementById('red-alert-layer');
        const downwash = document.getElementById('downwash-container');
        const skipBtn = document.getElementById('btn-skip-anim');
        if (sprite)
            sprite.classList.add('hidden');
        if (badge)
            badge.classList.add('hidden');
        if (skipBtn)
            skipBtn.classList.add('hidden');
        if (alertLayer) {
            alertLayer.classList.add('hidden');
            alertLayer.classList.remove('red-alert-active');
        }
        if (downwash)
            downwash.innerHTML = '';
        showCrateStage();
        gs.isAnimating = false;
    }
    function skipAnimation() {
        if (!gs.isAnimating)
            return;
        finishAnimation();
    }
    function renderCrates() {
        const grid = document.getElementById('crate-grid');
        const remainingEl = document.getElementById('crate-remaining-badge');
        if (!grid)
            return;
        const remaining = gs.displayedCrates.filter((c) => !c.opened).length;
        if (remainingEl)
            remainingEl.textContent = `残り: ${remaining}`;
        if (gs.displayedCrates.length === 1) {
            grid.className = 'grid grid-cols-1 gap-4 w-full max-w-[240px] mx-auto my-auto';
        }
        else {
            grid.className = 'grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3.5 w-full max-w-5xl my-auto';
        }
        grid.innerHTML = gs.displayedCrates.map((item, idx) => {
            const r = RARITIES[item.rarity] || RARITIES.common;
            if (!item.opened) {
                return `<button type="button" data-crate-idx="${idx}" class="crate-drop group relative p-1.5 sm:p-2 bg-slate-900/90 hover:bg-slate-800 border-2 transition-transform active:scale-95" style="border-color:${r.border};animation-delay:${idx * 0.04}s">
                    ${getCrateSVG(item, gs.isRare)}
                </button>`;
            }
            const aura = item.rarity === 'mythic' ? 'mythic-aura' : (item.rarity === 'legendary' ? 'legendary-aura' : '');
            const sunburst = (item.rarity === 'mythic' || item.rarity === 'legendary')
                ? `<div class="sunburst-ring" style="color:${r.color}"></div>` : '';
            return `<div class="relative overflow-hidden p-1.5 sm:p-2 text-center border-2 flex flex-col items-center justify-between min-h-[96px] sm:min-h-[112px] ${aura}" style="background:${r.bg};border-color:${r.border}">
                ${sunburst}
                <span class="relative z-10 text-[9px] font-black font-mono-tech px-1.5 py-0.5 bg-black/60" style="color:${r.color}">${itemLabel(item)}</span>
                <div class="relative z-10">${getItemIconSVG(item)}</div>
                <div class="relative z-10 text-[10px] sm:text-[11px] font-bold leading-tight text-slate-100 line-clamp-2">${item.name}</div>
            </div>`;
        }).join('');
    }
    function triggerHighRarityVFX(rarity) {
        const flash = document.getElementById('vfx-flash-layer');
        const stageRoot = document.getElementById('stage-root');
        if (!flash)
            return;
        if (rarity === 'mythic') {
            playSound('mythic');
            flash.style.background = 'radial-gradient(circle, rgba(251,113,133,0.9), rgba(225,29,72,0.55))';
            flash.classList.remove('hidden', 'vfx-flash');
            void flash.offsetWidth;
            flash.classList.add('vfx-flash');
            if (stageRoot) {
                stageRoot.classList.remove('shake-heavy');
                void stageRoot.offsetWidth;
                stageRoot.classList.add('shake-heavy');
            }
        }
        else if (rarity === 'legendary') {
            playSound('legendary');
            flash.style.background = 'radial-gradient(circle, rgba(253,224,71,0.75), rgba(217,119,6,0.4))';
            flash.classList.remove('hidden', 'vfx-flash');
            void flash.offsetWidth;
            flash.classList.add('vfx-flash');
        }
        else if (rarity === 'epic') {
            playSound('epic');
            flash.style.background = 'radial-gradient(circle, rgba(192,132,252,0.5), rgba(126,34,206,0.25))';
            flash.classList.remove('hidden', 'vfx-flash');
            void flash.offsetWidth;
            flash.classList.add('vfx-flash');
        }
        else {
            playSound('open');
        }
    }
    function openSingleCrate(idx) {
        const item = gs.displayedCrates[idx];
        if (!item || item.opened)
            return;
        item.opened = true;
        triggerHighRarityVFX(item.rarity);
        renderCrates();
    }
    function openAllCrates() {
        const unopened = gs.displayedCrates.filter((item) => !item.opened);
        if (!unopened.length)
            return;
        let bestRank = 0;
        let bestRarity = 'common';
        const soundQueue = [];
        unopened.forEach((item) => {
            item.opened = true;
            soundQueue.push(item.rarity);
            const rk = RARITIES[item.rarity] ? RARITIES[item.rarity].rank : 0;
            if (rk > bestRank) {
                bestRank = rk;
                bestRarity = item.rarity;
            }
        });
        renderCrates();
        if (bestRarity === 'mythic' || bestRarity === 'legendary' || bestRarity === 'epic') {
            const flash = document.getElementById('vfx-flash-layer');
            const stageRoot = document.getElementById('stage-root');
            if (flash) {
                if (bestRarity === 'mythic') {
                    flash.style.background = 'radial-gradient(circle, rgba(251,113,133,0.9), rgba(225,29,72,0.55))';
                    if (stageRoot) {
                        stageRoot.classList.remove('shake-heavy');
                        void stageRoot.offsetWidth;
                        stageRoot.classList.add('shake-heavy');
                    }
                }
                else if (bestRarity === 'legendary') {
                    flash.style.background = 'radial-gradient(circle, rgba(253,224,71,0.75), rgba(217,119,6,0.4))';
                }
                else {
                    flash.style.background = 'radial-gradient(circle, rgba(192,132,252,0.5), rgba(126,34,206,0.25))';
                }
                flash.classList.remove('hidden', 'vfx-flash');
                void flash.offsetWidth;
                flash.classList.add('vfx-flash');
            }
        }
        soundQueue.forEach((rarity, order) => {
            gs.timers.push(setTimeout(() => {
                if (rarity === 'mythic')
                    playSound('mythic');
                else if (rarity === 'legendary')
                    playSound('legendary');
                else if (rarity === 'epic')
                    playSound('epic');
                else
                    playSound('open');
            }, order * 95));
        });
    }
    function openResultsModal() {
        const modal = document.getElementById('results-modal');
        if (!modal)
            return;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        const meta = document.getElementById('result-meta');
        if (meta)
            meta.textContent = `TOTAL: ${gs.totalCount} ITEMS // ${gs.poolLabel}`;
        const counts = { mythic: 0, legendary: 0, epic: 0, rare: 0, uncommon: 0, common: 0, weapon: 0, module: 0, material: 0 };
        gs.results.forEach((item) => {
            counts[item.category] = (counts[item.category] || 0) + 1;
            if (!item.neutral)
                counts[item.rarity] = (counts[item.rarity] || 0) + 1;
        });
        const stats = document.getElementById('result-stats');
        if (stats) {
            const shown = gs.results.length;
            stats.innerHTML = `
                <span class="text-rose-400">神話的: ${counts.mythic}</span>
                <span class="text-amber-400">伝説的: ${counts.legendary}</span>
                <span class="text-purple-400">エピック: ${counts.epic}</span>
                <span class="text-sky-400">レア: ${counts.rare}</span>
                <span class="text-emerald-400">アンコモン: ${counts.uncommon}</span>
                <span class="text-slate-400">コモン: ${counts.common}</span>
                <span class="text-slate-500">|</span>
                <span class="text-sky-300">武装: ${counts.weapon}</span>
                <span class="text-emerald-300">鹵獲: ${counts.module}</span>
                <span class="text-slate-300">素材: ${counts.material}</span>
                ${gs.totalCount > shown ? `<span class="text-slate-500">（上位${shown}件を表示 / 全${gs.totalCount}件）</span>` : ''}
            `;
        }
        filterResults('all');
    }
    function filterResults(filter) {
        gs.activeFilter = filter;
        document.querySelectorAll('#gacha-stage-overlay .filter-btn').forEach((btn) => {
            const active = btn.dataset && btn.dataset.filter === filter;
            btn.classList.toggle('ring-1', active);
            btn.classList.toggle('ring-white', active);
        });
        const filtered = gs.results.filter((item) => {
            if (filter === 'all')
                return true;
            if (['mythic', 'legendary', 'epic'].includes(filter))
                return !item.neutral && item.rarity === filter;
            return item.category === filter;
        });
        const displayLimit = 200;
        const sliced = filtered.slice(0, displayLimit);
        const grid = document.getElementById('result-grid');
        if (!grid)
            return;
        grid.innerHTML = sliced.map((item) => {
            const r = RARITIES[item.rarity] || RARITIES.common;
            return `<div class="p-2 border flex flex-col items-center text-center gap-1" style="background:${r.bg};border-color:${r.border}">
                <span class="text-[9px] font-black font-mono-tech" style="color:${r.color}">${itemLabel(item)}</span>
                ${getItemIconSVG(item)}
                <div class="text-[10px] font-bold text-slate-100 leading-tight line-clamp-2">${item.name}</div>
            </div>`;
        }).join('') + (filtered.length > displayLimit
            ? `<div class="col-span-full text-center text-xs font-mono-tech text-slate-400 py-2">※表示負荷軽減のため上位${displayLimit}件を表示中（全${filtered.length}件）</div>`
            : '');
    }
    function openRatesModal() {
        const modal = document.getElementById('rates-modal');
        const body = document.getElementById('gst-rates-body');
        if (!modal || !body)
            return;
        let html = '';
        try {
            if (typeof getPoolRateHTML === 'function')
                html = getPoolRateHTML(gs.poolKey);
        }
        catch (e) { }
        body.innerHTML = `<div class="p-3 bg-black/50 border border-slate-700">${html || '確率情報を取得できませんでした'}</div>`;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    function closeStage() {
        clearTimers();
        gs.isAnimating = false;
        const overlay = document.getElementById('gacha-stage-overlay');
        if (overlay) {
            overlay.classList.add('hidden');
            overlay.classList.remove('flex');
        }
        ['results-modal', 'rates-modal', 'crate-stage', 'aircraft-banner-badge', 'btn-skip-anim', 'vfx-flash-layer', 'red-alert-layer'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.classList.add('hidden');
                el.classList.remove('flex');
            }
        });
    }
    function play(params) {
        ensureDom();
        clearTimers();
        const p = params || {};
        const rewards = Array.isArray(p.rewards) ? p.rewards : [];
        if (!rewards.length)
            return;
        const allRewards = Array.isArray(p.totalRewards) && p.totalRewards.length ? p.totalRewards : rewards;
        const count = Math.max(1, Number(p.count) || allRewards.length);
        gs.totalCount = Math.max(count, allRewards.length);
        gs.count = count;
        gs.poolKey = p.poolKey || 'normal';
        gs.selectedPool = gs.poolKey;
        if (p.manufacturerId)
            gs.selectedManufacturer = p.manufacturerId;
        gs.manufacturerId = p.manufacturerId || null;
        gs.poolLabel = poolLabelFor(gs.poolKey, gs.manufacturerId);
        gs.isRare = gs.poolKey === 'rare' || gs.poolKey === 'pickup';
        gs.bannerKey = bannerKeyFor(gs.poolKey, gs.manufacturerId);
        gs.results = allRewards.map((r, i) => toStageItem(r, i));
        let displayed = rewards.map((r, i) => toStageItem(r, i));
        if (gs.totalCount > 10) {
            displayed = displayed.slice().sort((a, b) => (RARITIES[b.rarity] ? RARITIES[b.rarity].rank : 0) - (RARITIES[a.rarity] ? RARITIES[a.rarity].rank : 0)).slice(0, 10);
        }
        gs.displayedCrates = displayed;
        gs.isAnimating = true;
        gs.soundEnabled = (typeof SoundEngine !== 'undefined' && SoundEngine && typeof SoundEngine.enabled === 'boolean') ? SoundEngine.enabled : true;
        const overlay = document.getElementById('gacha-stage-overlay');
        if (overlay) {
            overlay.classList.remove('hidden');
            overlay.classList.add('flex');
        }
        const poolLabelEl = document.getElementById('gst-pool-label');
        if (poolLabelEl)
            poolLabelEl.textContent = `${gs.poolLabel} • ${gs.totalCount}連`;
        syncControls();
        const rareFlare = document.getElementById('rare-flare-layer');
        if (rareFlare)
            rareFlare.classList.toggle('hidden', !gs.isRare);
        ['crate-stage', 'results-modal', 'rates-modal', 'vfx-flash-layer', 'red-alert-layer', 'aircraft-banner-badge', 'btn-skip-anim'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.classList.add('hidden');
                el.classList.remove('flex');
            }
        });
        const aircraft = getAircraftVisual(gs.isRare ? Math.max(11, count) : Math.min(count, 10), gs.isRare, gs.bannerKey);
        const sprite = document.getElementById('aircraft-sprite');
        const badge = document.getElementById('aircraft-banner-badge');
        const downwash = document.getElementById('downwash-container');
        const stageRoot = document.getElementById('stage-root');
        const alertLayer = document.getElementById('red-alert-layer');
        const skipBtn = document.getElementById('btn-skip-anim');
        if (badge) {
            badge.textContent = aircraft.label;
            badge.classList.remove('hidden');
        }
        if (skipBtn)
            skipBtn.classList.remove('hidden');
        if (alertLayer) {
            alertLayer.classList.remove('hidden');
            alertLayer.classList.add('red-alert-active');
        }
        if (sprite) {
            sprite.innerHTML = aircraft.svg;
            sprite.classList.remove('hidden', 'aircraft-fly-anim');
            void sprite.offsetWidth;
            sprite.classList.add('aircraft-fly-anim');
        }
        if (downwash) {
            downwash.innerHTML = `
                <div class="drop-spotlight"></div>
                <div class="dust-cloud" style="width:${aircraft.ringSize * 1.15}px;height:${aircraft.ringSize * 1.15}px;"></div>
                <div class="downwash-ring" style="width:${aircraft.ringSize}px;height:${aircraft.ringSize}px;border-color:${aircraft.ringColor};"></div>
                <div class="downwash-ring" style="width:${aircraft.ringSize * 0.85}px;height:${aircraft.ringSize * 0.85}px;border-color:${aircraft.ringColor};animation-delay:0.4s;"></div>
            `;
        }
        playSound('inbound');
        gs.timers.push(setTimeout(() => playSound('alarm'), 250));
        gs.timers.push(setTimeout(() => playSound('alarm'), 1550));
        gs.timers.push(setTimeout(() => {
            playSound('drop');
            if (stageRoot) {
                stageRoot.classList.remove('shake-light', 'shake-heavy');
                void stageRoot.offsetWidth;
                stageRoot.classList.add(aircraft.heavyShake ? 'shake-heavy' : 'shake-light');
            }
        }, 1750));
        gs.timers.push(setTimeout(() => { finishAnimation(); }, 3150));
    }
    if (document.body)
        ensureDom();
    else
        window.addEventListener('DOMContentLoaded', ensureDom);
    return { play, open, close: closeStage, skipAnimation, toStageItem, syncControls };
})();
