import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameDom, loadFixture } from './helpers/dom.mjs';

function withFixture(name, mutateSave) {
    let save = loadFixture(name);
    if (mutateSave) mutateSave(save);
    return createGameDom({ save });
}
const J = (run, expr) => JSON.parse(run(`JSON.stringify(${expr})`));

test('全fixtureが例外なくロードされ、値がサニタイズされる', () => {
    for (const name of ['new-player.json', 'early-game.json', 'mid-game.json', 'late-game.json', 'legacy-save.json', 'flat-legacy-save.json', 'corrupt-save.json']) {
        const { run } = withFixture(name);
        const s = J(run, `({gold:state.gold,stage:state.stage,armor:state.armorLevel,tab:state.activeTab,unlocked:Array.isArray(state.unlockedFactions),cleared:Array.isArray(state.clearedFactions)})`);
        assert.ok(Number.isFinite(s.gold) && s.gold >= 0, `${name} gold`);
        assert.ok(s.stage >= 1, `${name} stage`);
        assert.ok(s.armor >= 1 && s.armor <= 4000, `${name} armor`);
        assert.ok(s.unlocked, `${name} unlocked`);
        assert.ok(s.cleared, `${name} cleared`);
    }
});

test('旧フラット形式セーブが移行される', () => {
    const { run } = withFixture('flat-legacy-save.json');
    assert.equal(run('state.gold'), 800);
    assert.equal(run('SoundEngine.enabled'), false);
    assert.equal(run('state.maxReachedStages.pol'), 3);
});

test('既存セーブ救済（interiorなし・進行ありはgrandfathered）', () => {
    const legacy = withFixture('legacy-save.json');
    assert.equal(legacy.run('state.interior.grandfathered'), true);
    assert.equal(legacy.run(`isTabUnlocked('rd')`), true);
    assert.equal(legacy.run(`isTabUnlocked('gacha')`), true);

    const fresh = withFixture('new-player.json');
    assert.equal(fresh.run('state.interior.grandfathered'), false);
    assert.equal(fresh.run(`isTabUnlocked('interior')`), false);
    assert.equal(fresh.run(`isTabUnlocked('train')`), true);
    assert.equal(fresh.run(`isTabUnlocked('staff')`), false);
    assert.equal(fresh.run(`isTabUnlocked('rd')`), false);
});

test('施設連動でタブが解放される', () => {
    const { run } = withFixture('early-game.json');
    const got = J(run, `({
      staff:isTabUnlocked('staff'), rd:isTabUnlocked('rd'), warehouse:isTabUnlocked('warehouse'),
      world:isTabUnlocked('world'), dex:isTabUnlocked('dex'), missions:isTabUnlocked('missions'),
      skills:isTabUnlocked('skills'), gacha:isTabUnlocked('gacha'), escort:isTabUnlocked('escort'),
      prestige:isTabUnlocked('prestige')
    })`);
    assert.deepEqual(got, { staff: true, rd: true, warehouse: true, world: true, dex: false, missions: false, skills: false, gacha: false, escort: false, prestige: false });

    const mid = withFixture('mid-game.json');
    assert.equal(mid.run(`Object.keys(TAB_UNLOCKS).every(t=>isTabUnlocked(t))`), true);
});

test('研究開発は国連警察ST5クリアと武装整備室の両方が必要', () => {
    const save4 = withFixture('early-game.json', s => { s.state.maxReachedStages.pol = 4; });
    assert.equal(save4.run(`isTabUnlocked('rd')`), false);
    const save5 = withFixture('early-game.json', s => { s.state.maxReachedStages.pol = 5; s.state.interior.features.armory = false; });
    assert.equal(save5.run(`isTabUnlocked('rd')`), false);
    const both = withFixture('early-game.json', s => { s.state.maxReachedStages.pol = 5; });
    assert.equal(both.run(`isTabUnlocked('rd')`), true);
});

test('冬眠ポッドはLv1以上で駅員管理が解放', () => {
    const s0 = withFixture('early-game.json', s => { s.state.interior.features.cryoPodLevel = 0; });
    assert.equal(s0.run(`isTabUnlocked('staff')`), false);
    const s1 = withFixture('early-game.json', s => { s.state.interior.features.cryoPodLevel = 1; });
    assert.equal(s1.run(`isTabUnlocked('staff')`), true);
});

