-- 大鉄道共和国 プレイ情報（レベル調整用テレメトリ）
--
-- 目的: 「プレステージできない」「ここで詰まる」を推測ではなく数字で見る。
-- 個人を特定する情報は保存しない（端末IDはランダム生成のローカルIDのみ）。

-- 送信1回ぶんのスナップショット。
CREATE TABLE IF NOT EXISTS play_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    received_at TEXT NOT NULL DEFAULT (datetime('now')),

    -- 端末ごとの匿名ID（localStorage に生成した乱数）。同じ人の推移を見るため。
    install_id TEXT NOT NULL,
    -- 1端末内での送信回数。重複送信の判別に使う。
    report_seq INTEGER NOT NULL DEFAULT 1,

    -- ビルド（どのバージョンの計測か）
    build_id TEXT,
    game_version TEXT,

    -- 進行
    play_time_ms INTEGER NOT NULL DEFAULT 0,
    prestige_count INTEGER NOT NULL DEFAULT 0,
    sephiroth_shards INTEGER NOT NULL DEFAULT 0,
    gold INTEGER NOT NULL DEFAULT 0,

    -- 現在地
    faction_id TEXT,
    faction_name TEXT,
    stage INTEGER,
    max_reached INTEGER,

    -- プレステージ診断（詰まりの切り分け）
    prestige_tab_unlocked INTEGER,
    prestige_can INTEGER,
    prestige_gain INTEGER,
    prestige_blocked_by TEXT,
    prestige_raw_score REAL,

    -- 戦闘状況
    in_wave INTEGER NOT NULL DEFAULT 0,
    wave_queue_remaining INTEGER NOT NULL DEFAULT 0,
    enemies_alive INTEGER NOT NULL DEFAULT 0,

    -- 生存性・攻撃圧力（バランス調整用）
    hp REAL,
    max_hp REAL,
    hp_pct REAL,
    wave_elapsed_ms INTEGER NOT NULL DEFAULT 0,
    total_defeats INTEGER NOT NULL DEFAULT 0,
    damage_taken_total REAL,
    fleet_dps REAL,

    -- 画面環境（レイアウト不具合の切り分けに必要）
    viewport_w INTEGER,
    viewport_h INTEGER,
    user_agent TEXT,
    is_standalone INTEGER,

    -- 端末内のオート設定など
    game_speed REAL,
    auto_march INTEGER,
    weather TEXT,

    -- 将来の項目追加に備えた自由枠（JSON文字列）
    extra_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_play_reports_install ON play_reports(install_id, report_seq);
CREATE INDEX IF NOT EXISTS idx_play_reports_received ON play_reports(received_at);
CREATE INDEX IF NOT EXISTS idx_play_reports_blocked ON play_reports(prestige_blocked_by);
CREATE INDEX IF NOT EXISTS idx_play_reports_faction_stage ON play_reports(faction_id, stage);

-- 出現中の敵を「種類別・残HP」で1行ずつ。
-- 「どの敵で詰まっているか」を集計するための本体。
CREATE TABLE IF NOT EXISTS play_report_enemies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL,
    enemy_id TEXT NOT NULL,
    enemy_name TEXT,
    attr TEXT,
    is_boss INTEGER NOT NULL DEFAULT 0,
    count INTEGER NOT NULL DEFAULT 0,
    hp INTEGER NOT NULL DEFAULT 0,
    max_hp INTEGER NOT NULL DEFAULT 0,
    min_hp_pct REAL,
    FOREIGN KEY (report_id) REFERENCES play_reports(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_report_enemies_report ON play_report_enemies(report_id);
CREATE INDEX IF NOT EXISTS idx_report_enemies_enemy ON play_report_enemies(enemy_id);

-- レベル情報。武装・セフィラ・戦術・鹵獲を1テーブルに寄せ、
-- 種類ごとの集計を簡単にする（項目追加にも強い）。
CREATE TABLE IF NOT EXISTS play_report_levels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL,
    -- weapon / sephirah / tactic / escort / armor / tree
    category TEXT NOT NULL,
    item_id TEXT,
    item_name TEXT,
    level INTEGER,
    rarity TEXT,
    plus INTEGER,
    equipped INTEGER NOT NULL DEFAULT 0,
    extra TEXT,
    FOREIGN KEY (report_id) REFERENCES play_reports(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_report_levels_report ON play_report_levels(report_id);
CREATE INDEX IF NOT EXISTS idx_report_levels_category ON play_report_levels(category, item_id);
