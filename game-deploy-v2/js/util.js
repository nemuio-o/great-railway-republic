// ==========================================================
// 共通ユーティリティ（数値丸め・表示フォーマット）
// ----------------------------------------------------------
// 全スクリプトから参照される純関数を集約する。
// 副作用やゲーム状態（state）への依存は持たせない。
// ==========================================================
function toNonNegativeInt(value) {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n > 0 ? n : 0;
}
function clampInt(value, min, max, fallback) {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n))
        return fallback === undefined ? min : fallback;
    return Math.max(min, Math.min(max, n));
}
// Infinity を上限へ丸める。NaN は 0。資金・倍率の安全弁として使う。
function clampFinite(value, max) {
    const n = Number(value);
    if (Number.isNaN(n))
        return 0;
    if (n === Infinity)
        return max;
    if (n === -Infinity)
        return -max;
    return Math.min(n, max);
}
// 数値の表示用短縮。1,200 → 1.2K / 3,400,000 → 3.4M。
// 桁が増えてもUIの幅を食わないように、全体でこの関数を通す。
function formatNumber(value) {
    const n = Math.round(Number(value) || 0);
    const abs = Math.abs(n);
    // 終盤の勢力は HP が 1e21 を超えるため、T より上も短縮する。
    // 未対応だと "2.15e+21" のように指数表記がそのまま出てしまう。
    if (abs >= 1e21)
        return `${(n / 1e21).toFixed(abs >= 1e22 ? 0 : 1)}Zz`;
    if (abs >= 1e18)
        return `${(n / 1e18).toFixed(abs >= 1e19 ? 0 : 1)}E`;
    if (abs >= 1e15)
        return `${(n / 1e15).toFixed(abs >= 1e16 ? 0 : 1)}P`;
    if (abs >= 1e12)
        return `${(n / 1e12).toFixed(abs >= 1e13 ? 0 : 1)}T`;
    if (abs >= 1e9)
        return `${(n / 1e9).toFixed(abs >= 1e10 ? 0 : 1)}B`;
    if (abs >= 1e6)
        return `${(n / 1e6).toFixed(abs >= 1e7 ? 0 : 1)}M`;
    if (abs >= 1e4)
        return `${Math.round(n / 1e3)}K`;
    if (abs >= 1e3)
        return `${(n / 1e3).toFixed(1)}K`;
    return `${n}`;
}
// 通貨表記。ゲーム内の金額はすべて $ で表す。
function formatMoney(value) {
    return `$${formatNumber(value)}`;
}