test('BRIDGEメッセージで施設解放が反映される', () => {
    const { run } = withFixture('new-player.json');
    run(`window.dispatchEvent(new window.MessageEvent('message',{data:{source:'ein_sof_aur_internal_affairs',unlockedFeatures:{cryoPodLevel:1,armory:true}}}))`);
    assert.equal(run('state.interior.features.armory'), true);
    assert.equal(run('state.interior.features.cryoPodLevel'), 1);
});

test('収集アイテム効果（攻撃/会心/会心ダメージ）', () => {
    const { run } = withFixture('late-game.json');
    assert.equal(run(`(()=>{state.relics={};const a=getPrestigeAtkMult();state.relics={relic_afn:1};return +(getPrestigeAtkMult()-a).toFixed(2);})()`), 0.2);
    assert.equal(run(`(()=>{state.relics={relic_atl:10};return +getSephirahPassiveEffects().critRate.toFixed(3);})()`), 0.1);
    assert.equal(run(`(()=>{state.relics={relic_saf:10};return +getSephirahPassiveEffects().critMult.toFixed(2);})()`), 2.8);
});

test('収集アイテム効果（鹵獲/レールガン/強化費/天候恒常化）', () => {
    const { run } = withFixture('late-game.json');
    assert.equal(run(`(()=>{state.relics={};const a=getEscortStatsAtLevel('un_final',1).maxHp;state.relics={relic_nor:10};return getEscortStatsAtLevel('un_final',1).maxHp>a;})()`), true);
    assert.equal(run(`(()=>{state.relics={};const a=getEscortStatsAtLevel('un_final',1).damage;state.relics={relic_gbr:10};return getEscortStatsAtLevel('un_final',1).damage>a;})()`), true);
    assert.equal(run(`(()=>{state.relics={};const a=getWeaponDamageAtLevel('railgun_tiphareth',1);state.relics={relic_inca:10};return getWeaponDamageAtLevel('railgun_tiphareth',1)>a;})()`), true);
    assert.equal(run(`(()=>{state.relics={};state.armorLevel=100;const a=getArmorUpgradeCost();state.relics={relic_sibr:10};return getArmorUpgradeCost()<a;})()`), true);
    assert.equal(run(`(()=>{state.relics={relic_nor:1,witem_snow:1};state.weather='cloudy';return getWeatherCollectibleBonuses().atkBonus>0;})()`), true);
    assert.equal(run(`(()=>{state.relics={relic_egy:1,witem_clear:1};state.weather='cloudy';return getWeatherCollectibleBonuses().atkBonus>0;})()`), true);
});

test('収集アイテム効果（レアチケット/30秒報酬/転生セフィラ）', () => {
    const a = withFixture('late-game.json');
    assert.equal(a.run(`(()=>{state.relics={relic_spr:5};if(!state.gachaTickets)state.gachaTickets={normal:0,rare:0};const b=state.gachaTickets.rare;grantStageClearTickets(FACTIONS.find(x=>x.id==='afn'),5,1);return state.gachaTickets.rare-b>=5;})()`), true);
    assert.equal(a.run(`(()=>{state.relics={relic_nsw:1};state.stage=1;state.maxReachedStages[getCurrentFaction().id]=2;const g=state.gold;grantAutoClearReward();return state.gold>g;})()`), true);

    const b = withFixture('late-game.json');
    const r = b.run(`(()=>{state.prestigeCount=5;Object.keys(state.maxReachedStages).forEach(k=>state.maxReachedStages[k]=30);state.hiredSephiroth=['tiphareth','geburah'];state.relics={relic_ssu:7};executePrestige();return state.sephirahLevels.geburah;})()`);
    assert.equal(r, 8);
});

