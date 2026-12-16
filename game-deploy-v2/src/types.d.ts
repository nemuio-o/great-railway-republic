// ドメイン型（段階的TS化用：既存フィールドは必須/任意を緩めに定義）。
interface Faction {
    id: string;
    name: string;
    world?: string;
    subtitle?: string;
    stageCount?: number;
    isTutorial?: boolean;
    isEndless?: boolean;
    secretUntilUnlocked?: boolean;
    unlockRelic?: string;
    globalStageOffset?: number;
    campaignOrder?: number;
    powerMult?: number;
    rewardMult?: number;
    themeColor?: string;
    skyTop?: string;
    skyBottom?: string;
    bosses?: { mid?: string; n10?: string; n20?: string; final?: string };
    cutinQuote?: string;
    desc?: string;
    [key: string]: any;
}

interface EnemyType {
    id: string;
    name: string;
    attr: string;
    hp: number;
    speed: number;
    reward: number;
    damage: number;
    color?: string;
    radius?: number;
    isBoss?: boolean;
    isGrandBoss?: boolean;
    isWeatherBoss?: boolean;
    weatherKey?: string;
    powerMult?: number;
    [key: string]: any;
}

interface Collectible {
    id: string;
    sourceType: string;
    bossId?: string;
    name: string;
    icon?: string;
    color?: string;
    dropRate?: number;
    effectType?: string;
    perLv?: number;
    maxLevel?: number;
    weatherKey?: string;
    weatherPermanent?: string;
    weatherPermanent2?: string;
    effectText: (lv: number) => string;
    lore?: string;
    [key: string]: any;
}
