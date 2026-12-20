const canvas = document.getElementById('battleCanvas');
const ctx = canvas.getContext('2d');
let enemies = [];
let projectiles = [];
let particles = [];
let floatingTexts = [];
let bossUltimateEffects = [];
let allyEscorts = [];
let waveSpawnQueue = [];
let wheelAngle = 0;
let bgScroll = 0;
// 進軍距離（m）。ステージ開始でリセットし、走行に応じて増える。
let marchMeters = 0;
// 1フレームあたりの進軍距離。1ステージ(1000m)をおよそ一分半で走破する想定。
const MARCH_METERS_PER_FRAME = 0.14;
// 敵を出現させる距離間隔（最大構成でもボス前に収まるよう 20m 間隔）
const ENEMY_SPAWN_INTERVAL_M = 20;
// 次に通常敵を出現させる距離（m）
let nextSpawnMeters = 0;
let screenShake = 0;
let cutinTimeout = null;
let grandBossCutinTimeout = null;
let enemyPreviewHideTimer = null;
let weatherParticles = [];
let stormSlipTimer = 0;
let lightningFlash = 0;
let lightningBolt = null;
function initWeatherParticles() {
    weatherParticles = [];
    for (let i = 0; i < 65; i++) {
        weatherParticles.push({
            x: Math.random() * 1200,
            y: Math.random() * 500,
            speed: 2 + Math.random() * 4,
            size: 1.5 + Math.random() * 2.5,
            phase: Math.random() * Math.PI * 2
        });
    }
}
function resizeCanvas() {
    if (!canvas || !canvas.parentElement)
        return;
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
}
window.addEventListener('resize', resizeCanvas);
function showToast(msg) {
    const box = document.getElementById('toast-box');
    if (!box)
        return;
    box.textContent = msg;
    box.classList.remove('opacity-0');
    box.classList.add('opacity-100');
    clearTimeout(box._timer);
    box._timer = setTimeout(() => {
        box.classList.remove('opacity-100');
        box.classList.add('opacity-0');
    }, 3000);
}
// 大ボス専用 特殊登場演出
function triggerGrandBossEntrance(bossTmpl, faction) {
    const overlay = document.getElementById('grand-boss-overlay');
    const card = document.getElementById('grand-boss-card');
    const tagEl = document.getElementById('grand-boss-faction-tag');
    const nameEl = document.getElementById('grand-boss-name');
    const ultNameEl = document.getElementById('grand-boss-ult-name');
    const quoteEl = document.getElementById('grand-boss-quote');
    const gCanvas = document.getElementById('grand-boss-canvas');
    if (!overlay || !card)
        return;
    const ult = GRAND_BOSS_ULTIMATES[bossTmpl.id];
    const cleanName = bossTmpl.name.replace(/【.*?】/, '');
    clearTimeout(grandBossCutinTimeout);
    if (tagEl)
        tagEl.textContent = `${faction.name} // STAGE ${state.stage}`;
    if (nameEl)
        nameEl.textContent = cleanName;
    if (ultNameEl)
        ultNameEl.textContent = ult ? ult.name : '超出力殲滅波動';
    if (quoteEl)
        quoteEl.textContent = ult ? ult.entranceQuote : `「${cleanName}、最終防衛ラインへ降臨する！」`;
    if (gCanvas) {
        const gCtx = gCanvas.getContext('2d');
        gCtx.clearRect(0, 0, gCanvas.width, gCanvas.height);
        gCtx.save();
        gCtx.translate(gCanvas.width * 0.52, gCanvas.height * 0.56);
        const sc = Math.min(1.05, 32 / (bossTmpl.radius || 44));
        gCtx.scale(sc, sc);
        drawEnemySprite(gCtx, bossTmpl, 0, 0, faction);
        gCtx.restore();
    }
    overlay.classList.remove('hidden');
    card.classList.remove('grand-boss-cutin-active');
    void card.offsetWidth;
    card.classList.add('grand-boss-cutin-active');
    if (!state.muteBossCutscene)
        SoundEngine.playGrandBossEntrance();
    screenShake = Math.max(screenShake, 18);
    grandBossCutinTimeout = setTimeout(() => {
        overlay.classList.add('hidden');
    }, 4600);
}
// カットイン演出
function triggerCutin({ tag, title, sub, speech, themeColor, isBoss = false, bossId = null, faction = null, durationMs = 4200 }) {
    const overlay = document.getElementById('cutin-overlay');
    const banner = document.getElementById('cutin-banner');
    const content = document.getElementById('cutin-content');
    const topStripe = document.getElementById('cutin-top-stripe');
    const bottomStripe = document.getElementById('cutin-bottom-stripe');
    const tagEl = document.getElementById('cutin-tag');
    const titleEl = document.getElementById('cutin-title');
    const subEl = document.getElementById('cutin-sub');
    const speechEl = document.getElementById('cutin-speech');
    const visualBox = document.getElementById('cutin-visual-box');
    const bossCanvas = document.getElementById('cutin-boss-canvas');
    if (!overlay || !banner)
        return;
    clearTimeout(cutinTimeout);
    tagEl.textContent = tag || 'SECTOR ENGAGED';
    titleEl.textContent = title || '';
    subEl.textContent = sub || '';
    if (speechEl) {
        if (speech) {
            speechEl.textContent = speech;
            speechEl.style.borderColor = isBoss ? '#ef4444' : (themeColor || '#f59e0b');
            speechEl.classList.remove('hidden');
        }
        else {
            speechEl.classList.add('hidden');
        }
    }
    const accent = isBoss ? '#ef4444' : (themeColor || '#f59e0b');
    banner.style.borderColor = accent;
    tagEl.style.color = isBoss ? '#fca5a5' : accent;
    if (isBoss) {
        topStripe.className = 'h-2.5 w-full warning-hazard-strip';
        bottomStripe.className = 'h-2.5 w-full warning-hazard-strip';
        topStripe.style.backgroundColor = '';
        bottomStripe.style.backgroundColor = '';
    }
    else {
        topStripe.className = 'h-2 w-full';
        bottomStripe.className = 'h-2 w-full';
        topStripe.style.backgroundColor = accent;
        bottomStripe.style.backgroundColor = accent;
    }
    if (bossId && ENEMY_TYPES[bossId] && bossCanvas) {
        visualBox.classList.remove('hidden');
        visualBox.style.borderColor = accent;
        const bCtx = bossCanvas.getContext('2d');
        bCtx.clearRect(0, 0, bossCanvas.width, bossCanvas.height);
        const tmpl = ENEMY_TYPES[bossId];
        bCtx.save();
        bCtx.translate(bossCanvas.width * 0.52, bossCanvas.height * 0.56);
        const scale = Math.min(0.85, 24 / (tmpl.radius || 32));
        bCtx.scale(scale, scale);
        drawEnemySprite(bCtx, tmpl, 0, 0, faction || getCurrentFaction());
        bCtx.restore();
    }
    else {
        visualBox.classList.add('hidden');
    }
    overlay.classList.remove('hidden');
    banner.classList.remove('cutin-banner-active');
    content.classList.remove('cutin-content-active');
    void banner.offsetWidth;
    banner.classList.add('cutin-banner-active');
    content.classList.add('cutin-content-active');
    if (isBoss) {
        if (!state.muteBossCutscene)
            SoundEngine.playBossWarning();
        screenShake = Math.max(screenShake, 12);
    }
    else {
        SoundEngine.playFactionEntry();
    }
    cutinTimeout = setTimeout(() => {
        overlay.classList.add('hidden');
    }, durationMs);
}
// ステージごとの敵ウェーブ構成生成（勢力ティア・ステージ進行度に応じて雑魚敵が段階的に増加）
function getStageWaveConfig(faction, stage) {
    const queue = [];
    const previewCounts = {};
    const addUnit = (typeId, count = 1) => {
        const finalCount = Math.max(1, Math.floor(count));
        for (let i = 0; i < finalCount; i++)
            queue.push(typeId);
        previewCounts[typeId] = (previewCounts[typeId] || 0) + finalCount;
    };
    const factionIdx = Math.max(0, FACTIONS.findIndex(f => f.id === faction.id));
    const tierFactor = Math.max(0, factionIdx - 1);
    if (faction.isEndless) {
        const allBossIds = Object.keys(ENEMY_TYPES).filter(k => {
            const t = ENEMY_TYPES[k];
            if (!t.isBoss || t.isWeatherBoss)
                return false;
            // 暗黒世界所属ボス（drk_ / gwb_ / dpf_ / ohw_ / saf_ / seh_）は暗黒の無限戦区にのみ出す。
            const isDarkBoss = k.startsWith('drk_') || k.startsWith('gwb_') || k.startsWith('dpf_') || k.startsWith('ohw_') || k.startsWith('saf_') || k.startsWith('seh_');
            if (faction.world === 'dark')
                return isDarkBoss;
            return !isDarkBoss;
        });
        const darkBonus = faction.world === 'dark' ? 3 : 0;
        const bossCount = Math.min(5, 2 + Math.floor(stage / 4));
        addUnit('infantry', 5 + darkBonus + Math.floor(stage * 0.45));
        addUnit('tank', 3 + Math.floor(darkBonus * 0.6) + Math.floor(stage * 0.32));
        addUnit('jet', 3 + Math.floor(darkBonus * 0.6) + Math.floor(stage * 0.32));
        addUnit('gunship', 2 + Math.floor(darkBonus * 0.5) + Math.floor(stage * 0.26));
        addUnit('destroyer', 2 + Math.floor(darkBonus * 0.5) + Math.floor(stage * 0.24));
        for (let i = 0; i < bossCount; i++) {
            const pick = allBossIds[(stage * 3 + i * 5) % allBossIds.length];
            addUnit(pick, 1);
        }
        return { queue, previewCounts };
    }
    if (faction.isTutorial) {
        if (stage === 10) {
            addUnit('infantry', 5);
            addUnit('tank', 2);
            addUnit('jet', 2);
            addUnit('pol_final', 1);
        }
        else if (stage === 5) {
            addUnit('infantry', 4);
            addUnit('jet', 1);
            addUnit('pol_mid', 1);
        }
        else {
            addUnit('infantry', 2 + Math.floor(stage * 0.7));
            if (stage >= 2)
                addUnit('jet', 1 + Math.floor(stage / 3));
            if (stage >= 4)
                addUnit('tank', 1 + Math.floor(stage / 4));
            if (stage >= 7)
                addUnit('destroyer', 1 + Math.floor((stage - 6) / 2));
        }
        return { queue, previewCounts };
    }
    // エジプト王国は「陸軍のみ」。通常敵は infantry / tank に限定する。
    if (faction.id === 'egy') {
        const landCount = 4 + Math.floor(stage * 0.35);
        for (let w = 0; w < landCount; w++)
            addUnit(w % 2 === 0 ? 'infantry' : 'tank', 1);
        if (stage === 30)
            addUnit(faction.bosses.final, 1);
        else if (stage === 20)
            addUnit(faction.bosses.n20, 1);
        else if (stage === 10)
            addUnit(faction.bosses.n10, 1);
        else if (stage % 5 === 0)
            addUnit(faction.bosses.mid, 1);
        return { queue, previewCounts };
    }
    // アメリカ大西洋艦隊は「海軍のみ」。共通雑魚のうち海軍系は destroyer のみのため、
    // 通常ウェーブを駆逐艦だけで構成する（他勢力には影響しない）。
    if (faction.id === 'atl') {
        const destroyerOnly = 3 + Math.floor(stage * 0.35);
        for (let w = 0; w < destroyerOnly; w++)
            addUnit('destroyer', 1);
        if (stage === 30)
            addUnit(faction.bosses.final, 1);
        else if (stage === 20)
            addUnit(faction.bosses.n20, 1);
        else if (stage === 10)
            addUnit(faction.bosses.n10, 1);
        else if (stage % 5 === 0)
            addUnit(faction.bosses.mid, 1);
        return { queue, previewCounts };
    }
    // 1ウェーブあたりの総数。終盤でも 40体前後に収め、処理落ちを避ける。
    const infCount = 4 + Math.floor(Math.min(6, tierFactor * 0.5)) + Math.floor(stage * 0.26);
    const jetCount = (stage >= 2 || tierFactor >= 1) ? (2 + Math.floor(Math.min(4, tierFactor * 0.35)) + Math.floor(stage * 0.18)) : 0;
    const tankCount = (stage >= 3 || tierFactor >= 1) ? (1 + Math.floor(Math.min(4, tierFactor * 0.35)) + Math.floor(stage * 0.17)) : 0;
    const gunshipCount = (stage >= 5 || tierFactor >= 2) ? (1 + Math.floor(Math.min(3, tierFactor * 0.3)) + Math.floor(Math.max(0, stage - 3) * 0.14)) : 0;
    const destroyerCount = (stage >= 7 || tierFactor >= 2) ? (1 + Math.floor(Math.min(3, tierFactor * 0.28)) + Math.floor(Math.max(0, stage - 5) * 0.13)) : 0;
    const maxWaves = Math.max(infCount, jetCount, tankCount, gunshipCount, destroyerCount);
    for (let w = 0; w < maxWaves; w++) {
        if (w < infCount)
            addUnit('infantry', 1);
        if (w < jetCount)
            addUnit('jet', 1);
        if (w < tankCount)
            addUnit('tank', 1);
        if (w < gunshipCount)
            addUnit('gunship', 1);
        if (w < destroyerCount)
            addUnit('destroyer', 1);
    }
    if (stage === 30) {
        addUnit(faction.bosses.final, 1);
    }
    else if (stage === 20) {
        addUnit(faction.bosses.n20, 1);
    }
    else if (stage === 10) {
        addUnit(faction.bosses.n10, 1);
    }
    else if (stage % 5 === 0) {
        addUnit(faction.bosses.mid, 1);
    }
    return { queue, previewCounts };
}
function showEnemyPreviewTemporarily(extraWeatherBossId = null) {
    const faction = getCurrentFaction();
    const weather = getCurrentWeather();
    const { previewCounts } = getStageWaveConfig(faction, state.stage);
    if (extraWeatherBossId) {
        previewCounts[extraWeatherBossId] = (previewCounts[extraWeatherBossId] || 0) + 1;
    }
    const boxEl = document.getElementById('enemy-preview-box');
    const titleEl = document.getElementById('ui-preview-faction');
    const listEl = document.getElementById('ui-enemy-preview');
    if (!boxEl || !titleEl || !listEl)
        return;
    titleEl.innerHTML = `<span class="text-[10px] text-red-400">◈</span> <span>${faction.name} ST.${state.stage} ${weather.icon}</span>`;
    const entries = Object.entries(previewCounts);
    listEl.innerHTML = entries.map(([typeId, count]) => {
        const t = ENEMY_TYPES[typeId];
        if (!t)
            return '';
        const attrBadge = t.attr === 'LAND'
            ? '<span class="text-amber-300">[陸]</span>'
            : t.attr === 'SEA'
                ? '<span class="text-cyan-300">[海]</span>'
                : '<span class="text-sky-300">[空]</span>';
        const nameCls = t.isWeatherBoss ? 'text-purple-300 font-black' : t.isBoss ? 'text-red-300 font-bold' : 'text-slate-200';
        return `<div class="flex justify-between items-center gap-2 leading-tight">
            <span class="truncate ${nameCls}">${attrBadge} ${t.name.replace(/【.*?】/, '')}</span>
            <span class="tech-font text-amber-300 flex-shrink-0">×${count}</span>
        </div>`;
    }).join('');
    boxEl.classList.remove('opacity-0');
    boxEl.classList.add('opacity-100');
    clearTimeout(enemyPreviewHideTimer);
    enemyPreviewHideTimer = setTimeout(() => {
        boxEl.classList.remove('opacity-100');
        boxEl.classList.add('opacity-0');
    }, 2000);
}
function spawnAllyEscorts() {
    allyEscorts = [];
    const h = canvas.height || 260;
    const frontX = getCarX(0);
    state.equippedEscorts.forEach((bossId, idx) => {
        const stats = getEscortStats(bossId);
        if (!stats)
            return;
        applyEscortModuleBonus(stats, bossId);
        let domainY = h * 0.71;
        if (stats.attr === 'AIR') {
            domainY = h * 0.25 + (idx % 3) * 14;
        }
        else if (stats.attr === 'SEA') {
            domainY = h * 0.88 + (idx % 2) * 5;
        }
        else {
            domainY = h * 0.71 - Math.min(6, stats.radius * 0.18) + (idx % 2) * 4;
        }
        allyEscorts.push({
            id: bossId,
            name: stats.name,
            attr: stats.attr,
            color: stats.color,
            hp: stats.maxHp,
            maxHp: stats.maxHp,
            damage: stats.damage,
            cooldown: stats.cooldown,
            moveSpeed: stats.moveSpeed,
            cdTimer: 10 + idx * 8,
            x: frontX + 34 + idx * 24,
            y: domainY,
            baseY: domainY,
            radius: Math.max(18, Math.round(stats.radius * 0.56)),
            origRadius: stats.radius
        });
    });
}
function startInitialOperation() {
    SoundEngine.init();
    SoundEngine.playUI('launch');
    closeStoryModal();
    if (typeof aiTutorialStart === 'function')
        aiTutorialStart();
    if (!state.inWave) {
        startWave();
    }
}
// ==========================================================
// ティファレトの機能説明（初回のみ）
// ----------------------------------------------------------
// 会話中はメニュー操作を止め、読み終えてから対象メニューを開く。
// 既読は state.tutorialSeen に保存する。再確認できるよう、
// 表示処理は「id を渡せばいつでも再生できる」形にしてある。
// ==========================================================
let pendingTutorialTab = null;
let activeTutorial = null;
let activeTutorialStep = 0;
function hasSeenTutorial(id) {
    return Array.isArray(state.tutorialSeen) && state.tutorialSeen.includes(id);
}
function markTutorialSeen(id) {
    if (!Array.isArray(state.tutorialSeen))
        state.tutorialSeen = [];
    if (!state.tutorialSeen.includes(id))
        state.tutorialSeen.push(id);
    // セーブとは別のキーにも書く（セーブ初期化後も既読を維持するため）。
    try {
        localStorage.setItem(TUTORIAL_SEEN_KEY, JSON.stringify(state.tutorialSeen));
    }
    catch (e) { }
    saveGame(true);
}
function isTutorialOpen() {
    const modal = document.getElementById('tutorial-modal');
    return !!(modal && !modal.classList.contains('hidden'));
}
// 会話を開く。onDone は読み終えた後に一度だけ呼ぶ。
function openTutorial(id, onDone) {
    const data = typeof getTutorialById === 'function' ? getTutorialById(id) : null;
    if (!data || !data.lines || data.lines.length === 0) {
        if (typeof onDone === 'function')
            onDone();
        return false;
    }
    const modal = document.getElementById('tutorial-modal');
    if (!modal) {
        if (typeof onDone === 'function')
            onDone();
        return false;
    }
    activeTutorial = data;
    activeTutorialStep = 0;
    activeTutorial.onDone = typeof onDone === 'function' ? onDone : null;
    document.getElementById('tutorial-title').textContent = data.title || '';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    renderTutorialStep();
    const nextBtn = document.getElementById('tutorial-next');
    if (nextBtn)
        nextBtn.focus();
    return true;
}
function renderTutorialStep() {
    if (!activeTutorial)
        return;
    const line = activeTutorial.lines[activeTutorialStep];
    if (!line)
        return;
    // 台詞はテキストとして流し込む（HTML として解釈させない）。
    document.getElementById('tutorial-text').textContent = line.text;
    const portrait = document.getElementById('tutorial-portrait');
    if (portrait && typeof getSephirahPortraitSVG === 'function') {
        portrait.innerHTML = getSephirahPortraitSVG('tiphareth', 'w-full h-full', line.mood);
    }
    const stepEl = document.getElementById('tutorial-step');
    if (stepEl) {
        stepEl.textContent = `${activeTutorialStep + 1} / ${activeTutorial.lines.length}`;
    }
    const progress = document.getElementById('tutorial-progress');
    if (progress) {
        progress.innerHTML = activeTutorial.lines.map((_, i) => `<span class="tutorial-dot${i <= activeTutorialStep ? ' is-on' : ''}"></span>`).join('');
    }
    const nextBtn = document.getElementById('tutorial-next');
    if (nextBtn) {
        const isLast = activeTutorialStep >= activeTutorial.lines.length - 1;
        nextBtn.textContent = isLast ? '了解した' : '次へ';
    }
}
function advanceTutorial() {
    if (!activeTutorial)
        return;
    if (activeTutorialStep < activeTutorial.lines.length - 1) {
        activeTutorialStep += 1;
        SoundEngine.playUI('click');
        renderTutorialStep();
        return;
    }
    closeTutorial();
}
function closeTutorial() {
    const modal = document.getElementById('tutorial-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    const data = activeTutorial;
    activeTutorial = null;
    activeTutorialStep = 0;
    if (!data)
        return;
    markTutorialSeen(data.id);
    const done = data.onDone;
    data.onDone = null;
    if (typeof done === 'function')
        done();
}
// メニュー初回選択時に会話を挟む。既読なら即座に進める。
function runTabTutorial(tabId, onDone) {
    if (typeof getTutorialForTab !== 'function') {
        onDone();
        return;
    }
    const data = getTutorialForTab(tabId);
    if (!data || hasSeenTutorial(data.id)) {
        onDone();
        return;
    }
    openTutorial(data.id, onDone);
}
// 会話中のキー操作。Enter/Space で進む。Escape では閉じない
// （読み飛ばしでメニューに入れないようにするため）。
window.addEventListener('keydown', event => {
    if (!isTutorialOpen())
        return;
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        advanceTutorial();
    }
    else if (event.key === 'Escape') {
        event.preventDefault();
    }
});
// 指スクロールの途中で指が離れたときにボタンが反応してしまうのを防ぐ。
// スクロール面で一定量動いたら、その直後のクリックを1回だけ捨てる。
function installScrollTapGuard() {
    let startY = null;
    let moved = false;
    const surfaceOf = node => node && node.closest
        ? node.closest('#tab-content-skills, #mobile-bridge-content')
        : null;
    document.addEventListener('touchstart', event => {
        if (!surfaceOf(event.target))
            return;
        startY = event.touches[0] ? event.touches[0].clientY : null;
        moved = false;
    }, { passive: true });
    document.addEventListener('touchmove', event => {
        if (startY === null || !event.touches[0])
            return;
        if (Math.abs(event.touches[0].clientY - startY) > 8)
            moved = true;
    }, { passive: true });
    document.addEventListener('touchend', () => {
        if (!moved) {
            startY = null;
            return;
        }
        // 直後の click を飲み込む（1回だけ）。
        const swallow = ev => {
            ev.stopPropagation();
            ev.preventDefault();
            document.removeEventListener('click', swallow, true);
        };
        document.addEventListener('click', swallow, true);
        setTimeout(() => document.removeEventListener('click', swallow, true), 350);
        startY = null;
        moved = false;
    }, { passive: true });
}
function closeStoryModal() {
    const modal = document.getElementById('story-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
function openStoryModal() {
    const modal = document.getElementById('story-modal');
    if (!modal)
        return;
    document.getElementById('story-title').textContent = '大鉄道共和国 作戦概要';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}
function startWave() {
    if (state.inWave)
        return;
    SoundEngine.init();
    SoundEngine.playUI('launch');
    const faction = getCurrentFaction();
    const { queue } = getStageWaveConfig(faction, state.stage);
    const weather = getCurrentWeather();
    let spawnedWeatherBossId = null;
    if (weather.weatherBossId && Math.random() < 0.03) {
        spawnedWeatherBossId = weather.weatherBossId;
        queue.push(spawnedWeatherBossId);
    }
    const regenRatio = getRelicRegenRatio();
    if (regenRatio > 0 && state.hp < state.maxHp) {
        state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * regenRatio));
    }
    enemies = [];
    projectiles = [];
    particles = [];
    floatingTexts = [];
    // 進軍距離をリセットし、最初の敵は少し走ってから出現させる
    marchMeters = 0;
    nextSpawnMeters = 40;
    bossUltimateEffects = [];
    waveSpawnQueue = [...queue];
    stormSlipTimer = 60;
    state.inWave = true;
    state.waveStartedAt = Date.now();
    spawnAllyEscorts();
    const bossIdInWave = spawnedWeatherBossId || queue.find(id => ENEMY_TYPES[id] && ENEMY_TYPES[id].isBoss);
    if (bossIdInWave) {
        const bTmpl = ENEMY_TYPES[bossIdInWave];
        const alreadySeen = !!(state.bossRecords[bossIdInWave] && state.bossRecords[bossIdInWave].seen);
        if (!state.bossRecords[bossIdInWave]) {
            state.bossRecords[bossIdInWave] = { seen: true, defeated: 0 };
        }
        else {
            state.bossRecords[bossIdInWave].seen = true;
        }
        // 図鑑設定「一度見たボスの演出をカット」が有効な場合は、遭遇済みボスの演出を省略する
        const skipCutscene = alreadySeen && state.skipSeenBossCutscene;
        if (skipCutscene) {
            // 演出なし
        }
        else if (bTmpl.isGrandBoss) {
            triggerGrandBossEntrance(bTmpl, faction);
        }
        else {
            triggerCutin({
                tag: spawnedWeatherBossId ? `${weather.icon} WEATHER ANOMALY BOSS // 気象特殊ボス出現` : 'WARNING // BOSS UNIT DETECTED',
                title: bTmpl.name.replace(/【.*?】/, ''),
                sub: `${faction.name} // STAGE ${state.stage}`,
                speech: `「アイン・ソフ・オウル捕捉――目標『${bTmpl.name.replace(/【.*?】/, '')}』が交戦領域に進入！」`,
                themeColor: spawnedWeatherBossId ? bTmpl.color : '#ef4444',
                isBoss: true,
                bossId: bossIdInWave,
                faction
            });
        }
    }
    showEnemyPreviewTemporarily(spawnedWeatherBossId);
    updateHeaderUI();
}
// 大ボス必殺技の最終ダメージ。計算結果が5桁（10,000以上）に達する場合は半減させる。
function calcGrandBossUltimateDamage(boss, ult) {
    const trait = boss.trait || {};
    const enraged = trait.enrageHp && boss.hp / boss.maxHp <= trait.enrageHp;
    const traitDmgMult = (trait.contactDmgMult || 1) * (enraged ? (trait.enrageAtkMult || 1) : 1);
    const raw = boss.damage * traitDmgMult * ult.dmgMult * getActiveSkillDamageTakenMult();
    const adjusted = raw >= 10000 ? raw * 0.5 : raw;
    return Math.max(1, Math.round(adjusted));
}
// 大ボスの特別必殺技発動（出現時＆時間経過で定期発動）
function triggerGrandBossUltimate(boss, isEntranceCast = false) {
    if (!boss || boss.hp <= 0)
        return;
    const ult = GRAND_BOSS_ULTIMATES[boss.id];
    if (!ult)
        return;
    const w = canvas.width || 800;
    const h = canvas.height || 260;
    const frontTrainX = getCarX(0);
    const backTrainX = getCarX(CAR_COUNT - 1);
    const trainMidX = (frontTrainX + backTrainX) * 0.5;
    const railY = h * 0.72;
    SoundEngine.playGrandBossUltimate(ult.style);
    screenShake = Math.max(screenShake, isEntranceCast ? 18 : 14);
    // 自己修復効果を持つ大ボス必殺技
    if (ult.healRatio && ult.healRatio > 0 && boss.hp < boss.maxHp) {
        const healVal = Math.round(boss.maxHp * ult.healRatio);
        boss.hp = Math.min(boss.maxHp, boss.hp + healVal);
        floatingTexts.push({
            x: boss.x,
            y: boss.y - boss.radius - 24,
            text: `✨+${formatNumber(healVal)}`,
            color: '#34d399',
            life: 44
        });
    }
    // 必殺技の標的: 通常敵と同じ方式で選ぶ。
    // 同属性かつ護衛範囲内の鹵獲超兵器を配列の先頭から1機。いなければ列車本体。
    // 肩代わり回数に上限は設けない（ボス撃破まで何度でも護衛機が身代わりになる）。
    const aliveEscorts = allyEscorts.filter(esc => esc.hp > 0);
    const guardLeftX = getCarX(CAR_COUNT - 1) - 60;
    const guardRightX = getCarX(0) + 280;
    const targetEscort = aliveEscorts.find(esc => esc.attr === boss.attr && esc.x >= guardLeftX && esc.x <= guardRightX) || null;
    let finalTrainDmg = 0;
    let escortDmg = 0;
    if (targetEscort) {
        // 鹵獲個体単体への攻撃（列車本体は無傷）
        escortDmg = calcGrandBossUltimateDamage(boss, ult);
        targetEscort.hp = Math.max(0, targetEscort.hp - escortDmg);
        floatingTexts.push({
            x: targetEscort.x,
            y: targetEscort.y - targetEscort.radius - 12,
            text: `⚡${ult.name} -${formatNumber(escortDmg)}`,
            color: '#f43f5e',
            life: 46
        });
        if (targetEscort.hp <= 0) {
            targetEscort.hp = 0;
            floatingTexts.push({
                x: targetEscort.x,
                y: targetEscort.y - targetEscort.radius - 28,
                text: '💥 大破',
                color: '#f43f5e',
                life: 64
            });
            showToast(`💥 護衛機「${targetEscort.name}」大破`);
        }
    }
    else {
        // 護衛機がいなければ本体へ
        finalTrainDmg = calcGrandBossUltimateDamage(boss, ult);
        state.hp = Math.max(0, state.hp - finalTrainDmg);
        state.totalDamageTaken = (state.totalDamageTaken || 0) + finalTrainDmg;
        floatingTexts.push({
            x: trainMidX,
            y: railY - 38,
            text: `⚡${ult.name} -${formatNumber(finalTrainDmg)}`,
            color: '#fda4af',
            life: 52
        });
    }
    // 攻撃エフェクトの生成（標的へ集中させる）
    const subTargets = [];
    if (targetEscort) {
        subTargets.push({ x: targetEscort.x, y: targetEscort.y });
    }
    else {
        for (let i = 0; i < 6; i++) {
            subTargets.push({
                x: backTrainX + (frontTrainX - backTrainX) * (i / 5) + (Math.random() - 0.5) * 24,
                y: railY - 6 + (Math.random() - 0.5) * 10
            });
        }
    }
    const targetX = targetEscort ? targetEscort.x : trainMidX;
    const targetY = targetEscort ? targetEscort.y : railY - 8;
    bossUltimateEffects.push({
        style: ult.style,
        name: ult.name,
        color: ult.color,
        secondaryColor: ult.secondaryColor,
        sx: boss.x - boss.radius * 0.5,
        sy: boss.y,
        tx: targetX,
        ty: targetY,
        subTargets,
        life: 52,
        maxLife: 52
    });
    // 爆発パーティクル生成
    for (let i = 0; i < 24; i++) {
        particles.push({
            x: targetX + (Math.random() - 0.5) * 110,
            y: targetY + (Math.random() - 0.5) * 24,
            vx: (Math.random() - 0.5) * 7,
            vy: -1.5 - Math.random() * 5,
            color: i % 2 === 0 ? ult.color : ult.secondaryColor,
            life: 32
        });
    }
    if (!isEntranceCast) {
        showToast(targetEscort
            ? `⚠️ 大ボス必殺技【${ult.name}】発動！鹵獲護衛機「${targetEscort.name}」へ集中攻撃！（-${formatNumber(escortDmg)} DMG）`
            : `⚠️ 大ボス必殺技【${ult.name}】発動！（-${formatNumber(finalTrainDmg)} DMG）`);
    }
    if (state.hp <= 0) {
        handleStageDefeat();
    }
}
// 転生回数による敵戦力の補正。
// 方針: 「転生するほど、ぎりぎり有利」になる程度に留める。
//   HP     +2%/転生（転生50回で×2.0）      … 兵器成長(+3%/転生)より小さい
//   攻撃   +3%/転生（最大HPの伸び +1000/Lv より十分緩い）
//   報酬  +10%/転生（敵HPの伸びを大きく上回る）
// 実際の効率（転生0=1.00基準）:
//   撃破効率(火力÷敵HP) は転生20回あたりでピーク(×1.48)、以降は緩やかに減衰(転生50で×1.17)
//   総合効率(撃破×報酬) は単調に増加(転生50で×7.0) ため、周回するほど得になる
const PRESTIGE_ENEMY_HP_RATE = 0.02;
const PRESTIGE_ENEMY_DMG_RATE = 0.03;
const PRESTIGE_ENEMY_REWARD_RATE = 0.10;
const PRESTIGE_ENEMY_SCALE_CAP = 50;
function getPrestigeEnemyScaling() {
    const p = Math.min(PRESTIGE_ENEMY_SCALE_CAP, Math.max(0, Number(state.prestigeCount) || 0));
    const hpMult = 1 + p * PRESTIGE_ENEMY_HP_RATE;
    const dmgMult = 1 + p * PRESTIGE_ENEMY_DMG_RATE;
    const rewardMult = 1 + p * PRESTIGE_ENEMY_REWARD_RATE;
    return { hpMult, dmgMult, rewardMult };
}
// 画面に同時滞在させる敵の上限。ボスは別枠で1〜2体まで許容する。
// 端末性能に左右されにくいよう、基準値は控えめにしている。
const MAX_ALIVE_ENEMIES_BASE = 18;
// ============================================================
// 進軍距離（m）と地名
// ステージ内を走行距離として扱い、一定距離ごとに敵が出現する。
// 表記は「STAGE n」ではなく「n m地点 / 地名」で出す。
// ============================================================
// 勢力ごとの戦区名（ステージ10ごとに切り替わる区間名）
const FACTION_DISTRICTS = {
    pol: ['東京環状線', '横浜臨海区', '名古屋工業帯'],
    un: ['中部山岳線', '大阪湾岸区', '瀬戸内回廊'],
    usa: ['ロッキー山脈線', '五大湖工業帯', 'フロリダ沿岸区'],
    chn: ['黄河平原線', '長江デルタ区', '南嶺山脈線'],
    isl: ['アナトリア高原線', 'ペルシャ砂漠線', '紅海沿岸区'],
    rus: ['ウラル山脈線', 'シベリア永久凍土帯', '極東沿海区'],
    eu: ['アルプス山岳線', 'ライン工業地帯', '地中海沿岸区'],
    ter: ['成層圏軌道線', 'オービタルリング区', '大気圏外縁帯'],
    corp: ['データ回廊線', 'ネオ東京金融区', '海上データセンター帯'],
    gew: ['地下鉄道網', '黒曜採掘区', '廃都ヴィクター区'],
    ant: ['南極氷床線', '極夜回廊区', '次元ゲート前哨帯'],
    saf: ['アマゾン防衛線', 'アンデス山岳回廊', '南部ビーコン封鎖区域'],
    endless: ['現実無限戦区', '因果外縁帯', '終端座標区'],
    gew_beacon: ['反転ビーコン回廊', '暗黒橋頭堡区', '次元境界帯'],
    dark_abyss: ['クリフォト深層線', '深淵エーテル帯', '虚無海溝区'],
    dark_endless: ['暗黒無限領域', '終焉座標帯', 'オメガ区'],
    atl: ['北大西洋哨戒海域', 'バミューダ防衛海域', '大西洋深海要塞区域'],
    seh: ['ライン黒鋼工業防衛区', 'アルプス帝国航空要塞区', '北海皇都機動防衛圏'],
    afn: ['サハラ砂漠横断線', 'サヘル防衛回廊', '東アフリカ大地溝帯戦区'],
    dpf: ['黒油田第七採掘区', '暗黒帝国重油精製回廊', '深淵ディーゼル機関要塞区'],
    ohw: ['東方環海高速航路', '中央大洋連絡線', '異界環状海上高速路'],
    // 追加勢力（第2弾）
    nsw: ['南米森林開発区', '古代遺跡・深層採掘区', '地下本社防衛圏'],
    nor: ['バルト海・竜首艦隊防衛線', 'スカンディナヴィア山岳回廊', 'アスガルド極北要塞圏'],
    inca: ['アンデス山岳守護区', '聖なる谷・古代遺物群', 'クスコ雷神聖域'],
    gbr: ['ドーバー海峡防衛線', '英国本土工業回廊', 'スカパ・フロー王立艦隊要塞圏'],
    qlpo: ['外郭第一封鎖線', '禁軍重装防衛区', '中枢接続防衛門'],
    ssu: ['旧連邦残存工業区', '赤色航空防衛圏', '北方艦隊再建基地'],
    sibr: ['シベリア露出地層観測区', '深層掘削・空中観測区', 'モノリス中央隔離研究区'],
    spr: ['西部雪原農業防衛線', '中央タイガ補給回廊', '極地共和国中央防衛区'],
    mrb: ['満州北部鹵獲兵器集積区', '旧工業地帯修復回廊', '満州地下抵抗軍司令区'],
    cpla: ['北部残存軍防衛線', '内陸軍需工業回廊', '大陸戦略軍司令区'],
    kug: ['半島北部防衛線', '統一政府軍工業区', '統合軍司令区'],
    xnh: ['新華禁衛防衛区', '皇都工廠回廊', '天命皇城中枢'],
    roc: ['台湾沿岸防衛区', '西側連合軍航空基地', '台湾海峡連合艦隊司令区'],
    xng: ['高原禁軍防衛線', '黒金兵器工場', '四凶禁軍司令区'],
    egy: ['ナイル川流域', '王家の谷・テーベ', 'ギザ神殿遺跡地帯']
};
function getDistrictName(faction, stage, meters) {
    const list = FACTION_DISTRICTS[faction.id] || FACTION_DISTRICTS.endless;
    const idx = Math.min(list.length - 1, Math.floor((stage - 1) / 10));
    const base = list[idx];
    // 同一10ステージ内でも細かく地名が変わるよう、累計キロ程で区切った小地名を足す
    const totalM = getTotalMeters(faction, stage, meters);
    const km = Math.floor(totalM / 1000);
    const sub = ['起点', '市街', '丘陵', '橋梁', '隧道', '平原', '海峡', '終端'][km % 8];
    return `${base}・${sub}`;
}
// 進軍距離の扱い:
//   marchMeters      … 現在のステージ内の進捗（0〜STAGE_LENGTH_M）
//   getTotalMeters() … 勢力のスタート地点からの累計距離（ステージをまたいで加算）
// 表示は累計側を使い、「この勢力でどこまで進んだか」が分かるようにする。
const STAGE_LENGTH_M = 1000;
const BOSS_SPAWN_M = 950;
// 雑魚を片付けたあと、残りがボスだけなら早期出現させる。ただし最低限の助走距離は残す。
const BOSS_EARLY_SPAWN_MIN_M = 200;
function getTotalMeters(faction, stage, metersInStage) {
    const completed = Math.max(0, (stage || 1) - 1) * STAGE_LENGTH_M;
    return completed + Math.max(0, metersInStage || 0);
}
function getMaxAliveEnemies() {
    const faction = getCurrentFaction();
    // 無限戦区は敵の湧きが速いので少しだけ枠を広げる
    return MAX_ALIVE_ENEMIES_BASE + (faction.isEndless ? 6 : 0);
}
// ============================================================
// 敵の勢力倍率
// 旧 powerMult（0.65〜180,000 の巨大な指数）は廃止。
// 敵の強さは getGlobalStageMult()、報酬は getGlobalRewardMult() が
// 通しステージ番号から算出する。
// ============================================================
// ボス種別の重さ（中ボス・ネームド・大ボス共通の係数）。
// テンプレHPがネームドで突出しているため、係数で平準化する。
const ENEMY_BOSS_HP_SCALE = 0.28;
// チュートリアル（国連警察）も通し番号カーブに従う。
// ただし初期装備（レールガン1両＋ティファレト）で挑むため、
// ST1-2 は軽く、ST3 で段差を作り、ST10 で通し番号カーブに合流させる。
// 全区間で厳密に単調増加するように、各ステージの下限を前ステージ+εで担保する。
const TUTORIAL_START_SCALE = 0.35; // 初期装備で ST1-2 を突破できる強さ
function getTutorialStageMult(stage) {
    const polFaction = FACTIONS.find(f => f.id === 'pol');
    const endMult = getGlobalStageMult(polFaction || { id: 'pol', globalStageOffset: 0 }, 10); // ST10 で合流する倍率
    if (stage <= 1)
        return TUTORIAL_START_SCALE;
    if (stage === 2)
        return TUTORIAL_START_SCALE * 1.15;
    // ST3 以降: 初期係数 → ST10倍率 へ指数的に収束（ST3で段差、以降なだらか）
    const t = (stage - 2) / 8; // ST3=0.125 … ST10=1.0
    const base2 = TUTORIAL_START_SCALE * 1.15;
    return base2 * Math.pow(endMult / base2, Math.pow(t, 0.45));
}
// ============================================================
// 敵の強さは「通しステージ番号」で決める
// ------------------------------------------------------------
// 重要: 勢力N の ST1 は、勢力N-1 の ST30 より必ず強い。
// 各勢力ごとにカーブを作ると入口で難度が逆戻りするため、
// 全勢力のステージを1本の単調増加関数に通す。
//
//   倍率 = 1.08^(通し番号 - 1)
//
// コインも同じ伸び率で伸ばすので、「1ステージ稼いで得られる強化量」が
// どこまで進んでも一定になる。コスト(1.10/Lv)が火力(1.08/Lv)より
// 重いぶん、進むほど1ステージが相対的に重くなり、周回して稼ぐ必要が出る。
// 指数が double 上限を超えて Infinity にならないよう MAX_STAGE_MULT で頭打ち。
// ============================================================
const GLOBAL_STAGE_STEP = 1.08;
// 通し番号の指数(1.08^n)が double 上限を超えて Infinity になるのを防ぐクランプ。
// これより深い領域（dark_endless の極端な先）は倍率が頭打ちになる。
const MAX_STAGE_MULT = 1e250;
// 資金の上限。Infinity 化を防ぐ安全弁（通常プレイでは到達しない深さ）。
const MAX_GOLD = 1e300;
// 資金加算の共通経路。Infinity/NaN を MAX_GOLD に丸める。
function addGold(amount) {
    const cur = Number(state.gold);
    let add = Number(amount);
    if (!Number.isFinite(add))
        add = add > 0 ? MAX_GOLD : 0;
    const next = (Number.isFinite(cur) ? cur : 0) + add;
    state.gold = Number.isFinite(next) ? Math.min(next, MAX_GOLD) : MAX_GOLD;
}
// 通しステージ番号を返す（チュートリアルの10ステージを含む）
function getGlobalStageNumber(faction, stage) {
    // 追加勢力は globalStageOffset で難度を個別指定する。
    // これにより、既存勢力の通し番号（＝難易度カーブ）を一切変えずに追加できる。
    const explicitOffset = Number(faction && faction.globalStageOffset);
    if (Number.isFinite(explicitOffset)) {
        return Math.max(1, Math.floor(explicitOffset) + Math.max(1, Math.floor(stage) || 1));
    }
    let n = 0;
    for (const f of FACTIONS) {
        if (f.id === faction.id || f.isEndless) {
            if (f.id === faction.id) {
                return n + Math.max(1, stage);
            }
            continue;
        }
        n += f.stageCount || 30;
    }
    return Math.max(1, stage);
}
// 敵軍の強化を全体で軟化する係数。HP・攻撃力の両方に掛ける。
// 報酬は据え置きなので、同じ敵から得られる資金は相対的に増える。
const ENEMY_POWER_SCALE = 0.35;
// 純関数のためキャッシュ可（戦闘・生成のホットパス）。上限付きで肥大化を防ぐ。
const _stageMultCache = new Map();
function getGlobalStageMult(faction, stage) {
    const key = String(faction && faction.id) + '|' + String(faction && faction.globalStageOffset) + '|' + String(stage);
    const hit = _stageMultCache.get(key);
    if (hit !== undefined)
        return hit;
    const n = getGlobalStageNumber(faction, stage);
    const mult = Math.pow(GLOBAL_STAGE_STEP, n - 1);
    const val = Number.isFinite(mult) ? Math.min(mult, MAX_STAGE_MULT) : MAX_STAGE_MULT;
    if (_stageMultCache.size > 2048)
        _stageMultCache.clear();
    _stageMultCache.set(key, val);
    return val;
}
// 報酬（コイン）の伸び。敵HPと同じ ×1.08 に揃える。
//
// これが揃っていることが「詰まったら周回して稼ぐ」を成立させる鍵。
//   コイン/秒 ∝ DPS / 敵HP
// なので、コインと敵HPが同じ率で伸びれば、どのステージを周回しても
// 「1秒あたりに買える強化量」が変わらない。深いステージを周回するほど
// 得をする、という破綻も起きない。
//
// もしコインが敵HPより速く伸びると（例: コイン1.15 / 敵1.08）、進むほど
// 楽になって壁が消え、周回が一度も発生しなくなる。
const REWARD_STAGE_STEP = 1.08;
const _rewardMultCache = new Map();
function getGlobalRewardMult(faction, stage) {
    const key = String(faction && faction.id) + '|' + String(faction && faction.globalStageOffset) + '|' + String(stage);
    const hit = _rewardMultCache.get(key);
    if (hit !== undefined)
        return hit;
    const n = getGlobalStageNumber(faction, stage);
    const mult = Math.pow(REWARD_STAGE_STEP, n - 1);
    const val = Number.isFinite(mult) ? Math.min(mult, MAX_STAGE_MULT) : MAX_STAGE_MULT;
    if (_rewardMultCache.size > 2048)
        _rewardMultCache.clear();
    _rewardMultCache.set(key, val);
    return val;
}
// ============================================================
// 敵の勢力倍率
// 旧 powerMult（0.65〜180,000 の巨大な指数）は廃止。
// 敵の強さは getGlobalStageMult()、報酬は getGlobalRewardMult() が
// 通しステージ番号から算出する。
//
// ボス面が重く入口ST1が軽いのは意図した設計。ウェーブ構成の山を
// そのまま残す（正規化して潰さない）。
// ============================================================
function getEnemyFactionMult(faction, tmpl) {
    const bossScale = (tmpl && tmpl.isBoss) ? ENEMY_BOSS_HP_SCALE : 1;
    const stageMult = faction.isTutorial
        ? getTutorialStageMult(state.stage)
        : getGlobalStageMult(faction, state.stage);
    const hpMult = stageMult * bossScale * ENEMY_POWER_SCALE;
    // 攻撃力はHPほど急がせない（HPの平方根相当）。急に即死させないため。
    const dmgMult = Math.sqrt(stageMult) * 1.15 * ENEMY_POWER_SCALE;
    return {
        hpMult,
        dmgMult,
        rewardMult: getGlobalRewardMult(faction, state.stage)
    };
}
// ステージ周回報酬。クリア回数が増えるほど報酬を減衰させる（最低50%は保証）。
const STAGE_CLEAR_REWARDS = {
    first: 1.00, // 1回目
    mid: 0.80, // 2〜29回目
    late: 0.70, // 30〜99回目
    floor: 0.50 // 100回目以降
};
function getStageClearKey(factionId, stage) {
    return `${factionId}:${Math.max(1, Math.floor(stage) || 1)}`;
}
function getStageClearCount(factionId, stage) {
    const counts = state.stageClearCounts;
    if (!counts || typeof counts !== 'object')
        return 0;
    const raw = Number(counts[getStageClearKey(factionId, stage)]);
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}
function getStageRewardMultiplier(clearCount) {
    const n = Math.max(1, Math.floor(clearCount) || 1);
    if (n <= 1)
        return STAGE_CLEAR_REWARDS.first;
    if (n <= 29)
        return STAGE_CLEAR_REWARDS.mid;
    if (n <= 99)
        return STAGE_CLEAR_REWARDS.late;
    return STAGE_CLEAR_REWARDS.floor;
}
function spawnEnemyUnit(typeId) {
    const tmpl = ENEMY_TYPES[typeId];
    if (!tmpl)
        return;
    const faction = getCurrentFaction();
    const weather = getCurrentWeather();
    const w = canvas.width || 800;
    const h = canvas.height || 260;
    const sephPassive = getSephirahPassiveEffects();
    const pr = getPrestigeEnemyScaling();
    const fm = getEnemyFactionMult(faction, tmpl);
    const trait = BOSS_TRAITS[tmpl.id] || null;
    const bossPowerMult = Number(tmpl.powerMult) > 0 ? Number(tmpl.powerMult) : 1;
    const finalHp = Math.max(40, Math.round(tmpl.hp * fm.hpMult * weather.enemyHpMult * pr.hpMult * bossPowerMult));
    const finalDmg = Math.max(5, Math.round(tmpl.damage * fm.dmgMult * pr.dmgMult * bossPowerMult));
    const traitRewardMult = trait && trait.rewardMult ? trait.rewardMult : 1;
    const finalReward = Math.max(5, Math.round(tmpl.reward * fm.rewardMult * getPrestigeGoldMult() * sephPassive.goldMult * pr.rewardMult * traitRewardMult * getStageRewardMultiplier(getStageClearCount(faction.id, state.stage) + 1)));
    let yPos = h * 0.70;
    if (tmpl.attr === 'AIR') {
        yPos = h * 0.24 + Math.random() * (h * 0.18);
    }
    else if (tmpl.attr === 'SEA') {
        yPos = h * 0.87 + (Math.random() - 0.5) * 8;
    }
    else {
        yPos = h * 0.71 + (Math.random() - 0.5) * 12;
    }
    // 大ボスに限らず、必殺技データが登録されている敵（egy_n20 等）は発動対象にする。
    const ultData = GRAND_BOSS_ULTIMATES[tmpl.id] || null;
    const spawned = {
        id: tmpl.id,
        name: tmpl.name,
        attr: tmpl.attr,
        hp: finalHp,
        maxHp: finalHp,
        speed: tmpl.speed * getRelicEnemySlowMult() * sephPassive.enemySlowMult * weather.enemySpeedMult * (trait && trait.speedMult ? trait.speedMult : 1),
        reward: finalReward,
        damage: finalDmg,
        color: tmpl.color,
        radius: tmpl.radius,
        isBoss: !!tmpl.isBoss,
        isGrandBoss: !!tmpl.isGrandBoss,
        isWeatherBoss: !!tmpl.isWeatherBoss,
        trait: trait,
        traitRegenTimer: trait && trait.regenInterval ? trait.regenInterval : 0,
        traitSummonTimer: trait && trait.summonInterval ? trait.summonInterval : 0,
        traitSummons: 0,
        ultMaxCd: ultData ? ultData.interval : 0,
        ultCd: ultData ? ultData.interval : 0,
        entranceUltDelay: ultData ? 32 : 0,
        x: w + tmpl.radius + 20,
        y: yPos
    };
    enemies.push(spawned);
}
function getCarX(carIndex) {
    const w = canvas.width || 800;
    const leadX = w * 0.41;
    // 4両編成。車体を大きめに見せられるよう、両数ぶんの幅で間隔を決める。
    const spacing = Math.min(42, Math.max(26, (w * 0.3) / (CAR_COUNT - 1)));
    return leadX - carIndex * spacing;
}
// 1スロットぶんの発射処理。装填タイマーはスロットごとに独立している。
function fireCarSlot(car, slot) {
    const isSide = slot === CAR_SLOT_SIDE;
    const timerKey = isSide ? 'sideCdTimer' : 'cdTimer';
    if (!getCarSlotWeaponId(car, slot))
        return;
    if (car[timerKey] > 0) {
        car[timerKey]--;
        return;
    }
    const stats = getCarEffectiveStats(car, slot);
    if (!stats)
        return;
    const carX = getCarX(car.index);
    let bestTarget = null;
    let bestScore = -Infinity;
    // 有利属性（倍率が高い兵種）を最優先し、同倍率なら近い敵を狙う。
    // 対空砲は[空]、魚雷は[海]、榴弾砲は[陸]を射程内に捉えていればそちらを撃つ。
    let bestMult = -Infinity;
    let bestDist = Infinity;
    enemies.forEach(e => {
        if (e.hp <= 0)
            return;
        const dist = e.x - carX;
        if (dist > stats.range || dist < -80)
            return;
        const mult = Number(stats.multipliers[e.attr]);
        const m = Number.isFinite(mult) ? mult : 1.0;
        if (m > bestMult + 1e-9 || (Math.abs(m - bestMult) <= 1e-9 && dist < bestDist)) {
            bestMult = m;
            bestDist = dist;
            bestTarget = e;
        }
    });
    void bestScore;
    if (bestTarget) {
        fireCarWeapon(car, stats, bestTarget, slot);
        car[timerKey] = stats.cooldown;
    }
}
function getCarEffectiveStats(car, slot = CAR_SLOT_UPPER) {
    const weaponId = getCarSlotWeaponId(car, slot);
    if (!weaponId)
        return null;
    const w = WEAPONS[weaponId];
    if (!w)
        return null;
    const isSide = slot === CAR_SLOT_SIDE;
    const sephPassive = getSephirahPassiveEffects();
    const inst = getCarSlotWeaponInstance(car, slot);
    // 搭載している実体があればその個体の性能、無ければ種別の基準値（レールガン）。
    let dmg = inst ? getWeaponInstanceDamage(inst) : getEffectiveWeaponDamage(weaponId);
    let reloadMult = getRelicReloadMult() * getActiveSkillSpeedMult();
    let isSynergy = false;
    if (car.sephirahId) {
        const s = SEPHIROTH.find(item => item.id === car.sephirahId);
        const sLv = state.sephirahLevels[car.sephirahId] || 1;
        if (s && s.specialty === w.type) {
            isSynergy = true;
            const synBonus = (0.45 + (sLv - 1) * 0.18) * getPrestigeSynergyMult();
            dmg = Math.round(dmg * (1 + synBonus));
            reloadMult *= (1 + (0.25 + (sLv - 1) * 0.08) * getPrestigeSynergyMult());
        }
        else if (s) {
            dmg = Math.round(dmg * (1 + 0.10 + (sLv - 1) * 0.04));
        }
    }
    dmg = Math.round(dmg * getActiveSkillAtkMult() * sephPassive.atkMult * getEffectiveWeatherAllyAtkMult());
    // 4両化でスロット総数が減るぶんの補填。埋まっているスロットの比率ぶんだけ効かせる。
    dmg = Math.round(dmg * getCarDpsCompensation());
    // 側面スロットは斜射。空中目標への倍率だけを落とし、射程も詰める。
    const multipliers = isSide
        ? { ...w.multipliers, AIR: (w.multipliers.AIR || 1) * SIDE_SLOT_AIR_MULT }
        : w.multipliers;
    const range = isSide ? Math.round(w.range * SIDE_SLOT_RANGE_MULT) : w.range;
    const effectiveCd = Math.max(5, Math.round(w.cooldown / reloadMult));
    return { weapon: w, weaponId, damage: dmg, cooldown: effectiveCd, isSynergy, multipliers, range, isSide };
}
function fireCarWeapon(car, stats, target, slot = CAR_SLOT_UPPER) {
    const startX = getCarX(car.index);
    const isSide = slot === CAR_SLOT_SIDE;
    // 上部は車体上端の砲塔、側面は車体中央の副砲から撃つ。見た目でも区別できる。
    const startY = (canvas.height || 260) * (isSide ? 0.72 : 0.65);
    _trainRecoil[getTrainSlotIndex(car.index, slot)] = 1;
    SoundEngine.playWeaponFire(stats.weapon.id);
    const sephPassive = getSephirahPassiveEffects();
    const chokmahBonus = getChokmahTreeCritBonus();
    const isCrit = Math.random() < sephPassive.critRate;
    // コクマーの加護は「会心倍率 +0.25倍/Lv」の加算扱い（カード表記と一致させる）。
    const finalShotDmg = isCrit ? Math.round(stats.damage * (sephPassive.critMult + chokmahBonus.critMultBonus)) : stats.damage;
    const visInst = typeof getCarSlotWeaponInstance === 'function' ? getCarSlotWeaponInstance(car, slot) : null;
    const visualCat = getWeaponVisualCat(stats.weapon.id);
    const visualTier = getWeaponVisualRarityIndex(stats.weapon.id, visInst);
    projectiles.push({
        weaponId: stats.weapon.id,
        type: stats.weapon.type,
        color: isCrit ? '#f43f5e' : stats.weapon.color,
        multipliers: stats.multipliers,
        damage: finalShotDmg,
        isCrit,
        visualCat,
        visualTier,
        x: startX,
        y: startY,
        targetX: target.x,
        targetY: target.y,
        targetRef: target,
        speed: stats.weapon.type === 'RAILGUN' || stats.weapon.id === 'laser_kether' ? 28 : 13,
        isBeam: stats.weapon.type === 'RAILGUN' || stats.weapon.id === 'laser_kether',
        life: stats.weapon.type === 'RAILGUN' || stats.weapon.id === 'laser_kether' ? 10 : 80
    });
}
// ダメージ適用の唯一の出口。呼び出し側は属性倍率・天候・クリティカルを積んだ「素の値」を渡す。
// ここでは異常値の防御（NaN/負数/非有限）とビナーの対ボス補正、最小1保証だけを行う。
function damageEnemy(enemy, dmg, hitColor = '#fbbf24') {
    if (!enemy || enemy.hp <= 0)
        return;
    const base = Number(dmg);
    if (!Number.isFinite(base) || base <= 0)
        return;
    const bossBonusMult = enemy.isBoss ? getBinahBossDmgMult() * getActiveTacticBossDmgMult() : 1.0;
    const traitTakenMult = enemy.trait && enemy.trait.damageTakenMult ? enemy.trait.damageTakenMult : 1.0;
    const scaled = Number.isFinite(bossBonusMult) ? base * bossBonusMult : base;
    const finalDmg = Math.max(1, Math.round(scaled * traitTakenMult));
    enemy.hp -= finalDmg;
    floatingTexts.push({
        x: enemy.x + (Math.random() - 0.5) * 16,
        y: enemy.y - enemy.radius - 6,
        text: finalDmg >= 10000 ? `${(finalDmg / 1000).toFixed(1)}k` : `${finalDmg}`,
        color: hitColor,
        life: 32
    });
    if (enemy.hp <= 0) {
        handleEnemyDefeated(enemy);
    }
    else if (enemy.trait && enemy.trait.reflectPct > 0) {
        // 太陽炉などの反射特性。撃破時は反射しない。
        const reflected = Math.max(1, Math.round(finalDmg * enemy.trait.reflectPct * getActiveSkillDamageTakenMult()));
        state.hp = Math.max(0, state.hp - reflected);
        state.totalDamageTaken = (state.totalDamageTaken || 0) + reflected;
        floatingTexts.push({
            x: getCarX(1),
            y: (canvas.height || 260) * 0.58,
            text: `↩-${reflected}`,
            color: '#f43f5e',
            life: 30
        });
        if (state.hp <= 0) {
            handleStageDefeat();
        }
    }
}
function registerEscortCapture(enemyId, enemyName) {
    if (!enemyId)
        return;
    if (!state.escortDuplicateCounts || typeof state.escortDuplicateCounts !== 'object') {
        state.escortDuplicateCounts = {};
    }
    const name = enemyName || enemyId;
    if (!state.escortLevels[enemyId]) {
        state.escortLevels[enemyId] = 1;
        state.escortDuplicateCounts[enemyId] = 0;
        showToast(`🤖 鹵獲超兵器「${name}」を格納庫へ収容しました！`);
        return;
    }
    const lv = Math.max(1, Math.floor(Number(state.escortLevels[enemyId]) || 1));
    if (lv >= ESCORT_MAX_LEVEL) {
        showToast(`⚡ 鹵獲超兵器「${name}」は最大Lv.${ESCORT_MAX_LEVEL}です`);
        return;
    }
    const dup = Math.min(9, Math.max(0, Math.floor(Number(state.escortDuplicateCounts[enemyId]) || 0))) + 1;
    if (dup >= 10) {
        state.escortDuplicateCounts[enemyId] = dup - 10;
        state.escortLevels[enemyId] = Math.min(ESCORT_MAX_LEVEL, lv + 1);
        showToast(`⚡ 鹵獲超兵器「${name}」10体集めて1凸！ 機体Lv.${state.escortLevels[enemyId]} に上昇！`);
    }
    else {
        state.escortDuplicateCounts[enemyId] = dup;
        showToast(`⚡ 鹵獲超兵器「${name}」の重複 ${dup}/10（あと${10 - dup}体で1凸）`);
    }
}
// 収集アイテムが条件の秘匿勢力を解放する（エジプト/北欧/大英/インカ）。
function syncSecretFactionUnlocks(notify) {
    FACTIONS.forEach(f => {
        if (!f.unlockRelic)
            return;
        if (state.unlockedFactions.includes(f.id))
            return;
        if ((state.relics && state.relics[f.unlockRelic] || 0) > 0) {
            state.unlockedFactions.push(f.id);
            if (notify)
                showToast(`🌍 秘匿勢力「${f.name}」が解放されました！`);
        }
    });
}
// 収集アイテム「鋼鉄飛行戦艦ゲルマニカ制御権」: 30秒ごとに制圧済みステージのクリア報酬を生産。
function grantAutoClearReward() {
    const lv = Number((state.relics && state.relics['relic_nsw']) || 0);
    if (lv <= 0)
        return;
    const faction = getCurrentFaction();
    const maxReached = state.maxReachedStages[faction.id] || 1;
    if (maxReached <= state.stage)
        return;
    try {
        const reward = Math.round((40 + state.stage * 22) * getEnemyFactionMult(faction, null).rewardMult * getPrestigeGoldMult() * getActiveSkillGoldMult() * getPrestigeEnemyScaling().rewardMult);
        if (reward > 0) {
            addGold(reward);
            showToast(`💰 ゲルマニカ制御権：制圧済みステージ報酬 +${formatMoney(reward)}`);
        }
    }
    catch (e) { }
}
setInterval(() => { try {
    grantAutoClearReward();
}
catch (e) { } }, 30000);
function handleEnemyDefeated(enemy) {
    SoundEngine.playEnemyExplode(enemy.isBoss);
    const gainGold = Math.max(1, Math.round(enemy.reward * getActiveSkillGoldMult()));
    addGold(gainGold);
    // 暗黒無限のボス撃破で「熱」を落とす（上限を超える強化の資源）。
    if (enemy.isBoss && getCurrentFaction().id === 'dark_endless') {
        state.heat = (Number(state.heat) || 0) + 1;
    }
    floatingTexts.push({
        x: enemy.x,
        y: enemy.y - enemy.radius - 18,
        text: `+${formatMoney(gainGold)}`,
        color: '#fde047',
        life: 42
    });
    const burstCount = enemy.isGrandBoss ? 36 : enemy.isBoss ? 24 : 10;
    for (let i = 0; i < burstCount; i++) {
        particles.push({
            x: enemy.x,
            y: enemy.y,
            vx: (Math.random() - 0.5) * (enemy.isGrandBoss ? 11 : enemy.isBoss ? 8 : 5),
            vy: (Math.random() - 0.5) * (enemy.isGrandBoss ? 11 : enemy.isBoss ? 8 : 5),
            color: i % 2 === 0 ? enemy.color : '#f59e0b',
            life: enemy.isGrandBoss ? 46 : enemy.isBoss ? 36 : 22
        });
    }
    if (enemy.isBoss) {
        screenShake = Math.max(screenShake, enemy.isGrandBoss ? 16 : 10);
        if (!state.bossRecords[enemy.id]) {
            state.bossRecords[enemy.id] = { seen: true, defeated: 1 };
        }
        else {
            state.bossRecords[enemy.id].seen = true;
            state.bossRecords[enemy.id].defeated = (state.bossRecords[enemy.id].defeated || 0) + 1;
        }
        triggerSephirahBossKillCallout(enemy);
        if (state.soldEscorts.includes(enemy.id)) {
            // 自動売却は手動売却（getEscortSellPrice）と同じ「基礎reward」基準にする。
            // 以前はステージで指数関数的に増える最終rewardを使っていたため、
            // 深層ステージを周回すると資金が爆発する不具合になっていた。
            const sellBonus = Math.max(50, getEscortSellPrice(enemy.id));
            addGold(sellBonus);
            showToast(`💰 ロック中機体「${enemy.name.replace(/【.*?】/, '')}」を即時自動売却 (+${formatMoney(sellBonus)})`);
        }
        else {
            registerEscortCapture(enemy.id, enemy.name.replace(/【.*?】/, ''));
        }
        if (enemy.isWeatherBoss) {
            const wItem = COLLECTIBLES.find(c => c.sourceType === 'weather' && c.bossId === enemy.id);
            if (wItem) {
                if (!wItem.maxLevel || (state.relics[wItem.id] || 0) < wItem.maxLevel) {
                    state.relics[wItem.id] = (state.relics[wItem.id] || 0) + 1;
                    showToast(`💎 天候ボス撃破！収集アイテム「${wItem.name} (Lv.${state.relics[wItem.id]})」を獲得！`);
                    syncSecretFactionUnlocks(true);
                }
            }
        }
        else {
            const colItem = COLLECTIBLES.find(c => c.sourceType === 'boss' && c.bossId === enemy.id);
            if (colItem && Math.random() < colItem.dropRate) {
                if (!colItem.maxLevel || (state.relics[colItem.id] || 0) < colItem.maxLevel) {
                    state.relics[colItem.id] = (state.relics[colItem.id] || 0) + 1;
                    showToast(`💎 奇跡のドロップ！収集アイテム「${colItem.name} (Lv.${state.relics[colItem.id]})」を獲得！`);
                    syncSecretFactionUnlocks(true);
                }
            }
        }
    }
}
function handleStageVictory() {
    state.inWave = false;
    state.waveStartedAt = 0;
    SoundEngine.playStageClear();
    const faction = getCurrentFaction();
    // ステージ周回報酬: 今回が何回目のクリアかを先に確定させ、報酬倍率を掛ける。
    const clearKey = getStageClearKey(faction.id, state.stage);
    const clearAttempt = getStageClearCount(faction.id, state.stage) + 1;
    const stageRewardMult = getStageRewardMultiplier(clearAttempt);
    const ticketReward = grantStageClearTickets(faction, state.stage, clearAttempt);
    const ticketMsg = formatTicketReward(ticketReward);
    if (!state.stageClearCounts || typeof state.stageClearCounts !== 'object')
        state.stageClearCounts = {};
    state.stageClearCounts[clearKey] = clearAttempt;
    // ステージクリア報酬も、敵の勢力倍率と同じ報酬補正で伸ばす
    const clearBonus = Math.round((40 + state.stage * 22) * getEnemyFactionMult(faction, null).rewardMult * getPrestigeGoldMult() * getActiveSkillGoldMult() * getPrestigeEnemyScaling().rewardMult * stageRewardMult);
    addGold(clearBonus);
    // 暗黒無限のステージクリアで「熱」を獲得（周回で上限を伸ばす）。
    if (faction.id === 'dark_endless') {
        state.heat = (Number(state.heat) || 0) + 2;
        showToast('🔥 熱 +2（上限を超える強化に使えます）');
    }
    // 勝利時は最大HPの30%だけ回復する（全回復はしない）
    state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.30));
    const currentMax = state.maxReachedStages[faction.id] || 1;
    if (state.stage >= currentMax) {
        state.maxReachedStages[faction.id] = faction.isEndless ? state.stage + 1 : Math.min(faction.stageCount, state.stage + 1);
    }
    // 到達した戦線に応じてセフィラ・機能タブを解放する（条件は progression.js に集約）。
    autoUnlockSephiroth(true);
    syncProgressionUI();
    const isFactionFinalClear = !faction.isEndless && state.stage >= faction.stageCount;
    if (isFactionFinalClear) {
        if (!state.clearedFactions.includes(faction.id)) {
            state.clearedFactions.push(faction.id);
            syncManufacturerGachaUnlocks();
        }
        // 転生条件は「今回の周回での制圧」だけを見るため、累積とは別に記録する。
        if (!Array.isArray(state.runClearedFactions))
            state.runClearedFactions = [];
        if (!state.runClearedFactions.includes(faction.id)) {
            state.runClearedFactions.push(faction.id);
        }
        const keyItem = BEACON_KEYS.find(k => k.factionId === faction.id);
        let keyMsg = '';
        if (keyItem && !state.beaconKeys[keyItem.id]) {
            state.beaconKeys[keyItem.id] = true;
            keyMsg = ` ＆ 🔑レリック「${keyItem.name}」獲得！`;
        }
        const unlockedAntarctica = checkAndUnlockAntarcticBase(false);
        if (unlockedAntarctica) {
            keyMsg += ' ＆ 🧊極秘戦線「Gewinner南極基地」解放！';
        }
        // キャンペーン順（campaignOrder）に沿って次の勢力を解放する。
        let nextFactionId = null;
        const curOrder = Number.isFinite(faction.campaignOrder) ? faction.campaignOrder : -1;
        if (curOrder >= 0) {
            // 未解禁の秘匿勢力は飛ばして次の通常勢力を解放する。
            let order = curOrder + 1;
            for (let guard = 0; guard < 50; guard++) {
                const nf = FACTIONS.find(f => f.campaignOrder === order);
                if (!nf)
                    break;
                const lockedSecret = nf.unlockRelic && !((state.relics && state.relics[nf.unlockRelic]) > 0);
                if (!lockedSecret) {
                    nextFactionId = nf.id;
                    break;
                }
                order++;
            }
        }
        syncSecretFactionUnlocks(true);
        if (nextFactionId && !state.unlockedFactions.includes(nextFactionId)) {
            state.unlockedFactions.push(nextFactionId);
        }
        // 南極基地クリアと同時に暗黒世界を開放し、最初の暗黒戦線（ビーコン基地）を解放。
        if (faction.id === 'ant' && !state.darkWorldUnlocked) {
            state.darkWorldUnlocked = true;
            if (!state.unlockedFactions.includes('gew_beacon'))
                state.unlockedFactions.push('gew_beacon');
            triggerCutin({
                tag: 'DIMENSIONAL BEACON ACTIVATED // ビーコン作動イベント発生',
                title: '新世界「暗黒世界」出現 ＆「Gewinnerビーコン基地」解放！',
                sub: 'ALL BEACON KEYS RESONATED // DARK WORLD TAB ADDED',
                speech: '「――9本のビーコンキーが南極中枢と共鳴し、次元境界が反転する！『🌐 世界』タブに新たなる次元【🌑 暗黒世界】が追加され、最初の戦線『Gewinnerビーコン基地』が出現した！」',
                themeColor: '#c084fc',
                isBoss: false,
                durationMs: 5400
            });
            showToast(`🌌 ビーコン作動イベント発生！「暗黒世界」タブが追加され「Gewinnerビーコン基地」が解放されました！ (+${formatMoney(clearBonus)})${ticketMsg}`);
            showEnemyPreviewTemporarily();
            updateHeaderUI();
            renderCurrentTab();
            saveGame(true);
            return;
        }
        const nextFaction = nextFactionId ? FACTIONS.find(f => f.id === nextFactionId) : null;
        if (nextFaction && !state.unlockedFactions.includes(nextFaction.id)) {
            state.unlockedFactions.push(nextFaction.id);
        }
        if (state.loopStage) {
            rollStageWeather(state.stage, faction.id, true);
            showToast(`🏆 ${faction.name} ST.${state.stage} 制圧＆装甲30%回復！(+${formatMoney(clearBonus)})${keyMsg} 周回継続${ticketMsg}`);
        }
        else if (nextFaction) {
            showToast(`🚩 チェックポイント更新！${faction.name} 制圧${keyMsg} → 新戦線「${nextFaction.name}」へ転進！${ticketMsg}`);
            switchFaction(nextFaction.id, true);
        }
        else {
            rollStageWeather(state.stage, faction.id, true);
            showToast(`👑 戦線完全制覇！(+${formatMoney(clearBonus)})${keyMsg}${ticketMsg}`);
        }
    }
    else {
        if (!state.loopStage) {
            state.stage += 1;
            state.factionStages[faction.id] = state.stage;
            if (faction.isEndless) {
                state.maxStage = Math.max(state.maxStage, state.stage);
            }
        }
        rollStageWeather(state.stage, faction.id, true);
        showToast(`✅ STAGE CLEAR! 装甲30%回復 ＆ 報酬 +${formatMoney(clearBonus)}（${Math.round(stageRewardMult * 100)}%）${ticketMsg}`);
    }
    if (state.autoMarch) {
        state.autoMarchTimer = 36;
    }
    showEnemyPreviewTemporarily();
    updateHeaderUI();
    renderCurrentTab();
    saveGame(true);
}
function handleStageDefeat() {
    state.inWave = false;
    state.totalDefeats = (state.totalDefeats || 0) + 1;
    state.waveStartedAt = 0;
    enemies = [];
    projectiles = [];
    waveSpawnQueue = [];
    bossUltimateEffects = [];
    // 敗北時は最大HPの40%まで回復して立て直す（全回復はしない）
    state.hp = Math.min(state.maxHp, Math.max(1, Math.round(state.maxHp * 0.40)));
    if (state.autoMarch) {
        if (state.stage > 1) {
            state.stage -= 1;
            state.factionStages[state.currentFactionId] = state.stage;
        }
        state.loopStage = true;
        state.autoMarchTimer = 45;
        rollStageWeather(state.stage, state.currentFactionId, false);
        syncPlaybackControlsUI();
        showToast(`⚠️ 装甲大破… AUTO防衛プロトコル作動：STAGE ${state.stage} へ後退し、装甲40%で自動周回へ移行します`);
    }
    else {
        rollStageWeather(state.stage, state.currentFactionId, false);
        showToast('⚠️ 装甲大破… 装甲40%まで応急復旧。兵装強化や編成を見直して再出撃せよ！');
    }
    showEnemyPreviewTemporarily();
    updateHeaderUI();
    renderCurrentTab();
    saveGame(true);
}
function updateWeatherAnimation() {
    const w = canvas.width || 800;
    const h = canvas.height || 260;
    const weather = getCurrentWeather();
    if (lightningFlash > 0) {
        lightningFlash *= 0.82;
        if (lightningFlash < 0.02) {
            lightningFlash = 0;
            lightningBolt = null;
        }
    }
    weatherParticles.forEach(p => {
        if (weather.id === 'rain') {
            p.x -= p.speed * 1.4;
            p.y += p.speed * 3.8;
            if (p.y > h) {
                p.y = -10;
                p.x = Math.random() * (w + 150);
            }
            if (p.x < -50) {
                p.x = w + 50;
            }
        }
        else if (weather.id === 'storm') {
            p.x -= p.speed * 3.2;
            p.y += p.speed * 4.4;
            if (p.y > h) {
                p.y = -10;
                p.x = Math.random() * (w + 250);
            }
            if (p.x < -80) {
                p.x = w + 80;
            }
        }
        else if (weather.id === 'snow') {
            p.phase += 0.04;
            p.x -= 0.6 + Math.sin(p.phase) * 0.7;
            p.y += p.speed * 0.45;
            if (p.y > h) {
                p.y = -8;
                p.x = Math.random() * (w + 80);
            }
            if (p.x < -20) {
                p.x = w + 20;
            }
        }
        else if (weather.id === 'cloudy') {
            p.x -= 0.45 + p.size * 0.12;
            if (p.x < -60)
                p.x = w + 60;
        }
        else {
            p.phase += 0.02;
            p.x += Math.cos(p.phase) * 0.25;
            p.y += Math.sin(p.phase) * 0.2;
            if (p.x > w)
                p.x = 0;
            if (p.x < 0)
                p.x = w;
            if (p.y > h * 0.75)
                p.y = 10;
        }
    });
}
function updateSimulation() {
    const w = canvas.width || 800;
    const h = canvas.height || 260;
    const frontX = getCarX(0) + 18;
    const weather = getCurrentWeather();
    updateWeatherAnimation();
    // 演出表示中は戦闘を止める（敵の接近・ボス必殺技・天候ダメージを進めない）
    if (isCutsceneActive())
        return;
    if (screenShake > 0)
        screenShake *= 0.85;
    if (screenShake < 0.2)
        screenShake = 0;
    wheelAngle += state.inWave ? 0.16 : 0.08;
    bgScroll += state.inWave ? 1.8 : 0.7;
    // 走行距離（m）を進める。一定距離ごとに敵が出現する仕組みの基準。
    // 速度倍率は gameLoop 側でステップ数が増えるため、ここでは等速で加算する。
    if (state.inWave) {
        marchMeters += MARCH_METERS_PER_FRAME;
        if (marchMeters >= STAGE_LENGTH_M)
            marchMeters = STAGE_LENGTH_M;
    }
    if (!state.inWave) {
        if (state.autoMarch) {
            if (state.autoMarchTimer > 0) {
                state.autoMarchTimer--;
            }
            else {
                startWave();
            }
        }
        return;
    }
    if (weather.stormSlip) {
        stormSlipTimer--;
        if (stormSlipTimer <= 0) {
            stormSlipTimer = 90;
            lightningFlash = 0.65;
            const boltX = w * (0.2 + Math.random() * 0.7);
            lightningBolt = [];
            let bx = boltX;
            let by = 0;
            while (by < h * 0.76) {
                lightningBolt.push({ x: bx, y: by });
                bx += (Math.random() - 0.5) * 34;
                by += 22 + Math.random() * 18;
            }
            SoundEngine.playThunder();
            const wb = getWeatherCollectibleBonuses();
            const allyResistMult = 1 - wb.stormSlipResist;
            const trainSlip = Math.max(1, Math.round(state.maxHp * 0.025 * getActiveSkillDamageTakenMult() * allyResistMult));
            state.hp = Math.max(0, state.hp - trainSlip);
            state.totalDamageTaken = (state.totalDamageTaken || 0) + trainSlip;
            floatingTexts.push({ x: getCarX(1), y: h * 0.58, text: `⛈️-${trainSlip}`, color: '#c084fc', life: 34 });
            if (state.hp <= 0) {
                handleStageDefeat();
                return;
            }
            allyEscorts.forEach(esc => {
                if (esc.hp <= 0)
                    return;
                const escSlip = Math.max(1, Math.round(esc.maxHp * 0.03 * allyResistMult));
                esc.hp = Math.max(0, esc.hp - escSlip);
                floatingTexts.push({ x: esc.x, y: esc.y - esc.radius - 10, text: `⛈️-${escSlip}`, color: '#c084fc', life: 30 });
            });
            enemies.forEach(e => {
                if (e.hp <= 0)
                    return;
                const ratio = e.isBoss ? 0.02 : 0.035;
                const eSlip = Math.max(2, Math.round(e.maxHp * ratio));
                damageEnemy(e, eSlip, '#c084fc');
            });
        }
    }
    updateSephirahAutoSkills();
    if (waveSpawnQueue.length > 0) {
        // 一定距離ごとに敵を出す。ボスは基本 BOSS_SPAWN_M まで待つが、
        // 雑魚をすべて片付けて残りがボスだけになったら早期に出現させる。
        // 敵数が少ないステージで終盤に何百mも空白が続くのを防ぐ。
        const nextType = waveSpawnQueue[0];
        const isBossNext = !!(ENEMY_TYPES[nextType] && ENEMY_TYPES[nextType].isBoss);
        const onlyBossesLeft = waveSpawnQueue.every(id => ENEMY_TYPES[id] && ENEMY_TYPES[id].isBoss);
        const bossGate = (onlyBossesLeft && enemies.length === 0)
            ? Math.max(BOSS_EARLY_SPAWN_MIN_M, Math.min(BOSS_SPAWN_M, marchMeters))
            : BOSS_SPAWN_M;
        const gate = isBossNext ? bossGate : nextSpawnMeters;
        if (marchMeters >= gate) {
            // 画面に同時滞在できる敵数に上限を設ける（処理落ち防止）
            if (enemies.length < getMaxAliveEnemies()) {
                waveSpawnQueue.shift();
                spawnEnemyUnit(nextType);
                nextSpawnMeters = Math.min(BOSS_SPAWN_M, marchMeters + ENEMY_SPAWN_INTERVAL_M);
            }
        }
    }
    state.cars.forEach(car => {
        fireCarSlot(car, CAR_SLOT_UPPER);
        fireCarSlot(car, CAR_SLOT_SIDE);
    });
    const escortFrontLineLimit = w * 0.88;
    allyEscorts.forEach((esc, idx) => {
        if (esc.hp <= 0)
            return;
        if (esc.attr === 'AIR') {
            esc.y = h * 0.25 + (idx % 3) * 14;
        }
        else if (esc.attr === 'SEA') {
            esc.y = h * 0.88 + (idx % 2) * 5;
        }
        else {
            esc.y = h * 0.71 - Math.min(6, esc.radius * 0.18) + (idx % 2) * 4;
        }
        const engagedEnemy = enemies.find(e => e.hp > 0 && e.attr === esc.attr && e.x - e.radius <= esc.x + esc.radius + 18 && e.x + e.radius >= esc.x - esc.radius);
        if (!engagedEnemy && esc.x < escortFrontLineLimit) {
            esc.x = Math.min(escortFrontLineLimit, esc.x + (esc.moveSpeed || 0.7));
            if (esc.attr === 'LAND' && Math.random() < 0.25) {
                particles.push({
                    x: esc.x - esc.radius * 0.6,
                    y: h * 0.75,
                    vx: -0.8 - Math.random() * 0.8,
                    vy: -0.4 - Math.random() * 0.6,
                    color: '#94a3b8',
                    life: 14
                });
            }
            else if (esc.attr === 'SEA' && Math.random() < 0.30) {
                particles.push({
                    x: esc.x - esc.radius * 0.7,
                    y: esc.y + 4,
                    vx: -1.0 - Math.random() * 0.8,
                    vy: -0.3 + (Math.random() - 0.5) * 0.5,
                    color: '#7dd3fc',
                    life: 16
                });
            }
            else if (esc.attr === 'AIR' && Math.random() < 0.30) {
                particles.push({
                    x: esc.x - esc.radius * 0.8,
                    y: esc.y,
                    vx: -1.4 - Math.random() * 1.0,
                    vy: (Math.random() - 0.5) * 0.4,
                    color: '#e0f2fe',
                    life: 14
                });
            }
        }
        if (esc.cdTimer > 0) {
            esc.cdTimer--;
            return;
        }
        let bestTarget = null;
        let bestScore = -Infinity;
        enemies.forEach(e => {
            if (e.hp <= 0)
                return;
            const d = e.x - esc.x;
            if (d <= 460 && d >= -80) {
                const sameDomainBonus = e.attr === esc.attr ? 500 : 0;
                const score = sameDomainBonus - Math.abs(d);
                if (score > bestScore) {
                    bestScore = score;
                    bestTarget = e;
                }
            }
        });
        if (bestTarget) {
            const dmg = Math.max(1, Math.round(esc.damage * getEffectiveWeatherAllyAtkMult()));
            const shotColor = esc.attr === 'AIR' ? '#38bdf8' : esc.attr === 'SEA' ? '#2dd4bf' : '#22d3ee';
            projectiles.push({
                weaponId: 'escort_shot',
                type: 'ESCORT',
                color: shotColor,
                multipliers: { LAND: 1.2, SEA: 1.2, AIR: 1.2 },
                damage: dmg,
                x: esc.x + esc.radius,
                y: esc.y,
                targetX: bestTarget.x,
                targetY: bestTarget.y,
                targetRef: bestTarget,
                speed: 16,
                isBeam: false,
                life: 60
            });
            esc.cdTimer = esc.cooldown;
        }
    });
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life--;
        if (p.life <= 0) {
            projectiles.splice(i, 1);
            continue;
        }
        if (p.isBeam) {
            if (!p.hitApplied) {
                p.hitApplied = true;
                if (p.targetRef && p.targetRef.hp > 0) {
                    const mult = p.multipliers[p.targetRef.attr] || 1.0;
                    damageEnemy(p.targetRef, Math.round(p.damage * mult), p.color);
                }
            }
            continue;
        }
        const tx = p.targetRef && p.targetRef.hp > 0 ? p.targetRef.x : p.targetX;
        const ty = p.targetRef && p.targetRef.hp > 0 ? p.targetRef.y : p.targetY;
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= p.speed + 10) {
            const hitTarget = (p.targetRef && p.targetRef.hp > 0)
                ? p.targetRef
                : enemies.find(e => e.hp > 0 && Math.hypot(e.x - tx, e.y - ty) <= e.radius + 18);
            if (hitTarget) {
                const mult = p.multipliers[hitTarget.attr] || 1.0;
                damageEnemy(hitTarget, Math.round(p.damage * mult), p.color);
            }
            for (let k = 0; k < 4; k++) {
                particles.push({
                    x: tx,
                    y: ty,
                    vx: (Math.random() - 0.5) * 4,
                    vy: (Math.random() - 0.5) * 4,
                    color: p.color,
                    life: 14
                });
            }
            projectiles.splice(i, 1);
        }
        else {
            p.x += (dx / dist) * p.speed;
            p.y += (dy / dist) * p.speed;
        }
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
            enemies.splice(i, 1);
            continue;
        }
        // 固有必殺技（大ボスに限らず、必殺技データを持つ敵は発動する。例: egy_n20）
        if (e.ultMaxCd > 0) {
            if (e.entranceUltDelay > 0) {
                e.entranceUltDelay--;
                if (e.entranceUltDelay === 0) {
                    triggerGrandBossUltimate(e, true);
                    if (!state.inWave)
                        return;
                }
            }
            else if (e.ultCd > 0) {
                e.ultCd--;
                if (e.ultCd <= 0) {
                    e.ultCd = e.ultMaxCd || 360;
                    triggerGrandBossUltimate(e, false);
                    if (!state.inWave)
                        return;
                }
            }
        }
        // ボス固有特性: 自己修復・増援召喚・激昂
        const trait = e.trait;
        if (trait) {
            if (trait.regenPct && trait.regenInterval && e.traitRegenTimer > 0) {
                e.traitRegenTimer--;
                if (e.traitRegenTimer <= 0) {
                    e.traitRegenTimer = trait.regenInterval;
                    if (e.hp > 0 && e.hp < e.maxHp) {
                        const heal = Math.max(1, Math.round(e.maxHp * trait.regenPct));
                        e.hp = Math.min(e.maxHp, e.hp + heal);
                        floatingTexts.push({ x: e.x, y: e.y - e.radius - 24, text: `✨+${heal}`, color: '#34d399', life: 40 });
                    }
                }
            }
            if (trait.summonInterval && trait.summonType && (e.traitSummons || 0) < (trait.summonMax || 1)) {
                e.traitSummonTimer = (e.traitSummonTimer || trait.summonInterval) - 1;
                if (e.traitSummonTimer <= 0) {
                    e.traitSummonTimer = trait.summonInterval;
                    spawnEnemyUnit(trait.summonType);
                    e.traitSummons = (e.traitSummons || 0) + 1;
                    showToast(`🌀 ${e.name.replace(/【.*?】/, '')} が増援を召喚！`);
                }
            }
        }
        const enraged = !!(trait && trait.enrageHp && (e.hp / e.maxHp) <= trait.enrageHp);
        const traitContactMult = (trait && trait.contactDmgMult ? trait.contactDmgMult : 1) * (enraged && trait.enrageAtkMult ? trait.enrageAtkMult : 1);
        const traitAttackIntervalMult = trait && trait.attackIntervalMult ? trait.attackIntervalMult : 1;
        const blocker = allyEscorts.find(esc => esc.hp > 0 && esc.attr === e.attr && e.x - e.radius <= esc.x + esc.radius + 18 && e.x + e.radius >= esc.x - esc.radius);
        if (blocker) {
            e.attackCd = (e.attackCd || 0) - 1;
            if (e.attackCd <= 0) {
                // 列車本体への被弾と同じく、電磁障壁を適用してから最小1ダメージで丸める
                const escortTaken = Math.max(1, Math.round(e.damage * traitContactMult * getActiveSkillDamageTakenMult()));
                blocker.hp = Math.max(0, blocker.hp - escortTaken);
                e.attackCd = Math.max(1, Math.round(45 * traitAttackIntervalMult));
                particles.push({
                    x: blocker.x + blocker.radius * 0.5,
                    y: blocker.y,
                    vx: (Math.random() - 0.5) * 4,
                    vy: (Math.random() - 0.5) * 4,
                    color: '#22d3ee',
                    life: 14
                });
                if (blocker.hp <= 0) {
                    blocker.hp = 0;
                    floatingTexts.push({
                        x: blocker.x,
                        y: blocker.y - blocker.radius - 26,
                        text: '💥 大破',
                        color: '#f43f5e',
                        life: 64
                    });
                    showToast(`💥 護衛機「${blocker.name}」大破`);
                }
            }
            continue;
        }
        if (e.x - e.radius <= frontX) {
            e.attackCd = (e.attackCd || 0) - 1;
            if (e.attackCd <= 0) {
                const rawDmg = e.damage * traitContactMult * getActiveSkillDamageTakenMult();
                const finalDmg = Math.max(1, Math.round(rawDmg));
                state.hp = Math.max(0, state.hp - finalDmg);
                state.totalDamageTaken = (state.totalDamageTaken || 0) + finalDmg;
                e.attackCd = Math.max(1, Math.round(48 * traitAttackIntervalMult));
                SoundEngine.playTrainDamage();
                screenShake = Math.max(screenShake, e.isBoss ? 8 : 3);
                floatingTexts.push({
                    x: frontX - 8,
                    y: h * 0.60,
                    text: `-${finalDmg}`,
                    color: '#f87171',
                    life: 32
                });
                if (state.hp <= 0) {
                    handleStageDefeat();
                    return;
                }
            }
        }
        else {
            e.x -= e.speed * (enraged && trait.enrageSpeedMult ? trait.enrageSpeedMult : 1);
        }
    }
    for (let i = bossUltimateEffects.length - 1; i >= 0; i--) {
        bossUltimateEffects[i].life--;
        if (bossUltimateEffects[i].life <= 0) {
            bossUltimateEffects.splice(i, 1);
        }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        if (pt.life <= 0)
            particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y -= 0.75;
        ft.life--;
        if (ft.life <= 0)
            floatingTexts.splice(i, 1);
    }
    if (waveSpawnQueue.length === 0 && enemies.length === 0) {
        handleStageVictory();
    }
}
// 敵ユニット＆ボス固有シルエット描画関数
function drawEnemySprite(ctx, unit, x, y, faction) {
    ctx.save();
    ctx.translate(x, y);
    const r = unit.radius || 14;
    const id = unit.id;
    const color = unit.color || '#94a3b8';
    // 新規追加勢力（atl/seh/afn/dpf/ohw）は素体が右向きで描かれているため、
    // 既存勢力に合わせて左向きに反転する（鹵獲機が敵に背を向ける問題の修正）。
    if (typeof id === 'string' && /^(atl|seh|afn|dpf|ohw|nsw|nor|inca|gbr|qlpo|ssu|sibr|spr|egy|mrb|cpla|kug|xnh|roc|xng)_/.test(id)) {
        ctx.scale(-1, 1);
    }
    if (!unit.isBoss) {
        switch (id) {
            case 'infantry':
                ctx.fillStyle = '#365314';
                ctx.fillRect(-10, -4, 20, 9);
                ctx.fillStyle = '#a3e635';
                ctx.fillRect(-7, -8, 12, 4);
                ctx.fillRect(-14, -7, 8, 2);
                break;
            case 'tank':
                ctx.fillStyle = '#1a2e05';
                ctx.fillRect(-16, -2, 32, 9);
                ctx.fillStyle = '#4d7c0f';
                ctx.beginPath();
                ctx.moveTo(-13, -2);
                ctx.lineTo(-8, -9);
                ctx.lineTo(10, -9);
                ctx.lineTo(14, -2);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#84cc16';
                ctx.fillRect(-22, -7, 15, 2.8);
                break;
            case 'jet':
                ctx.fillStyle = '#0369a1';
                ctx.beginPath();
                ctx.moveTo(-16, 0);
                ctx.lineTo(12, -5);
                ctx.lineTo(15, 0);
                ctx.lineTo(12, 5);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.moveTo(-2, -2);
                ctx.lineTo(8, -11);
                ctx.lineTo(11, -2);
                ctx.moveTo(-2, 2);
                ctx.lineTo(8, 11);
                ctx.lineTo(11, 2);
                ctx.fill();
                break;
            case 'gunship':
                ctx.fillStyle = '#075985';
                ctx.beginPath();
                ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#7dd3fc';
                ctx.fillRect(-18, -9, 36, 2);
                ctx.fillRect(10, -3, 10, 4);
                break;
            case 'destroyer':
                ctx.fillStyle = '#115e59';
                ctx.beginPath();
                ctx.moveTo(-20, 2);
                ctx.lineTo(-14, -5);
                ctx.lineTo(18, -5);
                ctx.lineTo(20, 2);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#2dd4bf';
                ctx.fillRect(-4, -12, 10, 7);
                ctx.fillRect(-16, -8, 8, 2.5);
                break;
            default:
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fill();
                break;
        }
        ctx.restore();
        return;
    }
    ctx.shadowColor = color;
    ctx.shadowBlur = unit.isGrandBoss ? 18 : 10;
    switch (id) {
        case 'wboss_clear': {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#f59e0b';
            for (let k = 0; k < 12; k++) {
                const a = (Math.PI * 2 / 12) * k;
                ctx.save();
                ctx.rotate(a);
                ctx.beginPath();
                ctx.moveTo(14, 0);
                ctx.lineTo(r * 1.18, -4);
                ctx.lineTo(r * 1.18, 4);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(0, 0, 13, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'wboss_rain': {
            ctx.fillStyle = '#0369a1';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 4);
            ctx.quadraticCurveTo(-r * 0.4, -18, r * 0.6, -12);
            ctx.lineTo(r * 1.35, -20);
            ctx.lineTo(r * 1.1, 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(-14, -12);
            ctx.lineTo(-4, -24);
            ctx.lineTo(6, -12);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#bae6fd';
            ctx.beginPath();
            ctx.arc(-r * 0.8, -2, 3, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'wboss_snow': {
            ctx.fillStyle = '#0e7490';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 6);
            ctx.lineTo(-r * 0.7, -14);
            ctx.lineTo(r * 0.8, -14);
            ctx.lineTo(r * 1.2, 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(22, -r * 0.9);
            ctx.lineTo(14, -6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ecfeff';
            ctx.fillRect(-r * 1.35, -10, r * 0.8, 4);
            break;
        }
        case 'wboss_storm': {
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-r, -12);
            ctx.lineTo(0, -24);
            ctx.lineTo(r, -12);
            ctx.lineTo(r * 0.8, 12);
            ctx.lineTo(-r * 0.8, 12);
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#581c87';
            ctx.fillRect(-22, -10, 44, 20);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'pol_mid': {
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(-r, -6, r * 2, 16);
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(-r - 7, 10);
            ctx.lineTo(-r, -4);
            ctx.lineTo(-r, 10);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(-10, -16, 20, 10);
            ctx.fillRect(-26, -13, 18, 4);
            break;
        }
        case 'pol_final': {
            ctx.fillStyle = '#172554';
            ctx.fillRect(-r, -6, r * 2.1, 18);
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(-16, -18, 32, 12);
            ctx.fillStyle = '#60a5fa';
            ctx.fillRect(-34, -16, 20, 3);
            ctx.fillRect(-36, -12, 22, 3);
            ctx.fillRect(-34, -8, 20, 3);
            ctx.fillStyle = '#93c5fd';
            ctx.beginPath();
            ctx.arc(-16, -28, 5, 0, Math.PI * 2);
            ctx.arc(14, -28, 5, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'un_mid': {
            ctx.fillStyle = '#431407';
            ctx.fillRect(-r, -4, r * 2.1, 16);
            ctx.fillStyle = '#ea580c';
            ctx.fillRect(-18, -14, 34, 10);
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(-10, -23, 20, 9);
            ctx.fillRect(-34, -11, 18, 4);
            ctx.fillRect(-28, -20, 20, 4);
            break;
        }
        case 'un_n10': {
            ctx.fillStyle = '#115e59';
            ctx.beginPath();
            ctx.moveTo(-r * 1.2, 4);
            ctx.lineTo(-r * 0.9, -8);
            ctx.lineTo(r * 1.1, -8);
            ctx.lineTo(r * 1.2, 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#2dd4bf';
            ctx.fillRect(-r * 1.0, -11, r * 2.0, 3);
            ctx.fillStyle = '#0f766e';
            ctx.fillRect(6, -22, 14, 11);
            break;
        }
        case 'un_n20': {
            ctx.fillStyle = '#1d4ed8';
            ctx.beginPath();
            ctx.moveTo(-r * 1.2, 0);
            ctx.lineTo(r * 0.8, -8);
            ctx.lineTo(r * 1.1, 0);
            ctx.lineTo(r * 0.8, 8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.moveTo(4, -3);
            ctx.lineTo(-12, -20);
            ctx.lineTo(-4, -3);
            ctx.moveTo(4, 3);
            ctx.lineTo(-12, 20);
            ctx.lineTo(-4, 3);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'un_final': {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(244, 63, 94, 0.75)';
            for (let k = 0; k < 6; k++) {
                const ang = (Math.PI * 2 / 6) * k;
                ctx.save();
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.moveTo(10, 0);
                ctx.lineTo(r * 1.15, -7);
                ctx.lineTo(r * 1.25, 0);
                ctx.lineTo(r * 1.15, 7);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.fillStyle = '#fff1f2';
            ctx.beginPath();
            ctx.arc(0, 0, 11, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'usa_mid': {
            ctx.fillStyle = '#1e3a8a';
            ctx.beginPath();
            ctx.moveTo(-r * 1.1, 8);
            ctx.lineTo(-r * 0.8, -5);
            ctx.lineTo(r * 0.9, -5);
            ctx.lineTo(r * 1.1, 8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(-14, -15, 28, 10);
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(-r * 1.35, -12, r * 0.95, 4);
            break;
        }
        case 'usa_n10': {
            ctx.fillStyle = '#172554';
            ctx.fillRect(-r * 1.25, -7, r * 2.5, 13);
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(-r * 1.3, -10, r * 2.6, 3);
            ctx.fillStyle = '#60a5fa';
            for (let t = -12; t <= 18; t += 10) {
                ctx.fillRect(t, -20, 6, 10);
            }
            break;
        }
        case 'usa_n20': {
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 0);
            ctx.lineTo(r * 0.7, -r * 0.85);
            ctx.lineTo(r * 0.4, -r * 0.35);
            ctx.lineTo(r * 0.9, 0);
            ctx.lineTo(r * 0.4, r * 0.35);
            ctx.lineTo(r * 0.7, r * 0.85);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            break;
        }
        case 'usa_final': {
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(-16, 4, 11, 22);
            ctx.fillRect(5, 4, 11, 22);
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(-22, -20, 44, 26);
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(-12, -32, 24, 12);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(-14, -28, 16, 4);
            ctx.fillStyle = '#f97316';
            ctx.fillRect(-34, -24, 12, 16);
            break;
        }
        case 'chn_mid': {
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(-r, -5, r * 2, 15);
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(-16, -5);
            ctx.lineTo(-8, -16);
            ctx.lineTo(14, -16);
            ctx.lineTo(18, -5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-r * 1.35, -13, r * 1.0, 3.5);
            break;
        }
        case 'chn_n10': {
            ctx.fillStyle = '#7f1d1d';
            ctx.beginPath();
            ctx.moveTo(-r * 1.25, 4);
            ctx.lineTo(-r * 1.25, -13);
            ctx.lineTo(-r * 0.6, -8);
            ctx.lineTo(r * 1.2, -8);
            ctx.lineTo(r * 1.25, 4);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-r * 1.15, -11);
            ctx.lineTo(r * 0.9, -9);
            ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(8, -21, 14, 13);
            break;
        }
        case 'chn_n20': {
            ctx.fillStyle = '#b91c1c';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 0);
            ctx.lineTo(r * 0.95, -r * 0.65);
            ctx.lineTo(r * 0.7, 0);
            ctx.lineTo(r * 0.95, r * 0.65);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.fillRect(r * 0.75, -5, 16, 10);
            break;
        }
        case 'chn_final': {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(10, -4, r * 0.78, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(-16, -16, 36, 26);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(-r * 1.3, -15, r * 1.1, 6);
            ctx.fillRect(-r * 1.3, -3, r * 1.1, 6);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(-r * 1.2, -9, r * 0.9, 5);
            break;
        }
        case 'isl_mid': {
            ctx.fillStyle = '#065f46';
            ctx.fillRect(-r, -4, r * 2, 15);
            ctx.fillStyle = '#10b981';
            ctx.beginPath();
            ctx.arc(0, -4, 16, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.moveTo(0, -28);
            ctx.lineTo(-5, -18);
            ctx.lineTo(5, -18);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(-r * 1.3, -10, r * 0.9, 4);
            break;
        }
        case 'isl_n10': {
            ctx.fillStyle = '#047857';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, -2);
            ctx.quadraticCurveTo(-r * 0.8, 8, r * 1.2, 6);
            ctx.lineTo(r * 1.1, -8);
            ctx.lineTo(-r * 0.9, -8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-8, -20, 18, 12);
            break;
        }
        case 'isl_n20': {
            ctx.fillStyle = '#d97706';
            ctx.beginPath();
            ctx.moveTo(-r * 1.2, 0);
            ctx.quadraticCurveTo(-4, -r * 0.9, r * 0.9, -r * 0.7);
            ctx.lineTo(r * 0.5, 0);
            ctx.lineTo(r * 0.9, r * 0.7);
            ctx.quadraticCurveTo(-4, r * 0.9, -r * 1.2, 0);
            ctx.fill();
            break;
        }
        case 'isl_final': {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(4, 0, r * 0.85, Math.PI * 0.3, Math.PI * 1.7);
            ctx.stroke();
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(-4, 0, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(-4, 0, 7, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'rus_mid': {
            ctx.fillStyle = '#334155';
            ctx.fillRect(-r * 1.15, -4, r * 2.3, 16);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-16, -18, 36, 14);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(-r * 1.4, -16, r * 1.1, 7);
            break;
        }
        case 'rus_n10': {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-r * 1.2, -6, r * 2.4, 12);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-6, -16, 20, 10);
            ctx.fillRect(-2, -24, 12, 8);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-24, -6);
            ctx.lineTo(-30, -15);
            ctx.moveTo(-18, -6);
            ctx.lineTo(-24, -15);
            ctx.stroke();
            break;
        }
        case 'rus_n20': {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 0);
            ctx.lineTo(r * 1.0, -4);
            ctx.lineTo(r * 1.1, 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(-4, -2);
            ctx.lineTo(16, -r * 0.85);
            ctx.lineTo(22, -2);
            ctx.moveTo(-4, 2);
            ctx.lineTo(16, r * 0.85);
            ctx.lineTo(22, 2);
            ctx.fill();
            break;
        }
        case 'rus_final': {
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
                const a = (Math.PI / 3) * k;
                const px = Math.cos(a) * r * 0.92;
                const py = Math.sin(a) * r * 0.92;
                if (k === 0)
                    ctx.moveTo(px, py);
                else
                    ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(-18, -14, 36, 28);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(-r * 1.15, -5, r * 0.9, 10);
            break;
        }
        case 'eu_mid': {
            ctx.fillStyle = '#312e81';
            ctx.beginPath();
            ctx.moveTo(-r * 1.1, 4);
            ctx.lineTo(-r * 0.8, -8);
            ctx.lineTo(r * 0.9, -8);
            ctx.lineTo(r * 1.0, 8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#6366f1';
            ctx.fillRect(-12, -17, 26, 9);
            ctx.fillStyle = '#a5b4fc';
            ctx.fillRect(-r * 1.3, -14, r * 0.95, 3.5);
            break;
        }
        case 'eu_n10': {
            ctx.fillStyle = '#3730a3';
            ctx.fillRect(-r * 1.25, -7, r * 2.5, 13);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-8, -22, 22, 15);
            ctx.fillStyle = '#818cf8';
            ctx.fillRect(-26, -13, 14, 6);
            break;
        }
        case 'eu_n20': {
            ctx.fillStyle = '#c084fc';
            ctx.fillRect(-r * 1.35, -3, r * 2.5, 6);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-4, -r * 0.85, 8, r * 1.7);
            break;
        }
        case 'eu_final': {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            for (let k = 0; k < 12; k++) {
                const a = (Math.PI * 2 / 12) * k;
                ctx.beginPath();
                ctx.arc(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, 2.3, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#4f46e5';
            ctx.fillRect(-r * 1.15, -5, r * 2.1, 10);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(4, -18, 7, 36);
            break;
        }
        case 'ter_mid': {
            ctx.fillStyle = '#0e7490';
            ctx.fillRect(-r, -6, r * 2, 12);
            ctx.fillStyle = '#22d3ee';
            ctx.fillRect(-r * 0.9, 8, r * 1.8, 3);
            ctx.fillRect(-r * 1.3, -12, r * 1.0, 3);
            ctx.fillRect(-r * 1.3, -7, r * 1.0, 3);
            break;
        }
        case 'ter_n10': {
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.3, r * 0.55, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#155e75';
            ctx.beginPath();
            ctx.moveTo(-r * 1.15, 0);
            ctx.lineTo(-r * 0.7, -10);
            ctx.lineTo(r * 1.0, -10);
            ctx.lineTo(r * 1.1, 6);
            ctx.lineTo(-r * 0.7, 6);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'ter_n20': {
            ctx.fillStyle = '#0891b2';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 0);
            ctx.lineTo(r * 0.9, -7);
            ctx.lineTo(r * 0.9, 7);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(14, -r * 0.9);
            ctx.lineTo(20, -4);
            ctx.moveTo(0, 4);
            ctx.lineTo(14, r * 0.9);
            ctx.lineTo(20, 4);
            ctx.fill();
            break;
        }
        case 'ter_final': {
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(52, 211, 153, 0.7)';
            for (let k = 0; k < 8; k++) {
                const a = (Math.PI * 2 / 8) * k;
                ctx.save();
                ctx.rotate(a);
                ctx.beginPath();
                ctx.moveTo(12, 0);
                ctx.lineTo(r * 1.12, -5);
                ctx.lineTo(r * 1.12, 5);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.fillStyle = '#ecfdf5';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'corp_mid': {
            ctx.fillStyle = '#18181b';
            ctx.fillRect(-r, -6, r * 2, 16);
            ctx.fillStyle = '#eab308';
            ctx.fillRect(-14, -18, 28, 12);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(-r * 1.35, -15, r * 1.0, 3);
            ctx.fillRect(-r * 1.35, -10, r * 1.0, 3);
            break;
        }
        case 'corp_n10': {
            ctx.fillStyle = '#27272a';
            ctx.fillRect(-r * 1.25, -8, r * 2.5, 14);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-16, -22, 12, 14);
            ctx.fillRect(0, -26, 12, 18);
            ctx.fillRect(16, -20, 10, 12);
            break;
        }
        case 'corp_n20': {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 0);
            ctx.lineTo(0, -r * 0.75);
            ctx.lineTo(r * 1.2, 0);
            ctx.lineTo(0, r * 0.75);
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'corp_final': {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#18181b';
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.85);
            ctx.lineTo(r * 0.85, r * 0.65);
            ctx.lineTo(-r * 0.85, r * 0.65);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(0, 2, 10, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'gew_mid': {
            ctx.fillStyle = '#1f050a';
            ctx.fillRect(-r * 1.15, -5, r * 2.3, 15);
            ctx.fillStyle = '#e11d48';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 10);
            ctx.lineTo(-r * 1.0, -8);
            ctx.lineTo(r * 0.8, -8);
            ctx.lineTo(r * 1.0, 10);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fda4af';
            ctx.fillRect(-r * 1.4, -14, r * 1.1, 4);
            break;
        }
        case 'gew_n10': {
            ctx.fillStyle = '#090d16';
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.3, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#e11d48';
            ctx.fillRect(-8, -16, 16, 9);
            break;
        }
        case 'gew_n20': {
            ctx.fillStyle = '#4c0519';
            ctx.beginPath();
            ctx.moveTo(-r * 1.25, 0);
            ctx.lineTo(0, -r * 0.85);
            ctx.lineTo(r * 1.25, 0);
            ctx.lineTo(0, r * 0.85);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 2;
            ctx.stroke();
            break;
        }
        case 'gew_final': {
            ctx.fillStyle = '#09090b';
            ctx.fillRect(-r * 1.1, -18, r * 2.2, 30);
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(-r * 1.1, -18, r * 2.2, 30);
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(-8, -4, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fecdd3';
            ctx.fillRect(-r * 1.4, -10, r * 0.8, 5);
            break;
        }
        case 'ant_mid': {
            ctx.fillStyle = '#0c4a6e';
            ctx.fillRect(-r, -7, r * 2, 16);
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(-r * 1.45, 2);
            ctx.lineTo(-r, -9);
            ctx.lineTo(-r, 11);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'ant_n10': {
            ctx.fillStyle = '#075985';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 6);
            ctx.lineTo(-r * 1.0, -9);
            ctx.lineTo(r * 1.2, -9);
            ctx.lineTo(r * 1.25, 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#bae6fd';
            ctx.fillRect(-10, -21, 22, 12);
            break;
        }
        case 'ant_n20': {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 0);
            ctx.lineTo(r * 0.8, -r * 0.8);
            ctx.lineTo(r * 0.5, 0);
            ctx.lineTo(r * 0.8, r * 0.8);
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.arc(0, 0, 8, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'ant_final': {
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#f0f9ff';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'saf_mid': {
            ctx.fillStyle = '#4b532e';
            ctx.fillRect(-r * 1.15, -5, r * 2.3, 16);
            ctx.fillStyle = '#737c45';
            ctx.beginPath();
            ctx.moveTo(-r * 1.15, 10);
            ctx.lineTo(-r * 0.95, -8);
            ctx.lineTo(r * 0.8, -8);
            ctx.lineTo(r * 1.15, 10);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#a3a34a';
            ctx.fillRect(6, -20, 24, 12);
            ctx.fillRect(24, -16, 18, 4);
            ctx.fillStyle = '#c2b76b';
            ctx.fillRect(-28, -14, 18, 5);
            ctx.fillRect(-22, -23, 12, 7);
            ctx.fillStyle = '#272b1c';
            ctx.fillRect(-r * 1.2, 12, r * 2.4, 5);
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.arc(-8, -15, 3, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'saf_n10': {
            ctx.fillStyle = '#626b3a';
            ctx.fillRect(-r * 1.3, -6, r * 2.6, 18);
            ctx.fillStyle = '#8b9250';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 12);
            ctx.lineTo(-r * 0.95, -12);
            ctx.lineTo(r * 1.0, -12);
            ctx.lineTo(r * 1.3, 12);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#b3a85b';
            ctx.fillRect(18, -24, 28, 14);
            ctx.fillRect(36, -19, 24, 5);
            ctx.fillStyle = '#a3a34a';
            ctx.fillRect(-30, -20, 22, 10);
            ctx.fillRect(-30, -16, 18, 4);
            ctx.fillStyle = '#394126';
            ctx.fillRect(-4, -30, 22, 12);
            ctx.fillStyle = '#eab308';
            ctx.fillRect(4, -26, 8, 3);
            ctx.fillStyle = '#25291a';
            ctx.fillRect(-r * 1.35, 13, r * 2.7, 6);
            break;
        }
        case 'saf_n20': {
            ctx.fillStyle = '#6b5634';
            ctx.fillRect(-r * 1.3, -5, r * 2.6, 18);
            ctx.fillStyle = '#8c7040';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 12);
            ctx.lineTo(-r * 1.1, -13);
            ctx.lineTo(r * 1.1, -13);
            ctx.lineTo(r * 1.3, 12);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#c0a05a';
            ctx.fillRect(20, -25, 32, 13);
            ctx.fillRect(38, -20, 28, 5);
            ctx.fillStyle = '#b28a47';
            ctx.fillRect(-36, -22, 26, 12);
            ctx.fillRect(-30, -18, 24, 4);
            ctx.fillStyle = '#9c854c';
            ctx.fillRect(-5, -30, 24, 12);
            ctx.fillRect(10, -26, 20, 4);
            ctx.fillStyle = '#3e3424';
            ctx.fillRect(-2, -38, 16, 8);
            ctx.fillStyle = '#eab308';
            ctx.fillRect(4, -35, 5, 2);
            ctx.fillStyle = '#252319';
            ctx.fillRect(-r * 1.35, 13, r * 2.7, 6);
            break;
        }
        case 'saf_final': {
            ctx.fillStyle = '#424a2b';
            ctx.fillRect(-r * 1.4, -7, r * 2.8, 20);
            ctx.fillStyle = '#626b3a';
            ctx.beginPath();
            ctx.moveTo(-r * 1.4, 13);
            ctx.lineTo(-r * 1.2, -15);
            ctx.lineTo(r * 1.15, -15);
            ctx.lineTo(r * 1.4, 13);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#b3a85b';
            ctx.fillRect(24, -29, 36, 15);
            ctx.fillRect(46, -24, 32, 6);
            ctx.fillStyle = '#a3a34a';
            ctx.fillRect(10, -19, 24, 10);
            ctx.fillRect(22, -15, 22, 4);
            ctx.fillStyle = '#a38d4b';
            ctx.fillRect(-48, -27, 34, 14);
            ctx.fillRect(-40, -22, 30, 5);
            ctx.fillStyle = '#b3a85b';
            ctx.fillRect(-28, -16, 22, 10);
            ctx.fillRect(-22, -12, 18, 4);
            ctx.fillStyle = '#333b25';
            ctx.fillRect(-4, -42, 30, 16);
            ctx.fillRect(2, -49, 18, 7);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(10, -37, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#202318';
            ctx.fillRect(-r * 1.45, 14, r * 2.9, 7);
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.arc(r * 1.15, 4, 4, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'gwb_mid': {
            ctx.fillStyle = '#2a0512';
            ctx.fillRect(-r * 1.15, -6, r * 2.3, 16);
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 2;
            ctx.strokeRect(-r * 1.15, -6, r * 2.3, 16);
            ctx.fillStyle = '#e879f9';
            ctx.fillRect(-r * 1.4, -14, r * 1.1, 5);
            break;
        }
        case 'gwb_n10': {
            ctx.fillStyle = '#180529';
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.35, 11, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#a855f7';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(-10, -20, 20, 11);
            break;
        }
        case 'gwb_n20': {
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.95);
            ctx.lineTo(r * 1.1, 0);
            ctx.lineTo(0, r * 0.95);
            ctx.lineTo(-r * 1.1, 0);
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(0, 0, 10, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'gwb_final': {
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#09090b';
            ctx.fillRect(-r * 1.05, -16, r * 2.1, 28);
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 2;
            ctx.strokeRect(-r * 1.05, -16, r * 2.1, 28);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(0, -2, 10, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'drk_mid': {
            ctx.fillStyle = '#2e1065';
            ctx.fillRect(-r * 1.1, -8, r * 2.2, 18);
            ctx.fillStyle = '#a855f7';
            ctx.beginPath();
            ctx.moveTo(-r * 1.4, -12);
            ctx.lineTo(-r * 0.6, -22);
            ctx.lineTo(0, -8);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'drk_n10': {
            ctx.fillStyle = '#1e1b4b';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 4);
            ctx.lineTo(-r * 0.9, -12);
            ctx.lineTo(r * 1.2, -12);
            ctx.lineTo(r * 1.3, 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#c084fc';
            ctx.fillRect(-12, -24, 24, 12);
            break;
        }
        case 'drk_n20': {
            ctx.fillStyle = 'rgba(192, 132, 252, 0.78)';
            for (let k = 0; k < 10; k++) {
                const a = (Math.PI * 2 / 10) * k;
                ctx.save();
                ctx.rotate(a);
                ctx.beginPath();
                ctx.moveTo(8, 0);
                ctx.lineTo(r * 1.2, -5);
                ctx.lineTo(r * 1.2, 5);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.fillStyle = '#09090b';
            ctx.beginPath();
            ctx.arc(0, 0, 11, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'atl_mid': {
            ctx.fillStyle = '#164e63';
            ctx.beginPath();
            ctx.moveTo(-r * 1.25, 0);
            ctx.lineTo(-r * 0.85, -r * 0.42);
            ctx.lineTo(r * 0.85, -r * 0.42);
            ctx.lineTo(r * 1.3, 0);
            ctx.lineTo(r * 0.85, r * 0.42);
            ctx.lineTo(-r * 0.85, r * 0.42);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#0e7490';
            ctx.fillRect(-r * 0.25, -r * 0.75, r * 0.55, r * 0.36);
            ctx.fillStyle = '#67e8f9';
            ctx.fillRect(-r * 0.12, -r * 0.83, r * 0.28, r * 0.12);
            ctx.fillStyle = '#bae6fd';
            ctx.fillRect(r * 0.75, -r * 0.20, r * 0.35, r * 0.12);
            ctx.fillRect(r * 0.75, r * 0.08, r * 0.35, r * 0.12);
            ctx.fillStyle = '#083344';
            ctx.fillRect(-r * 1.30, -r * 0.12, r * 0.22, r * 0.24);
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(-r * 0.1, 0, r * 0.13, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'atl_n10': {
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 0);
            ctx.lineTo(-r * 1.05, -r * 0.42);
            ctx.lineTo(r * 1.05, -r * 0.42);
            ctx.lineTo(r * 1.35, 0);
            ctx.lineTo(r * 1.05, r * 0.42);
            ctx.lineTo(-r * 1.05, r * 0.42);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-r * 0.95, -r * 0.35, r * 1.9, r * 0.55);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(r * 0.35, -r * 0.65, r * 0.45, r * 0.30);
            ctx.fillRect(r * 0.65, -r * 0.58, r * 0.55, r * 0.10);
            ctx.fillRect(r * 0.65, -r * 0.45, r * 0.55, r * 0.10);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-r * 0.90, -r * 0.60, r * 0.42, r * 0.30);
            ctx.fillRect(-r * 1.10, -r * 0.55, r * 0.38, r * 0.09);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-r * 0.25, -r * 0.85, r * 0.55, r * 0.45);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 0.08, -r * 0.98, r * 0.20, r * 0.12);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-r * 0.20, r * 0.12, r * 0.50, r * 0.20);
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(0, r * 0.25, r * 0.10, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'atl_n20': {
            ctx.fillStyle = '#1e3a8a';
            ctx.beginPath();
            ctx.moveTo(-r * 1.45, 0);
            ctx.lineTo(-r * 1.10, -r * 0.38);
            ctx.lineTo(r * 1.15, -r * 0.38);
            ctx.lineTo(r * 1.45, 0);
            ctx.lineTo(r * 1.15, r * 0.38);
            ctx.lineTo(-r * 1.10, r * 0.38);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-r * 1.30, -r * 0.48, r * 2.55, r * 0.30);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(-r * 1.10, -r * 0.38, r * 2.10, r * 0.035);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-r * 0.15, -r * 0.95, r * 0.48, r * 0.46);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 0.02, -r * 1.12, r * 0.18, r * 0.18);
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.moveTo(-r * 0.85, -r * 0.18);
            ctx.lineTo(-r * 0.55, -r * 0.25);
            ctx.lineTo(-r * 0.45, -r * 0.18);
            ctx.lineTo(-r * 0.55, -r * 0.11);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(r * 0.45, -r * 0.18);
            ctx.lineTo(r * 0.75, -r * 0.25);
            ctx.lineTo(r * 0.85, -r * 0.18);
            ctx.lineTo(r * 0.75, -r * 0.11);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(0, r * 0.20, r * 0.13, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'atl_final': {
            ctx.fillStyle = '#082f49';
            ctx.beginPath();
            ctx.moveTo(-r * 1.45, 0);
            ctx.lineTo(-r * 1.15, -r * 0.65);
            ctx.lineTo(r * 1.10, -r * 0.65);
            ctx.lineTo(r * 1.45, 0);
            ctx.lineTo(r * 1.10, r * 0.65);
            ctx.lineTo(-r * 1.15, r * 0.65);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#164e63';
            ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.65, r * 0.45);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-r * 0.30, -r * 1.12, r * 0.65, r * 0.30);
            ctx.fillStyle = '#67e8f9';
            ctx.fillRect(-r * 0.12, -r * 1.25, r * 0.30, r * 0.13);
            ctx.fillStyle = '#020617';
            ctx.fillRect(r * 0.75, -r * 0.40, r * 0.45, r * 0.20);
            ctx.fillRect(r * 0.75, -r * 0.10, r * 0.45, r * 0.20);
            ctx.fillRect(r * 0.75, r * 0.20, r * 0.45, r * 0.20);
            ctx.fillStyle = '#475569';
            ctx.fillRect(-r * 1.10, -r * 0.45, r * 0.42, r * 0.90);
            ctx.fillStyle = '#155e75';
            ctx.fillRect(-r * 0.75, -r * 0.55, r * 1.45, r * 0.14);
            ctx.fillRect(-r * 0.75, r * 0.40, r * 1.45, r * 0.14);
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
            ctx.stroke();
            break;
        }
        case 'seh_mid': {
            ctx.fillStyle = '#111827';
            ctx.fillRect(-r * 1.15, -5, r * 2.3, 17);
            ctx.fillStyle = '#273449';
            ctx.fillRect(-r * 0.72, -15, r * 1.45, 11);
            ctx.fillRect(-r * 0.28, -23, r * 0.72, 9);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 0.58, -12, r * 0.34, 4);
            ctx.fillRect(r * 0.12, -12, r * 0.34, 4);
            ctx.fillRect(-r * 1.35, -2, r * 0.7, 4);
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-r * 0.9, 13);
            ctx.lineTo(r * 0.9, 13);
            ctx.stroke();
            break;
        }
        case 'seh_n10': {
            ctx.fillStyle = '#080d18';
            ctx.fillRect(-r * 1.28, -3, r * 2.56, 18);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-r * 0.92, -15, r * 1.84, 13);
            ctx.fillRect(-r * 0.42, -27, r * 0.9, 13);
            ctx.fillStyle = '#334155';
            ctx.fillRect(-r * 1.42, -11, r * 0.78, 6);
            ctx.fillRect(r * 0.64, -11, r * 0.78, 6);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 0.27, -23, r * 0.56, 5);
            ctx.fillRect(-r * 0.78, -11, r * 0.38, 4);
            ctx.fillRect(r * 0.40, -11, r * 0.38, 4);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-r * 1.48, 11, r * 2.96, 4);
            break;
        }
        case 'seh_n20': {
            ctx.fillStyle = '#080d18';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 0);
            ctx.lineTo(-r * 0.35, -r * 0.52);
            ctx.lineTo(r * 0.72, -r * 0.88);
            ctx.lineTo(r * 0.48, -r * 0.18);
            ctx.lineTo(r * 1.18, 0);
            ctx.lineTo(r * 0.48, r * 0.18);
            ctx.lineTo(r * 0.72, r * 0.88);
            ctx.lineTo(-r * 0.35, r * 0.52);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 0.18, -5, r * 0.48, 10);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-r * 0.75, -r * 0.28, r * 0.28, 5);
            ctx.fillRect(-r * 0.75, r * 0.18, r * 0.28, 5);
            break;
        }
        case 'seh_final': {
            ctx.fillStyle = '#050914';
            ctx.fillRect(-r * 1.25, -r * 0.22, r * 2.5, r * 0.72);
            ctx.fillStyle = '#111c2e';
            ctx.fillRect(-r * 0.92, -r * 0.62, r * 0.72, r * 0.42);
            ctx.fillRect(-r * 0.12, -r * 0.78, r * 0.82, r * 0.58);
            ctx.fillRect(r * 0.72, -r * 0.48, r * 0.42, r * 0.28);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-r * 1.42, r * 0.28, r * 2.84, r * 0.18);
            ctx.fillStyle = '#38bdf8';
            for (let i = 0; i < 5; i++) {
                ctx.fillRect(-r * 0.82 + i * r * 0.34, -r * 0.48, r * 0.16, r * 0.09);
                ctx.fillRect(-r * 0.82 + i * r * 0.34, -r * 0.02, r * 0.16, r * 0.08);
            }
            ctx.fillRect(-r * 0.02, -r * 0.68, r * 0.42, r * 0.10);
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(0, r * 0.08, r * 1.32, r * 0.34, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#0b1220';
            ctx.fillRect(-r * 0.92, r * 0.48, r * 0.34, r * 0.18);
            ctx.fillRect(r * 0.58, r * 0.48, r * 0.34, r * 0.18);
            break;
        }
        case 'afn_mid': {
            ctx.fillStyle = '#59452b';
            ctx.fillRect(-r * 1.25, 5, r * 2.5, 13);
            ctx.fillStyle = '#b08a43';
            ctx.fillRect(-r * 1.15, 8, r * 2.3, 5);
            ctx.fillStyle = '#a8843d';
            ctx.beginPath();
            ctx.moveTo(-r * 0.65, 5);
            ctx.lineTo(-r * 0.48, -r * 0.38);
            ctx.lineTo(r * 0.48, -r * 0.38);
            ctx.lineTo(r * 0.68, 5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#d6b66c';
            ctx.fillRect(r * 0.35, -r * 0.30, r * 1.05, 5);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(-r * 0.12, -r * 0.25, 3.5, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'afn_n10': {
            ctx.fillStyle = '#493820';
            ctx.fillRect(-r * 1.35, 6, r * 2.7, 15);
            ctx.fillStyle = '#d0a34b';
            ctx.fillRect(-r * 1.25, 9, r * 2.5, 5);
            ctx.fillStyle = '#70532c';
            ctx.fillRect(-r * 1.05, 4, r * 2.1, 4);
            ctx.fillStyle = '#9a7438';
            ctx.beginPath();
            ctx.moveTo(-r * 0.72, 6);
            ctx.lineTo(-r * 0.58, -r * 0.55);
            ctx.lineTo(r * 0.48, -r * 0.55);
            ctx.lineTo(r * 0.78, 4);
            ctx.lineTo(r * 0.45, 9);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#d6b66c';
            ctx.fillRect(r * 0.35, -r * 0.42, r * 1.35, 6);
            ctx.fillStyle = '#ead39a';
            ctx.fillRect(r * 1.55, -r * 0.46, r * 0.18, 8);
            ctx.fillStyle = '#6b512d';
            ctx.fillRect(-r * 0.95, -r * 0.78, r * 0.48, 8);
            ctx.fillRect(-r * 0.95, -r * 0.58, r * 0.48, 8);
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(-r * 0.12, -r * 0.45, 4, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'afn_n20': {
            ctx.strokeStyle = '#6b5738';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-r * 0.35, 0);
            ctx.lineTo(-r * 0.92, r * 0.55);
            ctx.lineTo(-r * 1.28, r * 0.48);
            ctx.moveTo(-r * 0.28, 2);
            ctx.lineTo(-r * 0.72, r * 0.88);
            ctx.lineTo(-r * 1.05, r * 0.92);
            ctx.moveTo(r * 0.35, 0);
            ctx.lineTo(r * 0.92, r * 0.55);
            ctx.lineTo(r * 1.28, r * 0.48);
            ctx.moveTo(r * 0.28, 2);
            ctx.lineTo(r * 0.72, r * 0.88);
            ctx.lineTo(r * 1.05, r * 0.92);
            ctx.moveTo(-r * 0.35, -2);
            ctx.lineTo(-r * 0.92, -r * 0.55);
            ctx.lineTo(-r * 1.25, -r * 0.62);
            ctx.moveTo(r * 0.35, -2);
            ctx.lineTo(r * 0.92, -r * 0.55);
            ctx.lineTo(r * 1.25, -r * 0.62);
            ctx.stroke();
            ctx.fillStyle = '#b08a43';
            ctx.fillRect(-r * 1.38, r * 0.40, 12, 7);
            ctx.fillRect(-r * 1.15, r * 0.84, 12, 7);
            ctx.fillRect(r * 1.18, r * 0.40, 12, 7);
            ctx.fillRect(r * 0.95, r * 0.84, 12, 7);
            ctx.fillRect(-r * 1.35, -r * 0.72, 12, 7);
            ctx.fillRect(r * 1.12, -r * 0.72, 12, 7);
            ctx.fillStyle = '#51432d';
            ctx.beginPath();
            ctx.moveTo(-r * 0.78, r * 0.28);
            ctx.lineTo(-r * 0.58, -r * 0.48);
            ctx.lineTo(r * 0.55, -r * 0.48);
            ctx.lineTo(r * 0.82, r * 0.25);
            ctx.lineTo(r * 0.45, r * 0.55);
            ctx.lineTo(-r * 0.48, r * 0.55);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#c4a15c';
            ctx.fillRect(-r * 0.12, -r * 0.83, r * 0.28, r * 0.48);
            ctx.fillRect(-r * 0.05, -r * 1.08, r * 0.14, r * 0.32);
            ctx.fillStyle = '#d6b66c';
            ctx.fillRect(-r * 0.82, -r * 0.22, r * 0.48, 5);
            ctx.fillRect(r * 0.34, -r * 0.22, r * 0.48, 5);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'afn_final': {
            ctx.fillStyle = '#3f3524';
            ctx.beginPath();
            ctx.moveTo(-r * 1.30, 8);
            ctx.lineTo(-r * 1.08, -r * 0.35);
            ctx.lineTo(-r * 0.72, -r * 0.58);
            ctx.lineTo(-r * 0.38, -r * 0.22);
            ctx.lineTo(-r * 0.05, -r * 0.62);
            ctx.lineTo(r * 0.28, -r * 0.28);
            ctx.lineTo(r * 0.62, -r * 0.55);
            ctx.lineTo(r * 0.92, -r * 0.12);
            ctx.lineTo(r * 1.25, 4);
            ctx.lineTo(r * 0.88, r * 0.48);
            ctx.lineTo(r * 0.48, r * 0.24);
            ctx.lineTo(r * 0.12, r * 0.58);
            ctx.lineTo(-r * 0.22, r * 0.22);
            ctx.lineTo(-r * 0.58, r * 0.55);
            ctx.lineTo(-r * 0.92, r * 0.18);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#b08a43';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-r * 0.90, -r * 0.30);
            ctx.lineTo(-r * 0.72, r * 0.22);
            ctx.moveTo(-r * 0.35, -r * 0.30);
            ctx.lineTo(-r * 0.20, r * 0.22);
            ctx.moveTo(r * 0.18, -r * 0.28);
            ctx.lineTo(r * 0.30, r * 0.22);
            ctx.moveTo(r * 0.62, -r * 0.28);
            ctx.lineTo(r * 0.72, r * 0.20);
            ctx.stroke();
            ctx.fillStyle = '#8b6b35';
            ctx.beginPath();
            ctx.moveTo(r * 0.78, -r * 0.42);
            ctx.lineTo(r * 1.48, -r * 0.08);
            ctx.lineTo(r * 1.18, r * 0.42);
            ctx.lineTo(r * 0.62, r * 0.26);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#e0bd70';
            ctx.beginPath();
            ctx.moveTo(r * 1.35, -r * 0.16);
            ctx.lineTo(r * 1.72, 0);
            ctx.lineTo(r * 1.35, r * 0.16);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(r * 1.05, -r * 0.02, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#70532c';
            ctx.beginPath();
            ctx.moveTo(-r * 0.92, -r * 0.22);
            ctx.lineTo(-r * 1.35, -r * 0.70);
            ctx.lineTo(-r * 1.18, 0);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-r * 0.88, r * 0.18);
            ctx.lineTo(-r * 1.30, r * 0.70);
            ctx.lineTo(-r * 1.12, 0);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'dpf_mid': {
            ctx.fillStyle = '#292524';
            ctx.fillRect(-r * 1.25, 5, r * 2.5, 14);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(-r * 1.12, 9, r * 2.24, 5);
            ctx.fillStyle = '#57534e';
            ctx.fillRect(-r * 0.72, -r * 0.42, r * 1.28, r * 0.78);
            ctx.fillStyle = '#a16207';
            ctx.fillRect(-r * 0.48, -r * 0.58, r * 0.72, r * 0.18);
            ctx.fillStyle = '#a8a29e';
            ctx.fillRect(r * 0.38, -r * 0.25, r * 1.0, 6);
            ctx.fillStyle = '#1c1917';
            ctx.fillRect(-r * 0.82, -r * 0.82, 7, r * 0.48);
            ctx.fillRect(-r * 0.52, -r * 0.92, 7, r * 0.58);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(-r * 0.12, -r * 0.18, 4, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'dpf_n10': {
            ctx.fillStyle = '#1c1917';
            ctx.fillRect(-r * 1.35, 6, r * 2.7, 16);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(-r * 1.18, 10, r * 2.36, 6);
            ctx.fillStyle = '#a8a29e';
            ctx.beginPath();
            ctx.moveTo(r * 0.78, -r * 0.05);
            ctx.lineTo(r * 1.48, -r * 0.42);
            ctx.lineTo(r * 1.52, r * 0.48);
            ctx.lineTo(r * 0.78, r * 0.34);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#44403c';
            ctx.fillRect(-r * 0.62, -r * 0.62, r * 1.42, r * 0.92);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(-r * 0.42, -r * 0.78, r * 0.95, r * 0.18);
            ctx.fillStyle = '#d6d3d1';
            ctx.fillRect(r * 0.20, -r * 0.42, r * 0.92, 5);
            ctx.fillRect(r * 0.20, -r * 0.22, r * 0.82, 5);
            ctx.fillStyle = '#0c0a09';
            ctx.fillRect(-r * 0.88, -r * 1.02, 9, r * 0.55);
            ctx.fillRect(-r * 0.56, -r * 0.92, 9, r * 0.45);
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(-r * 0.02, -r * 0.18, 6, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'dpf_n20': {
            ctx.fillStyle = '#27272a';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 0);
            ctx.lineTo(-r * 0.48, -r * 0.24);
            ctx.lineTo(r * 1.18, -r * 0.20);
            ctx.lineTo(r * 1.38, 0);
            ctx.lineTo(r * 1.18, r * 0.20);
            ctx.lineTo(-r * 0.48, r * 0.24);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#52525b';
            ctx.beginPath();
            ctx.moveTo(-r * 0.45, -r * 0.12);
            ctx.lineTo(-r * 0.05, -r * 0.92);
            ctx.lineTo(r * 0.42, -r * 0.82);
            ctx.lineTo(r * 0.55, -r * 0.12);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-r * 0.45, r * 0.12);
            ctx.lineTo(-r * 0.05, r * 0.92);
            ctx.lineTo(r * 0.42, r * 0.82);
            ctx.lineTo(r * 0.55, r * 0.12);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#a16207';
            ctx.fillRect(-r * 0.25, -r * 0.48, r * 0.42, 9);
            ctx.fillRect(r * 0.34, -r * 0.42, r * 0.42, 9);
            ctx.fillRect(-r * 0.25, r * 0.32, r * 0.42, 9);
            ctx.fillRect(r * 0.34, r * 0.26, r * 0.42, 9);
            ctx.fillStyle = '#d6d3d1';
            ctx.fillRect(r * 0.88, -4, r * 0.42, 8);
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(r * 0.78, 0, 4, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'dpf_final': {
            ctx.fillStyle = '#0c0a09';
            ctx.fillRect(-r * 1.42, 8, r * 2.84, 18);
            ctx.fillStyle = '#57534e';
            ctx.fillRect(-r * 1.25, 12, r * 2.5, 7);
            ctx.fillStyle = '#292524';
            ctx.beginPath();
            ctx.moveTo(-r * 0.82, 8);
            ctx.lineTo(-r * 0.72, -r * 0.58);
            ctx.lineTo(-r * 0.35, -r * 0.82);
            ctx.lineTo(r * 0.52, -r * 0.82);
            ctx.lineTo(r * 0.82, -r * 0.35);
            ctx.lineTo(r * 0.78, 8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#78350f';
            ctx.fillRect(-r * 0.18, -r * 1.42, r * 0.36, r * 0.78);
            ctx.fillRect(-r * 0.62, -r * 1.20, r * 1.24, 7);
            ctx.fillStyle = '#a8a29e';
            ctx.beginPath();
            ctx.moveTo(-r * 0.32, -r * 1.42);
            ctx.lineTo(0, -r * 1.78);
            ctx.lineTo(r * 0.32, -r * 1.42);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#090909';
            ctx.fillRect(-r * 0.92, -r * 1.08, 10, r * 0.72);
            ctx.fillRect(-r * 0.62, -r * 1.02, 10, r * 0.66);
            ctx.fillRect(r * 0.62, -r * 1.02, 10, r * 0.66);
            ctx.fillRect(r * 0.92, -r * 1.08, 10, r * 0.72);
            ctx.fillStyle = '#92400e';
            ctx.fillRect(-r * 1.18, -r * 0.18, r * 0.42, r * 0.58);
            ctx.fillRect(r * 0.76, -r * 0.18, r * 0.42, r * 0.58);
            ctx.fillStyle = '#d6d3d1';
            ctx.beginPath();
            ctx.moveTo(r * 0.78, -r * 0.22);
            ctx.lineTo(r * 1.48, 0);
            ctx.lineTo(r * 0.78, r * 0.22);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(0, -r * 0.12, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#facc15';
            ctx.fillRect(-r * 0.38, r * 0.02, 7, 5);
            ctx.fillRect(r * 0.25, r * 0.02, 7, 5);
            break;
        }
        case 'ohw_mid': {
            ctx.fillStyle = '#134e4a';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 5);
            ctx.lineTo(-r * 1.15, -7);
            ctx.lineTo(r * 0.95, -7);
            ctx.lineTo(r * 1.35, 2);
            ctx.lineTo(r * 0.95, 9);
            ctx.lineTo(-r * 1.1, 9);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#5eead4';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#0f766e';
            ctx.fillRect(-r * 0.85, -15, 15, 8);
            ctx.fillRect(-r * 0.55, -19, 19, 5);
            ctx.fillRect(r * 0.35, -15, 15, 8);
            ctx.fillRect(r * 0.55, -19, 19, 5);
            ctx.fillStyle = '#99f6e4';
            ctx.fillRect(-r * 0.15, -25, 13, 10);
            ctx.fillRect(-r * 0.05, -31, 5, 6);
            ctx.fillStyle = '#f0fdfa';
            ctx.beginPath();
            ctx.arc(r * 0.95, 2, 3, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'ohw_n10': {
            ctx.fillStyle = '#082f49';
            ctx.beginPath();
            ctx.moveTo(-r * 1.35, 5);
            ctx.lineTo(-r * 1.2, -9);
            ctx.lineTo(r * 1.25, -9);
            ctx.lineTo(r * 1.4, 2);
            ctx.lineTo(r * 1.05, 10);
            ctx.lineTo(-r * 1.15, 10);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#0e7490';
            ctx.fillRect(-r * 1.25, -13, r * 2.5, 5);
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-r * 0.95, -11);
            ctx.lineTo(r * 0.95, -11);
            ctx.stroke();
            ctx.fillStyle = '#164e63';
            ctx.fillRect(r * 0.35, -29, 17, 16);
            ctx.fillStyle = '#bae6fd';
            ctx.fillRect(r * 0.42, -26, 10, 3);
            ctx.fillRect(r * 0.42, -20, 10, 3);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(r * 0.53, -36, 3, 7);
            ctx.fillStyle = '#7dd3fc';
            ctx.beginPath();
            ctx.moveTo(-r * 0.75, -16);
            ctx.lineTo(-r * 0.35, -19);
            ctx.lineTo(-r * 0.15, -16);
            ctx.lineTo(-r * 0.35, -13);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-r * 0.15, -16);
            ctx.lineTo(r * 0.25, -19);
            ctx.lineTo(r * 0.45, -16);
            ctx.lineTo(r * 0.25, -13);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'ohw_n20': {
            ctx.fillStyle = '#1e40af';
            ctx.beginPath();
            ctx.moveTo(-r * 1.3, 0);
            ctx.lineTo(-r * 0.2, -r * 0.85);
            ctx.lineTo(r * 0.95, -r * 0.55);
            ctx.lineTo(r * 1.3, 0);
            ctx.lineTo(r * 0.95, r * 0.55);
            ctx.lineTo(-r * 0.2, r * 0.85);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#93c5fd';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#dbeafe';
            ctx.beginPath();
            ctx.moveTo(-r * 0.85, -4);
            ctx.lineTo(r * 1.25, 0);
            ctx.lineTo(-r * 0.85, 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 1.1, -r * 0.3, 9, 5);
            ctx.fillRect(-r * 1.1, r * 0.15, 9, 5);
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(r * 0.65, 0, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#60a5fa';
            ctx.fillRect(-r * 0.25, -r * 0.83, 13, 3);
            ctx.fillRect(-r * 0.25, r * 0.80, 13, 3);
            break;
        }
        case 'ohw_final': {
            ctx.fillStyle = '#164e63';
            ctx.beginPath();
            ctx.moveTo(-r * 0.65, -8);
            ctx.lineTo(-r * 1.4, -r * 0.75);
            ctx.lineTo(-r * 0.15, -r * 0.55);
            ctx.lineTo(r * 0.15, -8);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-r * 0.65, 8);
            ctx.lineTo(-r * 1.4, r * 0.75);
            ctx.lineTo(-r * 0.15, r * 0.55);
            ctx.lineTo(r * 0.15, 8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#0e7490';
            ctx.beginPath();
            ctx.moveTo(-r * 1.1, 0);
            ctx.lineTo(-r * 0.75, -r * 0.42);
            ctx.lineTo(r * 0.75, -r * 0.42);
            ctx.lineTo(r * 1.35, 0);
            ctx.lineTo(r * 0.75, r * 0.42);
            ctx.lineTo(-r * 0.75, r * 0.42);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.fillStyle = '#155e75';
            ctx.fillRect(-r * 0.25, -r * 0.72, r * 0.65, r * 0.3);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(-r * 0.12, -r * 0.66, r * 0.38, 4);
            ctx.fillStyle = '#a5f3fc';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#083344';
            ctx.fillRect(-r * 1.05, -r * 0.52, r * 0.42, 9);
            ctx.fillRect(-r * 1.05, r * 0.38, r * 0.42, 9);
            ctx.fillStyle = '#cffafe';
            ctx.fillRect(r * 0.75, -5, r * 0.65, 10);
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(r * 1.35, 0, 5, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        // ===== 追加勢力（第2弾）=====
        case 'nsw_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            b('#25292c', -1.35, .18, 2.65, .48);
            for (let i = 0; i < 9; i++)
                b('#62686b', -1.25 + i * .28, .28, .19, .26);
            b('#555a5e', -1.25, -.38, 2.45, .66);
            b('#777b7e', -1.08, -.65, 1.96, .4);
            b('#92979a', -.78, -.94, 1.28, .4);
            b('#40464a', .15, -.78, 1.65, .18);
            b('#777b7e', .32, -.74, 1.43, .07);
            b('#292e31', 1.67, -.82, .18, .25);
            b('#aeb5b8', -.65, -.85, .34, .06);
            break;
        }
        case 'nsw_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            b('#292d2e', -1.35, .35, 2.4, .35);
            b('#77715d', -1.2, -.2, 2.25, .6);
            b('#b4a06a', -.15, -.83, .55, .65);
            b('#526c73', -.06, -.72, .36, .24);
            b('#686e70', -1.2, -.53, .98, .32);
            b('#414649', -1.14, -.63, .68, .14);
            ctx.strokeStyle = '#b4a06a';
            ctx.lineWidth = .12 * r;
            ctx.beginPath();
            ctx.moveTo(-.2 * r, -.2 * r);
            ctx.lineTo(.35 * r, -1.02 * r);
            ctx.lineTo(1.15 * r, -.15 * r);
            ctx.stroke();
            for (const y of [-.12, .45]) {
                b('#5b6062', .65, y - .06, .55, .12);
                ctx.fillStyle = '#aeb4b6';
                ctx.beginPath();
                for (let i = 0; i < 32; i++) {
                    const a = i * Math.PI / 16, z = i % 2 ? .29 : .38;
                    const x = (1.28 + Math.cos(a) * z) * r, yy = (y + Math.sin(a) * z) * r;
                    i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
                }
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#44494b';
                ctx.beginPath();
                ctx.arc(1.28 * r, y * r, .12 * r, 0, Math.PI * 2);
                ctx.fill();
            }
            break;
        }
        case 'nsw_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            b('#272b2e', -1.65, .43, 3.3, .24);
            for (let i = 0; i < 10; i++)
                b('#777d80', -1.58 + i * .32, .48, .18, .15);
            for (const x of [-1.55, .65]) {
                b('#777d80', x, -.15, .9, .53);
                b('#a0a5a6', x, -.42, .9, .25);
                for (let i = 0; i < 3; i++)
                    b('#405d68', x + .1 + i * .25, -.35, .16, .1);
                ctx.fillStyle = '#444a4d';
                ctx.beginPath();
                ctx.arc((x + .45) * r, .35 * r, .4 * r, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#aeb4b6';
                ctx.lineWidth = .05 * r;
                for (let i = 0; i < 8; i++) {
                    const a = i * Math.PI / 4;
                    ctx.beginPath();
                    ctx.moveTo((x + .45) * r, .35 * r);
                    ctx.lineTo((x + .45 + .36 * Math.cos(a)) * r, (.35 + .36 * Math.sin(a)) * r);
                    ctx.stroke();
                }
            }
            b('#4b5155', -.65, -.57, 1.3, 1.03);
            b('#92999c', -.42, -.78, .84, .26);
            b('#303639', -.35, -.68, 1.45, .14);
            for (const x of [-.7, .6]) {
                b('#555b5e', x, -1.15, .1, 1.45);
                ctx.fillStyle = '#b5bbbd';
                ctx.beginPath();
                ctx.arc((x + .05) * r, -1.12 * r, .12 * r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.strokeStyle = '#b5bbbd';
            ctx.lineWidth = .025 * r;
            ctx.beginPath();
            ctx.moveTo(-.65 * r, -1.12 * r);
            ctx.lineTo(-1.1 * r, -.42 * r);
            ctx.moveTo(.65 * r, -1.12 * r);
            ctx.lineTo(1.1 * r, -.42 * r);
            ctx.stroke();
            break;
        }
        case 'nsw_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            b('#262c31', -1.4, -.42, 2.8, .75);
            b('#50585d', -1.1, -.8, 2.2, .5);
            b('#41494e', -.43, .2, .86, .8);
            b('#656d72', -.16, .75, .32, .65);
            b('#30373c', -1.48, -.1, .55, .6);
            b('#30373c', .93, -.1, .55, .6);
            ctx.fillStyle = '#777f84';
            ctx.beginPath();
            ctx.ellipse(0, -.91 * r, .68 * r, .25 * r, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#303b42';
            ctx.beginPath();
            ctx.ellipse(0, -.96 * r, .49 * r, .15 * r, 0, 0, Math.PI * 2);
            ctx.fill();
            for (const x of [-1.12, -.68, .38, .82]) {
                b('#252b30', x, -.48, .32, .22);
                b('#92999c', x + .17, -.42, .45, .07);
                b('#ef4444', x + .55, -.42, .07, .07);
                b('#6e858d', x, .04, .2, .08);
            }
            for (const x of [-1.15, .9])
                b('#82b6c9', x, .47, .25, .08);
            for (let i = 0; i < 5; i++)
                b('#8cabb5', -.32 + i * .14, .37, .08, .08);
            break;
        }
        case 'nor_mid': {
            const poly = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            for (let i = 0; i < 8; i++) {
                const x = -0.88 + (i % 4) * 0.52, y = i < 4 ? 0.42 : 0.65;
                poly(i < 4 ? '#243746' : '#496779', [[x, -0.12], [x - 0.19, y - 0.18], [x - 0.34, y], [x - 0.08, y], [x + 0.16, y - 0.23], [x + 0.18, -0.12]]);
            }
            poly('#172b3d', [[-1.15, 0.12], [-0.85, -0.38], [0.76, -0.38], [1.18, 0.05], [0.85, 0.36], [-0.95, 0.36]]);
            poly('#496779', [[-0.6, -0.38], [-0.32, -0.7], [0.35, -0.7], [0.65, -0.38]]);
            ctx.fillStyle = '#b58b48';
            ctx.fillRect(-r * .75, -r * .08, r * 1.5, r * .06);
            ctx.fillStyle = '#67e8f9';
            ctx.fillRect(-r * .35, -r * .55, r * .5, r * .12);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(r * .2, -r * .59, r * 1.02, r * .12);
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = r * .035;
            ctx.beginPath();
            ctx.moveTo(-r * .2, r * .25);
            ctx.lineTo(-r * .2, -r * .02);
            ctx.lineTo(r * .04, r * .1);
            ctx.lineTo(-r * .2, r * .18);
            ctx.stroke();
            break;
        }
        case 'nor_n10': {
            const poly = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            poly('#142b38', [[-1.4, -.25], [-1.03, .35], [.93, .35], [1.43, -.2], [.9, -.32], [-.95, -.32]]);
            poly('#35566b', [[.7, -.25], [.92, -.83], [1.2, -1.04], [1.45, -.8], [1.24, -.65], [1.46, -.52], [1.04, -.42], [.93, .05]]);
            poly('#b58b48', [[1.05, -.9], [.93, -1.18], [1.25, -.98]]);
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(r * 1.22, -r * .79, r * .065, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#b58b48';
            ctx.fillRect(-r * .95, r * .19, r * 1.86, r * .06);
            for (let i = 0; i < 6; i++) {
                let x = (-.85 + i * .3) * r;
                ctx.fillStyle = '#64748b';
                ctx.beginPath();
                ctx.arc(x, -r * .13, r * .13, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#b58b48';
                ctx.beginPath();
                ctx.arc(x, -r * .13, r * .05, 0, Math.PI * 2);
                ctx.fill();
            }
            for (let i = 0; i < 3; i++) {
                let x = (-.8 + i * .48) * r;
                ctx.fillStyle = '#263e50';
                ctx.fillRect(x, -r * .49, r * .32, r * .17);
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(x + r * .2, -r * .46, r * .43, r * .055);
            }
            ctx.fillStyle = '#35566b';
            ctx.fillRect(-r * .2, -r * .78, r * .42, r * .29);
            ctx.fillStyle = '#67e8f9';
            ctx.fillRect(-r * .15, -r * .71, r * .31, r * .07);
            break;
        }
        case 'nor_n20': {
            const poly = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            for (const s of [-1, 1]) {
                poly('#263b50', [[-.65, 0], [-1.22, s * .93], [-.55, s * .7], [.35, s * .25], [.72, 0]]);
                for (let i = 0; i < 4; i++)
                    poly('#64748b', [[-.7 + i * .19, s * .15], [-1.08 + i * .19, s * (.8 - i * .13)], [-.82 + i * .19, s * .2]]);
            }
            poly('#172b3d', [[-1.12, -.13], [-.4, -.28], [.75, -.18], [1.55, 0], [.75, .18], [-.4, .28], [-1.12, .13]]);
            poly('#b58b48', [[.5, -.25], [1.55, 0], [.5, .25], [.8, 0]]);
            poly('#67e8f9', [[.78, -.08], [1.48, 0], [.78, .08]]);
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.ellipse(-r * .12, 0, r * .25, r * .12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(-r * 1.25, -r * .08, r * .2, r * .16);
            break;
        }
        case 'nor_final': {
            const poly = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            for (const x of [-.86, .48]) {
                poly('#263b50', [[x, -.05], [x + .28, .1], [x + .16, .6], [x + .35, .79], [x - .12, .79], [x - .2, .51]]);
            }
            poly('#101e2d', [[-1.24, .22], [-1.08, -.37], [-.5, -.62], [.46, -.46], [.78, .12], [.48, .48], [-.92, .46]]);
            for (let i = 0; i < 4; i++)
                poly('#496779', [[-1.05 + i * .32, -.36], [-.9 + i * .32, -.67], [-.66 + i * .32, -.4], [-.8 + i * .32, -.18]]);
            poly('#35566b', [[.35, -.3], [.48, -.98], [.77, -.65], [.96, -.98], [1.08, -.54], [1.46, -.31], [1.4, -.06], [.98, .04], [.68, .26], [.43, .03]]);
            poly('#0b1724', [[.85, -.12], [1.42, -.19], [1.29, .12], [.91, .14]]);
            for (let i = 0; i < 3; i++)
                poly('#e2e8f0', [[.97 + i * .14, -.14], [1.04 + i * .14, .04], [1.09 + i * .14, -.14]]);
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(r * 1.05, -r * .43, r * .07, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(-r * .25, -r * .08, r * .2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#b58b48';
            ctx.lineWidth = r * .055;
            for (let i = 0; i < 6; i++) {
                ctx.beginPath();
                ctx.ellipse((-1 + i * .29) * r, (-.22 + (i % 2) * .16) * r, r * .19, r * .09, i % 2 ? .65 : -.65, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-r * .98, -r * .55, r * .65, r * .1);
            break;
        }
        case 'inca_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            b('#373b32', -1.2, .38, 2.4, .35);
            for (let i = 0; i < 8; i++)
                b('#777461', -1.12 + i * .28, .45, .19, .18);
            for (let j = 0; j < 4; j++) {
                const w = 2.4 - j * .42, x = -w / 2, y = .15 - j * .29;
                b('#746c55', x, y, w, .31);
                for (let i = 0; i < 5; i++)
                    b(i % 2 ? '#a69a78' : '#92866a', x + i * w / 5 + .025, y + .025, w / 5 - .045, .24);
            }
            p('#302e25', [[-.23, .12], [-.17, -.43], [.17, -.43], [.23, .12]]);
            for (let i = 0; i < 5; i++)
                b('#b1a17b', -.35 - i * .035, .12 + i * .055, .7 + i * .07, .05);
            ctx.fillStyle = '#d6b34e';
            ctx.beginPath();
            ctx.arc(0, -.87 * r, .17 * r, 0, Math.PI * 2);
            ctx.fill();
            b('#e9d48b', -.05, -.92, .1, .1);
            break;
        }
        case 'inca_n10': {
            const e = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x * r, y * r, w * r, h * r, 0, 0, Math.PI * 2); ctx.fill(); };
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            for (const x of [-.77, .65]) {
                e('#315039', x, .42, .32, .27);
                e('#52744a', x + .12, .59, .27, .13);
            }
            e('#294936', -1.14, .18, .27, .12);
            e('#31543a', 0, .05, 1.12, .59);
            e('#527d42', -.05, -.14, 1.02, .48);
            e('#75965a', -.1, -.35, .78, .25);
            e('#4e7845', 1.08, .05, .39, .26);
            e('#d8c977', 1.25, -.03, .065, .065);
            e('#192d23', 1.27, -.03, .028, .035);
            for (const x of [-.66, -.08, .48]) {
                b('#65513a', x, -.83, .09, .48);
                e('#294d32', x + .04, -.88, .25, .22);
                e('#416b3b', x - .08, -.77, .21, .16);
            }
            e('#777b69', .65, -.43, .24, .16);
            e('#a0a18a', -.4, -.46, .22, .13);
            break;
        }
        case 'inca_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const l = (c, w, a) => { ctx.strokeStyle = c; ctx.lineWidth = w * r; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.stroke(); };
            b('#49341f', -1.45, .27, 2.9, .29);
            b('#9c7648', -1.4, .15, 2.8, .15);
            for (let i = 0; i < 5; i++) {
                const x = -1.12 + i * .56;
                ctx.fillStyle = '#513a24';
                ctx.beginPath();
                ctx.arc(x * r, .55 * r, .23 * r, 0, Math.PI * 2);
                ctx.fill();
                l('#ae8a57', .045, [[x - .16, .55], [x + .16, .55]]);
                l('#ae8a57', .045, [[x, .39], [x, .71]]);
            }
            for (const x of [-1.02, -.36, .30, .96]) {
                l('#6e4b2b', .12, [[x - .23, .15], [x, -.65], [x + .23, .15]]);
                l('#b18a55', .11, [[x - .24, -.28], [x + .35, -.99]]);
                l('#d3bc85', .025, [[x + .35, -.99], [x + .47, -.75], [x + .17, -.65]]);
                ctx.fillStyle = '#77786c';
                ctx.beginPath();
                ctx.arc((x + .45) * r, -.75 * r, .13 * r, 0, Math.PI * 2);
                ctx.fill();
            }
            break;
        }
        case 'inca_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            b('#49483c', -.77, .62, 1.54, .22);
            b('#81775c', -.62, .42, 1.24, .22);
            b('#69634f', -.42, .08, .3, .38);
            b('#69634f', .12, .08, .3, .38);
            p('#a99b78', [[-.58, -.56], [.58, -.56], [.43, .2], [-.43, .2]]);
            p('#c6b58c', [[-.38, -1.08], [.38, -1.08], [.45, -.58], [-.45, -.58]]);
            b('#756b52', -.32, -.83, .64, .18);
            b('#a5efff', -.27, -.79, .19, .065);
            b('#a5efff', .08, -.79, .19, .065);
            b('#776d54', -.09, -.71, .18, .16);
            b('#554e3e', -.18, -.55, .36, .06);
            p('#d0a944', [[-.51, -1.05], [-.36, -1.35], [-.18, -1.12], [0, -1.42], [.18, -1.12], [.36, -1.35], [.51, -1.05]]);
            b('#d2ad4f', -.48, -.36, .96, .12);
            b('#d2ad4f', -.43, .02, .86, .12);
            p('#8c8062', [[-.58, -.5], [-.92, -.36], [-.85, .18], [-.57, .12]]);
            p('#8c8062', [[.58, -.5], [.88, -.37], [1.02, -.02], [.64, .05]]);
            p('#e4bd54', [[1.04, -1.13], [.83, -.48], [1.06, -.48], [.83, .32], [1.35, -.42], [1.13, -.42], [1.38, -1.13]]);
            ctx.fillStyle = '#a5efff';
            ctx.beginPath();
            ctx.arc(0, -.17 * r, .15 * r, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'gbr_mid': {
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#171d20', [[-1.3, .12], [-.76, -.69], [.64, -.69], [1.32, .05], [.78, .63], [-.85, .63]]);
            p('#526052', [[-1.08, .12], [-.66, -.48], [.55, -.48], [1.07, .05], [.65, .42], [-.74, .42]]);
            for (let i = 0; i < 7; i++) {
                ctx.fillStyle = '#879084';
                ctx.fillRect((-.85 + i * .25) * r, .48 * r, .16 * r, .09 * r);
                ctx.fillRect((-.65 + i * .19) * r, -.61 * r, .12 * r, .08 * r);
            }
            ctx.fillStyle = '#303c35';
            ctx.fillRect(-.48 * r, -.26 * r, .95 * r, .48 * r);
            ctx.fillStyle = '#69786a';
            ctx.fillRect(.15 * r, -.17 * r, 1.12 * r, .12 * r);
            ctx.fillRect(.15 * r, .05 * r, 1.12 * r, .12 * r);
            ctx.fillStyle = '#be123c';
            ctx.fillRect(-.65 * r, -.08 * r, .15 * r, .35 * r);
            ctx.fillStyle = '#d4a94e';
            ctx.fillRect(-.45 * r, -.36 * r, .55 * r, .06 * r);
            break;
        }
        case 'gbr_n10': {
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#283746', [[-1.48, -.13], [-1.16, .34], [.95, .34], [1.5, -.23], [-1.2, -.23]]);
            ctx.fillStyle = '#be123c';
            ctx.fillRect(-1.12 * r, .22 * r, 2.04 * r, .08 * r);
            for (const x of [-1.05, -.55, .55, .95]) {
                ctx.fillStyle = '#657482';
                ctx.fillRect(x * r, -.42 * r, .34 * r, .2 * r);
                ctx.fillStyle = '#aab6bd';
                for (let j = 0; j < 2; j++)
                    ctx.fillRect((x + .2) * r, (-.39 + j * .08) * r, .45 * r, .045 * r);
            }
            ctx.fillStyle = '#465361';
            ctx.fillRect(-.35 * r, -.72 * r, .65 * r, .5 * r);
            ctx.fillRect(-.18 * r, -1.03 * r, .15 * r, .38 * r);
            ctx.fillRect(.06 * r, -.91 * r, .17 * r, .27 * r);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(-.32 * r, -.67 * r, .55 * r, .06 * r);
            ctx.fillStyle = '#94c5e8';
            ctx.fillRect(-.27 * r, -.58 * r, .45 * r, .09 * r);
            break;
        }
        case 'gbr_n20': {
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#35483d', [[-.55, -.15], [-.38, -1.15], [.18, -1.22], [.54, -.2], [.54, .2], [.18, 1.22], [-.38, 1.15], [-.55, .15]]);
            p('#24332d', [[-1.25, -.15], [-.95, -.54], [-.7, -.54], [-.72, -.15], [.83, -.2], [1.38, 0], [.83, .2], [-.72, .15], [-.7, .54], [-.95, .54], [-1.25, .15]]);
            for (const y of [-.88, -.46, .46, .88]) {
                ctx.fillStyle = '#1b2526';
                ctx.fillRect(-.35 * r, (y - .09) * r, .72 * r, .18 * r);
                ctx.fillStyle = '#d4a94e';
                ctx.fillRect(.33 * r, (y - .08) * r, .09 * r, .16 * r);
                ctx.strokeStyle = '#aab6bd';
                ctx.lineWidth = .035 * r;
                ctx.beginPath();
                ctx.moveTo(.43 * r, (y - .19) * r);
                ctx.lineTo(.43 * r, (y + .19) * r);
                ctx.stroke();
            }
            for (const y of [-.76, .76]) {
                for (const [c, z] of [['#1e3a8a', .13], ['#e5e7eb', .09], ['#be123c', .05]]) {
                    ctx.fillStyle = c;
                    ctx.beginPath();
                    ctx.arc(-.1 * r, y * r, z * r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.fillStyle = '#94c5e8';
            ctx.beginPath();
            ctx.ellipse(.78 * r, 0, .25 * r, .1 * r, 0, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'gbr_final': {
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#182330', [[-1.48, -.1], [-1.25, .5], [1.04, .5], [1.55, -.1], [1.15, -.38], [-1.15, -.38]]);
            p('#465361', [[-1.22, -.35], [-.95, -.58], [.95, -.58], [1.32, -.35], [1.05, .12], [-1.08, .12]]);
            ctx.fillStyle = '#be123c';
            ctx.fillRect(-1.12 * r, .34 * r, 2.18 * r, .09 * r);
            ctx.fillStyle = '#d4a94e';
            ctx.fillRect(-1.05 * r, .18 * r, 2.05 * r, .05 * r);
            for (const x of [-1.05, -.58, .55, .99]) {
                ctx.fillStyle = '#263746';
                ctx.fillRect(x * r, -.63 * r, .37 * r, .27 * r);
                ctx.fillStyle = '#aab6bd';
                for (let j = 0; j < 3; j++)
                    ctx.fillRect((x + .22) * r, (-.59 + j * .075) * r, .5 * r, .045 * r);
            }
            ctx.fillStyle = '#283746';
            ctx.fillRect(-.48 * r, -.94 * r, .91 * r, .55 * r);
            ctx.fillRect(-.26 * r, -1.15 * r, .48 * r, .25 * r);
            ctx.fillStyle = '#94c5e8';
            for (let i = 0; i < 5; i++)
                ctx.fillRect((-.39 + i * .16) * r, -.82 * r, .1 * r, .09 * r);
            p('#d4a94e', [[-.36, -1.12], [-.4, -1.42], [-.18, -1.27], [0, -1.48], [.18, -1.27], [.4, -1.42], [.36, -1.12]]);
            ctx.fillStyle = '#be123c';
            ctx.beginPath();
            ctx.arc(0, -1.24 * r, .07 * r, 0, Math.PI * 2);
            ctx.fill();
            for (let i = 0; i < 7; i++) {
                ctx.fillStyle = '#94c5e8';
                ctx.fillRect((-.92 + i * .27) * r, .02 * r, .12 * r, .07 * r);
            }
            break;
        }
        case 'qlpo_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            b('#100e19', -1.15, .18, 2.3, .48);
            for (let i = 0; i < 8; i++)
                b('#51465f', -1.08 + i * .27, .31, .19, .23);
            p('#292438', [[-1.25, .2], [-.85, -.35], [.73, -.35], [1.22, .2]]);
            p('#40364e', [[-.62, -.35], [-.35, -.76], [.45, -.76], [.72, -.35]]);
            b('#777086', .38, -.61, 1.12, .13);
            b('#a855f7', -.44, -.49, .48, .07);
            b('#ef4444', .57, -.34, .12, .06);
            break;
        }
        case 'qlpo_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            b('#100d17', -1.45, .25, 2.9, .5);
            for (let i = 0; i < 10; i++)
                b('#494052', -1.38 + i * .28, .35, .2, .25);
            p('#30283b', [[-1.5, .25], [-1.1, -.35], [1.03, -.35], [1.5, .25]]);
            b('#46384d', -.92, -.52, 1.8, .25);
            p('#514158', [[-.75, -.52], [-.52, -1.03], [.52, -1.03], [.78, -.52]]);
            for (const y of [-.92, -.67]) {
                b('#777080', .48, y, 1.05, .16);
                b('#282132', 1.38, y - .025, .18, .21);
            }
            for (let i = 0; i < 5; i++)
                b('#e34859', -.85 + i * .36, -.12, .22, .06);
            break;
        }
        case 'qlpo_n20': {
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            p('#201a30', [[1.5, 0], [-1.35, -1.18], [-.85, -.38], [-1.45, -.2], [-.92, 0], [-1.45, .2], [-.85, .38], [-1.35, 1.18]]);
            p('#514267', [[1.3, 0], [-.85, -.33], [-.52, 0], [-.85, .33]]);
            for (const y of [-.45, -.15, .15, .45]) {
                b('#a855f7', -1.02, y, .27, .08);
                b('#ef4444', -.38, y, .17, .045);
            }
            break;
        }
        case 'qlpo_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            for (const x of [-1.35, -.43, .49]) {
                b('#100d17', x, .35, .84, .43);
                for (let i = 0; i < 3; i++)
                    b('#50445f', x + .07 + i * .24, .43, .17, .23);
            }
            p('#30273e', [[-1.5, .35], [-1.36, -.24], [1.2, -.24], [1.55, .12], [1.32, .35]]);
            b('#51445f', -1.35, -.36, 2.65, .14);
            b('#211b30', -1.28, -.42, 2.45, .08);
            for (let i = 0; i < 8; i++)
                b('#b8a7d4', -1.2 + i * .29, -.4, .14, .025);
            for (const x of [-.92, .38]) {
                b('#292239', x, -1.02, .43, .64);
                b('#5d4c71', x - .08, -.94, .59, .16);
                b('#a855f7', x + .06, -.88, .3, .055);
                b('#756580', x + .19, -1.25, .045, .23);
            }
            for (const x of [-1.1, -.45, .2, .85]) {
                b('#44374f', x, .02, .34, .17);
                b('#797087', x + .24, .055, .45, .055);
                b('#ef4444', x, .25, .22, .04);
            }
            break;
        }
        case 'ssu_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            b('#171c19', -1.2, .15, 2.4, .48);
            for (let i = 0; i < 7; i++) {
                ctx.fillStyle = '#68705b';
                ctx.beginPath();
                ctx.arc((-1 + i * .33) * r, .39 * r, .15 * r, 0, Math.PI * 2);
                ctx.fill();
            }
            p('#46533a', [[-1.2, .18], [-.95, -.3], [.65, -.3], [1.2, .18]]);
            p('#63734b', [[-.75, -.3], [-.48, -.72], [.3, -.8], [.67, -.35]]);
            b('#89917b', .35, -.62, 1.12, .13);
            b('#a855f7', -.65, -.2, .5, .07);
            p('#dc2626', Array.from({ length: 10 }, (_, i) => { let a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .07 : .17; return [-.1 + q * Math.cos(a), -.49 + q * Math.sin(a)]; }));
            break;
        }
        case 'ssu_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            for (const x of [-1.45, .1]) {
                b('#171b18', x, .25, 1.35, .5);
                for (let i = 0; i < 5; i++)
                    b('#68705b', x + .08 + i * .25, .36, .17, .24);
            }
            p('#35432e', [[-1.5, .25], [-1.2, -.4], [1.1, -.4], [1.5, .25]]);
            b('#566348', -.85, -.65, 1.7, .3);
            p('#69775b', [[-.65, -.65], [-.4, -1.02], [.45, -1.02], [.75, -.65]]);
            for (const y of [-.94, -.73])
                b('#90988a', .5, y, 1.05, .13);
            for (const x of [-1.1, .75]) {
                b('#46533a', x, -.48, .38, .23);
                b('#a855f7', x, .03, .34, .08);
            }
            b('#b91c1c', -.25, -.55, .5, .08);
            break;
        }
        case 'ssu_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#657066', [[.7, 0], [-.8, -1.25], [-1.1, -1.12], [-.5, -.15], [-1.35, -.45], [-1.35, .45], [-.5, .15], [-1.1, 1.12], [-.8, 1.25]]);
            p('#a1aaa0', [[1.5, 0], [.9, -.18], [-1.3, -.12], [-1.45, 0], [-1.3, .12], [.9, .18]]);
            for (const y of [-.8, -.4, .4, .8]) {
                b('#35433a', -.85, y - .09, .55, .18);
                b('#a855f7', -.94, y - .06, .14, .12);
            }
            b('#263b48', .8, -.07, .3, .14);
            for (const y of [-.7, .7])
                p('#dc2626', Array.from({ length: 10 }, (_, i) => { let a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .06 : .14; return [-.65 + q * Math.cos(a), y + q * Math.sin(a)]; }));
            break;
        }
        case 'ssu_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#792c30', [[-1.5, .1], [1.55, .1], [1.15, .53], [-1.15, .53]]);
            p('#3e514b', [[-1.5, -.24], [1.12, -.24], [1.55, .1], [1.2, .36], [-1.3, .36]]);
            b('#758276', -1.25, -.35, 2.35, .12);
            b('#46564e', -.5, -.85, .65, .5);
            b('#849084', -.62, -.88, .88, .15);
            b('#a855f7', -.48, -.81, .6, .07);
            b('#69796d', -.22, -1.23, .07, .35);
            for (const x of [-1.13, .35, .85]) {
                b('#53645a', x, -.52, .36, .24);
                for (let i = 0; i < 3; i++)
                    b('#a1aaa0', x + .25, -.49 + i * .065, .42, .045);
            }
            for (let i = 0; i < 6; i++)
                b('#a855f7', -1.15 + i * .38, .04, .22, .06);
            break;
        }
        case 'sibr_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            b('#151521', -1.35, .25, 2.7, .45);
            for (let i = 0; i < 8; i++)
                o('#596174', -1.15 + i * .33, .47, .15);
            b('#333344', -1.25, -.3, 2.5, .6);
            b('#b4beca', -.95, -.65, 1.65, .42);
            b('#172333', -.82, -.55, 1.35, .12);
            b('#a78bfa', -.82, -.51, 1.35, .045);
            b('#687387', -.3, -1, .1, .35);
            p('#d5dce5', [[-.85, -1.18], [-.12, -.94], [.35, -1.38], [.12, -.85], [-.4, -.75]]);
            o('#a78bfa', -.1, -.96, .12);
            b('#424052', .8, -.48, .6, .12);
            break;
        }
        case 'sibr_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            b('#151521', -1.35, .25, 2.7, .45);
            for (let i = 0; i < 8; i++)
                o('#596174', -1.15 + i * .33, .47, .15);
            p('#353544', [[-1.4, .25], [-1.2, -.65], [.65, -.65], [1.2, .25]]);
            b('#c1c9d4', -1.05, -.88, .7, .42);
            b('#334155', -.95, -.78, .48, .13);
            for (let i = 0; i < 4; i++)
                b('#697487', -.2 + i * .17, -.6, .09, .65);
            b('#a78bfa', -.22, -.25, .75, .08);
            p('#81899a', [[.55, -.45], [1.05, -.55], [1.65, -.05], [1.05, .45], [.55, .35]]);
            for (let i = 0; i < 4; i++)
                p('#d4dbe4', [[.8 + i * .16, -.42 + i * .1], [1.05 + i * .16, -.48 + i * .1], [1.03 + i * .16, .28 - i * .06], [.8 + i * .16, .36 - i * .06]]);
            break;
        }
        case 'sibr_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            p('#252535', [[1.5, 0], [.65, -.35], [-.65, -1.2], [-1.35, -.9], [-.8, 0], [-1.35, .9], [-.65, 1.2], [.65, .35]]);
            b('#b4beca', -.75, -.27, 1.65, .54);
            b('#253346', .35, -.17, .45, .34);
            for (const y of [-.85, .85]) {
                b('#515269', -.95, y - .13, .7, .26);
                b('#a78bfa', -1.1, y - .08, .2, .16);
            }
            o('#67748a', -.25, 0, .34);
            o('#171522', -.25, 0, .24);
            o('#a78bfa', -.25, 0, .1);
            break;
        }
        case 'sibr_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            b('#151521', -1.35, .25, 2.7, .45);
            for (let i = 0; i < 8; i++)
                o('#596174', -1.15 + i * .33, .47, .15);
            b('#252535', -1.45, -.35, 2.9, .65);
            for (const x of [-1.3, .65]) {
                b('#aeb8c6', x, -.95, .65, .7);
                b('#303c50', x + .08, -.85, .49, .15);
                for (let i = 0; i < 3; i++)
                    b('#596579', x + .1 + i * .16, -.6, .09, .27);
                b('#4c4b62', x, -1.05, .65, .13);
            }
            b('#55546b', -.58, -.55, 1.16, .65);
            p('#090912', [[-.35, -.6], [-.35, -1.55], [.12, -1.8], [.35, -1.5], [.35, -.6]]);
            p('#a78bfa', [[-.07, -1.58], [.04, -1.4], [-.08, -1.12], [.08, -.85], [-.02, -.68], [-.16, -1.1]]);
            for (const x of [-.62, .48]) {
                b('#778399', x, -1.32, .13, .82);
                b('#a78bfa', x, -1.1, .13, .09);
            }
            b('#3c3a52', .85, -.35, .65, .18);
            b('#a78bfa', 1.4, -.32, .16, .1);
            break;
        }
        case 'spr_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            track(-1.2, .28, 2.4);
            p('#c2d0da', [[-1.25, .28], [-1.05, -.35], [.65, -.42], [1.2, .28]]);
            p('#f1f5f9', [[-.85, -.34], [-.5, -.76], [.45, -.76], [.8, -.34]]);
            b('#475569', .35, -.62, 1.05, .14);
            b('#a78bfa', -.75, -.2, .5, .08);
            p('#8193a3', [[-1, .1], [-.6, -.2], [-.25, .2]]);
            b('#e2e8f0', 1.1, .05, .25, .2);
            break;
        }
        case 'spr_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            track(-1.5, .3, 1.4);
            track(.1, .3, 1.4);
            p('#dbe5eb', [[-1.5, .3], [-1.25, -.48], [1, -.48], [1.5, .3]]);
            b('#64748b', -1.2, -.3, 2.4, .12);
            p('#f1f5f9', [[-.7, -.48], [-.5, -.95], [.55, -.95], [.85, -.48]]);
            for (const y of [-.88, -.62]) {
                b('#475569', .45, y, 1.15, .12);
                b('#cbd5e1', 1.35, y - .025, .25, .17);
            }
            for (let i = 0; i < 4; i++)
                b('#a78bfa', -1.15 + i * .18, -.22, .09, .12);
            p('#94a3b8', [[.85, .05], [1.5, .12], [1.65, .4], [.85, .4]]);
            break;
        }
        case 'spr_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            p('#cbd5e1', [[1.5, 0], [.45, -.35], [-.55, -1.3], [-1.15, -1.2], [-.75, -.2], [-1.45, -.45], [-1.45, .45], [-.75, .2], [-1.15, 1.2], [-.55, 1.3], [.45, .35]]);
            p('#f8fafc', [[1.5, 0], [.5, -.22], [-1.25, -.2], [-1.25, .2], [.5, .22]]);
            b('#334155', .55, -.12, .42, .24);
            for (const y of [-.8, -.43, .43, .8]) {
                b('#475569', -.85, y - .12, .68, .24);
                b('#a78bfa', -.99, y - .07, .16, .14);
            }
            for (const y of [-1, 1])
                b('#94a3b8', -.85, y - .06, .35, .12);
            break;
        }
        case 'spr_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            track(-1.65, .35, 1.05);
            track(-.53, .35, 1.05);
            track(.6, .35, 1.05);
            p('#dbe5eb', [[-1.65, .35], [-1.45, -.4], [1.35, -.4], [1.65, .35]]);
            b('#f1f5f9', -1.25, -.92, 2.5, .52);
            b('#475569', -.42, -1.28, .84, .36);
            b('#bae6fd', -.3, -1.19, .6, .1);
            b('#64748b', -.06, -1.65, .12, .37);
            b('#94a3b8', -.38, -1.63, .76, .09);
            for (const x of [-1.2, .65]) {
                b('#64748b', x, -.67, .55, .27);
                b('#334155', x + .25, -.62, .75, .1);
                for (let i = 0; i < 3; i++)
                    b('#a78bfa', x + i * .16, -.24, .08, .15);
            }
            for (let i = 0; i < 5; i++)
                b('#8193a3', -.95 + i * .42, .05, .24, .13);
            p('#94a3b8', [[1.25, .02], [1.65, .12], [1.85, .42], [1.25, .42]]);
            break;
        }
        // ===== エジプト王国 =====
        case 'egy_mid': {
            ctx.fillStyle = '#76501d';
            ctx.fillRect(-r * .85, -r * .05, r * 1.65, r * .48);
            ctx.fillStyle = '#d6a52c';
            ctx.beginPath();
            ctx.moveTo(-r * .65, -r * .05);
            ctx.lineTo(-r * .35, -r * .55);
            ctx.lineTo(r * .35, -r * .45);
            ctx.lineTo(r * .75, -r * .05);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#b88932';
            ctx.fillRect(r * .25, r * .25, r * .28, r * .45);
            ctx.fillRect(r * .65, r * .25, r * .28, r * .45);
            ctx.fillStyle = '#e7bd55';
            ctx.fillRect(-r * .12, -r * .95, r * .48, r * .62);
            ctx.fillStyle = '#164e63';
            ctx.beginPath();
            ctx.moveTo(-r * .25, -r * .90);
            ctx.lineTo(r * .05, -r * 1.30);
            ctx.lineTo(r * .48, -r * .90);
            ctx.lineTo(r * .42, -r * .45);
            ctx.lineTo(-r * .18, -r * .45);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(r * .27, -r * .72, r * .065, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(-r * .15, -r * .05, r * .55, r * .12);
            break;
        }
        case 'egy_n10': {
            ctx.fillStyle = '#69451e';
            ctx.fillRect(-r * 1.15, -r * .05, r * 2.30, r * .72);
            ctx.fillStyle = '#c49a45';
            ctx.beginPath();
            ctx.moveTo(-r * .65, -r * .05);
            ctx.lineTo(-r * .48, -r * .85);
            ctx.lineTo(r * .48, -r * .85);
            ctx.lineTo(r * .65, -r * .05);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#e0b84f';
            ctx.fillRect(-r * 1.12, -r * .85, r * .48, r * .90);
            ctx.fillRect(r * .64, -r * .85, r * .48, r * .90);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(-r * 1.18, -r * .92, r * .60, r * .12);
            ctx.fillRect(r * .58, -r * .92, r * .60, r * .12);
            ctx.fillStyle = '#21170d';
            ctx.fillRect(-r * .25, -r * .55, r * .50, r * .58);
            ctx.fillStyle = '#2dd4bf';
            ctx.fillRect(-r * .12, -r * .45, r * .24, r * .40);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(0, -r * .72, r * .12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-r * .42, -r * .85);
            ctx.lineTo(0, -r * 1.05);
            ctx.lineTo(r * .42, -r * .85);
            ctx.stroke();
            break;
        }
        case 'egy_n20': {
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = r * .48;
            ctx.beginPath();
            ctx.moveTo(-r * 1.10, r * .25);
            ctx.lineTo(-r * .75, -r * .25);
            ctx.lineTo(-r * .25, r * .20);
            ctx.lineTo(r * .15, -r * .30);
            ctx.lineTo(r * .65, -r * .05);
            ctx.stroke();
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = r * .10;
            ctx.beginPath();
            ctx.moveTo(-r * 1.10, r * .25);
            ctx.lineTo(-r * .75, -r * .25);
            ctx.lineTo(-r * .25, r * .20);
            ctx.lineTo(r * .15, -r * .30);
            ctx.lineTo(r * .65, -r * .05);
            ctx.stroke();
            ctx.fillStyle = '#050506';
            ctx.beginPath();
            ctx.moveTo(r * .35, -r * .20);
            ctx.lineTo(r * .75, -r * .75);
            ctx.lineTo(r * 1.25, -r * .60);
            ctx.lineTo(r * 1.38, -r * .28);
            ctx.lineTo(r * 1.00, -r * .02);
            ctx.lineTo(r * .55, r * .02);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(r * .60, -r * .52);
            ctx.lineTo(r * 1.12, -r * .48);
            ctx.lineTo(r * 1.28, -r * .25);
            ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(r * 1.05, -r * .42, r * .09, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fca5a5';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(r * .85, -r * .12);
            ctx.lineTo(r * 1.30, -r * .18);
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.moveTo(r * 1.12, -r * .16);
            ctx.lineTo(r * 1.05, r * .10);
            ctx.lineTo(r * 1.22, -r * .15);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'egy_final': {
            ctx.fillStyle = '#6b4515';
            ctx.beginPath();
            ctx.moveTo(-r * 1.12, r * .82);
            ctx.lineTo(0, -r * 1.15);
            ctx.lineTo(r * 1.12, r * .82);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#d4a52c';
            ctx.beginPath();
            ctx.moveTo(-r * 1.12, r * .82);
            ctx.lineTo(0, -r * 1.15);
            ctx.lineTo(0, r * .82);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#a87924';
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.15);
            ctx.lineTo(r * 1.12, r * .82);
            ctx.lineTo(0, r * .82);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-r * .80, r * .30);
            ctx.lineTo(r * .80, r * .30);
            ctx.moveTo(-r * .48, -r * .25);
            ctx.lineTo(r * .48, -r * .25);
            ctx.stroke();
            ctx.fillStyle = '#164e63';
            ctx.fillRect(-r * .18, -r * 1.22, r * .36, r * .18);
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.68);
            ctx.lineTo(r * .22, -r * 1.35);
            ctx.lineTo(0, -r * 1.18);
            ctx.lineTo(-r * .22, -r * 1.35);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#082f49';
            ctx.beginPath();
            ctx.ellipse(0, -r * .02, r * .65, r * .30, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, -r * .02, r * .65, r * .30, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(0, -r * .02, r * .20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#082f49';
            ctx.beginPath();
            ctx.arc(0, -r * .02, r * .085, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#172554';
            ctx.fillRect(-r * .70, r * .53, r * .30, r * .18);
            ctx.fillRect(r * .40, r * .53, r * .30, r * .18);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(-r * .55, r * .62, r * .07, 0, Math.PI * 2);
            ctx.arc(r * .55, r * .62, r * .07, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'mrb_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            track(-1.2, .28, 2.4);
            p('#c2d0da', [[-1.25, .28], [-1.05, -.35], [.65, -.42], [1.2, .28]]);
            p('#87948a', [[-.85, -.34], [-.5, -.76], [.45, -.76], [.8, -.34]]);
            b('#475569', .35, -.62, 1.05, .14);
            b('#a78bfa', -.75, -.2, .5, .08);
            p('#8193a3', [[-1, .1], [-.6, -.2], [-.25, .2]]);
            b('#e2e8f0', 1.1, .05, .25, .2);
            b('#58664d', -.98, -.12, .34, .25);
            b('#d59a54', -.44, -.49, .12, .15);
            b('#895b43', .05, .12, .38, .1);
            break;
        }
        case 'mrb_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            track(-1.5, .3, 1.4);
            track(.1, .3, 1.4);
            p('#a4aaa0', [[-1.5, .3], [-1.25, -.48], [1, -.48], [1.5, .3]]);
            b('#64748b', -1.2, -.3, 2.4, .12);
            p('#87948a', [[-.7, -.48], [-.5, -.95], [.55, -.95], [.85, -.48]]);
            for (const y of [-.88, -.62]) {
                b('#475569', .45, y, 1.15, .12);
                b('#cbd5e1', 1.35, y - .025, .25, .17);
            }
            for (let i = 0; i < 4; i++)
                b('#a78bfa', -1.15 + i * .18, -.22, .09, .12);
            p('#94a3b8', [[.85, .05], [1.5, .12], [1.65, .4], [.85, .4]]);
            b('#58664d', -.95, -.18, .52, .28);
            b('#d59a54', -.18, -.82, .13, .25);
            b('#895b43', .35, .08, .42, .12);
            break;
        }
        case 'mrb_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            p('#cbd5e1', [[1.5, 0], [.45, -.35], [-.55, -1.3], [-1.15, -1.2], [-.75, -.2], [-1.45, -.45], [-1.45, .45], [-.75, .2], [-1.15, 1.2], [-.55, 1.3], [.45, .35]]);
            p('#87948a', [[1.5, 0], [.5, -.22], [-1.25, -.2], [-1.25, .2], [.5, .22]]);
            b('#334155', .55, -.12, .42, .24);
            for (const y of [-.8, -.43, .43, .8]) {
                b('#475569', -.85, y - .12, .68, .24);
                b('#a78bfa', -.99, y - .07, .16, .14);
            }
            for (const y of [-1, 1])
                b('#94a3b8', -.85, y - .06, .35, .12);
            b('#d59a54', -.45, -.92, .15, .25);
            b('#d59a54', -.45, .67, .15, .25);
            b('#58664d', -.65, -.13, .45, .26);
            break;
        }
        case 'mrb_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, y, w) => { b('#202934', x, y, w, .42); for (let i = 0; i < 6; i++)
                o('#64748b', x + w * (i + .5) / 6, y + .21, .14); };
            track(-1.65, .35, 1.05);
            track(-.53, .35, 1.05);
            track(.6, .35, 1.05);
            p('#a4aaa0', [[-1.65, .35], [-1.45, -.4], [1.35, -.4], [1.65, .35]]);
            b('#87948a', -1.25, -.92, 2.5, .52);
            b('#475569', -.42, -1.28, .84, .36);
            b('#bae6fd', -.3, -1.19, .6, .1);
            b('#64748b', -.06, -1.65, .12, .37);
            b('#94a3b8', -.38, -1.63, .76, .09);
            for (const x of [-1.2, .65]) {
                b('#64748b', x, -.67, .55, .27);
                b('#334155', x + .25, -.62, .75, .1);
                for (let i = 0; i < 3; i++)
                    b('#a78bfa', x + i * .16, -.24, .08, .15);
            }
            for (let i = 0; i < 5; i++)
                b('#8193a3', -.95 + i * .42, .05, .24, .13);
            p('#94a3b8', [[1.25, .02], [1.65, .12], [1.85, .42], [1.25, .42]]);
            b('#58664d', -.95, -.78, .5, .28);
            b('#d59a54', -.32, -.88, .16, .4);
            b('#895b43', .35, -.32, .45, .18);
            b('#d59a54', .05, -.88, .16, .4);
            b('#334155', -.95, -1.05, .28, .13);
            break;
        }
        case 'cpla_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252a24', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#777b64', x + w * (i + .5) / 6, .55, .13); };
            const turret = (x, y) => { b('#414b32', x, y, .48, .24); b('#777b64', x + .3, y + .07, .65, .09); };
            track(-1.25, 2.5);
            p('#596342', [[-1.3, .35], [-1.1, -.3], [.8, -.4], [1.3, .35]]);
            p('#85876a', [[-.8, -.3], [-.45, -.8], [.55, -.72], [.85, -.3]]);
            b('#333c2c', .4, -.6, 1.2, .14);
            for (let i = 0; i < 5; i++)
                b('#777b64', -1 + i * .4, .02, .32, .18);
            b('#b91c1c', -.35, -.62, .28, .12);
            break;
        }
        case 'cpla_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252a24', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#777b64', x + w * (i + .5) / 6, .55, .13); };
            const turret = (x, y) => { b('#414b32', x, y, .48, .24); b('#777b64', x + .3, y + .07, .65, .09); };
            track(-1.55, 1.45);
            track(.05, 1.45);
            b('#596342', -1.55, -.4, 3.1, .75);
            b('#85876a', -.8, -.85, 1.6, .45);
            for (const x of [-1.35, -.35, .65])
                turret(x, -.6);
            for (let i = 0; i < 5; i++)
                b('#343d2c', -1.2 + i * .22, -1.05, .17, .35);
            b('#b91c1c', -.2, -.78, .4, .15);
            break;
        }
        case 'cpla_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252a24', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#777b64', x + w * (i + .5) / 6, .55, .13); };
            const turret = (x, y) => { b('#414b32', x, y, .48, .24); b('#777b64', x + .3, y + .07, .65, .09); };
            p('#777b64', [[1.6, 0], [.35, -.3], [-.7, -1.35], [-1.15, -1.25], [-.65, -.2], [-1.5, -.55], [-1.5, .55], [-.65, .2], [-1.15, 1.25], [-.7, 1.35], [.35, .3]]);
            p('#b5b6a4', [[1.6, 0], [.5, -.2], [-1.35, -.18], [-1.35, .18], [.5, .2]]);
            for (const y of [-.8, -.4, .4, .8]) {
                b('#414b32', -.85, y - .1, .7, .2);
                b('#fbbf24', -.95, y - .06, .12, .12);
            }
            for (const y of [-.95, .95])
                o('#b91c1c', -.75, y, .13);
            b('#263746', .65, -.1, .35, .2);
            break;
        }
        case 'cpla_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252a24', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#777b64', x + w * (i + .5) / 6, .55, .13); };
            const turret = (x, y) => { b('#414b32', x, y, .48, .24); b('#777b64', x + .3, y + .07, .65, .09); };
            for (const x of [-1.65, -.55, .55])
                track(x, 1.05);
            b('#414b32', -1.65, -.45, 3.3, .8);
            b('#85876a', -.55, -1.05, 1.1, .6);
            b('#263746', -.4, -.92, .8, .14);
            for (const x of [-1.4, .7]) {
                turret(x, -.62);
                for (let i = 0; i < 3; i++) {
                    b('#596342', x + i * .19, -1.25, .16, .58);
                    o('#30392b', x + i * .19 + .08, -1.25, .08);
                }
            }
            b('#b91c1c', -.25, -.68, .5, .16);
            b('#777b64', -.07, -1.5, .14, .45);
            for (let i = 0; i < 7; i++)
                b('#777b64', -1.4 + i * .4, .03, .25, .15);
            break;
        }
        case 'kug_mid': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#eeeeee', x, y, .34, .22); o('#c83b45', x + .17, y + .09, .065); o('#315fa2', x + .17, y + .14, .065); };
            track(-1.25, 2.5);
            p('#52634b', [[-1.3, .3], [-1.05, -.28], [1, -.28], [1.3, .3]]);
            p('#77846b', [[-.9, -.28], [-.65, -.78], [.55, -.72], [.85, -.28]]);
            b('#465443', -1.95, -.55, 1.35, .12);
            for (let i = 0; i < 5; i++)
                b('#354537', -1 + i * .4, .05, .28, .14);
            mark(.2, -.62);
            ctx.restore();
            break;
        }
        case 'kug_n10': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#eeeeee', x, y, .34, .22); o('#c83b45', x + .17, y + .09, .065); o('#315fa2', x + .17, y + .14, .065); };
            track(-1.4, 2.8);
            b('#69745b', -1.4, -.25, 2.8, .55);
            p('#879079', [[-.65, -.25], [-.65, -.92], [.95, -.92], [1.2, -.25]]);
            b('#465443', -2, -.7, 1.5, .15);
            b('#354537', -1.85, -.76, .25, .27);
            for (let i = 0; i < 4; i++)
                b('#424e3e', .2 + i * .19, -.8, .12, .38);
            mark(.5, -.55);
            ctx.restore();
            break;
        }
        case 'kug_n20': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#eeeeee', x, y, .34, .22); o('#c83b45', x + .17, y + .09, .065); o('#315fa2', x + .17, y + .14, .065); };
            p('#8597a5', [[-1.65, 0], [-.45, -.24], [.65, -1.15], [1.1, -1.05], [.55, -.25], [1.45, -.65], [1.3, -.15], [1.3, .15], [1.45, .65], [.55, .25], [1.1, 1.05], [.65, 1.15], [-.45, .24]]);
            p('#b4c2ca', [[-1.65, 0], [-.45, -.18], [1.3, -.18], [1.3, .18], [-.45, .18]]);
            p('#263d50', [[-1.1, 0], [-.6, -.13], [-.3, 0], [-.6, .13]]);
            for (const y of [-.15, .04])
                b('#65c9ef', 1.25, y, .18, .1);
            mark(.35, .53);
            ctx.restore();
            break;
        }
        case 'kug_final': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#eeeeee', x, y, .34, .22); o('#c83b45', x + .17, y + .09, .065); o('#315fa2', x + .17, y + .14, .065); };
            track(-1.65, 3.3);
            p('#c2ae86', [[-1.7, .3], [-1.35, -.35], [1.35, -.35], [1.7, .3]]);
            p('#e0cba1', [[-1.15, -.35], [-.8, -.95], [.95, -.95], [1.4, -.35]]);
            b('#9b8967', -2.25, -.7, 1.5, .17);
            b('#75684e', -2.2, -.75, .3, .27);
            b('#394a53', -.15, -1.05, .4, .18);
            b('#b5a17d', .65, -1.2, .5, .28);
            b('#5b5c50', .25, -1.14, .5, .08);
            for (let i = 0; i < 6; i++)
                b('#9b8967', -1.4 + i * .48, .03, .38, .17);
            b('#e5e7eb', .55, -.72, .5, .28);
            for (let i = 0; i < 3; i++)
                b('#a54a4a', .55, -.72 + i * .095, .5, .045);
            b('#344b75', .55, -.72, .2, .15);
            ctx.fillStyle = '#ffffff';
            ctx.font = `${r * .18}px sans-serif`;
            ctx.fillText('★', .58 * r, -.58 * r);
            ctx.fillStyle = '#f5f0df';
            ctx.font = `${r * .16}px sans-serif`;
            ctx.fillText('LIBERTY', -.4 * r, -.45 * r);
            ctx.restore();
            break;
        }
        case 'xnh_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#24232a', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#9b7951', x + w * (i + .5) / 6, .55, .13); };
            const roof = (x, y, w) => { p('#d4a72c', [[x - w / 2 - .12, y + .12], [x - w * .3, y], [x, y - .22], [x + w * .3, y], [x + w / 2 + .12, y + .12]]); b('#7e2929', x - w / 2, y + .12, w, .09); };
            const black = (x, y, w, h) => { b('#17131f', x, y, w, h); b('#a855f7', x + w * .15, y + h * .4, w * .7, h * .15); };
            track(-1.2, 2.4);
            p('#9e352e', [[-1.3, .35], [-1, -.28], [.85, -.28], [1.3, .35]]);
            b('#b94a35', -.65, -.65, 1.25, .4);
            roof(-.05, -.77, 1.2);
            b('#d4a72c', .4, -.53, 1.05, .13);
            o('#35a98b', .35, -.42, .13);
            black(-1.1, .05, .35, .2);
            break;
        }
        case 'xnh_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#24232a', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#9b7951', x + w * (i + .5) / 6, .55, .13); };
            const roof = (x, y, w) => { p('#d4a72c', [[x - w / 2 - .12, y + .12], [x - w * .3, y], [x, y - .22], [x + w * .3, y], [x + w / 2 + .12, y + .12]]); b('#7e2929', x - w / 2, y + .12, w, .09); };
            const black = (x, y, w, h) => { b('#17131f', x, y, w, h); b('#a855f7', x + w * .15, y + h * .4, w * .7, h * .15); };
            track(-1.55, 1.45);
            track(.05, 1.45);
            b('#9e352e', -1.55, -.35, 3.1, .7);
            for (const x of [-1.05, 0, 1.05]) {
                b('#b94a35', x - .38, -.75, .76, .45);
                roof(x, -.85, .76);
                b('#d4a72c', x - .24, -.55, .48, .08);
            }
            b('#d4a72c', .85, -.55, .85, .13);
            black(-1.45, -.25, .65, .35);
            black(.65, .03, .65, .2);
            break;
        }
        case 'xnh_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#24232a', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#9b7951', x + w * (i + .5) / 6, .55, .13); };
            const roof = (x, y, w) => { p('#d4a72c', [[x - w / 2 - .12, y + .12], [x - w * .3, y], [x, y - .22], [x + w * .3, y], [x + w / 2 + .12, y + .12]]); b('#7e2929', x - w / 2, y + .12, w, .09); };
            const black = (x, y, w, h) => { b('#17131f', x, y, w, h); b('#a855f7', x + w * .15, y + h * .4, w * .7, h * .15); };
            p('#9e352e', [[1.65, 0], [.45, -.3], [-.55, -1.35], [-1.3, -1.1], [-.75, -.15], [-1.5, 0], [-.75, .15], [-1.3, 1.1], [-.55, 1.35], [.45, .3]]);
            for (const s of [-1, 1]) {
                for (let i = 0; i < 4; i++)
                    p('#d4a72c', [[-.2 - i * .23, s * .18], [-.65 - i * .15, s * (.5 + i * .17)], [-.8 - i * .15, s * (.38 + i * .17)]]);
                black(-1.15, s * .65 - .12, .48, .24);
            }
            p('#d4a72c', [[1.65, 0], [.65, -.2], [-1.2, -.12], [-1.2, .12], [.65, .2]]);
            o('#35a98b', .7, 0, .12);
            break;
        }
        case 'xnh_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#24232a', x, .35, w, .4); for (let i = 0; i < 6; i++)
                o('#9b7951', x + w * (i + .5) / 6, .55, .13); };
            const roof = (x, y, w) => { p('#d4a72c', [[x - w / 2 - .12, y + .12], [x - w * .3, y], [x, y - .22], [x + w * .3, y], [x + w / 2 + .12, y + .12]]); b('#7e2929', x - w / 2, y + .12, w, .09); };
            const black = (x, y, w, h) => { b('#17131f', x, y, w, h); b('#a855f7', x + w * .15, y + h * .4, w * .7, h * .15); };
            for (const x of [-1.65, -.55, .55])
                track(x, 1.05);
            b('#9e352e', -1.65, -.4, 3.3, .75);
            for (const x of [-1.05, 1.05]) {
                b('#b94a35', x - .4, -.8, .8, .4);
                roof(x, -.9, .8);
            }
            b('#9e352e', -.55, -1.2, 1.1, .8);
            roof(0, -1.35, 1.1);
            roof(0, -.95, 1.35);
            o('#35a98b', 0, -.72, .19);
            for (const x of [-1.5, -.95, .55, 1.1])
                black(x, -.22, .4, .42);
            p('#17131f', [[.6, -.65], [1.35, -.8], [1.75, -.55], [1.75, -.3], [.6, -.35]]);
            b('#a855f7', .8, -.55, .85, .1);
            o('#d8b4fe', 1.7, -.45, .13);
            b('#d4a72c', -1.55, .22, 3.1, .08);
            break;
        }
        case 'roc_mid': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#c52c38', x, y, .42, .28); b('#173c82', x, y, .23, .17); p('#fff', Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, z = i % 2 ? .045 : .075; return [x + .115 + Math.cos(a) * z, y + .085 + Math.sin(a) * z]; })); o('#fff', x + .115, y + .085, .04); };
            track(-1.25, 2.5);
            p('#52634b', [[-1.3, .3], [-1.05, -.28], [1, -.28], [1.3, .3]]);
            p('#77846b', [[-.9, -.28], [-.65, -.78], [.55, -.72], [.85, -.28]]);
            b('#465443', -1.95, -.55, 1.35, .12);
            for (let i = 0; i < 5; i++)
                b('#354537', -1 + i * .4, .05, .28, .14);
            mark(.2, -.62);
            ctx.restore();
            break;
        }
        case 'roc_n10': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#eeeeee', x, y, .34, .22); o('#c83b45', x + .17, y + .09, .065); o('#315fa2', x + .17, y + .14, .065); };
            track(-1.65, 3.3);
            p('#c2ae86', [[-1.7, .3], [-1.35, -.35], [1.35, -.35], [1.7, .3]]);
            p('#e0cba1', [[-1.15, -.35], [-.8, -.95], [.95, -.95], [1.4, -.35]]);
            b('#9b8967', -2.25, -.7, 1.5, .17);
            b('#75684e', -2.2, -.75, .3, .27);
            b('#394a53', -.15, -1.05, .4, .18);
            b('#b5a17d', .65, -1.2, .5, .28);
            b('#5b5c50', .25, -1.14, .5, .08);
            for (let i = 0; i < 6; i++)
                b('#9b8967', -1.4 + i * .48, .03, .38, .17);
            b('#e5e7eb', .55, -.72, .5, .28);
            for (let i = 0; i < 3; i++)
                b('#a54a4a', .55, -.72 + i * .095, .5, .045);
            b('#344b75', .55, -.72, .2, .15);
            ctx.fillStyle = '#ffffff';
            ctx.font = `${r * .18}px sans-serif`;
            ctx.fillText('★', .58 * r, -.58 * r);
            ctx.fillStyle = '#f5f0df';
            ctx.font = `${r * .16}px sans-serif`;
            ctx.fillText('PATTON', -.4 * r, -.45 * r);
            ctx.restore();
            break;
        }
        case 'roc_n20': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const track = (x, w) => { b('#252b29', x, .28, w, .43); for (let i = 0; i < 7; i++)
                o('#69716b', x + w * (i + .5) / 7, .49, .12); };
            const mark = (x, y) => { b('#e5e7eb', x - .13, y + .04, .6, .12); o('#233e70', x + .17, y + .1, .15); p('#fff', Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, z = i % 2 ? .045 : .11; return [x + .17 + Math.cos(a) * z, y + .1 + Math.sin(a) * z]; })); };
            p('#8597a5', [[-1.65, 0], [-.45, -.24], [.65, -1.15], [1.1, -1.05], [.55, -.25], [1.45, -.65], [1.3, -.15], [1.3, .15], [1.45, .65], [.55, .25], [1.1, 1.05], [.65, 1.15], [-.45, .24]]);
            p('#b4c2ca', [[-1.65, 0], [-.45, -.18], [1.3, -.18], [1.3, .18], [-.45, .18]]);
            p('#263d50', [[-1.1, 0], [-.6, -.13], [-.3, 0], [-.6, .13]]);
            for (const y of [-.15, .04])
                b('#65c9ef', 1.25, y, .18, .1);
            mark(.35, .53);
            ctx.restore();
            break;
        }
        case 'roc_final': {
            ctx.save();
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            p('#762e38', [[-1.9, .15], [1.85, .15], [1.4, .48], [-1.35, .48]]);
            p('#778b9d', [[-1.9, .15], [-1.45, -.3], [1.55, -.3], [1.85, .15], [1.4, .3], [-1.5, .3]]);
            b('#b4bec7', -1.45, -.39, 2.95, .13);
            b('#8495a5', -.2, -1.02, .9, .64);
            b('#354b60', -.14, -.95, .78, .14);
            b('#aebbc6', .12, -1.32, .1, .3);
            b('#aebbc6', -.17, -1.26, .65, .08);
            for (const x of [-1.3, -.75, .85, 1.2]) {
                b('#526575', x, -.58, .32, .2);
                b('#aab7c2', x - .38, -.53, .45, .07);
            }
            for (let i = 0; i < 6; i++)
                b('#c6d1db', -1.3 + i * .45, -.12, .28, .06);
            b('#eee', .75, -.95, .48, .28);
            for (let i = 0; i < 4; i++)
                b('#a63440', .75, -.95 + i * .07, .48, .035);
            b('#243e73', .75, -.95, .21, .15);
            ctx.fillStyle = '#fff';
            ctx.font = `${r * .15}px sans-serif`;
            ctx.fillText('★', .78 * r, -.83 * r);
            ctx.fillText('COLUMBIA', -.55 * r, .12 * r);
            ctx.restore();
            break;
        }
        case 'xng_mid': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const k = '#17131f', g = '#d6ad49', v = '#a855f7', red = '#9e2037', steel = '#42364e';
            const roof = (x, y, w) => { p(g, [[x - w * .6, y + .1], [x - w * .35, y - .04], [x, y - .22], [x + w * .35, y - .04], [x + w * .6, y + .1]]); b(red, x - w * .4, y + .1, w * .8, .09); };
            const track = (x, w) => { b(k, x, .35, w, .42); for (let i = 0; i < 6; i++) {
                o(steel, x + w * (i + .5) / 6, .56, .13);
                o(g, x + w * (i + .5) / 6, .56, .045);
            } };
            const eye = (x, y) => { p(g, [[x - .23, y], [x, y - .14], [x + .23, y], [x, y + .14]]); o(v, x, y, .09); };
            const scales = (x, y, n) => { for (let i = 0; i < n; i++)
                p(g, [[x + i * .23, y], [x + i * .23 + .12, y - .12], [x + i * .23 + .23, y], [x + i * .23 + .12, y + .08]]); };
            track(-1.3, 2.6);
            p(k, [[-1.4, .35], [-1.05, -.35], [.9, -.35], [1.45, .35]]);
            p(steel, [[-.8, -.35], [-.55, -.85], [.5, -.85], [.95, -.35]]);
            roof(0, -.9, 1.2);
            b(k, .45, -.65, 1.2, .24);
            b(v, .65, -.59, .9, .07);
            scales(-1.1, .15, 9);
            eye(0, -.43);
            p(g, [[-.8, -.55], [-1.15, -1.05], [-.65, -.78]]);
            break;
        }
        case 'xng_n10': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const k = '#17131f', g = '#d6ad49', v = '#a855f7', red = '#9e2037', steel = '#42364e';
            const roof = (x, y, w) => { p(g, [[x - w * .6, y + .1], [x - w * .35, y - .04], [x, y - .22], [x + w * .35, y - .04], [x + w * .6, y + .1]]); b(red, x - w * .4, y + .1, w * .8, .09); };
            const track = (x, w) => { b(k, x, .35, w, .42); for (let i = 0; i < 6; i++) {
                o(steel, x + w * (i + .5) / 6, .56, .13);
                o(g, x + w * (i + .5) / 6, .56, .045);
            } };
            const eye = (x, y) => { p(g, [[x - .23, y], [x, y - .14], [x + .23, y], [x, y + .14]]); o(v, x, y, .09); };
            const scales = (x, y, n) => { for (let i = 0; i < n; i++)
                p(g, [[x + i * .23, y], [x + i * .23 + .12, y - .12], [x + i * .23 + .23, y], [x + i * .23 + .12, y + .08]]); };
            for (const x of [-1.15, -.4, .4, 1.15]) {
                p(steel, [[x - .13, .05], [x + .2, .05], [x + .48, .6], [x + .25, .95], [x + .04, .95], [x + .12, .6]]);
                o(v, x + .2, .45, .09);
            }
            p(k, [[-1.55, .2], [-1.2, -.55], [1.2, -.55], [1.55, .2]]);
            for (const x of [-.85, 0, .85]) {
                b(steel, x - .32, -.85, .64, .4);
                roof(x, -.95, .65);
                b(k, x + .1, -.68, .75, .13);
                b(v, x + .3, -.64, .5, .04);
            }
            scales(-1.25, .03, 11);
            eye(0, -.25);
            break;
        }
        case 'xng_n20': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const k = '#17131f', g = '#d6ad49', v = '#a855f7', red = '#9e2037', steel = '#42364e';
            const roof = (x, y, w) => { p(g, [[x - w * .6, y + .1], [x - w * .35, y - .04], [x, y - .22], [x + w * .35, y - .04], [x + w * .6, y + .1]]); b(red, x - w * .4, y + .1, w * .8, .09); };
            const track = (x, w) => { b(k, x, .35, w, .42); for (let i = 0; i < 6; i++) {
                o(steel, x + w * (i + .5) / 6, .56, .13);
                o(g, x + w * (i + .5) / 6, .56, .045);
            } };
            const eye = (x, y) => { p(g, [[x - .23, y], [x, y - .14], [x + .23, y], [x, y + .14]]); o(v, x, y, .09); };
            const scales = (x, y, n) => { for (let i = 0; i < n; i++)
                p(g, [[x + i * .23, y], [x + i * .23 + .12, y - .12], [x + i * .23 + .23, y], [x + i * .23 + .12, y + .08]]); };
            p(k, [[1.65, 0], [.35, -.35], [-.55, -1.45], [-1.45, -1.1], [-.9, -.25], [-1.55, 0], [-.9, .25], [-1.45, 1.1], [-.55, 1.45], [.35, .35]]);
            for (const s of [-1, 1]) {
                for (let i = 0; i < 5; i++)
                    p(g, [[-.15 - i * .2, s * .2], [-.65 - i * .14, s * (.5 + i * .17)], [-.85 - i * .14, s * (.38 + i * .17)]]);
                b(steel, -1.25, s * .6 - .13, .65, .26);
                b(v, -1.25, s * .6 - .045, .5, .09);
            }
            p(red, [[1.55, 0], [.4, -.16], [-1.25, -.1], [-1.25, .1], [.4, .16]]);
            eye(.65, 0);
            break;
        }
        case 'xng_final': {
            const b = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x * r, y * r, w * r, h * r); };
            const p = (c, a) => { ctx.fillStyle = c; ctx.beginPath(); a.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)); ctx.closePath(); ctx.fill(); };
            const o = (c, x, y, z) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * r, y * r, z * r, 0, Math.PI * 2); ctx.fill(); };
            const k = '#17131f', g = '#d6ad49', v = '#a855f7', red = '#9e2037', steel = '#42364e';
            const roof = (x, y, w) => { p(g, [[x - w * .6, y + .1], [x - w * .35, y - .04], [x, y - .22], [x + w * .35, y - .04], [x + w * .6, y + .1]]); b(red, x - w * .4, y + .1, w * .8, .09); };
            const track = (x, w) => { b(k, x, .35, w, .42); for (let i = 0; i < 6; i++) {
                o(steel, x + w * (i + .5) / 6, .56, .13);
                o(g, x + w * (i + .5) / 6, .56, .045);
            } };
            const eye = (x, y) => { p(g, [[x - .23, y], [x, y - .14], [x + .23, y], [x, y + .14]]); o(v, x, y, .09); };
            const scales = (x, y, n) => { for (let i = 0; i < n; i++)
                p(g, [[x + i * .23, y], [x + i * .23 + .12, y - .12], [x + i * .23 + .23, y], [x + i * .23 + .12, y + .08]]); };
            for (const x of [-1.7, -.55, .6])
                track(x, 1.08);
            p(k, [[-1.8, .35], [-1.5, -.5], [1.45, -.5], [1.85, .35]]);
            for (const x of [-1.05, 1.05]) {
                b(steel, x - .42, -.9, .84, .48);
                roof(x, -1, .85);
                b(k, x + .15, -.75, .75, .17);
                b(v, x + .35, -.7, .5, .06);
            }
            b(k, -.55, -1.35, 1.1, .85);
            roof(0, -1.5, 1.05);
            roof(0, -1.1, 1.3);
            eye(0, -.85);
            scales(-1.5, .15, 13);
            for (const x of [-1.4, -.85, .65, 1.2]) {
                b(steel, x, -.35, .38, .35);
                b(v, x + .07, -.28, .24, .08);
            }
            p(steel, [[.35, -.65], [1.55, -.8], [1.9, -.5], [1.9, -.22], [.35, -.3]]);
            b(v, .65, -.55, 1.1, .12);
            o('#e9d5ff', 1.82, -.43, .15);
            break;
        }
        case 'drk_final':
        default: {
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.9);
            ctx.lineTo(r * 0.85, r * 0.55);
            ctx.lineTo(-r * 0.85, r * 0.55);
            ctx.closePath();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, r * 0.9);
            ctx.lineTo(r * 0.85, -r * 0.55);
            ctx.lineTo(-r * 0.85, -r * 0.55);
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#09090b';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
    }
    ctx.restore();
}
// 大ボス必殺技の特別攻撃エフェクト描画
function drawBossUltimateEffects(ctx, w, h) {
    bossUltimateEffects.forEach(fx => {
        const progress = 1 - (fx.life / fx.maxLife);
        const alpha = Math.max(0, Math.min(1, fx.life / (fx.maxLife * 0.35)));
        ctx.save();
        // 画面全体のフラッシュ
        if (progress < 0.25) {
            ctx.fillStyle = fx.color;
            ctx.globalAlpha = (0.25 - progress) * 0.55;
            ctx.fillRect(0, 0, w, h);
        }
        ctx.globalAlpha = alpha;
        if (fx.style === 'beam' || fx.style === 'laser') {
            // 軌道・収束極太レーザー＆衝撃波（laser も beam 描画を流用）
            const beamWidth = (1 - progress * 0.6) * 26;
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = beamWidth;
            ctx.shadowColor = fx.color;
            ctx.shadowBlur = 24;
            ctx.beginPath();
            ctx.moveTo(fx.sx, fx.sy);
            ctx.lineTo(fx.tx, fx.ty);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = beamWidth * 0.38;
            ctx.beginPath();
            ctx.moveTo(fx.sx, fx.sy);
            ctx.lineTo(fx.tx, fx.ty);
            ctx.stroke();
            // 副次レーザー
            (fx.subTargets || []).slice(0, 4).forEach(st => {
                ctx.strokeStyle = fx.secondaryColor;
                ctx.lineWidth = beamWidth * 0.25;
                ctx.beginPath();
                ctx.moveTo(fx.sx, fx.sy - 14);
                ctx.lineTo(st.x, st.y);
                ctx.stroke();
            });
            // 着弾点の拡大エネルギーリング
            const ringR = 16 + progress * 85;
            ctx.strokeStyle = fx.secondaryColor;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(fx.tx, fx.ty, ringR, 0, Math.PI * 2);
            ctx.stroke();
        }
        else if (fx.style === 'missiles') {
            // 絨毯ミサイル＆クラスター連弾の弾道と爆発
            (fx.subTargets || []).forEach((st, idx) => {
                const stagger = (idx * 0.08);
                const localP = Math.max(0, Math.min(1, (progress - stagger) / 0.65));
                if (localP <= 0)
                    return;
                const curX = fx.sx + (st.x - fx.sx) * localP;
                const arcHeight = Math.sin(localP * Math.PI) * (55 + (idx % 3) * 18);
                const curY = fx.sy + (st.y - fx.sy) * localP - arcHeight;
                if (localP < 0.92) {
                    ctx.strokeStyle = fx.secondaryColor;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(fx.sx, fx.sy);
                    ctx.quadraticCurveTo((fx.sx + st.x) * 0.5, Math.min(fx.sy, st.y) - 65, curX, curY);
                    ctx.stroke();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(curX, curY, 4, 0, Math.PI * 2);
                    ctx.fill();
                }
                else {
                    const blastR = 14 + ((localP - 0.92) / 0.08) * 34;
                    ctx.fillStyle = fx.color;
                    ctx.beginPath();
                    ctx.arc(st.x, st.y, blastR, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = '#fef08a';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }
            });
        }
        else {
            // ノヴァ・コロナ・重力崩壊波動
            const maxR = w * 0.72;
            for (let k = 0; k < 3; k++) {
                const waveP = Math.max(0, Math.min(1, progress * 1.25 - k * 0.14));
                if (waveP <= 0)
                    continue;
                const rad = 18 + waveP * maxR;
                ctx.strokeStyle = k % 2 === 0 ? fx.color : fx.secondaryColor;
                ctx.lineWidth = 5 - k;
                ctx.shadowColor = fx.color;
                ctx.shadowBlur = 18;
                ctx.beginPath();
                ctx.arc(fx.sx, fx.sy, rad, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        // 画面上部に必殺技名カットアウト表示
        ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
        ctx.fillRect(w * 0.25, 36, w * 0.50, 22);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w * 0.25, 36, w * 0.50, 22);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px "Noto Serif JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚠️ 必殺技発動：${fx.name}`, w * 0.50, 51);
        ctx.restore();
    });
}
function drawWeatherEffects(ctx, w, h) {
    const weather = getCurrentWeather();
    ctx.save();
    if (weather.id === 'cloudy') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
        weatherParticles.slice(0, 12).forEach(p => {
            const px = (p.x % (w + 180)) - 90;
            const py = 18 + (p.y % (h * 0.35));
            ctx.beginPath();
            ctx.ellipse(px, py, 55 + p.size * 12, 10 + p.size * 2, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    else if (weather.id === 'clear') {
        const sunGrad = ctx.createLinearGradient(w * 0.85, 0, w * 0.35, h * 0.78);
        sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.16)');
        sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.68, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w * 0.75, h * 0.78);
        ctx.lineTo(w * 0.15, h * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
        weatherParticles.slice(0, 22).forEach(p => {
            ctx.beginPath();
            ctx.arc(p.x % w, p.y % (h * 0.75), p.size * 0.7, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    else if (weather.id === 'rain') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        weatherParticles.forEach(p => {
            const px = p.x % w;
            const py = p.y % h;
            ctx.moveTo(px, py);
            ctx.lineTo(px - 6, py + 15);
        });
        ctx.stroke();
    }
    else if (weather.id === 'snow') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        weatherParticles.forEach(p => {
            const px = p.x % w;
            const py = p.y % h;
            ctx.beginPath();
            ctx.arc(px, py, p.size * 0.9, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    else if (weather.id === 'storm') {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        weatherParticles.forEach(p => {
            const px = p.x % w;
            const py = p.y % h;
            ctx.moveTo(px, py);
            ctx.lineTo(px - 14, py + 18);
        });
        ctx.stroke();
        if (lightningFlash > 0) {
            ctx.fillStyle = `rgba(243, 232, 255, ${lightningFlash * 0.45})`;
            ctx.fillRect(0, 0, w, h);
            if (lightningBolt && lightningBolt.length > 1) {
                ctx.strokeStyle = `rgba(254, 240, 138, ${Math.min(1, lightningFlash * 1.5)})`;
                ctx.lineWidth = 2.6;
                ctx.shadowColor = '#c084fc';
                ctx.shadowBlur = 12;
                ctx.beginPath();
                lightningBolt.forEach((pt, idx) => {
                    if (idx === 0)
                        ctx.moveTo(pt.x, pt.y);
                    else
                        ctx.lineTo(pt.x, pt.y);
                });
                ctx.stroke();
            }
        }
    }
    ctx.restore();
}
// 車体に載る兵装シルエット。上部・側面で共用し、側面は呼び出し側で縮小する。
function drawCarWeaponSprite(ctx, weaponId) {
    switch (weaponId) {
        case 'railgun_tiphareth':
            ctx.fillStyle = '#d97706';
            ctx.fillRect(-8, -5.5, 14, 5.5);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(4, -5, 16, 1.6);
            ctx.fillRect(4, -2.5, 16, 1.6);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(6, -3.7, 12, 1.2);
            break;
        case 'mg_vulcan':
            ctx.fillStyle = '#475569';
            ctx.fillRect(-5, -4, 9, 4);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(4, -3.6, 10, 1.2);
            ctx.fillRect(4, -1.8, 10, 1.2);
            break;
        case 'aa_flak':
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(-5, -4, 9, 4);
            ctx.save();
            ctx.rotate(-0.42);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(1.5, -3.2, 12, 1.6);
            ctx.fillRect(1.5, -1.2, 12, 1.6);
            ctx.restore();
            break;
        case 'torpedo_launcher':
            ctx.fillStyle = '#0f766e';
            ctx.fillRect(-6, -5.5, 14, 5.5);
            ctx.fillStyle = '#2dd4bf';
            ctx.fillRect(6, -5, 5, 1.6);
            ctx.fillRect(6, -2.6, 5, 1.6);
            break;
        case 'howitzer_heavy':
            ctx.fillStyle = '#9a3412';
            ctx.fillRect(-7, -5.5, 13, 5.5);
            ctx.save();
            ctx.rotate(-0.22);
            ctx.fillStyle = '#f97316';
            ctx.fillRect(4, -4.4, 14, 3.2);
            ctx.fillStyle = '#fdba74';
            ctx.fillRect(16, -5.2, 2.5, 4.8);
            ctx.restore();
            break;
        case 'missile_malkuth':
            ctx.fillStyle = '#881337';
            ctx.fillRect(-6, -7, 12, 7);
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(5, -6.2, 3.5, 1.6);
            ctx.fillRect(5, -3.8, 3.5, 1.6);
            ctx.fillRect(5, -1.5, 3.5, 1.6);
            break;
        case 'laser_kether':
            ctx.fillStyle = '#701a75';
            ctx.fillRect(-7, -6.5, 13, 6.5);
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(5.5, -3.2, 4, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.stroke();
            ctx.fillStyle = '#f5d0fe';
            ctx.beginPath();
            ctx.arc(7, -3.2, 2, 0, Math.PI * 2);
            ctx.fill();
            break;
    }
}
// 列車・武装ビジュアル用の対応表。描画のみに使い、ゲームロジックには影響させない。
const WEAPON_VISUAL_CAT = {
    railgun_tiphareth: 'railgun',
    mg_vulcan: 'vulcan',
    aa_flak: 'aa',
    torpedo_launcher: 'torpedo',
    howitzer_heavy: 'howitzer',
    missile_malkuth: 'missile',
    laser_kether: 'beam'
};
const RARITY_VISUAL_INDEX = { Common: 0, Uncommon: 1, Rare: 2, Epic: 3, Legendary: 4, Mythic: 5 };
const _trainRecoil = [0, 0, 0, 0, 0, 0, 0];
function getWeaponVisualCat(weaponId) {
    return WEAPON_VISUAL_CAT[weaponId] || null;
}
function getWeaponVisualRarityIndex(weaponId, inst = null) {
    if (weaponId === 'railgun_tiphareth' && typeof getRailgunRarityInfo === 'function') {
        try {
            const info = getRailgunRarityInfo();
            const idx = Number(info && info.index);
            if (Number.isFinite(idx))
                return Math.max(0, Math.min(5, idx));
        }
        catch (e) { }
        return 0;
    }
    const rarity = inst && inst.rarity;
    return Object.prototype.hasOwnProperty.call(RARITY_VISUAL_INDEX, rarity) ? RARITY_VISUAL_INDEX[rarity] : 0;
}
function getWeaponVisualRarityIndexForUi(weaponId) {
    if (weaponId === 'railgun_tiphareth')
        return getWeaponVisualRarityIndex(weaponId);
    const inst = typeof getBestWeaponInstance === 'function' ? getBestWeaponInstance(weaponId) : null;
    return getWeaponVisualRarityIndex(weaponId, inst);
}
function getTrainSlotIndex(carIndex, slot) {
    if (carIndex <= 0)
        return 0;
    return 1 + (carIndex - 1) * 2 + (slot === CAR_SLOT_SIDE ? 1 : 0);
}
function getTrainSlotVisuals() {
    const slots = new Array(7).fill(null);
    (state.cars || []).forEach((car, idx) => {
        const upperId = getCarSlotWeaponId(car, CAR_SLOT_UPPER);
        if (upperId) {
            const inst = typeof getCarSlotWeaponInstance === 'function' ? getCarSlotWeaponInstance(car, CAR_SLOT_UPPER) : null;
            slots[getTrainSlotIndex(idx, CAR_SLOT_UPPER)] = {
                cat: getWeaponVisualCat(upperId) || 'vulcan',
                rarity: getWeaponVisualRarityIndex(upperId, inst)
            };
        }
        if (idx > 0) {
            const sideId = getCarSlotWeaponId(car, CAR_SLOT_SIDE);
            if (sideId) {
                const inst = typeof getCarSlotWeaponInstance === 'function' ? getCarSlotWeaponInstance(car, CAR_SLOT_SIDE) : null;
                slots[getTrainSlotIndex(idx, CAR_SLOT_SIDE)] = {
                    cat: getWeaponVisualCat(sideId) || 'vulcan',
                    rarity: getWeaponVisualRarityIndex(sideId, inst)
                };
            }
        }
    });
    return slots;
}
// 兵器を真上から見たシルエット。編成画面のスロットは「色」ではなく
// 「何が載っているか」の形で識別させる。キャンバスは2倍解像度で描く。
//
// どの兵器も「砲塔リング（円形の基部）＋特徴のある砲身」で構成し、
// 砲身の本数・太さ・長さで見分けられるようにする。
function drawWeaponTopDown(canvas, weaponId, rarity = undefined) {
    if (!canvas)
        return;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        return;
    const k = 3;
    const W = 64, H = 34;
    if (canvas.width !== W * k) {
        canvas.width = W * k;
        canvas.height = H * k;
    }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const w = weaponId ? WEAPONS[weaponId] : null;
    if (!w) {
        ctx.strokeStyle = 'rgba(148, 163, 184, .55)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(9.5, 8.5, W - 19, H - 17, 4);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
    }
    const visualCat = getWeaponVisualCat(weaponId);
    if (visualCat && typeof TrainDesign !== 'undefined' && TrainDesign && typeof TrainDesign.renderWeaponIcon === 'function') {
        let rarityIdx;
        if (weaponId === 'railgun_tiphareth') {
            rarityIdx = getWeaponVisualRarityIndex(weaponId);
        }
        else if (rarity && Object.prototype.hasOwnProperty.call(RARITY_VISUAL_INDEX, rarity)) {
            rarityIdx = RARITY_VISUAL_INDEX[rarity];
        }
        else {
            rarityIdx = getWeaponVisualRarityIndexForUi(weaponId);
        }
        TrainDesign.renderWeaponIcon(canvas, visualCat, rarityIdx);
        return;
    }
    const color = w.color || '#94a3b8';
    const ink = '#0b1220';
    const steel = '#cbd5e1';
    const cx = 22, cy = H / 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    // 基部（砲塔リング）は全兵器共通。これが「上から見た兵器」の基準になる。
    const mount = (r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = weaponTint(color, 0.28);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, r - 3), 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
    };
    const barrel = (x, y, len, th, fill = undefined) => {
        ctx.fillStyle = fill || steel;
        ctx.fillRect(x, y, len, th);
        ctx.strokeRect(x, y, len, th);
    };
    switch (weaponId) {
        case 'railgun_tiphareth': {
            // 二連レール＋後部の蓄電ブロック。
            mount(8);
            ctx.fillStyle = color;
            ctx.fillRect(cx - 12, cy - 9, 9, 18);
            ctx.strokeRect(cx - 12, cy - 9, 9, 18);
            barrel(cx + 5, cy - 8, 29, 3.4, color);
            barrel(cx + 5, cy + 4.6, 29, 3.4, color);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(cx + 8, cy - 1.6, 22, 3.2);
            break;
        }
        case 'mg_vulcan': {
            // 細い多連装。束ねた砲身が上からだと縞に見える。
            mount(6.5);
            for (let i = 0; i < 3; i++)
                barrel(cx + 4, cy - 8 + i * 5.6, 26, 2.2);
            ctx.fillStyle = '#fde047';
            for (let i = 0; i < 3; i++)
                ctx.fillRect(cx + 28, cy - 8 + i * 5.6, 2, 2.2);
            break;
        }
        case 'aa_flak': {
            // 高角砲。砲身が左右に開いて上を向く。
            mount(7);
            ctx.save();
            ctx.translate(cx + 4, cy);
            ctx.fillStyle = steel;
            ctx.strokeStyle = ink;
            [-0.5, 0.16].forEach(a => {
                ctx.save();
                ctx.rotate(a);
                ctx.fillRect(0, -1.4, 26, 2.8);
                ctx.strokeRect(0, -1.4, 26, 2.8);
                ctx.restore();
            });
            ctx.restore();
            break;
        }
        case 'torpedo_launcher': {
            // 3連装の太い発射管。
            mount(7.5);
            for (let i = 0; i < 3; i++)
                barrel(cx + 4, cy - 9 + i * 6.4, 24, 4.2, steel);
            ctx.fillStyle = color;
            for (let i = 0; i < 3; i++)
                ctx.fillRect(cx + 24, cy - 9 + i * 6.4, 4, 4.2);
            break;
        }
        case 'howitzer_heavy': {
            // 単装の極太短砲＋大きな駐退器。
            mount(8.5);
            barrel(cx + 4, cy - 5.5, 21, 11, color);
            barrel(cx + 22, cy - 6.5, 8, 13, '#fdba74');
            ctx.fillStyle = ink;
            ctx.fillRect(cx + 8, cy - 2, 12, 4);
            break;
        }
        case 'missile_malkuth': {
            // 箱型ランチャー。セルが格子に見える。
            ctx.fillStyle = weaponTint(color, 0.35);
            ctx.fillRect(cx - 12, cy - 12, 24, 24);
            ctx.strokeRect(cx - 12, cy - 12, 24, 24);
            ctx.fillStyle = color;
            for (let gx = 0; gx < 3; gx++) {
                for (let gy = 0; gy < 3; gy++) {
                    ctx.fillRect(cx - 9 + gx * 7, cy - 9 + gy * 7, 5, 5);
                }
            }
            ctx.strokeStyle = ink;
            ctx.strokeRect(cx + 12, cy - 6, 12, 12);
            break;
        }
        case 'laser_kether': {
            // 円形の集光レンズ＋放熱フィン。
            mount(9);
            ctx.beginPath();
            ctx.arc(cx, cy, 5.6, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
            ctx.fillStyle = '#f5d0fe';
            ctx.fill();
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cx + 9, cy - 7);
            ctx.lineTo(cx + 25, cy - 7);
            ctx.moveTo(cx + 9, cy);
            ctx.lineTo(cx + 27, cy);
            ctx.moveTo(cx + 9, cy + 7);
            ctx.lineTo(cx + 25, cy + 7);
            ctx.stroke();
            break;
        }
        default:
            mount(7);
            barrel(cx + 4, cy - 2.5, 24, 5);
            break;
    }
}
// 兵器のテーマ色を暗い下地へ寄せた面（砲塔リングの塗り用）。
function weaponTint(hex, amount) {
    const h = (hex || '#94a3b8').replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const base = [11, 18, 32];
    const mix = (c, v) => Math.round(c + (v - c) * amount);
    return `rgb(${mix(base[0], r)}, ${mix(base[1], g)}, ${mix(base[2], b)})`;
}
// 敵HPの表示用短縮は共通の formatNumber に任せる。
function formatEnemyHp(value) {
    return formatNumber(value);
}
// 戦場下部のボスHP計器。出現中のボス（中ボス・大ボス・ネームド）のうち
// 最もHPが高い1体を表示する。ボスがいなければパネルごと隠す。
let bossHpPanelSignature = '';
function updateBossHpPanel() {
    const panel = document.getElementById('boss-hp-panel');
    if (!panel)
        return;
    const bosses = enemies.filter(e => e.isBoss && e.hp > 0);
    if (!bosses.length) {
        if (bossHpPanelSignature !== '') {
            panel.classList.add('hidden');
            bossHpPanelSignature = '';
        }
        return;
    }
    const boss = bosses.reduce((a, b) => (b.hp > a.hp ? b : a), bosses[0]);
    const ratio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
    const name = (boss.name || '').replace(/^【.*?】/, '') || 'ボス';
    const num = `${formatNumber(boss.hp)} / ${formatNumber(boss.maxHp)}`;
    // 毎フレーム書き換えるとスクリーンリーダーが読み上げ続けるので、
    // 実際に表示内容が変わったときだけDOMへ反映する。
    const signature = `${name}|${num}|${ratio.toFixed(3)}`;
    if (signature === bossHpPanelSignature)
        return;
    bossHpPanelSignature = signature;
    panel.classList.remove('hidden');
    const nameEl = document.getElementById('boss-hp-name');
    const numEl = document.getElementById('boss-hp-num');
    const fillEl = document.getElementById('boss-hp-fill');
    if (nameEl)
        nameEl.textContent = name;
    if (numEl)
        numEl.textContent = num;
    if (fillEl) {
        fillEl.style.width = `${(ratio * 100).toFixed(1)}%`;
        fillEl.classList.toggle('is-low', ratio <= 0.25);
    }
}
function drawScene() {
    if (!ctx || !canvas)
        return;
    const w = canvas.width;
    const h = canvas.height;
    const faction = getCurrentFaction();
    const nowSec = performance.now() * 0.001;
    ctx.save();
    if (screenShake > 0) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    skyGrad.addColorStop(0, faction.skyTop || '#090d16');
    skyGrad.addColorStop(1, faction.skyBottom || '#1e293b');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    for (let x = -(bgScroll * 0.25) % 160; x < w + 160; x += 160) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.76);
        ctx.lineTo(x + 55, h * 0.50);
        ctx.lineTo(x + 115, h * 0.62);
        ctx.lineTo(x + 160, h * 0.76);
        ctx.closePath();
        ctx.fill();
    }
    const railY = h * 0.76;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, railY, w, h * 0.08);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, railY, w, 3);
    ctx.fillStyle = '#475569';
    for (let x = -(bgScroll * 1.4) % 18; x < w; x += 18) {
        ctx.fillRect(x, railY + 3, 10, 4);
    }
    const seaY = h * 0.84;
    const seaGrad = ctx.createLinearGradient(0, seaY, 0, h);
    if (faction.world === 'dark') {
        seaGrad.addColorStop(0, '#2e1065');
        seaGrad.addColorStop(1, '#090314');
    }
    else {
        seaGrad.addColorStop(0, '#0f2942');
        seaGrad.addColorStop(1, '#061526');
    }
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaY, w, h - seaY);
    ctx.strokeStyle = faction.world === 'dark' ? 'rgba(192, 132, 252, 0.3)' : 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1;
    for (let x = -(bgScroll * 0.9) % 48; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, seaY + 8);
        ctx.lineTo(x + 24, seaY + 8);
        ctx.stroke();
    }
    // 列車・武装デザイン（共有デザイン移植）。既存の車両位置・当たり判定は変えない。
    const leadX = getCarX(0);
    const spacingPx = Math.min(42, Math.max(26, ((canvas.width || 800) * 0.3) / (CAR_COUNT - 1)));
    const trainFrontPx = leadX + 32;
    const trainBackPx = leadX - (CAR_COUNT - 1) * spacingPx - 15;
    const trainScale = Math.max(0.05, (trainFrontPx - trainBackPx) / 1096);
    const trainAnchorX = trainFrontPx - 248 * trainScale;
    // 相乗効果の枠は従来どおり車両ごとに表示する。
    for (let i = state.cars.length - 1; i >= 0; i--) {
        const car = state.cars[i];
        const stats = getCarEffectiveStats(car);
        if (!(stats && stats.isSynergy))
            continue;
        const cx = getCarX(i);
        const isLead = i === 0;
        const carW = isLead ? 36 : 30;
        const carH = isLead ? 22 : 18;
        const carTop = railY - carH - 4;
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - carW * 0.5 - 2, carTop - 2, carW + 4, carH + 4);
        ctx.restore();
    }
    if (typeof TrainDesign !== 'undefined' && TrainDesign && typeof TrainDesign.renderTrain === 'function') {
        TrainDesign.renderTrain(ctx, {
            anchorX: trainAnchorX,
            railY,
            scale: trainScale,
            wheelAngle,
            isNight: faction.world === 'dark',
            time: nowSec,
            slots: getTrainSlotVisuals(),
            recoil: _trainRecoil
        });
        for (let i = 0; i < _trainRecoil.length; i++) {
            _trainRecoil[i] *= 0.86;
            if (_trainRecoil[i] < 0.02)
                _trainRecoil[i] = 0;
        }
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 14);
    ctx.lineTo(w * 0.5, railY);
    ctx.stroke();
    ctx.restore();
    if (isTacticSelected('shield')) {
        const frontTrainX = getCarX(0);
        const backTrainX = getCarX(CAR_COUNT - 1);
        const midX = (frontTrainX + backTrainX) * 0.5;
        const domeR = (frontTrainX - backTrainX) * 0.58;
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(midX, railY, domeR, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    allyEscorts.forEach(esc => {
        if (esc.hp <= 0)
            return;
        const bossTmpl = ENEMY_TYPES[esc.id] || { id: esc.id, radius: 32, color: esc.color, attr: esc.attr, isBoss: true };
        const scaleFactor = 0.52;
        const bobY = esc.attr === 'AIR'
            ? Math.sin(nowSec * 5 + esc.x * 0.05) * 4.0
            : esc.attr === 'SEA'
                ? Math.sin(nowSec * 4 + esc.x * 0.05) * 2.2
                : Math.sin(nowSec * 14 + esc.x * 0.1) * 1.1;
        ctx.save();
        ctx.translate(esc.x, esc.y + bobY);
        if (esc.attr === 'LAND') {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
            ctx.beginPath();
            ctx.ellipse(0, esc.radius * 0.55, esc.radius * 0.9, 4, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        else if (esc.attr === 'SEA') {
            ctx.strokeStyle = 'rgba(45, 212, 191, 0.75)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(0, esc.radius * 0.35, esc.radius * 1.15, 4.5, 0, 0, Math.PI);
            ctx.stroke();
        }
        else if (esc.attr === 'AIR') {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-esc.radius * 0.8, 0);
            ctx.lineTo(-esc.radius * 1.6, -3);
            ctx.moveTo(-esc.radius * 0.8, 2);
            ctx.lineTo(-esc.radius * 1.6, 5);
            ctx.stroke();
        }
        ctx.save();
        ctx.strokeStyle = esc.attr === 'AIR' ? 'rgba(56, 189, 248, 0.55)' : esc.attr === 'SEA' ? 'rgba(45, 212, 191, 0.55)' : 'rgba(34, 211, 238, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, esc.radius + 5, nowSec * 1.5, nowSec * 1.5 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.scale(-scaleFactor, scaleFactor);
        drawEnemySprite(ctx, bossTmpl, 0, 0, faction);
        ctx.restore();
        const barW = 38;
        const ratio = Math.max(0, esc.hp / esc.maxHp);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(esc.x - barW * 0.5, esc.y - esc.radius - 13, barW, 4.5);
        ctx.fillStyle = ratio > 0.35 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(esc.x - barW * 0.5, esc.y - esc.radius - 13, barW * ratio, 4.5);
        ctx.fillStyle = '#67e8f9';
        ctx.font = 'bold 8px "Share Tech Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`HP ${Math.ceil(esc.hp)}`, esc.x, esc.y - esc.radius - 15);
    });
    enemies.forEach(e => {
        if (e.hp <= 0)
            return;
        // 大ボス専用オーラ＆必殺技チャージリング描画
        if (e.isGrandBoss) {
            ctx.save();
            ctx.translate(e.x, e.y);
            const auraR = e.radius + 14 + Math.sin(nowSec * 6) * 3;
            ctx.strokeStyle = e.color;
            ctx.lineWidth = 2;
            ctx.setLineDash([8, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, auraR, -nowSec * 1.8, -nowSec * 1.8 + Math.PI * 2);
            ctx.stroke();
            // 必殺技チャージ進捗リング
            if (e.ultMaxCd > 0) {
                const ultRatio = Math.max(0, Math.min(1, 1 - (e.ultCd / e.ultMaxCd)));
                ctx.setLineDash([]);
                ctx.strokeStyle = ultRatio > 0.8 ? '#fef08a' : 'rgba(239, 68, 68, 0.85)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(0, 0, e.radius + 8, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ultRatio);
                ctx.stroke();
            }
            ctx.restore();
        }
        drawEnemySprite(ctx, e, e.x, e.y, faction);
        const barW = e.isGrandBoss ? 68 : e.isBoss ? 56 : 24;
        const barH = e.isGrandBoss ? 6 : e.isBoss ? 5 : 3;
        const ratio = Math.max(0, e.hp / e.maxHp);
        const barX = e.x - barW * 0.5;
        const barY = e.y - e.radius - 9;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = e.isGrandBoss ? '#f43f5e' : e.isWeatherBoss ? '#c084fc' : e.isBoss ? '#ef4444' : '#f59e0b';
        ctx.fillRect(barX, barY, barW * ratio, barH);
        // HPの数値を併記する（バーだけでは残量が読めないため）。
        // 通常敵は現在値のみ、ボスは現在値/最大値を出す。
        ctx.save();
        ctx.font = e.isBoss ? '700 10px "Share Tech Mono", monospace' : '700 9px "Share Tech Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const hpText = e.isBoss
            ? `${formatEnemyHp(e.hp)} / ${formatEnemyHp(e.maxHp)}`
            : formatEnemyHp(e.hp);
        const textY = barY - 1;
        // 背景に暗い帯を敷いて、地形の上でも読めるようにする。
        const tw = ctx.measureText(hpText).width;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(e.x - tw / 2 - 3, textY - (e.isBoss ? 10 : 9), tw + 6, e.isBoss ? 11 : 10);
        ctx.fillStyle = ratio > 0.5 ? '#e2e8f0' : ratio > 0.2 ? '#fde68a' : '#fca5a5';
        ctx.fillText(hpText, e.x, textY);
        ctx.restore();
    });
    projectiles.forEach(p => {
        ctx.save();
        if (p.isBeam) {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.weaponId === 'laser_kether' ? 4 : 3;
            ctx.globalAlpha = Math.max(0.1, p.life / 10);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.targetX, p.targetY);
            ctx.stroke();
        }
        else if (p.visualCat && typeof TrainDesign !== 'undefined' && TrainDesign && typeof TrainDesign.renderProjectile === 'function') {
            const ang = Math.atan2(p.targetY - p.y, p.targetX - p.x);
            ctx.translate(p.x, p.y);
            ctx.rotate(ang);
            const sc = p.visualCat === 'howitzer' ? 0.8 : 0.72;
            ctx.scale(sc, sc);
            TrainDesign.renderProjectile(ctx, p.visualCat, p.visualTier || 0);
        }
        else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.type === 'CANNON' || p.type === 'TORPEDO' ? 3.8 : 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    });
    // 大ボス必殺技の特別攻撃エフェクト描画
    drawBossUltimateEffects(ctx, w, h);
    particles.forEach(pt => {
        ctx.save();
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life / 28);
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        ctx.restore();
    });
    drawWeatherEffects(ctx, w, h);
    floatingTexts.forEach(ft => {
        ctx.save();
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = Math.max(0, ft.life / 35);
        ctx.font = 'bold 11px "Share Tech Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });
    ctx.restore();
}
// ==========================================
// UI更新・レンダリング関数群
// ==========================================
function syncPlaybackControlsUI() {
    const btnAuto = document.getElementById('btn-auto');
    const autoInd = document.getElementById('auto-indicator');
    if (btnAuto && autoInd) {
        if (state.autoMarch) {
            btnAuto.className = 'px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-bold text-emerald-300 bg-emerald-950/80 transition flex items-center gap-1 border-r border-slate-800';
            autoInd.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse';
        }
        else {
            btnAuto.className = 'px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-bold text-slate-400 hover:bg-slate-800 transition flex items-center gap-1 border-r border-slate-800';
            autoInd.className = 'w-1.5 h-1.5 rounded-full bg-slate-500';
        }
    }
    const btnLoop = document.getElementById('btn-loop');
    const loopInd = document.getElementById('loop-indicator');
    if (btnLoop && loopInd) {
        if (state.loopStage) {
            btnLoop.className = 'px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-bold text-amber-300 bg-amber-950/80 transition flex items-center gap-1 border-r border-slate-800';
            loopInd.className = 'w-1.5 h-1.5 rounded-full bg-amber-400';
        }
        else {
            btnLoop.className = 'px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-bold text-slate-400 hover:bg-slate-800 transition flex items-center gap-1 border-r border-slate-800';
            loopInd.className = 'w-1.5 h-1.5 rounded-full bg-slate-500';
        }
    }
    const btnSpeed = document.getElementById('btn-speed');
    if (btnSpeed) {
        btnSpeed.textContent = `${state.gameSpeed}x`;
        const maxSpeed = getAvailableSpeeds()[getAvailableSpeeds().length - 1];
        btnSpeed.title = `ゲーム速度切替 (1x〜${maxSpeed}x${state.prestigeCount < 20 ? ' / 転生20回で10x解禁' : state.prestigeCount < 50 ? ' / 転生50回で20x解禁' : ''})`;
    }
}
function toggleAutoMarch(forceVal = null) {
    state.autoMarch = forceVal !== null ? forceVal : !state.autoMarch;
    if (state.autoMarch && !state.inWave) {
        state.autoMarchTimer = 15;
    }
    syncPlaybackControlsUI();
    saveGame(true);
}
function toggleLoopStage() {
    state.loopStage = !state.loopStage;
    syncPlaybackControlsUI();
    showToast(state.loopStage ? `🔁 STAGE ${state.stage} の連続周回を ON にしました` : '▶ ステージ自動進行モードへ戻しました');
    saveGame(true);
}
function getAvailableSpeeds() {
    const speeds = [1, 2, 3, 5];
    if (state.prestigeCount >= 20)
        speeds.push(10);
    if (state.prestigeCount >= 50)
        speeds.push(20);
    return speeds;
}
let ecoMode = false;
// 運転席から選べる省エネ（自動運転）モード。戦闘画面を黒くして負荷・発熱を抑える。
function toggleEcoMode() {
    ecoMode = !ecoMode;
    const el = document.getElementById('eco-overlay');
    if (el) {
        el.classList.toggle('hidden', !ecoMode);
        el.classList.toggle('flex', ecoMode);
    }
    const btn = document.getElementById('btn-eco');
    if (btn) {
        btn.classList.toggle('text-emerald-300', ecoMode);
        btn.classList.toggle('text-slate-400', !ecoMode);
    }
    try {
        SoundEngine.playUI('click');
    }
    catch (e) { }
}
function toggleSpeed() {
    const speeds = getAvailableSpeeds();
    const idx = speeds.indexOf(state.gameSpeed);
    state.gameSpeed = idx === -1 ? speeds[0] : speeds[(idx + 1) % speeds.length];
    syncPlaybackControlsUI();
    saveGame(true);
}
function updateHeaderUI() {
    const faction = getCurrentFaction();
    state.maxStage = faction.isEndless ? Math.max(10, state.maxReachedStages[faction.id] || 1) : faction.stageCount;
    const worldBadgeEl = document.getElementById('ui-world-badge');
    if (worldBadgeEl) {
        if (faction.world === 'dark') {
            worldBadgeEl.textContent = '[🌑 暗黒世界]';
            worldBadgeEl.className = 'text-purple-300 font-bold';
        }
        else {
            worldBadgeEl.textContent = '[🌍 現実世界]';
            worldBadgeEl.className = 'text-sky-300 font-bold';
        }
    }
    const fNameEl = document.getElementById('ui-faction-name');
    if (fNameEl)
        fNameEl.textContent = faction.name;
    const stEl = document.getElementById('ui-stage');
    if (stEl)
        stEl.textContent = state.stage;
    const maxStEl = document.getElementById('ui-max-stage-label');
    if (maxStEl)
        maxStEl.textContent = faction.isEndless ? '/∞' : `/${faction.stageCount}`;
    // 進軍距離と地名を更新する（距離は勢力スタートからの累計）
    const distEl = document.getElementById('ui-distance');
    if (distEl)
        distEl.textContent = `${Math.floor(getTotalMeters(faction, state.stage, marchMeters)).toLocaleString()} m`;
    const districtEl = document.getElementById('ui-district');
    if (districtEl)
        districtEl.textContent = getDistrictName(faction, state.stage, marchMeters);
    const dockStageEl = document.getElementById('mobile-dock-stage');
    const dockRouteEl = document.getElementById('mobile-dock-route');
    if (dockStageEl) {
        const stageSuffix = maxStEl ? maxStEl.textContent : `/${faction.stageCount}`;
        dockStageEl.textContent = `ST.${state.stage}${stageSuffix}`;
    }
    if (dockRouteEl) {
        const distanceText = distEl ? distEl.textContent : '';
        const districtText = districtEl ? districtEl.textContent : '';
        dockRouteEl.textContent = `${distanceText} · ${districtText}`;
    }
    syncMobileDockUI();
    const bossBadge = document.getElementById('ui-boss-badge');
    if (bossBadge) {
        if (state.stage % 5 === 0 || faction.isEndless)
            bossBadge.classList.remove('hidden');
        else
            bossBadge.classList.add('hidden');
    }
    updateBossHpPanel();
    document.querySelectorAll('.ui-gold-display').forEach(el => {
        el.textContent = formatNumber(state.gold);
    });
    // 熱は暗黒世界に入ってから表示する（それ以前は非表示）。
    const showHeat = !!state.darkWorldUnlocked || isHeatMode();
    document.querySelectorAll('.heat-ui').forEach(el => {
        el.style.display = showHeat ? '' : 'none';
    });
    document.querySelectorAll('.ui-heat-display').forEach(el => {
        el.textContent = formatNumber(Number(state.heat) || 0);
    });
    const hpPct = Math.max(0, Math.min(100, Math.round((state.hp / state.maxHp) * 100)));
    const hpEl = document.getElementById('ui-hp');
    const maxHpEl = document.getElementById('ui-max-hp');
    const hpPctEl = document.getElementById('ui-hp-percent');
    const hpBarEl = document.getElementById('ui-hp-bar');
    if (hpEl)
        hpEl.textContent = formatNumber(Math.ceil(state.hp));
    if (maxHpEl)
        maxHpEl.textContent = formatNumber(state.maxHp);
    if (hpPctEl)
        hpPctEl.textContent = `${hpPct}%`;
    if (hpBarEl) {
        hpBarEl.style.width = `${hpPct}%`;
        hpBarEl.className = `h-full transition-all duration-150 ${hpPct > 40 ? 'bg-emerald-500' : hpPct > 20 ? 'bg-amber-500' : 'bg-red-500'}`;
    }
    const waveText = document.getElementById('btn-wave-text');
    const startBtn = document.getElementById('btn-start-wave');
    if (waveText && startBtn) {
        const district = getDistrictName(faction, state.stage, 0).split('・')[0];
        if (state.inWave) {
            waveText.textContent = `${Math.floor(getTotalMeters(faction, state.stage, marchMeters)).toLocaleString()}m 進軍中...`;
            startBtn.classList.add('opacity-75');
        }
        else {
            waveText.textContent = `${district} 出撃`;
            startBtn.classList.remove('opacity-75');
        }
    }
    const prevBtn = document.getElementById('btn-prev-stage');
    const nextBtn = document.getElementById('btn-next-stage');
    const maxReached = state.maxReachedStages[faction.id] || 1;
    if (prevBtn)
        prevBtn.disabled = state.inWave || state.stage <= 1;
    if (nextBtn)
        nextBtn.disabled = state.inWave || state.stage >= maxReached;
    const escCountEl = document.getElementById('tab-escort-count');
    if (escCountEl)
        escCountEl.textContent = `${state.equippedEscorts.length}/${getMaxEscortSlots()}`;
    const ticketCountEl = document.getElementById('tab-gacha-ticket-count');
    if (ticketCountEl) {
        const tickets = state.gachaTickets || {};
        ticketCountEl.textContent = (toNonNegativeInt(tickets.normal) + toNonNegativeInt(tickets.rare)).toLocaleString();
    }
    if (state.activeTab === 'train')
        renderLoadoutSummary();
}
function changeStage(delta) {
    if (state.inWave)
        return;
    const faction = getCurrentFaction();
    const maxReached = state.maxReachedStages[faction.id] || 1;
    const nextSt = Math.max(1, Math.min(maxReached, state.stage + delta));
    if (nextSt !== state.stage) {
        state.stage = nextSt;
        state.factionStages[faction.id] = state.stage;
        rollStageWeather(state.stage, faction.id, true);
        showEnemyPreviewTemporarily();
        updateHeaderUI();
        saveGame(true);
    }
}
// 進行度によるロック状態をタブUIへ反映する。ロック中は鍵アイコンと条件を出す。
function syncProgressionUI() {
    if (typeof isTabUnlocked !== 'function')
        return;
    document.querySelectorAll('[data-progression-tab]').forEach(btn => {
        const tabId = btn.dataset.progressionTab;
        const unlocked = isTabUnlocked(tabId);
        btn.classList.toggle('is-locked', !unlocked);
        btn.setAttribute('aria-disabled', unlocked ? 'false' : 'true');
        if (!unlocked) {
            btn.setAttribute('title', `未解放: ${getTabLockText(tabId)}`);
            btn.setAttribute('aria-label', `${btn.textContent.trim()}（未解放。${getTabLockText(tabId)}で解放）`);
        }
        else {
            btn.removeAttribute('title');
            btn.removeAttribute('aria-label');
        }
        let hint = btn.querySelector('.tab-lock-hint');
        if (!unlocked) {
            if (!hint) {
                hint = document.createElement('span');
                hint.className = 'tab-lock-hint';
                hint.setAttribute('aria-hidden', 'true');
                btn.appendChild(hint);
            }
            // タブ列は高さを揃えたいので、条件文は title に置き、ここは鍵だけ。
            hint.textContent = '🔒';
        }
        else if (hint) {
            hint.remove();
        }
    });
}
// ---- 内政モジュール連携 ------------------------------------------------
const INTERIOR_BRIDGE_KEY = 'ein_sof_aur_bridge_link_v1';
function readInteriorBridgeFeatures() {
    try {
        const raw = localStorage.getItem(INTERIOR_BRIDGE_KEY);
        if (!raw)
            return null;
        const p = JSON.parse(raw);
        return (p && p.unlockedFeatures && typeof p.unlockedFeatures === 'object') ? p.unlockedFeatures : null;
    }
    catch (e) {
        return null;
    }
}
function applyInteriorFeatures(uf, opts = {}) {
    if (!uf || typeof uf !== 'object')
        return;
    if (!state.interior || typeof state.interior !== 'object') {
        state.interior = { features: {}, tutorialDone: false, grandfathered: false };
    }
    state.interior.features = uf;
    if (typeof syncProgressionUI === 'function')
        syncProgressionUI();
    if (!opts.silent) {
        saveGame(true);
        if (typeof renderCurrentTab === 'function')
            renderCurrentTab();
        showToast('🏗 内政施設の解放状況を反映しました');
    }
}
function syncInteriorFromStorage() {
    if (!state.interior || typeof state.interior !== 'object') {
        state.interior = { features: {}, tutorialDone: false, grandfathered: false };
    }
    if (!state.interior.grandfathered) {
        const f = readInteriorBridgeFeatures();
        if (f)
            state.interior.features = f;
    }
    if (typeof syncProgressionUI === 'function')
        syncProgressionUI();
}
function openInterior() {
    // 内政モジュールが最新の所持金を読めるよう、開く前にセーブを確定させる。
    if (typeof saveGame === 'function')
        saveGame(true);
    if (typeof openMinigame === 'function') {
        openMinigame('interior', 'interior/index.html', '内政統括モジュール // INTERNAL AFFAIRS', '#fbbf24');
    }
    setTimeout(() => { if (typeof aiTutorialPushGuide === 'function')
        aiTutorialPushGuide(); }, 900);
}
// 同一オリジンの内政モジュール（iframe）と所持金を共有するためのブリッジ。
// 内政側は毎秒このブリッジ経由で読み書きするため、背景周回で増えた資金も同期される。
window.__grrGoldBridge = {
    getGold() {
        const g = Number(state.gold);
        return Number.isFinite(g) && g >= 0 ? g : 0;
    },
    setGold(value) {
        const n = Number(value);
        if (!Number.isFinite(n))
            return;
        state.gold = Math.min(Math.max(0, n), MAX_GOLD);
        if (typeof updateHeaderUI === 'function')
            updateHeaderUI();
    }
};
window.addEventListener('message', event => {
    const d = event.data;
    if (!d || typeof d !== 'object')
        return;
    if (d.source !== 'ein_sof_aur_internal_affairs')
        return;
    if (d.unlockedFeatures)
        applyInteriorFeatures(d.unlockedFeatures, { silent: false });
    if (typeof aiTutorialPushGuide === 'function')
        aiTutorialPushGuide();
    if (d.action === 'sync_gold' && Number.isFinite(Number(d.gold))) {
        window.__grrGoldBridge.setGold(Number(d.gold));
        saveGame(true);
    }
    if (d.action === 'return_to_bridge' && typeof closeMinigame === 'function') {
        closeMinigame();
    }
});
function renderInteriorTab() {
    const host = document.getElementById('interior-status');
    if (!host)
        return;
    const rows = [
        ['冬眠ポッド', 'cryoPod', '駅員管理'],
        ['武装整備室', 'armory', '研究開発'],
        ['倉庫', 'warehouse', '保有武装'],
        ['地図室', 'mapRoom', '世界'],
        ['博物館', 'museum', '図鑑'],
        ['行政官執務室', 'adminOffice', '任務'],
        ['戦略研究所', 'strategyLab', '戦術'],
        ['ヘリポート', 'heliport', 'ガチャ'],
        ['ドッグ', 'dock', '鹵獲'],
        ['マザーコンピューター', 'motherComputer', 'プレステージ']
    ];
    host.innerHTML = rows.map(([fname, key, tab]) => {
        const ok = (typeof isInteriorFacilityUnlocked === 'function') && isInteriorFacilityUnlocked(key);
        return `<div class="flex items-center justify-between gap-2 bg-slate-900/70 border ${ok ? 'border-emerald-700/70' : 'border-slate-700'} rounded px-2.5 py-1.5 text-[11px]">
            <span class="tech-font ${ok ? 'text-emerald-300' : 'text-slate-400'}">${ok ? '✅' : '🔒'} ${fname}</span>
            <span class="tech-font text-slate-300">→ ${tab}</span>
        </div>`;
    }).join('');
}
function renderWarehouseTab() {
    const host = document.getElementById('warehouse-root');
    if (!host)
        return;
    const rows = [];
    rows.push(`<div class="bg-slate-800 border border-amber-600/60 rounded-lg p-3 text-xs">
        <div class="flex justify-between items-center gap-2"><span class="font-bold text-white">${getWeaponName('railgun_tiphareth')}（固定搭載）</span><span class="text-amber-300 tech-font">Lv.${formatNumber(getRailgunLevel())}/${formatNumber(getRailgunMaxLevel())}</span></div>
        <div class="text-[10px] text-slate-400 mt-1">威力: ${formatNumber(getWeaponDamage('railgun_tiphareth'))}</div>
    </div>`);
    (state.weaponInstances || []).forEach(inst => {
        const meta = getRarityMeta(inst.rarity);
        rows.push(`<div class="bg-slate-800 border rounded-lg p-3 text-xs" style="border-color:${meta.color}66">
            <div class="flex justify-between items-center gap-2">
                <span class="font-bold text-white truncate">${getWeaponName(inst.weaponId, inst.rarity)}</span>
                <span class="text-[10px] tech-font px-1.5 py-0.5 rounded" style="color:${meta.color};border:1px solid ${meta.color}66">${meta.label}</span>
            </div>
            <div class="text-[10px] text-slate-300 mt-1 tech-font">+${inst.plus} / Lv.${inst.level}/${getWeaponInstanceMaxLevel(inst)} ・ 威力 ${formatNumber(getWeaponInstanceDamage(inst))}</div>
        </div>`);
    });
    host.innerHTML = rows.length
        ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${rows.join('')}</div>`
        : '<div class="text-[11px] text-slate-400 text-center p-4">所持している武装はありません。</div>';
}
function switchTab(tabId) {
    if (tabId === 'faction')
        tabId = 'world';
    if (tabId === 'bossdex' || tabId === 'relicdex') {
        state.dexSubTab = tabId === 'relicdex' ? 'relic' : 'boss';
        tabId = 'dex';
    }
    // 会話中は画面遷移を止める（読み終えてからメニューを開く）。
    if (isTutorialOpen())
        return;
    // 進行度で未解放の機能は開かせない（理由をトーストで示す）。
    if (typeof isTabUnlocked === 'function' && !isTabUnlocked(tabId)) {
        handleLockedTabAttempt(tabId);
        syncProgressionUI();
        return;
    }
    // 初回選択時のみ、ティファレトの機能説明を挟む。
    if (hasUnseenTutorialForTab(tabId)) {
        runTabTutorial(tabId, () => switchTabNow(tabId));
        return;
    }
    switchTabNow(tabId);
}
function hasUnseenTutorialForTab(tabId) {
    return false;
}
// 会話を挟まずにタブを切り替える本体。
function switchTabNow(tabId) {
    state.activeTab = tabId;
    const tabs = ['train', 'interior', 'staff', 'rd', 'warehouse', 'skills', 'escort', 'gacha', 'world', 'prestige', 'dex', 'missions'];
    tabs.forEach(t => {
        const btn = document.getElementById(`tab-btn-${t}`);
        const content = document.getElementById(`tab-content-${t}`);
        if (!btn || !content)
            return;
        if (t === tabId) {
            btn.className = 'px-1.5 py-1.5 text-[11px] sm:text-xs font-bold rounded border-2 border-amber-400 bg-slate-800 text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.25)] transition text-center truncate';
            content.classList.remove('hidden');
            content.classList.add('flex');
        }
        else {
            const baseTextColor = t === 'skills' ? 'text-amber-300' : t === 'escort' ? 'text-cyan-400' : t === 'gacha' ? 'text-purple-300' : t === 'weapons' ? 'text-emerald-300' : t === 'world' ? 'text-sky-300' : t === 'prestige' ? 'text-emerald-400' : t === 'dex' ? 'text-amber-300' : 'text-slate-300';
            btn.className = `px-1.5 py-1.5 text-[11px] sm:text-xs font-bold rounded border border-slate-700 bg-slate-900/80 ${baseTextColor} hover:text-white hover:border-slate-500 transition text-center truncate`;
            content.classList.add('hidden');
            content.classList.remove('flex');
        }
    });
    renderCurrentTab();
    syncMobileTabRail(tabId);
    if (tabId === 'gacha' && typeof GachaStage !== 'undefined' && GachaStage && typeof GachaStage.open === 'function')
        GachaStage.open();
    if (window.matchMedia('(max-width: 639px)').matches) {
        closeMobileCommandPanels();
        syncChromeInset();
    }
}
function renderCurrentTab() {
    switch (state.activeTab) {
        case 'train':
            renderTrainSlots();
            break;
        case 'interior':
            renderInteriorTab();
            break;
        case 'staff':
            renderStaffTab();
            break;
        case 'rd':
            renderRDTab();
            break;
        case 'warehouse':
            renderWarehouseTab();
            break;
        case 'skills':
            renderSkillsTab();
            break;
        case 'escort':
            renderEscortTab();
            break;
        case 'gacha':
            renderGachaTab();
            break;
        case 'world':
            renderWorldTab();
            break;
        case 'prestige':
            renderPrestigeTab();
            break;
        case 'dex':
            renderDexTab();
            break;
        case 'missions':
            renderMissionTab();
            break;
    }
}
// --- タブ1: 車両編成 ---
// 編成の総合力を1枚にまとめる。総DPSは「1秒あたりの理論値」で、
// 装填短縮・シナジー・転生補正を含めた実戦値。
function getLoadoutSummary() {
    let totalDps = 0;
    let slotCount = 0;
    let synergyCount = 0;
    const perCar = [];
    state.cars.forEach((car, idx) => {
        const slots = [];
        [CAR_SLOT_UPPER, CAR_SLOT_SIDE].forEach(slot => {
            const stats = getCarEffectiveStats(car, slot);
            if (!stats)
                return;
            slotCount++;
            if (stats.isSynergy)
                synergyCount++;
            const dps = stats.damage * 60 / Math.max(1, stats.cooldown);
            totalDps += dps;
            slots.push({ slot, stats, dps });
        });
        perCar.push({ idx, car, slots });
    });
    return { totalDps, slotCount, synergyCount, perCar, maxHp: state.maxHp, hp: state.hp };
}
// 編成中の兵装とセフィラを、資金が続く限りまとめて強化する。
// 対象は「実際に列車へ搭載・配属されているもの」だけ。
function upgradeEquippedAll() {
    const uids = [];
    const sephIds = [];
    state.cars.forEach(car => {
        [CAR_SLOT_UPPER, CAR_SLOT_SIDE].forEach(slot => {
            const uid = getCarSlotWeaponUid(car, slot);
            if (uid && !uids.includes(uid))
                uids.push(uid);
        });
        if (car.sephirahId && !sephIds.includes(car.sephirahId))
            sephIds.push(car.sephirahId);
    });
    const spentStart = state.gold;
    let weaponUps = 0;
    let sephUps = 0;
    // 安い順に1段ずつ上げていく。1種類に資金を吸わせないため、
    // 「全対象を1段ずつ」を繰り返す。
    let progressed = true;
    let guard = 0;
    while (progressed && guard < 5000) {
        progressed = false;
        guard++;
        uids.forEach(uid => {
            const inst = getWeaponInstanceByUid(uid);
            if (!inst)
                return;
            if (inst.level >= getWeaponInstanceUnlockedMaxLevel(inst))
                return;
            const cost = getWeaponInstanceUpgradeCost(inst);
            if (!Number.isFinite(cost) || state.gold < cost)
                return;
            state.gold -= cost;
            inst.level += 1;
            weaponUps++;
            progressed = true;
        });
        sephIds.forEach(sid => {
            if (!state.hiredSephiroth.includes(sid))
                return;
            if ((state.sephirahLevels[sid] || 1) >= SEPHIRAH_MAX_LEVEL)
                return;
            const cost = getSephirahUpgradeCost(sid);
            if (!Number.isFinite(cost) || state.gold < cost)
                return;
            state.gold -= cost;
            state.sephirahLevels[sid] = (state.sephirahLevels[sid] || 1) + 1;
            sephUps++;
            progressed = true;
        });
    }
    const spent = spentStart - state.gold;
    if (weaponUps === 0 && sephUps === 0) {
        const anyTarget = uids.length + sephIds.length > 0;
        showToast(anyTarget
            ? '資金が足りません（編成中の兵装・セフィラを1段も強化できませんでした）'
            : '編成中の兵装・セフィラがありません');
        return;
    }
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderTrainSlots();
    showToast(`⚡ 編成一括強化：兵装 ${weaponUps}段 / セフィラ ${sephUps}段（-${formatMoney(spent)}）`);
    saveGame(true);
}
// 骨組みは1度だけ作り、以後は数値だけ書き換える。
// innerHTML を毎フレーム差し替えると、押した瞬間にボタンが破棄されて
// クリックが成立しない（実際にその不具合が出たため）。
function renderLoadoutSummary() {
    const host = document.getElementById('train-loadout-summary');
    if (!host)
        return;
    if (!host.dataset.built) {
        host.innerHTML = `
            <div class="loadout-head">
                <span class="loadout-title">編成ステータス</span>
                <span class="loadout-cap" data-loadout="cap"></span>
            </div>
            <div class="loadout-grid">
                <div class="loadout-stat">
                    <span class="loadout-label">総火力 / 秒</span>
                    <span class="loadout-value" data-loadout="dps"></span>
                </div>
                <div class="loadout-stat">
                    <span class="loadout-label">装甲耐久</span>
                    <span class="loadout-value" data-loadout="hp"></span>
                </div>
                <div class="loadout-stat">
                    <span class="loadout-label">シナジー</span>
                    <span class="loadout-value" data-loadout="synergy"></span>
                </div>
                <div class="loadout-stat">
                    <span class="loadout-label">火力補正</span>
                    <span class="loadout-value is-amber" data-loadout="comp"></span>
                </div>
            </div>
            <div class="loadout-hp"><i data-loadout="hpbar"></i></div>
            <div class="loadout-actions">
                <button type="button" data-loadout-action="autoEquip">補助席をまとめて武装</button>
                <button type="button" class="secondary" data-loadout-action="repair">装甲修復</button>
            </div>
            <div class="loadout-actions is-single">
                <button type="button" class="primary" data-loadout-action="upgradeEquipped">編成中の兵装・セフィラを一括強化</button>
            </div>
        `;
        host.querySelector('[data-loadout-action="autoEquip"]').addEventListener('click', autoEquipAllWeapons);
        host.querySelector('[data-loadout-action="repair"]').addEventListener('click', repairTrain);
        host.querySelector('[data-loadout-action="upgradeEquipped"]').addEventListener('click', upgradeEquippedAll);
        host.dataset.built = '1';
    }
    const s = getLoadoutSummary();
    const filled = s.slotCount;
    const capacity = CAR_TOTAL_SLOTS;
    const hpPct = Math.max(0, Math.min(100, Math.round((state.hp / state.maxHp) * 100)));
    const $ = key => host.querySelector(`[data-loadout="${key}"]`);
    const capEl = $('cap');
    capEl.textContent = `スロット ${filled}/${capacity}`;
    capEl.classList.toggle('is-full', filled >= capacity);
    $('dps').textContent = formatNumber(s.totalDps);
    $('hp').innerHTML = `${formatNumber(Math.ceil(state.hp))}<em>/${formatNumber(state.maxHp)}</em>`;
    $('synergy').innerHTML = `${s.synergyCount}<em>/${filled}</em>`;
    $('synergy').classList.toggle('is-amber', s.synergyCount > 0);
    $('comp').textContent = `×${getCarDpsCompensation().toFixed(2)}`;
    $('hpbar').style.width = `${hpPct}%`;
}
// 編成画面から直接強化する。画面遷移せず、その場で結果が分かるようにする。
// 対象はスロットに載っている実体（uid）。
function upgradeWeaponFromTrain(uid) {
    const inst = getWeaponInstanceByUid(uid);
    if (!inst)
        return;
    const baseMax = getWeaponInstanceMaxLevel(inst);
    // 熱モード: 元の上限（レア度上限＋＋値）を超える強化は「熱」で行う。
    if (isHeatMode() && inst.level >= baseMax) {
        const heatMax = baseMax + WEAPON_HEAT_EXTRA_LEVELS;
        if (inst.level >= heatMax) {
            showToast(`熱での上限Lv.${heatMax}まで強化済みです`);
            return;
        }
        // 周回前提: 実質1熱/Lv（500Lvごとに+1）。
        const heatCost = getHeatUpgradeCost(inst.level, baseMax, 500, 1);
        if ((Number(state.heat) || 0) < heatCost) {
            showToast(`🔥 熱が不足しています（${heatCost}必要）`);
            return;
        }
        state.heat = Math.max(0, (Number(state.heat) || 0) - heatCost);
        inst.level += 1;
        SoundEngine.playUI('upgrade');
        updateHeaderUI();
        renderTrainSlots();
        showToast(`🔧 ${getWeaponName(inst.weaponId, inst.rarity)} を Lv.${inst.level} に強化しました（🔥${heatCost}）`);
        saveGame(true);
        return;
    }
    const unlocked = getWeaponInstanceUnlockedMaxLevel(inst);
    if (inst.level >= unlocked) {
        showToast('上限到達です。研究開発で上限突破してください');
        return;
    }
    const cost = getWeaponInstanceUpgradeCost(inst);
    if (!Number.isFinite(cost) || state.gold < cost) {
        showToast(`資金が不足しています（${Number.isFinite(cost) ? formatMoney(cost) : '—'}必要）`);
        return;
    }
    state.gold -= cost;
    inst.level += 1;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderTrainSlots();
    showToast(`🔧 ${getWeaponName(inst.weaponId, inst.rarity)} を Lv.${inst.level} に強化しました`);
    saveGame(true);
}
function upgradeSephirahFromTrain(sephId) {
    if (!state.hiredSephiroth.includes(sephId))
        return;
    const sephLv = state.sephirahLevels[sephId] || 1;
    // 熱モード: 元の上限（1500）を超える強化は「熱」で行う。
    if (isHeatMode() && sephLv >= SEPHIRAH_MAX_LEVEL) {
        if (sephLv >= SEPHIRAH_HEAT_MAX_LEVEL) {
            showToast(`このセフィラは最大Lv.${SEPHIRAH_HEAT_MAX_LEVEL}です`);
            return;
        }
        const heatCost = getHeatUpgradeCost(sephLv, SEPHIRAH_MAX_LEVEL, 500, 1);
        if ((Number(state.heat) || 0) < heatCost) {
            showToast(`🔥 熱が不足しています（${heatCost}必要）`);
            return;
        }
        state.heat = Math.max(0, (Number(state.heat) || 0) - heatCost);
        state.sephirahLevels[sephId] = sephLv + 1;
        SoundEngine.playUI('upgrade');
        updateHeaderUI();
        renderTrainSlots();
        showToast(`👤 ${SEPHIROTH.find(s => s.id === sephId).name.split(' ')[0]} を Lv.${state.sephirahLevels[sephId]} に強化しました（🔥${heatCost}）`);
        saveGame(true);
        return;
    }
    if (sephLv >= SEPHIRAH_MAX_LEVEL) {
        showToast('このセフィラは上限まで強化済みです');
        return;
    }
    const cost = getSephirahUpgradeCost(sephId);
    if (!Number.isFinite(cost) || state.gold < cost) {
        showToast(`資金が不足しています（${Number.isFinite(cost) ? formatMoney(cost) : '—'}必要）`);
        return;
    }
    state.gold -= cost;
    state.sephirahLevels[sephId] = (state.sephirahLevels[sephId] || 1) + 1;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderTrainSlots();
    showToast(`👤 ${SEPHIROTH.find(s => s.id === sephId).name.split(' ')[0]} を Lv.${state.sephirahLevels[sephId]} に強化しました`);
    saveGame(true);
}
// 現在の戦線が暗黒世界かどうか（ボタン差し替えの条件）。
function isInDarkWorld() {
    if (typeof getCurrentFaction !== 'function')
        return false;
    const f = getCurrentFaction();
    return !!(f && f.world === 'dark');
}
function renderTrainSlots() {
    const container = document.getElementById('train-slots-container');
    if (!container)
        return;
    // 再構築ではなく差分更新。毎フレーム作り直すとクリックがボタンに届かない。
    const existing = Array.from(container.children);
    const needsRebuild = existing.length !== state.cars.length;
    state.cars.forEach((car, idx) => {
        const s = car.sephirahId ? SEPHIROTH.find(item => item.id === car.sephirahId) : null;
        const upperStats = getCarEffectiveStats(car, CAR_SLOT_UPPER);
        const sideStats = getCarEffectiveStats(car, CAR_SLOT_SIDE);
        const isSynergy = !!(upperStats && upperStats.isSynergy) || !!(sideStats && sideStats.isSynergy);
        let card = existing[idx];
        const isNew = needsRebuild || !card;
        if (isNew) {
            card = document.createElement('div');
            card.innerHTML = `
                <div class="train-car-head">
                    <div class="train-car-title"></div>
                    <span class="train-car-syn">SYN</span>
                </div>
                <div class="train-car-slots">
                    <div class="train-slot-row" data-slot-row="${CAR_SLOT_UPPER}" role="button" tabindex="0">
                        <canvas class="train-slot-silhouette" aria-hidden="true"></canvas>
                        <span class="train-slot-head"><span class="train-slot-tag">上部</span><span class="train-slot-main"></span></span>
                        <span class="train-slot-foot"><span class="train-slot-power"></span></span>
                        <button type="button" class="train-slot-upgrade" hidden></button>
                    </div>
                    <div class="train-slot-row" data-slot-row="${CAR_SLOT_SIDE}" role="button" tabindex="0">
                        <canvas class="train-slot-silhouette" aria-hidden="true"></canvas>
                        <span class="train-slot-head"><span class="train-slot-tag">側面</span><span class="train-slot-main"></span></span>
                        <span class="train-slot-foot"><span class="train-slot-power"></span></span>
                        <button type="button" class="train-slot-upgrade" hidden></button>
                    </div>
                </div>
                <div class="train-seph-row">
                    <span class="train-seph-portrait"></span>
                    <div class="train-seph-info">
                        <span class="train-seph-caption">配属セフィラ</span>
                        <span class="train-seph-name"></span>
                        <span class="train-seph-skill"></span>
                    </div>
                    <button type="button" class="train-seph-upgrade" hidden></button>
                </div>
            `;
            card.className = 'train-car-card bg-slate-800 border-2 rounded-lg p-3 cursor-pointer flex flex-col justify-between gap-2';
            // カード自身のクリックで上部スロットを開く（スロット行は自前で処理）。
            card.addEventListener('click', ev => {
                if (ev.target.closest('.train-slot-row, .train-seph-row button'))
                    return;
                openConfigModal(idx, CAR_SLOT_UPPER);
            });
            ['upper', 'side'].forEach(slotName => {
                const row = card.querySelector(`[data-slot-row="${slotName}"]`);
                const open = () => {
                    // 機関車の側面など、存在しないスロットは開かない。
                    if (row.classList.contains('is-disabled'))
                        return;
                    openConfigModal(idx, slotName);
                };
                row.addEventListener('click', ev => {
                    if (ev.target.closest('.train-slot-upgrade'))
                        return;
                    open();
                });
                row.addEventListener('keydown', ev => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault();
                        open();
                    }
                });
            });
            card.querySelectorAll('.train-slot-upgrade').forEach(btn => {
                btn.addEventListener('click', ev => {
                    ev.stopPropagation();
                    if (btn.dataset.upgradeRailgun) {
                        upgradeRailgun();
                        return;
                    }
                    if (btn.dataset.capUnlock) {
                        unlockWeaponInstanceCap(Number(btn.dataset.capUnlock));
                        return;
                    }
                    const wid = btn.dataset.upgradeWeapon;
                    if (wid)
                        upgradeWeaponFromTrain(wid);
                });
            });
            card.querySelector('.train-seph-upgrade').addEventListener('click', ev => {
                ev.stopPropagation();
                const sid = ev.currentTarget.dataset.upgradeSephirah;
                if (sid)
                    upgradeSephirahFromTrain(sid);
            });
        }
        card.classList.toggle('synergy-active', isSynergy);
        card.classList.toggle('border-slate-700', !isSynergy);
        card.querySelector('.train-car-title').textContent = `${idx === 0 ? '👑 第1両目' : `第${idx + 1}両目`}`;
        card.querySelector('.train-car-syn').hidden = !isSynergy;
        const paintSlot = (slot, stats, label) => {
            const row = card.querySelector(`[data-slot-row="${slot}"]`);
            const mainEl = row.querySelector('.train-slot-main');
            const powerEl = row.querySelector('.train-slot-power');
            const btn = row.querySelector('.train-slot-upgrade');
            const silhouette = row.querySelector('.train-slot-silhouette');
            const weaponId = getCarSlotWeaponId(car, slot);
            const inst = getCarSlotWeaponInstance(car, slot);
            const w = weaponId ? WEAPONS[weaponId] : null;
            // 機関車の側面は存在しない枠として固定表示する。
            const disabled = car.locked && slot === CAR_SLOT_SIDE;
            row.classList.toggle('is-disabled', disabled);
            row.classList.toggle('is-empty', !disabled && !w);
            row.setAttribute('aria-disabled', disabled ? 'true' : 'false');
            row.tabIndex = disabled ? -1 : 0;
            // 色ではなく「載っている兵器の形」で識別させる。
            drawWeaponTopDown(silhouette, disabled ? null : weaponId, inst ? inst.rarity : undefined);
            if (disabled) {
                // シルエットも威力も出さず、1行の注記だけ残す。
                silhouette.hidden = true;
                row.querySelector('.train-slot-foot').hidden = true;
                mainEl.textContent = '側面スロットなし（機関車）';
                powerEl.textContent = '';
                row.setAttribute('aria-label', `${car.name} は側面スロットを持ちません`);
                btn.hidden = true;
                return;
            }
            silhouette.hidden = false;
            row.querySelector('.train-slot-foot').hidden = false;
            const instLabel = inst ? ` ${getRarityMeta(inst.rarity).label} +${inst.plus} Lv.${inst.level}` : '';
            const displayName = w ? getWeaponName(weaponId, inst ? inst.rarity : undefined) : '';
            row.setAttribute('aria-label', `${car.name} ${label}スロット ${w ? `${displayName}${instLabel}` : '未搭載。選択する'}`);
            mainEl.textContent = w ? `${displayName} ` : '未搭載';
            if (w) {
                const lvEl = document.createElement('span');
                lvEl.className = 'train-slot-lv';
                if (inst) {
                    lvEl.textContent = `Lv.${formatNumber(inst.level)} ${getRarityMeta(inst.rarity).label} +${inst.plus}`;
                }
                else if (isRailgunWeapon(weaponId)) {
                    lvEl.textContent = `Lv.${formatNumber(getRailgunLevel())}/${formatNumber(getRailgunMaxLevel())}`;
                }
                else {
                    lvEl.textContent = `Lv.${state.weaponLevels[weaponId] || 1}`;
                }
                mainEl.appendChild(lvEl);
            }
            powerEl.textContent = stats ? formatNumber(stats.damage) : '—';
            if (!w) {
                btn.hidden = true;
                return;
            }
            if (inst) {
                const baseMax = getWeaponInstanceMaxLevel(inst);
                const unlockedNow = getWeaponInstanceUnlockedMaxLevel(inst);
                // 差し替えは「今まさに暗黒世界にいる時」かつ「上限到達時」だけ。
                const heatUpgrade = isInDarkWorld() && isHeatMode() && inst.level >= baseMax;
                const capUnlock = isInDarkWorld() && !heatUpgrade && inst.level >= unlockedNow && unlockedNow < baseMax;
                const heatMax = baseMax + WEAPON_HEAT_EXTRA_LEVELS;
                const capCost = capUnlock ? getWeaponInstanceCapUnlockCost(inst) : Infinity;
                const wMax = heatUpgrade
                    ? inst.level >= heatMax
                    : (capUnlock ? false : inst.level >= unlockedNow);
                const wCost = heatUpgrade
                    ? (wMax ? Infinity : getHeatUpgradeCost(inst.level, baseMax, 500, 1))
                    : (wMax ? Infinity : getWeaponInstanceUpgradeCost(inst));
                const canAfford = heatUpgrade
                    ? (Number(state.heat) || 0) >= wCost
                    : capUnlock
                        ? toNonNegativeInt(state.enhanceMaterials) >= capCost
                        : (Number.isFinite(wCost) && state.gold >= wCost);
                btn.hidden = false;
                btn.disabled = wMax || (capUnlock && !Number.isFinite(capCost));
                delete btn.dataset.upgradeRailgun;
                delete btn.dataset.capUnlock;
                if (capUnlock) {
                    btn.dataset.capUnlock = inst.uid;
                    delete btn.dataset.upgradeWeapon;
                }
                else {
                    btn.dataset.upgradeWeapon = inst.uid;
                }
                btn.classList.toggle('is-short', !wMax && !canAfford);
                btn.textContent = wMax ? 'MAX'
                    : capUnlock ? `上限突破(素材${capCost})`
                        : heatUpgrade ? `🔥${wCost}` : `+${formatMoney(wCost)}`;
                btn.setAttribute('aria-label', capUnlock
                    ? `${w.name}の上限を突破。強化素材${capCost}必要`
                    : `${w.name}をLv.${inst.level + 1}へ強化。${wMax ? '上限' : (heatUpgrade ? `熱${wCost}必要` : `${formatMoney(wCost)}必要`)}`);
            }
            else if (isRailgunWeapon(weaponId)) {
                const rLv = getRailgunLevel();
                const rMax = getRailgunMaxLevel();
                const rAtMax = rLv >= rMax;
                const rCost = rAtMax ? Infinity : getRailgunUpgradeCost();
                const rCanPay = Number.isFinite(rCost) && state.gold >= rCost;
                btn.hidden = false;
                btn.disabled = rAtMax;
                delete btn.dataset.upgradeWeapon;
                btn.dataset.upgradeRailgun = '1';
                btn.classList.toggle('is-short', !rAtMax && !rCanPay);
                btn.textContent = rAtMax ? 'MAX' : `+${formatMoney(rCost)}`;
                btn.setAttribute('aria-label', `レールガンをLv.${rLv + 1}へ強化。${Number.isFinite(rCost) ? `${formatMoney(rCost)}必要` : '上限'}`);
            }
            else {
                btn.hidden = true;
                return;
            }
        };
        paintSlot(CAR_SLOT_UPPER, upperStats, '上部');
        paintSlot(CAR_SLOT_SIDE, sideStats, '側面');
        card.querySelector('.train-seph-portrait').innerHTML = s
            ? getSephirahPortraitSVG(s.id, 'w-9 h-11')
            : '<span class="train-seph-empty">＋</span>';
        const nameEl = card.querySelector('.train-seph-name');
        nameEl.textContent = s
            ? `${s.name.split(' ')[0]} Lv.${state.sephirahLevels[s.id] || 1}`
            : (car.locked ? '艦長 固定' : '未配属');
        nameEl.classList.toggle('is-assigned', !!s);
        const skillEl = card.querySelector('.train-seph-skill');
        skillEl.textContent = s ? `⚡${s.autoSkillName}` : '';
        skillEl.hidden = !s;
        const sephBtn = card.querySelector('.train-seph-upgrade');
        if (s && s.id !== 'tiphareth') {
            const sLv = state.sephirahLevels[s.id] || 1;
            const sHeatUpgrade = isHeatMode() && sLv >= SEPHIRAH_MAX_LEVEL;
            const sLevelCap = sHeatUpgrade ? SEPHIRAH_HEAT_MAX_LEVEL : SEPHIRAH_MAX_LEVEL;
            const sMax = sLv >= sLevelCap;
            const sCost = sMax ? Infinity : (sHeatUpgrade ? getHeatUpgradeCost(sLv, SEPHIRAH_MAX_LEVEL, 500, 1) : getSephirahUpgradeCost(s.id));
            const sCan = sHeatUpgrade ? (Number(state.heat) || 0) >= sCost : (Number.isFinite(sCost) && state.gold >= sCost);
            sephBtn.hidden = false;
            sephBtn.disabled = sMax;
            sephBtn.dataset.upgradeSephirah = s.id;
            sephBtn.classList.toggle('is-short', !sMax && !sCan);
            sephBtn.textContent = sMax ? 'MAX' : (sHeatUpgrade ? `🔥${sCost}` : `+${formatMoney(sCost)}`);
            sephBtn.setAttribute('aria-label', `${s.name}をLv.${sLv + 1}へ強化。${sMax ? '上限' : (sHeatUpgrade ? `熱${sCost}必要` : `${formatNumber(sCost)}ゴールド必要`)}`);
        }
        else {
            sephBtn.hidden = true;
        }
        if (isNew)
            container.appendChild(card);
    });
    renderLoadoutSummary();
}
function openConfigModal(carIdx, slot = CAR_SLOT_UPPER) {
    state.selectedCarIndex = carIdx;
    const car = state.cars[carIdx];
    const modal = document.getElementById('config-modal');
    if (!modal || !car)
        return;
    const activeSlot = slot === CAR_SLOT_SIDE ? CAR_SLOT_SIDE : CAR_SLOT_UPPER;
    document.getElementById('modal-car-title').textContent =
        `${car.name} 編成設定（${activeSlot === CAR_SLOT_SIDE ? '側面' : '上部'}スロット）`;
    // 上部・側面の両リストを描画する。どちらも同じ兵装プールから選べる。
    const renderWeaponList = (listEl, slot) => {
        if (!listEl)
            return;
        listEl.innerHTML = '';
        if (car.locked && slot === CAR_SLOT_UPPER) {
            listEl.innerHTML = `<div class="col-span-2 bg-slate-800 border border-amber-500/60 p-3 rounded text-xs text-amber-200">
                👑 1両目は決戦兵器「レールガン・ティファレト」および艦長「ティファレト」の固定編成です。
            </div>`;
            return;
        }
        if (car.locked && slot === CAR_SLOT_SIDE) {
            listEl.innerHTML = `<div class="col-span-2 bg-slate-800 border border-slate-600 p-3 rounded text-xs text-slate-400">
                機関車に側面スロットはありません。
            </div>`;
            return;
        }
        // 所持している「実体」はすべて並べる。種別ではなく個体を選ぶので、
        // レアリティ・＋値・Lvがそのまま戦力になる。
        // 装備中の個体も消さずに残し、状態をタグで示す
        // （消すと「1個編成したら一覧から消えた」ように見えてしまう）。
        const mountedUid = getCarSlotWeaponUid(car, slot);
        const ownedIds = getOwnedWeaponIds();
        const equippedUidSet = typeof getMountedWeaponUids === 'function'
            ? getMountedWeaponUids()
            : new Set();
        const usableTypes = Object.values(WEAPONS)
            .filter(w => w.id !== 'railgun_tiphareth' && canUseWeapon(w.id, ownedIds));
        if (!usableTypes.length) {
            listEl.innerHTML = `<div class="col-span-2 bg-slate-800 border border-slate-600 p-3 rounded text-xs text-slate-400">
                搭載できる武装がありません。武装はガチャで入手できます。
            </div>`;
            return;
        }
        // 「外す」はリスト先頭に1つだけ置く（各武装の下に繰り返すと選びにくい）。
        if (getCarSlotWeaponUid(car, slot)) {
            const clear = document.createElement('button');
            clear.type = 'button';
            clear.className = 'weapon-instance-option is-clear col-span-1 sm:col-span-2';
            clear.textContent = 'このスロットを空ける';
            clear.addEventListener('click', () => {
                setCarSlotWeaponUid(car, slot, null);
                openConfigModal(carIdx, slot);
                renderTrainSlots();
                saveGame(true);
            });
            listEl.appendChild(clear);
        }
        usableTypes.forEach(w => {
            // 初期配備はコモン個体を必ず持っている扱いなので、実体が無くても選択肢に出す。
            let instances = getWeaponInstancesOfType(w.id);
            if (!instances.length && STARTER_WEAPON_IDS.includes(w.id)) {
                const created = createWeaponInstance(w.id, STARTER_WEAPON_RARITY, { plus: 0 });
                if (created) {
                    state.weaponInstances.push(created);
                    instances = [created];
                }
            }
            if (!instances.length)
                return;
            const group = document.createElement('div');
            group.className = 'col-span-1 sm:col-span-2';
            const sideMult = slot === CAR_SLOT_SIDE
                ? ` / 空×${(w.multipliers.AIR * SIDE_SLOT_AIR_MULT).toFixed(1)}`
                : ` / 空×${w.multipliers.AIR}`;
            group.innerHTML = `
                <div class="flex items-center justify-between gap-2 mb-1">
                    <span class="text-[11px] font-bold text-slate-200">${w.name}</span>
                    <span class="text-[10px] text-slate-400 tech-font">[${w.typeName}] 陸×${w.multipliers.LAND} / 海×${w.multipliers.SEA}${sideMult}${slot === CAR_SLOT_SIDE ? ' / 射程−15%' : ''}</span>
                </div>
                <div class="grid grid-cols-1 gap-1.5 weapon-instance-list"></div>
            `;
            const list = group.querySelector('.weapon-instance-list');
            instances.forEach(inst => {
                const meta = getRarityMeta(inst.rarity);
                const selected = mountedUid === inst.uid;
                // 他の車両に載っている個体は、このスロットへは持ってこられない。
                const equippedElsewhere = !selected && equippedUidSet.has(inst.uid);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.disabled = equippedElsewhere;
                btn.className = `weapon-instance-option${selected ? ' is-selected' : ''}${equippedElsewhere ? ' is-elsewhere' : ''}`;
                btn.innerHTML = `
                    <span class="wio-rarity" style="color:${meta.color};border-color:${meta.color}66;background:${meta.color}18">${meta.label}</span>
                    <span class="wio-name">${getWeaponName(w.id, inst.rarity)}</span>
                    <span class="wio-num tech-font">+${inst.plus} Lv.${formatNumber(inst.level)}</span>
                    <span class="wio-power tech-font">威力 ${formatNumber(getWeaponInstanceDamage(inst))}</span>
                    ${selected ? '<span class="wio-tag">このスロット</span>' : ''}
                    ${equippedElsewhere ? '<span class="wio-tag is-elsewhere">他車両</span>' : ''}
                `;
                btn.addEventListener('click', () => {
                    setCarSlotWeaponUid(car, slot, selected ? null : inst.uid);
                    openConfigModal(carIdx, slot);
                    renderTrainSlots();
                    saveGame(true);
                });
                list.appendChild(btn);
            });
            listEl.appendChild(group);
        });
    };
    renderWeaponList(document.getElementById('modal-weapon-list'), CAR_SLOT_UPPER);
    renderWeaponList(document.getElementById('modal-side-weapon-list'), CAR_SLOT_SIDE);
    setConfigSection(activeSlot === CAR_SLOT_SIDE ? 'side' : 'upper');
    const sList = document.getElementById('modal-sephirah-list');
    sList.innerHTML = '';
    if (!car.locked) {
        SEPHIROTH.forEach(s => {
            if (s.id === 'tiphareth')
                return;
            const hired = state.hiredSephiroth.includes(s.id);
            const selected = car.sephirahId === s.id;
            const assignedCar = state.cars.find(c => c.sephirahId === s.id);
            const btn = document.createElement('button');
            btn.disabled = !hired;
            btn.onclick = () => {
                state.cars.forEach(c => { if (c.sephirahId === s.id)
                    c.sephirahId = null; });
                car.sephirahId = selected ? null : s.id;
                openConfigModal(carIdx, activeSlot);
                renderTrainSlots();
                saveGame(true);
            };
            btn.className = `p-2 rounded border text-left flex items-center gap-2 transition ${selected ? 'bg-purple-900/50 border-purple-400' : hired ? 'bg-slate-800 hover:bg-slate-700 border-slate-700' : 'bg-slate-900 border-slate-800 opacity-45'}`;
            btn.innerHTML = `
                ${getSephirahPortraitSVG(s.id, 'w-10 h-12')}
                <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold text-purple-200 truncate">${s.name}</div>
                    <div class="text-[10px] text-amber-300">得意: ${s.specialtyName} / ⚡${s.autoSkillName}</div>
                    <div class="text-[10px] text-slate-400">${!hired ? '未雇用' : assignedCar ? `現在: ${assignedCar.name}` : '待機中'}</div>
                </div>
            `;
            sList.appendChild(btn);
        });
    }
    const upperStats = getCarEffectiveStats(car, CAR_SLOT_UPPER);
    const sideStats = getCarEffectiveStats(car, CAR_SLOT_SIDE);
    const statusBox = document.getElementById('modal-synergy-status');
    const synergySlots = [];
    if (upperStats && upperStats.isSynergy)
        synergySlots.push('上部');
    if (sideStats && sideStats.isSynergy)
        synergySlots.push('側面');
    statusBox.innerHTML = synergySlots.length
        ? `<span class="text-amber-400 font-bold">✨ セフィロト・シナジー発動中（${synergySlots.join('・')}）！</span> 駅員の得意兵装と一致しているため攻撃力と装填速度が大幅に強化されています。`
        : `<span class="text-slate-400">搭載兵装と得意分野が一致するセフィラを配属すると【セフィロト・シナジー】が発動します。</span>`;
    setConfigSection(activeSlot);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}
function setConfigSection(section) {
    configSectionFocus = ['upper', 'side', 'sephirah'].includes(section) ? section : 'upper';
    document.querySelectorAll('#config-modal .config-mobile-section').forEach(panel => {
        panel.classList.toggle('is-active', panel.id === `config-section-${configSectionFocus}`);
    });
    const accent = configSectionFocus === 'sephirah'
        ? 'border-purple-500 bg-purple-900/50 text-purple-200'
        : configSectionFocus === 'side'
            ? 'border-sky-500 bg-sky-900/50 text-sky-200'
            : 'border-amber-500 bg-amber-900/50 text-amber-200';
    document.querySelectorAll('#config-modal .config-mobile-tab').forEach(tab => {
        const selected = tab.id === `config-tab-${configSectionFocus}`;
        tab.setAttribute('aria-pressed', String(selected));
        tab.className = `config-mobile-tab px-2 py-2 text-[11px] font-black rounded border ${selected ? accent : 'border-slate-700 bg-slate-800 text-slate-300'}`;
    });
}
function closeConfigModal() {
    const modal = document.getElementById('config-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
function autoEquipAllWeapons() {
    // 所持している実体から、最も強い個体を1つずつ選ぶ。同じ個体は使い回さない。
    const used = new Set();
    (state.cars || []).forEach(car => {
        [car.weaponUid, car.sideWeaponUid].filter(Boolean).forEach(uid => used.add(uid));
    });
    const pool = (state.weaponInstances || [])
        .filter(inst => inst
        && !isRailgunWeapon(inst.weaponId)
        && WEAPONS[inst.weaponId]
        && WEAPON_RARITIES[inst.rarity]
        && !used.has(inst.uid))
        .slice()
        .sort((a, b) => getWeaponInstanceBonus(b) - getWeaponInstanceBonus(a));
    if (pool.length === 0) {
        showToast('搭載できる武装を所持していません（ガチャで入手できます）');
        return;
    }
    let synergyMatchedCount = 0;
    let filledSlots = 0;
    // 2両目以降の上部・側面を順に埋める。シナジーは上部を優先する。
    for (let i = 1; i < state.cars.length; i++) {
        const car = state.cars[i];
        const seph = car.sephirahId ? SEPHIROTH.find(s => s.id === car.sephirahId) : null;
        [CAR_SLOT_UPPER, CAR_SLOT_SIDE].forEach((slot, slotIdx) => {
            if (getCarSlotWeaponUid(car, slot))
                return;
            let chosen = null;
            // 上部はシナジー一致を優先。側面は対地・対艦向きの兵装を優先する。
            if (seph && slotIdx === 0) {
                chosen = pool.find(inst => WEAPONS[inst.weaponId].type === seph.specialty && !used.has(inst.uid));
                if (chosen)
                    synergyMatchedCount++;
            }
            if (!chosen) {
                const candidates = pool.filter(inst => !used.has(inst.uid));
                if (!candidates.length)
                    return;
                chosen = slot === CAR_SLOT_SIDE
                    ? candidates.slice().sort((a, b) => {
                        const am = WEAPONS[a.weaponId].multipliers;
                        const bm = WEAPONS[b.weaponId].multipliers;
                        return (bm.LAND + bm.SEA) - (am.LAND + am.SEA);
                    })[0]
                    : candidates[0];
            }
            setCarSlotWeaponUid(car, slot, chosen.uid);
            used.add(chosen.uid);
            filledSlots++;
        });
    }
    SoundEngine.playUI('upgrade');
    renderTrainSlots();
    showToast(filledSlots > 0
        ? `⚡ 2〜4両目の空きスロットに武装を自動搭載しました（${filledSlots}枠 / シナジー一致 ${synergyMatchedCount}枠）`
        : '空きスロットがありません');
    saveGame(true);
}
function repairTrain() {
    if (state.hp >= state.maxHp) {
        showToast('装甲耐久はすでに満タンです！');
        return;
    }
    if (state.gold < 100) {
        showToast(`資金が不足しています（${formatMoney(100)}必要）`);
        return;
    }
    state.gold -= 100;
    state.hp = state.maxHp;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    showToast('🔧 装甲列車の耐久力を全回復しました！');
    saveGame(true);
}
// --- タブ: 駅員管理 ---
function renderStaffTab() {
    const grid = document.getElementById('staff-list-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    SEPHIROTH.forEach(s => {
        const hired = state.hiredSephiroth.includes(s.id);
        const lv = state.sephirahLevels[s.id] || 1;
        const heatUpgrade = isHeatMode() && lv >= SEPHIRAH_MAX_LEVEL;
        const levelCap = heatUpgrade ? SEPHIRAH_HEAT_MAX_LEVEL : SEPHIRAH_MAX_LEVEL;
        const isMax = lv >= levelCap;
        const upgCost = isMax ? Infinity : (heatUpgrade ? getHeatUpgradeCost(lv, SEPHIRAH_MAX_LEVEL, 500, 1) : getSephirahUpgradeCost(s.id));
        const assignedCar = state.cars.find(c => c.sephirahId === s.id);
        const card = document.createElement('div');
        card.className = `bg-slate-800 border ${hired ? 'border-purple-600/70' : 'border-slate-700'} rounded-lg p-3 flex flex-col justify-between gap-2.5`;
        card.innerHTML = `
            <div class="space-y-2">
                <div class="flex gap-3">
                    ${getSephirahPortraitSVG(s.id, 'w-14 h-16')}
                    <div class="min-w-0 flex-1">
                        <div class="flex justify-between items-center">
                            <span class="text-xs sm:text-sm font-bold text-purple-300 truncate">${s.name}</span>
                            <span class="text-xs tech-font text-amber-300 font-bold">${hired ? `Lv.${lv}/${levelCap}${isMax ? ' MAX' : ''}` : '未雇用'}</span>
                        </div>
                        <div class="text-[11px] text-amber-400 font-bold mt-0.5">得意兵装: ${s.specialtyName}</div>
                        <p class="text-[11px] text-slate-400 mt-0.5 line-clamp-2">${s.desc}</p>
                        <div class="text-[10px] text-slate-400 mt-0.5">${assignedCar ? `配置: ${assignedCar.name}` : hired ? '配置: 待機中' : ''}</div>
                    </div>
                </div>
                <div class="bg-slate-900/90 border border-amber-600/40 rounded p-2 text-[11px]">
                    <div class="text-amber-300 font-bold flex items-center justify-between">
                        <span>⚡ 固有自動スキル: ${s.autoSkillName}</span>
                        <span class="text-[9px] text-emerald-300 bg-emerald-950 px-1.5 py-0.2 rounded">AUTO</span>
                    </div>
                    <div class="text-slate-200 mt-0.5 leading-snug">${s.getAutoSkillDesc(lv)}</div>
                    ${hired && !isMax && s.getAutoSkillDelta ? (() => {
            const d = s.getAutoSkillDelta(lv);
            if (!d)
                return '';
            return `<div class="mt-1.5 pt-1.5 border-t border-slate-700/80 flex items-baseline gap-1.5 text-[10px] tech-font">
                            <span class="text-slate-400">${d.label}</span>
                            ${deltaStatHTML(d.from, d.to, d.delta, '#c084fc')}
                        </div>`;
        })() : ''}
                </div>
            </div>
            <div>
                ${!hired
            ? `<div class="w-full bg-slate-900 border border-slate-700 text-slate-400 font-bold py-1.5 rounded text-[11px] tech-font text-center leading-tight">
                        🔒 ${getSephiraUnlockText(s.id)}で解放
                    </div>`
            : isMax
                ? `<button disabled class="w-full bg-slate-900 text-slate-500 font-bold py-1.5 rounded text-xs tech-font cursor-not-allowed">MAX Lv.${levelCap}</button>`
                : (heatUpgrade || Number.isFinite(upgCost))
                    ? `<button onclick="upgradeSephirah('${s.id}')" class="w-full bg-purple-700 hover:bg-purple-600 text-white font-bold py-1.5 rounded text-xs tech-font transition">${heatUpgrade ? `🔥 Lv.${lv + 1} へ強化 (${upgCost})` : `Lv.${lv + 1} へ強化 (${formatMoney(upgCost)})`}</button>`
                    : `<button disabled class="w-full bg-slate-900 text-slate-500 font-bold py-1.5 rounded text-xs tech-font cursor-not-allowed">強化不可</button>`}
            </div>
        `;
        grid.appendChild(card);
    });
}
function upgradeSephirah(id) {
    if (!state.hiredSephiroth.includes(id))
        return;
    const lv = state.sephirahLevels[id] || 1;
    // 熱モード: 元の上限（1500）を超える強化は「熱」で行う。
    if (isHeatMode() && lv >= SEPHIRAH_MAX_LEVEL) {
        if (lv >= SEPHIRAH_HEAT_MAX_LEVEL) {
            showToast(`このセフィラは最大Lv.${SEPHIRAH_HEAT_MAX_LEVEL}です`);
            return;
        }
        const heatCost = getHeatUpgradeCost(lv, SEPHIRAH_MAX_LEVEL, 500, 1);
        if ((Number(state.heat) || 0) < heatCost) {
            showToast(`🔥 熱が不足しています（${heatCost}必要）`);
            return;
        }
        state.heat = Math.max(0, (Number(state.heat) || 0) - heatCost);
        state.sephirahLevels[id] = lv + 1;
        SoundEngine.playUI('upgrade');
        updateHeaderUI();
        renderStaffTab();
        showToast(`👤 ${SEPHIROTH.find(s => s.id === id).name.split(' ')[0]} を Lv.${lv + 1} に強化しました（🔥${heatCost}）`);
        saveGame(true);
        return;
    }
    const cost = getSephirahUpgradeCost(id);
    if (!Number.isFinite(cost)) {
        showToast('これ以上強化できません');
        return;
    }
    if (state.gold < cost) {
        showToast('資金が不足しています！');
        return;
    }
    state.gold -= cost;
    state.sephirahLevels[id] = (state.sephirahLevels[id] || 1) + 1;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderStaffTab();
    saveGame(true);
}
function bulkHireSephiroth() {
    let count = 0;
    SEPHIROTH.forEach(s => {
        if (!state.hiredSephiroth.includes(s.id) && state.gold >= s.cost) {
            state.gold -= s.cost;
            state.hiredSephiroth.push(s.id);
            const emptyCar = state.cars.find(c => !c.locked && !c.sephirahId);
            if (emptyCar)
                emptyCar.sephirahId = s.id;
            count++;
        }
    });
    if (count > 0) {
        SoundEngine.playUI('upgrade');
        updateHeaderUI();
        renderStaffTab();
        showToast(`👤 ${count}名の駅員を一括雇用＆自動配備しました！`);
        saveGame(true);
    }
    else {
        showToast('雇用可能な未雇用駅員がいないか、資金が不足しています');
    }
}
function bulkUpgradeSephiroth() {
    let count = 0;
    let upgraded = true;
    while (upgraded && count < 500) {
        upgraded = false;
        let cheapestId = null;
        let cheapestCost = Infinity;
        state.hiredSephiroth.forEach(id => {
            const c = getSephirahUpgradeCost(id);
            if (c < cheapestCost) {
                cheapestCost = c;
                cheapestId = id;
            }
        });
        if (cheapestId && state.gold >= cheapestCost) {
            state.gold -= cheapestCost;
            state.sephirahLevels[cheapestId] = (state.sephirahLevels[cheapestId] || 1) + 1;
            count++;
            upgraded = true;
        }
    }
    if (count > 0) {
        SoundEngine.playUI('upgrade');
        updateHeaderUI();
        renderStaffTab();
        showToast(`⚡ 雇用済み駅員を合計 ${count} 回強化しました！`);
        saveGame(true);
    }
    else {
        showToast('強化に必要な資金が不足しています');
    }
}
// --- タブ: 研究開発 ---
function renderRDTab() {
    const lvEl = document.getElementById('rd-armor-lv');
    const deltaEl = document.getElementById('rd-armor-delta');
    const btnEl = document.getElementById('btn-upgrade-armor');
    const armorCost = getArmorUpgradeCost();
    const armorMax = state.armorLevel >= ARMOR_MAX_LEVEL;
    if (lvEl)
        lvEl.textContent = `Lv.${state.armorLevel}/${ARMOR_MAX_LEVEL}${armorMax ? ' MAX' : ''}`;
    if (deltaEl) {
        if (armorMax || !Number.isFinite(armorCost)) {
            deltaEl.textContent = `最大耐久: ${formatNumber(state.maxHp)}（MAX）`;
        }
        else {
            const cur = state.maxHp;
            const next = calcMaxHpForArmor(state.armorLevel + 1);
            deltaEl.innerHTML = deltaStatHTML(formatNumber(cur), formatNumber(next), `+${formatNumber(next - cur)}`, '#34d399');
        }
    }
    if (btnEl) {
        btnEl.disabled = armorMax || !Number.isFinite(armorCost);
        btnEl.textContent = armorMax
            ? `MAX Lv.${ARMOR_MAX_LEVEL}`
            : Number.isFinite(armorCost)
                ? `強化する（${formatMoney(armorCost)}）`
                : '強化不可';
    }
    const matEl = document.getElementById('weapon-material-count');
    if (matEl)
        matEl.textContent = formatNumber(toNonNegativeInt(state.enhanceMaterials));
    const modEl = document.getElementById('weapon-module-count');
    if (modEl)
        modEl.textContent = formatNumber(toNonNegativeInt(state.escortEnhanceModules));
    renderRdWeaponFilter();
    renderRdWeapons();
    renderRdMergeList();
}
// 武装の絞り込み。所持している武装と初期配備だけをチップに出す。
function renderRdWeaponFilter() {
    const host = document.getElementById('rd-weapon-filter');
    if (!host)
        return;
    const owned = getOwnedWeaponIds();
    const active = state.rdWeaponFilter || 'all';
    const usable = Object.values(WEAPONS)
        .filter(w => !isRailgunWeapon(w.id) && canUseWeapon(w.id, owned));
    const chips = [{ id: 'all', label: `すべて（${usable.length}）` }]
        .concat(usable.map(w => ({ id: w.id, label: w.name })));
    host.innerHTML = '';
    chips.forEach(chip => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `rd-filter-chip${active === chip.id ? ' is-active' : ''}`;
        btn.textContent = chip.label;
        btn.addEventListener('click', () => {
            state.rdWeaponFilter = chip.id;
            renderRDTab();
        });
        host.appendChild(btn);
    });
}
// レールガン専用カード。個体を持たない固定武装だが、他武装と同じ見た目で
// レベルアップできるようにする（マージ・＋値・上限突破は対象外）。
function renderRailgunWeaponCard(grid) {
    const weaponId = 'railgun_tiphareth';
    const w = WEAPONS[weaponId];
    if (!w || !grid)
        return;
    const info = getRailgunRarityInfo();
    const meta = getRarityMeta(info.current.rarity);
    const lv = getRailgunLevel();
    const max = getRailgunMaxLevel();
    const atMax = lv >= max;
    const cost = atMax ? Infinity : getRailgunUpgradeCost();
    const bonusPct = Math.round(info.bonus * 100);
    const damage = getEffectiveWeaponDamage(weaponId);
    const card = document.createElement('div');
    card.className = 'rd-weapon-card';
    card.style.setProperty('--w-accent', meta.color);
    card.innerHTML = `
        <div class="rd-weapon-head">
            <canvas class="rd-weapon-icon" aria-hidden="true"></canvas>
            <div class="min-w-0 flex-1">
                <div class="rd-weapon-name">${getWeaponName(weaponId)}（固定搭載）</div>
                <div class="rd-weapon-meta">
                    <span class="rd-rarity" style="color:${meta.color};border-color:${meta.color}66;background:${meta.color}18">${meta.label}</span>
                    <span class="tech-font">Lv.${formatNumber(lv)}/${formatNumber(max)}</span>
                </div>
            </div>
        </div>
        <div class="rd-weapon-stats">
            <div>威力 <span class="text-amber-300 font-bold">${formatNumber(damage)}</span></div>
            <div>レアリティ補正 <span class="text-emerald-300 font-bold">+${bonusPct}%</span></div>
        </div>
        <div class="rd-merge-hint">転生回数とクリフォト中枢（dark_abyss）制圧で自動昇格。現在のレベル上限は Lv.${formatNumber(max)}。</div>
        <div class="rd-weapon-actions">
            <button type="button" class="rd-btn-upgrade" ${atMax ? 'disabled' : ''}>
                ${atMax ? 'レアリティ上限' : `レベルアップ ${Number.isFinite(cost) ? formatMoney(cost) : '不可'}`}
            </button>
            <button type="button" class="rd-btn-merge" disabled>マージ対象外</button>
        </div>
    `;
    drawWeaponTopDown(card.querySelector('.rd-weapon-icon'), weaponId);
    card.querySelector('.rd-btn-upgrade').addEventListener('click', () => upgradeRailgun());
    grid.appendChild(card);
}
// 武装カード。所持していない武装は一覧に出さない（未使用の非表示化）。
function renderRdWeapons() {
    const grid = document.getElementById('rd-weapons-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    // 初期配備は「コモン個体を所持している」扱いなので、実体を必ず用意する。
    if (typeof ensureStarterWeaponInstances === 'function')
        ensureStarterWeaponInstances();
    // レールガンは個体を持たない固定搭載だが、他武装と同じ場所でレベル上げできるようにする。
    renderRailgunWeaponCard(grid);
    const owned = getOwnedWeaponIds();
    const usable = Object.keys(WEAPONS).filter(id => !isRailgunWeapon(id) && canUseWeapon(id, owned));
    // 保存されていた絞り込みが今は使えない武装を指していたら、全体表示へ戻す。
    const filter = (state.rdWeaponFilter && state.rdWeaponFilter !== 'all' && !usable.includes(state.rdWeaponFilter))
        ? 'all'
        : (state.rdWeaponFilter || 'all');
    if (filter !== state.rdWeaponFilter)
        state.rdWeaponFilter = filter;
    const ids = usable.filter(id => filter === 'all' || filter === id);
    if (ids.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'col-span-full bg-slate-800/70 border border-slate-700 rounded-lg p-5 text-center text-xs text-slate-400 leading-relaxed';
        empty.innerHTML = `
                ガチャ産の武装はまだありません。武装は<strong class="text-purple-300">ガチャ</strong>でのみ入手できます。<br>
                ガチャで武装を引くと、ここでレベルアップとマージができます。`;
        grid.appendChild(empty);
        return;
    }
    ids.forEach(id => {
        // 同じ武器でもレアリティ・＋値が違えば別アイテム。
        // 1枚にまとめると下位レアリティが「上位に隠れて」強化できなくなるため、
        // 「レアリティ × ＋値」ごとにカードを分ける。
        const groups = getWeaponInstanceGroups()
            .filter(g => g.weaponId === id)
            .sort((a, b) => WEAPON_RARITY_ORDER.indexOf(b.rarity) - WEAPON_RARITY_ORDER.indexOf(a.rarity)
            || b.plus - a.plus);
        // 装備中の個体（どのレアリティ／＋値が載っているか）を先に集める。
        const mountedList = (state.cars || [])
            .flatMap(c => [getCarSlotWeaponInstance(c, CAR_SLOT_UPPER), getCarSlotWeaponInstance(c, CAR_SLOT_SIDE)])
            .filter(inst => inst && inst.weaponId === id);
        const ownedCount = groups.reduce((n, g) => n + g.count, 0);
        const mountedLine = mountedList.length
            ? `<div class="text-[10px] text-emerald-300">装備中 ${mountedList.map(inst => `${getRarityMeta(inst.rarity).label}+${inst.plus} Lv.${formatNumber(inst.level)}`).join(' / ')}</div>`
            : `<div class="text-[10px] text-slate-500">未装備</div>`;
        groups.forEach(group => {
            const best = group.best || group.instances[0];
            if (!best)
                return;
            const meta = getRarityMeta(group.rarity);
            const totalMult = 1 + getWeaponInstanceBonus(best);
            const rdBaseMax = getWeaponInstanceMaxLevel(best);
            const rdUnlocked = getWeaponInstanceUnlockedMaxLevel(best);
            // 差し替えは「今まさに暗黒世界にいる時」かつ「上限到達時」だけ。
            const rdHeatUpgrade = isInDarkWorld() && isHeatMode() && best.level >= rdBaseMax;
            const rdCapUnlock = isInDarkWorld() && !rdHeatUpgrade && best.level >= rdUnlocked && rdUnlocked < rdBaseMax;
            const rdHeatMax = rdBaseMax + WEAPON_HEAT_EXTRA_LEVELS;
            const rdCapCost = rdCapUnlock ? getWeaponInstanceCapUnlockCost(best) : Infinity;
            const unlockedMax = rdHeatUpgrade ? rdHeatMax : rdUnlocked;
            const levelCost = rdHeatUpgrade ? getHeatUpgradeCost(best.level, rdBaseMax, 500, 1) : getWeaponInstanceUpgradeCost(best);
            const atLevelCap = !rdCapUnlock && best.level >= unlockedMax;
            const canMerge = group.count >= 3 && group.plus < WEAPON_MAX_PLUS;
            let mergeHint;
            if (canMerge) {
                const mountedInGroup = group.instances.filter(inst => mountedList.some(m => m.uid === inst.uid)).length;
                const spare = group.count - mountedInGroup;
                if (spare >= 3) {
                    mergeHint = `マージ可（×${group.count}）`;
                }
                else if (spare > 0) {
                    mergeHint = `マージ可（×${group.count} / 装備中も合成に含まれます）`;
                }
                else {
                    mergeHint = `マージ可（×${group.count} / 装備中を合成し、結果を装備します）`;
                }
            }
            else if (group.plus >= WEAPON_MAX_PLUS) {
                mergeHint = '＋値が上限です';
            }
            else {
                mergeHint = `同レアリティ・同＋値が3個必要（あと${3 - group.count}個）`;
            }
            const card = document.createElement('div');
            card.className = 'rd-weapon-card';
            card.style.setProperty('--w-accent', meta.color);
            card.innerHTML = `
                <div class="rd-weapon-head">
                    <canvas class="rd-weapon-icon" aria-hidden="true"></canvas>
                    <div class="min-w-0 flex-1">
                        <div class="rd-weapon-name">${getWeaponName(id, group.rarity)}</div>
                        <div class="rd-weapon-meta">
                            <span class="rd-rarity" style="color:${meta.color};border-color:${meta.color}66;background:${meta.color}18">${meta.label}</span>
                            <span class="tech-font text-amber-300">+${group.plus}</span>
                            <span class="tech-font">Lv.${formatNumber(best.level)}/${formatNumber(unlockedMax)}</span>
                        </div>
                    </div>
                    <span class="rd-count-badge">×${group.count}</span>
                </div>
                <div class="rd-weapon-stats">
                    <div>威力 <span class="text-amber-300 font-bold">${formatNumber(getWeaponInstanceDamage(best))}</span></div>
                    <div>総合倍率 <span class="text-emerald-300 font-bold">×${formatNumber(totalMult)}</span></div>
                </div>
                <div class="rd-merge-hint">${mergeHint}</div>
                <div class="rd-weapon-actions">
                    ${rdCapUnlock
                ? `<button type="button" class="rd-btn-upgrade" data-cap-unlock="${best.uid}" ${toNonNegativeInt(state.enhanceMaterials) >= rdCapCost && Number.isFinite(rdCapCost) ? '' : 'disabled'}>
                            上限突破（素材${Number.isFinite(rdCapCost) ? rdCapCost : '—'}）
                        </button>`
                : `<button type="button" class="rd-btn-upgrade" ${atLevelCap ? 'disabled' : ''}>
                            ${atLevelCap
                    ? (rdHeatUpgrade ? `熱上限 Lv.${rdHeatMax}` : '上限突破が必要')
                    : (rdHeatUpgrade ? `🔥 レベルアップ ${levelCost}` : `レベルアップ ${Number.isFinite(levelCost) ? formatMoney(levelCost) : '不可'}`)}
                        </button>`}
                    <button type="button" class="rd-btn-merge" ${canMerge ? '' : 'disabled'}>
                        ${canMerge ? 'マージ' : 'マージ不可'}
                    </button>
                    <button type="button" class="rd-btn-merge" data-sell="1" title="この武装・レアリティを全て売却し、以後の排出を資金に変換">売却</button>
                </div>
            `;
            drawWeaponTopDown(card.querySelector('.rd-weapon-icon'), id, group.rarity);
            const rdUpgradeBtn = card.querySelector('.rd-btn-upgrade');
            if (rdUpgradeBtn) {
                if (rdUpgradeBtn.dataset.capUnlock) {
                    rdUpgradeBtn.addEventListener('click', () => unlockWeaponInstanceCap(best.uid));
                }
                else {
                    rdUpgradeBtn.addEventListener('click', () => upgradeWeaponInstanceByUid(best.uid));
                }
            }
            card.querySelector('.rd-btn-merge')
                .addEventListener('click', () => {
                if (canMerge)
                    openWeaponMergeConfirm(id, group.rarity, group.plus);
            });
            const sellBtn = card.querySelector('[data-sell]');
            if (sellBtn)
                sellBtn.addEventListener('click', () => sellWeaponGroup(id, group.rarity));
            grid.appendChild(card);
        });
        // 武器ごとの合計は最後に1行だけ置く（どのカードが何の合計か分かるように）。
        const summary = document.createElement('div');
        summary.className = 'rd-weapon-summary';
        summary.textContent = `${WEAPONS[id] ? WEAPONS[id].name : id}：所持 ${ownedCount}個 / 装備 ${mountedList.length}個`;
        grid.appendChild(summary);
        if (mountedLine) {
            const mounted = document.createElement('div');
            mounted.className = 'rd-weapon-summary';
            mounted.innerHTML = mountedLine;
            grid.appendChild(mounted);
        }
    });
}
// マージ可能な組み合わせだけを一覧する（研究開発タブ内）。
function renderRdMergeList() {
    const grid = document.getElementById('rd-merge-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    const groups = getWeaponInstanceGroups()
        .filter(g => !isRailgunWeapon(g.weaponId) && g.count >= 3 && g.plus < WEAPON_MAX_PLUS)
        .sort((a, b) => WEAPON_RARITY_ORDER.indexOf(b.rarity) - WEAPON_RARITY_ORDER.indexOf(a.rarity));
    if (!groups.length) {
        grid.innerHTML = `<div class="col-span-full bg-slate-800/50 border border-slate-700/70 rounded-lg p-4 text-center text-[11px] text-slate-400">
            マージできる武装がありません（同じ武装・レアリティ・＋値が3個以上で合成できます）。
        </div>`;
        return;
    }
    groups.forEach(group => {
        const meta = getRarityMeta(group.rarity);
        const card = document.createElement('div');
        card.className = 'rd-weapon-card';
        card.style.setProperty('--w-accent', meta.color);
        card.innerHTML = `
            <div class="rd-weapon-head">
                <canvas class="rd-weapon-icon" aria-hidden="true"></canvas>
                <div class="min-w-0 flex-1">
                    <div class="rd-weapon-name">${getWeaponName(group.weaponId, group.rarity)}</div>
                    <div class="rd-weapon-meta">
                        <span class="rd-rarity" style="color:${meta.color};border-color:${meta.color}66;background:${meta.color}18">${meta.label}</span>
                        <span class="tech-font text-amber-300">+${group.plus} → +${group.plus + 1}</span>
                        <span class="tech-font">×${group.count}</span>
                    </div>
                </div>
            </div>
            <button type="button" class="rd-btn-merge rd-btn-wide">マージ確認へ</button>
        `;
        drawWeaponTopDown(card.querySelector('.rd-weapon-icon'), group.weaponId, group.rarity);
        card.querySelector('.rd-btn-merge').addEventListener('click', () => openWeaponMergeConfirm(group.weaponId, group.rarity, group.plus));
        grid.appendChild(card);
    });
}
function upgradeTrainArmor() {
    const cost = getArmorUpgradeCost();
    if (!Number.isFinite(cost)) {
        showToast('これ以上強化できません');
        return;
    }
    if (state.gold < cost) {
        showToast('資金が不足しています！');
        return;
    }
    const prevMax = state.maxHp;
    state.gold -= cost;
    state.armorLevel += 1;
    state.maxHp = calcMaxHp();
    state.hp += (state.maxHp - prevMax);
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderRDTab();
    showToast(`🛡️ 装甲レベルが Lv.${state.armorLevel} に上昇しました！`);
    saveGame(true);
}
// 旧: ゴールドで武装を「研究開発」する仕組みは廃止した。
// 武装はガチャでのみ入手し、育成とマージは研究開発タブの武装セクションで行う。
// ここは既存セーブや古い導線からの呼び出しに応えるための薄い実装。
// 武装の強化。所持している実体のうち最も強い個体を1段上げる。
function upgradeWeapon(id) {
    const inst = getBestWeaponInstance(id);
    if (inst)
        upgradeWeaponInstanceByUid(inst.uid);
}
// --- レールガン（固定搭載・個体なし）のレベル上げ ---
// 他の武装と同じく資金でレベルを上げられる。上限は自動レアリティの段階に応じて伸び、
// 転生・クリフォト中枢制圧でレアリティが上がると上限も上がる。転生でLvは1へ戻る。
function getRailgunLevel() {
    const levels = state.weaponLevels || {};
    return Math.max(1, Math.floor(Number(levels['railgun_tiphareth']) || 1));
}
function getRailgunMaxLevel() {
    const info = typeof getRailgunRarityInfo === 'function' ? getRailgunRarityInfo() : null;
    const rarity = info ? info.current.rarity : 'Common';
    return getRarityData('railgun_tiphareth', rarity).maxLevel;
}
function getRailgunUpgradeCost() {
    const lv = getRailgunLevel();
    if (lv >= getRailgunMaxLevel())
        return Infinity;
    const gain = getWeaponDpsAtLevel('railgun_tiphareth', lv + 1)
        - getWeaponDpsAtLevel('railgun_tiphareth', lv);
    if (!(gain > 0))
        return Infinity;
    const cost = gain * UPGRADE_BASE_COST_PER_DPS * getUpgradeLevelCostMult(lv) * getPrestigeCostMult();
    return Number.isFinite(cost) ? Math.max(50, Math.ceil(cost)) : Infinity;
}
function upgradeRailgun() {
    const lv = getRailgunLevel();
    const max = getRailgunMaxLevel();
    if (lv >= max) {
        showToast(`レールガンは現在のレアリティ上限（Lv.${max}）です。転生やクリフォト中枢制圧で上限が上がります`);
        return;
    }
    const cost = getRailgunUpgradeCost();
    if (!Number.isFinite(cost) || state.gold < cost) {
        showToast(`資金が不足しています（${Number.isFinite(cost) ? formatMoney(cost) : '—'}必要）`);
        return;
    }
    state.gold -= cost;
    if (!state.weaponLevels)
        state.weaponLevels = {};
    state.weaponLevels['railgun_tiphareth'] = lv + 1;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderTrainSlots();
    if (typeof renderRDTab === 'function')
        renderRDTab();
    showToast(`⚡ レールガン・ティファレトを Lv.${lv + 1}/${max} に強化しました`);
    saveGame(true);
}
// 所持している全インスタンスを、資金が続く限り1段ずつ上げる。
// --- タブ: 戦術 ---
// 4種の戦術から1つを選択し、常時稼働させる。レベルは Lv1〜30。
let configSectionFocus = 'weapon';
// 戦術は1つの縦リストだけを描画する。
// カードは初回だけ作り、以後は中身の数値だけ書き換える。
// 毎回作り直すと (1) スクロール位置が先頭へ戻り、(2) 押した瞬間に
// ボタンが差し替わって強化が成立しない、という2つの不具合が出る。
function renderSkillsTab() {
    const grid = document.getElementById('skills-list-grid');
    if (!grid)
        return;
    const scrollHost = document.getElementById('mobile-bridge-content');
    const keepScroll = scrollHost ? scrollHost.scrollTop : 0;
    const needsRebuild = grid.children.length !== TACTICAL_SKILLS.length;
    if (needsRebuild)
        grid.innerHTML = '';
    TACTICAL_SKILLS.forEach((sk, index) => {
        let card = grid.children[index];
        if (!card || needsRebuild) {
            card = document.createElement('div');
            card.id = `skill-card-${sk.id}`;
            card.className = 'tactic-card';
            card.style.setProperty('--tactic-accent', sk.color);
            card.innerHTML = `
                <div class="tactic-head">
                    <div class="min-w-0">
                        <div class="tactic-title">
                            <span data-tactic="name"></span>
                            <span class="tactic-active-tag" data-tactic="tag" hidden>稼働中</span>
                        </div>
                        <p class="tactic-desc" data-tactic="desc"></p>
                    </div>
                    <span class="tactic-lv" data-tactic="lv"></span>
                </div>
                <div class="tactic-effect" data-tactic="effect"></div>
                <div class="tactic-delta" data-tactic="delta"></div>
                <div class="tactic-actions">
                    <button type="button" class="tactic-select" data-tactic="select"></button>
                    <button type="button" class="tactic-upgrade" data-tactic="upgrade"></button>
                </div>
            `;
            const q = key => card.querySelector(`[data-tactic="${key}"]`);
            q('desc').textContent = sk.desc;
            q('select').addEventListener('click', () => selectTacticalSkill(sk.id));
            q('upgrade').addEventListener('click', () => upgradeTacticalSkill(sk.id));
            grid.appendChild(card);
        }
        // 値の反映（カードは使い回す）。
        const lv = getSkillLevel(sk.id);
        const maxed = isSkillMaxed(sk.id);
        const selected = isTacticSelected(sk.id);
        const upgCost = maxed ? Infinity : getSkillUpgradeCost(sk.id);
        const canAfford = Number.isFinite(upgCost) && state.gold >= upgCost;
        const q = key => card.querySelector(`[data-tactic="${key}"]`);
        card.classList.toggle('is-active', selected);
        q('name').textContent = `${sk.icon} ${sk.name}`;
        q('tag').hidden = !selected;
        q('lv').textContent = `Lv.${lv}/${TACTICAL_MAX_LEVEL}`;
        q('effect').textContent = sk.getEffectSummary(lv);
        // 次のLv差分。最大Lvでは「これ以上ない」ことを示す。
        const deltaEl = q('delta');
        if (maxed || !sk.getEffectParts) {
            deltaEl.hidden = true;
        }
        else {
            deltaEl.hidden = false;
            const rows = sk.getEffectParts(lv).map(part => `
                <div class="tactic-delta-row">
                    <span class="text-slate-400">${part.label}</span>
                    ${deltaStatHTML(part.now, part.next, '', sk.color)}
                </div>
            `).join('');
            // deltaStatHTML は整形済みHTMLのみを含む（ユーザー入力は無い）。
            deltaEl.innerHTML = `<span class="tactic-delta-label">Lv.${lv} → Lv.${lv + 1}</span>${rows}`;
        }
        const selectBtn = q('select');
        selectBtn.textContent = selected ? '選択中' : 'この戦術を選択';
        selectBtn.classList.toggle('is-current', selected);
        selectBtn.disabled = selected;
        selectBtn.setAttribute('aria-pressed', selected ? 'true' : 'false');
        const upBtn = q('upgrade');
        upBtn.disabled = maxed || !canAfford;
        upBtn.classList.toggle('is-short', !maxed && !canAfford);
        upBtn.textContent = maxed
            ? `MAX Lv.${TACTICAL_MAX_LEVEL}`
            : `強化 Lv.${lv + 1}（${formatMoney(upgCost)}）`;
        upBtn.title = maxed
            ? '最大レベルです'
            : canAfford
                ? `${sk.name}をLv.${lv + 1}へ強化（${formatMoney(upgCost)}）`
                : `資金が足りません（必要 ${formatMoney(upgCost)} / 所持 ${formatMoney(state.gold)}）`;
    });
    // 再描画しても読んでいた位置を保つ。
    if (scrollHost)
        scrollHost.scrollTop = keepScroll;
}
function selectTacticalSkill(skillId) {
    const sk = getTacticById(skillId);
    if (!sk)
        return;
    state.activeTactic = skillId;
    SoundEngine.playUI('click');
    updateHeaderUI();
    renderSkillsTab();
    showToast(`${sk.icon} 戦術「${sk.name}」を選択しました（常時稼働）`);
    saveGame(true);
}
function upgradeTacticalSkill(skillId) {
    const sk = getTacticById(skillId);
    if (!sk)
        return;
    if (isSkillMaxed(skillId)) {
        showToast('この戦術は最大レベルに到達しています');
        return;
    }
    if (!state.skillLevels || typeof state.skillLevels !== 'object') {
        state.skillLevels = { salvo: 1, overdrive: 1, goldrush: 1, shield: 1 };
    }
    const lv = getSkillLevel(skillId);
    const cost = getSkillUpgradeCost(skillId);
    if (!Number.isFinite(cost)) {
        showToast('これ以上強化できません');
        return;
    }
    if (state.gold < cost) {
        showToast(`資金が不足しています！（必要: ${formatMoney(cost)}）`);
        return;
    }
    state.gold -= cost;
    const nextLv = lv + 1;
    state.skillLevels[skillId] = nextLv;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderSkillsTab();
    showToast(`${sk.icon} 戦術「${sk.name}」を Lv.${nextLv} に強化しました`);
    saveGame(true);
}
// --- タブ: 鹵獲超兵器 ---
// コスト計算用のDPS。実ステータスはLv100以降ソフトキャップするが、
// 価格は「普段通り」1.18/Lvの成長を維持して上がり続ける。
function getEscortCostDpsAtLevel(bossId, level) {
    const base = ENEMY_TYPES[bossId];
    if (!base)
        return 0;
    const lv = Math.max(1, Math.floor(level) || 1);
    const lvMult = Math.pow(1.18, lv - 1);
    const netzachMult = getNetzachEscortMult();
    const malkuthMult = 1 + getMalkuthEscortBonus();
    const dmg = Math.floor((base.damage * 0.48 + 36) * lvMult * getPrestigeAtkMult() * netzachMult * malkuthMult);
    const cooldown = base.attr === 'AIR' ? 38 : base.attr === 'SEA' ? 55 : 46;
    return dmg * 60 / cooldown;
}
function getEscortCostHpAtLevel(bossId, level) {
    const base = ENEMY_TYPES[bossId];
    if (!base)
        return 0;
    const lv = Math.max(1, Math.floor(level) || 1);
    const lvMult = Math.pow(1.18, lv - 1);
    const netzachMult = getNetzachEscortMult();
    const malkuthMult = 1 + getMalkuthEscortBonus();
    return Math.floor((base.hp * 0.75 + 850) * lvMult * getPrestigeHpMult() * netzachMult * malkuthMult);
}
function getEscortUpgradeCost(bossId, lv) {
    if (!ENEMY_TYPES[bossId])
        return Infinity;
    const level = Math.max(1, Math.min(getEscortMaxLevel(), Math.floor(lv) || 1));
    if (level >= getEscortMaxLevel())
        return Infinity;
    const dpsGain = getEscortCostDpsAtLevel(bossId, level + 1) - getEscortCostDpsAtLevel(bossId, level);
    const hpGain = getEscortCostHpAtLevel(bossId, level + 1) - getEscortCostHpAtLevel(bossId, level);
    const gain = dpsGain + hpGain * ESCORT_HP_COST_WEIGHT;
    const cost = gain * UPGRADE_BASE_COST_PER_DPS * getUpgradeLevelCostMult(level) * getPrestigeCostMult() * (typeof getUpgradeCostCutMult === 'function' ? getUpgradeCostCutMult() : 1);
    if (!Number.isFinite(cost))
        return Infinity;
    return Math.max(60, Math.ceil(cost));
}
// ボスごとの「本来のステージ倍率」を求めるための対応表。
// 複数勢力に使い回されるボスは、より低い（本来の）通し番号を採用する。
let _bossSellTierCache = null;
function buildBossSellTierCache() {
    const cache = {};
    const RANK_STAGE = { mid: 5, n10: 10, n20: 20, final: 30 };
    FACTIONS.forEach(f => {
        const bosses = f.bosses || {};
        const maxStage = f.stageCount || 30;
        Object.keys(RANK_STAGE).forEach(rank => {
            const id = bosses[rank];
            if (!id)
                return;
            const stage = Math.min(RANK_STAGE[rank], maxStage);
            const n = getGlobalStageNumber(f, stage);
            if (!Number.isFinite(n))
                return;
            const cur = cache[id];
            if (!cur || n < cur.n)
                cache[id] = { n, stage, factionId: f.id };
        });
    });
    return cache;
}
// 売却額のスケール係数。ステージ倍率（指数的）の平方根にして、
// 深層でも tier 相応に上がるが、通常rewardほど爆発しないようにする。
function getBossSellStageFactor(bossId) {
    if (!_bossSellTierCache)
        _bossSellTierCache = buildBossSellTierCache();
    const info = _bossSellTierCache[bossId];
    if (!info || !Number.isFinite(info.n))
        return 1;
    // キャッシュした通し番号(info.n)から直接倍率を出す。
    // ダミー勢力({ id })で再計算すると FACTIONS の並び順に引きずられ、
    // 新規勢力（配列末尾）で n が約480に化けて売却額が約1e7倍に爆発する。
    const mult = Math.pow(GLOBAL_STAGE_STEP, info.n - 1);
    const safe = Number.isFinite(mult) ? Math.min(mult, MAX_STAGE_MULT) : MAX_STAGE_MULT;
    return Math.sqrt(safe);
}
function getEscortSellPrice(bossId) {
    const base = ENEMY_TYPES[bossId];
    const lv = state.escortLevels[bossId] || 1;
    const factor = getBossSellStageFactor(bossId);
    const price = (base ? base.reward : 100) * (1.2 + lv * 0.5) * factor;
    return Math.max(80, Math.round(price));
}
function renderEscortTab() {
    const grid = document.getElementById('escort-list-grid');
    const usageEl = document.getElementById('escort-slot-usage');
    if (usageEl)
        usageEl.textContent = `${state.equippedEscorts.length} / ${getMaxEscortSlots()}`;
    if (!grid)
        return;
    grid.innerHTML = '';
    const ownedIds = Array.from(new Set([...Object.keys(state.escortLevels), ...state.soldEscorts]));
    if (ownedIds.length === 0) {
        grid.innerHTML = `<div class="col-span-full bg-slate-800/70 border border-slate-700 rounded-lg p-6 text-center text-xs text-slate-400">
            まだ鹵獲した超兵器がありません。各ステージのボス（STAGE 5, 10, 15...）や天候ボスを撃破すると鹵獲機体として出撃編成できます！
        </div>`;
        return;
    }
    ownedIds.sort((a, b) => {
        const aSold = state.soldEscorts.includes(a) ? 2 : state.equippedEscorts.includes(a) ? 0 : 1;
        const bSold = state.soldEscorts.includes(b) ? 2 : state.equippedEscorts.includes(b) ? 0 : 1;
        return aSold - bSold;
    });
    ownedIds.forEach(bid => {
        const isSold = state.soldEscorts.includes(bid);
        const isEquipped = state.equippedEscorts.includes(bid);
        const stats = getEscortStats(bid);
        if (!stats)
            return;
        const heatUpgrade = isHeatMode() && stats.lv >= ESCORT_MAX_LEVEL;
        const levelCap = heatUpgrade ? ESCORT_HEAT_MAX_LEVEL : ESCORT_MAX_LEVEL;
        const isMax = stats.lv >= levelCap;
        const upgCost = isMax ? Infinity : (heatUpgrade ? getHeatUpgradeCost(stats.lv, ESCORT_MAX_LEVEL, 500, 1) : getEscortUpgradeCost(bid, stats.lv));
        // 「凸」によるレベルアップは元の上限（200）まで。熱とは別系統。
        const dupMaxed = stats.lv >= ESCORT_MAX_LEVEL;
        const sellPrice = getEscortSellPrice(bid);
        const nextStats = isMax ? stats : getEscortStatsAtLevel(bid, stats.lv + 1);
        const moduleLv = clampInt((state.escortModuleLevels || {})[bid], 0, ESCORT_MODULE_MAX_LEVEL, 0);
        const modulePct = Math.round(moduleLv * ESCORT_MODULE_PER_LEVEL * 100);
        const moduleMaxed = moduleLv >= ESCORT_MODULE_MAX_LEVEL;
        const moduleCount = toNonNegativeInt(state.escortEnhanceModules);
        const dupCount = Math.min(9, Math.max(0, Math.floor(Number((state.escortDuplicateCounts || {})[bid]) || 0)));
        const card = document.createElement('div');
        if (isSold) {
            card.className = 'bg-slate-900/80 border border-slate-700/80 rounded-lg p-2 flex items-center justify-between gap-2 opacity-75';
            card.innerHTML = `
                <div class="min-w-0">
                    <div class="text-[10px] text-amber-400 font-bold">🔒 売却済み・即時自動売却ロック中</div>
                    <div class="text-xs text-slate-300 font-bold truncate">${stats.name}</div>
                </div>
                <button onclick="unlockSoldEscort('${bid}')" class="bg-slate-700 hover:bg-slate-600 text-amber-200 px-2.5 py-1 rounded text-[11px] font-bold flex-shrink-0 transition">
                    🔓 ロック解除
                </button>
            `;
        }
        else {
            card.className = `bg-slate-800 border-2 ${isEquipped ? 'border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.3)]' : 'border-emerald-700/70'} rounded-lg p-3 flex flex-col justify-between gap-2`;
            card.innerHTML = `
                <div>
                    <div class="flex justify-between items-center">
                        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${isEquipped ? 'bg-cyan-900 text-cyan-200' : 'bg-emerald-950 text-emerald-300'}">
                            ${isEquipped ? `★ 出撃編成中（${stats.attr === 'AIR' ? '空域' : stats.attr === 'SEA' ? '海域' : '地上'}）` : '● 保有・待機中'}
                        </span>
                        <span class="text-xs tech-font text-amber-300 font-bold">Lv.${stats.lv}/${levelCap}${isMax ? ' MAX' : ''}</span>
                    </div>
                    <div class="relative mt-1.5 h-20 w-full bg-slate-950 rounded border ${isEquipped ? 'border-cyan-500/70' : 'border-slate-700'} overflow-hidden flex items-center justify-center">
                        <div class="hq-scanlines absolute inset-0 pointer-events-none opacity-40"></div>
                        <canvas id="escort-canvas-${bid}" width="220" height="80" class="w-full h-full block"></canvas>
                        <span class="absolute top-1 left-1.5 text-[9px] tech-font px-1.5 py-0.2 rounded bg-slate-900/90 border border-cyan-500/50 text-cyan-300">
                            ${stats.attr === 'LAND' ? '[陸] 地上強襲機' : stats.attr === 'SEA' ? '[海] 海域強襲艦' : '[空] 航空制圧機'}
                        </span>
                    </div>
                    <div class="text-xs sm:text-sm font-bold text-white mt-1.5 truncate">${stats.name}</div>
                    <div class="text-[11px] tech-font text-slate-300 mt-0.5 space-y-0.5">
                        <div>耐久(HP): ${isMax ? formatNumber(stats.maxHp) : deltaStatHTML(formatNumber(stats.maxHp), formatNumber(nextStats.maxHp), `+${(nextStats.maxHp - stats.maxHp).toLocaleString()}`, '#34d399')}</div>
                        <div>火力: ${isMax ? formatNumber(stats.damage) : deltaStatHTML(formatNumber(stats.damage), formatNumber(nextStats.damage), `+${(nextStats.damage - stats.damage).toLocaleString()}`, '#fbbf24')}</div>
                    </div>
                    <div class="escort-break mt-1">
                        <div class="escort-break-head">
                            <span class="escort-break-label">凸まで</span>
                            <span class="escort-break-count">${dupMaxed ? '上限' : `${dupCount}/10`}</span>
                        </div>
                        <div class="escort-pips" role="img"
                             aria-label="${dupMaxed ? '凸による強化は上限です' : `同型${dupCount}体。あと${10 - dupCount}体で1凸`}">
                            ${Array.from({ length: 10 }, (_, i) => `<span class="escort-pip${i < dupCount ? ' is-filled' : ''}"></span>`).join('')}
                        </div>
                        <div class="escort-break-note">${dupMaxed
                ? `Lv.${ESCORT_MAX_LEVEL} に到達済み（凸上限）`
                : `あと<b>${10 - dupCount}</b>体で Lv.${stats.lv + 1} へ 1凸`}</div>
                    </div>
                </div>
                <div class="rounded border border-purple-500/40 bg-purple-950/25 px-2 py-1.5 flex items-center justify-between gap-2">
                    <div class="min-w-0 text-[10px] tech-font">
                        <div class="text-purple-200 font-bold">🛠 強化モジュール Lv.${moduleLv}/${ESCORT_MODULE_MAX_LEVEL}</div>
                        <div class="text-purple-300/80">戦闘時 +${modulePct}% HP/攻撃</div>
                    </div>
                    <button onclick="enhanceEscortWithModule('${bid}')" class="flex-shrink-0 bg-purple-700 hover:bg-purple-600 text-white px-2.5 py-1 rounded text-[10px] font-bold transition disabled:opacity-30 disabled:pointer-events-none" ${moduleMaxed || moduleCount < 1 ? 'disabled' : ''}>
                        ${moduleMaxed ? 'MAX' : `強化 (所持 ${moduleCount})`}
                    </button>
                </div>
                <div class="grid grid-cols-3 gap-1.5 pt-1">
                    <button onclick="toggleEquipEscort('${bid}')" class="${isEquipped ? 'bg-slate-700 hover:bg-slate-600 text-slate-200' : 'bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-black'} py-1.5 rounded text-[11px] transition">
                        ${isEquipped ? '編成解除' : '出撃編成'}
                    </button>
                    ${isMax ? `
                    <button disabled class="bg-slate-900 text-slate-500 font-bold py-1.5 rounded text-[11px] tech-font cursor-not-allowed">
                        MAX Lv.${levelCap}
                    </button>` : `
                    <button onclick="upgradeEscort('${bid}')" class="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold py-1.5 rounded text-[11px] tech-font transition">
                        ${heatUpgrade ? '🔥 ' : ''}強化 ${Number.isFinite(upgCost) ? (heatUpgrade ? upgCost : formatMoney(upgCost)) : '不可'}
                    </button>`}
                    <button onclick="sellEscort('${bid}')" class="bg-red-900/80 hover:bg-red-800 text-red-200 border border-red-600/70 py-1.5 rounded text-[11px] tech-font transition">
                        売却 +${formatMoney(sellPrice)}
                    </button>
                </div>
            `;
        }
        grid.appendChild(card);
        if (!isSold) {
            const cv = document.getElementById(`escort-canvas-${bid}`);
            const bossTmpl = ENEMY_TYPES[bid];
            if (cv && bossTmpl) {
                const eCtx = cv.getContext('2d');
                const fPrefix = bid.split('_')[0];
                const ownerFaction = fPrefix === 'gwb'
                    ? (FACTIONS.find(f => f.id === 'gew_beacon') || FACTIONS[0])
                    : fPrefix === 'drk'
                        ? (FACTIONS.find(f => f.id === 'dark_abyss') || FACTIONS[0])
                        : (FACTIONS.find(f => f.id === fPrefix) || FACTIONS[0]);
                eCtx.save();
                eCtx.translate(cv.width * 0.5, cv.height * 0.54);
                const sc = Math.min(0.95, 28 / (bossTmpl.radius || 32));
                eCtx.scale(-sc, sc);
                drawEnemySprite(eCtx, bossTmpl, 0, 0, ownerFaction);
                eCtx.restore();
            }
        }
    });
}
function toggleEquipEscort(bossId) {
    const idx = state.equippedEscorts.indexOf(bossId);
    if (idx >= 0) {
        state.equippedEscorts.splice(idx, 1);
    }
    else {
        if (state.equippedEscorts.length >= getMaxEscortSlots()) {
            showToast(`同時出撃枠（最大${getMaxEscortSlots()}体）がいっぱいです！`);
            return;
        }
        state.equippedEscorts.push(bossId);
    }
    SoundEngine.playUI('click');
    updateHeaderUI();
    renderEscortTab();
    saveGame(true);
}
function upgradeEscort(bossId) {
    const lv = state.escortLevels[bossId] || 1;
    // 熱モード: 元の上限（200）を超える強化は「熱」で行う。
    if (isHeatMode() && lv >= ESCORT_MAX_LEVEL) {
        if (lv >= ESCORT_HEAT_MAX_LEVEL) {
            showToast(`鹵獲機は最大Lv.${ESCORT_HEAT_MAX_LEVEL}です`);
            return;
        }
        const heatCost = getHeatUpgradeCost(lv, ESCORT_MAX_LEVEL, 500, 1);
        if ((Number(state.heat) || 0) < heatCost) {
            showToast(`🔥 熱が不足しています（${heatCost}必要）`);
            return;
        }
        state.heat = Math.max(0, (Number(state.heat) || 0) - heatCost);
        state.escortLevels[bossId] = lv + 1;
        SoundEngine.playUI('upgrade');
        updateHeaderUI();
        renderEscortTab();
        showToast(`♻️ 鹵獲機を Lv.${lv + 1} に強化しました（🔥${heatCost}）`);
        saveGame(true);
        return;
    }
    if (lv >= ESCORT_MAX_LEVEL) {
        showToast(`鹵獲機は最大Lv.${ESCORT_MAX_LEVEL}です`);
        return;
    }
    const cost = getEscortUpgradeCost(bossId, lv);
    if (!Number.isFinite(cost)) {
        showToast('これ以上強化できません');
        return;
    }
    if (state.gold < cost) {
        showToast('資金が不足しています！');
        return;
    }
    state.gold -= cost;
    state.escortLevels[bossId] = lv + 1;
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderEscortTab();
    saveGame(true);
}
let pendingEscortSellId = null;
function sellEscort(bossId) {
    if (!state.escortLevels[bossId])
        return;
    const stats = getEscortStats(bossId);
    if (!stats)
        return;
    const modal = document.getElementById('escort-sell-confirm-modal');
    const body = document.getElementById('escort-sell-confirm-body');
    const execBtn = document.getElementById('escort-sell-confirm-execute');
    if (!modal || !body || !execBtn)
        return;
    pendingEscortSellId = bossId;
    const price = getEscortSellPrice(bossId);
    const equipped = state.equippedEscorts.includes(bossId);
    body.innerHTML = `
        <p>この鹵獲兵器を売却しますか？</p>
        <div class="bg-slate-800 border border-slate-700 rounded p-3 space-y-1 text-xs">
            <div class="text-white font-bold">🤖 ${stats.name}</div>
            <div class="text-slate-300">機体Lv: ${stats.lv}</div>
            <div class="text-amber-300 font-bold">売却額: +${formatMoney(price)}</div>
            ${equipped ? '<div class="text-cyan-300">編成からも外れます</div>' : ''}
        </div>
        <div class="bg-red-950/60 border border-red-700 rounded p-3 text-xs text-red-200 leading-relaxed">
            売却すると格納庫から失われ、再び鹵獲するまで使用できません。<br>
            売却後はロック解除するまで、討伐時に自動売却されます。
        </div>
    `;
    execBtn.textContent = `売却する (+${formatMoney(price)})`;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    SoundEngine.playUI('click');
}
function closeEscortSellConfirmModal() {
    pendingEscortSellId = null;
    const modal = document.getElementById('escort-sell-confirm-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
function executeSellEscort() {
    const bossId = pendingEscortSellId;
    if (!bossId)
        return;
    closeEscortSellConfirmModal();
    const price = getEscortSellPrice(bossId);
    addGold(price);
    state.equippedEscorts = state.equippedEscorts.filter(id => id !== bossId);
    delete state.escortLevels[bossId];
    if (state.escortDuplicateCounts)
        delete state.escortDuplicateCounts[bossId];
    if (!state.soldEscorts.includes(bossId)) {
        state.soldEscorts.push(bossId);
    }
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderEscortTab();
    showToast(`💰 鹵獲兵器を売却し +${formatMoney(price)} 獲得（ロック解除まで討伐時即売却）`);
    saveGame(true);
}
function unlockSoldEscort(bossId) {
    state.soldEscorts = state.soldEscorts.filter(id => id !== bossId);
    SoundEngine.playUI('click');
    renderEscortTab();
    showToast('🔓 即時自動売却ロックを解除しました！次回討伐時から再び鹵獲できます');
    saveGame(true);
}
// --- タブ: 世界（ビーコン作動イベント未発生時は「暗黒世界」タブそのものを生成しない） ---
function switchWorldSubTab(worldId) {
    if (worldId === 'dark' && !state.darkWorldUnlocked)
        return;
    state.currentWorldTab = worldId;
    renderWorldTab();
}
function renderWorldTab() {
    checkAndUnlockAntarcticBase(false);
    const subtabContainer = document.getElementById('world-subtab-container');
    const descEl = document.getElementById('world-subtab-desc');
    if (!state.darkWorldUnlocked) {
        state.currentWorldTab = 'real';
    }
    if (subtabContainer) {
        let buttonsHtml = `
            <button onclick="switchWorldSubTab('real')" class="${state.currentWorldTab === 'real'
            ? 'px-3.5 py-1.5 rounded text-xs font-black border-2 border-sky-400 bg-sky-950/90 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.25)] transition'
            : 'px-3.5 py-1.5 rounded text-xs font-black border border-slate-600 bg-slate-900 text-sky-300 hover:border-sky-400 transition'}">
                🌍 現実世界
            </button>
        `;
        if (state.darkWorldUnlocked) {
            buttonsHtml += `
                <button onclick="switchWorldSubTab('dark')" class="${state.currentWorldTab === 'dark'
                ? 'px-3.5 py-1.5 rounded text-xs font-black border-2 border-purple-400 bg-purple-950/90 text-purple-200 shadow-[0_0_12px_rgba(192,132,252,0.3)] transition'
                : 'px-3.5 py-1.5 rounded text-xs font-black border border-purple-500 bg-purple-950/80 text-purple-200 hover:border-purple-300 transition'}">
                    🌑 暗黒世界
                </button>
            `;
        }
        subtabContainer.innerHTML = buttonsHtml;
    }
    if (descEl) {
        if (state.currentWorldTab === 'dark') {
            descEl.textContent = 'ビーコン作動によって開かれた反転次元「暗黒世界」の戦線を選択できます。';
        }
        else {
            descEl.textContent = '現実世界の各勢力を突破し、永続チェックポイントとビーコンキー（レリック）を獲得せよ！';
        }
    }
    const grid = document.getElementById('faction-list-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    const visibleFactions = FACTIONS.filter(f => {
        if ((f.world || 'real') !== state.currentWorldTab)
            return false;
        if (f.secretUntilUnlocked && !state.unlockedFactions.includes(f.id))
            return false;
        return true;
    }).sort((a, b) => (Number.isFinite(a.campaignOrder) ? a.campaignOrder : 999) - (Number.isFinite(b.campaignOrder) ? b.campaignOrder : 999));
    visibleFactions.forEach(f => {
        const unlocked = state.unlockedFactions.includes(f.id);
        const cleared = state.clearedFactions.includes(f.id);
        const isCurrent = state.currentFactionId === f.id;
        const maxSt = state.maxReachedStages[f.id] || 1;
        const bKey = BEACON_KEYS.find(k => k.factionId === f.id);
        const card = document.createElement('div');
        card.className = `mobile-faction-card bg-slate-800 border-2 ${isCurrent ? 'border-amber-400' : unlocked ? 'border-slate-700' : 'border-slate-800 opacity-50'} rounded-lg p-3.5 flex flex-col justify-between gap-2.5`;
        card.innerHTML = `
            <div>
                <div class="flex justify-between items-center">
                    <span class="mobile-faction-title text-sm font-black text-white">${f.name}</span>
                    <span class="mobile-faction-status text-[10px] font-bold px-2 py-0.5 rounded ${cleared ? 'bg-emerald-900 text-emerald-200' : isCurrent ? 'bg-amber-900 text-amber-200' : unlocked ? 'bg-cyan-950 text-cyan-200 border border-cyan-700/60' : 'bg-slate-900 text-slate-400'}">
                        ${cleared ? '🚩 制圧済みCP' : isCurrent ? '⚔️ 交戦中' : unlocked ? '🚩 CP解放済み' : '未解放'}
                    </span>
                </div>
                <div class="mobile-faction-subtitle text-[10px] tech-font text-slate-400 mt-0.5">${f.subtitle}</div>
                <p class="world-faction-description text-xs text-slate-300 mt-1.5">${f.desc}</p>
                <details class="mobile-world-lore"><summary>戦線の説明</summary><p>${f.desc}</p></details>
                ${bKey ? `<div class="text-[10px] mt-1 ${state.beaconKeys[bKey.id] ? 'text-cyan-300 font-bold' : 'text-slate-400'}">🔑 制圧報酬レリック: ${bKey.name} ${state.beaconKeys[bKey.id] ? '（入手済）' : ''}</div>` : ''}
                <div class="mobile-faction-progress flex justify-between items-center text-[11px] tech-font mt-1.5">
                    <span class="text-amber-300">到達: STAGE ${maxSt}${f.isEndless ? '' : `/${f.stageCount}`}</span>
                    <span class="text-red-300">敵: HP×${Math.round(getGlobalStageMult(f, 1)).toLocaleString()} / 報酬×${Math.round(getGlobalRewardMult(f, 1)).toLocaleString()}</span>
                </div>
            </div>
            <div>
                ${unlocked
            ? `<button onclick="switchFaction('${f.id}')" class="mobile-faction-action w-full ${isCurrent ? 'bg-slate-700 text-amber-300' : 'bg-amber-600 hover:bg-amber-500 text-slate-950 font-black'} py-1.5 rounded text-xs transition">
                        ${isCurrent ? '現在この戦線に展開中' : 'この戦線へ転進する ▶'}
                    </button>`
            : `<div class="text-center text-[11px] text-slate-500 bg-slate-900 py-1.5 rounded">前の戦線を制圧すると解放</div>`}
            </div>
        `;
        grid.appendChild(card);
    });
}
function switchFaction(factionId, isAutoAdvance = false) {
    if (!state.unlockedFactions.includes(factionId))
        return;
    if (state.inWave) {
        state.inWave = false;
        enemies = [];
        projectiles = [];
        waveSpawnQueue = [];
        bossUltimateEffects = [];
    }
    state.factionStages[state.currentFactionId] = state.stage;
    state.currentFactionId = factionId;
    const f = getCurrentFaction();
    state.currentWorldTab = f.world || 'real';
    state.stage = state.factionStages[factionId] || 1;
    rollStageWeather(state.stage, factionId, false);
    triggerCutin({
        tag: f.world === 'dark'
            ? 'DARK WORLD SECTOR // 暗黒世界戦線突入'
            : factionId === 'corp' || factionId === 'gew'
                ? 'WORLD REGIME COLLAPSE // 新勢力出現'
                : factionId === 'ant'
                    ? 'SECRET FORTRESS LOCATED // 極秘拠点突入'
                    : 'FRONT SECTOR ENGAGED // 敵対勢力通信',
        title: f.name,
        sub: f.subtitle,
        speech: f.cutinQuote || `「アイン・ソフ・オウルを確認。これより迎撃体制に移行する！」`,
        themeColor: f.themeColor,
        isBoss: false,
        faction: f
    });
    showEnemyPreviewTemporarily();
    syncPlaybackControlsUI();
    updateHeaderUI();
    if (!isAutoAdvance) {
        switchTab('train');
    }
    else {
        renderCurrentTab();
    }
    saveGame(true);
}
// --- タブ: プレステージ（セフィロトの樹 デザイン＆10ノード配置） ---
// 欠片の供給は「今回の到達度」を平方根カーブで変換する。
//
// インクリメンタルゲームの定石:
//   MetaCurrency = k × (生涯進行度)^p    (p < 1、多くは 0.5)
// 線形だと進行度に比例して供給が膨らみ、周回を重ねるほど強化が簡単になり
// 難度が消えてしまう。平方根にすると、
//   - 浅い周回でも一定量はもらえる（取りこぼしがない）
//   - 深く潜るほど1点あたりの効率は下がる（インフレを抑える）
// という、長期運用に耐える曲線になる。
//
// 注意: clearedFactions は永続なので加算に含めない（連打で増殖するため）。
const PRESTIGE_SHARD_COEF = 1.6; // k: 進行度1あたりの基礎効率
const PRESTIGE_SHARD_EXP = 0.5; // p: 平方根
function calcPrestigeRawScore() {
    let score = 0;
    FACTIONS.forEach((f, idx) => {
        if (f.isTutorial)
            return;
        const reached = state.maxReachedStages[f.id] || 1;
        if (reached > 1)
            score += (reached - 1) * (1 + idx * 0.65);
    });
    return score;
}
// 転生回数による僅かな効率上昇（+1.5%/回、最大+45%）。
// 周回そのものへの報酬は残しつつ、主効果は平方根側で抑える。
function getPrestigeRerunMultiplier() {
    const count = Math.max(0, Math.min(30, Number(state.prestigeCount) || 0));
    return 1 + count * 0.015;
}
function calcPrestigeGainShards() {
    const score = calcPrestigeRawScore();
    if (score <= 0)
        return 0;
    const shards = PRESTIGE_SHARD_COEF * Math.pow(score, PRESTIGE_SHARD_EXP) * getPrestigeRerunMultiplier();
    return Math.floor(shards);
}
function selectSephirothTreeNode(nodeId) {
    state.selectedSephirothTreeNode = nodeId;
    renderPrestigeTab();
}
// 転生（プレステージ）の実行条件。
// 一度でも転生したら、以後は条件を問わずいつでも実行できる（永続解禁）。
// 未転生のうちだけ、到達戦線で解禁する。
//   例: 0〜1回目=アフリカ / 2〜3回目=イスラム / 4〜5回目=中華 …
// 転生条件の勢力（新キャンペーン順。最初の条件をアメリカ→アフリカに変更）。
const PRESTIGE_REQUIRE_FACTIONS = ['afn', 'isl', 'chn', 'rus', 'eu', 'atl', 'usa', 'ter', 'corp', 'gew', 'ant'];
function isPrestigeUnlocked() {
    return (Number(state.prestigeCount) || 0) > 0;
}
function getPrestigeRequirement() {
    const step = Math.max(0, Math.floor((Number(state.prestigeCount) || 0) / 2));
    const factionId = PRESTIGE_REQUIRE_FACTIONS[Math.min(step, PRESTIGE_REQUIRE_FACTIONS.length - 1)];
    const faction = FACTIONS.find(f => f.id === factionId);
    const requiredStage = faction ? faction.stageCount : 30;
    const everCleared = Array.isArray(state.clearedFactions) && state.clearedFactions.includes(factionId);
    const unlocked = isPrestigeUnlocked();
    return {
        factionId,
        factionName: faction ? faction.name : '対象戦線',
        requiredStage,
        reached: state.maxReachedStages[factionId] || 1,
        // 一度でも制圧していれば、その戦線の再制圧は不要。
        cleared: everCleared || unlocked,
        everCleared,
        // 転生済みなら条件自体が恒久解禁される。
        permanentlyUnlocked: unlocked
    };
}
function canPrestigeNow() {
    const req = getPrestigeRequirement();
    if (req.permanentlyUnlocked)
        return true;
    return req.cleared || req.reached >= req.requiredStage;
}
function renderPrestigeTab() {
    const countEl = document.getElementById('ui-prestige-count');
    const curEl = document.getElementById('prestige-current-shards');
    const gainEl = document.getElementById('prestige-gain-shards');
    const resumeEl = document.getElementById('prestige-resume-target');
    const btnEl = document.getElementById('btn-do-prestige');
    const gain = calcPrestigeGainShards();
    const req = getPrestigeRequirement();
    const canPrestige = canPrestigeNow();
    if (countEl)
        countEl.textContent = `転生回数: ${state.prestigeCount}回`;
    if (curEl)
        curEl.textContent = formatNumber(state.sephirothShards);
    if (gainEl)
        gainEl.textContent = `+${formatNumber(gain)}`;
    if (resumeEl)
        resumeEl.textContent = '国連防衛軍 STAGE 1';
    if (btnEl)
        btnEl.disabled = !canPrestige || gain <= 0;
    // 転生条件の表示。一度でも転生していれば永続解禁として扱う。
    const reqEl = document.getElementById('prestige-requirement');
    if (reqEl) {
        if (req.permanentlyUnlocked) {
            // 解禁後は条件を出さない。実行できないのは欠片0のときだけなので、
            // 「なぜ押せないか」を条件説明と混同させない。
            reqEl.textContent = gain > 0
                ? '転生解禁済み：いつでも実行できます'
                : '転生解禁済み（戦線を進めると獲得欠片が増えます）';
            reqEl.className = 'text-[10px] tech-font text-emerald-300';
        }
        else {
            const progress = req.everCleared
                ? '制圧済み・再制圧不要'
                : `到達 ST.${req.reached}/${req.requiredStage}`;
            if (canPrestige) {
                reqEl.textContent = `条件達成: ${req.factionName}（${progress}）`;
                reqEl.className = 'text-[10px] tech-font text-emerald-300';
            }
            else {
                // 未達のときだけ「大ボス突破」を要求として出す。
                reqEl.textContent = `次の条件: ${req.factionName} 大ボス突破（${progress}）`;
                reqEl.className = 'text-[10px] tech-font text-amber-300';
            }
        }
    }
    const speedStatusEl = document.getElementById('prestige-speed-status');
    if (speedStatusEl) {
        const maxSpeed = getAvailableSpeeds()[getAvailableSpeeds().length - 1];
        const nextLock = state.prestigeCount < 20 ? '（転生20回で10x解禁）' : state.prestigeCount < 50 ? '（転生50回で20x解禁）' : '（最大解放済み）';
        speedStatusEl.textContent = `最大 ${maxSpeed}x ${nextLock}`;
    }
    // 転生回数に応じた敵戦力と報酬の補正を可視化する
    const scaleEl = document.getElementById('prestige-scale-status');
    if (scaleEl) {
        const pr = getPrestigeEnemyScaling();
        scaleEl.textContent = `敵: HP×${pr.hpMult.toFixed(2)} / 攻撃×${pr.dmgMult.toFixed(2)} ・ 報酬×${pr.rewardMult.toFixed(2)}`;
    }
    const treeStage = document.getElementById('sephiroth-tree-stage');
    const inspector = document.getElementById('sephiroth-node-inspector');
    if (!treeStage || !inspector)
        return;
    const nodeMap = {};
    SEPHIROTH_TREE_NODES.forEach(n => { nodeMap[n.id] = n; });
    let linesSvg = `
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 w-full h-full pointer-events-none">
            <line x1="22" y1="20" x2="22" y2="72" stroke="rgba(148,163,184,0.12)" stroke-width="0.6" stroke-dasharray="1.5,1.5"/>
            <line x1="50" y1="8" x2="50" y2="94" stroke="rgba(251,191,36,0.15)" stroke-width="0.7" stroke-dasharray="1.5,1.5"/>
            <line x1="78" y1="20" x2="78" y2="72" stroke="rgba(148,163,184,0.12)" stroke-width="0.6" stroke-dasharray="1.5,1.5"/>
    `;
    SEPHIROTH_TREE_PATHS.forEach(([aId, bId]) => {
        const a = nodeMap[aId];
        const b = nodeMap[bId];
        if (!a || !b)
            return;
        const aLv = getTreeLv(aId);
        const bLv = getTreeLv(bId);
        const activePath = aLv > 0 && bLv > 0;
        const partialPath = aLv > 0 || bLv > 0;
        const strokeColor = activePath ? 'rgba(52, 211, 153, 0.72)' : partialPath ? 'rgba(251, 191, 36, 0.35)' : 'rgba(100, 116, 139, 0.28)';
        const strokeWidth = activePath ? '0.95' : '0.6';
        linesSvg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>`;
    });
    linesSvg += `</svg>`;
    const selectedId = nodeMap[state.selectedSephirothTreeNode] ? state.selectedSephirothTreeNode : 'tiphareth';
    state.selectedSephirothTreeNode = selectedId;
    let nodesHtml = '';
    SEPHIROTH_TREE_NODES.forEach(n => {
        const lv = getTreeLv(n.id);
        const isSelected = n.id === selectedId;
        const isMax = n.maxLevel && lv >= n.maxLevel;
        const cost = getPrestigeNodeCost(n, lv);
        const canAfford = !isMax && state.sephirothShards >= cost;
        nodesHtml += `
            <button onclick="selectSephirothTreeNode('${n.id}')"
                style="left: ${n.x}%; top: ${n.y}%; transform: translate(-50%, -50%); border-color: ${isSelected ? '#ffffff' : lv > 0 ? n.borderHex : '#475569'}; box-shadow: ${isSelected ? `0 0 18px ${n.color}` : lv > 0 ? `0 0 10px ${n.borderHex}66` : 'none'};"
                class="sephira-node-btn absolute w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-900/95 border-2 flex flex-col items-center justify-center p-1 cursor-pointer">
                <span class="text-[9px] sm:text-[10px] font-black leading-tight truncate max-w-full" style="color: ${n.color};">
                    ${n.sephirahName.split('（')[0]}
                </span>
                <span class="text-[10px] tech-font font-bold ${lv > 0 ? 'text-emerald-300' : 'text-slate-400'} leading-none mt-0.5">
                    Lv.${lv}${n.maxLevel ? `/${n.maxLevel}` : ''}
                </span>
                ${canAfford ? `<span class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border border-slate-950 animate-ping"></span>` : ''}
                ${canAfford ? `<span class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border border-slate-950"></span>` : ''}
            </button>
        `;
    });
    treeStage.innerHTML = linesSvg + nodesHtml;
    const sel = nodeMap[selectedId];
    const selLv = getTreeLv(sel.id);
    const selMax = sel.maxLevel && selLv >= sel.maxLevel;
    const selCost = getPrestigeNodeCost(sel, selLv);
    inspector.innerHTML = `
        <div class="space-y-2.5">
            <div class="flex items-center gap-3 border-b border-slate-700 pb-2.5">
                ${getSephirahPortraitSVG(sel.id, 'w-14 h-16')}
                <div class="min-w-0 flex-1">
                    <div class="text-[10px] tech-font tracking-wider font-bold" style="color: ${sel.color};">SEPHIRAH NODE // ${sel.sephirahName}</div>
                    <h4 class="text-sm sm:text-base font-black text-white truncate mt-0.5">${sel.title}</h4>
                    <div class="text-xs tech-font text-emerald-300 font-bold mt-0.5">
                        現在レベル: Lv.${selLv}${sel.maxLevel ? ` / MAX ${sel.maxLevel}` : ''}
                    </div>
                </div>
            </div>
            <p class="text-xs text-slate-300 leading-relaxed">${sel.desc}</p>
            <div class="bg-slate-950/90 border border-emerald-600/50 rounded-lg p-2.5 space-y-1.5">
                <div class="text-[10px] tech-font text-slate-400">現在の永続加護効果${selMax ? '' : ' → 次Lv'}</div>
                ${sel.bonusParts.map(part => `
                    <div class="text-[11px] tech-font flex items-center justify-between gap-2">
                        <span class="text-slate-400">${part.label}</span>
                        ${selMax
        ? `<span class="font-black" style="color:${sel.color};">${part.get(selLv)}</span>`
        : deltaStatHTML(part.get(selLv), part.get(selLv + 1), '', sel.color)}
                    </div>
                `).join('')}
                ${selMax ? `<div class="text-[10px] tech-font text-slate-500 pt-1 border-t border-slate-800">MAX LEVEL 到達済み</div>` : ''}
            </div>
        </div>
        <div class="space-y-1.5">
            <button onclick="buyPrestigeUpgrade('${sel.id}')" ${selMax ? 'disabled' : ''} class="w-full ${selMax ? 'bg-slate-900 text-slate-500' : 'bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black'} py-2.5 rounded-lg text-xs sm:text-sm tech-font shadow-lg border border-emerald-300/60 transition cursor-pointer">
                ${selMax ? 'MAX LEVEL 到達済み' : `🌳 欠片 ${selCost} 個を捧げて強化する`}
            </button>
            <div class="text-center text-[10px] text-slate-400">
                所持欠片: <span class="text-emerald-300 font-bold tech-font">${formatNumber(state.sephirothShards)}</span> 個（全10セフィラのノードを自由に選択可能）
            </div>
        </div>
    `;
}
function buyPrestigeUpgrade(id) {
    const u = SEPHIROTH_TREE_NODES.find(item => item.id === id);
    if (!u)
        return;
    const lv = getTreeLv(id);
    if (u.maxLevel && lv >= u.maxLevel)
        return;
    const cost = getPrestigeNodeCost(u, lv);
    if (state.sephirothShards < cost) {
        showToast('セフィロトの木の欠片が不足しています！');
        return;
    }
    state.sephirothShards -= cost;
    const prevMaxHp = state.maxHp;
    state.prestigeUpgrades[id] = lv + 1;
    const newMaxHp = calcMaxHp();
    if (newMaxHp !== prevMaxHp) {
        state.maxHp = newMaxHp;
        state.hp = Math.min(newMaxHp, state.hp + (newMaxHp - prevMaxHp));
    }
    SoundEngine.playUI('upgrade');
    updateHeaderUI();
    renderPrestigeTab();
    showToast(`🌳 ${u.sephirahName}「${u.title}」が Lv.${lv + 1} に昇華しました！`);
    saveGame(true);
}
function openPrestigeConfirmModal() {
    const gain = calcPrestigeGainShards();
    if (!canPrestigeNow()) {
        const req = getPrestigeRequirement();
        showToast(`転生には「${req.factionName}」の大ボス突破が必要です`);
        return;
    }
    if (gain <= 0) {
        showToast('新たに獲得できるセフィロトの木の欠片がありません。進行度を伸ばしてください。');
        return;
    }
    // モバイルの運転パネル（速度・転生ボタンのシート）が開いたままだと
    // 確認画面のフッターに重なり、実行ボタンが押しにくくなるので先に閉じる。
    if (typeof closeMobileCommandPanels === 'function')
        closeMobileCommandPanels();
    const modal = document.getElementById('prestige-confirm-modal');
    const body = document.getElementById('prestige-confirm-body');
    const execBtn = document.getElementById('prestige-confirm-execute');
    if (!modal || !body || !execBtn)
        return;
    body.innerHTML = `
        <p>現在の戦線進行をリセットし、新たな輪廻へと旅立ちます。</p>
        <div class="bg-emerald-950/70 border border-emerald-500 p-3 rounded text-center">
            <div class="text-xs text-emerald-200">今回獲得できる強化素材</div>
            <div class="text-xl font-black text-emerald-300 mt-0.5">🌳 セフィロトの木の欠片 +${formatNumber(gain)} 個</div>
        </div>
        <div class="bg-slate-800 p-3 rounded border border-slate-700 text-xs space-y-1">
            <div class="text-red-300 font-bold">【リセットされる項目】</div>
            <div>・所持資金、ステージ・勢力進行（<strong class="text-cyan-300">国連防衛軍 STAGE 1</strong>へ）</div>
            <div>・兵装の開発状態・レベル、セフィラの雇用状態・レベル、車体装甲レベル（装甲は資金で強化。下限は最大Lv20）</div>
            <div class="text-emerald-300 font-bold pt-1">【永続引き継ぎされる項目】</div>
            <div>・セフィロトの木の欠片、欠片による永続強化レベル（出撃枠含む）、ボス図鑑・鹵獲記録</div>
            <div>・解放済み戦線・ビーコンキー・収集品・暗黒世界</div>
            <div class="text-cyan-300">・国連警察は制圧済み扱い（STAGE 1〜10をスキップ）</div>
        </div>
        <div class="text-[11px] text-amber-300/90">※欠片は「まだ欠片化していない進行度」の分だけ付与されます。同じ進行度から重複して獲得することはできません。</div>
    `;
    execBtn.textContent = `🌳 転生を実行する (+${formatNumber(gain)} 個)`;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}
function closePrestigeConfirmModal() {
    const modal = document.getElementById('prestige-confirm-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
function executePrestige() {
    const gain = calcPrestigeGainShards();
    closePrestigeConfirmModal();
    if (!canPrestigeNow() || gain <= 0)
        return;
    // 再開地点は常に国連防衛軍 STAGE 1（国連警察は制圧済み扱いでスキップ）
    const resumeFactionId = 'un';
    if (!state.unlockedFactions.includes('un'))
        state.unlockedFactions.push('un');
    if (!state.clearedFactions.includes('pol'))
        state.clearedFactions.push('pol');
    state.sephirothShards += gain;
    state.prestigeCount += 1;
    // 転生条件の判定用に「今回の周回の制圧記録」をリセットする。
    // 累積の clearedFactions は図鑑・解放状態のため保持する。
    state.runClearedFactions = ['pol'];
    state.currentFactionId = resumeFactionId;
    state.factionStages = { pol: 1, un: 1, usa: 1, chn: 1, isl: 1, rus: 1, eu: 1, ter: 1, corp: 1, gew: 1, ant: 1, saf: 1, endless: 1, gew_beacon: 1, dark_abyss: 1, dark_endless: 1, atl: 1, seh: 1, afn: 1, dpf: 1, ohw: 1, nsw: 1, nor: 1, inca: 1, gbr: 1, qlpo: 1, ssu: 1, sibr: 1, spr: 1, egy: 1, mrb: 1, cpla: 1, kug: 1, xnh: 1, roc: 1, xng: 1 };
    state.maxReachedStages = { pol: 10, un: 1, usa: 1, chn: 1, isl: 1, rus: 1, eu: 1, ter: 1, corp: 1, gew: 1, ant: 1, saf: 1, endless: 1, gew_beacon: 1, dark_abyss: 1, dark_endless: 1, atl: 1, seh: 1, afn: 1, dpf: 1, ohw: 1, nsw: 1, nor: 1, inca: 1, gbr: 1, qlpo: 1, ssu: 1, sibr: 1, spr: 1, egy: 1, mrb: 1, cpla: 1, kug: 1, xnh: 1, roc: 1, xng: 1 };
    state.stage = 1;
    rollStageWeather(1, resumeFactionId, false);
    const fIndex = Math.max(0, FACTIONS.findIndex(f => f.id === resumeFactionId));
    state.gold = 300 + state.prestigeCount * 150 + fIndex * 250;
    // 転生直後の装甲下限はごく控えめに（1/転生・最大20）。
    // 装甲は資金を稼いで強化する前提なので、ここでは装甲1の即死だけを避ける。
    state.armorLevel = Math.min(20, Math.max(1, Math.floor(state.prestigeCount)));
    state.maxHp = calcMaxHp();
    state.hp = state.maxHp;
    state.inWave = false;
    enemies = [];
    projectiles = [];
    waveSpawnQueue = [];
    bossUltimateEffects = [];
    state.unlockedWeapons = ['railgun_tiphareth', 'mg_vulcan', 'aa_flak'];
    state.weaponLevels = {
        railgun_tiphareth: 1, mg_vulcan: 1, aa_flak: 1,
        torpedo_launcher: 1, howitzer_heavy: 1, missile_malkuth: 1, laser_kether: 1
    };
    // 武装の実体は転生で失わない（レベルだけ初期化する）。
    // ガチャで引いた個体を消すと、編成が空になって進行不能になる。
    (state.weaponInstances || []).forEach(inst => {
        if (!inst)
            return;
        inst.level = 1;
        inst.unlockedMaxLevel = Math.min(getWeaponInstanceMaxLevel(inst), getRarityData(inst.weaponId, inst.rarity).maxLevel);
    });
    // セフィラの解放（雇用）は転生で失わない。レベルだけ初期化する。
    // 解放条件は到達ステージ基準なので、maxReachedStages を初期化した後でも
    // ここで明示的に引き継がないと、また条件を満たすまで使えなくなる。
    const keptSephiroth = Array.isArray(state.hiredSephiroth) ? state.hiredSephiroth.slice() : ['tiphareth'];
    if (!keptSephiroth.includes('tiphareth'))
        keptSephiroth.push('tiphareth');
    state.hiredSephiroth = keptSephiroth;
    state.sephirahLevels = {
        tiphareth: 1, geburah: 1, netzach: 1, chokmah: 1, hod: 1,
        binah: 1, yesod: 1, chesed: 1, malkuth: 1, kether: 1
    };
    // 収集アイテム「第二ソ連邦英雄」: 転生時、解放済みセフィラのLvを加算。
    const sephBoost = (typeof getCollectibleBonus === 'function') ? Math.floor(getCollectibleBonus('prestigeSeph')) : 0;
    if (sephBoost > 0) {
        state.hiredSephiroth.forEach(id => { state.sephirahLevels[id] = (state.sephirahLevels[id] || 1) + sephBoost; });
    }
    // 新規勢力のステージ記録も初期化（未定義だと表示・周回で不整合になる）。
    FACTIONS.forEach(f => {
        if (!(f.id in state.factionStages))
            state.factionStages[f.id] = 1;
        if (!(f.id in state.maxReachedStages))
            state.maxReachedStages[f.id] = 1;
    });
    state.skillLevels = { salvo: 1, overdrive: 1, goldrush: 1, shield: 1 };
    initCars();
    const resumeFaction = getCurrentFaction();
    SoundEngine.playStageClear();
    showEnemyPreviewTemporarily();
    syncPlaybackControlsUI();
    updateHeaderUI();
    renderPrestigeTab();
    showToast(`🌳 プレステージ完了！欠片 +${gain} 個獲得 ＆ チェックポイント「${resumeFaction.name} STAGE 1」から再開！`);
    // 転生直後は獲得欠片0で止まる人が多いので、その時点の状態を送っておく。
    if (typeof sendPlayerReport === 'function')
        sendPlayerReport({ silent: true });
    saveGame(true);
}
// --- 統合タブ: 図鑑 ---
function switchDexSubTab(subTab) {
    state.dexSubTab = subTab;
    renderDexTab();
}
// 未解放の秘匿勢力のボスID集合。図鑑などに一切の痕跡を残さないために使う。
function getHiddenSecretBossIds() {
    const hidden = new Set();
    FACTIONS.forEach(f => {
        if (!f.secretUntilUnlocked)
            return;
        if (state.unlockedFactions.includes(f.id))
            return;
        if (!f.bosses)
            return;
        ['mid', 'n10', 'n20', 'final'].forEach(rank => {
            if (f.bosses[rank])
                hidden.add(f.bosses[rank]);
        });
    });
    return hidden;
}
function getVisibleBossIdsForDex() {
    const hiddenSecret = getHiddenSecretBossIds();
    return Object.keys(ENEMY_TYPES).filter(k => {
        if (!ENEMY_TYPES[k].isBoss)
            return false;
        if (hiddenSecret.has(k))
            return false;
        if (k.startsWith('ant_') && !state.unlockedFactions.includes('ant'))
            return false;
        if (k.startsWith('saf_') && !state.unlockedFactions.includes('saf'))
            return false;
        if ((k.startsWith('gwb_') || k.startsWith('drk_')) && !state.darkWorldUnlocked)
            return false;
        return true;
    });
}
function renderDexTab() {
    const visibleBossIds = getVisibleBossIdsForDex();
    const seenBossCount = visibleBossIds.filter(id => state.bossRecords[id] && state.bossRecords[id].seen).length;
    const ownedKeyCount = BEACON_KEYS.filter(k => !!state.beaconKeys[k.id]).length;
    const hiddenSecretBossIds = getHiddenSecretBossIds();
    const visibleCollectibles = COLLECTIBLES.filter(c => !(c.sourceType === 'boss' && hiddenSecretBossIds.has(c.bossId)));
    const ownedColCount = visibleCollectibles.filter(c => (state.relics[c.id] || 0) > 0).length;
    const bossCountEl = document.getElementById('dex-boss-count');
    const relicCountEl = document.getElementById('dex-relic-count');
    const colCountEl = document.getElementById('dex-collectible-count');
    if (bossCountEl)
        bossCountEl.textContent = `${seenBossCount}/${visibleBossIds.length}`;
    if (relicCountEl)
        relicCountEl.textContent = `${ownedKeyCount}/${BEACON_KEYS.length}`;
    if (colCountEl)
        colCountEl.textContent = `${ownedColCount}/${visibleCollectibles.length}`;
    const btnBoss = document.getElementById('subtab-btn-boss');
    const btnRelic = document.getElementById('subtab-btn-relic');
    const btnCol = document.getElementById('subtab-btn-collectible');
    const viewBoss = document.getElementById('dex-subview-boss');
    const viewRelic = document.getElementById('dex-subview-relic');
    const viewCol = document.getElementById('dex-subview-collectible');
    const descEl = document.getElementById('dex-header-desc');
    [viewBoss, viewRelic, viewCol].forEach(v => {
        if (v) {
            v.classList.add('hidden');
            v.classList.remove('flex');
        }
    });
    if (btnBoss)
        btnBoss.className = 'px-3 py-1.5 rounded text-xs font-black border border-slate-600 bg-slate-900 text-red-300 hover:border-red-400 transition';
    if (btnRelic)
        btnRelic.className = 'px-3 py-1.5 rounded text-xs font-black border border-slate-600 bg-slate-900 text-cyan-300 hover:border-cyan-400 transition';
    if (btnCol)
        btnCol.className = 'px-3 py-1.5 rounded text-xs font-black border border-slate-600 bg-slate-900 text-amber-300 hover:border-amber-400 transition';
    if (state.dexSubTab === 'relic') {
        if (btnRelic)
            btnRelic.className = 'px-3 py-1.5 rounded text-xs font-black border-2 border-cyan-400 bg-cyan-950/80 text-cyan-200 transition';
        if (viewRelic) {
            viewRelic.classList.remove('hidden');
            viewRelic.classList.add('flex');
        }
        if (descEl)
            descEl.textContent = '各勢力の最終ステージ制圧で獲得できる「○○のビーコンキー」一覧です（バフ効果なし）。';
        renderBeaconKeyGrid();
    }
    else if (state.dexSubTab === 'collectible') {
        if (btnCol)
            btnCol.className = 'px-3 py-1.5 rounded text-xs font-black border-2 border-amber-400 bg-amber-950/80 text-amber-200 transition';
        if (viewCol) {
            viewCol.classList.remove('hidden');
            viewCol.classList.add('flex');
        }
        if (descEl)
            descEl.textContent = '大ボス3%ドロップ品および天候ボス撃破で得られる気象バフ収集品です。';
        renderCollectiblesGrid();
    }
    else {
        if (btnBoss)
            btnBoss.className = 'px-3 py-1.5 rounded text-xs font-black border-2 border-red-400 bg-red-950/80 text-red-200 transition';
        if (viewBoss) {
            viewBoss.classList.remove('hidden');
            viewBoss.classList.add('flex');
        }
        if (descEl)
            descEl.textContent = '戦場で遭遇・撃破した各勢力のボスおよび天候特殊ボスの機体データを閲覧できます。';
        renderBossDexGrid();
    }
}
function toggleSkipSeenBossCutscene() {
    state.skipSeenBossCutscene = !state.skipSeenBossCutscene;
    renderBossCutsceneToggles();
    showToast(state.skipSeenBossCutscene
        ? '🎬 遭遇済みボスの登場演出をカットします'
        : '🎬 ボスの登場演出を毎回表示します');
    saveGame(true);
}
function toggleMuteBossCutscene() {
    state.muteBossCutscene = !state.muteBossCutscene;
    renderBossCutsceneToggles();
    showToast(state.muteBossCutscene ? '🔇 ボス演出のSEをミュートしました' : '🔊 ボス演出のSEをONにしました');
    saveGame(true);
}
function renderBossCutsceneToggles() {
    const skipBtn = document.getElementById('dex-toggle-skip-seen');
    if (skipBtn) {
        const on = !!state.skipSeenBossCutscene;
        skipBtn.textContent = `遭遇済み演出: ${on ? 'カット' : 'OFF'}`;
        skipBtn.className = on
            ? 'px-2.5 py-1 rounded text-[11px] font-bold border-2 border-emerald-400 bg-emerald-950/80 text-emerald-200 transition'
            : 'px-2.5 py-1 rounded text-[11px] font-bold border border-slate-600 bg-slate-900 text-slate-300 hover:border-slate-400 transition';
    }
    const muteBtn = document.getElementById('dex-toggle-mute-boss');
    if (muteBtn) {
        const muted = !!state.muteBossCutscene;
        muteBtn.textContent = `演出SE: ${muted ? 'ミュート' : 'ON'}`;
        muteBtn.className = muted
            ? 'px-2.5 py-1 rounded text-[11px] font-bold border-2 border-amber-400 bg-amber-950/80 text-amber-200 transition'
            : 'px-2.5 py-1 rounded text-[11px] font-bold border border-slate-600 bg-slate-900 text-slate-300 hover:border-slate-400 transition';
    }
}
function renderBossDexGrid() {
    renderBossCutsceneToggles();
    const visibleBossIds = getVisibleBossIdsForDex();
    const filterBar = document.getElementById('bossdex-filter-bar');
    if (filterBar) {
        const filters = [
            { id: 'all', name: '全勢力・天候' },
            { id: 'wboss', name: '🌦️ 天候特殊ボス' },
            ...FACTIONS.filter(f => !f.isEndless && (!f.secretUntilUnlocked || state.unlockedFactions.includes(f.id))).map(f => ({
                id: f.id === 'gew_beacon' ? 'gwb' : f.id === 'dark_abyss' ? 'drk' : f.id,
                name: f.name
            }))
        ];
        filterBar.innerHTML = filters.map(fl => `
            <button onclick="setBossDexFilter('${fl.id}')" class="px-2.5 py-1 rounded text-[11px] font-bold transition ${state.bossDexFilter === fl.id ? 'bg-amber-600 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}">
                ${fl.name}
            </button>
        `).join('');
    }
    const grid = document.getElementById('bossdex-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    const filtered = visibleBossIds.filter(id => state.bossDexFilter === 'all' || id.startsWith(state.bossDexFilter + '_'));
    filtered.forEach(bid => {
        const tmpl = ENEMY_TYPES[bid];
        const rec = state.bossRecords[bid] || { seen: false, defeated: 0 };
        const lore = BOSS_LORE[bid] || { rank: 'BOSS', lore: '詳細データ解析中' };
        const ult = GRAND_BOSS_ULTIMATES[bid];
        const fPrefix = bid.split('_')[0];
        const ownerFaction = fPrefix === 'wboss'
            ? { name: '気象異常領域', skyTop: '#0f172a', skyBottom: '#1e1b4b' }
            : fPrefix === 'gwb'
                ? (FACTIONS.find(f => f.id === 'gew_beacon') || FACTIONS[0])
                : fPrefix === 'drk'
                    ? (FACTIONS.find(f => f.id === 'dark_abyss') || FACTIONS[0])
                    : (FACTIONS.find(f => f.id === fPrefix) || FACTIONS[0]);
        const card = document.createElement('div');
        card.className = `bg-slate-800 border ${rec.seen ? (tmpl.isGrandBoss ? 'border-amber-400' : tmpl.isWeatherBoss ? 'border-purple-500/80' : 'border-red-600/70') : 'border-slate-700'} rounded-lg p-3 flex flex-col justify-between gap-2`;
        card.innerHTML = `
            <div>
                <div class="flex justify-between items-center text-[10px] tech-font">
                    <span class="${tmpl.isGrandBoss ? 'text-red-300' : tmpl.isWeatherBoss ? 'text-purple-300' : 'text-amber-400'} font-bold">${ownerFaction.name} // ${lore.rank}</span>
                    <span class="text-slate-400">撃破: ${rec.defeated || 0}</span>
                </div>
                <div class="relative mt-1.5 h-24 w-full bg-slate-950 rounded border border-slate-700 overflow-hidden flex items-center justify-center">
                    <div class="hq-scanlines absolute inset-0 pointer-events-none opacity-45"></div>
                    <canvas id="dex-canvas-${bid}" width="220" height="96" class="w-full h-full block"></canvas>
                    ${!rec.seen ? '<span class="absolute text-[10px] tech-font text-slate-500 bg-slate-950/80 px-2 py-0.5 rounded">[ NO SIGNAL ]</span>' : ''}
                </div>
                <div class="text-xs font-bold text-white mt-1.5">${rec.seen ? tmpl.name.replace(/【.*?】/, '') : '？？？ 未遭遇超兵器'}</div>
                ${rec.seen && ult ? `<div class="text-[10px] text-amber-300 font-bold mt-0.5">⚡ 必殺技: ${ult.name}</div>` : ''}
                ${rec.seen && BOSS_TRAITS[bid] ? `<div class="text-[10px] text-cyan-300 font-bold mt-0.5">🔰 固有特性: ${BOSS_TRAITS[bid].name}</div>` : ''}
                ${rec.seen && BOSS_TRAITS[bid] ? `<div class="text-[10px] text-slate-400 mt-0.5">${BOSS_TRAITS[bid].desc}</div>` : ''}
                <p class="text-[11px] text-slate-400 mt-1 line-clamp-3">${rec.seen ? lore.lore : '該当戦線または対応天候へ出撃し、目標と交戦することで機体データが記録されます。'}</p>
            </div>
            <div class="text-[10px] tech-font text-slate-300 border-t border-slate-700/80 pt-1 flex justify-between">
                <span>属性: ${tmpl.attr}</span>
                <span>基準HP: ${rec.seen ? formatNumber(tmpl.hp) : '???'}</span>
            </div>
        `;
        grid.appendChild(card);
        const cv = document.getElementById(`dex-canvas-${bid}`);
        if (cv) {
            const dCtx = cv.getContext('2d');
            dCtx.save();
            dCtx.translate(cv.width * 0.5, cv.height * 0.54);
            const sc = Math.min(1.05, 34 / (tmpl.radius || 32));
            dCtx.scale(sc, sc);
            if (!rec.seen)
                dCtx.filter = 'brightness(0.18)';
            drawEnemySprite(dCtx, tmpl, 0, 0, ownerFaction);
            dCtx.restore();
        }
    });
}
function setBossDexFilter(fId) {
    state.bossDexFilter = fId;
    renderBossDexGrid();
}
function renderBeaconKeyGrid() {
    const grid = document.getElementById('relicdex-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    BEACON_KEYS.forEach(k => {
        const owned = !!state.beaconKeys[k.id];
        const fObj = FACTIONS.find(f => f.id === k.factionId);
        const card = document.createElement('div');
        card.className = `bg-slate-800 border-2 ${owned ? 'border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.25)]' : 'border-slate-700 opacity-65'} rounded-lg p-3 flex flex-col justify-between gap-2`;
        card.innerHTML = `
            <div>
                <div class="flex justify-between items-center">
                    <span class="text-xl">${k.icon}</span>
                    <span class="text-[10px] tech-font font-bold px-2 py-0.5 rounded ${owned ? 'bg-cyan-950 text-cyan-200 border border-cyan-500/50' : 'bg-slate-900 text-slate-500'}">
                        ${owned ? 'OBTAINED // 所持済' : '未入手'}
                    </span>
                </div>
                <div class="text-xs sm:text-sm font-bold text-white mt-1.5">${k.name}</div>
                <div class="text-[10px] text-amber-300 mt-0.5">入手条件: ${fObj ? fObj.name : ''} STAGE 30 制圧</div>
                <p class="text-[11px] text-slate-400 mt-1.5">${k.lore}</p>
            </div>
        `;
        grid.appendChild(card);
    });
}
function renderCollectiblesGrid() {
    const grid = document.getElementById('collectible-grid');
    if (!grid)
        return;
    grid.innerHTML = '';
    const hiddenSecretBossIds = getHiddenSecretBossIds();
    COLLECTIBLES.forEach(c => {
        // 未解放の秘匿勢力の収集品は一覧に出さない（名前・効果・lore含め痕跡なし）。
        if (c.sourceType === 'boss' && hiddenSecretBossIds.has(c.bossId))
            return;
        const lv = state.relics[c.id] || 0;
        const isWeatherItem = c.sourceType === 'weather';
        const wObj = isWeatherItem ? WEATHERS[c.weatherKey] : null;
        const bossObj = ENEMY_TYPES[c.bossId];
        const card = document.createElement('div');
        card.className = `bg-slate-800 border-2 ${lv > 0 ? (isWeatherItem ? 'border-purple-400' : 'border-amber-400') : 'border-slate-700 opacity-65'} rounded-lg p-3 flex flex-col justify-between gap-2`;
        card.innerHTML = `
            <div>
                <div class="flex justify-between items-center">
                    <span class="text-xl">${c.icon}</span>
                    <span class="text-xs tech-font font-bold ${lv > 0 ? (isWeatherItem ? 'text-purple-300' : 'text-amber-300') : 'text-slate-500'}">${lv > 0 ? `Lv.${lv}` : '未所持'}</span>
                </div>
                <div class="text-xs sm:text-sm font-bold text-white mt-1">${lv > 0 ? c.name : '？？？ 未解析収集品'}</div>
                <div class="text-[10px] ${isWeatherItem ? 'text-purple-300' : 'text-slate-400'} mt-0.5">
                    ${isWeatherItem
            ? `入手: ${wObj ? wObj.icon + wObj.name : ''}時 天候ボス撃破`
            : `入手: ${bossObj ? bossObj.name.replace(/【.*?】/, '') : ''} (3%ドロップ)`}
                </div>
                <div class="text-[11px] text-emerald-300 font-bold mt-1">${c.effectText(Math.max(1, lv))}</div>
                <p class="text-[11px] text-slate-400 mt-1">${c.lore}</p>
            </div>
        `;
        grid.appendChild(card);
    });
}
// --- モーダル制御（ステージ選択・セーブ管理） ---
function openStageSelectModal() {
    const modal = document.getElementById('stage-select-modal');
    const grid = document.getElementById('stage-select-grid');
    const title = document.getElementById('stage-select-title');
    if (!modal || !grid)
        return;
    const faction = getCurrentFaction();
    const maxReached = state.maxReachedStages[faction.id] || 1;
    const totalShow = faction.isEndless ? Math.max(15, maxReached + 2) : faction.stageCount;
    if (title)
        title.textContent = `${faction.name} // ステージ選択`;
    grid.innerHTML = '';
    for (let s = 1; s <= totalShow; s++) {
        const unlocked = s <= maxReached;
        const isCurrent = s === state.stage;
        const isBoss = s % 5 === 0;
        const btn = document.createElement('button');
        btn.disabled = !unlocked || state.inWave;
        btn.onclick = () => {
            state.stage = s;
            state.factionStages[faction.id] = s;
            rollStageWeather(s, faction.id, true);
            showEnemyPreviewTemporarily();
            updateHeaderUI();
            closeStageSelectModal();
            saveGame(true);
        };
        btn.className = `py-2 px-1 rounded text-xs tech-font font-bold border transition ${isCurrent ? 'bg-amber-600 text-slate-950 border-amber-300'
            : unlocked ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-600'
                : 'bg-slate-950 text-slate-600 border-slate-800'}`;
        btn.innerHTML = `ST.${s}${isBoss ? '<div class="text-[8px] text-red-400">BOSS</div>' : ''}`;
        grid.appendChild(btn);
    }
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}
function closeStageSelectModal() {
    const modal = document.getElementById('stage-select-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
function openSaveManageModal() {
    const modal = document.getElementById('save-manage-modal');
    if (!modal)
        return;
    hideResetConfirm();
    updateSaveModalInfo();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}
function closeSaveManageModal() {
    const modal = document.getElementById('save-manage-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
function updateSaveModalInfo() {
    const el = document.getElementById('save-last-time');
    if (!el)
        return;
    try {
        const raw = localStorage.getItem(SAVE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            el.textContent = parsed.savedAt || '保存済み';
        }
        else {
            el.textContent = '未保存';
        }
    }
    catch (e) {
        el.textContent = '保存済み';
    }
}
function showResetConfirm() {
    const box = document.getElementById('reset-confirm-box');
    if (box)
        box.classList.remove('hidden');
}
function hideResetConfirm() {
    const box = document.getElementById('reset-confirm-box');
    if (box)
        box.classList.add('hidden');
}
// セーブデータを初期化する。進行は消えるが、一度読んだ機能説明は
// 引き続き既読として扱う（同じ説明を何度も見せない）。
// 説明まで完全にやり直したい場合に備え、既読の消去は別操作に分ける。
const TUTORIAL_SEEN_KEY = 'great_railway_republic_tutorial_seen_v1';
function loadTutorialSeenOutsideSave() {
    try {
        const raw = localStorage.getItem(TUTORIAL_SEEN_KEY);
        const list = raw ? JSON.parse(raw) : null;
        if (Array.isArray(list)) {
            if (!Array.isArray(state.tutorialSeen))
                state.tutorialSeen = [];
            list.forEach(id => {
                if (typeof id === 'string' && !state.tutorialSeen.includes(id)) {
                    state.tutorialSeen.push(id);
                }
            });
        }
    }
    catch (e) { }
}
function executeResetSaveData() {
    try {
        // 既読状態はセーブとは別の場所へ退避してからセーブを消す。
        localStorage.setItem(TUTORIAL_SEEN_KEY, JSON.stringify(Array.isArray(state.tutorialSeen) ? state.tutorialSeen : []));
        localStorage.removeItem(SAVE_STORAGE_KEY);
        localStorage.removeItem('ein_sof_aur_internal_affairs_save_v7');
        localStorage.removeItem('ein_sof_aur_bridge_link_v1');
        try {
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && k.indexOf('ein_sof_aur_internal_affairs_save') === 0)
                    localStorage.removeItem(k);
            }
        }
        catch (e2) { }
    }
    catch (e) { }
    location.reload();
}
// 機能説明を最初から見直したいとき用（進行データは消さない）。
// ==========================================
// セーブ・ロード＆メインゲームループ
// ==========================================
function saveGame(silent = false) {
    try {
        const payload = {
            savedAt: new Date().toLocaleString('ja-JP'),
            soundEnabled: SoundEngine.enabled,
            state: {
                ...state,
                inWave: false
            }
        };
        localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
        if (!silent) {
            showToast('💾 現在の作戦進行状況をセーブしました！');
        }
    }
    catch (e) { }
}
function manualSaveGame() {
    SoundEngine.init();
    SoundEngine.playUI('click');
    saveGame(false);
}
function loadGame() {
    try {
        const raw = localStorage.getItem(SAVE_STORAGE_KEY);
        if (!raw)
            return false;
        let parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object')
            return false;
        // 旧フラット形式セーブ（{...state, seEnabled, savedAt}）を新形式へ移行
        if (!parsed.state) {
            const legacy = { ...parsed };
            delete legacy.savedAt;
            delete legacy.seEnabled;
            parsed = {
                savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
                soundEnabled: typeof parsed.seEnabled === 'boolean' ? parsed.seEnabled : true,
                state: legacy,
                migratedFromFlat: true
            };
        }
        if (typeof parsed.soundEnabled === 'boolean') {
            SoundEngine.enabled = parsed.soundEnabled;
        }
        const saveHadInterior = !!(parsed.state && Object.prototype.hasOwnProperty.call(parsed.state, 'interior'));
        Object.assign(state, parsed.state);
        // 内政: 既存セーブは施設未建設でも従来どおり全機能を使えるよう救済する。
        if (!saveHadInterior) {
            const hasProgress = (Array.isArray(state.clearedFactions) && state.clearedFactions.length > 0)
                || (Number(state.prestigeCount) || 0) > 0
                || Object.values(state.maxReachedStages || {}).some(v => v > 1);
            state.interior = { features: {}, tutorialDone: false, grandfathered: hasProgress };
        }
        else if (!state.interior || typeof state.interior !== 'object') {
            state.interior = { features: {}, tutorialDone: false, grandfathered: false };
        }
        const hadAiTutorial = !!(parsed.state && Object.prototype.hasOwnProperty.call(parsed.state, 'aiTutorial'));
        if (!hadAiTutorial) {
            const hasProgress = (Array.isArray(state.clearedFactions) && state.clearedFactions.length > 0)
                || (Number(state.prestigeCount) || 0) > 0
                || Object.values(state.maxReachedStages || {}).some(v => v > 1)
                || !!state.darkWorldUnlocked;
            state.aiTutorial = hasProgress
                ? { step: 9999, done: true, started: true, flags: {} }
                : { step: 0, done: false, started: false, flags: {} };
        }
        state.inWave = false;
        if (!WEATHERS[state.weather])
            state.weather = 'cloudy';
        if (!Array.isArray(state.unlockedFactions))
            state.unlockedFactions = ['pol'];
        // チュートリアル既読状態（旧セーブには無いので初期化する）。
        if (!Array.isArray(state.tutorialSeen))
            state.tutorialSeen = [];
        if (!Array.isArray(state.clearedFactions))
            state.clearedFactions = [];
        if (!Array.isArray(state.runClearedFactions))
            state.runClearedFactions = [];
        if (!state.stageClearCounts || typeof state.stageClearCounts !== 'object')
            state.stageClearCounts = {};
        if (!state.factionStages || typeof state.factionStages !== 'object')
            state.factionStages = {};
        if (!state.maxReachedStages || typeof state.maxReachedStages !== 'object')
            state.maxReachedStages = {};
        if (!state.weaponLevels || typeof state.weaponLevels !== 'object')
            state.weaponLevels = {};
        Object.keys(state.weaponLevels).forEach(id => {
            const v = Number(state.weaponLevels[id]);
            state.weaponLevels[id] = Number.isFinite(v) && v >= 1 ? Math.min(WEAPON_MAX_LEVEL, Math.floor(v)) : 1;
        });
        if (!state.sephirahLevels || typeof state.sephirahLevels !== 'object')
            state.sephirahLevels = {};
        Object.keys(state.sephirahLevels).forEach(id => {
            const v = Number(state.sephirahLevels[id]);
            state.sephirahLevels[id] = Number.isFinite(v) && v >= 1 ? Math.min(getSephirahMaxLevel(), Math.floor(v)) : 1;
        });
        if (!state.bossRecords || typeof state.bossRecords !== 'object')
            state.bossRecords = {};
        if (typeof state.muteBossCutscene !== 'boolean')
            state.muteBossCutscene = false;
        if (typeof state.skipSeenBossCutscene !== 'boolean')
            state.skipSeenBossCutscene = false;
        if (!state.escortLevels || typeof state.escortLevels !== 'object')
            state.escortLevels = {};
        Object.keys(state.escortLevels).forEach(id => {
            const v = Number(state.escortLevels[id]);
            state.escortLevels[id] = Number.isFinite(v) && v >= 1 ? Math.min(getEscortMaxLevel(), Math.floor(v)) : 1;
        });
        if (!state.escortDuplicateCounts || typeof state.escortDuplicateCounts !== 'object')
            state.escortDuplicateCounts = {};
        Object.keys(state.escortDuplicateCounts).forEach(id => {
            if (!ENEMY_TYPES[id]) {
                delete state.escortDuplicateCounts[id];
                return;
            }
            const v = Number(state.escortDuplicateCounts[id]);
            state.escortDuplicateCounts[id] = Number.isFinite(v) && v >= 0 ? Math.min(9, Math.floor(v)) : 0;
        });
        if (!state.relics || typeof state.relics !== 'object')
            state.relics = {};
        if (!Array.isArray(state.unlockedWeapons))
            state.unlockedWeapons = ['railgun_tiphareth', 'mg_vulcan', 'aa_flak'];
        // 任務（Night Watch）の進行。旧セーブには無いので補完する。
        if (!state.nightWatch || typeof state.nightWatch !== 'object') {
            state.nightWatch = { clearedDays: [], rewardedFirst: [], log: [] };
        }
        ['clearedDays', 'rewardedFirst', 'log'].forEach(k => {
            if (!Array.isArray(state.nightWatch[k]))
                state.nightWatch[k] = [];
        });
        state.nightWatch.clearedDays = state.nightWatch.clearedDays
            .map(n => Math.floor(Number(n))).filter(n => n >= 1 && n <= 10);
        state.nightWatch.rewardedFirst = state.nightWatch.rewardedFirst
            .map(n => Math.floor(Number(n))).filter(n => n >= 1 && n <= 10);
        // 任務（AIN SOPH NET）の進行。旧セーブには無いので補完する。
        if (!state.ainSophNet || typeof state.ainSophNet !== 'object') {
            state.ainSophNet = { cleared: [], rewardedFirst: [], log: [] };
        }
        ['cleared', 'rewardedFirst', 'log'].forEach(k => {
            if (!Array.isArray(state.ainSophNet[k]))
                state.ainSophNet[k] = [];
        });
        if (!Array.isArray(state.hiredSephiroth))
            state.hiredSephiroth = ['tiphareth'];
        if (typeof state.gold !== 'number' || !isFinite(state.gold))
            state.gold = 300;
        state.gold = Math.max(0, clampFinite(state.gold, MAX_GOLD));
        if (typeof state.heat !== 'number' || !isFinite(state.heat) || state.heat < 0)
            state.heat = 0;
        if (typeof state.stage !== 'number' || state.stage < 1)
            state.stage = 1;
        if (typeof state.armorLevel !== 'number' || state.armorLevel < 1)
            state.armorLevel = 1;
        state.armorLevel = Math.min(ARMOR_MAX_LEVEL, Math.floor(state.armorLevel));
        if (typeof state.currentFactionId !== 'string')
            state.currentFactionId = 'pol';
        if (!['train', 'skills', 'escort', 'rd', 'staff', 'gacha', 'world', 'prestige', 'dex', 'missions'].includes(state.activeTab))
            state.activeTab = 'train';
        if (!state.prestigeUpgrades || typeof state.prestigeUpgrades !== 'object') {
            state.prestigeUpgrades = {
                kether: 0, chokmah: 0, binah: 0, chesed: 0, geburah: 0,
                tiphareth: 0, netzach: 0, hod: 0, yesod: 0, malkuth: 0
            };
        }
        else {
            if (state.prestigeUpgrades.atk && !state.prestigeUpgrades.geburah)
                state.prestigeUpgrades.geburah = state.prestigeUpgrades.atk;
            if (state.prestigeUpgrades.hp && !state.prestigeUpgrades.yesod)
                state.prestigeUpgrades.yesod = state.prestigeUpgrades.hp;
            if (state.prestigeUpgrades.gold && !state.prestigeUpgrades.chesed)
                state.prestigeUpgrades.chesed = state.prestigeUpgrades.gold;
            if (state.prestigeUpgrades.synergy && !state.prestigeUpgrades.tiphareth)
                state.prestigeUpgrades.tiphareth = state.prestigeUpgrades.synergy;
            if (state.prestigeUpgrades.escortSlots && !state.prestigeUpgrades.malkuth)
                state.prestigeUpgrades.malkuth = state.prestigeUpgrades.escortSlots;
            SEPHIROTH_TREE_NODES.forEach(n => {
                if (typeof state.prestigeUpgrades[n.id] !== 'number')
                    state.prestigeUpgrades[n.id] = 0;
                const cap = n.maxLevel || 50;
                if (state.prestigeUpgrades[n.id] > cap)
                    state.prestigeUpgrades[n.id] = cap;
            });
        }
        if (typeof state.prestigeCount !== 'number' || !isFinite(state.prestigeCount) || state.prestigeCount < 0) {
            state.prestigeCount = 0;
        }
        const allowedSpeeds = getAvailableSpeeds();
        if (!allowedSpeeds.includes(state.gameSpeed)) {
            const clamped = allowedSpeeds.filter(s => s <= (Number(state.gameSpeed) || 1)).pop();
            state.gameSpeed = clamped || allowedSpeeds[0];
        }
        ['corp', 'gew', 'ant', 'saf', 'gew_beacon', 'dark_abyss', 'dark_endless', 'atl', 'seh', 'afn', 'dpf', 'ohw', 'nsw', 'nor', 'inca', 'gbr', 'qlpo', 'ssu', 'sibr', 'spr', 'egy', 'mrb', 'cpla', 'kug', 'xnh', 'roc', 'xng'].forEach(fid => {
            if (!state.factionStages[fid])
                state.factionStages[fid] = 1;
            if (!state.maxReachedStages[fid])
                state.maxReachedStages[fid] = 1;
        });
        if (!state.beaconKeys || typeof state.beaconKeys !== 'object') {
            state.beaconKeys = {};
        }
        BEACON_KEYS.forEach(k => {
            if (state.clearedFactions.includes(k.factionId)) {
                state.beaconKeys[k.id] = true;
            }
        });
        checkAndUnlockAntarcticBase(false);
        if (typeof syncSecretFactionUnlocks === 'function')
            syncSecretFactionUnlocks(false);
        // キャンペーン順（campaignOrder）に沿って解放状態を復元する。
        const campaignOrderList = (typeof FACTION_CAMPAIGN_ORDER !== 'undefined')
            ? FACTION_CAMPAIGN_ORDER
            : FACTIONS.map(f => f.id);
        campaignOrderList.forEach((fid, idx) => {
            if (!state.clearedFactions.includes(fid))
                return;
            const nextId = campaignOrderList[idx + 1];
            if (nextId && !state.unlockedFactions.includes(nextId)) {
                state.unlockedFactions.push(nextId);
            }
        });
        // 南極基地クリアと同時に暗黒世界を開放。
        if (state.clearedFactions.includes('ant')) {
            state.darkWorldUnlocked = true;
            if (!state.unlockedFactions.includes('gew_beacon'))
                state.unlockedFactions.push('gew_beacon');
        }
        if (!state.skillLevels || typeof state.skillLevels !== 'object') {
            state.skillLevels = { salvo: 1, overdrive: 1, goldrush: 1, shield: 1 };
        }
        ['salvo', 'overdrive', 'goldrush', 'shield'].forEach(k => {
            const val = Number(state.skillLevels[k]);
            state.skillLevels[k] = Number.isFinite(val) && val >= 1 ? Math.min(TACTICAL_MAX_LEVEL, Math.floor(val)) : 1;
        });
        if (!TACTICAL_SKILLS.some(s => s.id === state.activeTactic))
            state.activeTactic = 'salvo';
        if (state.activeTab === 'faction')
            state.activeTab = 'world';
        if (state.activeTab === 'bossdex' || state.activeTab === 'relicdex') {
            state.dexSubTab = state.activeTab === 'relicdex' ? 'relic' : 'boss';
            state.activeTab = 'dex';
        }
        migrateCarsToCurrentLayout();
        if (!Array.isArray(state.soldEscorts))
            state.soldEscorts = [];
        if (!Array.isArray(state.equippedEscorts))
            state.equippedEscorts = [];
        if (typeof normalizeGachaState === 'function')
            normalizeGachaState();
        if (typeof syncManufacturerGachaUnlocks === 'function')
            syncManufacturerGachaUnlocks();
        state.maxHp = calcMaxHp();
        state.hp = Math.min(state.maxHp, Math.max(1, state.hp));
        if (typeof syncInteriorFromStorage === 'function')
            syncInteriorFromStorage();
        return true;
    }
    catch (e) {
        return false;
    }
}
// 旧セーブ（10両・1両1兵装／4両・種別ID保持）を
// 「4両 × 上部/側面 = uid参照」へ移行する。兵装を捨てない。
function migrateCarsToCurrentLayout() {
    if (!Array.isArray(state.reserveWeapons))
        state.reserveWeapons = [];
    if (!Array.isArray(state.reserveSephiroth))
        state.reserveSephiroth = [];
    // まず武装の実体を整える（旧セーブには weaponInstances が無い）。
    if (typeof ensureStarterWeaponInstances === 'function')
        ensureStarterWeaponInstances();
    if (!Array.isArray(state.cars) || state.cars.length === 0) {
        initCars();
        if (typeof equipStarterWeapons === 'function')
            equipStarterWeapons();
        return;
    }
    // 旧スロット値（種別ID文字列）を、所持している実体のuidへ解決する。
    const resolveUid = legacyValue => {
        if (legacyValue == null)
            return null;
        // 既に uid 参照になっている（数値）ならそのまま。
        if (typeof legacyValue === 'number')
            return legacyValue;
        const weaponId = String(legacyValue);
        if (!WEAPONS[weaponId])
            return null;
        if (isRailgunWeapon(weaponId))
            return null;
        let inst = getBestWeaponInstance(weaponId);
        if (!inst && typeof createWeaponInstance === 'function') {
            const rarity = STARTER_WEAPON_IDS.includes(weaponId) ? STARTER_WEAPON_RARITY : 'Common';
            inst = createWeaponInstance(weaponId, rarity, { plus: 0 });
            if (inst)
                state.weaponInstances.push(inst);
        }
        return inst ? inst.uid : null;
    };
    const isLegacyLayout = state.cars.some(car => car && ('weaponId' in car || 'sideWeaponId' in car));
    const wrongCarCount = state.cars.length !== CAR_COUNT;
    if (!isLegacyLayout && !wrongCarCount) {
        // 現行レイアウト。参照先が消えているスロットだけ掃除する。
        state.cars.forEach(car => {
            [CAR_SLOT_UPPER, CAR_SLOT_SIDE].forEach(slot => {
                const uid = getCarSlotWeaponUid(car, slot);
                if (uid && !getWeaponInstanceByUid(uid))
                    setCarSlotWeaponUid(car, slot, null);
            });
        });
        return;
    }
    const oldCars = state.cars;
    const nextCars = [];
    for (let i = 0; i < CAR_COUNT; i++)
        nextCars.push(createCar(i));
    // 1両目（機関車）は固定。旧セーブの値は使わない。
    oldCars.slice(1).forEach((old, idx) => {
        if (!old)
            return;
        const upperSrc = old.weaponId !== undefined ? old.weaponId : old.weaponUid;
        const sideSrc = old.sideWeaponId !== undefined ? old.sideWeaponId : old.sideWeaponUid;
        // 旧2,3両目 → 新2両目、旧4,5両目 → 新3両目、旧6,7両目 → 新4両目。
        const carIndex = Math.min(CAR_COUNT - 1, 1 + Math.floor(idx / 2));
        const target = nextCars[carIndex];
        if (!target)
            return;
        // 10両時代は1両1兵装なので、偶数番目を上部、奇数番目を側面へ振り分ける。
        const legacySingle = old.weaponId !== undefined && old.sideWeaponId === undefined;
        const entries = legacySingle
            ? [[idx % 2 === 0 ? CAR_SLOT_UPPER : CAR_SLOT_SIDE, upperSrc]]
            : [[CAR_SLOT_UPPER, upperSrc], [CAR_SLOT_SIDE, sideSrc]];
        entries.forEach(([slot, src]) => {
            const uid = resolveUid(src);
            if (!uid)
                return;
            if (!getCarSlotWeaponUid(target, slot)) {
                setCarSlotWeaponUid(target, slot, uid);
            }
            else if (!getCarSlotWeaponUid(target, CAR_SLOT_UPPER)) {
                setCarSlotWeaponUid(target, CAR_SLOT_UPPER, uid);
            }
            else if (!getCarSlotWeaponUid(target, CAR_SLOT_SIDE)) {
                setCarSlotWeaponUid(target, CAR_SLOT_SIDE, uid);
            }
        });
        // セフィラは兵装と同じ車両へ。埋まっていれば予備へ。
        if (old.sephirahId && old.sephirahId !== 'tiphareth') {
            if (!target.sephirahId)
                target.sephirahId = old.sephirahId;
            else
                state.reserveSephiroth.push(old.sephirahId);
        }
    });
    state.reserveSephiroth = [...new Set(state.reserveSephiroth)].filter(Boolean);
    state.cars = nextCars;
}
function gameLoop() {
    const steps = state.gameSpeed || 1;
    for (let s = 0; s < steps; s++) {
        updateSimulation();
    }
    updateHeaderUI();
    drawScene();
    requestAnimationFrame(gameLoop);
}
let mobileCommandDockMedia = null;
const mobileDockPlacements = [];
function initializeMobileCommandDock() {
    const locations = [
        ['mobile-battle-controls', 'mobile-battle-slot'],
        ['mobile-header-controls', 'mobile-header-slot']
    ];
    locations.forEach(([elementId, slotId]) => {
        const element = document.getElementById(elementId);
        const slot = document.getElementById(slotId);
        if (!element || !slot || !element.parentNode)
            return;
        const placeholder = document.createComment(`restore:${elementId}`);
        element.parentNode.insertBefore(placeholder, element);
        mobileDockPlacements.push({ element, slot, placeholder });
    });
    const moveForViewport = event => {
        const isMobile = typeof event === 'boolean' ? event : event.matches;
        mobileDockPlacements.forEach(({ element, slot, placeholder }) => {
            if (isMobile) {
                if (element.parentNode !== slot)
                    slot.appendChild(element);
            }
            else if (placeholder.parentNode && element.parentNode !== placeholder.parentNode) {
                placeholder.parentNode.insertBefore(element, placeholder.nextSibling);
            }
        });
    };
    mobileCommandDockMedia = window.matchMedia('(max-width: 639px)');
    moveForViewport(mobileCommandDockMedia.matches);
    mobileCommandDockMedia.addEventListener('change', event => {
        moveForViewport(event);
        syncChromeInset();
    });
    // ドック／レールの高さは中身（フォント読み込み等）で変わるので実測して反映する。
    syncChromeInset();
    if (typeof ResizeObserver === 'function') {
        const observer = new ResizeObserver(() => syncChromeInset());
        [document.querySelector('.mobile-command-dock'), document.querySelector('.mobile-tab-rail')]
            .filter(Boolean)
            .forEach(el => observer.observe(el));
    }
    window.addEventListener('resize', syncChromeInset);
    window.addEventListener('orientationchange', syncChromeInset);
}
// モバイルでは艦橋タブを常設レールへ複製する（元のDOMはデスクトップ用に残す）。
const MOBILE_TAB_RAIL = [
    ['train', '車両編成'],
    ['interior', '内政'],
    ['staff', '駅員'],
    ['rd', '研究開発'],
    ['warehouse', '保有武装'],
    ['skills', '戦術'],
    ['escort', '鹵獲'],
    ['gacha', 'ガチャ'],
    ['world', '世界'],
    ['prestige', 'プレステージ'],
    ['dex', '図鑑'],
    ['missions', '任務']
];
function buildMobileTabRail() {
    const slot = document.getElementById('mobile-tab-rail-slot');
    if (!slot || slot.dataset.built === '1')
        return;
    slot.dataset.built = '1';
    const rail = document.createElement('nav');
    rail.className = 'mobile-tab-rail';
    rail.setAttribute('aria-label', '艦橋タブ');
    MOBILE_TAB_RAIL.forEach(([tab, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mobile-tab-rail-button';
        button.dataset.railTab = tab;
        button.dataset.progressionTab = tab;
        button.setAttribute('aria-current', 'false');
        button.textContent = label;
        button.addEventListener('click', () => switchTab(tab));
        rail.appendChild(button);
    });
    slot.appendChild(rail);
}
function syncMobileTabRail(activeTab) {
    document.querySelectorAll('.mobile-tab-rail-button').forEach(button => {
        const isActive = button.dataset.railTab === activeTab;
        button.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
    const active = document.querySelector(`.mobile-tab-rail-button[data-rail-tab="${activeTab}"]`);
    if (active && typeof active.scrollIntoView === 'function') {
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
}
// 固定クローム（ドック＋タブライン）の実高を CSS 変数へ反映する。
// ここがずれるとコンテンツ末尾のボタンがクロームの下に隠れて押せなくなる。
function syncChromeInset() {
    const dock = document.querySelector('.mobile-command-dock');
    const rail = document.querySelector('.mobile-tab-rail');
    const root = document.documentElement;
    const isMobile = window.matchMedia('(max-width: 639px)').matches;
    if (!isMobile || !dock) {
        root.style.removeProperty('--chrome-inset');
        return;
    }
    const dockH = dock.getBoundingClientRect().height;
    const railH = rail ? rail.getBoundingClientRect().height : 0;
    root.style.setProperty('--chrome-inset', `${Math.ceil(dockH + railH)}px`);
}
function closeMobileCommandPanels() {
    document.querySelectorAll('.mobile-command-panel').forEach(panel => panel.classList.remove('is-open'));
    document.querySelectorAll('.mobile-dock-button[aria-expanded="true"]').forEach(button => button.setAttribute('aria-expanded', 'false'));
}
// ドック中央の主操作。戦闘中は進行状況、待機中は出撃として振る舞う。
function handleMobileLaunch() {
    closeMobileCommandPanels();
    if (state.inWave) {
        showToast(`STAGE ${state.stage} 進軍中 — ${Math.floor(getTotalMeters(getCurrentFaction(), state.stage, marchMeters)).toLocaleString()} m`);
        return;
    }
    startWave();
}
function syncMobileDockUI() {
    const labelEl = document.getElementById('mobile-launch-label');
    const subEl = document.getElementById('mobile-launch-sub');
    const launchBtn = document.getElementById('btn-mobile-launch');
    if (!labelEl || !subEl || !launchBtn)
        return;
    if (state.inWave) {
        labelEl.textContent = '進軍中';
        subEl.textContent = `${formatNumber(Math.floor(marchMeters))} m`;
        launchBtn.classList.add('is-marching');
        launchBtn.setAttribute('aria-label', `STAGE ${state.stage} 進軍中。${Math.floor(marchMeters)}メートル`);
    }
    else {
        labelEl.textContent = '出撃';
        subEl.textContent = `ST.${state.stage}`;
        launchBtn.classList.remove('is-marching');
        launchBtn.setAttribute('aria-label', `STAGE ${state.stage} へ出撃`);
    }
}
function toggleMobileCommandPanel(panelId) {
    const panel = document.getElementById(panelId);
    if (!panel)
        return;
    const wasOpen = panel.classList.contains('is-open');
    closeMobileCommandPanels();
    if (!wasOpen) {
        panel.classList.add('is-open');
        const button = document.querySelector(`.mobile-dock-button[aria-controls="${panelId}"]`);
        if (button)
            button.setAttribute('aria-expanded', 'true');
    }
}
window.addEventListener('DOMContentLoaded', () => {
    initCars();
    initWeatherParticles();
    // プレイ時間の計測を開始する（タブ非表示中は数えない）。
    if (typeof startPlayTimeTracking === 'function')
        startPlayTimeTracking();
    // レベル調整用のプレイ情報を静かに送る。
    if (typeof startReportHeartbeat === 'function')
        startReportHeartbeat();
    const hasSave = loadGame();
    // セーブ初期化後も既読の機能説明を復元する。
    loadTutorialSeenOutsideSave();
    if (!hasSave) {
        state.weather = 'cloudy';
        // 新規開始時は初期配備（コモンのバルカン・対空砲）を実体として持たせ、
        // 2両目の上部／側面に載せた状態から始める。
        if (typeof ensureStarterWeaponInstances === 'function')
            ensureStarterWeaponInstances();
        if (typeof equipStarterWeapons === 'function')
            equipStarterWeapons();
    }
    resizeCanvas();
    updateSoundToggleButton();
    syncPlaybackControlsUI();
    syncWeatherUI();
    showEnemyPreviewTemporarily();
    updateHeaderUI();
    buildMobileTabRail();
    autoUnlockSephiroth(false);
    syncProgressionUI();
    switchTab(state.activeTab || 'train');
    initializeGacha();
    initializeMobileCommandDock();
    installScrollTapGuard();
    if (hasSave) {
        closeStoryModal();
    }
    requestAnimationFrame(gameLoop);
    if (typeof aiTutorialInit === 'function')
        aiTutorialInit();
});