test('鹵獲の攻撃はA案（セフィラ倍率を攻撃に乗せない）', () => {
    const { run } = withFixture('late-game.json');
    const res = J(run, `(()=>{
      state.relics={};
      state.prestigeUpgrades={kether:10,chokmah:10,binah:5,chesed:10,geburah:10,tiphareth:10,netzach:10,hod:5,yesod:10,malkuth:5};
      const st=getEscortStatsAtLevel('afn_final',1);
      const base=ENEMY_TYPES['afn_final'];
      const expected=Math.floor(base.damage*0.48*1*getPrestigeAtkMult());
      const hpExpected=Math.floor((base.hp*0.75+850)*1*getPrestigeHpMult()*getNetzachEscortMult()*(1+getMalkuthEscortBonus()));
      return {dmg:st.damage, expected, hp:st.maxHp, hpExpected};
    })()`);
    assert.equal(res.dmg, res.expected);
    assert.equal(res.hp, res.hpExpected);
});

test('ガチャ一括回数は所持桁に応じて拡張', () => {
    const { run } = withFixture('new-player.json');
    assert.equal(run(`getGachaBulkCounts(999).includes(10000)`), false);
    assert.equal(run(`getGachaBulkCounts(25000).includes(10000)`), true);
    assert.equal(run(`getGachaBulkCounts(2500000).includes(1000000)`), true);
    assert.equal(run(`GACHA_BULK_COUNTS.includes(1000)`), true);
});

test('武装売却ロックで排出が資金化され、非武装にレアリティを付けない', () => {
    const { run } = withFixture('mid-game.json');
    const res = J(run, `(()=>{
      state.soldWeapons={}; state.gold=0;
      const r={type:'weapon',weaponId:'mg_vulcan',rarity:'Rare',plus:0};
      state.soldWeapons['mg_vulcan|Rare']=true;
      const out=applyGachaReward(r);
      const goldAfter=state.gold;
      const mat={type:'escort_module',quantity:1,rarity:'Legendary'};
      applyGachaReward(mat);
      return {out:out===null, goldAfter, matRarity:mat.rarity===undefined};
    })()`);
    assert.equal(res.out, true);
    assert.ok(res.goldAfter > 0);
    assert.equal(res.matRarity, true);

    const sold = J(run, `(()=>{
      state.weaponInstances=[{uid:101,weaponId:'mg_vulcan',rarity:'Rare',plus:0,level:1,unlockedMaxLevel:45},{uid:102,weaponId:'mg_vulcan',rarity:'Rare',plus:1,level:1,unlockedMaxLevel:45}];
      state.soldWeapons={}; state.gold=0;
      sellWeaponGroup('mg_vulcan','Rare');
      const rareLeft=state.weaponInstances.filter(i=>i.weaponId==='mg_vulcan'&&i.rarity==='Rare').length;
      return {rareLeft, locked:!!state.soldWeapons['mg_vulcan|Rare'], gold:state.gold};
    })()`);
    assert.equal(sold.rareLeft, 0);
    assert.equal(sold.locked, true);
    assert.ok(sold.gold > 0);
});

test('秘匿勢力は解放前に図鑑へ出ない', () => {
    const { run } = withFixture('new-player.json');
    run(`state.unlockedFactions=['pol','un']; state.relics={};`);
    const before = J(run, `(()=>{
      const h=getHiddenSecretBossIds();
      const vb=getVisibleBossIdsForDex();
      const vc=COLLECTIBLES.filter(c=>!(c.sourceType==='boss'&&h.has(c.bossId)));
      return {hidden:h.size, leak:vb.filter(id=>h.has(id)).length, egyVisible:vb.includes('egy_final'), egyItem:vc.some(c=>c.id==='relic_egy')};
    })()`);
    assert.ok(before.hidden > 0);
    assert.equal(before.leak, 0);
    assert.equal(before.egyVisible, false);
    assert.equal(before.egyItem, false);

    const after = J(run, `(()=>{
      state.relics={relic_afn:1}; syncSecretFactionUnlocks(false);
      const h=getHiddenSecretBossIds();
      const vb=getVisibleBossIdsForDex();
      return {unlocked:state.unlockedFactions.includes('egy'), visible:vb.includes('egy_final'), norStillHidden:h.has('nor_final')};
    })()`);
    assert.deepEqual(after, { unlocked: true, visible: true, norStillHidden: true });
});

