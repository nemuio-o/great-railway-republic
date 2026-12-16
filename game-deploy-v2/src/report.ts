// ==========================================================
// プレイ情報の収集（サポート・不具合調査用）
// ==========================================================
// 「プレステージできない」等の報告を受けたとき、状態を推測せずに
// 事実を集めるためのスナップショット。セーブには最小限だけ残し、
// 詳細は必要なときに書き出す。

// プレイ時間の計測。タブが非表示の間は数えない（実プレイ時間にする）。
const PLAY_TIME_KEY = 'great_railway_republic_playtime_v1';
let playTimeMs = 0;
let playTimeTickAt = 0;
let playTimeTicker = null;

function loadPlayTime() {
    try {
        const raw = localStorage.getItem(PLAY_TIME_KEY);
        const n = Number(raw);
        playTimeMs = Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
        playTimeMs = 0;
    }
    playTimeTickAt = Date.now();
}

function flushPlayTime() {
    if (!playTimeTickAt) return;
    const now = Date.now();
    const delta = now - playTimeTickAt;
    playTimeTickAt = now;
    // タブが見えていない間は加算しない。
    if (document.visibilityState === 'hidden') return;
    // 異常に大きい差分（スリープ復帰など）は上限を切る。
    if (delta > 0 && delta < 60000) playTimeMs += delta;
    try {
        localStorage.setItem(PLAY_TIME_KEY, String(Math.round(playTimeMs)));
    } catch (e) {}
}

function startPlayTimeTracking() {
    loadPlayTime();
    if (playTimeTicker) clearInterval(playTimeTicker);
    playTimeTicker = setInterval(flushPlayTime, 5000);
    document.addEventListener('visibilitychange', flushPlayTime);
    window.addEventListener('pagehide', flushPlayTime);
}

function getPlayTimeMs() {
    flushPlayTime();
    return playTimeMs;
}

