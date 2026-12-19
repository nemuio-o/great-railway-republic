// ==========================================================
// ブリッジ補助AIによる全体チュートリアル
// ----------------------------------------------------------
// 既存のティファレト説明は廃止し、AIからのメッセージで
// 進行・施設建設・強制タブ移動・報酬配布・黄色枠強調を行う。
// ==========================================================
const AI_STEPS = [
    {
        id: 'intro',
        when: () => true,
        messages: [
            '着任おめでとう御座います艦長殿 私はブリッジ補助AIです、この艦を奪取されました際、酷くダメージを受けた為に……健忘症になられたかも知れないティファレト閣下の為に再度説明させて頂きます。',
            '目の前に見えますのは戦闘画面でございます 貴方の艦・武装が、敵軍と戦闘している様子が確認出来ます。',
            '下へと移りましょう、こちらの下部画面では車両を編成することができます、現在、国連の足掻きにより列車の掌握が遅れており、同志たるセフィラや武装が揃っていない状態です。'
        ]
    },
    {
        id: 'pol5',
        when: () => aiStageReached('pol', 5),
        messages: ['車両の掌握が進み、車両内部の開発が可能となりました、建築AIを起動しましたので、下部のタブから内政を選択してください。'],
        after: () => { aiFlag('interiorUnlocked', true); if (typeof syncProgressionUI === 'function')
            syncProgressionUI(); },
        until: () => aiFeature('armory'),
        highlight: { selector: '#tab-btn-interior', label: '内政タブを開く' }
    },
    {
        id: 'rd-grant',
        when: () => aiFeature('armory'),
        messages: [
            '先程建築なされた施設の効果により、研究開発が可能となりました……こちらで、装甲の強化、武装の強化や合成が可能となります、おや？',
            'どうやら使われていない旧式の武装が残されていたようですね、早速武装を装着してみましょうか。',
            'コモンの対空砲とバルカン砲を配備しました。車両編成へ移動します。上部は対空、側面は対陸・対海に適しています。どうぞ、試してください。'
        ],
        after: () => { aiGrantCommonWeapons(); aiFlag('rdUnlocked', true); if (typeof syncProgressionUI === 'function')
            syncProgressionUI(); if (typeof switchTab === 'function')
            switchTab('train'); },
        until: () => aiEquippedCount() >= 2,
        highlight: { selector: '#tab-btn-train', label: '車両編成で武装を装着' }
    },
    {
        id: 'merge-guide',
        when: () => aiEquippedCount() >= 2,
        messages: ['先程、研究開発で合成が出来るとお教えしましたね。早速やってみましょう。研究開発の『マージ』を押して、武装を合成してみせてください。'],
        after: () => { if (typeof switchTab === 'function')
            switchTab('rd'); },
        until: () => aiMergeDone(),
        highlight: { selector: '#tab-btn-rd', label: '研究開発でマージ' }
    },
    {
        id: 'merge-done',
        when: () => aiMergeDone(),
        messages: [
            '成功しましたね、合成を行う事で兵器のレベルアップ上限が上がり、途中まで上げると改修限界による伸び代の低下を大きく引き上げることができます。',
            'ではこの調子で、進めてください。'
        ]
    },
    {
        id: 'un-clear-cryo',
        when: () => aiCleared('un'),
        messages: ['国連警察突破おめでとうございます閣下。先程建築AIが掌握された地区の探索中に、閣下の同志が軟禁されている冬眠ポットを発見致しました。さぁ内政へ向かい、建設してセフィラを開放しましょう。'],
        until: () => aiFeature('cryoPod'),
        highlight: { selector: '#tab-btn-interior', label: '内政で冬眠ポッドを建設' },
        interiorGuide: { facility: 'cryo_pod', text: '建築タブから「冬眠ポット」を選び、お好きな場所に建設してください。' }
    },
    {
        id: 'cryo-open',
        when: () => aiFeature('cryoPod'),
        messages: [
            'おめでとうございます、これにてゲブラー様　ネツァク様がお目覚めになられました。',
            '車両編成の「セフィラ配属」から、解放したセフィラを配置する事ができます。彼女達は独自のシナジーと得意武装を持ち、それに見合った働きを行います。',
            '更に特殊なスキルを保有し、それぞれ違った動作を行います。攻撃力を増加させるものもあれば装甲回復も……後で試してみてくださいね。'
        ],
        after: () => { if (typeof switchTab === 'function')
            switchTab('train'); },
        until: () => aiSephirahAssigned(),
        highlight: { selector: '#tab-btn-train', label: '車両編成でセフィラを配属' }
    },
    {
        id: 'un10-strategy',
        when: () => aiStageReached('un', 10),
        messages: ['新しい機能を掌握出来たようですね、案内しましょう。内政の建築AIが戦術研究所の素材を発見したようです。戦術研究所を設置してください。'],
        until: () => aiFeature('strategyLab'),
        highlight: { selector: '#tab-btn-interior', label: '内政で戦略研究所を建設' },
        interiorGuide: { facility: 'strategy_lab', text: '建築タブから「戦略研究所」を選び、お好きな場所に設置してください。' }
    },
    {
        id: 'strategy-open',
        when: () => aiFeature('strategyLab'),
        messages: [
            'おめでとうございます、これにて戦術が扱えるようになりました。',
            'こちらでこの艦が進むに当たり、使用する戦術を決める事ができます。攻撃力上昇は全てに対して、ボス攻撃力上昇は敵巨大兵器のみに発動します。その他撃破時の資金獲得の上昇や、装甲を強化しそもそものダメージを削減する物もございます、お好きに選択してください。'
        ],
        after: () => { if (typeof switchTab === 'function')
            switchTab('skills'); }
    },
    {
        id: 'un20-admin',
        when: () => aiStageReached('un', 20),
        messages: ['指揮能力が少しはお戻りになられた様ですね、閣下……貴方はただブリッジに座り戦闘だけを指示すれば良いだけではございません。この列車は既に国連の管轄を離れ……車両の掌握が進む程にこの列車の問題は表面化していくでしょう。それを遅延させる為に閣下の信頼できる部下に対して任務を発する事ができます。内政の行政官執務室を建築してください。'],
        until: () => aiFeature('adminOffice'),
        highlight: { selector: '#tab-btn-interior', label: '内政で行政官執務室を建設' },
        interiorGuide: { facility: 'admin_office', text: '建築タブから「行政官執務室」を選び、設置してください。本編の任務タブからアクセスできます。' }
    },
    {
        id: 'admin-open',
        when: () => aiFeature('adminOffice'),
        messages: ['こちらの行政官執務室により、そうした問題に対して対応する命令を発する事ができます。本編の任務タブからアクセスできます。任務を使用し任意の任務を選択してください、どうか楽しんで。'],
        after: () => { if (typeof switchTab === 'function')
            switchTab('missions'); }
    },
    {
        id: 'un25-heliport',
        when: () => aiStageReached('un', 25),
        messages: ['閣下、スポンサーから連絡が来ましたよ。彼らは我々の軍事作戦の成功と、車両内での問題に対処する事に対して、今後の期待も込めてか支援を行う事を決定したそうです。内政へ行き、彼らから支援物資を受け取るためのヘリポートを整備してください。'],
        until: () => aiFeature('heliport'),
        highlight: { selector: '#tab-btn-interior', label: '内政でヘリポートを解放' },
        interiorGuide: { facility: 'heliport', text: '建築タブからヘリポートを整備してください。' }
    },
    {
        id: 'heliport-open',
        when: () => aiFeature('heliport'),
        messages: ['おめでとうございます、これでようやく新たな武装が手に入ります。下部タブからガチャを選択し、画面を移動しましょう。初めてでしょうから、レアチケットを10枚配布致します。'],
        after: () => { aiGrantRareTickets(10); if (typeof switchTab === 'function')
            switchTab('gacha'); },
        until: () => !!aiState().flags.gacha,
        highlight: { selector: '#tab-btn-gacha', label: 'ガチャでレア10連' }
    },
    {
        id: 'gacha-done',
        when: () => !!aiState().flags.gacha,
        messages: [
            'おめでとうございます、今後はこうして武装を取得出来ます。そうですね……内政へと戻りましょうか。',
            '武装を複数手に入れたことで、それを管理する倉庫が必要だったのですが、建築AIが過去の残骸から設計図をサルベージしたようです。建築タブから倉庫を選び、お好きな場所に建設してください。'
        ],
        until: () => aiFeature('warehouse'),
        highlight: { selector: '#tab-btn-interior', label: '内政で倉庫を建設' },
        interiorGuide: { facility: 'warehouse', text: '建築タブから「倉庫」を選び、お好きな場所に建設してください。' }
    },
    {
        id: 'warehouse-open',
        when: () => aiFeature('warehouse'),
        messages: ['保有武装についてのアクセスが可能となりました、こちらで保有兵器の一覧を確認する事ができます。'],
        after: () => { if (typeof switchTab === 'function')
            switchTab('warehouse'); }
    },
    {
        id: 'un-clear-map',
        when: () => aiCleared('un'),
        messages: ['国際連合の包囲網を突破できましたね、閣下……おめでとうございます。アフリカ諸国連合との戦闘に入りますがその前に、内政で過去に作戦室として使われていた場所の設計図をサルベージ致しました。建築タブから地図室を設置してください。'],
        until: () => aiFeature('mapRoom'),
        highlight: { selector: '#tab-btn-interior', label: '内政で地図室を設置' },
        interiorGuide: { facility: 'map_room', text: '建築タブから「地図室」を設置してください。' }
    },
    {
        id: 'map-open',
        when: () => aiFeature('mapRoom'),
        messages: [
            'こちらで制圧済の勢力へいつでも戻れるようになりました。彼らは稀に特殊な物を落とす事があるので、いずれ必要になるでしょう、あぁ、それともう一つ。',
            '車両の制圧が進んだ事で我々は彼らの兵器を鹵獲し、整備するドッグを作成できるようになりました。'
        ],
        after: () => { if (typeof switchTab === 'function')
            switchTab('world'); },
        until: () => aiFeature('dock'),
        highlight: { selector: '#tab-btn-interior', label: '内政でドッグを建設' },
        interiorGuide: { facility: 'dock', text: '建築タブから「ドッグ」を建設してください。' }
    },
    {
        id: 'dock-open',
        when: () => aiFeature('dock'),
        messages: ['こちらの鹵獲タブから戦場へ送り出す鹵獲兵器を選ぶ事ができます。それぞれ陸海空と兵種が存在し、対応する兵種を生存する限り戦場へ留めておけます、是非有効にご活用ください。'],
        after: () => { if (typeof switchTab === 'function')
            switchTab('escort'); }
    },
    {
        id: 'afn10-museum',
        when: () => aiStageReached('afn', 10),
        messages: ['戦闘は順調なようですね、建築AIが新たな建造物を発見したようですので、ご報告を。建設タブから博物館をお探しください。こちらの施設は戦闘画面から確認出来る図鑑として機能します。これまでのボスや収集物の確認等が可能となりますので、ご活用ください。'],
        until: () => aiFeature('museum'),
        highlight: { selector: '#tab-btn-interior', label: '内政で博物館を建設' },
        interiorGuide: { facility: 'museum', text: '建築タブから「博物館」を建設してください。' }
    },
    {
        id: 'museum-open',
        when: () => aiFeature('museum'),
        messages: ['図鑑が利用可能になりました。'],
        after: () => { if (typeof switchTab === 'function')
            switchTab('dex'); }
    },
    {
        id: 'afn20-reactor',
        when: () => aiStageReached('afn', 20),
        messages: ['国連からの車体掌握が進み、リアクターの強化と、後続車両へのアクセスが確立されました。内政でリアクターを強化しましょう。'],
        until: () => aiReactorLevel() >= 2,
        highlight: { selector: '#tab-btn-interior', label: '内政でリアクターを強化' },
        interiorGuide: { facility: 'reactor', text: '先頭車両の「リアクター」を選択し、強化してください。' }
    },
    {
        id: 'afn20-economy1',
        when: () => aiReactorLevel() >= 2,
        messages: [
            'おめでとうございます、これでリアクターは後続車両への電力供給が可能となりました。早速後続車両へのアクセスを確立いたしましょう。',
            '簡単に内政についてのご説明をさせて頂きます。建築タブを開き、居住区画とキッチンを隣接して配置してみてください。'
        ],
        until: () => aiFeature('livingQuarters') && aiFeature('kitchen'),
        highlight: { selector: '#tab-btn-interior', label: '内政で居住区画とキッチンを建設' },
        interiorGuide: { facility: 'living_quarters', text: '建築タブから「居住区画」と「キッチン」を隣接して配置してください。' }
    },
    {
        id: 'afn20-economy2',
        when: () => aiFeature('livingQuarters') && aiFeature('kitchen'),
        messages: [
            'おめでとうございます、これにより回収した人員を列車の為に働かせられるようになりました。これまで非軍人は皆、安全な区画でしか生きられませんでしたが、我々が食料と言う報酬を与えられるようになった事で、その能力を我々の為に使ってくださるでしょう。',
            '建築タブから回収場を選んで建設してください。これを建設する事で戦場からスクラップ等を回収し、他の産業の素材へと繋げることが出来ます。'
        ],
        until: () => aiFeature('salvageBay'),
        highlight: { selector: '#tab-btn-interior', label: '内政で回収場を建設' },
        interiorGuide: { facility: 'salvage_bay', text: '建築タブから「回収場」を建設してください。' }
    },
    {
        id: 'afn20-economy3',
        when: () => aiFeature('salvageBay'),
        messages: ['回収場を建設されましたら、スクラップ精製炉も建設してみてください。回収場から取得されたスクラップを利用し、まともな素材へとリサイクルしてくれるでしょう。'],
        until: () => aiFeature('scrapRefinery'),
        highlight: { selector: '#tab-btn-interior', label: '内政でスクラップ精製炉を建設' },
        interiorGuide: { facility: 'scrap_refinery', text: '建築タブから「スクラップ精製炉」を建設してください。' }
    },
    {
        id: 'afn20-economy4',
        when: () => aiFeature('scrapRefinery'),
        messages: [
            'おめでとうございます、これらの施設で働く人員は人員管理室で管理と確認を、収支は経済計画室で、売却交渉やスポンサーとの産業契約は交渉通信室で可能となります。',
            'その他にも沢山の機能がございますが、もう殆どをマスターした閣下であれば私の助けなく十二分に行えるでしょう。'
        ]
    },
    {
        id: 'afn30-mother',
        when: () => aiStageReached('afn', 30),
        messages: [
            'おめでとうございます、この列車は周辺諸国の脅威を押しのけ、最低限の生存は確立されました。',
            '同時に列車内部に隠されていたマザーコンピューターを発見したようです、早速内政へ向かいましょう。建設タブからマザーコンピューターを設置してください。'
        ],
        until: () => aiFeature('motherComputer'),
        highlight: { selector: '#tab-btn-interior', label: '内政でマザーコンピューターを設置' },
        interiorGuide: { facility: 'mother_computer', text: '建築タブから「マザーコンピューター」を設置してください。' }
    },
    {
        id: 'final',
        when: () => aiFeature('motherComputer'),
        messages: [
            'おめでとうございます、ようやく全ての設備が揃いました。これにより列車はプレステージを利用する事が可能となりました。敵軍に阻まれ動けなくなった時、レバーをお引きください、時は閣下の味方をしてくれるでしょう。',
            '健忘症だった閣下は今や国際社会に影響を及ぼす立派な国家元首へと成長なされました。補助AIはもはや不要でしょう、私はこれにて機能停止と致します、閣下のご成長を願って……'
        ],
        after: () => { if (typeof switchTab === 'function')
            switchTab('prestige'); }
    }
];
function aiState() {
    if (!state.aiTutorial || typeof state.aiTutorial !== 'object') {
        state.aiTutorial = { step: 0, done: false, started: false, flags: {} };
    }
    if (!state.aiTutorial.flags || typeof state.aiTutorial.flags !== 'object')
        state.aiTutorial.flags = {};
    if (state.aiTutorial.started === undefined) {
        state.aiTutorial.started = !!(state.aiTutorial.done || (Number(state.aiTutorial.step) || 0) > 0);
    }
    return state.aiTutorial;
}
function aiFlag(key, value = true) { aiState().flags[key] = value; }
function aiStageReached(fid, n) { return Number((state.maxReachedStages || {})[fid] || 1) >= n; }
function aiCleared(fid) { return Array.isArray(state.clearedFactions) && state.clearedFactions.includes(fid); }
function aiFeature(key) {
    const f = (state.interior && state.interior.features) || {};
    if (key === 'cryoPod')
        return Number(f.cryoPodLevel) >= 1;
    return !!f[key];
}
function aiReactorLevel() {
    const f = (state.interior && state.interior.features) || {};
    return Number(f.reactorLevel) || 1;
}
function aiEquippedCount() {
    let n = 0;
    (state.cars || []).forEach(car => {
        [CAR_SLOT_UPPER, CAR_SLOT_SIDE].forEach(slot => {
            const uid = typeof getCarSlotWeaponUid === 'function' ? getCarSlotWeaponUid(car, slot) : null;
            if (uid)
                n++;
        });
    });
    return n;
}
function aiSephirahAssigned() {
    return (state.cars || []).some(c => c && c.sephirahId);
}
function aiMergeDone() {
    return (state.weaponInstances || []).some(i => i && (Number(i.plus) || 0) >= 1);
}
function aiGrantCommonWeapons() {
    if (aiState().flags.grantedWeapons)
        return;
    aiState().flags.grantedWeapons = true;
    try {
        // コモンの対空砲×4、バルカン砲×7
        for (let i = 0; i < 4; i++) {
            const w = createWeaponInstance('aa_flak', 'Common');
            if (w)
                state.weaponInstances.push(w);
        }
        for (let i = 0; i < 7; i++) {
            const w = createWeaponInstance('mg_vulcan', 'Common');
            if (w)
                state.weaponInstances.push(w);
        }
    }
    catch (e) { }
}
function aiGrantRareTickets(n) {
    if (aiState().flags.grantedRare)
        return;
    aiState().flags.grantedRare = true;
    try {
        if (!state.gachaTickets || typeof state.gachaTickets !== 'object')
            state.gachaTickets = { normal: 0, rare: 0 };
        state.gachaTickets.rare = (Number(state.gachaTickets.rare) || 0) + Math.max(0, Number(n) || 0);
    }
    catch (e) { }
}
// ---- UI（Aエンブレムのメッセージ枠＋黄色い強調枠） ----
let aiModalQueue = [];
let aiModalIndex = 0;
let aiModalDone = null;
let aiWaiting = false;
let aiHighlightSpec = null;
let aiHighlightEl = null;
let aiHighlightTimer = null;
function aiEnsureDom() {
    if (document.getElementById('ai-tut-overlay'))
        return;
    const overlay = document.createElement('div');
    overlay.id = 'ai-tut-overlay';
    overlay.className = 'hidden fixed inset-0 z-[85] items-center justify-center p-4 bg-black/60';
    overlay.innerHTML = `
        <div style="width:100%;max-width:560px;background:#0b1220;border:2px solid #facc15;border-radius:12px;box-shadow:0 0 30px rgba(250,204,21,.25);overflow:hidden">
            <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#111827;border-bottom:1px solid #334155">
                <div style="width:40px;height:40px;border-radius:8px;background:#111827;border:2px solid #facc15;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:20px;color:#facc15;font-family:monospace">A</div>
                <div>
                    <div style="font-size:10px;letter-spacing:.18em;color:#facc15;font-family:monospace;font-weight:700">BRIDGE ASSIST AI // ブリッジ補助AI</div>
                    <div id="ai-tut-title" style="font-size:13px;font-weight:800;color:#e2e8f0">チュートリアル</div>
                </div>
                <div id="ai-tut-count" style="margin-left:auto;font-size:10px;color:#94a3b8;font-family:monospace"></div>
            </div>
            <div style="padding:16px 16px 12px;color:#f8fafc;font-size:14px;line-height:1.75;min-height:96px">
                <span id="ai-tut-text"></span>
            </div>
            <div style="display:flex;justify-content:flex-end;padding:0 14px 14px">
                <button type="button" id="ai-tut-next" style="min-width:96px;padding:9px 18px;border-radius:8px;background:#facc15;color:#0b1220;font-weight:900;font-size:13px">次へ</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#ai-tut-next').addEventListener('click', aiAdvanceModal);
}
function aiShowDialogue(messages, onDone) {
    aiEnsureDom();
    aiModalQueue = messages.slice();
    aiModalIndex = 0;
    aiModalDone = onDone;
    const overlay = document.getElementById('ai-tut-overlay');
    if (!overlay) {
        if (onDone)
            onDone();
        return;
    }
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    aiRenderModal();
}
function aiRenderModal() {
    const text = document.getElementById('ai-tut-text');
    const count = document.getElementById('ai-tut-count');
    if (text)
        text.textContent = aiModalQueue[aiModalIndex] || '';
    if (count)
        count.textContent = `${aiModalIndex + 1} / ${aiModalQueue.length}`;
    const btn = document.getElementById('ai-tut-next');
    if (btn)
        btn.textContent = aiModalIndex >= aiModalQueue.length - 1 ? 'OK' : '次へ';
}
function aiAdvanceModal() {
    aiModalIndex++;
    if (aiModalIndex < aiModalQueue.length) {
        aiRenderModal();
        return;
    }
    const overlay = document.getElementById('ai-tut-overlay');
    if (overlay) {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex');
    }
    const cb = aiModalDone;
    aiModalDone = null;
    if (typeof cb === 'function')
        cb();
}
function aiUpdateHighlight(spec) {
    aiHighlightSpec = spec || null;
    aiEnsureHighlight();
}
function aiEnsureHighlight() {
    if (!aiHighlightSpec) {
        if (aiHighlightEl) {
            aiHighlightEl.remove();
            aiHighlightEl = null;
        }
        if (aiHighlightTimer) {
            clearInterval(aiHighlightTimer);
            aiHighlightTimer = null;
        }
        return;
    }
    if (!aiHighlightEl) {
        aiHighlightEl = document.createElement('div');
        aiHighlightEl.id = 'ai-tut-highlight';
        aiHighlightEl.style.cssText = 'position:fixed;pointer-events:none;z-index:84;border:3px solid #facc15;border-radius:10px;box-shadow:0 0 0 3px rgba(250,204,21,.25),0 0 22px rgba(250,204,21,.65);transition:all .12s linear;display:none';
        aiHighlightEl.innerHTML = '<div id="ai-tut-arrow" style="position:absolute;top:-30px;left:50%;transform:translateX(-50%);background:#facc15;color:#0b1220;font-weight:900;font-size:11px;padding:2px 8px;border-radius:6px;white-space:nowrap;font-family:monospace">▼</div>';
        document.body.appendChild(aiHighlightEl);
    }
    const place = () => {
        if (!aiHighlightSpec || !aiHighlightEl)
            return;
        const el = document.querySelector(aiHighlightSpec.selector);
        if (!el) {
            aiHighlightEl.style.display = 'none';
            return;
        }
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) {
            aiHighlightEl.style.display = 'none';
            return;
        }
        aiHighlightEl.style.display = 'block';
        aiHighlightEl.style.left = `${Math.max(0, r.left - 5)}px`;
        aiHighlightEl.style.top = `${Math.max(0, r.top - 5)}px`;
        aiHighlightEl.style.width = `${r.width + 10}px`;
        aiHighlightEl.style.height = `${r.height + 10}px`;
        const arrow = document.getElementById('ai-tut-arrow');
        if (arrow)
            arrow.textContent = `▼ ${aiHighlightSpec.label || 'ここを操作'}`;
    };
    place();
    if (!aiHighlightTimer)
        aiHighlightTimer = setInterval(place, 300);
}
function aiFinishStep() {
    const st = aiState();
    aiWaiting = false;
    aiUpdateHighlight(null);
    st.step = Math.min(st.step + 1, AI_STEPS.length);
    if (st.step >= AI_STEPS.length) {
        st.done = true;
    }
    if (typeof saveGame === 'function')
        saveGame(true);
    aiTutorialTick();
}
function aiTutorialTick() {
    try {
        const st = aiState();
        if (!st.started)
            return;
        if (st.done) {
            aiUpdateHighlight(null);
            return;
        }
        if (aiModalDone)
            return;
        if (aiWaiting) {
            const step = AI_STEPS[st.step];
            if (!step) {
                aiFinishStep();
                return;
            }
            if (!step.until || step.until()) {
                aiFinishStep();
                return;
            }
            aiUpdateHighlight(step.highlight);
            return;
        }
        const step = AI_STEPS[st.step];
        if (!step) {
            st.done = true;
            return;
        }
        if (!step.when())
            return;
        aiShowDialogue(step.messages, () => {
            try {
                if (typeof step.after === 'function')
                    step.after();
            }
            catch (e) { }
            if (step.until) {
                aiWaiting = true;
                aiUpdateHighlight(step.highlight);
                aiTutorialTick();
            }
            else {
                aiFinishStep();
            }
        });
    }
    catch (e) { }
}
function aiTutorialNotify(kind) {
    try {
        aiFlag(kind, true);
        aiTutorialTick();
    }
    catch (e) { }
}
function aiTutorialStart() {
    try {
        const st = aiState();
        if (st.done)
            return false;
        if (!st.started) {
            st.started = true;
            if (typeof saveGame === 'function')
                saveGame(true);
        }
        aiTutorialTick();
        return true;
    }
    catch (e) {
        return false;
    }
}
let aiInited = false;
function aiTutorialInit() {
    if (aiInited)
        return;
    aiInited = true;
    try {
        aiEnsureDom();
        const st = aiState();
        if (st.started && !st.done)
            aiTutorialTick();
        setInterval(aiTutorialTick, 500);
    }
    catch (e) { }
}
function aiTutorialPushGuide() {
    try {
        const st = aiState();
        if (st.done || !aiWaiting)
            return;
        const step = AI_STEPS[st.step];
        const frame = document.getElementById('night-watch-frame');
        const win = frame && frame.contentWindow;
        if (!win)
            return;
        if (step && step.interiorGuide) {
            win.postMessage({ source: 'grr_ai_tutorial', action: 'guide', facility: step.interiorGuide.facility, text: step.interiorGuide.text }, '*');
        }
        else {
            win.postMessage({ source: 'grr_ai_tutorial', action: 'clear' }, '*');
        }
    }
    catch (e) { }
}
if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', aiTutorialInit);
}
else {
    aiTutorialInit();
}
