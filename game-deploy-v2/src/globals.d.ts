// Legacy ブラウザグローバル型の緩和（段階的TS化用）。
interface Window {
    webkitAudioContext: any;
    msCrypto: any;
    __fallbackInstallId: any;
    __fallbackSeq: any;
}
interface Element {
    dataset: any;
    style: any;
    title: any;
    hidden: any;
    select(): void;
    disabled: boolean;
    value: any;
    checked: boolean;
    src: any;
    width: number;
    height: number;
    tabIndex: number;
    getContext(type: string): any;
    closest(selectors: string): any;
    _timer: any;
}
interface HTMLElement {
    _timer: any;
}
interface EventTarget {
    dataset: any;
    closest(selectors: string): any;
}
interface Event {
    key: string;
}