test('勢力・ボスデータの整合とエジプト仕様', () => {
    const { run } = withFixture('new-player.json');
    const r = J(run, `(()=>{
      const ids=FACTIONS.map(f=>f.id);
      const missingOffset=FACTIONS.filter(f=>!Number.isFinite(f.globalStageOffset)).length;
      const orderMissing=FACTION_CAMPAIGN_ORDER.filter(id=>!ids.includes(id)).length;
      const finals=FACTIONS.filter(f=>f.bosses&&f.bosses.final);
      const finalOk=finals.every(f=>GRAND_BOSS_ULTIMATES[f.bosses.final]&&BOSS_TRAITS[f.bosses.final]);
      const egy=FACTIONS.find(f=>f.id==='egy');
      const q=getStageWaveConfig(egy,7).queue;
      const landOnly=q.every(id=>id==='infantry'||id==='tank');
      enemies=[]; spawnEnemyUnit('egy_n20');
      const u=enemies.find(e=>e.id==='egy_n20');
      return {count:FACTIONS.length, missingOffset, orderMissing, finalOk, egy:!!egy, landOnly, egyN20Ult:!!GRAND_BOSS_ULTIMATES.egy_n20, n20Cd:u?u.ultMaxCd:0};
    })()`);
    assert.equal(r.count, 36);
    assert.equal(r.missingOffset, 0);
    assert.equal(r.orderMissing, 0);
    assert.equal(r.finalOk, true);
    assert.equal(r.egy, true);
    assert.equal(r.landOnly, true);
    assert.equal(r.egyN20Ult, true);
    assert.ok(r.n20Cd > 0);
});

test('お金の上限クランプ・敵倍率・売却額の回帰', () => {
    const { run } = withFixture('new-player.json');
    assert.equal(run('ENEMY_POWER_SCALE'), 0.35);
    assert.equal(run(`(()=>{state.gold=0;addGold(Infinity);return Number.isFinite(state.gold)&&state.gold<=MAX_GOLD;})()`), true);
    assert.equal(run(`Number.isFinite(getGlobalStageMult({id:'x',globalStageOffset:999999},1))`), true);
    const price = run(`getEscortSellPrice('afn_mid')`);
    assert.ok(price > 0 && price < 1e6, `afn_mid sell price=${price}`);
    assert.equal(run('SEPHIROTH_TREE_NODES.every(n=>n.maxLevel===50)'), true);
});

test('セーブのラウンドトリップで主要値が保持される', () => {
    const a = withFixture('early-game.json');
    a.run(`state.gold=77777; state.soldWeapons={'mg_vulcan|Rare':true}; saveGame(true);`);
    const raw = a.run(`localStorage.getItem(SAVE_STORAGE_KEY)`);
    const b = createGameDom({ save: raw });
    const got = J(b.run, `({gold:state.gold, sold:!!(state.soldWeapons&&state.soldWeapons['mg_vulcan|Rare']), tab:state.activeTab})`);
    assert.equal(got.gold, 77777);
    assert.equal(got.sold, true);
});

test('モバイル用タブレールに全タブ（内政・保有武装を含む）が並ぶ', () => {
    const { run } = withFixture('mid-game.json');
    const rail = J(run, `MOBILE_TAB_RAIL.map(x => x[0])`);
    const tabs = J(run, `Object.keys(TAB_UNLOCKS)`);
    assert.deepEqual(rail, tabs);
    assert.ok(rail.includes('interior'));
    assert.ok(rail.includes('warehouse'));
    assert.equal(run(`document.querySelectorAll('.mobile-tab-rail-button').length`), rail.length);
});

test('内政との所持金ブリッジが読み書きでき、表示も更新される', () => {
    const { run } = withFixture('new-player.json');
    assert.equal(run('window.__grrGoldBridge.getGold()'), 300);
    run('window.__grrGoldBridge.setGold(1234)');
    assert.equal(run('state.gold'), 1234);
    assert.equal(run(`document.querySelector('.ui-gold-display').textContent`), '1.2K');
    run('window.__grrGoldBridge.setGold(Infinity)');
    assert.equal(run('state.gold'), 1234);
    run('window.__grrGoldBridge.setGold(-50)');
    assert.equal(run('state.gold'), 0);
});

