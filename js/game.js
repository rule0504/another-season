/* ══════════ 《어나더 시즌》 game.js — state, loop, input, world rendering, farming, fishing, sleep ══════════ */
window.G = (function () {
  const D = window.AS_DATA, Wd = window.AS_WORLD;
  const TS = Wd.TS, MW = Wd.W, MH = Wd.H;
  const SAVE_KEY = 'another_season_save_v1';            // v0.2.8 이하 단일 세이브 → v0.2.9에서 1번 슬롯으로 자동 이전
  const SLOT_N = 4;
  const SLOT_KEY = i => 'another_season_slot_v' + i;    // v0.2.9 멀티 세이브 슬롯 4개 (0~3)
  const DAY_START = 360, DAY_END = 1560, DAY_SPAN = 1200, DAY_SECONDS = 900; // 06:00~02:00, 15 real minutes
  const SLOTS = [0, 720, 1020]; // morning<12:00, afternoon<17:00, evening

  const $ = s => document.querySelector(s);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = p => Math.random() < p;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let state = null, screen = 'title';
  let cv, ctx, dpr = 1, vw = 390, vh = 844;
  const input = { up: false, down: false, left: false, right: false, jx: 0, jy: 0 };
  let now = 0, last = 0, moving = false, animT = 0;
  const cam = { x: 0, y: 0 };
  const ZOOMS = [0.72, 1, 0.55];         // v0.2.9 기본 야외 줌 0.72x (한 화면 가로 ~24칸 · 세로 ~11칸) · 1x · 0.55x
  let zoomVal = 0.72, lastWheelT = 0;
  const VW = () => vw / zoomVal, VH = () => vh / zoomVal;   // visible world size in view units
  let fishing = { phase: 'idle', t: 0, dur: 0, needle: 0, ndir: 1, zoneX: 0.4, zoneW: 0.28, fish: null, count: 0 };
  let slimes = [];
  let npcCache = { key: '', list: [] };
  let particles = [], fireflies = [];
  let hudCache = {};
  const G = { cam, fish: fishing, input };
  G.screen = () => screen;
  G.state = () => state;

  /* ═══════ STATE ═══════ */
  function defaultState() {
    return {
      v: 2, createdAt: Date.now(),
      p: { name: '하나', farm: '벚꽃 농장', preset: 'm1' },
      year: 1, season: 0, day: 1, wd: 0, weather: 'sun', time: DAY_START,
      zone: 'farm', px: 10 * TS + TS / 2, py: 7 * TS + TS / 2 + 8, dir: 'down',
      gold: 1000, inv: { bread: 1 },                       // v1.1.4 — 시작 골드 1,000 G · 씨앗은 가방 대신 첫날 환영 우편(순무 씨앗 ×5)으로!
      weapons: [],                                         // v1.1.4 — 보유 무기 20종(장착은 state.sword)
      slot: 0, hbPage: 0,                                  // v0.2.9 12칸 완전 통합 자유 핫바 (state.slot = 0..11, -1 = 빈손)
      bag: null,                                            // v0.2.9 자유 슬롯 가방 [{k:'tool'|'sword'|'item', id}] — ensureBag()이 관리
      tiers: { hoe: 0, water: 0, axe: 0, pick: 0 },         // 대장간 5단계 도구 강화 (0 기본 → 1 구리 → 2 철 → 3 금 → 4 별빛)
      sword: null,                                          // 헌터 길드·던전에서 얻는 검 (6번 슬롯)
      water: 20, hp: 100,
      soil: {},                                               // v0.2.8 자유 경작 — 좌표 키 맵 { 'f:x,y' | 'g:x,y': plot }
      sprinklers: {},                                       // 좌표 키('f:x,y')에 설치한 스프링클러
      trees: {},                                            // v0.2.8 벌목·심은 나무 상태 { 'zone:tx,ty': { sp, st:0그루터기|1묘목|2나무, hp, day } }
      chests: {},                                           // 보물상자 오늘 열었는지 (zone:cid → daysPlayed)
      skills: { farm: 0, ranch: 0, mine: 0, fish: 0, cook: 0, combat: 0 },
      hearts: {}, talked: {}, gifted: {}, rockGone: {}, forageGone: {}, slimeDead: {},
      dating: null, married: null, special: {}, milestoneSeen: {},
      bundles: {}, codex: {}, upgrades: {},
      furni: {}, furniSeed: {},                             // v1.1.7 배치 가구(오브젝트) — zone별 목록 · 기본 가구 시드 플래그
      backpackLv: 1,                                        // v1.2.0 배낭 칸 수 단계 (1=12칸 · 2=24칸 · 3=36칸)
      mq: { seed: 0, planted: 0, watered: 0, harvest: 0, shipped: 0, fish: 0, ore: 0, boss10: 0 },   // v1.2.0 기본 퀘스트 진행 카운터
      qchain: 0, qdone: {}, greeted: {}, greetDone: false,   // v1.2.0 순차 기본 퀘스트 단계 · 44인 인사 기록 · 인사 퀘스트 완료
      resReq: null,                                         // v1.2.0 광장 주민 의뢰 게시판 (하루 3건 · 수주/완료)
      shipped: 0, daysPlayed: 1, flags: { intro: false },
      lastSeen: 0,
    };
  }
  /* ═══════ v0.2.9 스타듀식 하루 단위 저장 + 멀티 세이브 슬롯 4개 ═══════
     · 하루 중에는 저장하지 않는다 (save() 는 persistArmed=true 일 때만 실제 기록).
     · 실제 저장은 ① 새 게임 생성 직후 1회 ② 밤에 침대에서 자고 다음 날로 넘어갈 때(commitDay) 뿐.
     · 기존 단일 세이브(another_season_save_v1)는 첫 실행 시 1번 슬롯(인덱스 0)으로 자동 이전한다. */
  let activeSlot = 0, persistArmed = false;
  function writeSlotNow() {
    if (!state) return;
    // v1.3.0 — 멀티 방에 있는 동안에는 솔로 슬롯과 섞이지 않게 서버별 개인 세이브(coop_player_<roomCode>)에 기록한다
    if (window.AS_COOP && window.AS_COOP.persistMine && window.AS_COOP.persistMine(state)) return;
    try { state.lastSeen = Date.now(); localStorage.setItem(SLOT_KEY(activeSlot), JSON.stringify(state)); } catch (e) { }
  }
  function save() { if (!state || !persistArmed) return; writeSlotNow(); }
  G.save = save;
  function listSlotMeta() {
    const out = [];
    for (let i = 0; i < SLOT_N; i++) {
      let o = null;
      try { const raw = localStorage.getItem(SLOT_KEY(i)); if (raw) o = JSON.parse(raw); } catch (e) { o = null; }
      out.push(o);
    }
    return out;
  }
  function slotSummary(o) {
    if (!o) return null;
    const p = o.p || {}; const hearts = o.hearts || {}; let hsum = 0; Object.keys(hearts).forEach(k => hsum += hearts[k] || 0);
    const se = D.SEASONS[o.season | 0] || D.SEASONS[0];
    const dockN = Object.keys(o.codex || {}).length, totalDock = Object.keys(D.ITEMS).length;
    return { farm: p.farm || '벚꽃 농장', name: p.name || '하나', preset: p.preset || 'm1', look: p.look || null,
      season: o.season | 0, seasonName: se.name, seasonEmoji: se.emoji, day: o.day || 1, year: o.year || 1,
      gold: o.gold || 0, time: o.time || DAY_START, daysPlayed: o.daysPlayed || 1,
      heartTotal: Math.round(hsum / 100 * 10) / 10, dating: o.dating || null, married: o.married || null,
      codex: dockN, codexTotal: totalDock, lastSeen: o.lastSeen || 0 };
  }
  G.slotSummary = function (i) { const m = listSlotMeta()[i]; return m ? slotSummary(m) : null; };
  G.slotMetas = () => listSlotMeta().map(o => o ? slotSummary(o) : null);
  G.activeSlot = () => activeSlot;
  G.firstEmptySlot = () => { const m = listSlotMeta(); for (let i = 0; i < SLOT_N; i++) if (!m[i]) return i; return -1; };
  function loadSlot(i) { try { const s = localStorage.getItem(SLOT_KEY(i)); if (!s) return null; const o = JSON.parse(s); return migrateSave(Object.assign(defaultState(), o)); } catch (e) { return null; } }
  function loadSave() { return loadSlot(activeSlot); }
  function migrateLegacySave() {
    try {
      const legacy = localStorage.getItem(SAVE_KEY); if (!legacy) return false;
      if (localStorage.getItem(SLOT_KEY(0))) return false;      // 이미 1번 슬롯이 있으면 건드리지 않는다
      localStorage.setItem(SLOT_KEY(0), legacy); return true;
    } catch (e) { return false; }
  }
  G.hasSave = () => listSlotMeta().some(Boolean);
  G.deleteSlot = function (i) { try { localStorage.removeItem(SLOT_KEY(i)); } catch (e) { } };
  /* 밤 → 다음 날 아침 확정 저장 */
  function commitDaySave() { persistArmed = true; writeSlotNow(); persistArmed = false; }
  G.commitDaySave = commitDaySave;
  /* v0.2.8 자유 경작 — 좌표 키 헬퍼 · 옛 고정 밭 배열(0..47) → 좌표 키 맵 마이그레이션 */
  const fkeyOf = (tx, ty) => 'f:' + tx + ',' + ty;     // 내 농장 밭
  const gkeyOf = (tx, ty) => 'g:' + tx + ',' + ty;     // 온실 화단
  function keyCoords(key) { const m = /^([fght]):(\d+),(\d+)$/.exec(key); return m ? [+m[2], +m[3]] : [0, 0]; }
  function migrateSoil(oldSoil) {
    if (Array.isArray(oldSoil)) {
      const map = {}; const F = D.LEGACY_FIELD || { x: 3, y: 10, w: 8, h: 5 };
      for (let i = 0; i < 40; i++) { const p = oldSoil[i]; if (p) map[fkeyOf(F.x + (i % F.w), F.y + Math.floor(i / F.w))] = p; }
      (D.GH_TILES || []).forEach((t, k) => { const p = oldSoil[40 + k]; if (p) map[gkeyOf(t[0], t[1])] = p; });
      return map;
    }
    return (oldSoil && typeof oldSoil === 'object') ? oldSoil : {};
  }
  function migrateSprinklers(oldSpr) {
    const out = {};
    if (!oldSpr || typeof oldSpr !== 'object') return out;
    const F = D.LEGACY_FIELD || { x: 3, y: 10, w: 8, h: 5 };
    Object.keys(oldSpr).forEach(k => {
      if (/^[fg]:/.test(k)) { out[k] = oldSpr[k]; return; }
      const pi = +k;
      if (pi < 40) out[fkeyOf(F.x + (pi % F.w), F.y + Math.floor(pi / F.w))] = oldSpr[k];
      else { const t = (D.GH_TILES || [])[pi - 40]; if (t) out[gkeyOf(t[0], t[1])] = oldSpr[k]; }
    });
    return out;
  }
  /* v0.2.6 migration — v0.2.5 이하 세이브(8칸 도구 핫바 · 상점 도구 업그레이드)를 새 구조로 옮긴다 */
  function migrateSave(s) {
    if (!s) return s;
    if (!s.tiers || typeof s.tiers !== 'object') s.tiers = { hoe: 0, water: 0, axe: 0, pick: 0 };
    D.TIERABLE.forEach(t => { s.tiers[t] = Math.max(0, Math.min(4, s.tiers[t] | 0)); });
    if (!s.sprinklers || typeof s.sprinklers !== 'object') s.sprinklers = {};
    if (!s.chests || typeof s.chests !== 'object') s.chests = {};
    if (s.sword === undefined) s.sword = null;
    if (!Array.isArray(s.weapons)) s.weapons = [];
    if (s.sword && !s.weapons.includes(s.sword)) s.weapons.push(s.sword);
    if (s.hbPage == null) s.hbPage = 0;
    // 옛 8칸 도구 인덱스 0 손 · 1 괭이 · 2 물 · 3 씨앗 · 4 도끼 · 5 곡괭이 · 6 낚싯대 · 7 검 → 새 12칸 슬롯
    if (s.slot == null) { const legacy = { 0: 6, 1: 0, 2: 1, 3: 6, 4: 2, 5: 3, 6: 4, 7: 5 }; s.slot = legacy[s.tool != null ? s.tool : 0] != null ? legacy[s.tool != null ? s.tool : 0] : 0; }
    if (s.slot === 5 && !s.sword) s.slot = 6;                 // 검 없이 검 슬롯을 골라 둔 세이브는 빈칸(맨손)으로
    // v0.2.5 상점 업그레이드 → 티어로 이전, up_sprinkler 폐지
    const up = s.upgrades || {};
    if (up.up_can) s.tiers.water = Math.max(s.tiers.water, 1);
    if (up.up_pick) s.tiers.pick = Math.max(s.tiers.pick, 1);
    delete up.up_can; delete up.up_pick; delete up.up_sprinkler;
    // 시든 밭 플래그 기본값 + v0.2.8 좌표 키 맵 마이그레이션
    s.soil = migrateSoil(s.soil);
    s.sprinklers = migrateSprinklers(s.sprinklers);
    if (!s.trees || typeof s.trees !== 'object') s.trees = {};
    Object.keys(s.soil).forEach(k => { const p = s.soil[k]; if (p && p.wilt === undefined) p.wilt = false; });
    const wm = D.WATER_CAP[s.tiers.water] || 20; if (s.water > wm) s.water = wm;
    delete s.tool; delete s.seedSel; delete s.waterMax;
    if (s.bag !== undefined && !Array.isArray(s.bag)) s.bag = null;   // v0.2.9 자유 슬롯 가방은 ensureBag()이 채운다
    if (s.slot == null || s.slot < -1 || s.slot > 11) s.slot = 0;
    // v1.0.7 — 우리 집(in_farmhouse) 왼쪽 현관(WELCOME 매트 문) 포함 16×11 확장: 안쪽 좌표가 전부 +4타일(+192px) 이동했다.
    //   옛 세이브의 플레이어 px 와 집 안 배치 가구(machines) 키를 한 번만 +192px 옮긴다(안 하면 식탁 충돌박스 안에 끼인다).
    if (!s.v107) {
      if (s.zone === 'in_farmhouse' && s.px != null && s.py != null) s.px += 192;
      if (s.machines && typeof s.machines === 'object') {
        const nm = {}; Object.keys(s.machines).forEach(k => {
          const m = /^in_farmhouse:(\d+),(\d+)$/.exec(k);
          nm[m ? 'in_farmhouse:' + (+m[1] + 4) + ',' + m[2] : k] = s.machines[k];
        }); s.machines = nm;
      }
      s.v107 = 1;
    }
    /* v1.2.0 — 배낭 12/24/36칸 단계: 기존 세이브(무제한 페이지)의 가방이 12칸을 넘으면 자동으로 단계 승격 */
    {
      let bl = Math.max(1, Math.min(3, s.backpackLv | 0));
      if (Array.isArray(s.bag)) { let hi = -1; for (let i = 0; i < s.bag.length; i++) if (s.bag[i]) hi = i; if (hi >= 24) bl = Math.max(bl, 3); else if (hi >= 12) bl = Math.max(bl, 2); }
      s.backpackLv = bl;
    }
    /* v1.2.0 — 기본 퀘스트 카운터 · 44인 인사 기록 기본값 */
    if (!s.mq || typeof s.mq !== 'object') s.mq = {};
    ['seed', 'planted', 'watered', 'harvest', 'shipped', 'fish', 'ore', 'boss10'].forEach(k => { if (s.mq[k] == null) s.mq[k] = 0; });
    if (!s.qdone || typeof s.qdone !== 'object') s.qdone = {};
    if (s.qchain == null) s.qchain = 0;
    if (!s.greeted || typeof s.greeted !== 'object') s.greeted = {};
    if (s.greetDone == null) s.greetDone = false;
    if (!s.resReq || typeof s.resReq !== 'object') s.resReq = null;
    s.v = 3;
    /* v1.1.7 — 가구 아이템(오브젝트) 상태: 옛 배치 가구(machines 의 t:'furn', 이모지 표시)를 s.furni 로 이관 */
    if (!s.furni || typeof s.furni !== 'object') s.furni = {};
    if (!s.furniSeed || typeof s.furniSeed !== 'object') s.furniSeed = {};
    if (s.machines && typeof s.machines === 'object') {
      const FA = { furn_chair: 'f_chair_down', furn_table: 'f_table', furn_stool: 'f_stool', furn_rug: 'f_rug', furn_plant: 'f_plant', furn_shelf: 'f_bookshelf' };
      Object.keys(s.machines).forEach(k => {
        const m = s.machines[k]; if (!m || m.t !== 'furn') return;
        const mm = /^([a-z_]+):(\d+),(\d+)$/.exec(k); delete s.machines[k]; if (!mm) return;
        const zn = mm[1], tx = +mm[2], ty = +mm[3], item = m.item || m.id; const art = FA[item]; if (!art) return;
        if (!Array.isArray(s.furni[zn])) s.furni[zn] = [];
        s.furni[zn].push({ id: 'fu' + (s.furni[zn].length + 1) + '_' + tx + '_' + ty, item, art, x: tx * 48 + 24, y: (ty + 1) * 48, face: 'down' });
      });
    }
    return s;
  }

  /* ═══════ TIME & DATE ═══════ */
  const seasonObj = () => D.SEASONS[state.season];
  const dateStr = () => `${state.year}년차 ${seasonObj().name} ${state.day}일 (${D.WEEKDAYS[state.wd]})`;
  function festivalToday() { return D.FESTIVALS.find(f => f.season === state.season && f.day === state.day) || null; }
  function birthdayToday() { return D.VILLAGERS.filter(v => v.bday[0] === state.season && v.bday[1] === state.day); }
  function fmtTime() { const t = Math.floor(state.time); const h = Math.floor(t / 60) % 24, m = t % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function slotNow() { return state.time < SLOTS[1] ? 0 : state.time < SLOTS[2] ? 1 : 2; }
  function isNight() { return state.time >= 1140 || state.time < 390; }
  function paused() { return !!(screen !== 'game' || !state || UI.modalOpen() || UI.dlgOpen() || fishing.phase !== 'idle' || G.transitioning); }
  G.paused = paused;

  /* ═══════ ITEMS / GOLD / XP ═══════ */
  let hbPulse = {};   // v1.3.3 — 방금 획득한 아이템 id → 획득 시각(ms) · buildHotbar 가 슬롯에 반짝임 클래스를 준다
  function addItem(id, n, opt) {
    if (!D.ITEMS[id]) return;
    state.inv[id] = (state.inv[id] || 0) + n;
    discover(id);
    if (hbPulse) hbPulse[id] = (typeof performance !== 'undefined' ? performance.now() : Date.now());   // v1.3.3 핫바 슬롯 반짝임
    if (!opt || !opt.silent) toastItem(id, n);
  }
  function toastItem(id, n) { const it = D.ITEMS[id]; UI.toast(`${it.emoji} ${it.name}${n > 1 ? ' ×' + n : ''} 획득!`, 'good'); }
  function removeItem(id, n) { if ((state.inv[id] || 0) < n) return false; state.inv[id] -= n; if (state.inv[id] <= 0) delete state.inv[id]; return true; }
  function discover(id) { const it = D.ITEMS[id]; if (!it) return; if (['fish', 'crop', 'mineral', 'artifact', 'drink', 'wine', 'tea', 'coffee'].includes(it.cat)) state.codex[id] = true; }
  function gold(n) { state.gold = Math.max(0, state.gold + n); }
  G.addItem = addItem; G.removeItem = removeItem; G.goldFn = gold; G.discover = discover;
  function sellPrice(id) {
    const it = D.ITEMS[id]; if (!it) return 0;
    let p = it.sell;
    if (it.cat === 'crop') { if (perk('farm4b')) p *= 1.2; if (perk('farm12b')) p *= 1.4; }
    else if (it.cat === 'fish') { if (perk('fish4b')) p *= 1.2; }
    else if (['drink', 'wine', 'tea', 'coffee', 'food'].includes(it.cat)) { if (perk('cook12a')) p *= 1.4; }
    else if (it.cat === 'mineral' || it.cat === 'artifact') { if (perk('mine12b')) p *= 1.3; }
    return Math.round(p);
  }
  G.sellPrice = sellPrice;

  // skills
  const SK = {}; D.SKILLS.forEach(s => s.perks.forEach(p => SK[p.id] = { skill: s, lv: p.lv }));
  function skillInfo(id) { let xp = state.skills[id] || 0, lv = 1; while (lv < 12 && xp >= D.XP_NEED(lv)) { xp -= D.XP_NEED(lv); lv++; } return { lv, cur: lv >= 12 ? Math.min(xp, D.XP_NEED(12)) : xp, need: D.XP_NEED(lv), total: state.skills[id] || 0 }; }
  function perk(id) { const meta = SK[id]; if (!meta) return false; return skillInfo(meta.skill.id).lv >= meta.lv; }
  function xp(skillId, n) {
    const before = skillInfo(skillId).lv; state.skills[skillId] = (state.skills[skillId] || 0) + n; const after = skillInfo(skillId).lv;
    if (after > before) {
      const s = D.SKILLS.find(x => x.id === skillId);
      UI.toast(`⭐ ${s.name} Lv.${after} 달성!`, 'gold');
      if (after >= 4) { const unlocked = s.perks.filter(p => p.lv === after).map(p => p.name).join(' · '); if (unlocked) UI.toast(`✨ 새 특전 해금: ${unlocked}`, 'gold'); }
    }
  }
  G.skillInfo = skillInfo; G.perk = perk; G.xp = xp;

  // affection (1 heart = 100 pts, max 20 hearts = 2000)
  function heartsPts(id) { return state.hearts[id] || 0; }
  function addAff(id, n) {
    const v = D.VMAP[id]; if (!v) return 0;
    const before = state.hearts[id] || 0; const after = clamp(before + n, 0, 2000); state.hearts[id] = after;
    const bH = Math.floor(before / 100), aH = Math.floor(after / 100);
    if (aH > bH && aH > 0 && [2, 4, 6, 8, 10, 12, 16, 18, 20].includes(aH) && !state.milestoneSeen[id + ':' + aH]) {
      state.milestoneSeen[id + ':' + aH] = true;
      UI.toast(D.DLG.milestones[aH] ? `💗 ${v.name} 호감도 ${aH}하트 — ${D.DLG.milestones[aH].replace('{name}', state.p.name)}` : `💗 ${v.name} 호감도 ${aH}하트!`, 'love');
    }
    return after - before;
  }
  G.heartsPts = heartsPts; G.addAff = addAff;

  /* ═══════ SCREEN / START ═══════ */
  function showScreen(name) {
    screen = name; G.screenVal = name;
    ['title', 'custom', 'slots', 'game'].forEach(n => { const el = $('#scr-' + n); if (el) el.classList.toggle('on', n === name); });
    if (name !== 'game') zoomVal = ZOOMS[0];
    if (name === 'game') { resize(); }
    if (name === 'title' && window.UI && window.UI.refreshTitle) window.UI.refreshTitle();
  }
  G.showScreen = showScreen;

  const HOME_SPAWN = [11, 8];             // v0.2.9 우리 집(in_farmhouse) 침대 옆 — 새 게임·매일 아침 기상 위치 (v1.0.7: 왼쪽 현관 4칸 확장으로 7,8 → 11,8)
  function placeAtHome() {
    state.zone = 'in_farmhouse'; state.px = HOME_SPAWN[0] * TS + TS / 2; state.py = HOME_SPAWN[1] * TS + TS / 2 + 12; state.dir = 'down';
  }
  G.placeAtHome = placeAtHome;
  function newGame(p, slotIdx) {
    activeSlot = (slotIdx != null && slotIdx >= 0 && slotIdx < SLOT_N) ? slotIdx : Math.max(0, G.firstEmptySlot());
    state = defaultState(); state.v107 = 1; state.p = Object.assign(state.p, p);   // v1.0.7 — 새 게임은 이미 왼쪽 현관 4칸 확장 좌표계(옛 세이브만 migrateSave 가 +192 시프트)
    state.time = DAY_START; state.slot = 0; state.water = D.WATER_CAP[0];
    placeAtHome();
    npcCache.key = '';
    ensureBag();
    showScreen('game');
    refreshZoomHud();
    G.onZoneEnter(state.zone);
    commitDaySave();                        // 새 농장 생성 직후 1회만 슬롯에 기록 (이후 하루 중에는 저장하지 않는다)
    setTimeout(() => { UI.toast(`🌸 ${state.p.farm}에 오신 걸 환영해요, ${state.p.name}님!`, 'good'); }, 350);
    setTimeout(() => { UI.toast('🛏️ 침대 옆에서 하루를 시작해요 — 밤에 침대에서 자면 그날 하루가 저장돼요!', ''); }, 3200);
  }
  function continueSlot(i) {
    activeSlot = i | 0; const s = loadSlot(activeSlot); if (!s) return false;
    state = s; npcCache.key = ''; showScreen('game'); refreshZoomHud();
    state.hp = state.hp || 100;
    // v0.2.4 migration: one-piece preset sprite — old saves have no p.preset → default m1
    if (!SP.hasPreset(state.p.preset)) state.p.preset = SP.DEFAULT_PRESET;
    ensureBag();
    G.onZoneEnter(state.zone, true); G.buildHotbar(); G.debug.setTime(state.time);
    UI.toast(`🌸 다시 만났네요, ${state.p.name}님! (${dateStr()} ${fmtTime()})`, 'good');
    return true;
  }
  function continueGame() { return continueSlot(activeSlot); }
  G.newGame = newGame; G.continueGame = continueGame; G.continueSlot = continueSlot;

  /* ═══════ WORLD HELPERS ═══════ */
  const zc = () => Wd.ZONES[state.zone];
  /* v0.2.8 나무 상태 — 타일의 나무(정적) + state.trees 기록(베임·심음·재생)을 합쳐 조회
     반환: { sp:'oak'..'star', stage:2 나무 · 1 묘목 · 0 그루터기, key } 또는 null(없거나 제거됨) */
  function treeAt(z, tx, ty) {
    if (!z || z.interior) return null;
    const key = z.id + ':' + tx + ',' + ty;
    const rec = state && state.trees ? state.trees[key] : null;
    const ch = z.tiles[ty] ? z.tiles[ty][tx] : null;
    if (rec) { if (rec.st < 0) return null; return { sp: rec.sp, stage: rec.st, key, tx, ty, big: !!(Wd.TREE_BY_ID[rec.sp] && Wd.TREE_BY_ID[rec.sp].big) }; }
    if (Wd.isTreeCh(ch)) { const sp = Wd.TREE_SPECIES[ch]; return { sp: sp.id, stage: 2, key, tx, ty, big: !!sp.big }; }
    return null;
  }
  function setTreeRec(z, tx, ty, rec) { const key = z.id + ':' + tx + ',' + ty; if (rec == null) delete state.trees[key]; else state.trees[key] = rec; }
  function solidPx(px, py) {
    const z = zc(); const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    const ch = Wd.tileAt(z, tx, ty);
    if (window.AS100 && window.AS100.solidAt(tx, ty)) return true;
    if (z.interior && z.objects) {   // v1.0.5 가구 오브젝트 충돌 박스 (월드 px) — 의자·식탁 위로 올라서지 않는다
      for (let i = 0; i < z.objects.length; i++) { const s = z.objects[i].solid; if (s && px >= s[0] && px <= s[2] && py >= s[1] && py <= s[3]) return true; }
    }
    {   // v1.1.7 배치 가구(동적) 충돌 박스 — 실내·야외 공통
      const dyn = state && state.furni && state.furni[z.id];
      if (dyn && dyn.length) for (let i = 0; i < dyn.length; i++) { const s = dyn[i].solid; if (s && px >= s[0] && px <= s[2] && py >= s[1] && py <= s[3]) return true; }
    }
    if (Wd.isTreeCh(ch)) {
      if (treeAt(z, tx, ty)) return true;             // 나무·그루터기·묘목 → 막힘
      if ((z.treeBase && z.treeBase[tx + ',' + ty]) === 'G') return true;   // 경계 숲은 베어도 봉인
      if (Wd.buildingAt(z, tx, ty) || Wd.propAt(z, tx, ty)) return true;   // 베어 낸 자리 → 바닥(풀/모래) 통과
    } else {
      if (!Wd.walkable(z, tx, ty)) return true;
      if (treeAt(z, tx, ty)) return true;             // 빈 땅에 심어 자란 묘목·나무
    }
    const rk = z.rockMap[tx + ',' + ty]; if (rk != null && !state.rockGone['r' + z.id + ':' + rk]) return true;
    const ck = chopIdx(z.id, tx, ty); if (ck >= 0 && !state.rockGone['c' + z.id + ':' + ck]) return true;
    return false;
  }
  /* 나무 타일이면 그 밑바닥 지형 문자를 돌려준다 (베어 낸 자리에 다시 심기·경작 판정용) */
  function groundCharAt(z, tx, ty) {
    const ch = Wd.tileAt(z, tx, ty);
    if (Wd.isTreeCh(ch)) return (z.treeBase && z.treeBase[tx + ',' + ty]) || 'g';
    return ch;
  }
  /* [tx, ty, kind?] — kind 'big' = 고급 통나무 (철 도끼 이상 해금) */
  const CHOPS = { farm: [[19, 13]], orchard: [[12, 10], [25, 15], [20, 13, 'big']], hill: [[9, 6], [16, 14], [12, 15, 'big']] };
  function chopIdx(zid, tx, ty) { const a = CHOPS[zid]; if (!a) return -1; return a.findIndex(p => p[0] === tx && p[1] === ty); }
  /* v0.2.9 발밑(중심) 타일 기준으로 바라보는 앞 타일을 정확히 판정 — 경계에 서도 어긋나지 않는다 */
  function footTile() { return [Math.floor(state.px / TS), Math.floor((state.py - 12) / TS)]; }
  function facingTile() {
    const f = footTile(); const d = state.dir;
    return [f[0] + (d === 'right' ? 1 : d === 'left' ? -1 : 0), f[1] + (d === 'down' ? 1 : d === 'up' ? -1 : 0)];
  }
  /* v0.2.8 자유 경작 — state.soil 은 좌표 키 맵('f:x,y' 내 농장 · 'g:x,y' 온실 화단) */
  function plotKeyAt(tx, ty) {
    if (state.zone === 'farm') { const k = fkeyOf(tx, ty); return state.soil[k] ? k : null; }
    if (state.zone === 'in_greenhouse') { return D.GH_TILES.some(p => p[0] === tx && p[1] === ty) ? gkeyOf(tx, ty) : null; }
    if (state.zone === 'in_farmgh') { return (D.GH2_TILES || []).some(p => p[0] === tx && p[1] === ty) ? 'h:' + tx + ',' + ty : null; }
    if (state.zone === 'island') { const k = 't:' + tx + ',' + ty; return state.soil[k] ? k : null; }
    return null;
  }
  /* 이 타일을 곡잉이로 새로 갈 수 있는가 — 내 농장의 풀밭/들꽃잔디(경계·나무·돌·건물·소품·출입구 제외) */
  function canTillAt(tx, ty) {
    if (window.AS100 && window.AS100.blockedTile && window.AS100.blockedTile(tx, ty)) return false;
    if (state.zone === 'in_greenhouse') return D.GH_TILES.some(p => p[0] === tx && p[1] === ty);
    if (state.zone === 'in_farmgh') return (D.GH2_TILES || []).some(p => p[0] === tx && p[1] === ty);
    if (state.zone === 'island') return !!(window.AS100 && window.AS100.islandTillable(tx, ty));
    if (state.zone !== 'farm') return false;
    const z = Wd.ZONES.farm; const ch = groundCharAt(z, tx, ty);
    if (ch !== 'g' && ch !== 'm') return false;
    if (Wd.buildingAt(z, tx, ty) || Wd.propAt(z, tx, ty) || z.rockMap[tx + ',' + ty] != null) return false;
    if (treeAt(z, tx, ty)) return false;
    if (z.exits.some(e => e.tx === tx && e.ty === ty)) return false;
    return true;
  }
  /* 나무 씨앗을 심을 수 있는 빈 맨땅 (내 농장 · 과수원 · 별빛 언덕의 풀/들꽃잔디) */
  function canPlantTreeAt(tx, ty) {
    const z = zc(); if (!z || z.interior) return false;
    if (window.AS100 && window.AS100.blockedTile && window.AS100.blockedTile(tx, ty)) return false;
    if (state.zone !== 'farm' && state.zone !== 'orchard' && state.zone !== 'hill') return false;
    const ch = groundCharAt(z, tx, ty);
    if (ch !== 'g' && ch !== 'm') return false;
    if (Wd.buildingAt(z, tx, ty) || Wd.propAt(z, tx, ty) || z.rockMap[tx + ',' + ty] != null) return false;
    if (treeAt(z, tx, ty)) return false;
    if (z.exits.some(e => e.tx === tx && e.ty === ty)) return false;
    return true;
  }

  /* ═══════ v0.2.6 12칸 통합 핫바 · 5단계 도구 티어 ═══════ */
  const TIER_NAMES = D.TIER_NAMES;
  function tierOf(id) { return Math.max(0, Math.min(4, ((state.tiers && state.tiers[id]) | 0))); }
  G.tierOf = tierOf;
  G.waterMax = () => D.WATER_CAP[tierOf('water')] || 20;
  G.swordDmg = () => state.sword ? ((D.SWORDS[state.sword] || {}).dmg || 1) : 1;
  const ITEM_ORDER = ['seed', 'crop', 'forage', 'mineral', 'material', 'sprinkler', 'food', 'drink', 'wine', 'tea', 'coffee', 'fish', 'artifact', 'junk'];
  const CROP_KEYS = Object.keys(D.CROPS);
  function itemSortKey(id) {
    const it = D.ITEMS[id]; if (!it) return [99, 0, 0, id];
    if (it.cat === 'seed') { const c = D.CROPS[it.crop]; return [0, c && c.season === state.season ? 0 : 1, CROP_KEYS.indexOf(it.crop), id]; }
    const oi = ITEM_ORDER.indexOf(it.cat); return [(oi < 0 ? 98 : oi) + 1, 0, 0, id];
  }
  function cmpKey(a, b) { for (let k = 0; k < 4; k++) { if (a[k] < b[k]) return -1; if (a[k] > b[k]) return 1; } return 0; }
  function itemList() {
    return Object.keys(state.inv).filter(id => state.inv[id] > 0 && D.ITEMS[id]).sort((a, b) => cmpKey(itemSortKey(a), itemSortKey(b)));
  }
  /* ═══ v0.2.9 12칸 완전 통합 자유 슬롯 가방 (스타듀/마인크래프트 방식) ═══
     state.bag = [{k:'tool'|'sword'|'item', id}] — 도구·검·씨앗·작물·재료 전부 같은 자유 칸.
     핫바는 현재 페이지의 12칸을 그대로 보여주고, 드래그로 칸을 서로 바꿀 수 있다. */
  function bagCore() {
    if (!Array.isArray(state.bag)) state.bag = null;
    if (!state.bag) {
      const b = D.TOOLS.map(t => ({ k: 'tool', id: t.id })); b.push({ k: 'sword' });
      state.bag = b;
    }
    return state.bag;
  }
  function ensureBag() {
    if (!state) return [];
    const bag = bagCore();
    const cap = (state.backpackLv | 0) >= 3 ? 36 : (state.backpackLv | 0) === 2 ? 24 : 12;
    // 1) 수량이 0이 된 아이템 · 없는 도구 정리
    for (let i = 0; i < bag.length; i++) {
      const e = bag[i]; if (!e) continue;
      if (e.k === 'item' && !(state.inv[e.id] > 0)) bag[i] = null;
      else if (e.k === 'tool' && !D.TOOLS.some(t => t.id === e.id)) bag[i] = null;
      else if (e.k === 'item' && !D.ITEMS[e.id]) bag[i] = null;
    }
    // 2) 새로 얻은 아이템은 빈 칸(없으면 끝)에 자동 배치 — v1.2.0: 해금된 배낭 칸(cap) 안에만 넣는다 (넘치는 아이템은 소지품 inv 에 남아 출하·제작·요리에 쓰인다)
    itemList().forEach(id => {
      if (bag.some(e => e && e.k === 'item' && e.id === id)) return;
      let z = -1; for (let i = 0; i < cap; i++) { if (i >= bag.length || bag[i] == null) { z = i; break; } }
      if (z >= 0) { while (bag.length <= z) bag.push(null); bag[z] = { k: 'item', id }; }
    });
    while (bag.length > cap && bag[bag.length - 1] === null) bag.pop();
    // 3) 도구 5종 + 검 칸은 항상 가방에 존재 (어느 칸에나 배치·이동 가능)
    D.TOOLS.forEach(t => {
      if (bag.some(e => e && e.k === 'tool' && e.id === t.id)) return;
      const z = bag.indexOf(null); if (z >= 0) bag[z] = { k: 'tool', id: t.id }; else bag.push({ k: 'tool', id: t.id });
    });
    if (!bag.some(e => e && e.k === 'sword')) {
      const z = bag.indexOf(null); if (z >= 0) bag[z] = { k: 'sword' }; else bag.push({ k: 'sword' });
    }
    while (bag.length && bag[bag.length - 1] === null) bag.pop();
    void cap;
    return bag;
  }
  /* v1.2.0 — 배낭 칸 수(12/24/36) · 현재 해금된 줄 수 · 줄(페이지) 이동 */
  function backpackCap() { return state ? ((state.backpackLv | 0) >= 3 ? 36 : (state.backpackLv | 0) === 2 ? 24 : 12) : 12; }
  G.backpackCap = backpackCap;
  function hbPageCount() { const lv = Math.max(1, Math.min(3, state.backpackLv | 0)); return Math.max(1, Math.min(lv, Math.ceil(ensureBag().length / D.HOTBAR_SLOTS))); }
  function hbPage() {
    const pc = hbPageCount(); let p = state.hbPage | 0;
    if (p >= pc) p = 0; if (p < 0) p = pc - 1;
    state.hbPage = p; return p;
  }
  function bagAt(gi) { const b = ensureBag(); return (gi >= 0 && gi < b.length && b[gi]) ? b[gi] : null; }
  function itemAtSlot(slot) {           // 핫바 슬롯(0..11) → 가방 엔트리({k,id}) 또는 null
    const sl = slot | 0; if (sl < 0 || sl >= D.HOTBAR_SLOTS) return null;
    return bagAt(hbPage() * D.HOTBAR_SLOTS + sl);
  }
  function resolveEntry(e) {
    if (!e) return null;
    if (e.k === 'tool') { const t = D.TOOLS.find(x => x.id === e.id); return t ? { kind: 'tool', id: t.id } : null; }
    if (e.k === 'sword') return state.sword ? { kind: 'sword', id: 'sword' } : null;
    if (e.k === 'item') {
      const it = D.ITEMS[e.id]; if (!it) return null;
      return { kind: 'item', id: it.cat === 'seed' ? 'seed' : it.cat === 'sprinkler' ? 'sprinkler' : 'item', item: e.id };
    }
    return null;
  }
  function selectedEntry() { return state.slot >= 0 ? itemAtSlot(state.slot) : null; }
  function selectedItem() { const e = selectedEntry(); return e && e.k === 'item' ? e.id : null; }
  function curTool() {
    const r = resolveEntry(selectedEntry());
    if (r) return r;
    return { id: 'hand', kind: 'empty' };
  }
  function hbItems() { const out = []; for (let k = 0; k < D.HOTBAR_SLOTS; k++) out.push(itemAtSlot(k)); return out; }
  G.hbItems = hbItems; G.hbPageCount = hbPageCount; G.hbPage = hbPage; G.selectedItem = selectedItem; G.itemList = itemList; G.curTool = curTool;
  G.bag = () => ensureBag(); G.ensureBag = ensureBag;
  function flipHbPage(d) {
    const pc = hbPageCount(); if (pc < 2) return;
    state.hbPage = (hbPage() + d + pc) % pc;
    G.buildHotbar();
  }
  G.flipHbPage = flipHbPage;
  function activeSlots() {
    const a = []; for (let k = 0; k < D.HOTBAR_SLOTS; k++) if (resolveEntry(itemAtSlot(k))) a.push(k);
    return a;
  }
  /* v0.2.6 도구 범위: 0=1칸 · 1=1×3 · 2=1×5 · 3=3×3 · 4=3×6 — 대상 칸이 기준이고 바라보는 방향으로 펼쳐진다 */
  function areaTiles(tx, ty, tier, dir) {
    const out = []; tier = tier | 0;
    if (tier <= 0) return [[tx, ty]];
    if (tier === 1 || tier === 2) {
      const half = tier === 1 ? 1 : 2; const horiz = (dir === 'up' || dir === 'down');
      for (let k = -half; k <= half; k++) out.push(horiz ? [tx + k, ty] : [tx, ty + k]);
      return out;
    }
    if (tier === 3) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push([tx + dx, ty + dy]); return out; }
    for (let d = 0; d < 6; d++) for (let w = -1; w <= 1; w++) {
      if (dir === 'down') out.push([tx + w, ty + d]);
      else if (dir === 'up') out.push([tx + w, ty - d]);
      else if (dir === 'right') out.push([tx + d, ty + w]);
      else out.push([tx - d, ty + w]);
    }
    return out;
  }
  G.areaTiles = areaTiles;
  function sprinklerCells(sp, key) {
    const m = /^f:(\d+),(\d+)$/.exec(key); if (!m) return [];
    const cx = +m[1], cy = +m[2]; const offs = [];
    if (sp.range === 'cross') offs.push([0, -1], [0, 1], [-1, 0], [1, 0]);
    else if (sp.range === 'ring3') { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) offs.push([dx, dy]); }
    else if (sp.range === 'ring5') { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx || dy) offs.push([dx, dy]); }
    const res = [];
    const fxw = (Wd.ZONES.farm.w || Wd.W) - 1, fxh = (Wd.ZONES.farm.h || Wd.H) - 1;
    offs.forEach(o => { const x = cx + o[0], y = cy + o[1]; if (x < 1 || y < 1 || x >= fxw || y >= fxh) return; const k = fkeyOf(x, y); if (k !== key) res.push(k); });
    return res;
  }
  G.sprinklerCells = sprinklerCells;

  /* ═══════ NPC PLACEMENT ═══════ */
  function villagerPlacement(v, slot) {
    const wcond = state.weather === 'rain' ? 'rain' : null;
    const dcond = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][state.wd];
    let zone = v.s[slot].zone, spot = v.s[slot].spot;
    for (const c of [wcond, dcond]) {
      if (!c) continue;
      const a = v.alt[c + slot] || v.alt[c];
      if (a) { zone = a[0]; spot = a[1]; break; }
    }
    if (zone === 'island' || !Wd.ZONES[zone]) { zone = v.s[slot].zone; spot = v.s[slot].spot; }
    return { zone, spot };
  }
  /* ═══════ v1.2.1 — keeper 19명 '1인 1위치' + 실제 출근·근무·퇴근 동선 (v1.2.2: 고정 보행 속도) ═══════
     keeper의 위치는 game 시간(state.time, 분)의 순수 함수다 → 어느 시각에든 한 사람은 실내 OR 야외 단 한 곳에만 존재한다.
       · 06:00 ~ 문 앞 도착  출근 이동: 아침 야외 스팟 → 자기 건물 문 앞까지 야외 경로(턴 페널티 다익스트라)를 따라 '보통 걸음 속도'(40px/s)로 걸어간다.
                                걸은 타일 수 = (t − 06:00) × TILES_PER_GAME_MIN — 고정 시간 170분에 맞춰 슬로모션으로 기어가지 않는다.
       · 도착 ~ 18:00        근무: 문 앞에 도착하는 즉시(늦어도 08:50 KEEPER_WORK_START) 자기 건물 실내 카운터(z0.keeper)에만 존재 (야외에서 사라짐).
                                keeperWorkingAt(vid, t)가 실내·야외·지도·호감도 모두의 단일 진실.
       · 18:00 ~ 도착        퇴근 이동: 가게 문 앞에서 출발 → 저녁 목적지(스케줄·날씨·요일 반영)까지 같은 40px/s로 걸어 도착하면 그 자리에 선다 (구역을 넘으면 경계 출구 경유).
       · 도착 ~ 밤           저녁·밤 목적지 야외 스팟에 머문다.
     실내 카운터 핫스팟(상점·도감·달력 등)은 NPC 유무와 무관하게 그대로 동작한다. */
  const KEEPER_AM_START = 360, KEEPER_WORK_START = 530, KEEPER_WORK_END = 1080, KEEPER_PM_END = 1170;
  /* v1.2.2 — 게임 시간 흐름: DAY_SPAN/DAY_SECONDS = 1200/900 = 1.333… 게임분/실제초 (게임 1분 = 실제 0.75초)
     TILES_PER_GAME_MIN = 0.625 → 0.625칸 × 48px × 1.3333 = 40 px/s (일반 NPC_WALK_SPEED 36px/s와 같은 보통 걸음 · rAF 실측 32~48px/s 범위) */
  const TILES_PER_GAME_MIN = 0.625, KEEPER_PX_PER_SEC = TILES_PER_GAME_MIN * TS * DAY_SPAN / DAY_SECONDS;
  const KEEPER_LIST = [], KEEPER_BY_VID = {};
  (function () {
    const ZS = Wd.ZONES || {};
    Object.keys(ZS).forEach(id => {
      const z = ZS[id]; if (!z || !z.interior || !z.keeper || !z.keeper.vid) return;
      const v = D.VMAP[z.keeper.vid]; if (!v) return;
      if (!z.exitTo || z.exitTo.length < 3) return;
      const info = { vid: z.keeper.vid, v, interior: id, home: z.exitTo[0], door: [z.exitTo[1], z.exitTo[2]], counter: [z.keeper.tx, z.keeper.ty] };
      KEEPER_LIST.push(info); KEEPER_BY_VID[info.vid] = info;
    });
  })();
  function keeperWorkingAt(vid, t) {      // v1.2.2 — keeper별 '도착 즉시(늦어도 08:50) ~ 18:00' 근무 시간 (실내/야외/지도/호감도 단일 진실)
    if (!state) return false;
    const info = KEEPER_BY_VID[vid]; if (!info) return false;
    const pl = keeperPlans()[info.vid]; if (!pl) return false;
    const tm = keeperTiming(pl);
    return t >= tm.entryT && t < KEEPER_WORK_END;
  }
  G.keeperWorkingAt = keeperWorkingAt;
  G.keeperInteriorOf = vid => (KEEPER_BY_VID[vid] ? KEEPER_BY_VID[vid].interior : null);
  const OFFS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, -1]];
  function scatterTile(zoneId, spot, seed) {
    const z = Wd.ZONES[zoneId], a = z.spots[spot]; if (!a) return [4, 4];
    const start = Math.floor(Wd.h2(seed.length, seed.charCodeAt(0), seed.charCodeAt(seed.length - 1) * 7) * OFFS.length);
    for (let k = 0; k < OFFS.length; k++) {
      const o = OFFS[(start + k) % OFFS.length]; const tx = a[0] + o[0], ty = a[1] + o[1];
      if (!Wd.walkable(z, tx, ty)) continue;
      if (z.rockMap[tx + ',' + ty] != null) continue;
      if (chopIdx(zoneId, tx, ty) >= 0) continue;
      if (treeAt(z, tx, ty)) continue;
      const ex = z.exits.some(e => e.tx === tx && e.ty === ty); if (ex) continue;
      // avoid other anchors placed by caller via used set (caller checks)
      return [tx, ty];
    }
    return a;
  }
  /* ── keeper 동선 보조 ── */
  function kCenter(t) { return [t[0] * TS + TS / 2, t[1] * TS + TS / 2 + 10]; }
  function keeperSpotTile(zoneId, spot, seed) {
    const z = Wd.ZONES[zoneId]; const a = z && spot && z.spots[spot]; if (!a) return null;
    const start = Math.floor(Wd.h2(seed.length * 7, seed.charCodeAt(0), state.day + state.wd) * OFFS.length);
    for (let k = 0; k < OFFS.length; k++) {
      const o = OFFS[(start + k) % OFFS.length]; const tx = a[0] + o[0], ty = a[1] + o[1];
      if (!npcTileBlocked(z, tx, ty)) return [tx, ty];
    }
    for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const tx = a[0] + dx, ty = a[1] + dy;
      if (!npcTileBlocked(z, tx, ty)) return [tx, ty];
    }
    return a.slice();
  }
  const KEEPER_OUT_ZONES = ['farm', 'orchard', 'hill', 'square', 'shops', 'harbor'];
  function keeperZoneHops(fromZone, toZone) {          // 야외 6구역 경계 출구 그래프 BFS (실내 출구는 제외)
    if (fromZone === toZone) return [];
    const q = [fromZone], prev = {}; prev[fromZone] = null;
    while (q.length) {
      const zid = q.shift(); const oz = Wd.ZONES[zid]; if (!oz) continue;
      for (const e of (oz.exits || [])) {
        const b = e.to && e.to[0]; if (!b || KEEPER_OUT_ZONES.indexOf(b) < 0 || (b in prev)) continue;
        prev[b] = { zone: zid };
        if (b === toZone) { const hops = []; let c = b; while (prev[c]) { hops.unshift({ from: prev[c].zone, to: c }); c = prev[c].zone; } return hops; }
        q.push(b);
      }
    }
    return null;
  }
  function keeperSeg(zoneId, startTile, goalTile, goalIsExit) {
    const z = Wd.ZONES[zoneId]; if (!z) return null;
    if (startTile[0] === goalTile[0] && startTile[1] === goalTile[1]) return { zone: zoneId, start: startTile.slice(), goal: goalTile.slice(), path: [] };
    const p = npcPath(z, startTile[0], startTile[1], goalTile[0], goalTile[1], 160, goalIsExit ? { allowGoalExit: true } : null);
    if (!p) return null;
    return { zone: zoneId, start: startTile.slice(), goal: goalTile.slice(), path: p };
  }
  function keeperRoute(fromZone, fromTile, toZone, toTile) {   // 구역별 구간 목록 [{zone,start,goal,path}] — 구역이 다르면 경계 출구 경유
    if (fromZone === toZone) { const s = keeperSeg(fromZone, fromTile, toTile, false); return s ? [s] : null; }
    const hops = keeperZoneHops(fromZone, toZone); if (!hops) return null;
    const segs = []; let cur = fromTile.slice();
    for (let i = 0; i < hops.length; i++) {
      const h = hops[i]; const a = Wd.ZONES[h.from]; let best = null;
      const exitsTo = (a.exits || []).filter(e => e.to && e.to[0] === h.to);
      for (const e of exitsTo) {
        const s = keeperSeg(h.from, cur, [e.tx, e.ty], true);
        if (s && (!best || s.path.length < best.seg.path.length)) best = { seg: s, entry: [e.to[1], e.to[2]] };
      }
      if (!best) return null;
      segs.push(best.seg); cur = best.entry;
    }
    const last = keeperSeg(toZone, cur, toTile, false); if (!last) return null; segs.push(last);
    return segs;
  }
  let keeperPlanCache = { key: '', plans: null };
  function keeperPlans() {
    const key = [state.day, state.wd, state.weather, state.season].join('|');
    if (keeperPlanCache.key === key && keeperPlanCache.plans) return keeperPlanCache.plans;
    const plans = {};
    KEEPER_LIST.forEach(info => {
      const v = info.v, H = info.home, door = info.door;
      try {
        let mp = villagerPlacement(v, 0);
        if (mp.zone !== H) mp = { zone: v.s[0].zone, spot: v.s[0].spot };   // 타 구역 대체 스케줄은 출근 동선 밖 → 기본 아침 스팟
        const mTile = (mp.zone === H && mp.spot) ? (keeperSpotTile(H, mp.spot, v.id) || door.slice()) : door.slice();
        const am = keeperRoute(H, mTile, H, door);                            // 아침 스팟 → 가게 문 앞
        const ep = villagerPlacement(v, 2);
        const eTile = keeperSpotTile(ep.zone, ep.spot, v.id) || ((Wd.ZONES[ep.zone].spots[ep.spot] || door).slice());
        const pm = keeperRoute(H, door, ep.zone, eTile);                      // 가게 문 앞 → 저녁 목적지
        plans[info.vid] = { amTile: mTile, am, eve: { zone: ep.zone, tile: eTile }, pm };
      } catch (e) { plans[info.vid] = { amTile: door.slice(), am: null, eve: { zone: H, tile: door.slice() }, pm: null }; }
    });
    keeperPlanCache = { key, plans };
    return plans;
  }
  function keeperSegTiles(segs) { let n = 0; if (segs) for (let i = 0; i < segs.length; i++) n += segs[i].path.length; return n; }
  function keeperTiming(pl) {             // v1.2.2 — 동선 타일 수 ÷ 고정 보행 속도(TILES_PER_GAME_MIN)로 도착·입장 시각을 계산
    if (pl._tm) return pl._tm;
    const amTiles = keeperSegTiles(pl.am), pmTiles = keeperSegTiles(pl.pm);
    const amArriveT = pl.am ? KEEPER_AM_START + amTiles / TILES_PER_GAME_MIN : KEEPER_WORK_START;   // 문 앞 도착 시각 (경로 없음 → 08:50)
    const entryT = Math.min(amArriveT, KEEPER_WORK_START);                                          // 도착 즉시 OR 늦어도 08:50 실내 입장
    const pmArriveT = pl.pm ? KEEPER_WORK_END + pmTiles / TILES_PER_GAME_MIN : KEEPER_WORK_END;     // 저녁 목적지 도착 시각
    pl._tm = { amTiles, pmTiles, amArriveT, entryT, pmArriveT };
    return pl._tm;
  }
  G.keeperTiming = function (vid) {      // QA·디버그용: keeper별 출근/입장/퇴근 도착 시각(게임 분)
    const info = KEEPER_BY_VID[vid]; if (!info) return null;
    const pl = keeperPlans()[info.vid]; if (!pl) return null;
    const tm = keeperTiming(pl);
    return { vid, amTiles: tm.amTiles, pmTiles: tm.pmTiles, amArriveT: tm.amArriveT, entryT: tm.entryT, pmArriveT: tm.pmArriveT };
  };
  G.keeperPxPerSec = KEEPER_PX_PER_SEC;
  function keeperPoseOnSegs(segs, distTiles) {   // v1.2.2 — 비율 p 대신 '걸은 타일 수(distTiles)'를 받아 고정 속도로 전진
    let total = 0; segs.forEach(s => total += s.path.length);
    const lastSeg = segs[segs.length - 1]; const lastC = kCenter(lastSeg.goal);
    if (total === 0) return { zone: lastSeg.zone, tx: lastSeg.goal[0], ty: lastSeg.goal[1], x: lastC[0], y: lastC[1], dir: 'down', moving: false, phase: 0 };
    const walked = clamp(distTiles, 0, total);
    let rem = walked; let seg = lastSeg, d = 0;
    for (let i = 0; i < segs.length; i++) {
      const L = segs[i].path.length;
      if (rem <= L || i === segs.length - 1) { seg = segs[i]; d = Math.min(rem, L); break; }
      rem -= L;
    }
    let from, to, frac = 0;
    if (d >= seg.path.length) { from = seg.path.length ? seg.path[seg.path.length - 1] : seg.start; to = from; }
    else { const full = Math.floor(d); frac = d - full; from = full === 0 ? seg.start : seg.path[full - 1]; to = seg.path[full]; if (d <= 0) { to = from; frac = 0; } }
    const c0 = kCenter(from), c1 = kCenter(to);
    const x = c0[0] + (c1[0] - c0[0]) * frac, y = c0[1] + (c1[1] - c0[1]) * frac;
    let dir = 'down';
    if (to !== from) { const dx = to[0] - from[0], dy = to[1] - from[1]; dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    else if (seg.path.length) { const ds = pathDirs(seg.path, seg.start[0], seg.start[1]); if (ds.length) dir = ds[ds.length - 1]; }
    return { zone: seg.zone, tx: Math.floor(x / TS), ty: Math.floor((y - 10) / TS), x, y, dir, moving: walked > 0 && walked < total, phase: d * 48 * 0.02917 };
  }
  function keeperPose(info, t) {
    const pl = keeperPlans()[info.vid]; if (!pl) return null;
    const tm = keeperTiming(pl);
    if (t < tm.entryT) {                                           // 06:00 ~ 문 앞 도착(늦어도 08:50) 출근 이동 (야외에만 · 고정 40px/s)
      if (pl.am) {
        const pose = keeperPoseOnSegs(pl.am, (t - KEEPER_AM_START) * TILES_PER_GAME_MIN);   // v1.2.2 — (t − 06:00) × TILES_PER_GAME_MIN 타일
        if (pose) return pose;
      }
      const c = kCenter(pl.amTile); return { zone: info.home, tx: pl.amTile[0], ty: pl.amTile[1], x: c[0], y: c[1], dir: 'down', moving: false, phase: 0 };
    }
    if (t < KEEPER_WORK_END) return null;                          // 문 앞 도착(또는 08:50) ~ 18:00 근무 — 실내 카운터에만
    if (t < tm.pmArriveT && pl.pm) {                               // 18:00 ~ 저녁 목적지 도착 퇴근 이동 (야외에만 · 고정 40px/s)
      const pose = keeperPoseOnSegs(pl.pm, (t - KEEPER_WORK_END) * TILES_PER_GAME_MIN);
      if (pose) return pose;
    }
    const c = kCenter(pl.eve.tile); return { zone: pl.eve.zone, tx: pl.eve.tile[0], ty: pl.eve.tile[1], x: c[0], y: c[1], dir: 'down', moving: false, phase: 0 };
  }
  function keeperNpcsInZone(zoneId, t) {
    const out = [];
    for (let i = 0; i < KEEPER_LIST.length; i++) {
      const info = KEEPER_LIST[i]; const pose = keeperPose(info, t);
      if (!pose || pose.zone !== zoneId) continue;
      out.push({ v: info.v, tx: pose.tx, ty: pose.ty, x: pose.x, y: pose.y, dir: pose.dir, moving: pose.moving, phase: pose.phase, keeper: true, keeperRoute: true });
    }
    return out;
  }
  G.keeperZoneAt = function (vid, t) {       // 지도·호감도 표시용: 현재 시각의 실제 위치 구역(근무 중이면 실내 존 id)
    const info = KEEPER_BY_VID[vid]; if (!info) return null;
    const pose = keeperPose(info, t == null ? state.time : t);
    return pose ? pose.zone : info.interior;
  };
  G.keeperPoseAt = function (vid, t) {
    const info = KEEPER_BY_VID[vid]; if (!info) return null;
    return keeperPose(info, t == null ? state.time : t);
  };
  function npcListForZone() {
    if (!state) return [];
    const z0 = zc();
    const t = state.time;
    if (z0 && z0.interior) {           // v0.2.7 실내: 카운터 뒤 상점 주인 NPC — v1.2.2 keeper별 근무 시간(도착 즉시~18:00)에만
      const working = z0.keeper && z0.keeper.vid ? keeperWorkingAt(z0.keeper.vid, t) : false;
      const key = z0.id + '|keeper|' + (working ? 'work' : 'off');
      if (npcCache.key === key) return npcCache.list;
      const list = [];
      if (z0.keeper && working) {
        const v = D.VMAP[z0.keeper.vid];
        if (v) list.push({ v, tx: z0.keeper.tx, ty: z0.keeper.ty, x: z0.keeper.tx * TS + TS / 2, y: z0.keeper.ty * TS + TS / 2 + 10, keeper: true });
      }
      npcCache = { key, list }; return list;
    }
    const slot = slotNow(); const key = [state.zone, slot, state.weather, state.wd, state.season].join('|');
    let base;
    if (npcCache.key === key && npcCache.base) base = npcCache.base;
    else {
      const used = new Set(); base = [];
      D.VILLAGERS.forEach(v => {
        if (KEEPER_BY_VID[v.id]) return;   // v1.2.1 keeper 19명은 시간 기반 동선(keeperNpcsInZone)으로만 배치 — 야외 중복 스폰 0
        const pl = villagerPlacement(v, slot); if (pl.zone !== state.zone) return;
        const zz = Wd.ZONES[pl.zone]; const a = zz.spots[pl.spot]; if (!a) return;
        let tile = null; const start = Math.floor(Wd.h2(v.id.length * 7, v.id.charCodeAt(0), state.day + state.wd) * OFFS.length);
        // v1.1.9 — NPC 스폰 자리: 건물 그림(지붕 포함)·물·나무·바위·경작지·출구를 피한다 (건물 안 스폰 0)
        for (let k = 0; k < OFFS.length; k++) {
          const o = OFFS[(start + k) % OFFS.length]; const tx = a[0] + o[0], ty = a[1] + o[1];
          if (npcTileBlocked(zz, tx, ty)) continue;
          if (used.has(tx + ',' + ty)) continue;
          tile = [tx, ty]; break;
        }
        if (!tile) {   // ±2칸 안에 빈자리가 없으면 ±4칸까지 넓혀 찾는다
          for (let r = 1; r <= 4 && !tile; r++) for (let dy = -r; dy <= r && !tile; dy++) for (let dx = -r; dx <= r && !tile; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const tx = a[0] + dx, ty = a[1] + dy;
            if (npcTileBlocked(zz, tx, ty) || used.has(tx + ',' + ty)) continue;
            tile = [tx, ty];
          }
        }
        if (!tile) tile = a;   // 최후 폴백(월드 validate 상 스팟은 항상 걸을 수 있는 자리)
        used.add(tile[0] + ',' + tile[1]);
        base.push({ v, tx: tile[0], ty: tile[1], x: tile[0] * TS + TS / 2, y: tile[1] * TS + TS / 2 + 10 });
      });
      npcCache = { key, base, list: base };
    }
    const klist = keeperNpcsInZone(state.zone, t);
    return klist.length ? base.concat(klist) : base;
  }
  G.npcListForZone = npcListForZone;
  G.bdayToday = birthdayToday; G.festivalToday = festivalToday;

  /* ═══════ ZONE ENTER ═══════ */
  G.onZoneEnter = function (zoneId, silent) {
    if (window.AS100 && window.AS100.prepareZone) window.AS100.prepareZone(zoneId);
    sitting = null;
    try { ensureFurnZone(zoneId); } catch (e) { }   // v1.1.7 배치 가구 상태(우리 집 기본 가구 시드 포함)
    const z = Wd.ZONES[zoneId];
    npcCache.key = '';
    // slimes (+ v1.0.0 커스텀 몬스터 스탯 p[2])
    if (z.slimes) {
      slimes = z.slimes.map((p, i) => Object.assign({ i, x: p[0] * TS + TS / 2, y: p[1] * TS + TS / 2 + 12, hx: p[0] * TS + TS / 2, hy: p[1] * TS + TS / 2 + 12, hp: 3, maxHp: 3, dmg: 7, kind: 'slime', name: '슬라임', alive: !state.slimeDead['s' + zoneId + ':' + i], wob: Math.random() * 6, hitT: 0, atkT: 0 }, p[2] || {}));
      slimes.forEach(s => { if (s.hp > 0 && s.maxHp < s.hp) s.maxHp = s.hp; });
    } else slimes = [];
    if (window.AS100 && window.AS100.onEnter) window.AS100.onEnter(zoneId);
    // fireflies
    fireflies = []; if (zoneId === 'hill' || zoneId === 'orchard' || zoneId === 'harbor') { const fw = (z.w || MW) * TS, fh = (z.h || MH) * TS; for (let i = 0; i < 20; i++) fireflies.push({ x: Math.random() * fw, y: Math.random() * fh, p: Math.random() * 6 }); }
    const zn = $('#hud-zone'); if (zn) { zn.textContent = z.name; zn.style.opacity = 1; clearTimeout(G.zoneT); G.zoneT = setTimeout(() => zn.style.opacity = 0, 2600); }
    if (!silent) { G.buildHotbar(); }
    if (!z.interior) Wd.buildTerrain(zoneId, state.season);
  };

  /* ═══════ TRANSITION / TRAVEL ═══════ */
  const fadeEl = () => $('#fade');
  G.transition = function (fn, ms) {
    if (G.transitioning) return; G.transitioning = true; const f = fadeEl(); if (f) f.classList.add('on');
    setTimeout(() => {
      try { fn(); } finally { setTimeout(() => { if (f) f.classList.remove('on'); G.transitioning = false; }, 140); }
    }, ms || 260);
  };
  G.travel = function (zoneId) {
    if (!state || zoneId === state.zone) { UI.closeModal(); return; }
    const z = Wd.ZONES[zoneId]; if (!z) return;
    UI.closeModal();
    G.transition(() => { const en = z.entry; state.zone = zoneId; state.px = en[0] * TS + TS / 2; state.py = en[1] * TS + TS / 2 + 8; state.dir = 'down'; G.onZoneEnter(zoneId); save(); });
  };
  function enterZone(zoneId, tx, ty) {
    G.transition(() => { state.zone = zoneId; state.px = tx * TS + TS / 2; state.py = ty * TS + TS / 2 + 6; G.onZoneEnter(zoneId); save(); }, 220);
  }
  /* v0.2.7 — 야외 건물 문 앞에서 실내 맵으로 입장 (WELCOME 매트 바로 위 출구 앞에서 시작) */
  G.enterInterior = function (zoneId) {
    const z = Wd.ZONES[zoneId]; if (!z || !z.interior) return false;
    if (G.transitioning) return true;
    UI.closeModal(); UI.closeDialogue();
    const sp = z.spawn || z.entry;
    G.transition(() => { state.zone = zoneId; state.px = sp[0] * TS + TS / 2; state.py = sp[1] * TS + TS / 2 + 6; state.dir = 'up'; G.onZoneEnter(zoneId); save(); }, 200);
    return true;
  };

  /* ═══════ SLEEP / NEW DAY (v0.2.8: 자유 경작 맵 · 나무 재생 · 스프링클러) ═══════ */
  function resetDaily() { state.talked = {}; state.gifted = {}; state.rockGone = {}; state.forageGone = {}; state.slimeDead = {}; G.rockHit = {}; G.chopHits = {}; G.treeHits = {}; state.flags.revivedDay = false; }
  function applySprinklers() {
    let count = 0; const spr = state.sprinklers || {};
    Object.keys(spr).forEach(k => {
      if (!/^f:/.test(k)) return;   // 온실 화단(g:)은 스프링클러 범위 밖
      const sp = D.SPRINKLERS[spr[k]]; if (!sp) return;
      sprinklerCells(sp, k).forEach(nk => { const p = state.soil[nk]; if (p && p.tilled && !p.water) { p.water = true; count++; } });
    });
    return count;
  }
  G.applySprinklers = applySprinklers;
  /* v0.2.8 — 그루터기→묘목(2일)→다 자란 나무(3일) · 밤마다 가끔 야생 묘목이 돋아난다 */
  function growTreesOvernight() {
    let regrew = 0, matured = 0;
    Object.keys(state.trees).forEach(key => {
      const rec = state.trees[key]; if (!rec) return;
      if (rec.st === -1) { delete state.trees[key]; return; }
      const age = state.daysPlayed - (rec.day || 0);
      if (rec.st === 0 && age >= 2) { rec.st = 1; rec.day = state.daysPlayed; rec.hp = 0; regrew++; }
      else if (rec.st === 1 && age >= 3) { rec.st = 2; rec.day = state.daysPlayed; rec.hp = 0; matured++; }
    });
    let wild = 0;
    if (Math.random() < 0.45) {
      const zones = ['farm', 'orchard', 'hill', 'square', 'shops', 'harbor'];
      const zid = zones[Math.floor(Math.random() * zones.length)]; const z = Wd.ZONES[zid];
      const srcs = (z.trees || []).filter(t => treeAt(z, t.tx, t.ty) && treeAt(z, t.tx, t.ty).stage === 2);
      for (let tries = 0; tries < 40 && srcs.length; tries++) {
        const t = srcs[Math.floor(Math.random() * srcs.length)];
        const d = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
        const x = t.tx + d[0], y = t.ty + d[1];
        const zw = (z.w || Wd.W) - 1, zh = (z.h || Wd.H) - 1;
        if (x < 1 || y < 1 || x >= zw || y >= zh) continue;
        const ch = z.tiles[y][x]; if (ch !== 'g' && ch !== 'm') continue;
        if (Wd.buildingAt(z, x, y) || Wd.propAt(z, x, y) || z.rockMap[x + ',' + y] != null) continue;
        if (treeAt(z, x, y)) continue;
        if (z.exits.some(e => e.tx === x && e.ty === y)) continue;
        state.trees[zid + ':' + x + ',' + y] = { sp: Wd.TREE_SPECIES[z.tiles[t.ty][t.tx]].id, st: 1, hp: 0, day: state.daysPlayed, wild: true };
        wild++; break;
      }
    }
    return { regrew, matured, wild };
  }
  G.growTreesOvernight = growTreesOvernight;
  function sleepNight(forced) {
    UI.closeModal();
    let v100rep = null;
    G.transition(() => {
      if (window.AS100 && window.AS100.overnight) { try { v100rep = window.AS100.overnight(); } catch (e) { console.warn('[v100 overnight]', e); } }
      // grow crops (좌표 키 맵)
      let grew = 0, matured = 0;
      Object.keys(state.soil).forEach(k => {
        const p = state.soil[k]; if (!p) return;
        if (p.crop && p.water) { p.grown++; grew++; if (p.grown >= D.CROPS[p.crop].days) matured++; }
        p.water = false;
      });
      // advance date — v0.2.6 계절 30일(1년 120일)
      state.day++; let seasonChanged = false;
      if (state.day > D.DAYS_PER_SEASON) { state.day = 1; state.season++; seasonChanged = true; if (state.season > 3) { state.season = 0; state.year++; } }
      state.wd = (state.wd + 1) % 7;
      state.weather = Math.random() < 0.22 ? 'rain' : 'sun';
      state.time = DAY_START; state.daysPlayed++;
      resetDaily();
      state.hp = maxHp();
      // 이전 계절 작물은 시든다 — 온실 화단(g:)은 사계절 경작
      let wilted = 0;
      if (seasonChanged) {
        Object.keys(state.soil).forEach(k => {
          if (!/^f:/.test(k)) return;
          const p = state.soil[k];
          if (p && p.crop && D.CROPS[p.crop].season !== state.season) { p.wiltCrop = p.crop; p.crop = null; p.grown = 0; p.water = false; p.wilt = true; wilted++; }
        });
      }
      // morning automatic watering: rain → 내 농장 모든 밭 · 스프링클러 → 범위 밭
      if (state.weather === 'rain') Object.keys(state.soil).forEach(k => { if (/^f:/.test(k)) { const p = state.soil[k]; if (p && p.tilled) p.water = true; } });
      const sprWatered = applySprinklers();
      const trTrees = growTreesOvernight();
      state.water = G.waterMax();
      // v0.2.9: 우리 집 침대 옆에서 아침을 맞는다 + 이 시점에만 슬롯에 하루를 저장
      placeAtHome();
      G.onZoneEnter('in_farmhouse');
      commitDaySave();
      // v1.3.0 — 멀티 방: 잠자기 완료(다음 날) → 모든 참가자에게 새 공유 월드를 전송하고 서버 저장
      if (window.AS_COOP && window.AS_COOP.onSlept) { try { window.AS_COOP.onSlept(); } catch (e) { console.warn('[coop onSlept]', e); } }
      const fest = festivalToday();
      UI.toast(`🌅 ${dateStr()} · ${state.weather === 'rain' ? '🌧️ 비' : '☀️ 맑음'}`, 'good');
      if (seasonChanged) setTimeout(() => UI.toast(`${seasonObj().emoji} ${seasonObj().name}이(가) 시작됐어요! (계절 30일 · ${state.year}년차 ${seasonObj().name} 1일)`, 'love'), 350);
      if (wilted) setTimeout(() => UI.toast(`🍂 계절이 바뀌어 지난 계절 작물 ${wilted}칸이 시들었어요`, ''), 950);
      if (forced) UI.toast('😴 너무 늦어서 그만 잠자리에 들었어요…', '');
      if (grew) setTimeout(() => UI.toast(`🌱 물 준 작물 ${grew}칸이 자랐어요${matured ? ` · ${matured}칸 수확 가능!` : ''}`, 'good'), 650);
      if (state.weather === 'rain') setTimeout(() => UI.toast('🌧️ 오늘은 비가 와서 밭에 자동으로 물이 뿌려졌어요!', ''), 1250);
      else if (sprWatered) setTimeout(() => UI.toast(`💦 스프링클러가 밭 ${sprWatered}칸에 아침 물을 뿌렸어요!`, 'good'), 1250);
      if (trTrees.regrew) setTimeout(() => UI.toast(`🌱 그루터기 ${trTrees.regrew}곳에서 새 싹이 돋았어요 — 몇 일 뒤 다시 나무가 돼요`, 'good'), 1500);
      if (trTrees.matured) setTimeout(() => UI.toast(`🌳 묘목 ${trTrees.matured}그루가 다 자랐어요!`, 'good'), 1650);
      if (trTrees.wild) setTimeout(() => UI.toast(`🌿 야생에 새 묘목이 ${trTrees.wild}그루 돋아났어요`, ''), 1800);
      if (fest) setTimeout(() => UI.toast(`${fest.emoji} 오늘은 ${fest.name}! ${fest.desc}`, 'love'), 2000);
      const bds = birthdayToday();
      if (bds.length) setTimeout(() => UI.toast(`🎂 오늘 생일: ${bds.map(v => v.name).join(', ')}`, 'love'), 2600);
      if (window.AS100 && window.AS100.afterSleep) setTimeout(() => { try { window.AS100.afterSleep(v100rep); } catch (e) { console.warn('[v100 receipt]', e); } }, 700);
    }, 320);
  }
  G.sleepNight = sleepNight;
  function maxHp() { return 100 + (perk('combat4b') ? 20 : 0); }
  G.maxHp = maxHp;

  /* ═══════ ACTIONS ═══════ */
  /* v1.3.3 — 근무·작업 중인 NPC 와도 대화가 되게 접근 범위를 넓힌다
     · 야외: 88px (작업 스팟에 서 있는 주민 · 출퇴근/근무 중 keeper 포함)
     · 실내 카운터 뒤 keeper: 120px, 카운터(상점·조리 핫스팟)를 사이에 둔 자리라면 최대 156px
       (카운터 핫스팟 사각형의 1칸 바깥에 서 있고, 그 카운터가 keeper 타일과 맞닿아 있을 때만) */
  function keeperReach(n) {
    const z = zc(); let reach = 120;
    if (!z || !z.interior || !n.keeper) return reach;
    const ktx = n.tx != null ? n.tx : Math.floor(n.x / TS), kty = n.ty != null ? n.ty : Math.floor((n.y - 10) / TS);
    const ptx = Math.floor(state.px / TS), pty = Math.floor((state.py - 4) / TS);
    (z.hotspots || []).forEach(hs => {
      const w = hs.w || 1, h = hs.h || 1;
      const nearKeeper = ktx >= hs.tx - 1 && ktx <= hs.tx + w && kty >= hs.ty - 1 && kty <= hs.ty + h;
      const nearPlayer = ptx >= hs.tx - 1 && ptx <= hs.tx + w && pty >= hs.ty - 1 && pty <= hs.ty + h;
      if (nearKeeper && nearPlayer) reach = Math.max(reach, 156);
    });
    return reach;
  }
  G.npcReach = function (n) { const z = zc(); return (z && z.interior) ? keeperReach(n) : 88; };
  function nearestNpc() {
    const list = npcListForZone(); if (!list.length) return null;
    const interior = !!(zc() && zc().interior);
    let best = null, bd = 1e9;
    list.forEach(n => {
      const d = Math.hypot(n.x - state.px, n.y - state.py);
      const lim = interior ? keeperReach(n) : 88;
      if (d < lim && d < bd) { bd = d; best = n; }
    });
    return best;
  }
  function nearestBuilding() {
    let best = null, bd = 70; zc().buildings.forEach(b => { const d = Math.hypot(b.ixpx - state.px, b.iypx - state.py); if (d < bd) { bd = d; best = b; } });
    return best;
  }
  function nearestForage() {
    const z = zc(); let best = null, bd = 56;
    z.forages.forEach((f, i) => { if (state.forageGone[z.id + ':' + i]) return; const d = Math.hypot(f.tx * TS + TS / 2 - state.px, f.ty * TS + TS / 2 + 8 - state.py); if (d < bd) { bd = d; best = { f, i }; } });
    return best;
  }
  function nearWater() {
    const z = zc(); const tx = Math.floor(state.px / TS), ty = Math.floor((state.py - 6) / TS);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = Wd.tileAt(z, tx + dx, ty + dy); if (t === 'w') return true; }
    return false;
  }
  function facingWater() { const [tx, ty] = facingTile(); return Wd.tileAt(zc(), tx, ty) === 'w'; }

  function nearestProp(types, bd0) {
    const z = zc(); let best = null, bd = bd0 || 60;
    (z.props || []).forEach(pr => {
      if (types && types.indexOf(pr.type) < 0) return;
      const d = Math.hypot(pr.tx * TS + TS / 2 - state.px, pr.ty * TS + TS / 2 + 6 - state.py);
      if (d < bd) { bd = d; best = pr; }
    });
    return best;
  }
  function slimeTarget(bdMax) {
    let target = null, bd = bdMax || 70;
    slimes.forEach(s => { if (!s.alive) return; const d = Math.hypot(s.x - state.px, s.y - state.py); if (d < bd) { bd = d; target = s; } });
    return target;
  }

  /* ═════════ v0.2.6 행동 우선순위 ═════════
     어떤 도구를 들고 있어도 ① 주민 대화 ② 건물 입장·상점 ③ 출하 상자·헌터 길드·보물상자·우편함
     ④ 수확 가능한 작물 ⑤ 채집물 이 먼저다. 그 다음에야 ⑥ 검 공격 · ⑦ 들고 있는 도구/아이템 사용. */
  /* ═══════ v0.2.7 실내 상호작용 (핫스팟·출구 매트·상점 주인) ═══════ */
  function nearestHotspot() {
    const z = zc(); if (!z || !z.interior || !z.hotspots || !z.hotspots.length) return null;
    const ptx = Math.floor(state.px / TS), pty = Math.floor((state.py - 4) / TS);
    const [ftx, fty] = facingTile();     // 바라보는 방향 선호: 가구 앞에서 그쪽을 보고 【행동】 하면 그 가구가 우선
    let best = null, bd = 1e9, faceBest = null, fbd = 1e9;
    z.hotspots.forEach(hs => {
      const w = hs.w || 1, h = hs.h || 1;
      if (ptx < hs.tx - 1 || ptx > hs.tx + w || pty < hs.ty - 1 || pty > hs.ty + h) return;
      if (ptx >= hs.tx && ptx < hs.tx + w && pty >= hs.ty && pty < hs.ty + h) return;   // 가구가 차지한 칸에 서 있으면 제외
      const cx = (hs.tx + w / 2) * TS, cy = (hs.ty + h / 2) * TS;
      const d = Math.hypot(cx - state.px, cy - state.py);
      if (d < bd) { bd = d; best = hs; }
      if (ftx >= hs.tx && ftx < hs.tx + w && fty >= hs.ty && fty < hs.ty + h && d < fbd) { fbd = d; faceBest = hs; }
    });
    return faceBest || best;
  }
  /* v1.1.8 — 바라보는 칸이 핫스팟 사각형 안이면 그 핫스팟을 돌려준다 (범위 판정은 nearestHotspot 과 같은 규칙).
     주방 조리대 앞에서 【행동】 하면 옆에 있는 식탁 의자에 앉지 않고 바로 요리 모달이 열린다. */
  function facingHotspot() {
    const z = zc(); if (!z || !z.interior || !z.hotspots || !z.hotspots.length) return null;
    const ptx = Math.floor(state.px / TS), pty = Math.floor((state.py - 4) / TS);
    const [ftx, fty] = facingTile();
    for (let i = 0; i < z.hotspots.length; i++) {
      const hs = z.hotspots[i]; const w = hs.w || 1, h = hs.h || 1;
      if (ptx < hs.tx - 1 || ptx > hs.tx + w || pty < hs.ty - 1 || pty > hs.ty + h) continue;
      if (ptx >= hs.tx && ptx < hs.tx + w && pty >= hs.ty && pty < hs.ty + h) continue;   // 핫스팟이 차지한 칸에 서 있으면 제외
      if (ftx >= hs.tx && ftx < hs.tx + w && fty >= hs.ty && fty < hs.ty + h) return hs;
    }
    return null;
  }
  function nearExit() {
    const z = zc(); if (!z || !z.interior || !z.exits || !z.exits.length) return null;
    let best = null, bd = 62;
    z.exits.forEach(e => { const d = Math.hypot(e.tx * TS + TS / 2 - state.px, e.ty * TS + TS / 2 - state.py); if (d < bd) { bd = d; best = e; } });
    return best;
  }
  /* ═══════ v1.0.5 의자·스툴 앉기 — 가구 오브젝트의 sit 정의 사용 ═══════ */
  let sitting = null;    // { id, fromX, fromY, fromDir } — 앉아 있는 동안 state.px/py 는 시트 좌표
  /* v1.1.7 의자 앉기 좌석 규격 — seat.webp 앉은 자세(셀 엉덩이 밑면 = SEAT_ROW 51)를 의자 좌석 표면에 맞춘다.
     · seat = 의자 기준선(발밑)에서 좌석 표면(엉덩이 접촉)까지 px — chair 스프라이트 실측
     · dx = 좌석 중심 보정 px · mode 'over' = 의자 전체 뒤에 앉은 캐릭터 / 'under' = 캐릭터 위에 의자 등받이(뒤돌아 앉기)
     · scale = 앉은 자세 배율 (v1.1.7: 서 있는 키와 같은 1.0) */
  const SEAT_CFG = {
    f_chair_down: { seat: 36, dx: 0, scale: 1, mode: 'over' },
    f_chair_up:   { seat: 36, dx: 0, scale: 1, mode: 'under' },
    f_chair_left: { seat: 36, dx: 2, scale: 1, mode: 'over' },
    f_chair_right:{ seat: 36, dx: -2, scale: 1, mode: 'over' },
    f_stool:      { seat: 31, dx: 0, scale: 1, mode: 'over' },
  };
  function seatSpec(art) { return SEAT_CFG[art] || SEAT_CFG.f_chair_down; }

  /* ══════════ v1.1.7 가구 아이템(오브젝트) — 우리 집 기본 의자·스툴·식탁 + 배치 가구 실오브젝트화 ══════════
     · state.furni[zone] = 배치된 가구 목록. 우리 집(in_farmhouse)은 첫 진입 시 기본 가구 6개(의자 4·스툴 1·식탁 1)로 시드.
     · 의자·스툴은 sit 정의 → SEAT_CFG 좌석에 앉는다(furniture.webp 의 f_chair_* · f_stool 스프라이트 그대로).
     · 가구 배치 모드에서 회수하면 인벤토리 furn_chair/furn_stool/furn_table 아이템으로 돌아가고, 다시 배치할 수 있다. */
  const FURN_ITEMS = { furn_chair: 'f_chair_down', furn_table: 'f_table', furn_stool: 'f_stool', furn_rug: 'f_rug', furn_plant: 'f_plant', furn_shelf: 'f_bookshelf' };
  const FARM_FURN_DEFAULTS = [
    { id: 'stool', item: 'furn_stool', art: 'f_stool', x: 236, y: 344, face: 'down', solid: [222, 332, 250, 342], sit: { face: 'down', sx: 236, stand: [272, 312] } },
    { id: 'table', item: 'furn_table', art: 'f_table', x: 382, y: 430, solid: [322, 358, 442, 426] },
    { id: 'chair_n', item: 'furn_chair', art: 'f_chair_down', x: 382, y: 352, face: 'down', solid: [364, 330, 400, 350], sit: { face: 'down', sx: 382, stand: [382, 322] } },
    { id: 'chair_s', item: 'furn_chair', art: 'f_chair_up', x: 382, y: 452, face: 'up', solid: [364, 430, 400, 450], sit: { face: 'up', sx: 382, stand: [382, 470] } },
    { id: 'chair_w', item: 'furn_chair', art: 'f_chair_right', x: 288, y: 430, face: 'right', solid: [270, 408, 308, 428], sit: { face: 'right', sx: 291, stand: [290, 452] } },
    { id: 'chair_e', item: 'furn_chair', art: 'f_chair_left', x: 476, y: 430, face: 'left', solid: [458, 408, 494, 428], sit: { face: 'left', sx: 473, stand: [474, 452] } },
  ];
  function ensureFurnZone(zoneId) {
    if (!state) return;
    if (!state.furni || typeof state.furni !== 'object') state.furni = {};
    if (!state.furniSeed || typeof state.furniSeed !== 'object') state.furniSeed = {};
    if (!Array.isArray(state.furni[zoneId])) state.furni[zoneId] = [];
    if (zoneId === 'in_farmhouse' && !state.furniSeed.in_farmhouse) {
      state.furni.in_farmhouse = FARM_FURN_DEFAULTS.map(e => JSON.parse(JSON.stringify(e)));
      state.furniSeed.in_farmhouse = 1;
    }
  }
  function furnToObj(e) {
    const o = { id: e.id, art: e.art, x: e.x, y: e.y, sc: e.sc || 1, dyn: true, item: e.item, face: e.face || 'down' };
    if (e.layer) o.layer = e.layer;
    if (e.solid) o.solid = e.solid;
    if (e.sit) {
      const S = seatSpec(e.art);
      o.sit = { face: e.sit.face || e.face || 'down', sx: e.sit.sx != null ? e.sit.sx : e.x, sy: e.y - S.seat, stand: e.sit.stand || [e.x, e.y + 26] };
    }
    return o;
  }
  function zoneObjs(z) {
    if (!z) return [];
    const stat = z.interior ? (z.objects || []) : [];
    ensureFurnZone(z.id);
    const dyn = (state.furni[z.id] || []).map(furnToObj);
    return stat.length ? stat.concat(dyn) : dyn;
  }
  G.zoneObjs = zoneObjs;
  G.furnList = (zoneId) => { ensureFurnZone(zoneId || state.zone); return state.furni[zoneId || state.zone]; };
  G.furnDefaults = FARM_FURN_DEFAULTS;
  G.pickFurn = function (zoneId, id) {
    const list = G.furnList(zoneId); const i = list.findIndex(e => e.id === id); if (i < 0) return null;
    const e = list[i]; list.splice(i, 1); return e;
  };
  function nearestChair() {
    const z = zc(); if (!z || !z.interior) return null;
    let best = null, bs = 1e9; const dir = state.dir;
    zoneObjs(z).forEach(o => {
      if (!o.sit) return;
      const dx = o.x - state.px, dy = (o.y - 22) - state.py, d = Math.hypot(dx, dy);
      // v1.1.7: 아주 가깝면(≤42px) 항상, 조금 떨어져도(≤64px) 의자 쪽을 바라고 있으면 앉는다 (새로 배치한 의자도 타일 앞에서 바로 앉기)
      const face = (dir === 'up' && dy < -18 && Math.abs(dx) <= 32) || (dir === 'down' && dy > 18 && Math.abs(dx) <= 32) || (dir === 'left' && dx < -18 && Math.abs(dy) <= 32) || (dir === 'right' && dx > 18 && Math.abs(dy) <= 32);
      if (d >= 64 || !(d < 42 || face)) return;
      if (d < bs) { bs = d; best = o; }
    });
    return best;
  }
  G.nearChair = () => { const ch = nearestChair(); return ch ? ch.id : null; };
  G.sitting = () => (sitting ? Object.assign({}, sitting) : null);
  G.sitOn = function (o) {
    if (!o || !o.sit || sitting) return false;
    const st = o.sit;
    sitting = { id: o.id, fromX: state.px, fromY: state.py, fromDir: state.dir };
    state.px = st.sx; state.py = st.sy; state.dir = st.face; moving = false; G.action = null;
    UI.toast('🪑 의자에 앉았어요 — 【행동】이나 이동키로 일어나요', '');
    return true;
  };
  G.standUp = function () {
    if (!sitting) return false;
    const z = zc(); const ch = z && zoneObjs(z).find(o => o.id === sitting.id);
    const st = ch && ch.sit;
    if (st && st.stand && !solidPx(st.stand[0], st.stand[1])) { state.px = st.stand[0]; state.py = st.stand[1]; }
    else { state.px = sitting.fromX; state.py = sitting.fromY; }
    state.dir = 'down'; sitting = null;
    return true;
  };
  function actHotspot(hs) {
    if (!hs) return;
    const k = hs.kind;
    if (k === 'shop') { UI.openShop(hs.shop, hs.tab); return; }
    if (k === 'cook') { UI.openCook(hs.cat || 'drink'); return; }
    if (k === 'craft') { UI.openCraft(); return; }
    if (k === 'sleep') { UI.openSleepSheet(); return; }
    if (k === 'codex') { UI.openCodex(); return; }
    if (k === 'calendar') { UI.openCalendar(state.season); return; }
    if (k === 'bundle') { UI.openBundles(); return; }
    if (k === 'cellar') { if (window.AS100 && window.AS100.openCellar) window.AS100.openCellar(); return; }   // v1.1.9 집 3단계 벽면 핫스팟
    if (k === 'baby') { if (window.AS100 && window.AS100.openBabyRoom) window.AS100.openBabyRoom(); return; }
    if (k === 'sink') { refillWater(); return; }
    if (k === 'observatory') {
      const signs = ['쌍둥이자리', '오리온자리', '벚꽃자리', '별빛 물고기자리'];
      UI.flavor('🔭 오늘의 별자리', '거대한 망원경을 들여다보니 별들이 쏟아져요. 오늘의 별자리는 ' + signs[state.day % 4] + ' — 밤하늘이 유난히 맑아 보여요. (오늘 ' + dateStr() + ')');
      return;
    }
    if (k === 'barn_cow') {
      if (state.flags.cowDay === state.daysPlayed) return;
      state.flags.cowDay = state.daysPlayed; addItem('milk', 1); xp('ranch', 10); save();
      UI.toast('🐄 젖소의 털을 빗겨 주고 신선한 우유를 짰어요! (+10 목축·채집 XP)', 'good'); return;
    }
    if (k === 'barn_hen') {
      if (state.flags.henDay === state.daysPlayed) return;
      state.flags.henDay = state.daysPlayed; addItem('egg', 1); xp('ranch', 8); save();
      UI.toast('🐔 닭장을 정리하고 달걀을 한 개 주웠어요! (+8 목축·채집 XP)', 'good'); return;
    }
    if (k === 'mine_enter') {
      // v1.3.2 — 광산 입구가 북쪽 절벽으로 옮겨갔으므로 승강기 핫스팟은 (v100 tryAct 가 먼저 잡지 못해도) 승강기 층 선택으로 내려간다
      if (window.AS100 && window.AS100.enterFloor) { UI.toast('🛗 승강기를 타고 별빛 광산 안으로 내려갑니다…', ''); window.AS100.enterFloor('mine', (state.mine && state.mine.floor) || 1); return; }
      UI.toast('🛗 승강기를 타고 별빛 광산 안으로 내려갑니다…', '');
      enterZone('hill', 20, 7); return;
    }
    if (k === 'mine_supply') {
      if (state.flags.supplyDay === state.daysPlayed) return;
      state.flags.supplyDay = state.daysPlayed;
      addItem('coal', 2, { silent: true }); addItem('copper', 2, { silent: true });
      let extra = '';
      if (Math.random() < 0.5) { addItem('iron', 1, { silent: true }); extra = ' · ⚙️ 철 광석 ×1'; }
      xp('mine', 10); save(); G.buildHotbar();
      UI.toast('📦 광산 보급 상자! ⚫ 석탄 ×2 · 🟠 구리 광석 ×2' + extra, 'gold'); return;
    }
    if (k === 'wanted') {
      UI.flavor('📜 현상수배 게시판', '별빛 언덕 광산의 슬라임 소탕에 현상금이 걸려 있지요! 슬라임을 처치하면 슬라임 젤과 골드를 얻고, 광산 깊은 곳의 보물상자에서는 강철 사냥검·별빛 대검이 나온답니다. 검과 장비는 옆 카운터에서 준비하세요.');
      return;
    }
    if (k === 'lighthouse') {
      const fest = festivalToday();
      UI.flavor('🗺️ 해도 책상', '등대 꼭대기의 불빛이 바다를 비춰요. ' + (fest ? `오늘은 ${fest.name}이 있는 날이에요!` : '다음 축제는 달력(메뉴 → 축제·생일 달력, 또는 마을 회관 접수대)에서 확인해요.') + ' 해도 여백에는 오늘의 파도와 조수 시각이 적혀 있네요.');
      return;
    }
    UI.flavor(hs.title || hs.label, hs.text || '');
  }
  G.nearHotspot = () => { const hs = nearestHotspot(); return hs ? hs.id : null; };
  G.nearExit = () => { const e = nearExit(); return e ? [e.tx, e.ty] : null; };

  G.act = function () {
    if (!state || paused()) return;
    const tool = curTool();
    // ① 주민 — v1.1.3: 건물 문 앞 타일(b.ix,b.iy)에 서서 문 쪽(위)을 보고 있으면, 주민이 곁에 있어도 문 안으로 들어가는 것을 우선한다
    const npc = nearestNpc();
    const doorB = npc ? zc().buildings.find(bb => bb.ix === Math.floor(state.px / TS) && bb.iy === Math.floor((state.py - 4) / TS)) : null;
    /* v1.3.3 — 실내 카운터(상점·조리 핫스팟)를 정면으로 바라보고 있으면 카운터 메뉴가 먼저다.
       대화는 카운터를 등지거나 옆에서 【행동】, 또는 상점 창의 「💬 대화」 버튼으로도 열 수 있다. */
    const fhAct = zc().interior ? facingHotspot() : null;
    const counterFirst = !!(npc && npc.keeper && fhAct && (fhAct.kind === 'shop' || fhAct.kind === 'cook'));
    if (npc && !counterFirst && !(doorB && state.dir === 'up')) { UI.openDialogue(npc); return; }
    // ② 건물 문·게시판·상점
    const b = nearestBuilding(); if (b) { interactBuilding(b); return; }
    // ②a v1.0.0 확장 상호작용 (설비·가축·광산·축제·항해·온천·상점가구 등)
    if (window.AS100 && window.AS100.tryAct(tool)) return;
    // ②b 실내: 앉아 있으면 일어나기 · 의자 앉기 · 출구 매트 · 가구/카운터 상호작용
    if (zc().interior) {
      if (sitting) { G.standUp(); return; }
      // v1.2.0 — 가구 배치 모드(decoMode) 폐지: 도끼를 들고 가구 앞에서 【행동】 이면 위 tryAct 가 먼저 가구 회수(톡!)를 처리한다.
      // 맨손·다른 도구를 들었을 때는 기존처럼 핫스팟·의자 앉기·출구가 그대로 동작한다.
      // v1.1.8: 바라보는 칸이 핫스팟(주방 조리대·침대 등)이면 가까운 의자보다 먼저 실행한다
      const fh = facingHotspot(); if (fh) { actHotspot(fh); return; }
      const ch = nearestChair(); if (ch) { G.sitOn(ch); return; }
      const ex = nearExit(); if (ex) { enterZone(ex.to[0], ex.to[1], ex.to[2]); return; }
      const hs = nearestHotspot(); if (hs) { actHotspot(hs); return; }
    }
    // ③ 소품: 우체통(v1.1.4 우선 — 우체통 바로 앞에서 【행동】 → 우편함) · 달력판 · 출하 상자 · 헌터 길드 · 보물상자
    const prCal = nearestProp(['calendar'], 64); if (prCal) { UI.openCalendar(state.season); return; }   // v1.2.0 마사 잡화점 앞 달력판
    /* v1.3.2 — 우체통 분리: 내 우편함은 우리 집 앞 우체통(farm)에서만 열린다. 마을 광장·상점가 등 다른 구역 우체통은 안내 문구만 */
    const prMail = nearestProp(['pmail'], 58);
    if (prMail) {
      if (state.zone === 'farm' && window.AS100 && window.AS100.openMailbox) window.AS100.openMailbox();
      else UI.flavor('📮 마을 우체통', '다른 주민들의 편지가 오가는 우체통이에요. 내 우편함은 우리 집 앞 우체통에서 열 수 있어요.');
      return;
    }
    const prBin = nearestProp(['bin'], 58); if (prBin) { UI.openShip(); return; }
    const prGuild = nearestProp(['guild'], 68); if (prGuild) { G.enterInterior('in_guild'); return; }
    const prChest = nearestProp(['chest'], 62);
    if (prChest) {
      const zz = zc(); const ck2 = zz.id + ':' + (prChest.cid != null ? prChest.cid : 0);
      const already = prChest.wtier != null ? !!state.chests[ck2] : state.chests[ck2] === state.daysPlayed;
      // v1.1.4 — 던전 보물상자 옆에 몬스터가 붙어 있을 때는 무기 공격이 우선 (이미 연 상자는 무시하고 지나간다)
      if (!already && !(tool.kind === 'sword' && slimeTarget(74))) { openChest(prChest); return; }
    }
    // ④ 수확 가능한 작물 — 도구와 무관하게 최우선 수확 (v0.2.8 좌표 키 맵)
    const [ftx0, fty0] = facingTile();
    let ftx = ftx0, fty = fty0;
    let pk = plotKeyAt(ftx, fty);
    if (!pk) { const ux = Math.floor(state.px / TS), uy = Math.floor((state.py - 4) / TS); const p2 = plotKeyAt(ux, uy); if (p2) { pk = p2; ftx = ux; fty = uy; } }
    if (pk) { const plot = state.soil[pk]; if (plot && plot.crop && plot.grown >= D.CROPS[plot.crop].days) { harvest(pk); return; } }
    // ⑤ 채집물
    const fg = nearestForage(); if (fg) { pickupForage(fg); return; }
    // ⑥ 무기: 몬스터 공격 (v1.1.4 — 직검·단검·둔기 근접 / 원거리 활·새충·석궁 발사)
    if (tool.kind === 'sword') {
      if (!state.sword) { swing('sword', ftx0, fty0); return; }
      const sw = weaponDef();
      if (sw && sw.family === 'ranged') { if (atkCd <= 0) { atkCd = sw.cd || 0.3; fireWeapon(sw); } return; }
      const target = slimeTarget(sw && sw.family === 'hammer' ? 82 : 74); if (target) { hitSlime(target); return; }
    }
    // ⑦ 도구·아이템 사용
    const z = zc();
    const rk = z.rockMap[ftx0 + ',' + fty0];
    const rockNear = () => { let best = null, bd = 58; (z.rocks || []).forEach((r, i) => { if (state.rockGone['r' + z.id + ':' + i]) return; const d = Math.hypot(r[0] * TS + TS / 2 - state.px, r[1] * TS + TS / 2 - state.py); if (d < bd) { bd = d; best = i; } }); return best; };
    const rfi = rk != null && !state.rockGone['r' + z.id + ':' + rk] ? rk : rockNear();
    if (rfi != null && tool.id === 'pick') { hitRock(rfi); return; }
    /* v0.2.8 나무 — 바라보는 칸 우선, 없으면 근처 74px 내 가장 가까운 나무/그루터기/묘목 */
    const treeNear = () => {
      let best = treeAt(z, ftx0, fty0); if (best) return best;
      let bd = 74, out = null;
      const test = (tx, ty) => { const t = treeAt(z, tx, ty); if (!t) return; const d = Math.hypot(tx * TS + TS / 2 - state.px, ty * TS + TS / 2 - state.py); if (d < bd) { bd = d; out = t; } };
      (z.trees || []).forEach(tr => test(tr.tx, tr.ty));
      for (const k in state.trees) { if (k.indexOf(z.id + ':') !== 0) continue; const rec = state.trees[k]; if (!rec || rec.st < 0) continue; const [tx, ty] = keyCoords(k.slice(z.id.length + 1)); test(tx, ty); }
      return out;
    };
    const ck = chopIdx(z.id, ftx0, fty0) >= 0 ? chopIdx(z.id, ftx0, fty0) : (CHOPS[z.id] || []).findIndex((p, i) => !state.rockGone['c' + z.id + ':' + i] && Math.hypot(p[0] * TS + TS / 2 - state.px, p[1] * TS + TS / 2 - state.py) < 68);
    if (tool.id === 'axe') { const tr = treeNear(); if (tr) { hitTree(tr); return; } if (ck >= 0) { hitChop(ck); return; } }
    // 물가: 낚싯대 → 낚시 · 물뿌리개 → 물 뜨기
    if (nearWater() || facingWater()) {
      if (tool.id === 'rod') { startFishing(); return; }
      if (tool.id === 'water' && !pk) { refillWater(); return; }
    }
    if (tool.id === 'hoe') { useHoe(ftx, fty, pk); return; }
    if (tool.id === 'water') { useWater(ftx, fty, pk); return; }
    if (tool.id === 'seed') { useSeed(pk, tool.item); return; }
    if (tool.id === 'sprinkler') { placeSprinkler(ftx, fty, pk, tool.item); return; }
    if (tool.id === 'pick') {
      if (rfi != null) { hitRock(rfi); return; }
      // v0.2.8: 곡괭이로 이미 갈린 빈 밭을 치면 원래 풀밭으로 되돌린다
      if (pk && /^f:/.test(pk)) {
        const p = state.soil[pk];
        if (p && p.tilled && !p.crop) { untill(pk, ftx, fty); return; }
      }
      swing('pick', ftx0, fty0); return;                     // v0.2.9: 대상이 없으면 조용히 헛스윙만
    }
    if (tool.id === 'axe') { swing('axe', ftx0, fty0); return; }
    if (tool.id === 'rod') { swing('rod', ftx0, fty0); return; }
    if (tool.kind === 'item') {
      const it = D.ITEMS[tool.item];
      const EAT = ['food', 'drink', 'wine', 'tea', 'coffee'];
      if (EAT.indexOf(it.cat) >= 0) {
        const v100eat = window.AS100 && window.AS100.onEat ? window.AS100.onEat(tool.item) : null;
        if (state.hp >= maxHp() && !v100eat) return;
        const heal = it.cat === 'wine' ? 25 : it.cat === 'food' ? 20 : 15;
        state.hp = Math.min(maxHp(), state.hp + heal); removeItem(tool.item, 1); G.buildHotbar();
        UI.toast(`${it.emoji} ${it.name} ${it.cat === 'food' ? '먹기' : '마시기'}! 체력 +${heal}${v100eat ? ' · ' + v100eat : ''}`, 'good'); return;
      }
      return;                                               // v0.2.9: 안내 토스트 없이 조용히
    }
    if (tool.kind === 'sword') { swing('sword', ftx0, fty0); return; }
    // 빈손: 할 수 있는 일이 없으면 아무 메시지도 띄우지 않는다
  };

  function interactBuilding(b) {
    if (b.in) { G.enterInterior(b.in); return; }   // v0.2.7: 문 앞 【행동】 → 실내 맵으로 입장
    if (b.kind === 'house') { UI.openSleepSheet(); return; }
    if (b.kind === 'bundle') { UI.openBundles(); return; }
    if (b.kind === 'calendar') { UI.openCalendar(); return; }
    if (b.kind === 'codex') { UI.openCodex(); return; }
    if (b.kind === 'cook') { UI.openCook(b.cookCat || 'wine'); return; }
    if (b.kind === 'shop') { UI.openShop(b.shop, b.shopTab); return; }
    // flavor
    const F = {
      barn: ['🐄 축사', '양들이 메에에… 하고 반겨요. 소들은 느긋하게 꼬리를 흔들고 있어요. (가축 돌보기·목축 확장은 v0.2에서!)'],
      greenhouse: ['🌿 온실', '온실 안은 사계절 내내 봄이에요. 희귀한 꽃과 허브가 초록빛을 뽐내고 있네요.'],
      observatory: ['🔭 별빛 천문대', '거대한 망원경이 하늘을 향해 있어요. 오늘의 별자리: ' + ['쌍둥이자리', '오리온자리', '벚꽃자리', '별빛 물고기자리'][state.day % 4] + ' — 밤하늘이 유난히 맑아 보여요.'],
      morgana: ['🧪 모르가나의 오두막', '부글부글 끓는 물약 냄새가 진동해요. 모르가나가 웃으며 말해요. "허브를 가져오면 좋은 물약을 만들어 줄게." (물약 제조는 v0.2 예정)'],
      lighthouse: ['🗼 벚꽃 등대', '등대 꼭대기의 불빛이 바다를 비춰요. ' + (festivalToday() ? `오늘은 ${festivalToday().name}이 있는 날이에요!` : '다음 축제는 달력(메뉴 → 축제·생일 달력)에서 확인해요.')],
      inn: ['🏨 달빛 여관', '아늑한 여관 안에서 피아노 소리가 들려요. 여관 앞 벤치에서 잠시 쉬어 갈 수 있어요.'],
      furniture: ['🪑 빈센트 가구공방', '나무 향기가 가득해요. "좋은 가구는 백 년을 갑니다. 집 꾸미기용 가구는 다음 업데이트에서 선보일게요!"'],
      sanctuaryFlavor: ['🌸 벚꽃 성소', '벚꽃 성소 복원 번들에서 제출하여 성소를 복원해요!'],
    };
    const f = F[b.id] || [b.emblem + ' ' + b.name, b.name + ' 문이 닫혀 있어요.'];
    UI.flavor(f[0], f[1]);
  }

  /* ── farming (v0.2.8 자유 경작 · 도구 휘두름 모션/이펙트) ── */
  function swing(kind, tx, ty) { G.action = { kind, dir: state.dir, t: 0, dur: kind === 'sword' ? 0.26 : 0.34, tx, ty }; }
  G.swing = function (kind, tx, ty, fxKind) { swing(kind, tx, ty); if (fxKind) spawnFx(fxKind, tx, ty); };
  G.spawnFx = function (kind, tx, ty) { spawnFx(kind, tx, ty); };
  function useHoe(tx, ty) {
    if (state.zone !== 'farm' && state.zone !== 'in_greenhouse' && state.zone !== 'in_farmgh' && state.zone !== 'island') { swing('hoe', tx, ty); return; }
    const tier = tierOf('hoe');
    const tiles = areaTiles(tx, ty, tier, state.dir);
    let n = 0, skipped = 0;
    for (let k = 0; k < tiles.length; k++) {
      const ax = tiles[k][0], ay = tiles[k][1];
      const exist = plotKeyAt(ax, ay);
      if (exist) {
        const p = state.soil[exist];
        if (p && p.wilt) { p.wilt = false; p.wiltCrop = null; n++; }
        else if (p && p.tilled) skipped++;
        else if (state.zone === 'in_greenhouse' || state.zone === 'in_farmgh') { state.soil[exist] = { tilled: true, water: false, crop: null, grown: 0, wilt: false }; n++; }
        continue;
      }
      if (!canTillAt(ax, ay)) continue;
      const nk = state.zone === 'island' ? ('t:' + ax + ',' + ay) : state.zone === 'in_farmgh' ? ('h:' + ax + ',' + ay) : fkeyOf(ax, ay);
      state.soil[nk] = { tilled: true, water: false, crop: null, grown: 0, wilt: false }; n++;
    }
    swing('hoe', tx, ty);
    if (!n) return;                                           // v0.2.9: 갈 수 없는 칸이면 조용히 헛스윙만
    spawnFx('dirt', tx, ty);
    xp('farm', Math.min(25, 5 * n));
  }
  /* 곡괭이로 이미 갈린 빈 밭을 치면 원래 풀밭으로 */
  function untill(key, tx, ty) {
    const p = state.soil[key]; if (!p || !p.tilled || p.crop) return false;
    delete state.soil[key]; if (state.sprinklers[key]) delete state.sprinklers[key];
    swing('pick', tx, ty); spawnFx('dirt', tx, ty);
    return true;
  }
  function useWater(tx, ty) {
    const tier = tierOf('water');
    const tiles = areaTiles(tx, ty, tier, state.dir);
    let n = 0, empty = 0, noWater = false, already = 0;
    for (let k = 0; k < tiles.length; k++) {
      const key = plotKeyAt(tiles[k][0], tiles[k][1]); if (!key) { empty++; continue; }
      const p = state.soil[key]; if (!p || !p.tilled) { empty++; continue; }
      if (p.water) { already++; continue; }
      if (state.water <= 0) { noWater = true; break; }
      p.water = true; state.water--; n++;
    }
    if (n) { swing('water', tx, ty); spawnFx('water', tx, ty); xp('farm', Math.min(20, 3 * n)); G.buildHotbar(); if (window.AS100 && window.AS100.onWatered) window.AS100.onWatered(); }
    else if (noWater) { UI.toast('💧 물이 없어요 — 연못·우물에서 물뿌리개로 물을 뜨세요', 'bad'); }
    else if (already) { swing('water', tx, ty); spawnFx('water', tx, ty); }
    else swing('water', tx, ty);                              // v0.2.9: 밭이 없으면 조용히 헛스윙
  }
  function refillWater() {
    const wm = G.waterMax();
    if (state.water < wm) { state.water = wm; swing('water', state.px / TS, state.py / TS); UI.toast(`💧 물뿌리개를 가득 채웠어요! (${state.water}/${wm})`, 'good'); G.buildHotbar(); }
    else swing('water', state.px / TS, state.py / TS);
  }
  function useSeed(key, sid) {
    const it = D.ITEMS[sid]; if (!it) return;
    if (it.tree) {   // v0.2.8 나무 씨앗 → 빈 땅에 묘목 심기
      const [tx, ty] = facingTile(); const z = zc();
      if (!canPlantTreeAt(tx, ty)) return;
      if (!(state.inv[sid] > 0)) return;
      const fk = fkeyOf(tx, ty); if (state.soil[fk] && state.soil[fk].crop) return;
      delete state.soil[fk]; delete state.sprinklers[fk];
      setTreeRec(z, tx, ty, { sp: it.tree, st: 1, hp: 0, day: state.daysPlayed, planted: true });
      removeItem(sid, 1);
      swing('hoe', tx, ty); spawnFx('dirt', tx, ty);
      UI.toast(`🌱 ${it.name} 심기 완료! 며칠 지나면 ${Wd.TREE_BY_ID[it.tree].name} 묘목이 자라요`, 'good');
      save(); G.buildHotbar(); return;
    }
    if (!key) return;                                      // v0.2.9: 안내 토스트 없이 조용히
    const plot = state.soil[key];
    if (!plot || !plot.tilled) return;
    if (plot.crop) return;
    if (!(state.inv[sid] > 0)) return;
    const cropId = it.crop; const c = D.CROPS[cropId];
    const gh = /^g:/.test(key);
    if (!gh && state.zone !== 'island' && c.season !== state.season) UI.toast(`⚠️ ${c.name} 씨앗은 ${D.SEASONS[c.season].name} 계절 작물이에요… 그래도 심어 볼게요!`, '');
    plot.crop = cropId; plot.grown = 0; plot.wilt = false; plot.wiltCrop = null; removeItem(sid, 1); xp('farm', 5); save();
    const [ptx, pty] = keyCoords(key); swing('hoe', ptx, pty); spawnFx('dirt', ptx, pty);
    UI.toast(gh ? `🌿 온실 화단에 ${c.name} 씨앗을 심었어요! (온실은 사계절 내내 자라요)` : `🌱 ${c.name} 씨앗을 심었어요!`, 'good'); G.buildHotbar();
    if (window.AS100 && window.AS100.onSeedPlanted) window.AS100.onSeedPlanted();
  }
  function placeSprinkler(tx, ty, key, id) {
    if (!key) return;
    if (/^g:/.test(key)) return;
    if (!(state.inv[id] > 0)) return;
    if (state.sprinklers[key]) return;
    const p = state.soil[key]; if (p && p.crop) return;
    state.sprinklers[key] = id; removeItem(id, 1); swing('hoe', tx, ty); save(); G.buildHotbar();
    const sp = D.SPRINKLERS[id];
    UI.toast(`💦 ${sp.name} 설치 완료! ${sp.desc}`, 'good');
  }
  function openChest(pr) {
    const z = zc(); const cid = pr.cid != null ? pr.cid : 0; const key = z.id + ':' + cid;
    const perm = pr.wtier != null;   // v1.1.4 던전 보물상자는 1회성 (층 등급 보상)
    if (perm) { if (state.chests[key]) return; state.chests[key] = 1; }
    else { if (state.chests[key] === state.daysPlayed) return; state.chests[key] = state.daysPlayed; }
    const got = []; let gi = 0;
    const grant = (id, n) => { addItem(id, n, { silent: true }); spawnPickupFx(id, n, pr.tx * TS + TS / 2, pr.ty * TS + TS / 2 + 18, gi++ % 6, 6); got.push(`${D.ITEMS[id].emoji} ${D.ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`); };
    const wt = pr.wtier != null ? pr.wtier : (pr.deep ? 4 : 1);
    let wg = null; if (window.AS100 && window.AS100.grantWeapon) wg = window.AS100.grantWeapon(null, { tier: wt, silent: true });
    if (wg) got.push(`${wg.tierEmoji} ${wg.name} (6번 무기 칸 장착)`); else grant('starcrystal', 1);
    if (wt >= 3) { grant('goldore', 2); grant('amethyst', 1); grant('coal', 3); }
    else if (wt === 2) { grant('goldore', 1); grant('iron', 2); grant('coal', 2); }
    else { grant('copper', 2); grant('coal', 2); }
    const g = 60 * wt + 40 + (wt >= 3 ? 200 : 0); gold(g); xp('mine', 20); save(); G.buildHotbar();
    UI.toast(`📦 ${pr.floorN ? (pr.floorKind === 'ruins' ? '무한 유적 ' : '별빛 광산 ') + pr.floorN + '층 ' : ''}보물상자! ${got.join(' · ')} (+${g} G)`, 'gold');
  }
  function harvest(key) {
    const plot = state.soil[key], c = D.CROPS[plot.crop];
    let n = 1; if (perk('farm4a')) n += 1; if (perk('farm8b') && chance(0.2)) n *= 2;
    if (perk('farm12a') && chance(0.05)) { n += 5; UI.toast(`🥕 전설 거대 작물 등장! ${c.name}이(가) 거대하게 자랐어요!`, 'gold'); }
    let v100t = ''; if (window.AS100 && window.AS100.onHarvest) { const h = window.AS100.onHarvest(key, plot, c); if (h) { n += (h.n || 0); v100t = h.text || ''; } }
    const [ptx, pty] = keyCoords(key);
    addItem(c.item, n, { silent: true }); spawnPickupFx(c.item, n, ptx * TS + TS / 2, pty * TS + TS / 2 + 16, 0, 2);
    if (perk('farm8a') && chance(0.3)) { addItem(c.seed, 1, { silent: true }); spawnPickupFx(c.seed, 1, ptx * TS + TS / 2, pty * TS + TS / 2 + 16, 1, 2); UI.toast('🌰 씨앗 환급! 씨앗 1개를 돌려받았어요', 'good'); }
    xp('farm', 12); UI.toast(`${c.emoji} ${c.name} ${n}개 수확!${v100t ? ' ' + v100t : ''} (+${12} 농사 XP)`, 'good');
    if (c.regrow) { plot.grown = Math.max(0, c.days - 2); plot.water = false; }
    else { state.soil[key] = { tilled: true, water: false, crop: null, grown: 0, wilt: false }; }
    swing('hoe', ptx, pty);
    save(); G.buildHotbar();
  }
  /* ── v0.2.8 도끼 나무 벌목 (도끼 티어 4→3→2→1타 · 별빛 신목 +1타 · 그루터기 2타) ── */
  function treeNeedHits(t) {
    const tier = tierOf('axe');
    if (t.stage === 0) return 2;
    if (t.stage === 1) return 1;
    let need = Math.max(1, D.AXE_HITS[tier] - (perk('ranch8b') ? 1 : 0));
    if (t.sp === 'star') need += 1;
    return need;
  }
  function rollTreeDrops(sp, big) {
    const out = []; const push = (id, n) => { const e = out.find(x => x.id === id); if (e) e.n += n; else out.push({ id, n }); };
    push('wood', 2 + (perk('ranch4b') ? 1 : 0) + (big ? 2 : 0));
    if (chance(0.6)) push('branch', 1);
    if (chance(0.6)) push('sap', 1 + (chance(0.25) ? 1 : 0));
    switch (sp.id) {
      case 'oak': if (chance(0.65)) push('acorn', 1 + (chance(0.25) ? 1 : 0)); break;
      case 'maple': if (chance(0.6)) push('maple_key', 1); if (chance(0.3)) push('sap', 1); break;
      case 'pine': if (chance(0.65)) push('pinecone', 1); break;
      case 'blossom': if (chance(0.55)) push('cherry_pit', 1); if (chance(0.45)) push('blossom', 1); break;
      case 'palm': if (chance(0.7)) push('coconut', 1); break;
      case 'apple': if (chance(0.7)) push('apple', 1 + (chance(0.3) ? 1 : 0)); if (chance(0.55)) push('apple_seed', 1); break;
      case 'peach': if (chance(0.7)) push('peach', 1 + (chance(0.3) ? 1 : 0)); if (chance(0.55)) push('peach_pit', 1); break;
      case 'star': if (chance(0.5)) push('hardwood', 1); if (chance(0.45)) push('starseed', 1); if (chance(0.5)) push('starcrystal', 1); break;
    }
    return out;
  }
  function hitTree(t) {
    const z = zc(); const sp = Wd.TREE_BY_ID[t.sp]; const tier = tierOf('axe');
    if (t.sp === 'star' && t.stage === 2 && tier < 2) { UI.toast('🪓 별빛 신목이에요 — 철 도끼(2단계) 이상이이야 베요', 'bad'); return; }
    const need = treeNeedHits(t);
    G.treeHits = G.treeHits || {};
    const hits = (G.treeHits[t.key] || 0) + 1;
    swing('axe', t.tx, t.ty);
    G.treeShake = { key: t.key, t: 0.32, dur: 0.32 };
    spawnFx('chip', t.tx, t.ty);
    if (hits < need) { G.treeHits[t.key] = hits; UI.toast(`🪓 ${sp.name}에 도끼 자국이 났어요! (${hits}/${need}) 한 번 더!`, ''); return; }
    G.treeHits[t.key] = 0;
    if (t.stage === 2) {
      // 나무 → 쓰러짐 애니메이션 → 그루터기
      setTreeRec(z, t.tx, t.ty, { sp: t.sp, st: 0, hp: 0, day: state.daysPlayed });
      G.treeFalls = G.treeFalls || {};
      G.treeFalls[t.key] = { t: 0, dur: 0.55, sp: t.sp, tx: t.tx, ty: t.ty, dir: Math.random() < 0.5 ? -1 : 1 };
      const drops = rollTreeDrops(sp, t.big);
      const parts = drops.map((d, di) => { addItem(d.id, d.n, { silent: true }); spawnPickupFx(d.id, d.n, t.tx * TS + TS / 2, t.ty * TS + TS / 2 + 16, di, drops.length); return `${D.ITEMS[d.id].emoji}${D.ITEMS[d.id].name}×${d.n}`; });
      xp('ranch', t.big ? 24 : 14);
      UI.toast(`🪵 ${sp.name} 벌목 완성! ${parts.join(' ')} — 그루터기가 남았어요 (두어 번 더 치면 파낼 수 있어요)`, 'good');
    } else if (t.stage === 1) {
      // 묘목 → 뿌고 빈 땅 (씨앗 일부 회수 · 며칠 뒤 다시 나거나 다시 심기 가능)
      setTreeRec(z, t.tx, t.ty, { sp: t.sp, st: -1, hp: 0, day: state.daysPlayed });
      addItem('branch', 1, { silent: true }); spawnPickupFx('branch', 1, t.tx * TS + TS / 2, t.ty * TS + TS / 2 + 16, 0, 2);
      if (chance(0.35)) { addItem(sp.seed, 1, { silent: true }); spawnPickupFx(sp.seed, 1, t.tx * TS + TS / 2, t.ty * TS + TS / 2 + 16, 1, 2); }
      xp('ranch', 4);
      UI.toast(`🌱 ${sp.name} 묘목을 뽑았어요 (나뭇가지 · 며칠 지나면 부근에 다시 돋아요)`, '');
    } else {
      // 그루터기 파기 → 빈 땅 (자유 경작 가능)
      setTreeRec(z, t.tx, t.ty, { sp: t.sp, st: -1, hp: 0, day: state.daysPlayed });
      const wood = 1 + (perk('ranch4b') ? 1 : 0);
      addItem('wood', wood, { silent: true }); spawnPickupFx('wood', wood, t.tx * TS + TS / 2, t.ty * TS + TS / 2 + 16, 0, 2);
      if (chance(0.4)) { addItem('branch', 1, { silent: true }); spawnPickupFx('branch', 1, t.tx * TS + TS / 2, t.ty * TS + TS / 2 + 16, 1, 2); }
      xp('ranch', 6);
      UI.toast(`🪓 그루터기를 팠어요! 통나무 ×${wood} — 이제 빈 풀밭, 곡이로 자유롭게 갈 수 있어요!`, 'good');
    }
    save(); G.buildHotbar();
  }
  /* ── mining & chopping (v0.2.6: 5단계 티어 · 고급 광맥/통나무 해금) ── */
  function hitRock(i) {
    const z = zc(); const r = (z.rocks || [])[i]; if (!r) return;
    const key = 'r' + z.id + ':' + i; const kind = r[2] || 'rock';
    const tier = tierOf('pick');
    swing('pick', r[0], r[1]);
    if (kind === 'ore' && tier < 2) { UI.toast('⛏️ 고급 광맥이에요 — 철 곡이(2단계) 이상이 필요해요', 'bad'); return; }
    if (kind === 'star' && tier < 4) { UI.toast('✨ 별빛 광맥이에요 — 별빛 곡이(4단계)만 캘 수 있어요', 'bad'); return; }
    G.rockHit = G.rockHit || {};
    const need = Math.max(1, D.PICK_HITS[tier] - (perk('mine4b') ? 1 : 0));
    G.rockHit[key] = (G.rockHit[key] || 0) + 1;
    spawnFx('spark', r[0], r[1]);
    if (G.rockHit[key] < need) { UI.toast(`⛏️ 바위에 금이 갔어요! (${G.rockHit[key]}/${need}) 한 번 더!`, ''); return; }
    state.rockGone[key] = 1; G.rockHit[key] = 0;
    const drops = kind === 'star' ? rollStarDrops() : kind === 'ore' ? rollOreDrops() : rollRockDrops();
    const parts = [];
    drops.forEach((d, di) => { const c = d.n * (((perk('mine4a') && chance(0.25)) || (window.AS100 && window.AS100.oreDouble && window.AS100.oreDouble())) ? 2 : 1); addItem(d.id, c, { silent: true }); spawnPickupFx(d.id, c, r[0] * TS + TS / 2, r[1] * TS + TS / 2 + 16, di, drops.length); parts.push(`${D.ITEMS[d.id].emoji}${D.ITEMS[d.id].name}×${c}`); });
    xp('mine', kind === 'rock' ? 12 : 22);
    UI.toast(`⛏️ ${kind === 'star' ? '별빛 광맥' : kind === 'ore' ? '고급 광맥' : '바위'}을 캤다! ${parts.join(' ') || '아무것도 나오지 않았다'}`, 'good');
    if (window.AS100 && window.AS100.onMine) window.AS100.onMine(kind);
    save(); G.buildHotbar();
  }
  function rollRockDrops() {
    const out = []; const push = (id, n) => { const e = out.find(x => x.id === id); if (e) e.n += n; else out.push({ id, n }); };
    if (chance(0.85)) push('stone', 1);
    if (chance(0.45)) push('coal', 1);
    if (chance(0.42)) push('copper', 1);
    if (chance(0.26)) push('iron', 1 + (chance(0.2) ? 1 : 0));
    if (chance(perk('mine8a') ? 0.14 : 0.06)) push('goldore', 1);
    if (chance(perk('mine8a') ? 0.07 : 0.03)) push('amethyst', 1);
    if (perk('mine12a') && chance(0.09)) push('starcrystal', 1);
    const ac = perk('mine8b') ? 3 : 1;
    if (chance(0.04 * ac)) push('fossil', 1); else if (chance(0.05 * ac)) push('oldcoin', 1); else if (chance(0.05 * ac)) push('oldkey', 1);
    return out;
  }
  function rollOreDrops() {
    const out = []; const push = (id, n) => { const e = out.find(x => x.id === id); if (e) e.n += n; else out.push({ id, n }); };
    push('stone', 1); push('goldore', 1); push('iron', 1 + (chance(0.3) ? 1 : 0));
    if (chance(0.7)) push('copper', 1); if (chance(perk('mine8a') ? 0.35 : 0.2)) push('amethyst', 1);
    return out;
  }
  function rollStarDrops() {
    const out = []; const push = (id, n) => { const e = out.find(x => x.id === id); if (e) e.n += n; else out.push({ id, n }); };
    push('starcrystal', 1 + (chance(0.35) ? 1 : 0)); push('goldore', 1); push('amethyst', 1);
    return out;
  }
  function hitChop(i) {
    const z = zc(); const key = 'c' + z.id + ':' + i; const p = CHOPS[z.id][i];
    const kind = p[2] || 'log'; const tier = tierOf('axe');
    swing('axe', p[0], p[1]);
    if (kind === 'big' && tier < 2) { UI.toast('🪓 고급 통나무예요 — 철 도끼(2단계) 이상이 필요해요', 'bad'); return; }
    const need = Math.max(1, D.AXE_HITS[tier] - (perk('ranch8b') ? 1 : 0));
    const hits = (G.chopHits && G.chopHits[key]) || 0;
    spawnFx('chip', p[0], p[1]);
    if (hits + 1 < need) { G.chopHits = G.chopHits || {}; G.chopHits[key] = hits + 1; UI.toast(`🪓 통나무에 도끼 자국이 났어요! (${hits + 1}/${need}) 한 번 더!`, ''); return; }
    state.rockGone[key] = 1; if (G.chopHits) G.chopHits[key] = 0;
    let wood = 2 + (perk('ranch4b') ? 1 : 0); if (kind === 'big') wood += 3;
    addItem('wood', wood, { silent: true }); spawnPickupFx('wood', wood, p[0] * TS + TS / 2, p[1] * TS + TS / 2 + 16, 0, 3);
    if (chance(0.6)) { addItem('branch', 1, { silent: true }); spawnPickupFx('branch', 1, p[0] * TS + TS / 2, p[1] * TS + TS / 2 + 16, 1, 3); }
    let extra = '';
    if (kind === 'big') { const hw = 1 + (chance(0.5) ? 1 : 0); addItem('hardwood', hw, { silent: true }); spawnPickupFx('hardwood', hw, p[0] * TS + TS / 2, p[1] * TS + TS / 2 + 16, 2, 3); extra = ` + 단단한 통나무 ×${hw}`; }
    xp('ranch', kind === 'big' ? 18 : 10); UI.toast(`🪵 ${kind === 'big' ? '고급 통나무 벌목' : '벌목'} 완료! 통나무 ×${wood}${extra} 획득 (+${kind === 'big' ? 18 : 10} 목축·채집 XP)`, 'good'); save(); G.buildHotbar();
  }
  function pickupForage(fg) {
    const z = zc(); const it = D.ITEMS[fg.f.item];
    let n = 1; if (perk('ranch4a')) n += 1;
    const rare = ['honey', 'blossom', 'lavender', 'mushroom', 'berry'].includes(fg.f.item);
    if (perk('ranch8a') && rare && chance(0.5)) n *= 2;
    const fwx = fg.f.tx * TS + TS / 2, fwy = fg.f.ty * TS + TS / 2 + 16;
    addItem(fg.f.item, n, { silent: true }); spawnPickupFx(fg.f.item, n, fwx, fwy, 0, 2);
    if (perk('ranch12a')) { const seeds = Object.values(D.CROPS).filter(c => c.season === state.season); const sd = seeds[Math.floor(Math.random() * seeds.length)].seed; addItem(sd, 1, { silent: true }); spawnPickupFx(sd, 1, fwx, fwy, 1, 2); UI.toast('🌳 숲의 축복: 씨앗 1개도 얻었어요', 'good'); }
    if (perk('ranch12b') && state.flags.firstForageDay !== state.daysPlayed) { state.flags.firstForageDay = state.daysPlayed; gold(100); UI.toast('🎁 대자연의 선물: +100 G', 'gold'); }
    state.forageGone[z.id + ':' + fg.i] = 1; xp('ranch', 8);
    UI.toast(`${it.emoji} ${it.name}${n > 1 ? ' ×' + n : ''} 채집! (+8 목축·채집 XP)`, 'good'); save(); G.buildHotbar();
  }
  /* ── v1.1.4 무기 20종 전투 (직검·단검·둔기·원거리) ── 곡격 간격(atkCd)·치명·기절·넉배·투사체 */
  let atkCd = 0, shots = [];
  function weaponDef() { return state && state.sword ? (D.SWORDS[state.sword] || null) : null; }
  G.weaponDef = weaponDef;
  function weaponDmgBase(sw) {
    let d = sw.dmg;
    if (perk('combat4a')) d *= 1.2;
    if (perk('combat12b')) d *= 1.3;
    if (window.AS100 && window.AS100.ringDmg) d *= window.AS100.ringDmg();
    return d;
  }
  function hitSlime(s, opt) {
    if (!state.sword) { UI.toast('🗡 6번 무기 칸에 무기가 있어야 싸울 수 있어요', ''); return; }
    const sw = weaponDef(); if (!sw) return;
    if (atkCd > 0 && !(opt && opt.force)) return;
    atkCd = sw.cd || 0.28;
    if (sw.family === 'ranged') { fireWeapon(sw); return; }
    swing('sword', Math.floor(s.x / TS), Math.floor(s.y / TS));
    let dmg = weaponDmgBase(sw); let crit = false;
    const critCh = (sw.crit || 0) + (perk('combat8a') ? 0.15 : 0);
    if (critCh > 0 && chance(critCh)) { dmg *= 2; crit = true; }
    if (sw.stun) s.stun = Math.max(s.stun || 0, sw.stun);
    if (sw.knock) { const dx = s.x - state.px, dy = s.y - state.py; const dd = Math.hypot(dx, dy) || 1; s.kx = (dx / dd) * sw.knock; s.ky = (dy / dd) * sw.knock; }
    applyMonsterDamage(s, dmg, sw.name, crit, sw);
  }
  function fireWeapon(sw) {
    let ammoId = null;
    if (sw.ammo) {
      for (const id of ['goldore', 'iron', 'copper', 'stone']) { if ((state.inv[id] || 0) > 0) { ammoId = id; break; } }
      if (!ammoId) { UI.toast('🪃 탄환이 없어요 — 돌·구리·철·금 광석이 필요해요', 'bad'); atkCd = 0.1; return; }
    }
    let tg = null, bd = sw.range || 250;
    slimes.forEach(s => { if (!s.alive) return; const d = Math.hypot(s.x - state.px, s.y - state.py); if (d < bd) { bd = d; tg = s; } });
    const fv = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[state.dir] || [0, 1];
    let vx = fv[0], vy = fv[1];
    if (tg) { const dx = tg.x - state.px, dy = tg.y - state.py; const d = Math.hypot(dx, dy) || 1; vx = dx / d; vy = dy / d; }
    if (ammoId) removeItem(ammoId, 1);
    swing('sword', Math.floor(state.px / TS + fv[0] * 1.5), Math.floor(state.py / TS + fv[1] * 1.5));
    const spd = 560;
    shots.push({ x: state.px + vx * 12, y: state.py - 22 + vy * 8, vx: vx * spd, vy: vy * spd, life: 0, max: (sw.range || 250) / spd + 0.05, dmg: weaponDmgBase(sw), sw, critCh: sw.crit || 0, pierce: sw.pierce || 0, hit: {}, ammo: ammoId });
    G.buildHotbar();
  }
  function updateShots(dt) {
    if (!shots.length) return;
    const z = zc();
    shots.forEach(p => {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const tx = Math.floor(p.x / TS), ty = Math.floor((p.y + 6) / TS);
      if (Wd.walkable && !Wd.walkable(z, tx, ty)) { p.dead = true; }
      slimes.forEach(s => {
        if (!s.alive || p.dead || p.hit[s.i]) return;
        if (Math.abs(s.x - p.x) < 26 && Math.abs((s.y - 10) - p.y) < 26) {
          let dmg = p.dmg, crit = false;
          const critCh = p.critCh + (perk('combat8a') ? 0.15 : 0);
          if (critCh > 0 && chance(critCh)) { dmg *= 2; crit = true; }
          p.hit[s.i] = 1;
          applyMonsterDamage(s, dmg, p.sw.name, crit, p.sw);
          if (p.pierce > 0) p.pierce--; else p.dead = true;
        }
      });
      if (p.life >= p.max) p.dead = true;
    });
    shots = shots.filter(p => !p.dead);
  }
  function drawShot(c, p, cx, cy, t) {
    const x = p.x - cx, y = p.y - cy; const ang = Math.atan2(p.vy, p.vx);
    c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(ang);
    if (p.sw && p.sw.proj === 'stone') { c.fillStyle = '#9a8a72'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.fillStyle = '#c8b89a'; c.fillRect(-1, -1, 2, 2); }
    else if (p.sw && p.sw.proj === 'bolt') { c.fillStyle = '#5a3a24'; c.fillRect(-12, -1.5, 21, 3); c.fillStyle = '#e8e0d0'; c.fillRect(8, -2.5, 6, 5); c.fillStyle = 'rgba(255,230,160,.85)'; c.fillRect(-16, -1, 4, 2); }
    else { c.fillStyle = '#7a5230'; c.fillRect(-12, -1, 19, 2); c.fillStyle = '#dfe8f0'; c.fillRect(6, -2, 6, 4); c.fillStyle = '#b04038'; c.fillRect(-12, -2, 4, 4); }
    c.restore();
  }
  function applyMonsterDamage(s, dmg, label, crit, sw) {
    const mx = s.maxHp || 3;
    s.hp -= dmg; s.hitT = 0.35;
    if (s.hp <= 0) {
      s.alive = false; state.slimeDead['s' + state.zone + ':' + s.i] = 1;
      if (window.AS100 && window.AS100.onMonsterKill && window.AS100.onMonsterKill(s)) { save(); return; }
      const n = 1 + (chance(0.4) ? 1 : 0); addItem('slimegel', n, { silent: true }); spawnPickupFx('slimegel', n, s.x, s.y + 6, 0, 1);
      const wd = weaponDef();
      const g = Math.round((12 + (wd ? wd.dmg : 1) * 2) * (perk('combat8b') ? 1.25 : 1)); gold(g); xp('combat', 15);
      let extra = '';
      // 별빛 언덕(야외) 슬라임 드롭: v1.1.4 — 고급 무기 4종 중 미보유 1종 (확률)
      if (state.zone === 'hill' && window.AS100 && window.AS100.grantWeapon && chance(0.12)) {
        const got = window.AS100.grantWeapon(null, { tier: 1, silent: true });
        if (got) extra = ` · ${got.tierEmoji} ${got.name} 드롭! (6번 무기 칸 장착)`;
      }
      UI.toast(`🗡 ${s.name || '슬라임'} 처치! 슬라임 젤 ×${n}, +${g} G (+15 전투 XP)${extra}`, 'good'); save(); G.buildHotbar();
    } else UI.toast(`🗡 ${crit ? '치명타! ' : ''}${label || '공격'} 피해! (${s.name || '슬라임'} 체력 ${Math.max(0, Math.ceil(s.hp))}/${mx}${s.stun > 0 ? ' · 💫 기절' : ''})`, '');
  }
  G.strikeMonster = function (i, dmg, label, crit) {
    const s = slimes.find(x => x.i === i && x.alive); if (!s) return null;
    applyMonsterDamage(s, dmg, label || '공격', crit);
    return { hp: Math.max(0, Math.ceil(s.hp)), alive: s.alive };
  };
  G.monsterList = () => slimes.map(s => ({ i: s.i, x: s.x, y: s.y, hp: s.hp, maxHp: s.maxHp, alive: s.alive, kind: s.kind, boss: !!s.boss, name: s.name, dmg: s.dmg }));
  /* ── fishing ── */
  function startFishing() { fishing.phase = 'cast'; fishing.t = 0; fishing.dur = rnd(0.9, 2.2); fishing.count = 0; UI.renderFishing(); }
  function fishTap() {
    if (fishing.phase === 'bite') { // reel in
      fishing.phase = 'reel'; fishing.t = 0; fishing.needle = 0; fishing.ndir = 1; fishing.count = 0;
      fishing.pickFish();
      const w = 0.26 + (perk('fish4a') || state.upgrades.up_rod ? 0.08 : 0); fishing.wid = w; fishing.zoneX = rnd(0.05, 0.95 - w); UI.renderFishing(); return;
    }
    if (fishing.phase === 'reel') {
      const ok = fishing.needle >= fishing.zoneX && fishing.needle <= fishing.zoneX + fishing.wid;
      if (ok) catchFish(); else failFish(false);
      return;
    }
    if (fishing.phase === 'cast') { endFishing(); return; }
  }
  function pickFishFor() {
    const pool = D.FISH.filter(f => (f.night ? isNight() : true) && (f.spring ? state.season === 0 : true) && (f.island ? state.zone === 'island' : true));
    const wsum = pool.map(f => {
      let w = f.w;
      if (f.w < 10) w *= perk('fish8a') ? 2 : 1;
      if (f.w < 2) w *= perk('fish12a') ? 2 : 1;
      return w;
    });
    let tot = wsum.reduce((a, b) => a + b, 0); let r = Math.random() * tot;
    for (let i = 0; i < pool.length; i++) { r -= wsum[i]; if (r <= 0) return pool[i]; }
    return pool[0];
  }
  function catchFish() {
    if (chance(0.08)) { const j = D.JUNK[Math.floor(Math.random() * D.JUNK.length)]; addItem(j, 1, { silent: true }); UI.toast(`🎣 앗… ${D.ITEMS[j].name}이(가) 걸렸다! (${D.ITEMS[j].emoji})`, ''); xp('fish', 10); endFishing(); save(); return; }
    const f = fishing.fish; const sz = Math.floor(rnd(f.size[0], f.size[1]));
    let n = 1; if (perk('fish12b') && chance(0.3)) n = 2;
    addItem(f.id, n, { silent: true });
    if (perk('fish8b') && chance(0.25)) fishing.keep = true;
    xp('fish', 18); UI.toast(`🎣 ${D.ITEMS[f.id].emoji} ${D.ITEMS[f.id].name} ${sz}cm${n > 1 ? ' ×2' : ''} 낚았다! (+18 낚시 XP)`, 'good');
    if (window.AS100 && window.AS100.onFishCatch) window.AS100.onFishCatch(f.id, n);
    save(); endFishing();
  }
  function failFish(silent) {
    if (perk('fish8b') && !silent) { UI.toast('🎣 미끼 절약! 바로 다시 던져요…', ''); fishing.phase = 'cast'; fishing.t = 0; fishing.dur = rnd(0.8, 1.8); UI.renderFishing(); return; }
    if (!silent) UI.toast('🎣 물고기를 놓쳤다…', 'bad');
    endFishing();
  }
  function endFishing() { fishing.phase = 'idle'; UI.renderFishing(); }
  fishing.pickFish = function () { fishing.fish = pickFishFor(); };
  function updateFishing(dt) {
    if (fishing.phase === 'idle') return;
    fishing.t += dt;
    if (fishing.phase === 'cast') { if (fishing.t >= fishing.dur) { fishing.phase = 'bite'; fishing.t = 0; fishing.dur = 1.35 + ((perk('fish4a') || state.upgrades.up_rod) ? 0.45 : 0); UI.renderFishing(); } }
    else if (fishing.phase === 'bite') { if (fishing.t >= fishing.dur) { UI.toast('🎣 아쉽! 물고기가 도망쳤어요', 'bad'); if (perk('fish8b')) { fishing.phase = 'cast'; fishing.t = 0; fishing.dur = rnd(0.8, 1.8); UI.renderFishing(); } else endFishing(); } }
    else if (fishing.phase === 'reel') {
      const sp = 1.15; fishing.needle += fishing.ndir * dt * sp; if (fishing.needle > 1) { fishing.needle = 1; fishing.ndir = -1; } if (fishing.needle < 0) { fishing.needle = 0; fishing.ndir = 1; }
      if (fishing.t > 7) failFish(false);
      UI.renderFishing();
    }
  }
  G.fishTap = fishTap; G.startFishing = startFishing;

  /* ═══════ UPDATE ═══════ */
  function update(dt) {
    if (!state) return;
    if (window.AS100 && window.AS100.update) window.AS100.update(dt, moving);
    // v0.2.8 모션 타이머 — 도구 휘두름 호 · 나무 흔들림/쓰러짐
    if (G.action) { G.action.t += dt / (G.action.dur || 0.34); if (G.action.t >= 1) G.action = null; }
    if (G.treeShake) { G.treeShake.t -= dt; if (G.treeShake.t <= 0) G.treeShake = null; }
    if (G.treeFalls) { for (const k in G.treeFalls) { const f = G.treeFalls[k]; f.t += dt; if (f.t >= f.dur) delete G.treeFalls[k]; } }
    // time
    if (!paused()) {
      // v1.3.0 — 멀티 참가자(게스트)는 시간을 직접 흘리지 않고 리더의 tick/스냅샷을 따른다
      const coopHold = !!(window.AS_COOP && window.AS_COOP.holdTime && window.AS_COOP.holdTime());
      if (!coopHold) {
        state.time += dt * DAY_SPAN / DAY_SECONDS;
        if (state.time >= DAY_END) { state.time = DAY_END; UI.closeDialogue(); sleepNight(true); return; }
      }
    }
    if (fishing.phase !== 'idle') { updateFishing(dt); }
    // movement
    let vx = (input.right ? 1 : 0) - (input.left ? 1 : 0) + input.jx;
    let vy = (input.down ? 1 : 0) - (input.up ? 1 : 0) + input.jy;
    const len = Math.hypot(vx, vy); if (len > 1) { vx /= len; vy /= len; }
    if (sitting) {
      // v1.0.5 의자에 앉아 있는 동안은 그 자리에 머문다 — 이동키를 누르면 일어난다
      moving = false;
      if (len > 0.35 && !paused()) G.standUp();
    } else {
      moving = len > 0.15 && !paused();
      if (moving) {
        if (Math.abs(vx) > Math.abs(vy)) state.dir = vx > 0 ? 'right' : 'left'; else state.dir = vy > 0 ? 'down' : 'up';
        const sp = 190 * (window.AS100 && window.AS100.speedMul ? window.AS100.speedMul() : 1) * dt; const r = 10;
        // x axis
        let nx = state.px + vx * sp;
        if (!solidPx(nx - r, state.py - 2) && !solidPx(nx + r, state.py - 2) && !solidPx(nx - r, state.py + 6) && !solidPx(nx + r, state.py + 6)) state.px = nx;
        let ny = state.py + vy * sp;
        if (!solidPx(state.px - r, ny - 4) && !solidPx(state.px + r, ny - 4) && !solidPx(state.px - r, ny + 6) && !solidPx(state.px + r, ny + 6)) state.py = ny;
        const zwc = zc().w || MW, zhc = zc().h || MH; state.px = clamp(state.px, 8, zwc * TS - 8); state.py = clamp(state.py, TS - 8, zhc * TS - 8);
        animT += dt * (len > 0.5 ? 1 : 0.75);
        // exits
        const tx = Math.floor(state.px / TS), ty = Math.floor(state.py / TS);
        const ex = zc().exits.find(e => e.tx === tx && e.ty === ty);
        if (ex) { enterZone(ex.to[0], ex.to[1], ex.to[2]); }
      } else animT += dt * 0.25;
    }
    // v0.2.8 NPC 44명 자연 보행(집 주변 산책) · 호흡
    if (!zc().interior && !paused() && !G.freezeNpcs) updateNpcs(dt);
    // slimes
    slimes.forEach(s => {
      if (!s.alive) return; s.wob += dt * 3; s.hitT = Math.max(0, s.hitT - dt); s.atkT = Math.max(0, s.atkT - dt);
      if (s.kx || s.ky) {   // v1.1.4 둔기 넉배
        const nx = s.x + (s.kx || 0) * dt * 7, ny = s.y + (s.ky || 0) * dt * 7;
        if (!solidPx(nx, s.y)) s.x = nx; if (!solidPx(s.x, ny)) s.y = ny;
        s.kx *= Math.max(0, 1 - dt * 8); s.ky *= Math.max(0, 1 - dt * 8);
        if (Math.abs(s.kx) < 2 && Math.abs(s.ky) < 2) { s.kx = 0; s.ky = 0; }
      }
      if ((s.stun || 0) > 0) { s.stun = Math.max(0, s.stun - dt); return; }   // v1.1.4 둔기 기절 — 기절 중에는 이동·공격 불가
      const dx = state.px - s.x, dy = state.py - s.y; const d = Math.hypot(dx, dy);
      if (d < 150 && d > 26) { const sp = 42 * dt; const nx = s.x + dx / d * sp, ny = s.y + dy / d * sp; if (!solidPx(nx, s.y)) s.x = nx; if (!solidPx(s.x, ny)) s.y = ny; if (Math.hypot(s.x - s.hx, s.y - s.hy) > 150) { s.x -= dx / d * sp; s.y -= dy / d * sp; } }
      if (d < 32 && s.atkT <= 0) { s.atkT = 1.4; const md = s.dmg || 7; state.hp -= md; UI.toast(`💥 ${s.name || '슬라임'}에게 맞았다! (-${md} HP)`, 'bad'); if (state.hp <= 0) playerDown(); }
    });
    if (atkCd > 0) atkCd = Math.max(0, atkCd - dt);
    updateShots(dt);
    // particles & fireflies
    updateParticles(dt);
    updatePickups(dt);
  }
  /* ═══════ v0.2.8 NPC 자연 보행 — v1.1.9: 건물·물·나무·바위·경작지·고체 설비를 피해 4방향 격자 BFS 길찾기로 산책.
     · 도착 판정: 남은 거리 ≤ 한 스텝(36·dt)이면 즉시 목표 좌표로 정확히 스냅 → 오버슈트·제자리 진동 0
     · 이동 중 픽셀 단위로도 충돌 검사(플레이어 solidPx 와 같은 타일 규칙) — 건물·물·고체를 절대 통과하지 않는다
     · 막히면(밭 경작·설비 설치 등으로 길이 막힘) 제자리 덜덜 대신 잠시 멈췄다가 새 길을 찾는다 ═══════ */
  const npcDyn = new Map();   // key: zone:vid → { x, y, dir, moving, phase, pauseT, tx, ty, path, pi }
  const NPC_WALK_SPEED = 36, NPC_WALK_RAD = 2, NPC_PATH_MAX = 8;
  const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  /* NPC 가 설 수 없는 칸 — 플레이어와 같은 규칙(물·벽·건물 풋프린트·소품·나무·바위·통나무·출구·경작지·고체 설비) + 건물 그림(지붕) bbox */
  function npcTileBlocked(z, tx, ty) {
    if (!z || tx < 0 || ty < 0 || tx >= (z.w || Wd.W) || ty >= (z.h || Wd.H)) return true;
    if (!Wd.walkable(z, tx, ty)) return true;                   // 물·벽('G')·건물 풋프린트(bmap)·소품(pset)
    const k = tx + ',' + ty;
    if (z.npcNoGo && z.npcNoGo[k]) return true;                 // v1.3.2 — 물가·다리 위 칸 (별빛 언덕 채석장 수로): NPC 통행·좌표 금지
    if (z.interior) return false;
    const rk = z.rockMap[k]; if (rk != null && !state.rockGone['r' + z.id + ':' + rk]) return true;
    const ck = chopIdx(z.id, tx, ty); if (ck >= 0 && !state.rockGone['c' + z.id + ':' + ck]) return true;
    if (treeAt(z, tx, ty)) return true;                        // 나무·묘목·그루터기
    if (z.exits && z.exits.some(e => e.tx === tx && e.ty === ty)) return true;
    if (z.id === 'farm' && state.soil && state.soil[fkeyOf(tx, ty)]) return true;   // 밭은 밟지 않는다
    if (window.AS100 && window.AS100.solidAt && window.AS100.solidAt(tx, ty)) return true;   // 우물·농장 설비·고체 설비
    const cx = tx * TS + TS / 2, fy = ty * TS + TS / 2 + 10;
    const blds = z.buildings || [];
    for (let i = 0; i < blds.length; i++) {                    // 건물 그림(지붕 포함) bbox 안 — 건물 속으로 보이는 자리
      const rc = Wd.buildingRect(blds[i]); if (!rc) continue;
      if (cx >= rc.x && cx <= rc.x + rc.w && fy >= rc.y && fy <= rc.bottom) return true;
    }
    return false;
  }
  function npcPxBlocked(z, px, py) { return npcTileBlocked(z, Math.floor(px / TS), Math.floor((py - 10) / TS)); }
  /* 4방향 최단 경로 — v1.2.0: 회전 비용(턴 패널티)을 더한 다익스트라로 '직선 우선' 경로를 만든다.
     기존 BFS 는 같은 거리의 꺾인 경로(down→left→down→left)를 고를 수 있어 NPC 가 지그재그로 덜덜 떨려 보였다. */
  function npcPath(z, sx, sy, gx, gy, maxLen, opt) {
    if (sx === gx && sy === gy) return [];
    const allowGoalExit = !!(opt && opt.allowGoalExit);   // v1.2.1 keeper 동선: 구역 경계 출구 칸을 목적지로 허용
    if (npcTileBlocked(z, gx, gy) && !allowGoalExit) return null;
    const K = (x, y, d) => (x * 128 + y) * 5 + (d + 1);
    const dist = new Map(), prev = new Map();
    const heap = [];
    const push = (c, x, y, d) => { heap.push([c, x, y, d]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; };
    const sk = K(sx, sy, -1); dist.set(sk, 0); push(0, sx, sy, -1);
    let endK = null;
    while (heap.length) {
      const cur = pop(); const c = cur[0], x = cur[1], y = cur[2], d = cur[3];
      const k0 = K(x, y, d); if (c > (dist.get(k0) == null ? 1e9 : dist.get(k0))) continue;
      if (x === gx && y === gy) { endK = k0; break; }
      for (let di = 0; di < 4; di++) {
        const nx = x + NB4[di][0], ny = y + NB4[di][1];
        if (Math.abs(nx - sx) + Math.abs(ny - sy) > maxLen) continue;
        if (npcTileBlocked(z, nx, ny) && !(allowGoalExit && nx === gx && ny === gy)) continue;
        const nc = c + ((d >= 0 && d !== di) ? 7 : 4);   // 직진 4 · 회전 7 → 꺾임 최소
        const nk = K(nx, ny, di);
        if (nc < (dist.get(nk) == null ? 1e9 : dist.get(nk))) { dist.set(nk, nc); prev.set(nk, k0); push(nc, nx, ny, di); }
      }
    }
    if (endK == null) return null;
    const path = []; let ck = endK;
    while (ck !== sk) { const d = (ck % 5) - 1; const rest = Math.floor(ck / 5); const y = rest % 128, x = Math.floor(rest / 128); path.push([x, y]); ck = prev.get(ck); if (ck == null) return null; }
    path.reverse();
    return path.length <= maxLen ? path : null;
  }
  /* v1.2.0 — 경로 노드별 '계획된 직선 방향' 배열: 프레임별 미세 이동량으로 방향을 정하지 않아 방향 깜빡임 0 */
  function pathDirs(path, sx, sy) {
    const out = []; let px = sx, py = sy;
    for (let i = 0; i < path.length; i++) { const n = path[i]; const dx = n[0] - px, dy = n[1] - py; out.push(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); px = n[0]; py = n[1]; }
    return out;
  }
  function setNpcPath(d, path, sx, sy) {
    d.path = path; d.pi = 0; d.dirs = pathDirs(path, sx, sy); if (d.dirs.length && d.dirs[0]) d.dir = d.dirs[0];
  }
  function npcPathTurns(path, sx, sy) {
    const ds = pathDirs(path, sx, sy); let t = 0; for (let i = 1; i < ds.length; i++) if (ds[i] !== ds[i - 1]) t++; return t;
  }
  function npcStop(d, pMin, pMax) { d.path = null; d.pi = 0; d.tx = d.ty = null; d.moving = false; d.pauseT = pMin + Math.random() * (pMax - pMin); }
  function updateNpcs(dt) {
    const z = zc(); if (!z || z.interior) return;
    const list = npcListForZone();
    list.forEach(n => {
      if (n.keeperRoute) return;   // v1.2.1 keeper는 시간 기반 동선 위치로 직접 그린다 (npcDyn 산책 제외)
      const key = z.id + ':' + n.v.id;
      let d = npcDyn.get(key);
      if (!d) { d = { x: n.x, y: n.y, dir: n.dir || 'down', moving: false, phase: Math.random() * 4, pauseT: 1 + Math.random() * 5, tx: null, ty: null, path: null, pi: 0, dirs: [] }; npcDyn.set(key, d); }
      if (d.path && d.pi < d.path.length) {
        let remain = NPC_WALK_SPEED * dt, moved = false, blocked = false;
        if (d.dirs && d.dirs[d.pi]) d.dir = d.dirs[d.pi];
        while (remain > 1e-6 && d.path && d.pi < d.path.length) {
          const node = d.path[d.pi]; const gx = node[0] * TS + TS / 2, gy = node[1] * TS + TS / 2 + 10;
          if (npcPxBlocked(z, gx, gy)) { blocked = true; break; }   // 다음 칸이 막혔으면(밭 경작·설비 설치 등) 직전 칸 중심에서 그대로 멈춘다
          const dx = gx - d.x, dy = gy - d.y; const dist = Math.hypot(dx, dy);
          if (dist <= remain + 1e-6) {
            // 한 스텝 안에 노드에 닿으면 정확히 스냅하고 다음 노드로 — 오버슈트·제자리 진동 없음
            d.x = gx; d.y = gy; remain -= dist; if (dist > 0.001) moved = true; d.pi++;
            if (d.pi < d.path.length && d.dirs && d.dirs[d.pi]) d.dir = d.dirs[d.pi];
            if (d.pi >= d.path.length) { npcStop(d, 2, 8); break; }
          } else {
            const nx = d.x + dx / dist * remain, ny = d.y + dy / dist * remain;
            if (npcPxBlocked(z, nx, ny)) { blocked = true; break; }   // 막힌 칸으로는 절대 안 들어간다
            d.x = nx; d.y = ny; moved = true; remain = 0;
          }
        }
        if (blocked) { npcStop(d, 0.5, 1.4); d.stuck = (d.stuck || 0) + 1; }   // 막히면 제자리 덜덜 대신 잠시 멈췄다가 새 길을 찾는다
        else if (moved) { d.stuck = 0; d.phase += dt * 1.05; }   // v1.2.0: phase×4 가 프레임 인덱스 — 4.6 은 초당 18프레임(덜덜)이라 플레이어와 같은 초당 4프레임(1.05)으로 맞춤
        d.moving = !!d.path;
      } else {
        d.moving = false; d.stuck = 0; d.pauseT -= dt;
        const pdx = state.px - d.x, pdy = state.py - d.y;
        if (Math.hypot(pdx, pdy) < 150) d.dir = Math.abs(pdx) > Math.abs(pdy) ? (pdx > 0 ? 'right' : 'left') : (pdy > 0 ? 'down' : 'up');
        if (d.pauseT <= 0) {
          const sx = Math.floor(d.x / TS), sy = Math.floor((d.y - 10) / TS);
          let fb = null;
          for (let tries = 0; tries < 10; tries++) {
            // v1.2.0 — 산책 목적지는 60% 확률로 한 축(같은 행/열) 직선 위 → 경로 꺾임·지그재그 최소
            let ox = 0, oy = 0;
            if (Math.random() < 0.6) { const len = 1 + Math.floor(Math.random() * NPC_WALK_RAD); const sg = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.5) ox = sg * len; else oy = sg * len; }
            else { ox = Math.round((Math.random() - 0.5) * 2 * NPC_WALK_RAD); oy = Math.round((Math.random() - 0.5) * 2 * NPC_WALK_RAD); if (!ox && !oy) continue; }
            const tx = n.tx + ox, ty = n.ty + oy;
            if (npcTileBlocked(z, tx, ty)) continue;
            if (list.some(o => o !== n && Math.hypot(o.x - (tx * TS + TS / 2), o.y - (ty * TS + TS / 2 + 10)) < 34)) continue;
            const path = npcPath(z, sx, sy, tx, ty, NPC_PATH_MAX);
            if (!path || !path.length) continue;
            const cand = { path, tx, ty };
            if (npcPathTurns(path, sx, sy) > 1) { if (!fb) fb = cand; continue; }   // 꺾임 2번 이상은 후보로만
            setNpcPath(d, path, sx, sy); d.tx = tx; d.ty = ty; break;
          }
          if (!d.path && fb) { setNpcPath(d, fb.path, sx, sy); d.tx = fb.tx; d.ty = fb.ty; }
          if (!d.path) d.pauseT = 1.2 + Math.random() * 2.4;
        }
      }
      n.x = d.x; n.y = d.y; n.dir = d.dir; n.moving = d.moving; n.phase = d.phase;
    });
  }
  G.npcDyn = npcDyn; G.npcTileBlocked = (tx, ty, zid) => npcTileBlocked(zid ? Wd.ZONES[zid] : zc(), tx, ty); G.npcPath = (sx, sy, gx, gy, maxLen) => npcPath(zc(), sx, sy, gx, gy, maxLen || 60);
  function playerDown() {
    if (perk('combat12a') && !state.flags.revivedDay) { state.flags.revivedDay = true; state.hp = Math.round(maxHp() * 0.3); UI.toast('🔥 불굴의 의지! 쓰러지지 않고 다시 일어섰다!', 'gold'); return; }
    state.hp = maxHp(); state.px = 8.5 * TS; state.py = 6 * TS + TS / 2 + 14; state.dir = 'down'; state.time = Math.max(state.time, 1200);
    UI.toast('😵 정신을 잃었다… 눈을 떠 보니 농가 앞이다 (시간이 흘렀어요)', 'bad'); save();
  }

  /* ═══════ PARTICLES ═══════ */
  let fxParticles = [];      // v0.2.8 도구 타격 파편 (흙 · 물방울 · 나무조각 · 불티) — 월드 좌표
  function spawnFx(kind, tx, ty) {
    const x0 = tx * TS + TS / 2, y0 = ty * TS + TS / 2;
    const n = kind === 'water' ? 14 : 9;
    for (let i = 0; i < n; i++) {
      const sp = kind === 'water' ? 40 + Math.random() * 70 : 30 + Math.random() * 65;
      const a = (Math.random() - 0.5) * (kind === 'water' ? 2.4 : 2.0);
      fxParticles.push({
        k: kind, x: x0 + (Math.random() - 0.5) * 22, y: y0 - 4 + (Math.random() - 0.5) * 12,
        vx: kind === 'water' ? Math.sin(a) * sp : (Math.random() - 0.5) * sp * 1.4,
        vy: -45 - Math.random() * (kind === 'water' ? 55 : 70),
        life: 0, max: 0.42 + Math.random() * 0.32, s: 2 + Math.random() * 2.4,
      });
    }
    while (fxParticles.length > 140) fxParticles.shift();
  }
  function updateParticles(dt) {
    if (!state) return;
    const floorZone = !!(zc() && zc()._floor);   // v1.3.3 — 지하 광산·유적 안에는 꽃잎·반엽·눈·비가 날리지 않는다
    if (floorZone) particles.length = 0;        // 밖에서 따라 들어온 꽃잎·비도 바로 지운다
    const wantPetals = floorZone ? 0 : (state.season === 0 ? 26 : state.season === 2 ? 12 : state.season === 3 ? 40 : 6);
    const rain = state.weather === 'rain' && !floorZone;
    while (particles.length > 90) particles.shift();
    const vwz = VW(), vhz = VH();
    if (Math.random() < dt * wantPetals * 0.9) particles.push({ k: state.season === 3 ? 'snow' : state.season === 2 ? 'leaf' : 'petal', x: Math.random() * vwz + 40, y: -12, vx: rnd(-22, 22), vy: rnd(26, 54), r: Math.random() * 6, s: rnd(0.7, 1.3) });
    if (rain && Math.random() < dt * 170) particles.push({ k: 'rain', x: Math.random() * (vwz + 200) - 60, y: -20, vx: -170, vy: rnd(640, 820), r: 0, s: 1 });
    particles = particles.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 3; return p.y < vhz + 20; });
    fireflies.forEach(f => { f.p += dt * 1.3; f.x += Math.sin(f.p) * 14 * dt; f.y += Math.cos(f.p * 1.4) * 10 * dt; });
    fxParticles = fxParticles.filter(p => { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.k === 'water' ? 420 : 390) * dt; p.vx *= 0.985; return p.life < p.max; });
  }
  function drawFx(c, cx, cy) {
    fxParticles.forEach(p => {
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy); const al = Math.max(0, 1 - p.life / p.max);
      c.save(); c.globalAlpha = al;
      if (p.k === 'water') { c.fillStyle = '#8fd0ff'; c.fillRect(x, y, 2, 4); c.fillStyle = '#eaf7ff'; c.fillRect(x, y, 1, 2); }
      else if (p.k === 'dirt') { c.fillStyle = '#6a4423'; c.fillRect(x, y, p.s, p.s); c.fillStyle = '#9a6632'; c.fillRect(x, y, p.s * 0.5, p.s * 0.5); }
      else if (p.k === 'chip') { c.fillStyle = '#c2924f'; c.fillRect(x, y, p.s + 1, Math.max(1, p.s * 0.6)); c.fillStyle = '#7a5228'; c.fillRect(x, y + p.s * 0.6, p.s + 1, 1); }
      else if (p.k === 'spark') { c.fillStyle = '#fff2b0'; c.fillRect(x, y, 2, 2); c.fillStyle = '#ffffff'; c.fillRect(x, y, 1, 1); }
      c.restore();
    });
  }
  G.fxCount = () => fxParticles.length;

  /* ═══════ v1.3.3 아이템 드롭 → 자석 픽업 — 땅에 톡 떨어져 포물선으로 통통 튄 뒤 플레이어에게 쏙 빨려 들어간다 ═══════
     · phase 0(튀김): 초기 속도와 중력으로 포물선, 바닥에 닿으면 작게 한 번 더 튄다 (popDur 0.25~0.4s)
     · phase 1(자석): 플레이어 손 위치(px, py-26)로 가속하며 쏙 빨려 들어간다 (magDur 0.24s) */
  let pickups = [];
  function spawnPickupFx(id, n, wx, wy, idx, total) {
    if (!state || !D.ITEMS[id]) return;
    if (wx == null || wy == null) { const [ftx, fty] = facingTile(); wx = ftx * TS + TS / 2; wy = fty * TS + TS / 2 + 14; }
    n = n == null ? 1 : (n | 0 || 1); idx = idx || 0; total = total || 1;
    const side = total > 1 ? ((idx / (total - 1)) - 0.5) : 0;         // 여러 개면 좌우로 흩어져 떨어진다
    const ang = -Math.PI / 2 + side * 1.15 + (Math.random() - 0.5) * 0.3;
    const sp = 74 + Math.random() * 44;
    pickups.push({
      id, n, x: wx + (Math.random() - 0.5) * 12, y: wy + (Math.random() - 0.5) * 8,
      vx: Math.cos(ang) * sp * (0.62 + Math.abs(side) * 0.45), vy: Math.sin(ang) * sp - 20,
      ground: wy, t: 0, popDur: 0.27 + Math.random() * 0.11, magDur: 0.24, phase: 0,
      rot: (Math.random() - 0.5) * 2.2, spin: (Math.random() - 0.5) * 7, size: 27,
    });
    while (pickups.length > 48) pickups.shift();
  }
  function updatePickups(dt) {
    if (!pickups.length) return;
    const curx = state.px, cury = state.py - 26;
    pickups.forEach(p => {
      p.t += dt; p.rot += p.spin * dt;
      if (p.phase === 0) {
        p.x += p.vx * dt; p.vy += 540 * dt; p.y += p.vy * dt;
        if (p.y > p.ground && p.vy > 0) { p.y = p.ground; p.vy = -p.vy * 0.4; p.vx *= 0.5; p.spin *= 0.55; }   // 통통 튀기
        if (p.t >= p.popDur) { p.phase = 1; p.t = 0; p.mx = p.x; p.my = p.y; }
      } else {
        const u = Math.min(1, p.t / p.magDur); const e = u * u * (3 - 2 * u);     // 가속하며 쏙
        p.x = p.mx + (curx - p.mx) * e; p.y = p.my + (cury - p.my) * e - Math.sin(u * Math.PI) * 7;
        p.size = 27 * (1 - 0.52 * e);
        if (u >= 1) p.done = true;
      }
    });
    pickups = pickups.filter(p => !p.done);
  }
  /* 아이템 아이콘을 캠버스에 그린다 (아이콘 아틀라스 → 작물 시트 → 이모지 순) */
  function drawItemIconCanvas(c, id, cx, cy, size) {
    const it = D.ITEMS[id]; const nm = SP.itemIcon(id);
    if (nm && SP.hasIcon(nm)) { SP.drawIcon(c, nm, cx, cy, size); return; }
    if (it && it.cat === 'crop') {
      const r = SP.CROP_ORDER.indexOf(id);
      if (r >= 0) { const im = SP.img('crops'); if (im && im.naturalWidth) { c.drawImage(im, 3 * 48, r * 48, 48, 48, Math.round(cx - size / 2), Math.round(cy - size / 2), Math.round(size), Math.round(size)); return; } }
    }
    c.font = Math.round(size * 0.82) + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(it ? it.emoji : '📦', cx, cy + 1);
  }
  function drawPickups(c, cx, cy, t) {
    if (!pickups.length) return;
    pickups.forEach(p => {
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      if (p.phase === 0) {
        const gy = Math.round(p.ground - cy), h = Math.max(0, p.ground - p.y);
        c.save(); c.globalAlpha = Math.max(0.07, 0.3 - h * 0.006); c.fillStyle = '#1a1208';
        c.beginPath(); c.ellipse(Math.round(p.x - cx), gy + 3, Math.max(5, 12 - h * 0.07), 3.4, 0, 0, 7); c.fill(); c.restore();
      }
      const al = p.phase === 1 ? Math.max(0.2, 1 - (p.t / p.magDur) * 0.7) : 1;
      const rr = p.size * 0.56;
      c.save(); c.globalAlpha = al; c.translate(x, y); if (p.phase === 0) c.rotate(p.rot);
      c.save(); c.beginPath(); c.arc(0, 0, rr, 0, 7); c.clip();
      drawItemIconCanvas(c, p.id, 0, 0, p.size * 1.16);   // 아이콘 셀의 네모 카드를 둥근 토큰으로
      c.restore();
      c.strokeStyle = 'rgba(255,246,208,.95)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, rr, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(90,56,24,.55)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, rr + 1.2, 0, 7); c.stroke();
      c.restore();
      if (p.phase === 0 && Math.sin(t * 18 + p.x * 0.3) > 0.55) { c.fillStyle = 'rgba(255,250,210,.95)'; c.fillRect(x + 8, y - 12, 3, 3); c.fillRect(x + 11, y - 15, 2, 2); }
      if (p.phase === 1 && p.t < 0.06) { c.fillStyle = 'rgba(255,244,190,.9)'; c.beginPath(); c.arc(p.mx - cx, p.my - cy, 9, 0, 7); c.fill(); }
    });
  }
  G.spawnPickupFx = spawnPickupFx;
  G.pickupsCount = () => pickups.length;
  G.pickups = () => pickups.map(p => ({ id: p.id, n: p.n, x: Math.round(p.x), y: Math.round(p.y), phase: p.phase, t: Math.round(p.t * 1000) / 1000 }));

  /* ═══════ CHAR DRAWING (U1 32-bit pixel sprites — v0.2.4: 12 preset farmers × 4 dirs) ═══════ */
  const SP = window.AS_SPRITE;
  function drawChar(c, o, t, isMoving, dir, sc, opt) { SP.drawPlayer(c, o, t, isMoving, dir, sc, opt); }
  G.drawChar = drawChar;
  G.presetList = SP.PRESETS;

  /* ═══════ RESIZE / RENDER (landscape-locked frame; portrait phones rotate 90°) ═══════ */
  let rotated = false;
  function resize() {
    if (!cv) return; dpr = Math.min(2, window.devicePixelRatio || 1);
    const portrait = window.innerHeight > window.innerWidth;
    rotated = portrait;
    const app = document.getElementById('app');
    if (app) app.classList.toggle('rot', portrait);
    document.documentElement.classList.toggle('rot', portrait);
    vw = portrait ? window.innerHeight : window.innerWidth;
    vh = portrait ? window.innerWidth : window.innerHeight;
    document.documentElement.style.setProperty('--fw', vw + 'px');
    document.documentElement.style.setProperty('--fh', vh + 'px');
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 80));
  G.isRotated = () => rotated;
  G.viewSize = () => [vw, vh];
  /* ═══════ ZOOM (v0.2.1 화면 축소) ═══════ */
  function zoomLabel() { return (Math.round(zoomVal * 100) / 100) + 'x'; }
  function refreshZoomHud() { const el = $('#zoom-lab'); if (el) el.textContent = zoomLabel(); }
  function setZoom(z, quiet) {
    if (state && zc() && zc().interior) { if (!quiet) UI.toast('🔍 실내에서는 방 크기에 맞춰 화면이 자동으로 맞춰져요', ''); return; }   // v0.2.7 실내 자동 맞춤
    z = clamp(z, 0.5, 1.05);
    if (Math.abs(z - zoomVal) < 0.002) return;
    zoomVal = z; refreshZoomHud();
    if (!quiet) UI.toast(`🔍 화면 배율 ${zoomLabel()}`, '');
  }
  function nearestZoomIdx() {
    let bi = 0, bd = 99;
    ZOOMS.forEach((z, i) => { const d = Math.abs(z - zoomVal); if (d < bd) { bd = d; bi = i; } });
    return bi;
  }
  function stepZoom(dir) {          // dir -1 = zoom out, +1 = zoom in
    let i = nearestZoomIdx();
    if (dir < 0) i = Math.min(ZOOMS.length - 1, i + 1); else i = Math.max(0, i - 1);
    setZoom(ZOOMS[i]);
  }
  G.zoom = () => zoomVal;
  G.isMoving = () => moving;   // v1.0.2 QA — 실제 이동 중(moving===true) 캐릭터 픽셀 검증용
  G.zooms = ZOOMS;
  G.setZoom = z => setZoom(z, true);
  G.cycleZoom = () => { setZoom(ZOOMS[(nearestZoomIdx() + 1) % ZOOMS.length]); };
  G.stepZoom = stepZoom;

  /* v1.0.5 실내 화면 맞춤 — 방이 검은 허공 한가운데 작게 떠 보이지 않게 기본 카메라 줌을 키워 방이 화면을 시원하게 채운다.
     · 하단 핫바(#hotbar)는 가리지 않게 방 아래 끝을 핫바 위에 맞추고, 위쪽 HUD 칩 줄은 방 뒤로 지나가게 둔다(여유 2px).
     · 방 바깥 여백은 따뜻한 정원 도트 배경(garden_bg.webp)으로 채운다 — 우리 집(in_farmhouse)은 마당·지붕·벽돌 난로·벚꽃 창이 있는 장면 전체.
     · INT_CHAR 1.00 → 1.22: CH_DRAW 1.35 와 함께 신장 ~99px (식탁 의자 80px 보다 자연스럽게 크고 문·침대 비율에 맞다). */
  const INT_CHAR = 1.22;
  function interiorView(z) {
    // 핫바 높이(프레임 좌표계) — 세로 화면은 90° 회전(#app.rot)이라 회전된 사각형에서는 가로·세로가 바뀐다
    let hbH = 50;
    const hb = document.getElementById('hotbar');
    if (hb) { const r = hb.getBoundingClientRect(); const h = rotated ? r.width : r.height; if (h >= 24 && h <= 120) hbH = Math.round(h); }
    const bot = hbH + 12;
    const topPad = 2;
    const Z = clamp(Math.min((vw - 4) / z.pw, (vh - bot - topPad) / z.ph), 0.3, 1.9);
    const vwz = vw / Z, vhz = vh / Z;
    const sc = (window.AS_SPRITE && window.AS_SPRITE.sceneOf) ? window.AS_SPRITE.sceneOf(z.id) : null;
    let cx;
    if (sc) { const kx = z.pw / sc.room[2]; const sx0 = -sc.room[0] * kx, sw = sc.imgSize[0] * kx; cx = sx0 + sw / 2 - vwz / 2; }
    else cx = z.pw / 2 - vwz / 2;
    const cy = z.ph - (vh - bot) / Z;
    return { Z, cx, cy, top: topPad, bot, vwz, vhz };
  }
  /* v0.2.8 수관 겹침 판정 — 나무 밑둥(bottom)과 수관 범위 안에 캐릭터 발 위치가 들어오는가 */
  function canopyOverlap(tr, px, py) {
    if (!tr || tr.stage !== 2) return false;
    const ccx = tr.tx * TS + TS / 2, by = tr.ty * TS + TS + 8;
    const half = tr.big ? 60 : 54, top = by - 144;
    return px >= ccx - half && px <= ccx + half && py >= top && py <= by - 14;
  }
  function render(t) {
    if (!cv || !state) return;
    const z0 = zc();
    if (z0 && z0.interior) { renderInterior(t); return; }   // v0.2.7 실내 맵 전용 렌더러
    const c = ctx; const Z = zoomVal, vwz = vw / Z, vhz = vh / Z;      // v0.2.1 zoom: world rendered in view units at scale Z
    c.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    c.imageSmoothingEnabled = false;
    const wpx = (z0.w || MW) * TS, wpy = (z0.h || MH) * TS;
    let cx = clamp(state.px - vwz / 2, 0, Math.max(0, wpx - vwz));
    let cy = clamp(state.py - vhz / 2 + 10, 0, Math.max(0, wpy - vhz));
    if (wpx < vwz) cx = (wpx - vwz) / 2; if (wpy < vhz) cy = (wpy - vhz) / 2;
    cx = Math.round(cx); cy = Math.round(cy);
    cam.x = cx; cam.y = cy;
    c.fillStyle = '#16210f'; c.fillRect(0, 0, vwz, vhz);
    const terr = Wd.buildTerrain(state.zone, state.season);
    c.drawImage(terr, -cx, -cy);
    const z = zc();
    // water shimmer (small pixel glints)
    for (let i = 0; i < z.water.length; i++) {
      const [tx, ty] = z.water[i]; const sx = tx * TS - cx, sy = ty * TS - cy;
      if (sx < -TS || sy < -TS || sx > vwz || sy > vhz) continue;
      const w1 = Math.sin(t * 1.8 + tx * 0.9 + ty * 0.4);
      c.fillStyle = 'rgba(255,255,255,.42)'; c.fillRect(Math.round(sx + 10 + w1 * 7), Math.round(sy + 14 + (i % 3) * 9), 8, 2);
      c.fillStyle = 'rgba(255,255,255,.26)'; c.fillRect(Math.round(sx + 24 - w1 * 6), Math.round(sy + 28 + (i % 2) * 8), 6, 2);
    }
    if (state.zone === 'farm' || state.zone === 'island') drawSoil(c, cx, cy, t);
    if (!paused()) drawCursor(c, cx, cy, t);
    // depth-sorted drawables
    const items = [];
    const add = (y, fn) => items.push({ y, fn });
    /* v0.2.8 나무(8종) — 정적 타일 + state.trees 기록(심은 나무·묘목·그루터기·재생) + 쓰러짐 애니메이션 */
    const treeList = []; const seenTree = new Set();
    (z.trees || []).forEach(tr => {
      const tkey = z.id + ':' + tr.tx + ',' + tr.ty;
      const fall = G.treeFalls && G.treeFalls[tkey];
      if (fall) { treeList.push({ tx: tr.tx, ty: tr.ty, sp: fall.sp, stage: 2, key: tkey, big: false, fall }); seenTree.add(tkey); return; }
      const ta = treeAt(z, tr.tx, tr.ty); if (!ta) return;
      if (ta.stage !== 2) return;           // 그루터기·묘목은 아래 state 루프에서 그림
      treeList.push({ tx: tr.tx, ty: tr.ty, sp: ta.sp, stage: 2, key: ta.key, big: !!tr.big }); seenTree.add(ta.key);
    });
    for (const key in state.trees) {
      if (key.indexOf(z.id + ':') !== 0) continue;
      const rec = state.trees[key]; if (!rec || rec.st < 0) continue;
      if (seenTree.has(key)) continue;
      const fall = G.treeFalls && G.treeFalls[key];
      const [tx, ty] = keyCoords(key.slice(z.id.length + 1));
      treeList.push({ tx, ty, sp: rec.sp, stage: fall ? 2 : rec.st, key, big: !!(Wd.TREE_BY_ID[rec.sp] && Wd.TREE_BY_ID[rec.sp].big), fall });
    }
    // 수관 뒤에 캐릭터/NPC가 들어가면 수관을 살짝 투명(0.62)하게 — 통과 가능
    const npcNow = npcListForZone();
    const inCanopy = (tr, px, py) => canopyOverlap(tr, px, py);
    treeList.forEach(tr => {
      const wy = tr.ty * TS + TS + 8;
      if (wy < cy - 170 || tr.ty * TS - 150 > cy + vhz) return;
      add(wy - 2, () => {
        const shake = G.treeShake && G.treeShake.key === tr.key ? Math.max(0, G.treeShake.t / (G.treeShake.dur || 0.32)) : 0;
        let alpha = 1;
        if (!tr.fall && (inCanopy(tr, state.px, state.py) || npcNow.some(n => inCanopy(tr, n.x, n.y)))) alpha = 0.62;
        const ch = Wd.TREE_CH_BY_ID[tr.sp];
        const opt = { stage: tr.stage, scale: tr.stage === 1 ? 0.46 : 1, big: tr.big, alpha, shake,
          fall: tr.fall ? Math.min(1, tr.fall.t / tr.fall.dur) : 0, fallDir: tr.fall ? tr.fall.dir : 1 };
        if (tr.stage === 0) opt.alpha = 1;
        Wd.drawTree(c, ch, tr.tx, tr.ty, state.season, t, cx, cy, opt);
      });
    });
    // buildings
    z.buildings.forEach(b => add(b.py + b.ph + 4, () => Wd.drawBuilding(c, b, state.season, t, cx, cy)));
    // props
    z.props.forEach(p => { const ph = p.h || 1; if (p.type === 'chest') { add((p.ty + ph) * TS + 5, () => drawChest(c, p, cx, cy, t)); return; } add((p.ty + ph) * TS + 5, () => Wd.drawProp(c, p, t, state.season, cx, cy)); });
    // v1.1.7 배치 가구(야외 포함) — furniture.webp 의 16비트 도트 오브젝트로 그린다
    zoneObjs(z).forEach(o => { if (o.layer === 'floor') return; const wx = o.x, wy = o.y; if (wx < cx - 120 || wx > cx + vwz + 120 || wy < cy - 180 || wy > cy + vhz + 120) return; add(wy, () => SP.drawFurn(c, o.art, wx - cx, wy - cy, { sc: o.sc || 1 })); });
    // v1.0.1 야생 장식돌·잡초·베리 덤불·풀숲 (막히지 않는 장식 레이어)
    (z.deco || []).forEach(d => { add(d[1] * TS + TS + 2, () => { SP.drawArt(c, d[2], d[0] * TS + TS / 2 - cx, (d[1] + 1) * TS + 3 - cy, d[2] === 'stone' ? 1 : 1); }); });
    // rocks
    (z.rocks || []).forEach((r, i) => { if (state.rockGone['r' + z.id + ':' + i]) return; add(r[1] * TS + TS - 6, () => drawRock(c, r[0] * TS - cx, r[1] * TS - cy, !!(G.rockHit && G.rockHit['r' + z.id + ':' + i] > 0), t, i, r[2] || 'rock')); });
    // choppable log piles
    (CHOPS[z.id] || []).forEach((p, i) => { if (state.rockGone['c' + z.id + ':' + i]) return; add(p[1] * TS + TS - 6, () => drawChop(c, p[0] * TS + TS / 2 - cx, p[1] * TS + TS / 2 + 16 - cy, G.chopHits && G.chopHits['c' + z.id + ':' + i] > 0, t, p[2] || 'log')); });
    // forages
    z.forages.forEach((f, i) => { if (state.forageGone[z.id + ':' + i]) return; add(f.ty * TS + TS - 2, () => drawForage(c, f, cx, cy, t)); });
    // v1.0.0 확장 레이어 (설비·가축·건물·기념물·광산 구조물·보물섬 등)
    if (window.AS100 && window.AS100.drawWorld) window.AS100.drawWorld(c, add, cx, cy, t);
    // slimes
    slimes.forEach(s => { if (!s.alive) return; add(s.y + 10, () => drawSlime(c, s.x - cx, s.y - cy, s, t)); });
    // v1.1.4 원거리 무기 투사체
    shots.forEach(p => add(p.y + 1, () => drawShot(c, p, cx, cy, t)));
    // npcs (real U1 field sprites · v0.2.8 자연 보행)
    npcNow.forEach(n => add(n.y, () => drawNpc(c, n, cx, cy, t)));
    // v1.3.0 멀티 — 같은 구역에 있는 친구 캐릭터·이름표 실시간 렌더
    if (window.AS_COOP && window.AS_COOP.peerDrawables) window.AS_COOP.peerDrawables(c, add, cx, cy, t, false, 1);
    // player (procedural pixel farmer + 손에 쥔 도구/아이템 + 휘두름 호)
    add(state.py, () => {
      c.save(); c.translate(state.px - cx, state.py - cy);
      drawChar(c, state.p, animT, moving, state.dir, 1, { action: G.action });
      drawHeld(c, t);
      c.restore();
    });
    items.sort((a, b) => a.y - b.y).forEach(it => it.fn());
    // v1.3.3 자석 픽업 — 세계 위에 그린다 (플레이어 발밑 아이콘이 빨려 들어오는 연출)
    drawPickups(c, cx, cy, t);
    // 도구 타격 파편/물방울 (월드 좌표)
    drawFx(c, cx, cy);
    // rain / petals / snow (screen space)
    drawParticles(c, t);
    // night lighting
    const dk = darkness();
    if (dk > 0.01) {
      c.fillStyle = `rgba(16,20,58,${dk})`; c.fillRect(0, 0, vwz, vhz);
      c.save(); c.globalCompositeOperation = 'lighter';
      const glow = (wx, wy, r, col, a) => { const sx = wx - cx, sy = wy - cy; if (sx < -r || sy < -r || sx > vwz + r || sy > vhz + r) return; const g = c.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill(); };
      const k = dk / 0.48;
      z.props.forEach(p => {
        if (p.type === 'lamp') glow(p.tx * TS + 24, (p.ty + 1) * TS + 5 - 60, 120 + Math.sin(t * 3 + p.tx) * 6, 'rgba(255,196,92,.95)', 0.55 * k);
        if (p.type === 'lantern') glow(p.tx * TS + 24, (p.ty + 1) * TS + 5 - 34, 80, 'rgba(255,196,92,.9)', 0.45 * k);
        // v1.3.2 — 북쪽 절벽 광산 동굴 입구의 좌·우 랜턴
        if (p.type === 'mine_entrance') {
          const mcx = p.tx * TS + (p.w || 1) * TS / 2, mbt = (p.ty + (p.h || 1)) * TS + 5;
          glow(mcx - 86, mbt - 153, 108 + Math.sin(t * 2.6 + p.tx) * 5, 'rgba(255,200,96,.95)', 0.5 * k);
          glow(mcx + 92, mbt - 153, 108 + Math.sin(t * 2.6 + p.tx + 1.6) * 5, 'rgba(255,200,96,.95)', 0.5 * k);
        }
      });
      z.buildings.forEach(b => {
        const rc = Wd.buildingRect(b); if (!rc) return; const bh = rc.h, top = rc.y;
        if (b.style === 'lighthouse') glow(rc.doorPx, top + bh * 0.15, 190 + Math.sin(t * 1.5) * 20, 'rgba(255,224,130,.95)', 0.7 * k);
        else if (b.style === 'observatory') glow(rc.doorPx, top + bh * 0.28, 110, 'rgba(160,190,255,.7)', 0.4 * k);
        else glow(rc.doorPx, b.py + b.ph - bh * 0.30, 96, 'rgba(255,206,120,.75)', 0.3 * k);
      });
      glow(state.px, state.py - 20, 95, 'rgba(255,230,180,.7)', 0.3 * k);
      c.restore();
      // fireflies (only at night)
      fireflies.forEach(f => { const sx = f.x - cx, sy = f.y - cy; if (sx < -20 || sy < -20 || sx > vwz + 20 || sy > vhz + 20) return; const a = (0.4 + 0.6 * Math.abs(Math.sin(f.p * 1.7))) * k; c.fillStyle = `rgba(240,255,140,${a})`; c.beginPath(); c.arc(sx, sy + Math.sin(f.p * 2) * 12, 2.2, 0, 7); c.fill(); c.fillStyle = `rgba(240,255,140,${a * 0.25})`; c.beginPath(); c.arc(sx, sy + Math.sin(f.p * 2) * 12, 6, 0, 7); c.fill(); });
    }
    // rain darkening
    if (state.weather === 'rain') { c.fillStyle = 'rgba(40,60,90,.14)'; c.fillRect(0, 0, vwz, vhz); }
  }
  /* ═══════ v0.2.7 실내 맵 렌더러 — 방 아트·화면 맞춤 줌·상호작용 힌트·상점 주인·플레이어 ═══════ */
  function drawChip(c, text, cx, y, bg, fg, stroke) {
    c.save();
    c.font = 'bold 11px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = c.measureText(text).width + 16;
    const x0 = Math.round(cx - tw / 2), y0 = Math.round(y - 9);
    c.fillStyle = bg || 'rgba(250,238,210,.95)'; Wd.roundRect(c, x0, y0, tw, 18, 8); c.fill();
    c.strokeStyle = stroke || '#7a4a20'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = fg || '#4a2e17'; c.fillText(text, cx, y0 + 9.5);
    c.restore();
  }
  function renderInterior(t) {
    const c = ctx, z = zc();
    const V = interiorView(z); const Z = V.Z, vwz = V.vwz, vhz = V.vhz;
    c.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    c.imageSmoothingEnabled = false;
    const wpx = z.pw, hpx = z.ph;
    const cx = Math.round(V.cx), cy = Math.round(V.cy);
    cam.x = cx; cam.y = cy;
    const scr = { roomX: Math.round((0 - cx) * Z), roomY: Math.round((0 - cy) * Z), roomW: Math.round(wpx * Z), roomH: Math.round(hpx * Z), top: V.top, bot: V.bot };
    G._view = { zoom: Z, cx, cy, wpx, hpx, vw: vwz, vh: vhz, interior: true, zone: z.id, screen: scr };
    // v1.0.5 여백 배경: 검은 허공 대신 따뜻한 정원 도트 배경 (살짝 눌러 방이 눈에 띄게)
    c.fillStyle = '#3a5733'; c.fillRect(cx, cy, vwz, vhz);
    SP.drawGarden(c, cx, cy, vwz, vhz, 0.92);
    c.fillStyle = 'rgba(26,19,10,.16)'; c.fillRect(cx, cy, vwz, vhz);
    // 방 배경: 우리 집은 마당·지붕·벗꽃 창·벽돌 난로가 있는 장면 전체, 나머지는 기존 실내 아트
    const scene = SP.sceneOf(z.id);
    if (scene) { SP.drawScene(c, z.id, wpx, hpx, -cx, -cy, cy + vhz + 6); }
    else if (!SP.drawInterior(c, z.room, -cx, -cy, wpx, hpx)) { c.fillStyle = '#4a3a2a'; c.fillRect(-cx, -cy, wpx, hpx); }
    c.imageSmoothingEnabled = false;
    const objs = zoneObjs(z);
    // 바닥 레이어 오브젝트(러그·현관 매트) — 캐릭터·가구보다 먼저
    objs.forEach(o => { if (o.layer === 'floor') SP.drawFurn(c, o.art, o.x - cx, o.y - cy, { sc: o.sc || 1 }); });
    // 온실 화단(사계절 밭 8칸)
    if (z.id === 'in_greenhouse') drawGreenhouseSoil(c, cx, cy, t);
    if (window.AS100 && window.AS100.drawInterior) window.AS100.drawInterior(c, cx, cy, t);
    // 깊이 정렬: 가구 오브젝트(footY) + 상점 주인 NPC + 플레이어(또는 의자에 앉은 모습)
    const items = [];
    objs.forEach(o => {
      if (o.layer === 'floor') return;
      if (sitting && sitting.id === o.id) return;            // 앉아 있는 의자는 아래 전용 레이어로
      items.push({ y: o.y, fn: () => SP.drawFurn(c, o.art, o.x - cx, o.y - cy, { sc: o.sc || 1 }) });
    });
    npcListForZone().forEach(n => items.push({ y: n.y, fn: () => drawNpc(c, n, cx, cy, t, INT_CHAR) }));
    // v1.3.0 멀티 — 같은 실내에 들어와 있는 친구 캐릭터·이름표 (본채·오두막 등 어느 실내든)
    if (window.AS_COOP && window.AS_COOP.peerDrawables) window.AS_COOP.peerDrawables(c, (y, fn) => items.push({ y, fn }), cx, cy, t, true, INT_CHAR);
    if (sitting) {
      const ch = objs.find(o => o.id === sitting.id) || null;
      if (ch && ch.sit) {
        const st = ch.sit, sc = ch.sc || 1;
        /* v1.1.7 의자 앉기 — seat.webp 앉은 자세 스프라이트(무꺽 굽힘·좌석 아래로 내려온 정강이·발)를 의자 좌석 표면에 맞춰 그린다.
           'over' = 의자 전체 뒤에 앉은 캐릭터 / 'under'(뒤돌아 앉기) = 캐릭터 위에 의자 등받이 */
        const S = seatSpec(ch.art);
        const seatY = ch.y - S.seat;
        const seatX = (st.sx != null ? st.sx : ch.x) + (S.dx || 0);
        const seat = () => { c.save(); c.translate(seatX - cx, seatY - cy); SP.drawPlayerSeated(c, state.p, st.face, INT_CHAR, { scale: S.scale || 1 }); c.restore(); };
        const chair = () => () => SP.drawFurn(c, ch.art, ch.x - cx, ch.y - cy, { sc });
        if (S.mode === 'under') {          // 등돌며 앉기(뒤모습): 캐릭터 먼저 → 의자 등받이가 앞을 가린다
          items.push({ y: ch.y - 0.1, fn: seat });
          items.push({ y: ch.y, fn: chair() });
        } else {                            // 의자 뒤 → 앉은 캐릭터
          items.push({ y: ch.y - 0.1, fn: chair() });
          items.push({ y: ch.y + 0.1, fn: seat });
        }
      }
    } else {
      items.push({ y: state.py, fn: () => { c.save(); c.translate(state.px - cx, state.py - cy); drawChar(c, state.p, animT, moving, state.dir, INT_CHAR, { action: G.action }); drawHeld(c, t, INT_CHAR); c.restore(); } });
    }
    items.sort((a, b) => a.y - b.y).forEach(it => it.fn());
    drawPickups(c, cx, cy, t);   // v1.3.3 자석 픽업
    // 상호작용 포인트: 반짝임 + 가까우면 라벨 칩 (v1.0.5: 가구·캐릭터에 가리지 않게 맨 위에 그린다)
    const ptx = Math.floor(state.px / TS), pty = Math.floor((state.py - 4) / TS);
    (z.hotspots || []).forEach((hs, i) => {
      const hw = hs.w || 1, hh = hs.h || 1;
      const hx = (hs.tx + hw / 2) * TS - cx, hy = hs.ty * TS - cy + 12;
      const near = ptx >= hs.tx - 1 && ptx <= hs.tx + hw && pty >= hs.ty - 1 && pty <= hs.ty + hh;
      const tw = 0.55 + 0.45 * Math.sin(t * 3.2 + i * 1.3);
      if (!near) {
        c.save(); c.globalAlpha = 0.45 + 0.45 * tw; c.fillStyle = '#ffe9a8'; c.fillRect(Math.round(hx - 2), Math.round(hy - 2), 4, 4);
        c.fillStyle = '#fffbe6'; c.fillRect(Math.round(hx - 2), Math.round(hy - 2), 2, 2); c.restore();
      } else if (!sitting) {
        const lab = hs.label.length > 26 ? hs.label.slice(0, 25) + '…' : hs.label;
        drawChip(c, lab, hx, hy - 8 + Math.round(Math.sin(t * 4) * 2), 'rgba(255,246,214,.97)', '#4a2e17', '#a0642c');
      }
    });
    // 출구 매트: 가까우면 매트 위에 은은한 반짝임만 (v1.1.8: 출구 안내 칩 제거 — WELCOME 매트만 깔끔하게)
    let exitCx = null, exitTopY = null;
    (z.exits || []).forEach(e => { const sx = e.tx * TS + TS / 2 - cx, sy = e.ty * TS - cy; if (exitCx == null || Math.abs(sx - (state.px - cx)) < Math.abs(exitCx - (state.px - cx))) { exitCx = sx; exitTopY = sy; } });
    if (exitCx != null) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
      c.save(); c.globalAlpha = 0.35 + 0.3 * pulse; c.fillStyle = '#ffe9a8';
      c.fillRect(Math.round(exitCx - 10), Math.round(exitTopY + 4), 20, 3); c.restore();
    }
    // 실내는 은은한 밤 등불 느낌만 (야외 밤 어둠·비 오버레이 없음)
    const dk = darkness();
    if (dk > 0.01) { c.fillStyle = `rgba(22,18,44,${dk * 0.35})`; c.fillRect(cx, cy, vwz, vhz); }
  }
  function darkness() {
    const tm = state.time;
    if (tm < 390) return 0.22 * clamp(1 - (tm - 360) / 30, 0, 1) + 0.03;
    if (tm < 1050) return 0;
    if (tm < 1170) return 0.42 * (tm - 1050) / 120;
    if (tm > 1500) return 0.42 + 0.10 * (tm - 1500) / 60;
    return 0.42;
  }
  function drawBracketTile(c, sx, sy, t, strong) {
    const a = (strong ? 0.72 : 0.42) + Math.sin(t * 5) * 0.2;
    const L = strong ? 10 : 8, x0 = sx + 2, y0 = sy + 2, x1 = sx + TS - 2, y1 = sy + TS - 2;
    const brackets = (lw, col) => {
      c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'square'; c.beginPath();
      c.moveTo(x0, y0 + L); c.lineTo(x0, y0); c.lineTo(x0 + L, y0);
      c.moveTo(x1 - L, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + L);
      c.moveTo(x1, y1 - L); c.lineTo(x1, y1); c.lineTo(x1 - L, y1);
      c.moveTo(x0 + L, y1); c.lineTo(x0, y1); c.lineTo(x0, y1 - L);
      c.stroke();
    };
    c.save();
    brackets(strong ? 4.5 : 3.4, 'rgba(60,38,16,' + (a * .8) + ')');
    brackets(strong ? 2.2 : 1.7, (strong ? 'rgba(255,249,208,' : 'rgba(255,244,190,') + a + ')');
    if (strong) { c.fillStyle = 'rgba(255,250,210,' + (a * 0.16) + ')'; c.fillRect(x0 + 1, y0 + 1, TS - 6, TS - 6); }
    c.restore();
  }
  /* v0.2.9 도구를 들면 대상 타일(+강화 범위 1×3 / 1×5 / 3×3 / 3×6)을 항상 흰색·연노랑 코너 브래킷으로 미리 표시 */
  function drawCursor(c, cx, cy, t) {
    const tool = curTool(); if (tool.kind === 'empty') return;
    const z = zc(); const [ftx, fty] = facingTile();
    const zw = z.w || MW, zh = z.h || MH;
    const targets = [];
    const push = (tx, ty, strong) => { if (tx >= 0 && ty >= 0 && tx < zw && ty < zh) targets.push({ tx, ty, strong }); };
    const plotKeyF = plotKeyAt(ftx, fty);
    if (tool.kind === 'tool' && (tool.id === 'hoe' || tool.id === 'water')) {
      push(ftx, fty, true);
      const tier = tierOf(tool.id);
      if (tier > 0) areaTiles(ftx, fty, tier, state.dir).forEach(p => { if (p[0] !== ftx || p[1] !== fty) push(p[0], p[1], false); });
    } else if (tool.kind === 'tool' && tool.id === 'axe') {
      let best = null, bd = 80;
      const tryT = (tx, ty) => { if (!treeAt(z, tx, ty)) return; const d = Math.hypot(tx * TS + TS / 2 - state.px, ty * TS + TS / 2 - state.py); if (d < bd) { bd = d; best = [tx, ty]; } };
      (z.trees || []).forEach(tr => tryT(tr.tx, tr.ty));
      for (const k in state.trees) { if (k.indexOf(z.id + ':') !== 0) continue; const rec = state.trees[k]; if (!rec || rec.st < 0) continue; const [tx, ty] = keyCoords(k.slice(z.id.length + 1)); tryT(tx, ty); }
      if (treeAt(z, ftx, fty)) push(ftx, fty, true);
      else if (best) push(best[0], best[1], true);
      else {
        let ck = -1; (CHOPS[z.id] || []).forEach((p, i) => { if (state.rockGone['c' + z.id + ':' + i]) return; if (Math.hypot(p[0] * TS + TS / 2 - state.px, p[1] * TS + TS / 2 - state.py) < 72) ck = i; });
        if (ck >= 0) push(CHOPS[z.id][ck][0], CHOPS[z.id][ck][1], true); else push(ftx, fty, false);
      }
    } else if (tool.kind === 'tool' && tool.id === 'pick') {
      const rk = z.rockMap[ftx + ',' + fty];
      if (rk != null && !state.rockGone['r' + z.id + ':' + rk]) push(ftx, fty, true);
      else {
        let best = null, bd = 62; (z.rocks || []).forEach((r, i) => { if (state.rockGone['r' + z.id + ':' + i]) return; const d = Math.hypot(r[0] * TS + TS / 2 - state.px, r[1] * TS + TS / 2 - state.py); if (d < bd) { bd = d; best = r; } });
        if (best) push(best[0], best[1], true); else push(ftx, fty, false);
      }
    } else if (tool.id === 'rod') {
      push(ftx, fty, !!(facingWater() || nearWater()));
    } else if (tool.kind === 'sword') {
      const tg = slimeTarget(80); if (tg) push(Math.floor(tg.x / TS), Math.floor((tg.y - 6) / TS), true); else push(ftx, fty, false);
    } else if (plotKeyF) {
      push(ftx, fty, true);
    } else if (tool.kind === 'item') {
      push(ftx, fty, false);
    }
    // 겹침 정리: strong 우선
    const seen = new Set();
    targets.sort((a, b) => (b.strong ? 1 : 0) - (a.strong ? 1 : 0)).forEach(tg => { const k = tg.tx + ',' + tg.ty; if (seen.has(k)) return; seen.add(k); drawBracketTile(c, tg.tx * TS - cx, tg.ty * TS - cy, t, tg.strong); });
  }
  /* ═══════ v1.0.4 손에 쥔 도구/아이템 — 원작식 32×64 손 좌표 앵커(HAND_PX) + 준비→내려찍기 포물선 스윙 ═══════ */
  function swingArc(c, dir, p, kind, sc) {
    if (p <= 0.05) return;
    const a = Math.sin(Math.min(1, p) * Math.PI); if (a < 0.05) return;
    const k = sc || 1;
    let ax = 0, ay = -12 * k, start = 0, end = 0; const R = 24 * k;
    if (dir === 'right') { start = -1.05; end = 0.85; ax = 4 * k; }
    else if (dir === 'left') { start = Math.PI - 0.85; end = Math.PI + 1.05; ax = -4 * k; }
    else if (dir === 'down') { start = 0.4; end = 2.1; ay = -9 * k; }
    else { start = Math.PI + 1.1; end = Math.PI + 2.8; ay = -15 * k; }
    const cur = start + (end - start) * Math.min(1, p * 1.12);
    const lo = Math.min(start, cur), hi = Math.max(start, cur);
    c.save(); c.lineCap = 'round';
    c.globalAlpha = 0.72 * a; c.strokeStyle = kind === 'sword' ? 'rgba(206,232,255,.95)' : 'rgba(255,248,214,.92)'; c.lineWidth = (kind === 'sword' ? 4.2 : 3.0) * k;
    c.beginPath(); c.arc(ax, ay, R, lo, hi); c.stroke();
    c.globalAlpha = 0.38 * a; c.strokeStyle = '#ffffff'; c.lineWidth = 1.3 * k;
    c.beginPath(); c.arc(ax, ay, R - 4 * k, lo, hi); c.stroke();
    c.restore();
  }
  function drawHeld(c, t, sc) {
    const tool = curTool(); const info = SP.heldInfo(tool, state); if (!info) return;
    const act = G.action; const swinging = act && act.t < 1;
    const dir = state.dir; const k = sc || 1;
    const [hx0, hy0] = SP.handOffset(dir, k);
    /* v1.1.4 손 파지 개선 — grip(아이콘 안 손이 잡는 점)을 손 픽셀에 정확히 맞추고, 방향별 유휴 각도(rot)로
       자루는 손 안에 · 도구 날/머리·무기 끝은 바깥쪽 아래로, 물뿌리개는 윗손잡이를 잡고 아래로 흔들리게 */
    const grip = info.grip || [0.24, 0.78];
    const idleRot = (info.rot && info.rot[dir] != null) ? info.rot[dir] : 0.4;
    let hx = hx0, hy = hy0, rot = idleRot;
    if (swinging) {
      const p = Math.min(1, act.t);
      const prep = p < 0.25 ? p / 0.25 : 1;
      const hit = p < 0.25 ? 0 : Math.sin(Math.min(1, (p - 0.25) / 0.55) * Math.PI);
      const back = p > 0.8 ? (p - 0.8) / 0.2 : 0;
      const S = { down: [-1.15, 2.52], up: [1.47, -0.98], left: [-0.28, 3.74], right: [-1.32, 0.94] }[dir] || [-1.15, 2.52];
      const r0 = idleRot + (S[0] - idleRot) * prep * 0.85;
      rot = r0 + (S[1] - r0) * hit;
      rot = rot * (1 - back) + idleRot * back;
      const fwdX = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, fwdY = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
      const reach = hit * 7 * k - prep * (1 - hit) * 2 * k;
      hx += fwdX * reach; hy += fwdY * reach - Math.sin(hit * Math.PI) * 3 * k;
      swingArc(c, dir, p, act.kind, k);
    }
    c.save(); c.translate(hx, hy); c.rotate(rot);
    const s = (info.size || 26) * k * 1.02;
    const ix = s / 2 - grip[0] * s, iy = s / 2 - grip[1] * s;   // grip 점이 손(원점)에 오도록 아이콘 중심 배치
    if (info.wep && SP.hasWeaponIcon(info.wep)) SP.drawWeaponIcon(c, info.wep, ix, iy, s);
    else if (info.name && SP.hasIcon(info.name)) SP.drawIcon(c, info.name, ix, iy, s);
    else if (info.item && D.ITEMS[info.item]) {
      c.font = Math.round(14 * k) + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(D.ITEMS[info.item].emoji, ix, iy);
    }
    c.restore();
  }
  G.heldInfo = () => SP.heldInfo(curTool(), state);

  /* ═══════ v0.2.8 자유 경작 밭 — 오토타일 둥근 모서리 + 이웃 연결 ═══════ */
  function addRoundPath(c, x, y, w, h, r) {
    let [tl, tr, br, bl] = r;
    tl = Math.min(tl, w / 2, h / 2); tr = Math.min(tr, w / 2, h / 2); br = Math.min(br, w / 2, h / 2); bl = Math.min(bl, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + tl, y); c.lineTo(x + w - tr, y); if (tr) c.quadraticCurveTo(x + w, y, x + w, y + tr);
    c.lineTo(x + w, y + h - br); if (br) c.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    c.lineTo(x + bl, y + h); if (bl) c.quadraticCurveTo(x, y + h, x, y + h - bl);
    c.lineTo(x, y + tl); if (tl) c.quadraticCurveTo(x, y, x + tl, y);
    c.closePath();
  }
  function drawSoil(c, cx, cy, t) {
    const pref = state.zone === 'island' ? 't:' : 'f:';
    for (const key in state.soil) {
      if (key.indexOf(pref) !== 0) continue;
      const [tx, ty] = keyCoords(key);
      const sx = tx * TS - cx, sy = ty * TS - cy;
      if (sx < -TS || sy < -TS || sx > VW() + TS || sy > VH() + TS) continue;
      drawPlotTile(c, key, tx, ty, sx, sy, t, false);
    }
  }
  /* v0.2.7 온실 화단 8칸 (사계절 경작) */
  function drawGreenhouseSoil(c, cx, cy, t) {
    const T = state.zone === 'in_farmgh' ? (D.GH2_TILES || []) : D.GH_TILES;
    for (let k = 0; k < T.length; k++) {
      const p = T[k]; const key = state.zone === 'in_farmgh' ? ('h:' + p[0] + ',' + p[1]) : gkeyOf(p[0], p[1]);
      drawPlotTile(c, key, p[0], p[1], p[0] * TS - cx, p[1] * TS - cy, t, true);
    }
  }
  function drawPlotTile(c, key, tx, ty, sx, sy, t, ghZone) {
    const p = state.soil[key];
    // 자동 타일: 이웃 밭 유무 → 둥근 모서리 (농장 밭) · 온실 화단은 직사각
    let r = [10, 10, 10, 10];
    if (!ghZone) {
      const has = (x, y) => !!state.soil['f:' + x + ',' + y];
      const N = has(tx, ty - 1), S = has(tx, ty + 1), Wt = has(tx - 1, ty), E = has(tx + 1, ty);
      const NW = has(tx - 1, ty - 1), NE = has(tx + 1, ty - 1), SW = has(tx - 1, ty + 1), SE = has(tx + 1, ty + 1);
      const rad = (a, b, d) => (a && b) ? 0 : (!a && !b ? (d ? 5 : 15) : 0);
      r = [rad(N, Wt, NW), rad(N, E, NE), rad(S, E, SE), rad(S, Wt, SW)];
    }
    const wet = p && p.water;
    const v = ghZone ? 0 : Wd.groundVariant(tx, ty, 'soil');
    // 흙 영역 + 둥근 모서리만 클립해서 연결부분은 이음매 없이 이어지는 질감
    c.save(); addRoundPath(c, sx, sy, TS, TS, r); c.clip();
    SP.drawTerrainTile(c, ghZone ? 0 : state.season, wet ? 'soilw' : 'soil', v, sx, sy);
    // 밭 내부 잔잔한 흙결 디테일 (해시 기반 — 체커보드 없음)
    const h1 = Wd.h2(tx, ty, 71);
    if (h1 > 0.45) { c.fillStyle = wet ? 'rgba(28,16,8,.35)' : 'rgba(255,226,176,.20)'; c.fillRect(sx + 8 + Math.floor(h1 * 24), sy + 10 + Math.floor(h1 * 22), 6, 2); }
    if (h1 < 0.3) { c.fillStyle = 'rgba(52,30,12,.28)'; c.fillRect(sx + 26, sy + 30, 4, 2); }
    if (!ghZone) { // 이웃 밭이 없는 가장자리에 밝은 흙 테두리 / 그림자
      const has = (x, y) => !!state.soil['f:' + x + ',' + y];
      if (!has(tx, ty - 1)) { c.fillStyle = 'rgba(255,232,188,.34)'; c.fillRect(sx, sy, TS, 2); }
      if (!has(tx, ty + 1)) { c.fillStyle = 'rgba(42,24,10,.42)'; c.fillRect(sx, sy + TS - 3, TS, 3); }
      if (!has(tx - 1, ty)) { c.fillStyle = 'rgba(255,232,188,.22)'; c.fillRect(sx, sy, 2, TS); }
      if (!has(tx + 1, ty)) { c.fillStyle = 'rgba(42,24,10,.32)'; c.fillRect(sx + TS - 2, sy, 2, TS); }
    }
    c.restore();
    if (!ghZone && r.some(x => x > 2)) {
      // 바깥 테두리 어두운 윤곽 (둥근 모서리 포함)
      c.save(); addRoundPath(c, sx + 0.75, sy + 0.75, TS - 1.5, TS - 1.5, r.map(x => Math.max(0, x - 0.5)));
      c.strokeStyle = 'rgba(62,36,14,.55)'; c.lineWidth = 1.8; c.stroke(); c.restore();
    }
    if (p && p.crop) {
      const cr = D.CROPS[p.crop]; const ratio = p.grown / cr.days; const stg = p.grown >= cr.days ? 3 : ratio < 0.34 ? 0 : ratio < 0.67 ? 1 : 2;
      const sway = stg >= 2 ? Math.round(Math.sin(t * 2.2 + tx * 1.3 + ty) * 1) : 0;
      SP.drawCrop(c, p.crop, stg, sx + TS / 2 + sway, sy + TS + 2);
      if (stg === 3 && Math.sin(t * 4 + tx * 1.7 + ty) > 0.75) { c.fillStyle = 'rgba(255,250,200,.95)'; c.fillRect(sx + 34, sy + 2, 3, 3); c.fillRect(sx + 38, sy - 2, 2, 2); }
    } else if (p && p.wilt) {
      c.fillStyle = '#6b4a26'; c.fillRect(sx + 22, sy + 26, 3, 14); c.fillRect(sx + 20, sy + 20, 3, 3);
      c.fillStyle = '#8d6a3a'; c.fillRect(sx + 15, sy + 27, 7, 3); c.fillRect(sx + 25, sy + 29, 7, 3); c.fillRect(sx + 24, sy + 19, 2, 6);
      c.fillStyle = '#a68a55'; c.fillRect(sx + 16, sy + 24, 3, 2); c.fillRect(sx + 28, sy + 26, 3, 2);
    }
    const sprId = state.sprinklers && state.sprinklers[key];
    if (sprId) {
      const sp = D.SPRINKLERS[sprId];
      if (sp) {
        c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(sx + 24, sy + 38, 14, 4, 0, 0, 7); c.fill();
        SP.drawIcon(c, sp.icon, sx + 24, sy + 22, 38);
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + tx * 0.9 + ty * 0.4);
        c.fillStyle = `rgba(150,214,255,${0.35 + pulse * 0.45})`; c.fillRect(sx + 34, sy + 2 + (1 - pulse) * 4, 3, 3); c.fillRect(sx + 10, sy + 4 + pulse * 4, 2, 2);
      }
    }
  }
  function drawRock(c, sx, sy, cracked, t, i, kind) {
    const jx = cracked ? Math.sin(t * 34) * 1.6 : 0;
    kind = kind || 'rock';
    c.fillStyle = 'rgba(20,26,12,.24)'; c.beginPath(); c.ellipse(sx + 24, sy + 42, 19, 5, 0, 0, 7); c.fill();
    SP.drawArt(c, kind === 'ore' ? 'ore_rock' : kind === 'star' ? 'ore_star' : 'rock', sx + 24 + jx, sy + 48, kind === 'star' ? 1.12 : 1);
    if (kind === 'ore' || kind === 'star') {   // 광맥 반짝임 (금빛 광맥 / 별빛 광맥)
      const col = kind === 'star' ? '#c9a2ff' : '#ffd45a', hi = kind === 'star' ? '#f4e6ff' : '#fff2b0';
      const pts = [[14, 20], [24, 15], [32, 24], [21, 31], [36, 33], [28, 36]];
      pts.forEach((p, k) => { const tw = 0.65 + 0.35 * Math.sin(t * 3 + k * 1.7 + i); c.globalAlpha = tw; c.fillStyle = col; c.fillRect(sx + p[0] + jx, sy + p[1], 4, 4); c.fillStyle = hi; c.fillRect(sx + p[0] + jx, sy + p[1], 2, 2); });
      c.globalAlpha = 1;
      if (kind === 'star') { c.fillStyle = '#fff'; c.fillRect(Math.round(sx + 26 + Math.sin(t * 2 + i) * 9), sy + 10, 2, 2); }
    }
    if (cracked) { c.strokeStyle = 'rgba(40,32,24,.9)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(sx + 17, sy + 16); c.lineTo(sx + 24, sy + 25); c.lineTo(sx + 20, sy + 32); c.stroke(); c.fillStyle = '#ffe08a'; c.fillRect(sx + 28, sy + 22, 3, 3); }
  }
  function drawChop(c, x, y, hit, t, kind) {
    const jx = hit ? Math.sin(t * 30) * 1.5 : 0; const big = kind === 'big';
    c.fillStyle = 'rgba(20,26,12,.24)'; c.beginPath(); c.ellipse(x, y + 2, big ? 28 : 22, 5, 0, 0, 7); c.fill();
    SP.drawArt(c, 'chop', x + jx, y + 4, big ? 1.35 : 1);
    if (big) { c.fillStyle = '#d9b072'; c.fillRect(Math.round(x + jx + 16), Math.round(y - 16), 10, 2); c.fillStyle = '#9a6a34'; c.fillRect(Math.round(x + jx - 18), Math.round(y - 8), 3, 12); }
    if (hit) { c.strokeStyle = '#3a2410'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 2, y - 24); c.lineTo(x + 8, y - 14); c.stroke(); }
  }
  function drawChest(c, p, cx, cy, t) {
    const sx = p.tx * TS + TS / 2 - cx, sy = p.ty * TS + TS - 8 - cy;
    const cid = p.cid != null ? p.cid : 0;
    const opened = p.wtier != null ? !!state.chests[state.zone + ':' + cid] : (state.chests[state.zone + ':' + cid] === state.daysPlayed);
    c.fillStyle = 'rgba(20,26,12,.28)'; c.beginPath(); c.ellipse(sx, sy + 2, 17, 5, 0, 0, 7); c.fill();
    const bob = opened ? 0 : Math.sin(t * 2.4 + p.tx) * 1.2;
    SP.drawIcon(c, opened ? 'chest_open' : 'chest', sx, sy - 15 + bob, 40);
    if (!opened && Math.sin(t * 3.1 + p.ty) > 0.55) { c.fillStyle = 'rgba(255,250,200,.95)'; c.fillRect(Math.round(sx + 9), Math.round(sy - 34), 3, 3); c.fillRect(Math.round(sx + 13), Math.round(sy - 39), 2, 2); }
  }
  function drawForage(c, f, cx, cy, t) {
    const sx = f.tx * TS + TS / 2 - cx, sy = f.ty * TS + TS - 8 - cy;
    c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(sx, sy + 2, 12, 3.5, 0, 0, 7); c.fill();
    const b = Math.sin(t * 2.4 + f.tx) * 1.6;
    SP.drawArt(c, 'f_' + f.item, sx, sy + b, 1);
    if (Math.sin(t * 3.2 + f.ty * 1.3) > 0.55) { c.fillStyle = 'rgba(255,252,200,.95)'; c.fillRect(Math.round(sx + 10), Math.round(sy - 24), 3, 3); c.fillRect(Math.round(sx + 14), Math.round(sy - 29), 2, 2); }
  }
  /* ═══════════ v1.1.4 던전 몹 12종 도트 렌더 (monsters.webp) — 잡몹 8종 64셀 · 보스 4종 128셀 ═══════════ */
  const MON_ART = {
    slime: ['m_slime', 46], bat: ['m_bat', 46], mushroom: ['m_mushroom', 48], goblin: ['m_goblin', 50],
    golem: ['m_golem', 54], skeleton: ['m_skeleton', 52], lava: ['m_lava', 52], wraith: ['m_wraith', 54],
    boss: ['b_golem_king', 132], boss_slime: ['b_king_slime', 118], boss_golem: ['b_golem_king', 132],
    boss_demon: ['b_demon', 138], boss_dragon: ['b_dragon', 146],
  };
  function drawSlime(c, x, y, s, t) {
    const hp = s.hitT > 0 ? 0.5 : 0;
    const squish = Math.sin(s.wob) * 0.045;
    const spec = MON_ART[s.kind] || (s.boss ? MON_ART.boss_golem : MON_ART.slime);
    const art = spec[0], size = spec[1];
    const groundY = y + 8;
    const bob = s.boss ? Math.sin(t * 1.6 + s.i) * 2 : 0;
    c.save(); c.globalAlpha = 1 - hp * 0.45;
    c.fillStyle = 'rgba(20,26,12,.28)'; c.beginPath(); c.ellipse(x, groundY - size * 0.04, size * 0.36, size * 0.12, 0, 0, 7); c.fill();
    if (s.boss || s.kind === 'wraith') {   // 보스·망령 오라
      c.save(); const rr = size * 0.62; const g = c.createRadialGradient(x, groundY - size * 0.45, 4, x, groundY - size * 0.45, rr);
      g.addColorStop(0, s.kind === 'wraith' ? 'rgba(170,130,255,.55)' : (s.kind === 'boss_dragon' ? 'rgba(120,200,255,.50)' : 'rgba(200,120,255,.50)')); g.addColorStop(1, 'rgba(120,60,200,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, groundY - size * 0.45, rr, 0, 7); c.fill(); c.restore();
    }
    c.translate(x, groundY - bob); c.scale(1 + squish, 1 - squish);
    if (!SP.drawMonster(c, art, 0, 2, size, 1)) { SP.drawArt(c, 'slime', 0, 0, 1); }
    if (s.stun > 0) {   // 기절 표시 (둔기·망치)
      c.save(); c.translate(0, -size * 0.98); c.font = Math.round(size * 0.3) + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('💫', Math.sin(t * 5 + s.i) * 5, Math.sin(t * 7 + s.i) * 2); c.restore();
    }
    c.restore();
    const mx = s.maxHp || 3;
    if (s.hp < mx || s.boss) {
      const n = s.boss ? 12 : Math.min(6, Math.max(1, Math.ceil(mx)));
      const w = s.boss ? 8 : 6, gap = s.boss ? 2 : 1;
      const x0 = x - (n * (w + gap)) / 2;
      const by = groundY - size - (s.boss ? 12 : 6);
      for (let i = 0; i < n; i++) { c.fillStyle = (i < Math.ceil(s.hp / mx * n)) ? '#e85555' : 'rgba(60,40,30,.45)'; c.fillRect(x0 + i * (w + gap), by, w, s.boss ? 5 : 3.5); }
      if (s.hp < mx) {
        c.save(); c.font = 'bold 10px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const hpLab = Math.ceil(s.hp) + '/' + mx; c.fillStyle = 'rgba(255,255,255,.92)'; c.strokeStyle = 'rgba(50,30,20,.85)'; c.lineWidth = 3;
        c.strokeText(hpLab, x, by - 8); c.fillText(hpLab, x, by - 8); c.restore();
      }
      if (s.boss) {
        c.save(); c.font = 'bold 12px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const lab = '👑 ' + (s.name || '보스'); const tw = c.measureText(lab).width + 16;
        c.fillStyle = 'rgba(64,26,20,.9)'; Wd.roundRect(c, x - tw / 2, by - 34, tw, 20, 8); c.fill();
        c.fillStyle = '#ffe08a'; c.fillText(lab, x, by - 23); c.restore();
      }
    }
  }
  function drawNpc(c, n, cx, cy, t, sc) {
    const sx = n.x - cx, sy = n.y - cy; const k = sc || 1;
    if (sx < -70 || sy < -110 || sx > VW() + 70 || sy > VH() + 110) return;
    const moving2 = !!n.moving;
    const bob = 0;   // v1.1.0: 서 있을 때 위아래 흔들림 제거 — 발끝이 그림자 중심에 항상 닿는다
    const dx = state.px - n.x, dy = state.py - n.y; const d = Math.hypot(dx, dy);
    let dir = n.dir || 'down';
    if (!moving2 && d < 150) { if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left'; else dir = dy > 0 ? 'down' : 'up'; }
    const ks = SP.npcScale ? SP.npcScale(n.v.id) : 1;   // v1.1.0: 어린이 4명(chloe_kid·olivia·sam·toby) = 0.78배
    SP.drawNpc(c, n.v.id, sx, sy + bob, dir, 0, { moving: moving2, phase: n.phase || 0, t, scale: k });
    if (d < 180 || n.v.cat !== 'n') {
      const label = n.v.name;
      c.font = (k < 0.9 ? 'bold 10px ' : 'bold 11px ') + 'Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText(label).width + 14; const ty = sy - 76 * k * ks + bob;   // 이름표·말풍선도 어린이 키(0.78)에 맞춰 머리 바로 위로
      c.fillStyle = 'rgba(60,38,16,.82)'; Wd.roundRect(c, sx - w / 2, ty - 9, w, 18, 8); c.fill();
      c.strokeStyle = 'rgba(233,192,136,.6)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = n.v.romance ? '#ffd9e6' : '#fff1d6'; c.fillText(label, sx, ty + 0.5);
      if (d < 90) { c.font = '15px "Apple Color Emoji","Noto Color Emoji",sans-serif'; c.fillText('💬', sx, ty - 21 + Math.sin(t * 4) * 2); }
    }
  }
  function drawParticles(c, t) {
    particles.forEach(p => {
      if (p.k === 'rain') { c.strokeStyle = 'rgba(205,230,255,.62)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 7, p.y - 22); c.stroke(); return; }
      c.save(); c.translate(p.x, p.y); c.rotate(p.r);
      if (p.k === 'snow') { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(0, 0, 2.4 * p.s, 0, 7); c.fill(); }
      else if (p.k === 'leaf') { c.fillStyle = 'rgba(238,140,66,.9)'; c.beginPath(); c.ellipse(0, 0, 6 * p.s, 3 * p.s, 0, 0, 7); c.fill(); }
      else { c.fillStyle = 'rgba(255,190,214,.92)'; c.beginPath(); c.ellipse(0, 0, 6 * p.s, 3.6 * p.s, 0, 0, 7); c.fill(); }
      c.restore();
    });
  }

  /* ═══════ HUD / HOTBAR ═══════ */
  function updateHud() {
    if (!state) return;
    const fest = festivalToday();
    const dStr = `${seasonObj().emoji} ${dateStr()}${fest ? ' ' + fest.emoji : ''}`;
    const tm = state.time;
    const tIco = tm < 420 ? '🌅 ' : tm < 1080 ? '☀️ ' : tm < 1200 ? '🌇 ' : '🌙 ';
    const tStr = tIco + fmtTime();
    const wStr = (window.AS100 && window.AS100.weatherLabel && window.AS100.weatherLabel(state)) || (state.weather === 'rain' ? '🌧️ 비' : (tm >= 1200 || tm < 390) ? '🌙 맑음' : (state.season === 3 ? '❄️ 맑음' : '☀️ 맑음'));
    const gStr = `💰 ${state.gold.toLocaleString()} G`;
    if (hudCache.d !== dStr) { $('#hud-date').textContent = dStr; hudCache.d = dStr; }
    if (hudCache.t !== tStr) { $('#hud-time').textContent = tStr; hudCache.t = tStr; }
    if (hudCache.w !== wStr) { $('#hud-weather').textContent = wStr; $('#hud-weather').classList.toggle('rain', state.weather === 'rain'); hudCache.w = wStr; }
    if (hudCache.g !== gStr) { $('#hud-gold').textContent = gStr; hudCache.g = gStr; }
    const zl = $('#zoom-lab'); if (zl) { const zt = (Wd.ZONES[state.zone] && Wd.ZONES[state.zone].interior) ? '실내' : zoomLabel(); if (hudCache.z !== zt) { zl.textContent = zt; hudCache.z = zt; } }
  }
  G.slotInfo = function () {
    if (!state) return { kind: 'empty', label: '', hint: '' };
    const e = selectedEntry();
    if (!e) return { kind: 'empty', id: null, name: '빈손', label: '빈손', hint: '' };
    if (e.k === 'tool') {
      const t = D.TOOLS.find(x => x.id === e.id); if (!t) return { kind: 'empty', id: null, name: '빈손', label: '빈손', hint: '' };
      const tier = t.id === 'rod' ? 0 : tierOf(t.id);
      const label = t.id === 'rod' ? t.name : `${TIER_NAMES[tier]} ${t.name}`;
      const hint = t.id === 'rod' ? (state.upgrades.up_rod ? t.hint + ' (개량됨)' : t.hint) : D.TIER_DESC[t.id][tier];
      return { kind: 'tool', id: t.id, name: t.name, tier, label, hint };
    }
    if (e.k === 'sword') {
      if (!state.sword) return { kind: 'sword', id: null, name: '무기', label: '무기 (비어 있음)', hint: '헌터 길드 상점 · 마사 잡화점 · 던전 드롭' };
      const sw = D.SWORDS[state.sword];
      return { kind: 'sword', id: sw.id, name: sw.name, tier: sw.tier, tierName: sw.tierName, label: `${sw.tierEmoji} ${sw.name}`, hint: `${sw.tierName} · ${sw.familyName} · ${sw.desc} · ${sw.from}` };
    }
    const id = e.id; const it = D.ITEMS[id]; if (!it) return { kind: 'empty', id: null, name: '빈손', label: '빈손', hint: '' };
    const hint = it.cat === 'seed' ? (it.tree ? `나무 씨앗 · 빈 풀밭에 심으면 ${Wd.TREE_BY_ID[it.tree].name} 묘목이 자라요` : `${D.CROPS[it.crop].season === state.season ? '지금 계절 작물' : D.SEASONS[D.CROPS[it.crop].season].name + ' 계절 작물'} · 밭에 심기`)
      : it.cat === 'sprinkler' ? '밭 타일에 설치' : (it.desc || (it.cat === 'crop' ? '수확한 작물 — 출하 상자' : '소지품'));
    return { kind: 'item', id, cat: it.cat, name: it.name, label: `${it.name} ×${state.inv[id] || 0}`, hint };
  };

  /* ═══════ v0.2.9 12칸 완전 통합 자유 핫바 — 구분선·슬롯 제약 없음 · 다시 누르면 빈손 토글 · 드래그로 칸 바꾸기 ═══════ */
  let hbDrag = null;
  function hbTapSlot(i) {
    const e = itemAtSlot(i);
    state.slot = (!e || state.slot === i) ? -1 : i;   // 이미 선택된 칸을 한 번 더 누르거나 빈 칸을 누르면 빈손(-1)
    G.buildHotbar();
  }
  function hbSwapSlots(i, j) {
    if (i === j) return;
    const bag = ensureBag(); const p = hbPage(); const a = p * D.HOTBAR_SLOTS + i, b = p * D.HOTBAR_SLOTS + j;
    const mx = Math.max(a, b); while (bag.length <= mx) bag.push(null);
    const t = bag[a]; bag[a] = bag[b]; bag[b] = t;
    while (bag.length && bag[bag.length - 1] === null) bag.pop();
    G.buildHotbar();
  }
  G.hbSwapSlots = hbSwapSlots;
  /* ═══ v1.2.0 배낭(12/24/36칸) 슬롯 규칙 — 1~5 도구 · 6 무기 · 7~36 일반 아이템/빈칸 ═══ */
  function bagZoneOf(i) { return i < 5 ? 'tool' : i === 5 ? 'weapon' : 'item'; }
  function bagEntryZone(e) { return !e ? null : e.k === 'tool' ? 'tool' : e.k === 'sword' ? 'weapon' : 'item'; }
  function bagCanSwap(a, b) {
    const bag = ensureBag(); const cap = backpackCap();
    if (a === b) return { ok: false, msg: '' };
    if (a < 0 || b < 0 || a >= cap || b >= cap) return { ok: false, msg: '🔒 잠긴 칸이에요 — 잡화점에서 배낭을 넓혀 보세요' };
    const ea = bag[a] || null, eb = bag[b] || null;
    const za = bagEntryZone(ea), zb = bagEntryZone(eb), ta = bagZoneOf(a), tb = bagZoneOf(b);
    if (za && za !== tb) return { ok: false, msg: za === 'tool' ? '⛏️ 도구는 1~5번 칸에만 둘 수 있어요' : za === 'weapon' ? '⚔️ 무기는 6번 칸에만 둘 수 있어요' : '🎒 일반 아이템은 7번 칸 이후(가방 칸)에만 둘 수 있어요' };
    if (zb && zb !== ta) return { ok: false, msg: zb === 'tool' ? '⛏️ 도구는 1~5번 칸에만 둘 수 있어요' : zb === 'weapon' ? '⚔️ 무기는 6번 칸에만 둘 수 있어요' : '🎒 일반 아이템은 7번 칸 이후(가방 칸)에만 둘 수 있어요' };
    return { ok: true };
  }
  G.bagZoneOf = bagZoneOf; G.bagEntryZone = bagEntryZone; G.bagCanSwap = bagCanSwap;
  G.bagSwapSlots = function (a, b) {
    const chk = bagCanSwap(a, b); if (!chk.ok) return chk;
    const bag = ensureBag(); while (bag.length <= Math.max(a, b)) bag.push(null);
    const t = bag[a] || null; bag[a] = bag[b] || null; bag[b] = t || null;
    G.buildHotbar(); return { ok: true };
  };
  G.bagDiscard = function (i) {
    const bag = ensureBag(); const e = bag[i]; const cap = backpackCap();
    if (i < 0 || i >= cap || !e) return { ok: false, msg: '' };
    if (e.k !== 'item') return { ok: false, msg: '⛏️ 도구·무기는 버릴 수 없어요' };
    const it = D.ITEMS[e.id] || { name: e.id, emoji: '📦' };
    delete state.inv[e.id]; bag[i] = null; G.buildHotbar(); return { ok: true, msg: `${it.emoji} ${it.name} 버리기 완료` };
  };
  G.buildHotbar = function () {
    const hb = $('#hotbar'); if (!hb || !state) return;
    const SPx = window.AS_SPRITE;
    ensureBag();
    const s = state.slot | 0;
    if (s < -1 || s >= D.HOTBAR_SLOTS) state.slot = -1;
    const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const mkSlot = (i, inner, title, extraCls) => `<button class="slot ${i === s ? 'on' : ''} ${extraCls || ''}" data-slot="${i}" title="${esc(title)}" aria-label="${esc(title)}" aria-pressed="${i === s ? 'true' : 'false'}">${inner}<small>${i + 1}</small></button>`;
    let html = '';
    for (let k = 0; k < D.HOTBAR_SLOTS; k++) {
      const e = itemAtSlot(k);
      if (e && e.k === 'tool') {
        const tl = D.TOOLS.find(x => x.id === e.id); const tier = tl.id === 'rod' ? (state.upgrades.up_rod ? 1 : 0) : tierOf(tl.id);
        const ic = SPx.toolIconHtml(tl.id, tier, 34);
        let cnt = '';
        if (tl.id === 'water') cnt = `<span class="cnt">${state.water}</span>`;
        else if (tier > 0) cnt = `<span class="tier-dot t${tier}" title="${TIER_NAMES[tier]}"></span>`;
        html += mkSlot(k, ic + cnt, `${tl.id === 'rod' ? (tier > 0 ? '개량 ' : '') + tl.name : TIER_NAMES[tier] + ' ' + tl.name}`, 'filled tool');
      } else if (e && e.k === 'sword') {
        const sw = state.sword ? D.SWORDS[state.sword] : null;
        const ic = sw ? SPx.swordIconHtml(sw.id, 34) : '';
        const badge = sw ? `<span class="tier-dot w${sw.tier}" title="${sw.tierName}"></span>` : '';
        html += mkSlot(k, ic + badge, sw ? `${sw.tierEmoji} ${sw.tierName} · ${sw.name} · ${sw.desc} · ${sw.from}` : '무기 (아직 없음) — 헌터 길드 상점 · 광산 보물상자', 'filled sword' + (sw ? ' wt' + sw.tier : ' empty'));
      } else if (e && e.k === 'item') {
        const it = D.ITEMS[e.id]; const n = state.inv[e.id] || 0;
        const pulse = hbPulse[e.id] && ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - hbPulse[e.id] < 900);
        html += mkSlot(k, SPx.itemIconHtml(e.id, 34) + `<span class="cnt">${n > 99 ? '99+' : n}</span>`, `${it.name} ×${n}`, 'filled item' + (pulse ? ' hb-pulse' : ''));
      } else {
        html += mkSlot(k, '', '빈 칸', 'item empty');
      }
    }
    const pc = hbPageCount(); const pg = hbPage();
    const pgBtn = (d, txt, dis) => `<button class="hb-pg" data-hbpg="${d}" aria-label="${d < 0 ? '이전 아이템 칸' : '다음 아이템 칸'}" ${dis ? 'hidden' : ''}>${txt}</button>`;
    hb.innerHTML = '<button class="hb-bag" id="bag-btn" aria-label="가방 (배낭)" title="가방 · 배낭 12/24/36칸">🎒<small>가방</small></button>' + pgBtn(-1, '◀', pc < 2) + html + pgBtn(1, '▶', pc < 2)
      + (pc > 1 ? `<span class="hb-page" aria-label="핫바 페이지 ${pg + 1}/${pc}">${pg + 1}/${pc}</span>` : '');
    hb.querySelectorAll('.slot').forEach(el => {
      const i = +el.dataset.slot;
      el.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button > 0) return;
        hbDrag = { i, x: ev.clientX, y: ev.clientY, moved: false };
        try { el.setPointerCapture(ev.pointerId); } catch (err) { }
      });
      el.addEventListener('pointermove', ev => {
        if (!hbDrag || hbDrag.i !== i) return;
        if (!hbDrag.moved && Math.hypot(ev.clientX - hbDrag.x, ev.clientY - hbDrag.y) > 12) { hbDrag.moved = true; el.classList.add('dragging'); }
        if (hbDrag.moved) {
          const t = document.elementFromPoint(ev.clientX, ev.clientY); const sl = t && t.closest ? t.closest('.slot') : null;
          hb.querySelectorAll('.slot.hover').forEach(x => x.classList.remove('hover'));
          if (sl && sl !== el) sl.classList.add('hover');
        }
      });
      const end = ev => {
        if (!hbDrag || hbDrag.i !== i) return;
        const d = hbDrag; hbDrag = null; el.classList.remove('dragging');
        hb.querySelectorAll('.slot.hover').forEach(x => x.classList.remove('hover'));
        if (d.moved) {
          const t = document.elementFromPoint(ev.clientX, ev.clientY); const sl = t && t.closest ? t.closest('.slot') : null;
          if (sl) hbSwapSlots(i, +sl.dataset.slot);
        } else hbTapSlot(i);
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', () => { if (hbDrag && hbDrag.i === i) { hbDrag = null; el.classList.remove('dragging'); hb.querySelectorAll('.slot.hover').forEach(x => x.classList.remove('hover')); } });
    });
    hb.querySelectorAll('.hb-pg').forEach(el => el.addEventListener('click', () => flipHbPage(+el.dataset.hbpg)));
  };
  function cycleSlot(dir) {
    const list = activeSlots(); if (!list.length) { state.slot = -1; G.buildHotbar(); return; }
    const i = list.indexOf(state.slot | 0);
    state.slot = i < 0 ? list[0] : list[(i + (dir || 1) + list.length) % list.length];
    G.buildHotbar();
  }
  G.cycleSlot = cycleSlot;

  /* ═══════ INPUT ═══════ */
  function bindInput() {
    window.addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { e.preventDefault(); UI.closeTop(); return; }
      if (screen !== 'game' || !state) return;
      if (UI.modalOpen() || UI.dlgOpen()) return;
      if (k === 'w' || k === 'arrowup') { input.up = true; e.preventDefault(); }
      else if (k === 's' || k === 'arrowdown') { input.down = true; e.preventDefault(); }
      else if (k === 'a' || k === 'arrowleft') { input.left = true; e.preventDefault(); }
      else if (k === 'd' || k === 'arrowright') { input.right = true; e.preventDefault(); }
      else if (k === ' ' || k === 'e') { e.preventDefault(); if (!e.repeat) { if (fishing.phase !== 'idle') fishTap(); else G.act(); } }
      else if (k === 'q' || k === 'tab') { e.preventDefault(); cycleSlot(1); }
      else if (k === 'm') { e.preventDefault(); UI.openMap(); }
      else if (k === 'k') { e.preventDefault(); UI.openSkills(); }
      else if (k === 'i') { e.preventDefault(); UI.openCraft(); }
      else if (k >= '1' && k <= '9') { hbTapSlot(+k - 1); }
      else if (k === '0') { hbTapSlot(9); }
      else if (k === '-') { hbTapSlot(10); }
      else if (k === '=') { hbTapSlot(11); }
      else if (k === '[' || k === ']') { e.preventDefault(); flipHbPage(k === ']' ? 1 : -1); }
      else if (k === 'z') { e.preventDefault(); G.cycleZoom(); }
    });
    window.addEventListener('keyup', e => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') input.up = false;
      else if (k === 's' || k === 'arrowdown') input.down = false;
      else if (k === 'a' || k === 'arrowleft') input.left = false;
      else if (k === 'd' || k === 'arrowright') input.right = false;
    });
    window.addEventListener('blur', () => { input.up = input.down = input.left = input.right = false; });
    // zoom: mouse wheel (desktop) / two-finger pinch (touch) on the canvas
    window.addEventListener('wheel', e => {
      if (screen !== 'game' || !state || UI.modalOpen() || UI.dlgOpen()) return;
      if (Math.abs(e.deltaY) < 4) return;
      const nowT = Date.now(); if (nowT - lastWheelT < 140) { e.preventDefault(); return; }
      lastWheelT = nowT; e.preventDefault();
      stepZoom(e.deltaY > 0 ? -1 : 1);
    }, { passive: false });
    const ptrs = new Map(); let pinch = null;
    const pdist = () => { const a = [...ptrs.values()]; return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1; };
    cv.addEventListener('pointerdown', e => {
      if (screen !== 'game') return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) pinch = { d: pdist(), z: zoomVal };
    });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2 && pinch) setZoom(pinch.z * pdist() / pinch.d, true);
    });
    const endPtr = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2 && pinch) { pinch = null; setZoom(ZOOMS[nearestZoomIdx()], true); }
    };
    cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
    // v1.0.9 — 입체 원목 십자 D패드: 포인터 4방향 직교 이동 (누른 방향 버튼 또는 패드 중심 기준 주축)
    const dpad = $('#dpad'); let jid = null, ddir = null;
    const DP_V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const setDpad = (dir) => {
      ddir = dir && DP_V[dir] ? dir : null;
      input.jx = ddir ? DP_V[ddir][0] : 0; input.jy = ddir ? DP_V[ddir][1] : 0;
      if (dpad) dpad.querySelectorAll('.dp-btn').forEach(el => el.classList.toggle('press', el.dataset.dir === ddir));
    };
    const resetJoy = () => { jid = null; setDpad(null); };
    // screen-space pointer delta → frame-local delta (undoes the 90° portrait rotation)
    const joyDelta = (e) => { const r = dpad.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); if (rotated) { const t = dx; dx = dy; dy = -t; } return [dx, dy]; };
    const dpPick = (e) => {
      const bt = e.target && e.target.closest ? e.target.closest('.dp-btn') : null;
      if (bt && bt.dataset.dir) return bt.dataset.dir;
      const d = joyDelta(e); const r = dpad.getBoundingClientRect(); const dead = Math.min(r.width, r.height) * 0.16;
      if (Math.hypot(d[0], d[1]) < dead) return null;
      return Math.abs(d[0]) > Math.abs(d[1]) ? (d[0] > 0 ? 'right' : 'left') : (d[1] > 0 ? 'down' : 'up');
    };
    dpad.addEventListener('pointerdown', e => { e.preventDefault(); jid = e.pointerId; try { dpad.setPointerCapture(jid); } catch (err) { } setDpad(dpPick(e)); });
    dpad.addEventListener('pointermove', e => { if (e.pointerId !== jid) return; e.preventDefault(); setDpad(dpPick(e)); });
    dpad.addEventListener('pointerup', e => { if (e.pointerId === jid) resetJoy(); });
    dpad.addEventListener('pointercancel', e => { if (e.pointerId === jid) resetJoy(); });
    // buttons — v1.0.9: 벚꽃 코랄 【행동】 버튼 1개만 (도구 교체 버튼은 화면에서 제거 · 핫바 터치/q·tab 키로 교체)
    const a = $('#btn-a');
    if (a) {
      a.addEventListener('pointerdown', e => { e.preventDefault(); a.classList.add('press'); if (!state || screen !== 'game') return; if (UI.modalOpen() || UI.dlgOpen()) { return; } if (fishing.phase !== 'idle') fishTap(); else if (!G.transitioning) G.act(); });
      a.addEventListener('pointerup', () => a.classList.remove('press')); a.addEventListener('pointerleave', () => a.classList.remove('press')); a.addEventListener('pointercancel', () => a.classList.remove('press'));
    }
  }

  /* ═══════ LOOP ═══════ */
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts; let dt = (ts - last) / 1000; last = ts; if (dt > 0.08) dt = 0.08; now = ts / 1000;
    if (screen === 'game' && state) { update(dt); render(now); updateHud(); }
  }

  /* ═══════ DEBUG / QA API ═══════ */
  G.debug = {
    maxSkills() { D.SKILLS.forEach(s => { state.skills[s.id] = 3300 + 500; }); save(); },
    addGold(n) { gold(n); save(); },
    addItem(id, n) { addItem(id, n || 1, { silent: true }); save(); },
    setTime(m) { state.time = m; },
    setPos(tx, ty, zone) { if (zone) { state.zone = zone; G.onZoneEnter(zone); } state.px = tx * TS + TS / 2; state.py = ty * TS + TS / 2 + 12; state.dir = 'down'; npcCache.key = ''; },
    gotoSpot(zone, spot) { state.zone = zone; G.onZoneEnter(zone); const a = Wd.ZONES[zone].spots[spot]; state.px = a[0] * TS + TS / 2; state.py = a[1] * TS + TS / 2 + 12; state.dir = 'down'; npcCache.key = ''; },
    npcs() { return npcListForZone().map(n => ({ id: n.v.id, name: n.v.name, x: n.x, y: n.y, tx: n.tx, ty: n.ty, dir: n.dir, moving: !!n.moving, phase: n.phase || 0 })); },
    nearestNpc() { const n = nearestNpc(); return n ? { id: n.v.id, name: n.v.name, keeper: !!n.keeper, d: Math.round(Math.hypot(n.x - state.px, n.y - state.py)), reach: G.npcReach(n) } : null; },   // v1.3.3 QA
    facingHotspot() { const h = facingHotspot(); return h ? { id: h.id, kind: h.kind } : null; },   // v1.3.3 QA
    slimes() { return slimes.map(s => ({ i: s.i, x: s.x, y: s.y, hp: s.hp, maxHp: s.maxHp, alive: s.alive, kind: s.kind, boss: !!s.boss, name: s.name, dmg: s.dmg, stun: s.stun || 0 })); },
    shots() { return shots.map(p => ({ x: p.x, y: p.y, sw: p.sw && p.sw.id, life: p.life })); },
    atkCd() { return atkCd; },
    setPx(px, py) { state.px = px; state.py = py; },
    giveHeart(id, pts) { state.hearts[id] = pts; save(); },
    forceWeather(w) { state.weather = w; npcCache.key = ''; },
    setWeekday(w) { state.wd = w; npcCache.key = ''; },
    setTier(tool, n) { state.tiers[tool] = Math.max(0, Math.min(4, n | 0)); if (tool === 'water') state.water = Math.min(state.water, G.waterMax()); G.buildHotbar(); },
    setSlot(i) { state.slot = Math.max(-1, Math.min(11, i | 0)); G.buildHotbar(); },
    setSword(id) { state.sword = id || null; G.buildHotbar(); },
    setSeason(s, d) { state.season = s | 0; state.day = d || 1; G.onZoneEnter(state.zone); },
    /* v0.2.7 실내 맵 디버그/QA */
    enterInterior(id) { const z = Wd.ZONES[id]; if (!z || !z.interior) return false; state.zone = id; const sp = z.spawn; state.px = sp[0] * TS + TS / 2; state.py = sp[1] * TS + TS / 2 + 6; state.dir = 'up'; npcCache.key = ''; G.onZoneEnter(id); return true; },
    hotspots() { const z = zc(); return (z && z.hotspots || []).map(h => ({ id: h.id, label: h.label, kind: h.kind, tx: h.tx, ty: h.ty, w: h.w || 1, h: h.h || 1 })); },
    view() { return G._view ? Object.assign({}, G._view) : null; },
    interiorIds() { return Wd.INTERIOR_IDS.slice(); },
    zoneObjects(zone) { const z = Wd.ZONES[zone || state.zone]; return zoneObjs(z).map(o => Object.assign({}, o)); },
    sit(id) { const z = zc(); const o = zoneObjs(z).find(o => o.id === id); return o ? G.sitOn(o) : false; },
    seatSpec(art) { return Object.assign({}, seatSpec(art)); },
    standUp() { return G.standUp(); },
    sittingInfo() { return G.sitting(); },
    zoneInfo(id) { const z = Wd.ZONES[id]; return z ? { id, name: z.name, interior: !!z.interior, w: z.w || Wd.W, h: z.h || Wd.H, pw: z.pw || Wd.W * TS, ph: z.ph || Wd.H * TS, exits: (z.exits || []).map(e => ({ tx: e.tx, ty: e.ty, to: e.to })), spawn: z.spawn, exitTo: z.exitTo } : null; },
    /* v0.2.8 자유 경작 · 나무 · 모션 QA API */
    soilKeys() { return Object.keys(state.soil); },
    plotKeyAt(tx, ty) { return plotKeyAt(tx, ty); },
    canTill(tx, ty) { return canTillAt(tx, ty); },
    treeInfo(tx, ty) { const t = treeAt(zc(), tx, ty); return t ? { sp: t.sp, stage: t.stage, key: t.key } : null; },
    treeList(zone) {
      const z = Wd.ZONES[zone || state.zone]; if (!z || z.interior) return [];
      const out = [];
      const zw = z.w || Wd.W, zh = z.h || Wd.H;
      for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) { const t = treeAt(z, x, y); if (t) out.push({ tx: x, ty: y, sp: t.sp, stage: t.stage }); }
      return out;
    },
    treeSpeciesCount(zone) { const z = Wd.ZONES[zone || state.zone]; if (!z) return {}; const c = {}; (z.trees || []).forEach(t => { c[t.sp] = (c[t.sp] || 0) + 1; }); return c; },
    treeChars(zone) { const z = Wd.ZONES[zone || state.zone]; if (!z) return []; const out = []; const zw = z.w || Wd.W, zh = z.h || Wd.H; for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) if (Wd.isTreeCh(z.tiles[y][x])) out.push([x, y, z.tiles[y][x]]); return out; },
    setTrees(o) { state.trees = o || {}; save(); },
    action() { return G.action ? Object.assign({}, G.action) : null; },
    facing() { return facingTile(); }, foot() { return footTile(); }, intChar: () => INT_CHAR,
    saveNow() { commitDaySave(); },
    walkPoses(o, dir) { return window.AS_SPRITE.playerPoses(o || state.p, dir || 'down').map(cv => cv.toDataURL()); },
    canPlantTree(tx, ty) { return canPlantTreeAt(tx, ty); },
    setAnimT(v) { animT = v; },
    canopyAlpha(tx, ty) { const t = treeAt(zc(), tx, ty); if (!t) return 1; const tr = { tx, ty, stage: t.stage, big: t.big }; return canopyOverlap(tr, state.px, state.py) ? 0.62 : 1; },
    plotRadii(tx, ty) {
      const has = (x, y) => !!state.soil['f:' + x + ',' + y];
      const N = has(tx, ty - 1), S = has(tx, ty + 1), Wt = has(tx - 1, ty), E = has(tx + 1, ty);
      const NW = has(tx - 1, ty - 1), NE = has(tx + 1, ty - 1), SW = has(tx - 1, ty + 1), SE = has(tx + 1, ty + 1);
      const rad = (a, b, d) => (a && b) ? 0 : (!a && !b ? (d ? 5 : 15) : 0);
      return [rad(N, Wt, NW), rad(N, E, NE), rad(S, E, SE), rad(S, Wt, SW)];
    },
    npcDyn() { const out = {}; npcDyn.forEach((v, k) => { out[k] = { x: Math.round(v.x), y: Math.round(v.y), moving: !!v.moving, dir: v.dir }; }); return out; },
    warpNpc(vid, tx, ty) { const d = npcDyn.get(state.zone + ':' + vid); if (d) { d.x = tx * TS + TS / 2; d.y = ty * TS + TS / 2 + 10; d.tx = d.ty = null; d.path = null; d.pi = 0; d.moving = false; d.pauseT = 999; } },
    /* v1.1.9 NPC QA — 현재 구역 NPC 의 경로·상태, 칸 막힘 여부, 강제 목표(경로) 지정 */
    npcInfo() { return npcListForZone().map(n => { const d = npcDyn.get(state.zone + ':' + n.v.id) || {}; return { id: n.v.id, x: d.x != null ? d.x : n.x, y: d.y != null ? d.y : n.y, dir: d.dir || n.dir, moving: d.moving != null ? !!d.moving : !!n.moving, tx: d.tx != null ? d.tx : (n.tx != null ? n.tx : null), ty: d.ty != null ? d.ty : (n.ty != null ? n.ty : null), path: (d.path || []).map(p => p.slice()), pi: d.pi || 0, pauseT: d.pauseT || 0, stuck: d.stuck || 0, phase: d.phase || 0 }; }); },
    npcBlocked(tx, ty, zid) { return npcTileBlocked(zid ? Wd.ZONES[zid] : zc(), tx, ty); },
    npcGoTo(vid, tx, ty, maxLen) { const d = npcDyn.get(state.zone + ':' + vid); if (!d) return null; const sx = Math.floor(d.x / TS), sy = Math.floor((d.y - 10) / TS); const path = npcPath(zc(), sx, sy, tx, ty, maxLen || 40); if (!path || !path.length) { d.path = null; d.tx = d.ty = null; d.moving = false; return null; } setNpcPath(d, path, sx, sy); d.tx = tx; d.ty = ty; d.pauseT = 0; return path; },
    npcTurns(vid) { const d = npcDyn.get(state.zone + ':' + vid); if (!d || !d.path) return null; const sx = Math.floor(d.x / TS), sy = Math.floor((d.y - 10) / TS); return npcPathTurns(d.path, sx, sy); },
    npcDirs(vid) { const d = npcDyn.get(state.zone + ':' + vid); return d && d.dirs ? d.dirs.slice() : null; },
    freezeNpcs(v) { G.freezeNpcs = !!v; },
    bagLayout() { const bag = ensureBag(); const out = []; for (let i = 0; i < backpackCap(); i++) out.push(bag[i] ? Object.assign({}, bag[i]) : null); return out; },
    backpackLv() { return state.backpackLv | 0; },
  };
  G.resetDlgCache = () => { npcCache.key = ''; };

  G.init = function () {
    cv = $('#cv'); ctx = cv.getContext('2d'); resize();
    bindInput();
    migrateLegacySave();                 // v0.2.8 이하 단일 세이브 → 1번 슬롯 자동 이전 (v0.2.9)
    UI.init();
    // load the U1 pixel-art atlas (terrain, sprites, NPC field sheets, crops) — all local & offline
    window.AS_SPRITE.loadAll().then(() => {
      Wd.invalidateTerrain();
      if (state) Wd.buildTerrain(state.zone, state.season);
      npcCache.key = '';
    });
    window.addEventListener('resize', () => Wd.invalidateTerrain());
    requestAnimationFrame(frame);
  };
  return G;
})();
