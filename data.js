// 風力階級よみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、気象庁「予報用語 風」の気象庁の風力階級表（風力・相当風速・備考）と「風の強さと吹き方」の注に書いてあることだけ
// （2026-11-26 に読んだ。要点は共有フォルダ games/fuuryoku-research.md）。
// 扱うのは「風速（10分間の平均）から風力0〜12を当てる」ことと、表の備考（どの海上警報に相当するか）だけ。
// 風の強さの予報用語（やや強い風など。予報ことばよみ yohou-kotoba）・台風（台風よみ taifu-yomi）・toppu-yomi とは重ねない。
// 1問は、平均風速（m/s かノット）を見て風力を選ぶ（正解したら2段目「表の備考では、どの海上警報に相当？」）か、風力と風速の決まりの問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    kaze: ["気象庁「予報用語 風」", "https://www.jma.go.jp/jma/kishou/know/yougo_hp/kaze.html"],
    kazehyo: ["気象庁「風の強さと吹き方」", "https://www.jma.go.jp/jma/kishou/know/yougo_hp/kazehyo.html"],
  };

  // 気象庁の風力階級表：風力ごとの相当風速（m/s）の下の端（以上）。上の端は次の風力の下の端（未満）。風力12は32.7以上
  const MS = [0, 0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  // 同じ表のノット（以上）。風力0は1ノット未満、風力12は64ノット以上
  const KT = [0, 1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64];
  const LEVELS = MS.map((_, i) => `風力${i}`);
  const stageOf = (v, t) => { const T = t === "kt" ? KT : MS; let s = 0; for (let i = 0; i < T.length; i++) if (v >= T[i]) s = i; return s; };
  const f1 = (x) => x.toFixed(1);
  const RANGE = MS.map((m, i) => (i === 12 ? `${f1(m)}m/s以上` : i === 0 ? `0.3m/s未満` : `${f1(m)}m/s以上${f1(MS[i + 1])}m/s未満`));

  // 2段目「表の備考では、どの海上警報に相当？」の5つ（気象庁の風力階級表の備考の列。風力6までは備考なし）。
  // sub に風力を書かない（書くと1段目の答えから2段目が分かる。fuuryoku-yomi #1 の CodeRabbit）
  const GROUPS = {
    nashi: { name: "備考なし", sub: "表の備考の列が空いている" },
    kaze: { name: "海上風警報", sub: "海上警報のひとつ" },
    kyofu: { name: "海上強風警報", sub: "海上警報のひとつ" },
    bofu: { name: "海上暴風警報", sub: "海上警報のひとつ" },
    taifu: { name: "海上暴風警報または海上台風警報", sub: "どちらかの海上警報" },
  };
  const GRP_WHY = {
    nashi: "気象庁の風力階級表の備考の列は、風力0から6までは空いています。海上警報に相当すると書いてあるのは風力7からです。",
    kaze: "気象庁の風力階級表の備考では、風力7（13.9m/s以上17.2m/s未満）が海上風警報に相当します。",
    kyofu: "気象庁の風力階級表の備考では、風力8と風力9（17.2m/s以上24.5m/s未満）が海上強風警報に相当します。",
    bofu: "気象庁の風力階級表の備考では、風力10と風力11（24.5m/s以上32.7m/s未満）が海上暴風警報に相当します。",
    taifu: "気象庁の風力階級表の備考では、風力12（32.7m/s以上）が海上暴風警報または海上台風警報に相当します。",
  };
  const grpOf = (s) => (s <= 6 ? "nashi" : s === 7 ? "kaze" : s <= 9 ? "kyofu" : s <= 11 ? "bofu" : "taifu");

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  const MEDIA = { kansoku: "観測の記録", yoho: "船の天気メモ", kimari: "風速の決まり", hyou: "風力階級表" };
  const sp = (v, t) => (t === "kt" ? `${v}ノット` : `${f1(v)}m/s`);

  // 風力の選び肢：やさしいは3つ（答えのとなりは入れない）、ふつう・むずかしいは4つ。むずかしいは答えのとなりを必ず入れる
  function distract(R, a, lv) {
    const all = LEVELS.map((_, i) => i).filter((i) => i !== a), nb = all.filter((i) => Math.abs(i - a) === 1), far = all.filter((i) => Math.abs(i - a) >= 2);
    if (lv === 0) return pickN(R, far, 2);
    if (lv === 2) { const n1 = pickN(R, nb, 1); return [...n1, ...pickN(R, all.filter((i) => !n1.includes(i)), 2)]; }
    return pickN(R, all, 3);
  }
  // 問いの言い方（v は風速の文字）
  const SIT = [
    (v) => `10分間の平均風速が${v}。気象庁の風力階級表では風力いくつ？`,
    (v) => `観測所の記録：平均風速${v}。風力は？`,
    (v) => `船の天気メモに「平均風速${v}」。風力階級でいうと？`,
    (v) => `平均風速${v}の風。風力はいくつ？`,
  ];
  function lvl(v, t) {
    const st = stageOf(v, t);
    return (R, lv) => {
      const si = ri(R, 0, SIT.length - 1), ds = distract(R, st, lv);
      return { type: "act", media: si === 2 ? MEDIA.yoho : MEDIA.kansoku, q: SIT[si](sp(v, t)), opts: shuffle(R, [st, ...ds]).map((i) => LEVELS[i]), ans: LEVELS[st], rev: false, v: `${si}:${ds.join(".")}` };
    };
  }
  // 風速の問題。id は m/s なら v<10倍の数>、ノットなら k<ノット>
  const T = (lv, v, look, t) => {
    const st = stageOf(v, t), g = grpOf(st), id = t === "kt" ? `k${v}` : `v${Math.round(v * 10)}`;
    const why = t === "kt"
      ? `気象庁の風力階級表では、${KT[st]}ノット以上${st === 12 ? "" : `${KT[st + 1]}ノット未満`}が風力${st}です。${v}ノットはこの範囲に入ります。`
      : `気象庁の風力階級表では、${RANGE[st]}が風力${st}です。${f1(v)}m/sはこの範囲に入ります。`;
    return { id, lv, a: st, ans: LEVELS[st], grp: g, col: "kansoku", name: `${sp(v, t)}：${LEVELS[st]}`, look, key: `風力${st}は${RANGE[st]}${t === "kt" ? `（${KT[st]}ノット以上${st === 12 ? "" : `${KT[st + 1]}ノット未満`}）` : ""}です。`,
      why, src: ["kaze"], make: lvl(v, t), v, t: t || "ms" };
  };
  // 決まりの問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方
  function fact(col, sit, ans, ws) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = pickN(R, ws, lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA[col], q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => ws.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, col, src, name, look, key, why, sit, ans, ws) => ({ id, lv, a: -1, ans, grp: null, col, name, look, key, why, src: [src], make: fact(col, sit, ans, ws) });

  const KINDS = [
    // ---- やさしい ----
    T(0, 0.1, "いちばん弱い風力です。"),
    T(0, 4.5, "3.4m/sから5.5m/sの間です。"),
    T(0, 9.0, "8.0m/sから10.8m/sの間です。"),
    T(0, 15.0, "海上風警報に相当する風力です。"),
    T(0, 40.0, "表のいちばん上の風力です。"),
    F("heikin", 0, "kimari", "kaze", "風速は10分間の平均", "短い時間の値ではありません。", "風速は、10分間の平均の風の速さです。",
      "気象庁の予報用語では、風速は10分間の平均です。風力階級表の相当風速も、この平均風速で見ます。",
      ["気象庁の「風速」は、何分間の平均？", "風力を決めるときの風速は、どれだけの時間の平均？", "平均風速は何分間の平均？"], "10分間", ["1分間", "3秒間", "1時間", "24時間", "30分間"]),
    F("seion", 0, "hyou", "kaze", "風力0は静穏", "風がほとんど無い状態の言い方です。", "風力0（0.3m/s未満）を静穏といいます。",
      "気象庁の予報用語では、風力0（風速0.3m/s未満）を静穏といいます。",
      ["風力0の風の状態を何という？", "風速0.3m/s未満（風力0）の言い方は？", "気象庁の予報用語で、風力0は？"], "静穏", ["猛烈", "暴風", "なぎ", "強風", "疾風"]),
    F("max12", 0, "hyou", "kaze", "いちばん大きい風力は12", "0から数えます。", "気象庁の風力階級表の風力は0から12までで、風力12は32.7m/s以上です。",
      "気象庁の風力階級表の風力は0から12までです。風力12は相当風速32.7m/s以上です。",
      ["気象庁の風力階級表で、いちばん大きい風力は？", "風力階級表の風力は0からいくつまで？", "32.7m/s以上の風は風力いくつ？"], "風力12", ["風力10", "風力7", "風力20", "風力100", "風力5"]),
    // ---- ふつう ----
    T(1, 1.0, "0.3m/sから1.6m/sの間です。"),
    T(1, 2.5, "1.6m/sから3.4m/sの間です。"),
    T(1, 7.0, "5.5m/sから8.0m/sの間です。"),
    T(1, 12.0, "10.8m/sから13.9m/sの間です。"),
    T(1, 19.0, "海上強風警報に相当する風力の1つ目です。"),
    T(1, 22.0, "20.8m/sから24.5m/sの間です。"),
    T(1, 26.0, "海上暴風警報に相当する風力の1つ目です。"),
    T(1, 30.0, "28.5m/sから32.7m/sの間です。"),
    F("shunkan", 1, "kimari", "kazehyo", "瞬間風速は3秒間の平均", "10分間の平均より、ずっと短い時間です。", "平均風速は10分間の平均、瞬間風速は3秒間の平均です。",
      "気象庁「風の強さと吹き方」の注では、平均風速は10分間の平均、瞬間風速は3秒間の平均です。",
      ["瞬間風速は、何秒間の平均？", "気象庁の瞬間風速は、どれだけの時間の平均？", "平均風速は10分間。では瞬間風速は？"], "3秒間", ["10分間", "1分間", "30秒間", "0.1秒間", "1時間"]),
    F("bai15", 1, "kimari", "kazehyo", "瞬間風速は平均風速の1.5倍程度が多い", "風はいつも強くなったり弱くなったりします。", "瞬間風速は、平均風速の1.5倍程度になることが多いです。",
      "気象庁「風の強さと吹き方」の注では、風の吹き方は絶えず強弱が変わり、瞬間風速は平均風速の1.5倍程度になることが多いとしています。",
      ["瞬間風速は、平均風速の何倍程度になることが多い？", "平均風速と瞬間風速。多くの場合、瞬間風速はどのくらい？", "気象庁の注で、瞬間風速が平均風速の何倍程度になることが多いとある？"], "1.5倍程度", ["同じ", "半分程度", "10倍程度", "100倍程度", "0.1倍程度"]),
    F("knot", 1, "hyou", "kaze", "風力階級表はノットでも書いてある", "船や飛行機でよく使う速さの単位です。", "気象庁の風力階級表は、相当風速をm/sとノットの両方で示しています。",
      "気象庁の風力階級表は、風力ごとの相当風速をm/sとノットの両方で示しています。たとえば風力7は28ノット以上34ノット未満です。",
      ["気象庁の風力階級表で、相当風速はm/sのほかに何で書いてある？", "風力階級表は、相当風速をm/sのほかに何の単位で示している？", "風力7は「28以上34未満」。この単位は？"], "ノット", ["km/h", "マイル", "ヘクトパスカル", "ミリメートル", "度"]),
    F("hyou", 1, "hyou", "kaze", "風力は気象庁風力階級表による尺度", "表の名前を答えます。", "風力は、気象庁風力階級表による風速の尺度です。",
      "気象庁の予報用語では、風力を「気象庁風力階級表による風速の尺度」としています。",
      ["風力を決めているのは、何という表？", "風力0〜12を決めている表は？", "気象庁の予報用語で、風力のもとになる表は？"], "気象庁風力階級表", ["震度階級表", "警戒レベルの表", "雨の強さと降り方の表", "天気図記号の表", "潮位表"]),
    // ---- むずかしい ----
    T(2, 0.3, "0.3m/sちょうどは「以上」の側です。"),
    T(2, 10.8, "10.8m/sちょうどは「以上」の側です。"),
    T(2, 13.9, "13.9m/sちょうどは「以上」の側です。"),
    T(2, 17.2, "17.2m/sちょうどは「以上」の側です。"),
    T(2, 28.5, "28.5m/sちょうどは「以上」の側です。"),
    T(2, 32.7, "32.7m/sちょうどは「以上」の側です。"),
    T(2, 30, "ノットの表で28以上34未満です。", "kt"),
    T(2, 50, "ノットの表で48以上56未満です。", "kt"),
    F("sanbai", 2, "kimari", "kazehyo", "不安定なときは瞬間風速が3倍以上にも", "1.5倍程度が多いのは、ふつうのときです。", "大気の状態が不安定なときなどは、瞬間風速が平均風速の3倍以上になることがあります。",
      "気象庁「風の強さと吹き方」の注では、瞬間風速は平均風速の1.5倍程度が多いものの、大気の状態が不安定な場合等は3倍以上になることがあるとしています。",
      ["気象庁の注で、不安定なときの瞬間風速は平均風速の何倍以上と書いてある？", "大気が不安定なときの瞬間風速。気象庁の注に書いてある倍率は？", "気象庁の注にある「大気の状態が不安定な場合等」の瞬間風速は？"], "3倍以上", ["10倍以上", "20倍以上", "100倍以上", "50倍以上", "1000倍以上"]),
    F("chikei", 2, "kimari", "kazehyo", "その場所の風速は観測所の値と大きくちがうことがある", "風は地形や建物で変わります。", "風速は地形や周りの建物などに影響されるので、その場所の風速は近くの観測所の値と大きく異なることがあります。",
      "気象庁「風の強さと吹き方」の注では、風速は地形や周りの建物などに影響されるとしています。そのため、その場所の風速は、近くの観測所の値と大きく異なることがあります。",
      ["その場所の風速が、近くの観測所の値と大きく異なることがあるのはなぜ？", "気象庁の注で、風速が場所によってちがう理由は？", "観測所の風速と、自分のいる所の風速。ちがうことがあるのは？"], "地形や周りの建物に影響されるから", ["観測所の時計がずれるから", "風速は毎日決め直すから", "観測所は空の上にあるから", "風力階級表が地域ごとにちがうから", "雨が降ると測れないから"]),
    F("kijun", 2, "kimari", "kazehyo", "警報・注意報の基準は地域によって異なる", "全国で1つの数ではありません。", "強風注意報・暴風警報などの基準は、地域によって異なります。",
      "気象庁「風の強さと吹き方」の注では、警報や注意報の基準は地域によって異なるとしています。",
      ["強風注意報や暴風警報の基準は、どう決まっている？", "気象庁の注で、警報や注意報の基準について正しいのは？", "暴風警報の基準の風速は？"], "地域によって異なる", ["全国どこでも同じ", "風力7と決まっている", "その日の天気で毎回決める", "海の上だけ決まっている", "基準は無い"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "v45|2026-11-27:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;
    if (!k) return null;
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2026-12-24 から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2026-12-24";
  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const FRY = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, LEVELS, RANGE, ORGS: LEVELS, MS, KT, MEDIA, stageOf, grpOf, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = FRY; else root.FRY = FRY;
})(typeof self !== "undefined" ? self : this);