function formatPlayTime(ms) {
    const total = Math.floor(Math.max(0, ms) / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}時間${m}分`;
    if (m > 0) return `${m}分${s}秒`;
    return `${s}秒`;
}

// ---- 現在の戦闘状態（残りHP） ----------------------------------------
// 出現中の敵を種類ごとにまとめ、残HPの合計と最大を出す。
// 「どこで詰まっているか」を数字で見るための情報。
function collectBattleSnapshot() {
    const byType: Record<string, any> = {};
    (enemies || []).forEach(e => {
        if (!e || e.hp <= 0) return;
        const key = e.id || 'unknown';
        if (!byType[key]) {
            byType[key] = {
                id: key,
                name: e.name || key,
                attr: e.attr || null,
                isBoss: !!e.isBoss,
                count: 0,
                hp: 0,
                maxHp: 0,
                minHpPct: 100
            };
        }
        const row = byType[key];
        row.count += 1;
        row.hp += e.hp;
        row.maxHp += e.maxHp || 0;
        const pct = e.maxHp > 0 ? (e.hp / e.maxHp) * 100 : 0;
        row.minHpPct = Math.min(row.minHpPct, pct);
    });

    return Object.values(byType).map(row => ({
        ...row,
        hp: Math.round(row.hp),
        maxHp: Math.round(row.maxHp),
        minHpPct: Math.round(row.minHpPct * 10) / 10
    }));
}

// ---- 全レベル情報 ----------------------------------------------------
function collectLevels() {
    const weaponLevels: Record<string, any> = {};
    Object.keys(WEAPONS).forEach(id => {
        if (isRailgunWeapon(id)) return;
        const best = typeof getBestWeaponInstance === 'function' ? getBestWeaponInstance(id) : null;
        weaponLevels[id] = {
            name: WEAPONS[id].name,
            instanceLevel: best ? best.level : null,
            rarity: best ? best.rarity : null,
            plus: best ? best.plus : null,
            legacyLevel: state.weaponLevels[id] || 1
        };
    });

    const sephirahLevels: Record<string, any> = {};
    Object.keys(state.sephirahLevels || {}).forEach(id => {
        sephirahLevels[id] = state.sephirahLevels[id];
    });

    const skillLevels: Record<string, any> = {};
    (typeof TACTICAL_SKILLS !== 'undefined' ? TACTICAL_SKILLS : []).forEach(sk => {
        skillLevels[sk.id] = {
            name: sk.name,
            level: getSkillLevel(sk.id),
            selected: isTacticSelected(sk.id)
        };
    });

    const escortLevels: Record<string, any> = {};
    Object.keys(state.escortLevels || {}).forEach(id => {
        escortLevels[id] = {
            name: (ENEMY_TYPES[id] && ENEMY_TYPES[id].name) || id,
            level: state.escortLevels[id],
            equipped: (state.equippedEscorts || []).includes(id),
            dups: (state.escortDuplicateCounts || {})[id] || 0
        };
    });

    const relicLevels: Record<string, any> = {};
    Object.keys(state.relics || {}).forEach(id => {
        const lv = Number(state.relics[id]) || 0;
        if (lv > 0) relicLevels[id] = lv;
    });

    return {
        armorLevel: state.armorLevel,
        weaponLevels,
        sephirahLevels,
        skillLevels,
        escortLevels,
        prestigeTree: { ...(state.prestigeUpgrades || {}) },
        relicLevels
    };
}

// ---- プレステージ診断 ------------------------------------------------
// 「なぜ押せないのか」を1か所にまとめる。原因の切り分けはここを見る。
function diagnosePrestige() {
    const req = getPrestigeRequirement();
    const gain = calcPrestigeGainShards();
    const canPrestige = canPrestigeNow();
    const tabUnlocked = typeof isTabUnlocked === 'function' ? isTabUnlocked('prestige') : null;

    let blockedBy = 'none';
    if (!tabUnlocked) blockedBy = 'tab_locked';
    else if (!canPrestige) blockedBy = 'requirement';
    else if (gain <= 0) blockedBy = 'no_shards';

    return {
        tabUnlocked,
        canPrestige,
        gain,
        blockedBy,
        requirement: req,
        prestigeCount: state.prestigeCount || 0,
        rawScore: calcPrestigeRawScore(),
        maxReachedStages: { ...(state.maxReachedStages || {}) },
        clearedFactions: [...(state.clearedFactions || [])],
        runClearedFactions: [...(state.runClearedFactions || [])]
    };
}

// ---- 端末ID（匿名） --------------------------------------------------
// 同じ人の推移を見るためだけの乱数。個人情報は含めない。
const INSTALL_ID_KEY = 'great_railway_republic_install_id_v1';
const REPORT_SEQ_KEY = 'great_railway_republic_report_seq_v1';

function getInstallId() {
    try {
        let id = localStorage.getItem(INSTALL_ID_KEY);
        if (id && /^[a-z0-9-]{8,64}$/i.test(id)) return id;
        const buf = new Uint8Array(16);
        (window.crypto || window.msCrypto).getRandomValues(buf);
        id = [...buf].map(b => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(INSTALL_ID_KEY, id);
        return id;
    } catch (e) {
        // localStorage が使えない環境ではセッション内だけのIDにする。
        if (!window.__fallbackInstallId) {
            window.__fallbackInstallId = `sess-${Math.random().toString(36).slice(2, 12)}`;
        }
        return window.__fallbackInstallId;
    }
}

function nextReportSeq() {
    try {
        const n = Number(localStorage.getItem(REPORT_SEQ_KEY)) || 0;
        const next = n + 1;
        localStorage.setItem(REPORT_SEQ_KEY, String(next));
        return next;
    } catch (e) {
        window.__fallbackSeq = (window.__fallbackSeq || 0) + 1;
        return window.__fallbackSeq;
    }
}

// 送信用のペイロード。テーブル定義に合わせて平らにしておく。
function buildReportPayload() {
    const r = collectPlayerReport();

    const levels = [];
    Object.entries(r.levels.weaponLevels as Record<string, any>).forEach(([id, w]) => {
        levels.push({
            category: 'weapon',
            itemId: id,
            itemName: w.name,
            level: w.instanceLevel != null ? w.instanceLevel : w.legacyLevel,
            rarity: w.rarity,
            plus: w.plus,
            equipped: 0
        });
    });
    Object.entries(r.levels.sephirahLevels).forEach(([id, lv]) => {
        levels.push({ category: 'sephirah', itemId: id, itemName: id, level: lv });
    });
    Object.entries(r.levels.skillLevels as Record<string, any>).forEach(([id, s]) => {
        levels.push({
            category: 'tactic', itemId: id, itemName: s.name,
            level: s.level, equipped: s.selected ? 1 : 0
        });
    });
    Object.entries(r.levels.escortLevels as Record<string, any>).forEach(([id, e]) => {
        levels.push({
            category: 'escort', itemId: id, itemName: e.name,
            level: e.level, equipped: e.equipped ? 1 : 0, extra: { dups: e.dups }
        });
    });
    levels.push({ category: 'armor', itemId: 'armor', itemName: '装甲', level: r.levels.armorLevel });
    Object.entries(r.levels.prestigeTree || {}).forEach(([id, lv]) => {
        levels.push({ category: 'tree', itemId: id, itemName: id, level: lv });
    });
    Object.entries(r.levels.relicLevels || {}).forEach(([id, lv]) => {
        const item = (typeof COLLECTIBLES !== 'undefined' ? COLLECTIBLES : []).find(c => c.id === id);
        levels.push({ category: 'relic', itemId: id, itemName: item ? item.name : id, level: lv });
    });

    return {
        installId: getInstallId(),
        reportSeq: nextReportSeq(),
        build: (r.build || '').replace(/^build\s*/, '').trim() || null,
        gameVersion: '1',
        playTimeMs: r.playTimeMs,
        prestigeCount: r.prestigeCount,
        sephirothShards: r.sephirothShards,
        gold: r.gold,
        hp: r.hp,
        maxHp: r.maxHp,
        hpPct: r.hpPct,
        waveElapsedMs: r.waveElapsedMs,
        totalDefeats: r.totalDefeats,
        damageTakenTotal: r.damageTakenTotal,
        fleetDps: r.fleetDps,
        factionId: r.lastStage.factionId,
        factionName: r.lastStage.factionName,
        stage: r.lastStage.stage,
        maxReached: r.lastStage.maxReached,
        battle: {
            inWave: r.battle.inWave,
            waveQueueRemaining: r.battle.waveQueueRemaining,
            enemiesAlive: r.battle.enemiesAlive,
            byType: r.battle.byType.map(e => ({
                id: e.id, name: e.name, attr: e.attr, isBoss: e.isBoss,
                count: e.count, hp: e.hp, maxHp: e.maxHp, minHpPct: e.minHpPct
            }))
        },
        prestige: {
            tabUnlocked: r.prestige.tabUnlocked,
            canPrestige: r.prestige.canPrestige,
            gain: r.prestige.gain,
            blockedBy: r.prestige.blockedBy,
            rawScore: r.prestige.rawScore
        },
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
        userAgent: navigator.userAgent,
        isStandalone: window.matchMedia('(display-mode: standalone)').matches ? 1 : 0,
        gameSpeed: r.mods.gameSpeed,
        autoMarch: r.mods.autoMarch,
        weather: r.mods.weather,
        levels
    };
}

// 送信間隔の下限（1時間）。自動送信はこの間隔を空ける。
const REPORT_MIN_INTERVAL_MS = 60 * 60 * 1000;

function getLastReportAt() {
    return Math.max(0, Number(state && state.lastReportAt) || 0);
}

function shouldAutoSendReport() {
    return Date.now() - getLastReportAt() >= REPORT_MIN_INTERVAL_MS;
}

// 送信成功時刻をセーブデータ（state）に記録する。次回起動でも引き継ぐ。
function markReportSent() {
    if (!state) return;
    state.lastReportAt = Date.now();
    if (typeof saveGame === 'function') {
        try { saveGame(true); } catch (e) {}
    }
}

// 自動送信。失敗してもゲームには影響させない。
let reportSendQueue: Promise<any> = Promise.resolve();

function sendPlayerReport(options: any = {}) {
    const { silent = false, manual = false } = options;

    // 自動送信は直近1時間以内ならスキップ（手動送信は常に送る）。
    if (!manual && !shouldAutoSendReport()) {
        return Promise.resolve(false);
    }

    // 計測なので、多重送信は直列化して順に流す。
    reportSendQueue = reportSendQueue.then(async () => {
        try {
            const payload = buildReportPayload();
            const res = await fetch('/api/report', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(payload),
                keepalive: true
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            markReportSent();
            if (!silent) showToast('📡 プレイ情報を送信しました');
            return true;
        } catch (e) {
            if (!silent) showToast('送信できませんでした（オフラインの可能性）');
            return false;
        }
    });

    // 手動送信のときだけ、押した手応えを返す。
    return manual ? reportSendQueue : Promise.resolve(true);
}

// 起動時・プレステージ後・一定時間ごとに「前回送信から1時間以上」なら静かに送る。
function startReportHeartbeat() {
    const trySend = () => { if (shouldAutoSendReport()) sendPlayerReport({ silent: true }); };
    // 起動直後は読み込みが落ち着いてから。
    setTimeout(trySend, 8000);
    // 1分ごとにチェック（実際に送るのは前回送信から1時間以上経過したときだけ）。
    setInterval(trySend, 60 * 1000);
    // 離脱時も1時間以上経っていれば送る（keepalive なので送信が完了しやすい）。
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') trySend();
    });
}

// ---- 収集本体 --------------------------------------------------------
function collectPlayerReport() {
    const faction = typeof getCurrentFaction === 'function' ? getCurrentFaction() : null;
    return {
        generatedAt: new Date().toISOString(),
        build: (document.getElementById('ui-build-id') || {}).textContent || null,
        playTimeMs: getPlayTimeMs(),
        playTimeText: formatPlayTime(getPlayTimeMs()),
        prestigeCount: state.prestigeCount || 0,
        sephirothShards: state.sephirothShards || 0,
        gold: state.gold,
        // 生存性・攻撃圧力の計測用。
        hp: state.hp,
        maxHp: state.maxHp,
        hpPct: state.maxHp > 0 ? (state.hp / state.maxHp) * 100 : 0,
        waveElapsedMs: (state.inWave && state.waveStartedAt) ? Math.max(0, Date.now() - state.waveStartedAt) : 0,
        totalDefeats: state.totalDefeats || 0,
        damageTakenTotal: state.totalDamageTaken || 0,
        fleetDps: (typeof getLoadoutSummary === 'function' ? getLoadoutSummary().totalDps : 0),
        currentFaction: faction
            ? { id: faction.id, name: faction.name, stage: state.stage }
            : null,
        lastStage: {
            factionId: faction ? faction.id : null,
            factionName: faction ? faction.name : null,
            stage: state.stage,
            maxReached: faction ? (state.maxReachedStages[faction.id] || 1) : null
        },
        battle: {
            inWave: !!state.inWave,
            waveQueueRemaining: (waveSpawnQueue || []).length,
            enemiesAlive: (enemies || []).filter(e => e.hp > 0).length,
            byType: collectBattleSnapshot()
        },
        tickets: { ...(state.gachaTickets || {}) },
        prestige: diagnosePrestige(),
        levels: collectLevels(),
        mods: {
            gameSpeed: state.gameSpeed,
            autoMarch: !!state.autoMarch,
            weather: state.weather,
            activeTab: state.activeTab
        }
    };
}

// ---- 出力 ------------------------------------------------------------
// 表示用の本文（貼り付けやすいテキスト）と JSON の両方を用意する。
function buildPlayerReportText(report) {
    const r = report || collectPlayerReport();
    const lines = [];
    const push = (label, value) => lines.push(`${label}: ${value}`);

    lines.push('=== 大鉄道共和国 プレイ情報 ===');
    push('生成', r.generatedAt);
    push('ビルド', r.build || '不明');
    push('プレイ時間', r.playTimeText);
    push('転生回数', r.prestigeCount);
    push('所持欠片', r.sephirothShards);
    push('資金', r.gold);
    lines.push('');

    lines.push('--- プレステージ診断 ---');
    push('タブ解放', r.prestige.tabUnlocked);
    push('条件達成', r.prestige.canPrestige);
    push('獲得欠片', r.prestige.gain);
    push('停止理由', r.prestige.blockedBy);
    push('進行スコア', r.prestige.rawScore);
    push('条件戦線', `${r.prestige.requirement.factionName} ST.${r.prestige.requirement.requiredStage} / 到達 ${r.prestige.requirement.reached}`);
    lines.push('');

    lines.push('--- 最終到達 ---');
    push('戦線', r.lastStage.factionName);
    push('ステージ', r.lastStage.stage);
    push('最大到達', r.lastStage.maxReached);
    push('進軍中', r.battle.inWave);
    push('残りウェーブ', r.battle.waveQueueRemaining);
    push('出現中', r.battle.enemiesAlive);
    if (r.battle.byType.length) {
        lines.push('  [出現中の敵（種類別・残HP）]');
        r.battle.byType.forEach(e => {
            lines.push(`   ${e.name}${e.isBoss ? '（ボス）' : ''} ×${e.count}  残HP ${e.hp} / ${e.maxHp} (最小 ${e.minHpPct}%)`);
        });
    }
    lines.push('');

    lines.push('--- レベル ---');
    push('装甲', r.levels.armorLevel);
    Object.entries(r.levels.weaponLevels as Record<string, any>).forEach(([id, w]) => {
        const lv = w.instanceLevel != null ? `${w.rarity} +${w.plus} Lv.${w.instanceLevel}` : `Lv.${w.legacyLevel}`;
        lines.push(`  武装 ${w.name}: ${lv}`);
    });
    Object.entries(r.levels.sephirahLevels).forEach(([id, lv]) => {
        lines.push(`  セフィラ ${id}: Lv.${lv}`);
    });
    Object.entries(r.levels.skillLevels as Record<string, any>).forEach(([id, s]) => {
        lines.push(`  戦術 ${s.name}: Lv.${s.level}${s.selected ? '（選択中）' : ''}`);
    });
    Object.entries(r.levels.escortLevels as Record<string, any>).forEach(([id, e]) => {
        lines.push(`  鹵獲 ${e.name}: Lv.${e.level}${e.equipped ? '（配備中）' : ''} 凸${e.dups}`);
    });
    lines.push('');

    lines.push('--- その他 ---');
    push('速度', `${r.mods.gameSpeed}x`);
    push('オート進軍', r.mods.autoMarch);
    push('天候', r.mods.weather);
    push('チケット', `通常${r.tickets.normal || 0} / レア${r.tickets.rare || 0}`);

    return lines.join('\n');
}

// クリップボードへコピー（失敗したら選択状態にして手動コピーできるようにする）。
async function copyPlayerReport() {
    const report = collectPlayerReport();
    const text = buildPlayerReportText(report);
    try {
        await navigator.clipboard.writeText(text);
        showToast('📋 プレイ情報をコピーしました');
        return true;
    } catch (e) {
        const area = document.getElementById('player-report-text');
        if (area) {
            area.value = text;
            area.select();
            showToast('コピーできませんでした。表示されたテキストを長押しでコピーしてください');
        }
        return false;
    }
}

// JSON をファイルとして保存する。
function downloadPlayerReport() {
    const report = collectPlayerReport();
    const text = buildPlayerReportText(report);
    const payload = `${text}\n\n--- JSON ---\n${JSON.stringify(report, null, 2)}`;
    try {
        const blob = new Blob([payload], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `player-report-${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('📥 プレイ情報を保存しました');
    } catch (e) {
        showToast('保存に失敗しました');
    }
}

function openPlayerReportModal() {
    const modal = document.getElementById('player-report-modal');
    const area = document.getElementById('player-report-text');
    if (!modal || !area) return;
    area.value = buildPlayerReportText(collectPlayerReport());
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closePlayerReportModal() {
    const modal = document.getElementById('player-report-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

// モーダルから手動送信。結果をその場で出す。
async function sendPlayerReportFromModal() {
    const btn = document.getElementById('btn-send-report');
    if (btn) { btn.disabled = true; btn.textContent = '送信中…'; }
    const ok = await sendPlayerReport({ manual: true });
    if (btn) {
        btn.disabled = false;
        btn.textContent = ok ? '送信済み ✓' : '📡 送信';
    }
    const area = document.getElementById('player-report-text');
    if (area) area.value = buildPlayerReportText(collectPlayerReport());
}
