/* ══════════════════════════════════════════════════════════════════
   2027 신년운세 맛보기 — 사주 계산 + 화면
   · 년주: 입춘 기준 / 월주: 12절(節) 기준 / 일주: 율리우스일 / 시주: 오시법
   · 음력↔양력: data.js 의 한국 음력 테이블(1939~2031)
   · 자시는 23:00~23:59(야자시)와 00:00~00:59를 따로 받는다.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  /* ── 기본 상수 ─────────────────────────────── */
  const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const GAN_KO = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
  const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const ZHI_KO = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
  const EL = ["목", "화", "토", "금", "수"];
  const EL_HANJA = ["木", "火", "土", "金", "水"];
  const EL_YANG = ["양목", "양화", "양토", "양금", "양수"];
  const EL_YIN = ["음목", "음화", "음토", "음금", "음수"];
  const EL_CLS = ["el-wood", "el-fire", "el-earth", "el-metal", "el-water"];
  const EL_COLOR = ["#74bf8e", "#e2705f", "#d5a560", "#c8cedd", "#6a90cf"];
  const GAN_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const ZHI_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  const ZHI_GAN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 지지 본기(지장간 주기)
  const ZODIAC = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];

  /* 받침에 맞춘 조사 */
  function josa(word, kind) {
    const s = String(word);
    const code = s.charCodeAt(s.length - 1) - 0xac00;
    const hasJong = code >= 0 && code <= 11171 ? code % 28 !== 0 : false;
    if (kind === "wa") return word + (hasJong ? "과" : "와");
    if (kind === "i") return word + (hasJong ? "이" : "가");
    if (kind === "eun") return word + (hasJong ? "은" : "는");
    return word;
  }

  /* ── 날짜 유틸 (모두 KST 벽시계 기준 naive) ── */
  const serial = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);

  function jdn(y, m, d) {
    const a = Math.floor((14 - m) / 12);
    const yy = y + 4800 - a;
    const mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) -
      Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }

  /* ── 절기 ──────────────────────────────────── */
  // window.JIE[y]: 'MMDDhhmm' × 12 — 소한·입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설
  const JIE_NAMES = ["소한", "입춘", "경칩", "청명", "입하", "망종", "소서", "입추", "백로", "한로", "입동", "대설"];
  function jieParts(y) {
    const s = window.JIE[y];
    if (!s) return null;
    const out = [];
    for (let i = 0; i < 12; i++) {
      const c = s.substr(i * 8, 8);
      out.push({
        i,
        name: JIE_NAMES[i],
        m: +c.substr(0, 2),
        d: +c.substr(2, 2),
        h: +c.substr(4, 2),
        mi: +c.substr(6, 2),
        ts: Date.UTC(y, +c.substr(0, 2) - 1, +c.substr(2, 2), +c.substr(4, 2), +c.substr(6, 2))
      });
    }
    return out;
  }
  // 절기 인덱스 -> 월지. 0(소한)=축, 1(입춘)=인, ... 11(대설)=자
  const jieToZhi = (i) => (i === 0 ? 1 : (i + 1) % 12);

  /* ── 음력 ↔ 양력 ──────────────────────────── */
  const LUNAR = window.LUNAR || [];
  const LROW = {};
  LUNAR.forEach((r) => { LROW[r[0]] = r; });

  function lunarMonths(year) {
    const r = LROW[year];
    if (!r) return null;
    const [, first, bits, leapm, n] = r;
    const [fy, fm, fd] = first.split("-").map(Number);
    let cur = serial(fy, fm, fd);
    const rows = [];
    for (let i = 0; i < n; i++) {
      const days = (bits >> i) & 1 ? 30 : 29;
      let month, leap;
      if (leapm === 0) { month = i + 1; leap = false; }
      else if (i <= leapm - 1) { month = i + 1; leap = false; }
      else if (i === leapm) { month = leapm; leap = true; }
      else { month = i; leap = false; }
      rows.push({ month, leap, start: cur, days });
      cur += days;
    }
    return rows;
  }

  function lunarToSolar(y, m, leap, d) {
    const rows = lunarMonths(y);
    if (!rows) return null;
    const row = rows.find((r) => r.month === m && r.leap === !!leap);
    if (!row || d > row.days) return null;
    const t = row.start + d - 1;
    const dt = new Date(t * 86400000);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  function solarToLunar(y, m, d) {
    const s = serial(y, m, d);
    let ly = y;
    if (!LROW[ly] || s < lunarMonths(ly)[0].start) ly = y - 1;
    const rows = lunarMonths(ly);
    if (!rows) return null;
    for (const r of rows) {
      if (s >= r.start && s < r.start + r.days) {
        return { y: ly, m: r.month, leap: r.leap, d: s - r.start + 1 };
      }
    }
    return null;
  }

  /* ── 사주 세우기 ──────────────────────────── */
  function buildSaju(y, m, d, hour) {
    const t = Date.UTC(y, m - 1, d, hour === null || hour === undefined ? 12 : hour, 0);
    const jieY = jieParts(y);
    if (!jieY) throw new Error("연도 범위를 벗어났습니다");

    /* 년주 — 입춘 기준 */
    const lichun = jieY.find((j) => j.i === 1).ts;
    const yearForPillar = t < lichun ? y - 1 : y;
    const yGan = ((yearForPillar - 4) % 10 + 10) % 10;
    const yZhi = ((yearForPillar - 4) % 12 + 12) % 12;

    /* 월주 — 마지막으로 지난 節 */
    const cands = [];
    const prev = jieParts(y - 1);
    if (prev) cands.push({ ...prev.find((j) => j.i === 11), year: y - 1 }); // 전년 대설(자월)
    jieY.forEach((j) => cands.push({ ...j, year: y }));
    cands.sort((a, b) => a.ts - b.ts);
    let last = null;
    for (const c of cands) if (c.ts <= t) last = c;
    if (!last) throw new Error("월주 계산 실패");
    const mZhi = jieToZhi(last.i);
    const inOrder = (mZhi - 2 + 12) % 12; // 인월 = 0
    const mGan = (yGan * 2 + 2 + inOrder) % 10;

    /* 일주 — 율리우스일 (밤 11시 이후는 다음 날) */
    const shift = hour !== null && hour !== undefined && hour >= 23 ? 1 : 0;
    const dayIdx = ((jdn(y, m, d) + shift + 49) % 60 + 60) % 60;
    const dGan = dayIdx % 10;
    const dZhi = dayIdx % 12;

    /* 시주 — 오시법 */
    let hGan = null, hZhi = null;
    if (hour !== null && hour !== undefined) {
      hZhi = Math.floor(((hour + 1) % 24) / 2);
      hGan = (dGan * 2 + hZhi) % 10;
    }

    return {
      y: { g: yGan, z: yZhi },
      mo: { g: mGan, z: mZhi },
      d: { g: dGan, z: dZhi },
      h: hGan === null ? null : { g: hGan, z: hZhi },
      meta: {
        yearForPillar,
        solarTerm: last.name,
        jieTs: last.ts,
        lichunTs: lichun
      }
    };
  }

  /* ── 오행·십신 ────────────────────────────── */
  const gen = (e) => (e + 1) % 5;       // 생: 목->화->토->금->수
  const kè = (e) => (e + 2) % 5;        // 극: 목->토->수->화->금

  function tenGod(dayGan, otherGan) {
    const de = GAN_EL[dayGan], oe = GAN_EL[otherGan];
    const samePolarity = dayGan % 2 === otherGan % 2;
    if (de === oe) return samePolarity ? "비견" : "겁재";
    if (gen(de) === oe) return samePolarity ? "식신" : "상관";
    if (kè(de) === oe) return samePolarity ? "편재" : "정재";
    if (kè(oe) === de) return samePolarity ? "편관" : "정관";
    return samePolarity ? "편인" : "정인";
  }

  function elementStats(sj) {
    const cnt = [0, 0, 0, 0, 0];
    const chars = [];
    ["y", "mo", "d", "h"].forEach((k) => {
      if (!sj[k]) return;
      cnt[GAN_EL[sj[k].g]]++;
      cnt[ZHI_EL[sj[k].z]]++;
      chars.push({ el: GAN_EL[sj[k].g] }, { el: ZHI_EL[sj[k].z] });
    });
    const total = chars.length;
    const pct = cnt.map((c) => Math.round((c / total) * 100));
    // 신강/신약: 일간을 돕는 기운(비겁+인성) 비율
    const de = GAN_EL[sj.d.g];
    const support = cnt[de] + cnt[(de + 4) % 5];
    const ratio = support / total;
    const strong = ratio >= 0.5;
    let max = 0, min = 0;
    cnt.forEach((c, i) => { if (c > cnt[max]) max = i; if (c < cnt[min]) min = i; });
    return { cnt, pct, total, ratio, strong, max, min, de };
  }

  /* ── 문장 콘텐츠 ──────────────────────────── */
  const DAY_MASTER = [
    { img: "큰 나무", line: "한번 세운 방향을 오래 밀고 가는 사람" },
    { img: "휘어 자라는 덩굴", line: "돌아가면서도 결국 목적한 자리에 닿는 사람" },
    { img: "한낮의 해", line: "밝게 드러내고 숨기는 데 약한 사람" },
    { img: "촛불과 별빛", line: "좁고 깊게 비추며 한 사람에게 오래 마음을 쓰는 사람" },
    { img: "큰 산", line: "한번 앉은 자리를 쉽게 옮기지 않는 사람" },
    { img: "기름진 밭", line: "주변을 살피며 빈틈을 조용히 메우는 사람" },
    { img: "도끼와 칼날", line: "기준을 세우고 잘라내는 결단이 빠른 사람" },
    { img: "보석과 바늘", line: "섬세한 기준으로 대충 넘기지 못하는 사람" },
    { img: "큰 강", line: "넓게 흐르며 사람과 정보를 크게 모으는 사람" },
    { img: "이슬과 시냇물", line: "겉은 순해도 결정할 때 단단한 사람" }
  ];

  const TRAIT_GAN = [
    "일단 시작하면 멈추기 어려운 사람입니다. 벌여 놓은 일을 어떻게든 매듭짓고, 중간에 방향을 바꾸라는 말을 답답해합니다.",
    "눈치가 빠르고 사람 사이를 부드럽게 잇습니다. 다투기보다 분위기를 정리해 상황을 넘기는 쪽입니다.",
    "감정이 얼굴에 먼저 나옵니다. 좋으면 크게 웃고 아니면 바로 말해서, 주변에서 속을 알기 쉬운 사람입니다.",
    "겉으로는 조용한데 챙기는 건 끝까지 챙깁니다. 한 사람에게 오래 마음을 쓰고, 그 마음을 좀처럼 말로 꺼내지 않습니다.",
    "한번 정한 자리는 쉽게 옮기지 않습니다. 남들이 흔들려도 끝까지 서 있어서 신뢰가 뒤늦게 쌓이는 편입니다.",
    "말없이 정리해 두고 나중에 조용히 인정받습니다. 일이 틀어지기 전에 미리 손을 쓰는 쪽입니다.",
    "결론부터 말합니다. 돌려 말하기보다 기준을 세우고 잘라내는 게 편해서, 때로 무뚝뚝하다는 말을 듣습니다.",
    "기준이 섬세합니다. 대충 넘기기보다 마음에 안 들면 혼자 다시 고치고, 그 과정에서 시간을 많이 씁니다.",
    "계획을 크게 잡습니다. 사람과 정보를 넓게 모으고, 여러 가지를 동시에 굴리는 쪽입니다.",
    "속으로 오래 생각합니다. 겉으론 순해 보이는데 결정할 때는 의외로 단단하고, 한번 닫으면 잘 안 엽니다."
  ];

  const TRAIT_STRONG =
    "기운이 나를 받쳐 주는 쪽이 더 많습니다(신강). 내 기준으로 밀고 나가는 힘이 세서, 남의 속도를 기다려야 하는 자리에서 손해를 봅니다.";
  const TRAIT_WEAK =
    "기운이 나를 빼 가는 쪽이 더 많습니다(신약). 주변 흐름에 민감하게 반응하는 대신, 결정을 미루다 기회를 흘리기 쉽습니다.";

  const TRAIT_LACK = {
    0: "새로운 걸 시작하는 문턱에서 자꾸 멈칫합니다. 작게라도 '첫 시도'를 먼저 해 두면 그달 흐름이 열립니다.",
    1: "표현을 아끼는 편이라 성과가 있어도 티가 잘 안 납니다. 한 번씩 드러내는 자리를 만들어야 인정이 붙습니다.",
    2: "중심을 잡는 힘이 약해 남의 일정에 끌려가기 쉽습니다. '이번 주에 안 하는 일'을 정해 두면 흔들림이 줄어듭니다.",
    3: "끝맺음을 못 해 벌여 놓은 일이 쌓입니다. 마무리 날짜를 먼저 정하는 습관이 돈을 지킵니다.",
    4: "쉬지 않고 굴리다 지치는 편입니다. 멈추고 채우는 시간을 일정에 넣어야 다음 판이 커집니다."
  };

  // 2027 정미년(丁未) — 천간 丁이 일간에게 어떤 십신인지로 키워드
  const YEAR_2027 = {
    비견: { kw: "다시 세우는 해", sub: "내 힘으로 판을 새로 짜는 흐름입니다. 누구에게 기대기보다 직접 손대는 쪽이 결과로 남습니다." },
    겁재: { kw: "사람을 가려야 버는 해", sub: "돈이 오가는 자리에 사람이 많이 붙습니다. 같이 벌되 보증과 지분은 반드시 서류로 남기세요." },
    식신: { kw: "재능이 눈에 보이는 해", sub: "해 오던 것을 밖으로 꺼내면 값이 붙습니다. 丁의 표현 기운과 未의 저장 기운이 만나는 조합입니다." },
    상관: { kw: "말과 콘텐츠가 돈이 되는 해", sub: "입과 손으로 만든 것이 곧 매출이 됩니다. 다만 윗사람과 부딪히는 말은 한 번 걸러 내세요." },
    편재: { kw: "뜻밖의 현금이 들어오는 해", sub: "한 곳에 묶이지 않은 돈이 움직입니다. 크게 벌이는 대신 회수 시점을 정해 두는 게 관건입니다." },
    정재: { kw: "쌓는 돈이 모양을 갖는 해", sub: "한 번에 크게보다 매달 같은 금액이 쌓입니다. 未의 저장 기운이 맞물려 통장이 처음으로 남습니다." },
    편관: { kw: "자리가 바뀌는 해", sub: "책임이 갑자기 커지거나 소속이 달라지는 흐름입니다. 끝까지 버틴 사람에게 다음 자리가 따라옵니다." },
    정관: { kw: "이름이 오르고 계약이 붙는 해", sub: "문서로 인정받는 일이 생깁니다. 조건을 명확히 적어 두면 오래 갑니다." },
    편인: { kw: "혼자만의 공부가 무기가 되는 해", sub: "남들이 안 보는 걸 파고들 때 값이 나옵니다. 다만 생각이 길어져 실행이 늦어지지 않게 하세요." },
    정인: { kw: "배움과 지원이 들어오는 해", sub: "돈보다 먼저 도움과 정보가 들어옵니다. 받은 것을 기록해 두면 그게 다음 매출이 됩니다." }
  };

  const LOCKED_ITEMS = [
    ["12개월 월별 운세", "달마다 재물·관계 흐름"],
    ["재물·직업·연애·건강", "항목별 상세 분석"],
    ["돈이 풀리는 시기 / 새는 시기", "월 단위로 짚어 주는 표"],
    ["시기별 행동 가이드", "언제 무엇을 할지 순서로"]
  ];

  /* ── 결과 계산 ────────────────────────────── */
  function analyze(input) {
    const { y, m, d, hour, gender, name, cal, lunar } = input;
    const sj = buildSaju(y, m, d, hour);
    const st = elementStats(sj);
    const dayGan = sj.d.g;
    const tg2027 = tenGod(dayGan, 3); // 丁
    const kw = YEAR_2027[tg2027];

    // 대운 방향: 양남음녀 순행 / 음남양녀 역행
    const yangYear = sj.y.g % 2 === 0;
    const daewoon = gender === "M" || gender === "F"
      ? (yangYear === (gender === "M") ? "순행" : "역행")
      : null;

    // 조심할 달: 2027년 월지 중 일지와 충(沖)하는 달
    const clash = (sj.d.z + 6) % 12;
    let caution = null;
    const j2027 = jieParts(2027);
    for (let i = 0; i < 12; i++) {
      if (jieToZhi(j2027[i].i) === clash) {
        caution = { month: j2027[i].m };
        break;
      }
    }
    return { sj, st, dayGan, tg2027, kw, caution, daewoon, input };
  }

  /* ── DOM ──────────────────────────────────── */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
  const views = { home: $("#view-home"), form: $("#view-form"), loading: $("#view-loading"), result: $("#view-result") };

  function show(name) {
    Object.keys(views).forEach((k) => views[k].classList.toggle("is-active", k === name));
    window.scrollTo(0, 0);
    $("#ctaBar").classList.toggle("show", name === "result");
    document.body.classList.toggle("with-cta", name === "result");
  }

  /* 입력 상태 */
  const state = {
    cal: "solar",
    year: 1995, month: 5, day: 15,
    hour: null,      // 0~23, null = 모름
    gender: null,
    name: ""
  };
  let step = 1;

  /* 연·월·일 셀렉트 */
  const selY = $("#selYear"), selM = $("#selMonth"), selD = $("#selDay");

  function fillYears() {
    selY.innerHTML = "";
    for (let y = 2026; y >= 1940; y--) {
      const o = document.createElement("option");
      o.value = y; o.textContent = y + "년";
      selY.appendChild(o);
    }
  }
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

  function lunarYearMonths(y) { return lunarMonths(y) || []; }

  function fillMonths() {
    const y = +selY.value;
    selM.innerHTML = "";
    if (state.cal === "solar") {
      for (let m = 1; m <= 12; m++) {
        const o = document.createElement("option");
        o.value = m; o.textContent = m + "월";
        selM.appendChild(o);
      }
    } else {
      lunarYearMonths(y).forEach((r, idx) => {
        const o = document.createElement("option");
        o.value = idx;
        o.textContent = (r.leap ? "윤" : "") + r.month + "월";
        selM.appendChild(o);
      });
    }
  }

  function fillDays() {
    const y = +selY.value;
    selD.innerHTML = "";
    let n;
    if (state.cal === "solar") n = daysIn(y, +selM.value);
    else {
      const rows = lunarYearMonths(y);
      const row = rows[+selM.value];
      n = row ? row.days : 29;
    }
    for (let d = 1; d <= n; d++) {
      const o = document.createElement("option");
      o.value = d; o.textContent = d + "일";
      selD.appendChild(o);
    }
  }

  function syncDateSelects(preset) {
    if (preset) {
      selY.value = preset.y;
      fillMonths();
      if (state.cal === "solar") selM.value = preset.m;
      else {
        const rows = lunarYearMonths(preset.y);
        const idx = rows.findIndex((r) => r.month === preset.m && !!r.leap === !!preset.leap);
        selM.value = idx >= 0 ? idx : 0;
      }
      fillDays();
      selD.value = preset.d;
    } else {
      fillMonths(); fillDays();
    }
  }

  fillYears();
  syncDateSelects({ y: 1995, m: 5, d: 15 });

  // 연·월을 바꿔도 고른 월/일을 최대한 유지한다
  function rebuildDate({ monthChanged }) {
    const label = selM.selectedOptions[0] ? selM.selectedOptions[0].textContent : null;
    const day = selD.value;
    if (!monthChanged) fillMonths();
    if (!monthChanged && label) {
      const same = Array.prototype.slice.call(selM.options).filter((o) => o.textContent === label)[0];
      if (same) selM.value = same.value;
    }
    fillDays();
    const dayOpt = Array.prototype.slice.call(selD.options).filter((o) => o.value === day)[0];
    if (dayOpt) selD.value = day;
    else selD.value = selD.options[selD.options.length - 1].value;
  }
  selY.addEventListener("change", () => rebuildDate({ monthChanged: false }));
  selM.addEventListener("change", () => rebuildDate({ monthChanged: true }));

  $$(".toggle button").forEach((b) => {
    b.addEventListener("click", () => {
      if (b.dataset.cal === state.cal) return;
      // 양력 -> 음력: 현재 양력 날짜를 음력으로 바꿔서 보여 준다
      if (b.dataset.cal === "lunar") {
        const l = solarToLunar(+selY.value, +selM.value, +selD.value);
        $$(".toggle button").forEach((x) => x.classList.toggle("on", x === b));
        state.cal = "lunar";
        if (l) syncDateSelects({ y: l.y, m: l.m, d: l.d, leap: l.leap });
        else syncDateSelects();
        $("#calNote").textContent = "음력 " + (l && l.leap ? "윤달" : "날짜") + " 기준으로 계산합니다.";
      } else {
        const rows = lunarYearMonths(+selY.value);
        const row = rows[+selM.value];
        const s = row ? lunarToSolar(+selY.value, row.month, row.leap, +selD.value) : null;
        $$(".toggle button").forEach((x) => x.classList.toggle("on", x === b));
        state.cal = "solar";
        if (s) syncDateSelects({ y: s.y, m: s.m, d: s.d });
        else syncDateSelects();
        $("#calNote").textContent = "음력으로 바꾸면 윤달도 고를 수 있어요.";
      }
    });
  });

  /* 시진 칩 */
  const TIME_CHIPS = [
    { h: 23, label: "자시 (밤)", sub: "23:00~23:59" },
    { h: 0, label: "자시 (새벽)", sub: "00:00~00:59" },
    { h: 1, label: "축시", sub: "01:00~02:59" },
    { h: 3, label: "인시", sub: "03:00~04:59" },
    { h: 5, label: "묘시", sub: "05:00~06:59" },
    { h: 7, label: "진시", sub: "07:00~08:59" },
    { h: 9, label: "사시", sub: "09:00~10:59" },
    { h: 11, label: "오시", sub: "11:00~12:59" },
    { h: 13, label: "미시", sub: "13:00~14:59" },
    { h: 15, label: "신시", sub: "15:00~16:59" },
    { h: 17, label: "유시", sub: "17:00~18:59" },
    { h: 19, label: "술시", sub: "19:00~20:59" },
    { h: 21, label: "해시", sub: "21:00~22:59" }
  ];
  const timeWrap = $("#timeChips");
  TIME_CHIPS.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.dataset.hour = c.h;
    b.dataset.idx = i;
    b.innerHTML = c.label + "<small>" + c.sub + "</small>";
    b.addEventListener("click", () => {
      $$("#timeChips .chip").forEach((x) => x.classList.toggle("on", x === b));
      state.hour = c.h;
    });
    timeWrap.appendChild(b);
  });
  const unk = document.createElement("button");
  unk.className = "chip unknown";
  unk.textContent = "태어난 시간을 몰라요";
  unk.addEventListener("click", () => {
    $$("#timeChips .chip").forEach((x) => x.classList.toggle("on", x === unk));
    state.hour = null;
  });
  timeWrap.appendChild(unk);

  /* 성별 */
  $$("#genderChips .chip").forEach((b) => {
    b.addEventListener("click", () => {
      $$("#genderChips .chip").forEach((x) => x.classList.toggle("on", x === b));
      state.gender = b.dataset.gender;
    });
  });

  /* 단계 이동 */
  function setStep(n) {
    step = n;
    [1, 2, 3].forEach((i) => $("#step" + i).classList.toggle("is-active", i === n));
    $$(".progress i").forEach((el, idx) => el.classList.toggle("on", idx < n));
    $("#stepNum").textContent = n + " / 3";
    $("#nextBtn").textContent = n === 3 ? "내 2027 키워드 보기" : "다음";
    $("#backBtn").style.visibility = n === 1 ? "hidden" : "visible";
    window.scrollTo(0, 0);
  }
  $("#backBtn").addEventListener("click", () => {
    if (step > 1) setStep(step - 1);
    else show("home");
  });
  $("#startBtn").addEventListener("click", () => { setStep(1); show("form"); });

  $("#nextBtn").addEventListener("click", () => {
    if (step < 3) { setStep(step + 1); return; }
    runAnalysis();
  });

  /* 결과 만들기 */
  const LOADING_LINES = [
    "절기와 만세력을 맞추는 중…",
    "사주 여덟 글자를 세우는 중…",
    "오행의 치우침을 세는 중…",
    "2027 정미년과 견주는 중…"
  ];

  function runAnalysis() {
    state.year = +selY.value;
    state.name = ($("#nameInput").value || "").trim();

    let y, m, d;
    if (state.cal === "solar") {
      y = +selY.value; m = +selM.value; d = +selD.value;
    } else {
      const rows = lunarYearMonths(+selY.value);
      const row = rows[+selM.value];
      const s = lunarToSolar(+selY.value, row.month, row.leap, +selD.value);
      y = s.y; m = s.m; d = s.d;
      state.lunarInput = { y: +selY.value, m: row.month, leap: row.leap, d: +selD.value };
    }
    if (state.cal === "solar") state.lunarInput = null;
    state.solar = { y, m, d };

    show("loading");
    let i = 0;
    const lineEl = $("#loadingSub");
    const timer = setInterval(() => {
      i = (i + 1) % LOADING_LINES.length;
      lineEl.textContent = LOADING_LINES[i];
    }, 420);

    setTimeout(() => {
      clearInterval(timer);
      try {
        const res = analyze({
          y, m, d,
          solar: { y, m, d },
          hour: state.hour,
          gender: state.gender,
          name: state.name,
          cal: state.cal,
          lunar: state.lunarInput
        });
        renderResult(res);
        show("result");
        logEvent("result_view");
      } catch (err) {
        console.error(err);
        show("form");
        alert("계산 중 문제가 생겼습니다: " + err.message);
      }
    }, 1500);
  }

  /* ── 렌더 ─────────────────────────────────── */
  function pillarCell(title, god, g, z) {
    const gEl = GAN_EL[g], zEl = ZHI_EL[z];
    return (
      '<div class="pcol">' +
      '<div class="ptitle">' + title + '</div>' +
      '<div class="pgod">' + (god || "&nbsp;") + '</div>' +
      '<div class="pchar ' + EL_CLS[gEl] + '">' + GAN[g] + '<span class="ko">' + GAN_KO[g] + '</span></div>' +
      '<div class="pchar ' + EL_CLS[zEl] + '">' + ZHI[z] + '<span class="ko">' + ZHI_KO[z] + '</span></div>' +
      "</div>"
    );
  }

  function renderResult(res) {
    const { sj, st, dayGan, tg2027, kw, caution, daewoon, input } = res;
    const dEl = GAN_EL[dayGan];
    const yin = dayGan % 2 === 1;
    const dm = DAY_MASTER[dayGan];
    const dmTitle = GAN[dayGan] + ZHI[sj.d.z] + "日生 · " + (yin ? "음" : "양") + EL[dEl] + "(" + (yin ? "陰" : "陽") + EL_HANJA[dEl] + ")의 결";
    const name = input.name ? input.name + " 님" : "당신";
    const who =
      input.solar.y + "년 " + input.solar.m + "월 " + input.solar.d + "일 " +
      (input.hour !== null && input.hour !== undefined ? pad(input.hour) + ":00경" : "시간 모름") +
      " · " + (input.lunar ? "음력 " + input.lunar.y + "년 " + (input.lunar.leap ? "윤" : "") + input.lunar.m + "월 " + input.lunar.d + "일 → 양력 변환" : "양력") +
      " · " + ZODIAC[sj.y.z] + "띠";

    // 1. 헤드
    $("#resultHead").innerHTML =
      '<p class="who">' + who + "</p>" +
      "<h2>" + name + "의 2027년,<br><span class=\"gold\">" + kw.kw + "</span></h2>" +
      '<div class="theme-line">' +
      '<span class="tag">정미년 丁未</span>' +
      '<span class="tag">' + GAN_KO[dayGan] + "일간" + "</span>" +
      '<span class="tag">' + (st.strong ? "신강" : "신약") + "</span>" +
      (daewoon ? '<span class="tag">대운 ' + daewoon + "</span>" : "") +
      '<span class="tag">' + EL[st.max] + " " + st.cnt[st.max] + "개 · " + EL[st.min] + " " + st.cnt[st.min] + "개" + "</span>" +
      "</div>";

    // 2. 본문
    const parts = [];

    parts.push(
      '<div class="section">' +
      '<div class="section-head"><span class="num">01</span><h3>일간 한 줄</h3></div>' +
      '<div class="card daymaster">' +
      '<div class="dm-hanja ' + EL_CLS[dEl] + '">' + GAN[dayGan] + "</div>" +
      '<div class="dm-text"><b>' + dmTitle + "</b><span>" + dm.img + " — " + dm.line + "</span></div>" +
      "</div></div>"
    );

    // 원국
    let cells = sj.h
      ? pillarCell("시주", tenGod(dayGan, sj.h.g), sj.h.g, sj.h.z)
      : '<div class="pcol"><div class="ptitle">시주</div><div class="pgod">모름</div>' +
        '<div class="pchar p-none">—<span class="ko">&nbsp;</span></div>' +
        '<div class="pchar p-none">—<span class="ko">&nbsp;</span></div></div>';
    cells += pillarCell("일주", "일간", sj.d.g, sj.d.z);
    cells += pillarCell("월주", tenGod(dayGan, sj.mo.g), sj.mo.g, sj.mo.z);
    cells += pillarCell("년주", tenGod(dayGan, sj.y.g), sj.y.g, sj.y.z);

    parts.push(
      '<div class="section">' +
      '<div class="section-head"><span class="num">02</span><h3>사주 원국 8자</h3><span class="aside">' + (sj.h ? "8자" : "6자 · 시주 제외") + "</span></div>" +
      '<div class="card pillars-card"><div class="pillars">' + cells + "</div>" +
      '<div class="pillars-foot">' + input.solar.y + "년 " + sj.meta.solarTerm + " 절입(" + fmtJie(sj.meta.jieTs, input.solar.y) + ") 이후라 " +
      ZHI[sj.mo.z] + "(" + ZHI_KO[sj.mo.z] + ")월로 계산했습니다." +
      (sj.meta.yearForPillar !== input.solar.y
        ? " 입춘 전 출생이라 년주는 " + sj.meta.yearForPillar + "년(" + GAN[sj.y.g] + ZHI[sj.y.z] + ") 기준입니다."
        : "") +
      "</div></div></div>"
    );

    // 오행
    let bars = "";
    for (let i = 0; i < 5; i++) {
      const p = st.pct[i];
      bars +=
        '<div class="ebar' + (st.cnt[i] === 0 ? " dim" : "") + '">' +
        '<span class="ename"><i style="background:' + EL_COLOR[i] + '"></i>' + EL[i] + " " + EL_HANJA[i] + "</span>" +
        '<div class="track"><div class="fill" data-w="' + p + '" style="background:linear-gradient(90deg,' + EL_COLOR[i] + '55,' + EL_COLOR[i] + ')"></div></div>' +
        '<span class="pct">' + (st.cnt[i] ? p + "%" : "없음") + "</span>" +
        "</div>";
    }
    const lack = st.min;
    parts.push(
      '<div class="section">' +
      '<div class="section-head"><span class="num">03</span><h3>오행 과부족</h3><span class="aside">' + st.total + "자 기준</span></div>" +
      '<div class="card elements-card">' + bars +
      '<div class="elements-note"><b>' + EL[st.max] + "(" + EL_HANJA[st.max] + ")</b>" +
      (EL[st.max] === "금" ? "이 " : "가 ") + st.cnt[st.max] + "개로 가장 많고, <b>" +
      EL[st.min] + "(" + EL_HANJA[st.min] + ")</b>" + (st.cnt[st.min] === 0 ? (EL[st.min] === "금" ? "은 " : "는 ") + "한 자도 없습니다. " : (EL[st.min] === "금" ? "이 " : "가 ") + st.cnt[st.min] + "개로 가장 적습니다. ") +
      (st.strong ? "나를 돕는 기운이 " + Math.round(st.ratio * 100) + "%로 중심이 단단한 편입니다." : "나를 빼 가는 기운이 " + Math.round((1 - st.ratio) * 100) + "%로 밖의 흐름에 민감한 편입니다.") +
      "</div></div></div>"
    );

    // 성향 3문장
    parts.push(
      '<div class="section">' +
      '<div class="section-head"><span class="num">04</span><h3>이런 사람입니다</h3><span class="aside">일간·강약·오행 근거</span></div>' +
      '<div class="traits">' +
      '<div class="trait card"><span class="n">01</span><p style="margin:0">' + TRAIT_GAN[dayGan] + "</p></div>" +
      '<div class="trait card"><span class="n">02</span><p style="margin:0">' + (st.strong ? TRAIT_STRONG : TRAIT_WEAK) + "</p></div>" +
      '<div class="trait card"><span class="n">03</span><p style="margin:0">' + EL[lack] + " 기운이 가장 얇습니다. " + TRAIT_LACK[lack] + "</p></div>" +
      "</div></div>"
    );

    // 2027 카드
    parts.push(
      '<div class="section">' +
      '<div class="section-head"><span class="num">05</span><h3>2027 정미년</h3><span class="aside">' + tg2027 + "의 해</span></div>" +
      '<div class="year-card">' +
      '<div class="yc-top"><span>2027 · 정미년</span><span class="hanja">丁未</span></div>' +
      '<p class="keyword"><em>' + kw.kw + "</em></p>" +
      '<p class="keyword-sub">' + kw.sub + "</p>" +
      (caution
        ? '<div class="caution"><span class="cico">조심</span><p><b>2027년 ' + caution.month + "월</b>은 일지 " + ZHI[sj.d.z] +
          "(" + ZHI_KO[sj.d.z] + ")" + (["축", "인", "진", "신", "술"].indexOf(ZHI_KO[sj.d.z]) >= 0 ? "과" : "와") + " 부딪히는 달입니다. 계약·이사·큰 지출은 한 박자 미루면 흔들림이 줄어듭니다.</p></div>"
        : "") +
      "</div></div>"
    );

    // 잠긴 목차
    let locked = "";
    LOCKED_ITEMS.forEach((it, i) => {
      locked +=
        '<div class="locked-item lv-' + i + '"><span class="lv">' + String(i + 1).padStart(2, "0") + "</span>" +
        '<span class="lt">' + it[0] + ' <span class="lt-sub">— ' + it[1] + "</span></span>" +
        '<span class="lk">鎖</span></div>';
    });
    parts.push(
      '<div class="section">' +
      '<div class="card locked">' +
      '<p class="locked-lead">‘<em>' + kw.kw + '</em>’가 풀리는 달은?</p>' +
      '<p class="locked-sub">무료 맛보기에서는 키워드까지만. 아래 목차 4개는 9,900원부터 크몽 리포트에서 열립니다.</p>' +
      '<div class="locked-list">' + locked + "</div>" +
      '<a class="locked-cta" id="lockedCta" href="' + ctaHref() + '" target="_blank" rel="noopener"><span class="lf-badge">鎖</span><div>잠긴 목차 4개 열기<br><b>' + name + '의 12개월</b>이 여기에 있습니다</div><span class="lk-arrow">→</span></a>' +
      "</div></div>"
    );

    // 안내
    parts.push(
      '<div class="disclaim">' +
      "<b>재미·참고용입니다.</b> 이 결과는 만세력(절기·율리우스일) 계산을 바탕으로 만든 참고 자료이며, 미래를 예측하거나 결정을 대신하지 않습니다. " +
      "사주는 같은 날 태어나도 시간·지역에 따라 달라지고, 여기서는 표준시(KST) 기준으로 계산했습니다. " +
      "1954~1961년 출생은 당시 표준시가 달라 시주가 어긋날 수 있고, 절입 시각과 몇 분 차이로 월주가 바뀌는 경우도 있습니다." +
      (input.lunar ? "<br>음력 " + input.lunar.y + "년 " + (input.lunar.leap ? "윤" : "") + input.lunar.m + "월 " + input.lunar.d + "일을 양력 " + input.solar.y + "년 " + input.solar.m + "월 " + input.solar.d + "일로 바꿔 계산했습니다." : "") +
      (input.hour === 23 ? "<br>밤 11시 이후 출생이라 일주를 다음 날로 세웠습니다(야자시 기준)." : "") +
      "</div>" +
      '<div class="result-actions"><button class="ghost-btn" id="againBtn">다시 보기</button>' +
      '<button class="ghost-btn" id="shareBtn">결과 복사</button></div>' +
      '<p class="draft-note">초안 버전입니다 · 크몽 상품 등록 후 결제 링크가 실제 상품으로 연결됩니다.</p>'
    );

    $("#resultBody").innerHTML = parts.join("");

    // 바 애니메이션
    requestAnimationFrame(() => {
      $$("#resultBody .fill").forEach((el) => { el.style.width = el.dataset.w + "%"; });
    });

    $("#againBtn").addEventListener("click", () => { setStep(1); show("form"); });
    $("#shareBtn").addEventListener("click", () => copyResult(res));
    const lockedCta = $("#lockedCta");
    if (lockedCta) lockedCta.addEventListener("click", () => trackCta(lockedCta));

    // 디버그( ?debug=1 )
    const dbg = $("#debug");
    if (/[?&]debug=1/.test(location.search)) {
      dbg.classList.add("show");
      const p = (o) => (o ? GAN[o.g] + ZHI[o.z] : "—");
      dbg.textContent =
        "년 " + p(sj.y) + " / 월 " + p(sj.mo) + " / 일 " + p(sj.d) + " / 시 " + p(sj.h) +
        "\n오행 " + st.cnt.join(",") + " · " + (st.strong ? "신강" : "신약") + " " + Math.round(st.ratio * 100) + "%" +
        "\n2027 십신 " + tg2027 + " · 조심달 " + (caution ? caution.month + "월" : "-") +
        "\nCTA 클릭 " + getClicks() + "회 (클릭 수만 localStorage · 생년월일시 저장 없음)";
    }
  }

  const pad = (n) => String(n).padStart(2, "0");
  function fmtJie(ts, year) {
    const d = new Date(ts);
    return (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
  }

  /* ── 복사 ─────────────────────────────────── */
  function copyResult(res) {
    const { sj, kw, caution } = res;
    const txt =
      "2027 신년운세 · " + GAN[sj.d.g] + ZHI[sj.d.z] + "일주\n" +
      "키워드: " + kw.kw + "\n" +
      (caution ? "조심할 달: 2027년 " + caution.month + "월\n" : "") +
      "재미·참고용";
    const done = () => {
      const b = $("#shareBtn");
      const t = b.textContent;
      b.textContent = "복사됐어요";
      setTimeout(() => { b.textContent = t; }, 1400);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done).catch(done);
    else done();
    logEvent("share_copy", {});
  }

  /* ── 클릭 카운트 ──────────────────────────── */
  // localStorage 에는 CTA 클릭 횟수(익명 숫자)만 남긴다.
  // 생년월일시·시간·이름 등 입력값은 어디에도 저장하지 않는다(로그는 콘솔에만 출력).
  const CLICK_KEY = "saju27_cta_clicks";
  function getClicks() {
    try { return +(localStorage.getItem(CLICK_KEY) || 0); } catch (e) { return 0; }
  }
  function logEvent(name, data) {
    // 서버가 없는 정적 페이지: 콘솔에만 남기고 브라우저 저장소에는 쓰지 않는다.
    console.log("[saju]", name, data || {});
  }
  // 잠긴 목차 박스도 하단 CTA와 같은 크몽 링크를 쓴다.
  function ctaHref() {
    const link = $("#ctaLink");
    return link ? link.getAttribute("href") : "";
  }
  function trackCta(el) {
    const n = getClicks() + 1;
    try { localStorage.setItem(CLICK_KEY, String(n)); } catch (e) {}
    const href = el.getAttribute("href") || "";
    let ref = "";
    try { ref = new URL(href, location.href).searchParams.get("utm_campaign") || ""; } catch (e) {}
    logEvent("cta_click", { n, href, ref, from: el.id });
    const dbg = $("#debug");
    if (dbg.classList.contains("show")) dbg.textContent += "\n(클릭 " + n + "회 기록)";
  }
  $("#ctaLink").addEventListener("click", () => trackCta($("#ctaLink")));

  /* ── 검증용 노출 ──────────────────────────── */
  window.__saju = {
    buildSaju, elementStats, tenGod, solarToLunar, lunarToSolar, analyze,
    GAN, ZHI
  };

  setStep(1);
})();
