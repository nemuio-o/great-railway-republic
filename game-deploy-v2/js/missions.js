// ==========================================================
// 任務（ミニゲーム）
// ==========================================================
// 図鑑の隣にある任務タブからミニゲームを起動し、クリア結果を受け取って
// ガチャチケットを配る。ミニゲーム自体は minigames/ 配下の単体HTMLで、
// 親とは postMessage だけでやり取りする。
const NIGHT_WATCH_URL = 'minigames/night-watch/index.html';
const AIN_SOPH_NET_URL = 'minigames/ain-soph-net/index.html';
const GUN_TURRET_URL = 'minigames/gun-turret/index.html';
const AIN_SOPH_AUR_URL = 'minigames/ain-soph-aur/index.html';
// 第4銃座防衛戦（WAVE耐久＋スコア）。
// 他ミニゲームと同水準：初回は通常50、以降は毎回通常10、WAVE10初到達でレア100。
const GUN_TURRET_REWARD = {
    goalWave: 5,
    clearNormal: 10,
    firstClearNormal: 50,
    milestoneWave: 10,
    milestoneRare: 100
};
// 入国審査局（AIN SOPH AUR）。全10日の勤務完遂でクリア。
// 他ミニゲームと同水準：初回は通常50、以降は毎回通常10。正答率95%以上（RANK S）の初回はレア100。
const AIN_SOPH_AUR_REWARD = {
    clearNormal: 10,
    firstClearNormal: 50,
    milestoneAccuracy: 95,
    milestoneRare: 100
};
// 報酬。依頼の指定どおり。
// - 手動（非オート）クリア: 通常チケット 10枚
// - 初クリア: 50枚
// - DAY 5 / DAY 10 の初クリア: レアチケット 100枚
const NIGHT_WATCH_REWARD = {
    clearNormal: 10,
    firstClearNormal: 50,
    milestoneRare: 100,
    milestoneDays: [5, 10]
};
// 駅員端末（AIN SOPH NET）の報酬。
// 難易度が4段階あるので、高難度の初クリアにはレアを出す。
const AIN_SOPH_NET_REWARD = {
    clearNormal: 10,
    firstClearNormal: 50,
    rareOnDifficulties: ['hard', 'nightmare'],
    rareFirstClear: 100
};
function getNightWatchProgress() {
    if (!state.nightWatch || typeof state.nightWatch !== 'object') {
        state.nightWatch = { clearedDays: [], rewardedFirst: [], log: [] };
    }
    const p = state.nightWatch;
    if (!Array.isArray(p.clearedDays))
        p.clearedDays = [];
    if (!Array.isArray(p.rewardedFirst))
        p.rewardedFirst = [];
    if (!Array.isArray(p.log))
        p.log = [];
    return p;
}
function getAinSophNetProgress() {
    if (!state.ainSophNet || typeof state.ainSophNet !== 'object') {
        state.ainSophNet = { cleared: [], rewardedFirst: [], log: [] };
    }
    const p = state.ainSophNet;
    if (!Array.isArray(p.cleared))
        p.cleared = [];
    if (!Array.isArray(p.rewardedFirst))
        p.rewardedFirst = [];
    if (!Array.isArray(p.log))
        p.log = [];
    return p;
}
function getGunTurretProgress() {
    if (!state.gunTurret || typeof state.gunTurret !== 'object') {
        state.gunTurret = { cleared: false, milestoneRewarded: false, bestScore: 0, bestWave: 0, log: [] };
    }
    const p = state.gunTurret;
    if (typeof p.cleared !== 'boolean')
        p.cleared = false;
    if (typeof p.milestoneRewarded !== 'boolean')
        p.milestoneRewarded = false;
    if (!Number.isFinite(Number(p.bestScore)))
        p.bestScore = 0;
    if (!Number.isFinite(Number(p.bestWave)))
        p.bestWave = 0;
    if (!Array.isArray(p.log))
        p.log = [];
    return p;
}
function getAinSophAurProgress() {
    if (!state.ainSophAur || typeof state.ainSophAur !== 'object') {
        state.ainSophAur = { cleared: false, milestoneRewarded: false, bestScore: 0, bestAccuracy: 0, log: [] };
    }
    const p = state.ainSophAur;
    if (typeof p.cleared !== 'boolean')
        p.cleared = false;
    if (typeof p.milestoneRewarded !== 'boolean')
        p.milestoneRewarded = false;
    if (!Number.isFinite(Number(p.bestScore)))
        p.bestScore = 0;
    if (!Number.isFinite(Number(p.bestAccuracy)))
        p.bestAccuracy = 0;
    if (!Array.isArray(p.log))
        p.log = [];
    return p;
}
// どのミニゲームも同じ入れ物（オーバーレイ）を使い回す。
let activeMinigameId = null;
function openMinigame(id, url, title, accent) {
    const overlay = document.getElementById('night-watch-overlay');
    const frame = document.getElementById('night-watch-frame');
    if (!overlay || !frame)
        return;
    SoundEngine.init();
    SoundEngine.playUI('click');
    activeMinigameId = id;
    const titleEl = document.getElementById('minigame-title');
    if (titleEl) {
        titleEl.textContent = title;
        titleEl.className = 'font-bold';
        titleEl.style.color = accent || '';
    }
    // 毎回リロードして前回の状態を持ち越さない（ゲーム側のセーブは別キー）。
    frame.src = `${url}?t=${Date.now()}`;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    // ミニゲーム中も列車は稼ぎ続ける（オート進軍を維持）。
    startBackgroundFarming();
}
function closeMinigame() {
    const overlay = document.getElementById('night-watch-overlay');
    const frame = document.getElementById('night-watch-frame');
    if (overlay) {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex');
    }
    // 中断時は音を止める（ミニゲーム側のBGMが残らないように）。
    if (frame)
        frame.src = 'about:blank';
    activeMinigameId = null;
    stopBackgroundFarming();
    if (typeof saveGame === 'function')
        saveGame(true);
    renderMissionTab();
}
function openNightWatch() {
    openMinigame('night-watch', NIGHT_WATCH_URL, 'NIGHT WATCH', '#fda4af');
}
function openAinSophNet() {
    openMinigame('ain-soph-net', AIN_SOPH_NET_URL, 'AIN SOPH NET', '#67e8f9');
}
function openGunTurret() {
    openMinigame('gun-turret', GUN_TURRET_URL, 'GUN TURRET // 第4銃座防衛戦', '#fbbf24');
}
function openAinSophAur() {
    openMinigame('ain-soph-aur', AIN_SOPH_AUR_URL, 'AIN SOPH AUR // 入国審査局', '#d4af37');
}
// 旧名の互換（HTML 側に closeNightWatch が残っていても動くように）。
function closeNightWatch() {
    closeMinigame();
}
// ミニゲームからのクリア通知を受け取る。
window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data.type !== 'string')
        return;
    // 同一オリジンの iframe からのみ受け付ける。
    if (event.origin !== window.location.origin && event.origin !== 'null')
        return;
    if (data.type === 'night-watch-clear') {
        handleNightWatchClear(Number(data.day) || 0, !!data.auto);
    }
    else if (data.type === 'ain-soph-net-clear') {
        handleAinSophNetClear(data);
    }
    else if (data.type === 'gun-turret-over') {
        handleGunTurretOver(data);
    }
    else if (data.type === 'ain-soph-aur-over') {
        handleAinSophAurOver(data);
    }
});
function handleNightWatchClear(day, wasAuto) {
    if (!day || day < 1)
        return;
    const progress = getNightWatchProgress();
    const isFirstClear = !progress.rewardedFirst.includes(day);
    if (!progress.clearedDays.includes(day))
        progress.clearedDays.push(day);
    progress.clearedDays.sort((a, b) => a - b);
    // オート監視AIでのクリアは報酬対象外。記録だけ残す。
    if (wasAuto) {
        progress.log.unshift({
            day,
            at: Date.now(),
            normal: 0,
            rare: 0,
            auto: true,
            note: '自動監視AIのため報酬なし'
        });
        progress.log = progress.log.slice(0, 20);
        saveGame(true);
        renderMissionTab();
        showToast(`🌙 DAY ${day} クリア（自動監視AI）— 報酬対象外`);
        return;
    }
    let normal = NIGHT_WATCH_REWARD.clearNormal;
    let rare = 0;
    if (isFirstClear) {
        if (NIGHT_WATCH_REWARD.milestoneDays.includes(day)) {
            // 5日目・10日目の初クリアはレアチケット。
            rare = NIGHT_WATCH_REWARD.milestoneRare;
            normal = NIGHT_WATCH_REWARD.firstClearNormal;
        }
        else {
            normal = NIGHT_WATCH_REWARD.firstClearNormal;
        }
        progress.rewardedFirst.push(day);
    }
    if (!state.gachaTickets || typeof state.gachaTickets !== 'object') {
        state.gachaTickets = { normal: 0, rare: 0 };
    }
    state.gachaTickets.normal = toNonNegativeInt(state.gachaTickets.normal) + normal;
    state.gachaTickets.rare = toNonNegativeInt(state.gachaTickets.rare) + rare;
    progress.log.unshift({ day, at: Date.now(), normal, rare, auto: false });
    progress.log = progress.log.slice(0, 20);
    SoundEngine.playUI('upgrade');
    const parts = [`通常×${normal}`];
    if (rare > 0)
        parts.push(`レア×${rare}`);
    showToast(`🌙 DAY ${day} 警備完了！ 🎟 ${parts.join(' / ')}`);
    updateHeaderUI();
    saveGame(true);
    renderMissionTab();
}
// 駅員端末（AIN SOPH NET）のクリア処理。
// 難易度ごとに初クリアを管理し、高難度の初クリアはレアを出す。
function handleAinSophNetClear(payload) {
    const difficulty = (payload && typeof payload.difficulty === 'string') ? payload.difficulty : 'normal';
    const progress = getAinSophNetProgress();
    const isFirstClear = !progress.rewardedFirst.includes(difficulty);
    if (!progress.cleared.includes(difficulty))
        progress.cleared.push(difficulty);
    let normal = AIN_SOPH_NET_REWARD.clearNormal;
    let rare = 0;
    if (isFirstClear) {
        normal = AIN_SOPH_NET_REWARD.firstClearNormal;
        if (AIN_SOPH_NET_REWARD.rareOnDifficulties.includes(difficulty)) {
            rare = AIN_SOPH_NET_REWARD.rareFirstClear;
        }
        progress.rewardedFirst.push(difficulty);
    }
    if (!state.gachaTickets || typeof state.gachaTickets !== 'object') {
        state.gachaTickets = { normal: 0, rare: 0 };
    }
    state.gachaTickets.normal = toNonNegativeInt(state.gachaTickets.normal) + normal;
    state.gachaTickets.rare = toNonNegativeInt(state.gachaTickets.rare) + rare;
    progress.log.unshift({ difficulty, at: Date.now(), normal, rare });
    progress.log = progress.log.slice(0, 20);
    SoundEngine.playUI('upgrade');
    const parts = [`通常×${normal}`];
    if (rare > 0)
        parts.push(`レア×${rare}`);
    showToast(`💻 端末アクセス完了（${difficulty}）🎟 ${parts.join(' / ')}`);
    updateHeaderUI();
    saveGame(true);
    renderMissionTab();
}
// 第4銃座防衛戦の終了通知。
// 他ミニゲームと同じく、目標WAVE到達ごとに報酬（初回は通常50、以降は毎回通常10）。
// WAVE10 の初到達だけレア100を追加。
function handleGunTurretOver(payload) {
    const score = Math.max(0, Math.floor(Number(payload && payload.score) || 0));
    const wave = Math.max(0, Math.floor(Number(payload && payload.wave) || 0));
    const progress = getGunTurretProgress();
    progress.bestScore = Math.max(Number(progress.bestScore) || 0, score);
    progress.bestWave = Math.max(Number(progress.bestWave) || 0, wave);
    let normal = 0;
    let rare = 0;
    if (wave >= GUN_TURRET_REWARD.goalWave) {
        if (!progress.cleared) {
            progress.cleared = true;
            normal = GUN_TURRET_REWARD.firstClearNormal;
        }
        else {
            normal = GUN_TURRET_REWARD.clearNormal;
        }
        if (wave >= GUN_TURRET_REWARD.milestoneWave && !progress.milestoneRewarded) {
            progress.milestoneRewarded = true;
            rare = GUN_TURRET_REWARD.milestoneRare;
        }
        if (!state.gachaTickets || typeof state.gachaTickets !== 'object') {
            state.gachaTickets = { normal: 0, rare: 0 };
        }
        state.gachaTickets.normal = toNonNegativeInt(state.gachaTickets.normal) + normal;
        state.gachaTickets.rare = toNonNegativeInt(state.gachaTickets.rare) + rare;
        SoundEngine.playUI('upgrade');
        const parts = [`通常×${normal}`];
        if (rare > 0)
            parts.push(`レア×${rare}`);
        showToast(`🔫 第4銃座 防衛完了（WAVE ${wave}）🎟 ${parts.join(' / ')}`);
    }
    else {
        showToast(`🔫 第4銃座 記録: WAVE ${wave} / SCORE ${score.toLocaleString()}（目標 WAVE ${GUN_TURRET_REWARD.goalWave} 未達）`);
    }
    progress.log.unshift({ at: Date.now(), score, wave, normal, rare });
    progress.log = progress.log.slice(0, 20);
    updateHeaderUI();
    saveGame(true);
    renderMissionTab();
}
// 入国審査局（AIN SOPH AUR）の終了通知。
// 全10日勤務を完遂（clear / ten-day）で報酬。罷免（gameover）は記録のみ。
function handleAinSophAurOver(payload) {
    const score = Math.max(0, Math.floor(Number(payload && payload.score) || 0));
    const accuracy = Math.max(0, Math.min(100, Math.floor(Number(payload && payload.accuracy) || 0)));
    const kind = String((payload && payload.kind) || '');
    const day = Math.max(0, Math.floor(Number(payload && payload.day) || 0));
    const processed = Math.max(0, Math.floor(Number(payload && payload.processed) || 0));
    const progress = getAinSophAurProgress();
    progress.bestScore = Math.max(Number(progress.bestScore) || 0, score);
    progress.bestAccuracy = Math.max(Number(progress.bestAccuracy) || 0, accuracy);
    const cleared = (kind === 'clear' || kind === 'ten-day');
    let normal = 0;
    let rare = 0;
    if (cleared) {
        if (!progress.cleared) {
            progress.cleared = true;
            normal = AIN_SOPH_AUR_REWARD.firstClearNormal;
        }
        else {
            normal = AIN_SOPH_AUR_REWARD.clearNormal;
        }
        if (accuracy >= AIN_SOPH_AUR_REWARD.milestoneAccuracy && !progress.milestoneRewarded) {
            progress.milestoneRewarded = true;
            rare = AIN_SOPH_AUR_REWARD.milestoneRare;
        }
        if (!state.gachaTickets || typeof state.gachaTickets !== 'object') {
            state.gachaTickets = { normal: 0, rare: 0 };
        }
        state.gachaTickets.normal = toNonNegativeInt(state.gachaTickets.normal) + normal;
        state.gachaTickets.rare = toNonNegativeInt(state.gachaTickets.rare) + rare;
        SoundEngine.playUI('upgrade');
        const parts = [`通常×${normal}`];
        if (rare > 0)
            parts.push(`レア×${rare}`);
        showToast(`🛂 入国審査 完遂（正答率${accuracy}%）🎟 ${parts.join(' / ')}`);
    }
    else {
        showToast(`🛂 入国審査 終了（${kind === 'gameover' ? '罷免' : '記録'}）SCORE ${score.toLocaleString()} / 正答率${accuracy}%（報酬なし）`);
    }
    progress.log.unshift({ at: Date.now(), kind, score, accuracy, day, processed, normal, rare });
    progress.log = progress.log.slice(0, 20);
    updateHeaderUI();
    saveGame(true);
    renderMissionTab();
}
// 任務タブの描画。カード部分は静的なので、数値だけ更新する。
function renderMissionTab() {
    const host = document.getElementById('mission-reward-log');
    if (!host)
        return;
    const progress = getNightWatchProgress();
    const netProgress = getAinSophNetProgress();
    const gunProgress = getGunTurretProgress();
    const aurProgress = getAinSophAurProgress();
    const countEl = document.getElementById('mission-cleared-count');
    if (countEl)
        countEl.textContent = String(progress.clearedDays.length);
    const netCountEl = document.getElementById('net-cleared-count');
    if (netCountEl)
        netCountEl.textContent = String(netProgress.cleared.length);
    const gunClearedEl = document.getElementById('gun-cleared-count');
    if (gunClearedEl)
        gunClearedEl.textContent = gunProgress.cleared ? '1' : '0';
    const gunBestWaveEl = document.getElementById('gun-best-wave');
    if (gunBestWaveEl)
        gunBestWaveEl.textContent = String(gunProgress.bestWave || 0);
    const gunBestScoreEl = document.getElementById('gun-best-score');
    if (gunBestScoreEl)
        gunBestScoreEl.textContent = Number(gunProgress.bestScore || 0).toLocaleString();
    const aurClearedEl = document.getElementById('aur-cleared-count');
    if (aurClearedEl)
        aurClearedEl.textContent = aurProgress.cleared ? '1' : '0';
    const aurBestScoreEl = document.getElementById('aur-best-score');
    if (aurBestScoreEl)
        aurBestScoreEl.textContent = Number(aurProgress.bestScore || 0).toLocaleString();
    const aurBestAccEl = document.getElementById('aur-best-accuracy');
    if (aurBestAccEl)
        aurBestAccEl.textContent = String(aurProgress.bestAccuracy || 0);
    // 2つの任務の履歴を新しい順にまとめて出す。
    const entries = [];
    progress.log.forEach(e => entries.push({
        at: e.at || 0,
        label: `DAY ${e.day}${e.auto ? '（自動AI）' : ''}`,
        normal: e.normal || 0,
        rare: e.rare || 0,
        note: e.note,
        muted: !!e.auto
    }));
    netProgress.log.forEach(e => entries.push({
        at: e.at || 0,
        label: `端末 ${e.difficulty}`,
        normal: e.normal || 0,
        rare: e.rare || 0,
        muted: false
    }));
    gunProgress.log.forEach(e => entries.push({
        at: e.at || 0,
        label: `銃座 WAVE ${e.wave} / SCORE ${Number(e.score || 0).toLocaleString()}`,
        normal: e.normal || 0,
        rare: e.rare || 0,
        note: '記録',
        muted: !(e.normal || e.rare)
    }));
    aurProgress.log.forEach(e => entries.push({
        at: e.at || 0,
        label: `審査 ${e.kind === 'gameover' ? '罷免' : '完遂'} SCORE ${Number(e.score || 0).toLocaleString()} / ${e.accuracy || 0}%`,
        normal: e.normal || 0,
        rare: e.rare || 0,
        note: '記録',
        muted: !(e.normal || e.rare)
    }));
    entries.sort((a, b) => b.at - a.at);
    if (!entries.length) {
        host.innerHTML = `<div class="bg-slate-900/60 border border-slate-700 rounded-lg p-3 text-[11px] text-slate-400 text-center">
            まだ任務実績がありません。いずれかの任務に入り、最初の夜を明けましょう。
        </div>`;
        return;
    }
    host.innerHTML = entries.slice(0, 20).map(entry => {
        const rewards = [];
        if (entry.normal > 0)
            rewards.push(`通常×${entry.normal}`);
        if (entry.rare > 0)
            rewards.push(`レア×${entry.rare}`);
        const rewardText = rewards.length ? rewards.join(' / ') : (entry.note || '報酬なし');
        const tone = entry.muted ? 'text-slate-400' : 'text-emerald-300';
        return `<div class="flex items-center justify-between gap-2 bg-slate-900/70 border border-slate-700 rounded px-2.5 py-1.5 text-[11px]">
            <span class="tech-font text-slate-300">${entry.label}</span>
            <span class="${tone} font-bold">${rewardText}</span>
        </div>`;
    }).join('');
}
// ==========================================================
// ミニゲーム中の背後稼働
// ==========================================================
// メインの gameLoop は requestAnimationFrame で回っているため、
// ミニゲームを開いてもシミュレーション自体は止まらない。
// ここでは「オート進軍が切れていたら入れる」「離脱時に戻す」だけを扱う。
let nightWatchResumeAuto = false;
function startBackgroundFarming() {
    // オートでないと背後で稼げないので、任務中は自動進軍を有効にする。
    if (typeof state.autoMarch !== 'undefined' && !state.autoMarch) {
        nightWatchResumeAuto = true;
        state.autoMarch = true;
        if (typeof syncPlaybackControlsUI === 'function')
            syncPlaybackControlsUI();
    }
    if (!state.inWave && typeof startWave === 'function') {
        // 進軍していなければ開始して、裏で金とチケットを拾わせる。
        try {
            startWave();
        }
        catch (e) { }
    }
}
function stopBackgroundFarming() {
    // 任務のために付けたオートだけを戻す（元からONなら触らない）。
    if (nightWatchResumeAuto) {
        state.autoMarch = false;
        nightWatchResumeAuto = false;
        if (typeof syncPlaybackControlsUI === 'function')
            syncPlaybackControlsUI();
    }
}