test('内政からのsync_goldメッセージで本編の所持金が同期される', () => {
    const { window, run } = withFixture('new-player.json');
    window.dispatchEvent(new window.MessageEvent('message', {
        data: { source: 'ein_sof_aur_internal_affairs', action: 'sync_gold', gold: 9876 }
    }));
    assert.equal(run('state.gold'), 9876);
    assert.equal(run(`JSON.parse(localStorage.getItem(SAVE_STORAGE_KEY)).state.gold`), 9876);
});

test('列車・武装デザインの描画が例外なく動く', () => {
    const { run } = withFixture('mid-game.json');
    const calls = run(`(()=>{
        let n = 0;
        const c = new Proxy({}, {
            get: (t, p) => {
                if (p === 'measureText') return () => ({ width: 1 });
                if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop() {} });
                if (p === 'canvas') return { width: 800, height: 240 };
                return () => { n++; };
            },
            set: () => true
        });
        TrainDesign.renderTrain(c, {
            anchorX: 100, railY: 200, scale: 0.16, wheelAngle: 0.2, isNight: false, time: 1,
            slots: [{ cat: 'railgun', rarity: 2 }, null, null, null, null, null, null],
            recoil: [1, 0, 0, 0, 0, 0, 0]
        });
        return n;
    })()`);
    assert.ok(calls > 100, `draw calls=${calls}`);
    assert.doesNotThrow(() => run(`TrainDesign.renderProjectile(ctx, 'vulcan', 3)`));
    assert.doesNotThrow(() => run(`TrainDesign.renderProjectile(ctx, 'howitzer', 5)`));
});

test('ガチャ演出が実アイテムを表示し、テスト用仮データを使わない', () => {
    const { run } = withFixture('mid-game.json');
    const item = J(run, `GachaStage.toStageItem({ type: 'weapon', weaponId: 'mg_vulcan', rarity: 'Rare', plus: 2 }, 0)`);
    assert.equal(item.category, 'weapon');
    assert.equal(item.rarity, 'rare');
    assert.equal(item.name, run(`getWeaponName('mg_vulcan', 'Rare')`) + ' +2');
    const mat = J(run, `GachaStage.toStageItem({ type: 'material', quantity: 3 }, 1)`);
    assert.equal(mat.category, 'material');
    assert.match(mat.name, /強化素材 ×3/);
    const mod = J(run, `GachaStage.toStageItem({ type: 'escort_module', quantity: 2 }, 2)`);
    assert.equal(mod.category, 'module');
    assert.match(mod.name, /鹵獲機強化モジュール ×2/);

    run(`GachaStage.play({ rewards: [{ type: 'weapon', weaponId: 'aa_flak', rarity: 'Epic', plus: 0 }], totalRewards: [{ type: 'weapon', weaponId: 'aa_flak', rarity: 'Epic', plus: 0 }], count: 1, poolKey: 'normal' })`);
    assert.equal(run(`document.getElementById('gacha-stage-overlay').classList.contains('hidden')`), false);
    run('GachaStage.skipAnimation()');
    assert.equal(run(`document.querySelectorAll('#crate-grid [data-crate-idx]').length`), 1);
    run('GachaStage.close()');
    assert.equal(run(`document.getElementById('gacha-stage-overlay').classList.contains('hidden')`), true);
});


test('第3弾ダーク勢力が指定順で追加され数値が揃う', () => {
    const { run } = withFixture('new-player.json');
    const r = J(run, `(()=>{
        const ids = ['mrb', 'cpla', 'kug', 'xnh', 'roc', 'xng'];
        const order = FACTION_CAMPAIGN_ORDER;
        const si = order.indexOf('spr');
        const di = order.indexOf('dark_endless');
        const slice = order.slice(si + 1, di);
        const offsets = ids.map(id => FACTIONS.find(f => f.id === id)?.globalStageOffset);
        const allBosses = ids.flatMap(id => {
            const f = FACTIONS.find(x => x.id === id);
            return [f.bosses.mid, f.bosses.n10, f.bosses.n20, f.bosses.final];
        });
        const missingBoss = allBosses.filter(b => !ENEMY_TYPES[b]).length;
        const finalsOk = ids.every(id => {
            const f = FACTIONS.find(x => x.id === id);
            return !!GRAND_BOSS_ULTIMATES[f.bosses.final] && !!BOSS_TRAITS[f.bosses.final];
        });
        const worldOk = ids.every(id => FACTIONS.find(x => x.id === id).world === 'dark');
        const endOff = FACTIONS.find(f => f.id === 'dark_endless').globalStageOffset;
        return { slice, offsets, missingBoss, finalsOk, worldOk, endOff };
    })()`);
    assert.deepEqual(r.slice, ['mrb', 'cpla', 'kug', 'xnh', 'roc', 'xng']);
    assert.deepEqual(r.offsets, [604, 634, 664, 694, 724, 754]);
    assert.equal(r.missingBoss, 0);
    assert.equal(r.finalsOk, true);
    assert.equal(r.worldOk, true);
    assert.equal(r.endOff, 784);
});


