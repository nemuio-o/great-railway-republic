// プレイ情報の受け取り（Cloudflare Pages Functions）
//
// POST /api/report
//   body: { installId, reportSeq, build, playTimeMs, prestigeCount, ... }
//   -> 200 { ok: true, id }
//
// 個人を特定する情報は受け取らない。端末IDはゲーム側で生成した乱数のみ。

const MAX_BODY_BYTES = 64 * 1024;      // 1件あたりの上限（異常な巨大送信を弾く）
const MIN_INTERVAL_MS = 5000;          // 同一端末からの連打抑制

function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store'
        }
    });
}

const int = v => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : null;
};

// 巨大なHP/ダメージ/資金はINTEGERに収まらないことがあるためREAL向けに保持する。
const num = v => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
};

const bool01 = v => (v === true || v === 1 || v === '1' ? 1 : 0);

const str = (v, max = 200) => {
    if (v == null) return null;
    const s = String(v);
    return s.length > max ? s.slice(0, max) : s;
};

export async function onRequestPost({ request, env }) {
    if (!env.GREAT_RAILWAY_TELEMETRY) {
        return json({ ok: false, error: 'database not bound' }, 500);
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
        return json({ ok: false, error: 'payload too large' }, 413);
    }

    let body;
    try {
        body = JSON.parse(raw);
    } catch {
        return json({ ok: false, error: 'invalid json' }, 400);
    }
    if (!body || typeof body !== 'object') {
        return json({ ok: false, error: 'invalid body' }, 400);
    }

    const installId = str(body.installId, 64);
    if (!installId) return json({ ok: false, error: 'installId required' }, 400);

    const db = env.GREAT_RAILWAY_TELEMETRY;

    // 同一端末の連打を軽く抑える（最後の送信から一定時間内は捨てる）。
    try {
        const last = await db.prepare(
            'SELECT received_at FROM play_reports WHERE install_id = ? ORDER BY id DESC LIMIT 1'
        ).bind(installId).first();
        if (last && last.received_at) {
            const elapsed = Date.now() - new Date(last.received_at + 'Z').getTime();
            if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < MIN_INTERVAL_MS) {
                return json({ ok: true, skipped: 'too soon' });
            }
        }
    } catch {
        // 判定に失敗しても保存は続行する（計測を止めない）。
    }

    const battle = body.battle || {};
    const prestige = body.prestige || {};

    let reportId;
    try {
        const res = await db.prepare(`
            INSERT INTO play_reports (
                install_id, report_seq, build_id, game_version,
                play_time_ms, prestige_count, sephiroth_shards, gold,
                faction_id, faction_name, stage, max_reached,
                prestige_tab_unlocked, prestige_can, prestige_gain, prestige_blocked_by, prestige_raw_score,
                in_wave, wave_queue_remaining, enemies_alive,
                hp, max_hp, hp_pct, wave_elapsed_ms, total_defeats, damage_taken_total, fleet_dps,
                viewport_w, viewport_h, user_agent, is_standalone,
                game_speed, auto_march, weather, extra_json
            ) VALUES (?,?,?,?, ?,?,?,?, ?,?,?,?, ?,?,?,?,?, ?,?,?, ?,?,?,?,?,?,?, ?,?,?,?, ?,?,?,?)
        `).bind(
            installId,
            int(body.reportSeq) ?? 1,
            str(body.build, 40),
            str(body.gameVersion, 40),
            int(body.playTimeMs) ?? 0,
            int(body.prestigeCount) ?? 0,
            int(body.sephirothShards) ?? 0,
            int(body.gold) ?? 0,
            str(body.factionId, 40),
            str(body.factionName, 80),
            int(body.stage),
            int(body.maxReached),
            int(prestige.tabUnlocked) === null ? null : bool01(prestige.tabUnlocked),
            int(prestige.canPrestige) === null ? null : bool01(prestige.canPrestige),
            int(prestige.gain),
            str(prestige.blockedBy, 40),
            Number.isFinite(Number(prestige.rawScore)) ? Number(prestige.rawScore) : null,
            bool01(battle.inWave),
            int(battle.waveQueueRemaining) ?? 0,
            int(battle.enemiesAlive) ?? 0,
            num(body.hp),
            num(body.maxHp),
            num(body.hpPct),
            int(body.waveElapsedMs) ?? 0,
            int(body.totalDefeats) ?? 0,
            num(body.damageTakenTotal),
            num(body.fleetDps),
            int(body.viewportW),
            int(body.viewportH),
            str(body.userAgent, 300),
            int(body.isStandalone),
            Number.isFinite(Number(body.gameSpeed)) ? Number(body.gameSpeed) : null,
            bool01(body.autoMarch),
            str(body.weather, 40),
            body.extra ? str(JSON.stringify(body.extra), 4000) : null
        ).run();

        reportId = res.meta && res.meta.last_row_id;
    } catch (e) {
        return json({ ok: false, error: 'insert failed' }, 500);
    }

    // 出現中の敵（種類別・残HP）。ここがレベル調整の主データ。
    const enemies = Array.isArray(battle.byType) ? battle.byType.slice(0, 40) : [];
    if (enemies.length && reportId) {
        const stmt = db.prepare(`
            INSERT INTO play_report_enemies
                (report_id, enemy_id, enemy_name, attr, is_boss, count, hp, max_hp, min_hp_pct)
            VALUES (?,?,?,?,?,?,?,?,?)
        `);
        const batch = enemies.map(e => stmt.bind(
            reportId,
            str(e.id, 60) || 'unknown',
            str(e.name, 120),
            str(e.attr, 10),
            bool01(e.isBoss),
            int(e.count) ?? 0,
            int(e.hp) ?? 0,
            int(e.maxHp) ?? 0,
            Number.isFinite(Number(e.minHpPct)) ? Number(e.minHpPct) : null
        ));
        try {
            await db.batch(batch);
        } catch {
            // 敵の記録に失敗しても本体は残す。
        }
    }

    // レベル情報。
    const levels = Array.isArray(body.levels) ? body.levels.slice(0, 200) : [];
    if (levels.length && reportId) {
        const stmt = db.prepare(`
            INSERT INTO play_report_levels
                (report_id, category, item_id, item_name, level, rarity, plus, equipped, extra)
            VALUES (?,?,?,?,?,?,?,?,?)
        `);
        const batch = levels.map(l => stmt.bind(
            reportId,
            str(l.category, 20) || 'unknown',
            str(l.itemId, 60),
            str(l.itemName, 120),
            int(l.level),
            str(l.rarity, 20),
            int(l.plus),
            bool01(l.equipped),
            l.extra ? str(JSON.stringify(l.extra), 500) : null
        ));
        try {
            await db.batch(batch);
        } catch {
            // 同じく、失敗しても本体は残す。
        }
    }

    return json({ ok: true, id: reportId });
}

// 動作確認用。ブラウザから開いたときに生存確認できる。
export async function onRequestGet() {
    return json({ ok: true, service: 'great-railway-telemetry', method: 'POST /api/report' });
}