test('AIチュートリアルは新規で開始され、既存セーブでは完了扱いになる', () => {
    const fresh = withFixture('new-player.json');
    assert.equal(fresh.run('state.aiTutorial.done'), false);
    assert.equal(fresh.run('state.aiTutorial.step'), 0);
    assert.equal(fresh.run('isTabUnlocked(\'interior\')'), false);
    const old = withFixture('early-game.json');
    assert.equal(old.run('state.aiTutorial.done'), true);
    assert.equal(old.run('isTabUnlocked(\'interior\')'), true);
});


test('AIチュートリアルは建国（作戦開始）ボタン押下で開始される', () => {
    const fresh = withFixture('new-player.json');
    assert.equal(fresh.run('state.aiTutorial.started'), false);
    // タイマー相当のtickが走っても、開始前は表示されない。
    fresh.run('aiTutorialTick(); aiTutorialTick();');
    assert.equal(fresh.run(`document.getElementById('ai-tut-overlay') && !document.getElementById('ai-tut-overlay').classList.contains('hidden')`), false);
    fresh.run('aiTutorialStart()');
    assert.equal(fresh.run('state.aiTutorial.started'), true);
    assert.equal(fresh.run(`document.getElementById('ai-tut-overlay') && !document.getElementById('ai-tut-overlay').classList.contains('hidden')`), true);
});

test('武装アイコンは指定レアリティ（装備個体/カード）の見た目で描画される', () => {
    const { run } = withFixture('mid-game.json');
    const res = J(run, `(()=>{
        const c = document.createElement('canvas');
        const seen = [];
        const orig = TrainDesign.renderWeaponIcon;
        TrainDesign.renderWeaponIcon = (cv, cat, rarity) => { seen.push(rarity); };
        drawWeaponTopDown(c, 'mg_vulcan', 'Mythic');
        drawWeaponTopDown(c, 'mg_vulcan', 'Common');
        drawWeaponTopDown(c, 'mg_vulcan'); // 個体指定なしは所持ベスト
        TrainDesign.renderWeaponIcon = orig;
        // 戦闘中のスロットは装備個体のレアリティを参照する
        const inst = createWeaponInstance('howitzer_heavy', 'Mythic', { level: 1 });
        state.weaponInstances.push(inst);
        const car = state.cars.find(x => x.index === 1) || state.cars[1];
        setCarSlotWeaponUid(car, CAR_SLOT_UPPER, inst.uid);
        const vis = getTrainSlotVisuals()[1];
        return { seen, visCat: vis && vis.cat, visRarity: vis && vis.rarity };
    })()`);
    assert.deepEqual(res.seen, [5, 0, 2]);
    assert.equal(res.visCat, 'howitzer');
    assert.equal(res.visRarity, 5);
});

test('武装強化率: レベルで指数的に伸び、武装のみMAXで現実世界ボスを倒せる', () => {
    const { run } = withFixture('mid-game.json');
    const r = J(run, `(()=>{
        const mk = (id, lv, plus) => createWeaponInstance(id, 'Mythic', { level: lv, plus, unlockedMaxLevel: 150 });
        const low = mk('laser_kether', 1, 0);
        const high = mk('laser_kether', 150, 10);
        const ratio = getWeaponInstanceDamage(high) / getWeaponInstanceDamage(low);
        const ids = ['howitzer_heavy', 'mg_vulcan', 'missile_malkuth', 'laser_kether', 'aa_flak', 'torpedo_launcher'];
        let dps = 0;
        for (const id of ids) {
            const inst = mk(id, 150, 10);
            dps += getWeaponInstanceDamage(inst) * 60 / WEAPONS[id].cooldown;
        }
        state.stage = 30;
        const f = FACTIONS.find(x => x.id === 'ant');
        const tmpl = ENEMY_TYPES[f.bosses.final];
        const fm = getEnemyFactionMult(f, tmpl);
        const antHp = Math.max(40, Math.round(tmpl.hp * fm.hpMult));
        const cost = getWeaponInstanceUpgradeCost(mk('laser_kether', 10, 0));
        return { ratio, dps, antHp, ttk: antHp / dps, costFinite: Number.isFinite(cost) };
    })()`);
    assert.ok(r.ratio > 1e10, `level ratio=${r.ratio}`);
    assert.ok(r.dps > r.antHp / 120, `ttk too slow: dps=${r.dps} hp=${r.antHp}`);
    assert.ok(r.ttk < 20, `ttk=${r.ttk}`);
    assert.ok(r.ttk > 4, `too easy (should be barely clearable): ttk=${r.ttk}`);
    assert.equal(r.costFinite, true);
});

test('対空砲など特攻持ちは有利兵種を優先して攻撃する', () => {
    const { run } = withFixture('mid-game.json');
    const target = run(`(()=>{
        const car = state.cars.find(x => x.index === 1) || state.cars[1];
        const inst = createWeaponInstance('aa_flak', 'Common', { level: 1 });
        state.weaponInstances.push(inst);
        setCarSlotWeaponUid(car, CAR_SLOT_UPPER, inst.uid);
        car.cdTimer = 0;
        const cx = getCarX(car.index ?? 1);
        enemies = [
            { id: 'land_near', attr: 'LAND', hp: 1000, maxHp: 1000, x: cx + 80, y: 100, radius: 10, speed: 0, reward: 0, damage: 1 },
            { id: 'air_far', attr: 'AIR', hp: 1000, maxHp: 1000, x: cx + 400, y: 60, radius: 10, speed: 0, reward: 0, damage: 1 }
        ];
        projectiles.length = 0;
        fireCarSlot(car, CAR_SLOT_UPPER);
        return projectiles.length ? projectiles[0].targetRef.attr : 'none';
    })()`);
    assert.equal(target, 'AIR');
});

test('装甲HPの伸びが適正化され、南極ボスで余裕を持ちすぎない', () => {
    const { run } = withFixture('mid-game.json');
    const r = J(run, `(()=>{
        state.prestigeUpgrades = {};
        state.currentFactionId = 'ant';
        state.stage = 30;
        const f = FACTIONS.find(x => x.id === 'ant');
        const tmpl = ENEMY_TYPES[f.bosses.final];
        const fm = getEnemyFactionMult(f, tmpl);
        const dmg = Math.max(5, Math.round(tmpl.damage * fm.dmgMult));
        const hits = lv => Math.ceil(calcMaxHpForArmor(lv) / dmg);
        const h0 = hits(370);
        state.prestigeUpgrades = { hod: 50 };
        const h50 = hits(370);
        state.prestigeUpgrades = { hod: 50, yesod: 50 };
        const armorGrowth = calcMaxHpForArmor(101) / calcMaxHpForArmor(100);
        return { h0, h50, armorGrowth };
    })()`);
    assert.ok(r.h0 >= 5 && r.h0 <= 20, `hits@370=${r.h0}`);
    assert.ok(r.h50 <= 100, `hits@370 hod50=${r.h50}`);
    assert.ok(r.armorGrowth < 1.1, `armorGrowth=${r.armorGrowth}`);
});

test('内政・保有武装タブの描画が例外なく動く', () => {
    const { run } = withFixture('mid-game.json');
    assert.doesNotThrow(() => run('renderInteriorTab(); renderWarehouseTab();'));
    assert.ok(run(`document.getElementById('interior-status').children.length > 0`));
    assert.ok(run(`document.getElementById('warehouse-root').innerHTML.length > 0`));
});
