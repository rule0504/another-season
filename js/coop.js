/* ══════════ 《어나더 시즌》 coop.js — v1.3.1 GitHub Pages 실시간 멀티플레이 (스타듀밸리식 코옵) ══════════
   · v1.3.1 핫픽스: 혼자하기(🌱 새로 시작 · 📖 불러오기 · 슬롯 선택)로 시작할 때는 타이틀 「👥 친구와 멀티」의 bootCoop·?room 자동 입장이 절대 실행되지 않는다 (cancelBoot·soloIntended).
   · Supabase Realtime WebSocket(Broadcast + Presence) + REST coop_rooms(공용 월드 저장) + 자동 리더 선출(Host Migration)
   · 공유(방 전체): 날짜·시간·날씨(리더 기준) · 농장 밭/작물/물주기/스프링클러 · 야외 채집·광석·나무 자원 · 건물/설비/가축 ·
     주민 NPC 위치·동선(같은 날짜/시간 → 같은 계산) · 잠자기 전원 동의 투표 · 연애/결혼 선점(takenPartners)
   · 개인(플레이어별 독립 · coop_player_<roomCode>): 돈 · 가방·핫바·장비·도구 · 숙련도/특전 · 개인 퀘스트/일일 의뢰 · 주민 호감도
   · 멀티 전용 친구 오두막(cabin2 + in_cabin2)은 방에 들어가면 농장 길 건너 왼쪽 마당에 생긴다 (솔로에는 본채만)
   · 접속 기록(coopHistory): 방 코드·호스트 닉네임·역할·농장/날짜·마지막 접속 시각 → 「다시 접속」 / 「✕」 */
window.AS_COOP = (function () {
  const SB_URL = 'https://vctufuoqxyfdfcmusjhu.supabase.co';
  const SB_KEY = 'sb_publishable_Mf82JIVJ9HoSt39hzWr-cQ_Mmpk6Hoh';
  const REST = SB_URL + '/rest/v1/coop_rooms';
  const WS_BASE = SB_URL.replace(/^http/, 'ws') + '/realtime/v1/websocket';
  const PFX = 'another-season-coop-';
  const MAX = 4;
  const WEB_URL = 'https://rule0504.github.io/another-season/';
  const HKEY = 'another_season_coop_history_v1';
  const PIDKEY = 'another_season_coop_pid_v1';
  const PKEY = code => 'coop_player_' + code;
  const WKEY = code => 'coop_world_backup_' + code;
  const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const SHARED_KEYS = ['year', 'season', 'day', 'wd', 'weather', 'weatherSpec', 'time', 'daysPlayed', 'soil', 'sprinklers', 'trees', 'chests', 'rockGone', 'forageGone', 'slimeDead', 'farmBuild', 'well', 'houseLv', 'machines', 'animals', 'tappers', 'digs', 'monument', 'furni', 'takenPartners', 'islandUnlocked'];
  // 시간(time)은 리더가 0.6초마다 tick 으로 보내므로 변경 감지(diff)에서는 뺀다 — 나머지 공유 월드만 스냅샷/변경 비교
  const DIFF_KEYS = SHARED_KEYS.filter(k => k !== 'time');
  const PERSONAL_KEYS = ['p', 'gold', 'inv', 'weapons', 'slot', 'hbPage', 'bag', 'tiers', 'sword', 'water', 'hp', 'skills', 'dating', 'married', 'special', 'milestoneSeen', 'hearts', 'talked', 'gifted', 'bundles', 'codex', 'upgrades', 'backpackLv', 'mq', 'qchain', 'qdone', 'greeted', 'greetDone', 'resReq', 'shipped', 'flags', 'qual', 'aquarium', 'museum', 'constellations', 'quests', 'memo', 'photos', 'rings', 'ring', 'ench', 'pets', 'petHearts', 'pony', 'riding', 'baby', 'buffs', 'stamina', 'shipLog', 'mine', 'festDone', 'subStory', 'mail', 'sound', 'warmthBuffDay', 'createdAt', 'v', 'v107', 'lastSeen'];

  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let toastFn = null; const toast = (t, c) => { try { if (window.UI && UI.toast) window.UI.toast(t, c || ''); else if (toastFn) toastFn(t, c); } catch (e) { } };
  const G = () => window.G;
  const Wd = () => window.AS_WORLD;
  const SP = () => window.AS_SPRITE;

  /* ═══════ 상태 ═══════ */
  let room = null;      // 활성 방 런타임
  let bootCoop = false; // 타이틀 「👥 친구와 멀티」로 커스터마이즈 → 새 게임 뒤 coop 모달 열기
  let soloIntended = false; // v1.3.1 — 혼자하기 경로(새로 시작·불러오기·슬롯)로 들어왔을 때 ?room 자동 입장·멀티 모달을 차단
  let gameEnteredAt = 0; // v1.3.1 — 게임 진입 직후 잔여 click/pointer 가 HUD #coop-badge 에 닿아도 멀티 모달이 열리지 않게 하는 가드 시각
  let applying = false; // 원격 공유 월드 적용 중 (로컬 변경 감지 억제)
  let lastSharedJson = '';
  let modalOpen = false;
  let suppressAutoJoin = false; // 방을 나간 직후 URL ?room 자동 재입장 방지
  let tableNotice = ''; // 마지막으로 확인된 coop_rooms 안내(미생성/권한 등)
  const peers = {};     // 다른 플레이어들 { id: {x,y,rx,ry,z,d,mv,ph,act,name,preset,look,lastSeen,lastDraw} }
  let myMoving = false, myPrevPx = 0, myPrevPy = 0, myZone = '', myAnimT = 0;
  let dirtyAt = 0, lastSaveAt = 0, lastSaveErr = '', saveOkAt = 0;
  let lastHistTouch = 0;

  function isCoopOpen() { try { return !!(window.UI && UI.modalName && UI.modalName() === 'coop'); } catch (e) { return false; } }
  function isMiniApp() {
    try {
      if (typeof window !== 'undefined' && (window.__PICKLE__ || window.pickleMiniApp)) return true;
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return true;
      if (/Pickle/i.test(navigator.userAgent || '')) return true;
    } catch (e) { }
    return false;
  }
  function myPid() {
    try { let p = localStorage.getItem(PIDKEY); if (!p || p.length < 6) { p = 'p' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7); localStorage.setItem(PIDKEY, p); } return p; } catch (e) { return 'p' + Math.random().toString(36).slice(2, 9); }
  }
  function normCode(c) { return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); }
  function genCode() { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return s; }
  function dateLabel(s) {
    const SE = [{ n: '봄', e: '🌸' }, { n: '여름', e: '☀️' }, { n: '가을', e: '🍂' }, { n: '겨울', e: '❄️' }];
    const se = SE[(s.season | 0) % 4] || SE[0];
    return `${s.year || 1}년차 ${se.e} ${se.n} ${s.day || 1}일`;
  }
  function dateKey(s) { return [s.year | 0, s.season | 0, s.day | 0].join('-'); }
  function relTime(ts) {
    if (!ts) return '';
    const d = Date.now() - ts; const m = Math.floor(d / 60000);
    if (m < 1) return '방금 전'; if (m < 60) return m + '분 전'; const h = Math.floor(m / 60);
    if (h < 24) return h + '시간 전'; return Math.floor(h / 24) + '일 전';
  }
  function copyText(text) {
    const done = ok => toast(ok ? '📋 초대 링크를 복사했어요!' : '📋 복사가 막혔어요 — 링크를 길게 눌러 복사해 주세요', ok ? 'good' : '');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(() => done(true)).catch(() => done(fallbackCopy(text))); return; }
    } catch (e) { }
    done(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }

  /* ═══════ 공용 서버 접속 기록 (coopHistory) ═══════ */
  function histRead() { try { const a = JSON.parse(localStorage.getItem(HKEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.code) : []; } catch (e) { return []; } }
  function histWrite(a) { try { localStorage.setItem(HKEY, JSON.stringify(a.slice(0, 20))); } catch (e) { } }
  function histUpsert(entry) {
    const a = histRead().filter(x => x.code !== entry.code);
    a.unshift(entry); histWrite(a); lastHistTouch = Date.now();
  }
  function histGet(code) { return histRead().find(x => x.code === code) || null; }
  function histRemove(code) { histWrite(histRead().filter(x => x.code !== code)); }

  /* ═══════ Supabase REST coop_rooms ═══════ */
  function sbHeaders(extra) { return Object.assign({ apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, extra || {}); }
  function classifyTableError(status, bodyText) {
    let code = '', msg = '';
    try { const j = JSON.parse(bodyText); code = j.code || ''; msg = j.message || ''; } catch (e) { msg = String(bodyText || '').slice(0, 120); }
    if (status === 404 || code === 'PGRST205' || code === '42P01') return '방 저장 테이블 미생성 — 실시간 연결만 동작';
    if (status === 401 || status === 403 || code === '42501') return '방 저장 권한 없음 — 실시간 연결만 동작';
    return '방 저장 오류(' + status + ') — 실시간 연결만 동작';
  }
  async function restGet(code) {
    try {
      const r = await fetch(REST + '?room_code=eq.' + encodeURIComponent(code) + '&select=room_code,host_name,world_data,updated_at', { headers: sbHeaders({ Accept: 'application/json' }) });
      if (!r.ok) { const t = await r.text(); return { ok: false, tableMissing: true, msg: classifyTableError(r.status, t), row: null }; }
      const arr = await r.json();
      return { ok: true, tableMissing: false, msg: '', row: Array.isArray(arr) && arr.length ? arr[0] : null };
    } catch (e) { return { ok: false, tableMissing: false, netErr: true, msg: '네트워크 오류', row: null }; }
  }
  async function restSaveRoom() {
    const rm = room;
    if (!rm || !window.G || !G().state()) return false;
    const s = G().state();
    const world = snapshotShared();
    rm.shared = world;
    try { localStorage.setItem(WKEY(rm.code), JSON.stringify(world)); } catch (e) { }
    const body = { room_code: rm.code, host_name: rm.hostName || (s.p && s.p.name) || '농부', world_data: world, updated_at: new Date().toISOString() };
    lastSaveAt = Date.now();
    // 방을 나간 뒤 늦게 도착한 응답은 버린다 (room === null 접근 방지)
    const alive = () => room === rm;
    const setErr = (msg) => { if (!alive()) return; rm.tableOk = false; rm.tableMsg = msg; tableNotice = msg; lastSaveErr = msg; };
    try {
      let r = await fetch(REST + '?on_conflict=room_code', { method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify(body) });
      if (!r.ok && r.status !== 404) {
        // 업서트가 막히면 PATCH 로 한 번 더 시도
        const txt0 = await r.text();
        const r2 = await fetch(REST + '?room_code=eq.' + encodeURIComponent(rm.code), { method: 'PATCH', headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify({ host_name: body.host_name, world_data: world, updated_at: body.updated_at }) });
        if (r2.ok) { r = r2; }
        else {
          setErr(classifyTableError(r.status, txt0));
          try {
            const rr = await restGet(rm.code);
            if (alive() && rr.ok && !rr.tableMissing && !rr.row) {
              const r3 = await fetch(REST, { method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify(body) });
              if (r3.ok) { if (alive()) { rm.tableOk = true; rm.tableMsg = ''; } tableNotice = ''; lastSaveErr = ''; saveOkAt = Date.now(); return true; }
            }
          } catch (e2) { }
          return false;
        }
      }
      if (!r.ok) { const txt = await r.text(); setErr(classifyTableError(r.status, txt)); return false; }
      if (alive()) { rm.tableOk = true; rm.tableMsg = ''; rm.netErr = false; }
      tableNotice = ''; lastSaveErr = ''; saveOkAt = Date.now();
      return true;
    } catch (e) { lastSaveErr = '네트워크 오류'; if (alive()) rm.netErr = true; return false; }
  }
  function scheduleSaveSoon(delay) { dirtyAt = Date.now() - (2000 - (delay || 0)); }
  function markDirty() { if (!room) return; if (!dirtyAt) dirtyAt = Date.now(); }

  /* ═══════ 공유 월드 스냅샷 ═══════ */
  function clone(v) { try { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); } catch (e) { return v; } }
  function snapshotShared() {
    const s = G().state(); const w = {};
    if (!s) return w;
    SHARED_KEYS.forEach(k => { let v = s[k]; if (k === 'takenPartners' && (!v || typeof v !== 'object')) v = {}; w[k] = v === undefined || v === null ? (k === 'takenPartners' ? {} : null) : clone(v); });
    if (!w.takenPartners) w.takenPartners = {};
    return w;
  }
  function normalizeWorld(w) {
    const out = {}; SHARED_KEYS.forEach(k => { out[k] = w && w[k] !== undefined && w[k] !== null ? clone(w[k]) : (k === 'takenPartners' ? {} : (w ? clone(w[k]) : null)); });
    if (!out.takenPartners || typeof out.takenPartners !== 'object') out.takenPartners = {};
    if (!out.soil || typeof out.soil !== 'object') out.soil = {};
    if (!out.trees || typeof out.trees !== 'object') out.trees = {};
    if (!out.sprinklers || typeof out.sprinklers !== 'object') out.sprinklers = {};
    if (!out.rockGone || typeof out.rockGone !== 'object') out.rockGone = {};
    if (!out.forageGone || typeof out.forageGone !== 'object') out.forageGone = {};
    if (!out.slimeDead || typeof out.slimeDead !== 'object') out.slimeDead = {};
    if (!out.machines || typeof out.machines !== 'object') out.machines = {};
    if (!out.furni || typeof out.furni !== 'object') out.furni = {};
    if (!out.tappers || typeof out.tappers !== 'object') out.tappers = {};
    if (!out.digs || typeof out.digs !== 'object') out.digs = {};
    if (!Array.isArray(out.animals)) out.animals = [];
    if (!out.farmBuild || typeof out.farmBuild !== 'object') out.farmBuild = { barn: false, coop: false, greenhouse: false };
    return out;
  }
  function sharedJson() {
    try { const w = snapshotShared(); delete w.time; return JSON.stringify(w); } catch (e) { return ''; }
  }
  function diffShared(known, cur) {
    const d = {};
    DIFF_KEYS.forEach(k => { const a = known ? known[k] : undefined; const b = cur[k]; if (JSON.stringify(a) !== JSON.stringify(b)) d[k] = b; });
    return Object.keys(d).length ? d : null;
  }

  function applyShared(w, isFull) {
    const s = G().state(); if (!s || !w) return;
    const prevDayKey = dateKey(s);
    applying = true;
    try {
      SHARED_KEYS.forEach(k => {
        if (!(k in w)) return;
        if (k === 'takenPartners') { s.takenPartners = (w[k] && typeof w[k] === 'object') ? clone(w[k]) : (s.takenPartners || {}); return; }
        if (w[k] === null || w[k] === undefined) return;
        s[k] = clone(w[k]);
      });
      // 친구 오두막 자리(서쪽 마당)에 혹시 남아 있을 state.trees 제거
      if (s.trees && window.AS_WORLD && window.AS_WORLD.CABIN2_REGION) {
        const r = window.AS_WORLD.CABIN2_REGION;
        Object.keys(s.trees).forEach(k => { const m = /^farm:(\d+),(\d+)$/.exec(k); if (!m) return; const x = +m[1], y = +m[2]; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) delete s.trees[k]; });
      }
      // 날짜가 넘어오면(친구가 잠자기 완료) 개인 일일 기록도 초기화
      const newKey = dateKey(s);
      if (newKey !== prevDayKey) {
        s.talked = {}; s.gifted = {};
        try { if (G().waterMax) s.water = G().waterMax(); } catch (e) { }
        try { if (G().maxHp) s.hp = G().maxHp(); } catch (e) { }
        s.stamina = 100; s.flags = s.flags || {}; s.flags.revivedDay = false;
        try { toast(`🌅 ${dateLabel(s)} 아침이 밝았어요!`, 'good'); } catch (e) { }
      }
    } finally { applying = false; }
    lastSharedJson = sharedJson();
    try { if (window.AS_WORLD && window.AS_WORLD.invalidateTerrain) window.AS_WORLD.invalidateTerrain(); } catch (e) { }
    try { if (G().resetDlgCache) G().resetDlgCache(); } catch (e) { }
    if (isFull) { try { if (G().applySprinklers) { } } catch (e) { } }
  }

  /* ═══════ 개인 세이브 (서버별 분리 · coop_player_<roomCode>) ═══════ */
  function readPersonal(code) { try { const raw = JSON.parse(localStorage.getItem(PKEY(code)) || 'null'); return raw && raw.data ? raw : null; } catch (e) { return null; } }
  function applyPersonal(code) {
    const s = G().state(); if (!s) return false;
    const raw = readPersonal(code); if (!raw) return false;
    applying = true;
    try {
      PERSONAL_KEYS.forEach(k => { if (raw.data[k] !== undefined) s[k] = clone(raw.data[k]); });
      if (!s.p || typeof s.p !== 'object') s.p = { name: raw.name || '하나', farm: raw.farm || '벚꽃 농장', preset: 'm1' };
      if (!s.takenPartners || typeof s.takenPartners !== 'object') s.takenPartners = {};
      try { if (G().ensureBag) G().ensureBag(); } catch (e) { }
      try { if (G().buildHotbar) G().buildHotbar(); } catch (e) { }
    } finally { applying = false; }
    return true;
  }
  function writePersonal() {
    const s = G().state(); if (!room || !s) return false;
    const data = {}; PERSONAL_KEYS.forEach(k => { if (s[k] !== undefined) data[k] = s[k]; });
    try { localStorage.setItem(PKEY(room.code), JSON.stringify({ v: 1, code: room.code, savedAt: Date.now(), name: s.p && s.p.name, farm: s.p && s.p.farm, date: dateLabel(s), gold: s.gold || 0, data })); } catch (e) { }
    return true;
  }
  /* game.js writeSlotNow 훅 — 방에 있는 동안에는 솔로 슬롯이 아니라 coop_player_<code> 로 저장한다 */
  function persistMine(state) {
    if (!room || !state) return false;
    writePersonal();
    markDirty();
    return true;
  }

  /* ═══════ Realtime 채널 (Phoenix: Broadcast + Presence) ═══════ */
  function newRoomState(code, myJoinedAt) {
    return {
      code, myId: myPid(), myJoinedAt, name: '', hostName: '', role: 'guest',
      ws: null, topic: 'realtime:' + PFX + code, ref: 0, joined: false, connected: false, closed: false, gen: 0, retryT: null, hbT: null, lastMsg: 0, tries: 0,
      members: {}, leaderId: null, gotSnapshot: false, shared: null, votes: {}, tableOk: true, tableMsg: '', netErr: false,
      presenceSettled: false, settling: true, joinResolvers: [],
    };
  }
  function rawSend(ev, payload) {
    if (!room || !room.ws || room.ws.readyState !== 1 || !room.joined) return false;
    room.ref++;
    try { room.ws.send(JSON.stringify({ topic: room.topic, event: ev, payload, ref: String(room.ref), join_ref: '1' })); return true; } catch (e) { return false; }
  }
  function bc(event, data) { return rawSend('broadcast', { type: 'broadcast', event: String(event).slice(0, 40), payload: { p: room.myId, d: data } }); }
  function trackPresence() {
    const s = G().state();
    return rawSend('presence', { type: 'presence', event: 'track', payload: { id: room.myId, name: (s && s.p && s.p.name) || '농부', preset: (s && s.p && s.p.preset) || 'm1', farm: (s && s.p && s.p.farm) || '', joinedAt: room.myJoinedAt, hp: 100 } });
  }
  function handlePresencePut(key, meta) { if (!key || !meta) return; const ms = meta.metas || []; if (!ms.length) return; if (!room) return; room.members[key] = Object.assign({}, ms[ms.length - 1]); onPresenceChanged(); }
  function onMsg(ev) {
    if (!room) return;
    let m = null; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    room.lastMsg = Date.now();
    if (m.event === 'phx_reply') {
      const st = m.payload && m.payload.status;
      if (!room.joined && st === 'ok') {
        room.joined = true; room.connected = true; room.tries = 0; room.lastMsg = Date.now();
        (room.joinResolvers || []).splice(0).forEach(f => { try { f(true); } catch (e) { } });
        trackPresence();
        onJoined();
      } else if (!room.joined && st === 'error') { failChannel(); }
      return;
    }
    if (m.event === 'phx_error' && !room.joined) { failChannel(); return; }
    if (m.event === 'presence_state') {
      if (room) {
        room.presenceSettled = true;
        if (m.payload && typeof m.payload === 'object') Object.keys(m.payload).forEach(k => { const mt = m.payload[k]; const ms = (mt && mt.metas) || []; if (ms.length && k) room.members[k] = Object.assign({}, ms[ms.length - 1]); });
        onPresenceChanged();
      }
      return;
    }
    if (m.event === 'presence_diff') {
      const p = m.payload || {};
      if (room) {
        room.presenceSettled = true;
        Object.keys(p.leaves || {}).forEach(k => { if (!(p.joins && p.joins[k])) { delete room.members[k]; } });
        Object.keys(p.joins || {}).forEach(k => { const mt = p.joins[k]; const ms = (mt && mt.metas) || []; if (ms.length && k) room.members[k] = Object.assign({}, ms[ms.length - 1]); });
        onPresenceChanged();
      }
      return;
    }
    if (m.event === 'broadcast' && m.payload && typeof m.payload === 'object') {
      const t = String(m.payload.event || ''), wrap = m.payload.payload || {}, d = wrap.d || {};
      const from = wrap.p || '';
      if (!t || from === room.myId) return;
      onBroadcast(t, d, from);
    }
  }
  function failChannel() {
    if (!room) return;
    room.joined = false; room.connected = false;
    (room.joinResolvers || []).splice(0).forEach(f => { try { f(false); } catch (e) { } });
    scheduleReconnect();
  }
  function scheduleReconnect() {
    if (!room || room.closed || room.retryT) return;
    room.tries = Math.min(8, (room.tries || 0) + 1);
    const wait = Math.min(20000, 700 * Math.pow(1.6, room.tries)) + Math.random() * 300;
    room.retryT = setTimeout(() => { if (!room) return; room.retryT = null; if (!room.closed) connectChannel(); }, wait);
  }
  function connectChannel() {
    if (!room || room.closed) return;
    const my = ++room.gen;
    try { if (room.ws) { room.ws.onclose = null; room.ws.onerror = null; room.ws.onmessage = null; room.ws.close(); } } catch (e) { }
    room.ws = null; room.joined = false;
    let sock;
    try { sock = new WebSocket(WS_BASE + '?apikey=' + encodeURIComponent(SB_KEY) + '&vsn=1.0.0'); } catch (e) { failChannel(); return; }
    room.ws = sock;
    sock.onopen = () => {
      if (!room || my !== room.gen || room.closed) return;
      room.ref++;
      try { sock.send(JSON.stringify({ topic: room.topic, event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: room.myId } } }, ref: String(room.ref), join_ref: '1' })); } catch (e) { failChannel(); }
    };
    sock.onmessage = ev => { if (room && my === room.gen && !room.closed) onMsg(ev); };
    sock.onerror = () => { if (room && my === room.gen && !room.joined) room.connected = false; };
    sock.onclose = () => {
      if (!room || my !== room.gen || room.closed) return;
      room.joined = false; room.connected = false; scheduleReconnect();
    };
  }
  function heartbeat() {
    if (!room) return;
    clearInterval(room.hbT);
    room.hbT = setInterval(() => {
      if (!room || room.closed) return;
      if (room.joined && room.lastMsg && Date.now() - room.lastMsg > 70000) { reconnectNow(); return; }
      if (room.ws && room.ws.readyState === 1) { room.ref++; try { room.ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(room.ref) })); } catch (e) { reconnectNow(); } }
    }, 25000);
  }
  function reconnectNow() {
    if (!room || room.closed) return;
    if (room.retryT) { clearTimeout(room.retryT); room.retryT = null; }
    room.gen++; try { if (room.ws) { room.ws.onclose = null; room.ws.onerror = null; room.ws.onmessage = null; room.ws.close(); } } catch (e) { }
    room.ws = null; room.joined = false; room.tries = 0; connectChannel();
  }
  function closeChannel() {
    if (!room) return;
    room.closed = true; room.gen++;
    clearInterval(room.hbT); if (room.retryT) { clearTimeout(room.retryT); room.retryT = null; }
    try {
      if (room.ws && room.ws.readyState === 1) {
        rawSend('presence', { type: 'presence', event: 'untrack', payload: {} });
        room.ref++; room.ws.send(JSON.stringify({ topic: room.topic, event: 'phx_leave', payload: {}, ref: String(room.ref) }));
      }
    } catch (e) { }
    try { if (room.ws) { const s = room.ws; s.onclose = null; s.onerror = null; s.onmessage = null; s.close(); } } catch (e) { }
    room.ws = null; room.joined = false; room.connected = false;
  }

  /* ═══════ 방 멤버 · 동적 리더 선출 ═══════ */
  function memberList() {
    if (!room) return [];
    const map = {};
    Object.keys(room.members || {}).forEach(k => { const m = room.members[k]; if (m && m.id) map[m.id] = m; });
    const s = G().state();
    if (room.joined && !map[room.myId]) map[room.myId] = { id: room.myId, name: (s && s.p && s.p.name) || '나', preset: (s && s.p && s.p.preset) || 'm1', joinedAt: room.myJoinedAt, me: true };
    const arr = Object.values(map).map(m => Object.assign({}, m, { me: m.id === room.myId }));
    arr.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || String(a.id).localeCompare(String(b.id)));
    return arr;
  }
  function memberCount() { return Math.min(MAX, memberList().length); }
  function electLeader() {
    if (!room) return null;
    const arr = memberList(); if (!arr.length) return room.myId;
    return arr[0].id;
  }
  function isLeader() { return !!(room && room.joined && room.leaderId === room.myId); }
  function inRoom() { return !!room; }
  function refreshLeader() {
    if (!room) return;
    if (!room.presenceSettled || room.settling) return;   // presence_state 전/monotone 로딩 중에는 리더를 단정하지 않는다 (새 참가자가 방장 월드를 덮어쓰는 레이스 방지)
    const nl = electLeader(); const prev = room.leaderId;
    if (nl === prev) return;
    room.leaderId = nl;
    const s = G().state();
    if (nl === room.myId) {
      if (prev && room.joined) toast('👑 내가 방 리더가 되었어요 — 시간 진행과 서버 저장을 이어서 맡아요!', 'gold');
      if (room.joined) {
        room.shared = snapshotShared(); lastSharedJson = sharedJson();
        bc('wsnap', { shared: room.shared, hostName: (s && s.p && s.p.name) || room.hostName });
        sendTick();
        scheduleSaveSoon(400);
      }
    } else if (prev === room.myId && room.joined) {
      toast('👑 방 리더가 다른 친구에게 넘어갔어요', '');
    }
    updateBadge(); if (isCoopOpen()) renderModal();
  }
  function onPresenceChanged() {
    if (!room) return;
    refreshLeader();
    if (isLeader() && room.joined && room.gotSnapshot !== false) { /* 리더: 새 친구에게 스냅샷 전송 */ }
    if (isLeader() && room.joined) {
      // 새로 들어온 친구에게 현재 공유 월드를 즉시 보내준다 (짧게 지연 후 presence 안정화)
      setTimeout(() => { if (room && isLeader()) { const s = G().state(); if (s) { room.shared = snapshotShared(); bc('wsnap', { shared: room.shared, hostName: (s.p && s.p.name) || room.hostName }); sendTick(); } } if (isCoopOpen()) renderModal(); }, 120);
    }
    if (isCoopOpen()) renderModal();
    updateBadge();
  }
  function onJoined() {
    if (!room) return;
    const s = G().state();
    room.name = (s && s.p && s.p.name) || '농부';
    trackPresence();
    // 아직 방장 스냅샷을 기다려야 하는 참가자에게 hello 전송 (리더 확정은 presence_state 이후 refreshLeader 가 한다)
    bc('hello', { id: room.myId, name: room.name, joinedAt: room.myJoinedAt });
    updateBadge();
  }
  function waitPresence(timeoutMs) {
    if (!room) return Promise.resolve(false);
    if (room.presenceSettled) return Promise.resolve(true);
    return new Promise(resolve => { const t0 = Date.now(); const iv = setInterval(() => { if (!room || room.presenceSettled || Date.now() - t0 > (timeoutMs || 1500)) { clearInterval(iv); resolve(!!(room && room.presenceSettled)); } }, 40); });
  }

  /* ═══════ 브로드캐스트 수신 ═══════ */
  function onBroadcast(t, d, from) {
    if (t === 'hello') {
      if (isLeader()) { room.shared = snapshotShared(); bc('wsnap', { shared: room.shared, hostName: (G().state() && G().state().p.name) || room.hostName }); sendTick(); }
      return;
    }
    if (t === 'wsnap' && d && d.shared) {
      room.gotSnapshot = true;
      if (d.hostName) room.hostName = d.hostName;
      room.shared = normalizeWorld(d.shared);
      applyShared(room.shared, true);
      if (isCoopOpen()) renderModal();
      return;
    }
    if (t === 'wchg' && d && d.d) {
      // 다른 플레이어(참가자)가 바꾼 공유 키 병합 → 리더는 즉시 모두에게 wsnap + 서버 저장 예약
      applyShared(d.d, false);
      room.shared = snapshotShared(); lastSharedJson = sharedJson();
      if (isLeader()) {
        const s = G().state();
        bc('wsnap', { shared: room.shared, hostName: (s && s.p && s.p.name) || room.hostName });
        if (dirtyAt === 0) dirtyAt = Date.now();
      }
      if (isCoopOpen()) renderModal();
      return;
    }
    if (t === 'tick' && d) {
      if (!isLeader()) applyTimeTick(d);
      return;
    }
    if (t === 'pos' && d && d.id) {
      const old = peers[d.id];
      const p = Object.assign({}, d, { lastSeen: nowMs() });
      if (!old || old.z !== d.z) { p.rx = d.x; p.ry = d.y; p.zoneSince = nowMs(); } else { p.rx = old.rx; p.ry = old.ry; }
      p.lastDraw = nowMs();
      peers[d.id] = p;
      return;
    }
    if (t === 'bye' && d && d.id) { delete peers[d.id]; return; }
    if (t === 'vote' && d && d.id) {
      if (d.yes) room.votes[d.id] = { name: d.name || '', key: d.key || '' }; else delete room.votes[d.id];
      if (isLeader()) checkVotes();
      if (isCoopOpen()) renderModal();
      if (UI && UI.modalName && UI.modalName() === 'sleep' && UI.openSleepSheet) { try { UI.openSleepSheet(); } catch (e) { } }
      return;
    }
    if (t === 'sleepnow') {
      try { if (UI && UI.closeModal) UI.closeModal(); } catch (e) { }
      toast('🌙 친구가 잠자리에 들었어요 — 다음 날 아침을 기다려요…', 'good');
      return;
    }
  }
  function mergePartial(base, part) {
    const out = Object.assign({}, base || {});
    Object.keys(part || {}).forEach(k => { if (SHARED_KEYS.indexOf(k) >= 0) out[k] = clone(part[k]); });
    return normalizeWorld(out);
  }
  function applyTimeTick(d) {
    const s = G().state(); if (!s || !room) return;
    const prevDay = dateKey(s);
    if (typeof d.time === 'number' && Math.abs((s.time || 0) - d.time) > 0.05) s.time = d.time;
    if (d.day != null) s.day = d.day; if (d.season != null) s.season = d.season; if (d.year != null) s.year = d.year;
    if (d.wd != null) s.wd = d.wd; if (d.weather && s.weather !== d.weather) { s.weather = d.weather; try { G().resetDlgCache(); } catch (e) { } }
    if (d.daysPlayed != null) s.daysPlayed = d.daysPlayed;
    if (dateKey(s) !== prevDay) {
      s.talked = {}; s.gifted = {};
      try { if (G().waterMax) s.water = G().waterMax(); } catch (e) { }
      try { if (G().maxHp) s.hp = G().maxHp(); } catch (e) { }
      s.stamina = 100; s.flags = s.flags || {}; s.flags.revivedDay = false;
      toast(`🌅 ${dateLabel(s)} 아침이 밝았어요!`, 'good');
    }
  }
  function timeTickPayload() {
    const s = G().state();
    return { time: Math.round((s.time || 0) * 10) / 10, day: s.day, season: s.season, year: s.year, wd: s.wd, weather: s.weather, daysPlayed: s.daysPlayed };
  }
  function sendTick() { if (isLeader() && room && room.joined) bc('tick', timeTickPayload()); }

  /* ═══════ 잠자기 전원 동의 투표 ═══════ */
  function hasMyVote() { return !!(room && room.votes[room.myId] && room.votes[room.myId].key === dateKey(G().state())); }
  function requestSleep() {
    if (!inRoom() || !G().state()) { G().sleepNight(false); return; }
    const s = G().state(); const key = dateKey(s);
    if (hasMyVote()) {
      delete room.votes[room.myId]; bc('vote', { id: room.myId, name: s.p.name, key, yes: false });
      toast('🌙 잠자기 투표를 취소했어요', ''); refreshSleepSheet(); if (isLeader()) checkVotes(); return;
    }
    room.votes[room.myId] = { name: s.p.name, key };
    bc('vote', { id: room.myId, name: s.p.name, key, yes: true });
    toast('🌙 잠자기 투표를 했어요 — 친구들의 동의를 기다릴게요', 'good');
    refreshSleepSheet();
    if (isCoopOpen()) renderModal();
    if (isLeader()) checkVotes();
  }
  function refreshSleepSheet() { try { if (window.UI && UI.modalName && UI.modalName() === 'sleep' && UI.openSleepSheet) UI.openSleepSheet(); } catch (e) { } }
  function checkVotes() {
    if (!room || !isLeader() || !room.joined) return;
    const s = G().state(); if (!s) return;
    const key = dateKey(s);
    const ms = memberList().filter(m => m.id);
    if (!ms.length) return;
    const all = ms.every(m => room.votes[m.id] && room.votes[m.id].key === key);
    if (all) performSleep();
  }
  function performSleep() {
    if (!room) return;
    room.votes = {};
    bc('sleepnow', {});
    try { UI.closeModal(); } catch (e) { }
    G().sleepNight(false);
  }
  /* game.js sleepNight → commitDaySave 직후 훅: 리더가 잠자기로 날짜를 넘기면 새 공유 월드를 모두에게 보내고 서버에 저장 */
  function onSlept() {
    if (!room) return;
    room.votes = {};
    const s = G().state();
    room.shared = snapshotShared(); lastSharedJson = sharedJson();
    bc('wsnap', { shared: room.shared, hostName: (s && s.p && s.p.name) || room.hostName });
    sendTick();
    restSaveRoom().then(() => { if (isCoopOpen()) renderModal(); });
    if (isCoopOpen()) renderModal();
  }
  function voteSummaryHtml() {
    if (!room) return '';
    const s = G().state(); const key = dateKey(s);
    const ms = memberList();
    const voted = ms.filter(m => room.votes[m.id] && room.votes[m.id].key === key);
    const chips = ms.map(m => { const v = room.votes[m.id] && room.votes[m.id].key === key; return `<span class="coop-vote ${v ? 'yes' : ''}">${v ? '✅' : '⏳'} ${esc(m.name || '농부')}${m.me ? ' (나)' : ''}${m.id === room.leaderId ? ' 👑' : ''}</span>`; }).join('');
    return `<div class="coop-vote-box"><b>🌙 잠자리 전원 동의 투표 — ${voted.length}/${ms.length}</b><div class="coop-votes">${chips}</div><small>접속 중인 친구 모두가 「잠자리에 들기」에 동의하면 다음 날 아침으로 넘어가요.</small></div>`;
  }

  /* ═══════ 연애/결혼 선점 (takenPartners) ═══════ */
  function partnerOf(vid) {
    const s = G().state(); if (!s) return null;
    const tp = s.takenPartners || (room && room.shared && room.shared.takenPartners) || {};
    const t = tp[vid]; if (!t) return null;
    return t;
  }
  function isBlockedPartner(vid) { const t = partnerOf(vid); return !!(t && room && t.ownerId !== room.myId); }
  function claimPartner(vid, status) {
    const s = G().state(); if (!s || !vid) return;
    s.takenPartners = s.takenPartners || {};
    const ownerId = room ? room.myId : ('solo_' + (myPid() || 'me'));
    s.takenPartners[vid] = { ownerId, ownerName: (s.p && s.p.name) || '농부', status: status === 'married' ? 'married' : 'dating', at: Date.now() };
    if (room) {
      markDirty();
      bc('wchg', { d: { takenPartners: clone(s.takenPartners) } });
      room.shared = snapshotShared(); lastSharedJson = sharedJson();
      if (isLeader()) { bc('wsnap', { shared: room.shared, hostName: s.p.name }); scheduleSaveSoon(300); }
      updateBadge();
    }
  }
  function partnerLockText(vid) {
    const s = G().state(); if (!s) return '';
    const t = partnerOf(vid); if (!t || !room || t.ownerId === room.myId) return '';
    const v = window.AS_DATA && window.AS_DATA.VMAP && window.AS_DATA.VMAP[vid];
    return `이미 ${esc(t.ownerName || '다른 농부')}님과 ${t.status === 'married' ? '결혼' : '연애'}한 사이예요 🔒 — 친구로는 대화·선물을 나눌 수 있어요`;
  }

  /* ═══════ 원격 플레이어 렌더링 ═══════ */
  function peerListInZone(zoneId) {
    const out = []; const t = nowMs();
    Object.keys(peers).forEach(id => { const p = peers[id]; if (p && p.z === zoneId && (t - p.lastSeen) < 15000) out.push(p); });
    return out;
  }
  function drawPeerChip(c, text, x, y, me) {
    try {
      c.save();
      c.font = 'bold 11px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const label = String(text || '친구').slice(0, 10);
      const w = c.measureText(label).width + 18;
      const x0 = Math.round(x - w / 2), y0 = Math.round(y - 10);
      c.fillStyle = me ? 'rgba(84,46,16,.86)' : 'rgba(46,74,40,.88)';
      const rr = window.AS_WORLD && window.AS_WORLD.roundRect;
      if (rr) rr(c, x0, y0, w, 19, 9); else c.fillRect(x0, y0, w, 19);
      c.fill();
      c.strokeStyle = me ? 'rgba(255,205,140,.8)' : 'rgba(186,236,150,.85)'; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = '#fff6dc'; c.fillText(label, x, y0 + 10);
      c.restore();
    } catch (e) { }
  }
  function peerDrawables(c, add, cx, cy, t, interior, sc) {
    if (!G().state()) return;
    const list = peerListInZone(G().state().zone); if (!list.length) return;
    const k = sc || 1, now = nowMs();
    list.forEach(p => {
      // 부드러운 보간 (8Hz 위치 → 60fps)
      const dt = Math.min(0.1, Math.max(0.001, (now - (p.lastDraw || now)) / 1000)); p.lastDraw = now;
      const a = 1 - Math.exp(-dt * 12);
      p.rx += (p.x - p.rx) * a; p.ry += (p.y - p.ry) * a;
      const sx = p.rx, sy = p.ry;
      add(sy, () => {
        c.save(); c.translate(sx - cx, sy - cy);
        const moving = !!p.mv;
        const animT = p.ph != null ? p.ph : (t || 0);
        const opt = { phase: animT };
        if (p.act && p.act.t != null && p.act.t < 1) opt.action = p.act;
        try { if (SP() && SP().drawPlayer) SP().drawPlayer(c, { preset: p.preset || 'm1', look: p.look || null }, animT, moving, p.d || 'down', k, opt); } catch (e) { }
        c.restore();
        drawPeerChip(c, p.name || '친구', sx - cx, sy - cy - 86 * k, false);
      });
    });
  }

  /* ═══════ 연결 유지 루프 ═══════ */
  function sendPos() {
    if (!room || !room.joined || !G().state() || G().screen() !== 'game') return;
    const s = G().state();
    const dx = s.px - myPrevPx, dy = s.py - myPrevPy;
    const moved = Math.abs(dx) + Math.abs(dy) > 0.4;
    if (moved) myMoving = true; else if (myMoving) myMoving = false;
    myPrevPx = s.px; myPrevPy = s.py;
    if (s.zone !== myZone) { myZone = s.zone; }
    const payload = {
      id: room.myId, name: (s.p && s.p.name) || '농부', preset: (s.p && s.p.preset) || 'm1', look: (s.p && s.p.look) || null,
      x: Math.round(s.px * 10) / 10, y: Math.round(s.py * 10) / 10, z: s.zone, d: s.dir || 'down', mv: myMoving ? 1 : 0, ph: Math.round((nowMs() / 1000 % 60) * 100) / 100,
      act: G().action ? { kind: G().action.kind || 'use', t: Math.round((G().action.t || 0) * 100) / 100 } : null,
    };
    bc('pos', payload);
  }
  function tick() {
    if (!room) return;
    // 오래된 원격 플레이어 정리
    const now = nowMs();
    Object.keys(peers).forEach(id => { if (now - peers[id].lastSeen > 15000) delete peers[id]; });
    const s = G().state(); if (!s) return;
    if (isLeader()) {
      if (!applying) {
        const cur = sharedJson();
        if (cur !== lastSharedJson) {
          lastSharedJson = cur;
          room.shared = snapshotShared();
          bc('wsnap', { shared: room.shared, hostName: (s.p && s.p.name) || room.hostName });
          if (dirtyAt === 0) dirtyAt = Date.now();
        }
      }
      if (dirtyAt && (Date.now() - dirtyAt > 1400) && (Date.now() - lastSaveAt > 2600)) {
        dirtyAt = 0; restSaveRoom().then(() => { if (isCoopOpen()) renderModal(); });
      } else if (Date.now() - lastSaveAt > 15000) {
        // 시간·날짜 진행도 15초마다 공용 서버(coop_rooms)에 자동 저장
        restSaveRoom();
      }
    } else if (room.joined && !applying) {
      // 참가자의 로컬 공유 변경(밭 갈기·심기·채집 등) → 리더에게 부분 전달
      const cur = snapshotShared();
      const d = diffShared(room.shared || {}, cur);
      if (d) {
        room.shared = cur;
        lastSharedJson = sharedJson();
        bc('wchg', { d });
      }
    }
    // 접속 기록의 마지막 접속 시각·날짜 갱신 (5초마다)
    if (Date.now() - lastHistTouch > 5000) {
      lastHistTouch = Date.now();
      const h = histGet(room.code);
      if (h) { h.lastAt = Date.now(); h.farm = (s.p && s.p.farm) || h.farm || '벚꽃 농장'; h.date = dateLabel(s); histUpsert(h); }
    }
  }
  function periodicPersonalSave() { if (room && G().state()) writePersonal(); }

  /* ═══════ 방 만들기 / 입장 / 나가기 ═══════ */
  function saveMyName(name) {
    const s = G().state(); if (!s) return;
    if (name) { s.p.name = String(name).trim().slice(0, 8) || s.p.name; }
  }
  async function createRoom(name) {
    if (!G().state()) return false;
    if (isMiniApp()) { showWebGuide(); return false; }
    if (room) await leaveRoom(true);
    saveMyName(name);
    const s = G().state();
    let code = genCode();
    for (let i = 0; i < 5; i++) { const r = await restGet(code); if (r.row) code = genCode(); else break; }
    room = newRoomState(code, Date.now());
    room.role = 'host'; room.hostName = (s.p && s.p.name) || '농부';
    // 초기 공용 월드(현재 상태 기반 + takenPartners 초기화)
    const w = snapshotShared(); w.takenPartners = {};
    room.shared = normalizeWorld(w);
    applyShared(room.shared, true);
    lastSharedJson = sharedJson();
    connectChannel(); heartbeat();
    const ok = await waitJoined(8000);
    if (!ok) { room = null; updateBadge(); toast('실시간 서버에 연결하지 못했어요 — 잠시 후 다시 시도해 주세요', 'bad'); return false; }
    await waitPresence(1800);
    Wd().setCabin2(true);
    room.shared = snapshotShared(); lastSharedJson = sharedJson();
    room.settling = false; refreshLeader();
    writePersonal();   // 방장의 개인 세이브(coop_player_<code>)도 서버별로 분리 저장
    const rr = await restSaveRoom();
    if (!rr && room.tableMsg) toast('⚠️ ' + room.tableMsg, '');
    histUpsert({ code, hostName: room.hostName, role: '방장', farm: (s.p && s.p.farm) || '벚꽃 농장', date: dateLabel(s), lastAt: Date.now(), name: (s.p && s.p.name) || '' });
    room.gotSnapshot = true;
    bc('wsnap', { shared: snapshotShared(), hostName: room.hostName });
    updateBadge(); renderModal();
    toast(`🌐 새 공용 서버 #${code} 를 열었어요! 친구에게 초대 링크를 보내 주세요`, 'good');
    return true;
  }
  async function joinRoom(rawCode, opts) {
    opts = opts || {};
    const code = normCode(rawCode);
    if (code.length < 3) { toast('방 코드를 4~5자리로 입력해 주세요', 'bad'); return false; }
    if (!G().state()) return false;
    if (isMiniApp()) { showWebGuide(); return false; }
    if (room) await leaveRoom(true);
    saveMyName(opts.name);
    const prevHist = histGet(code);
    room = newRoomState(code, Date.now());
    room.role = (opts.role === 'host' || (prevHist && prevHist.role === '방장' && opts.fromHistory)) ? '방장' : '참가자';
    connectChannel(); heartbeat();
    const ok = await waitJoined(8000);
    if (!ok) { room = null; updateBadge(); toast('실시간 서버에 연결하지 못했어요 — 잠시 후 다시 시도해 주세요', 'bad'); return false; }
    await waitPresence(1800);
    // 1) 최신 공용 월드 조회 (coop_rooms)
    const rr = await restGet(code);
    if (rr.tableMissing) { room.tableOk = false; room.tableMsg = rr.msg; tableNotice = rr.msg; }
    let world = rr.row && rr.row.world_data ? rr.row.world_data : null;
    if (rr.row && rr.row.host_name) room.hostName = rr.row.host_name;
    // 2) 접속 중인 방장이 있으면 실시간 스냅샷 대기 (혼자면 바로 내가 리더 — 기다리지 않고 바로 로딩)
    for (let w = 0; w < 20 && !room.gotSnapshot && memberList().length > 1 && room.leaderId !== room.myId; w++) await sleep(100);
    let appliedAny = false;
    if (!room.gotSnapshot) {
      if (!world) { try { const bk = localStorage.getItem(WKEY(code)); if (bk) world = JSON.parse(bk); } catch (e) { } }
      if (world) {
        room.shared = normalizeWorld(world);
        applyShared(room.shared, true);
        if (rr.row) { room.tableOk = true; room.tableMsg = ''; tableNotice = ''; }
      } else {
        // 저장된 월드가 없으면(표 미생성 폴백 등) 내 현재 월드를 시작 월드로
        const w = snapshotShared(); w.takenPartners = {};
        room.shared = normalizeWorld(w);
        applyShared(room.shared, true);
      }
      lastSharedJson = sharedJson();
      appliedAny = true;
    }
    // 3) 개인 세이브(coop_player_<code>) 복원 또는 새로 시작
    const hadPersonal = applyPersonal(code);
    if (!hadPersonal) writePersonal();   // 새 서버 개인 세이브(coop_player_<code>) 즉시 생성
    // 4) 멀티 전용 친구 오두막 활성화
    Wd().setCabin2(true);
    try { if (G().buildHotbar) G().buildHotbar(); } catch (e) { }
    room.gotSnapshot = true;
    room.settling = false; refreshLeader();
    if (isLeader()) { room.shared = snapshotShared(); lastSharedJson = sharedJson(); bc('wsnap', { shared: room.shared, hostName: (G().state().p && G().state().p.name) || room.hostName }); restSaveRoom(); }
    // 5) 접속 기록
    const s = G().state();
    histUpsert({ code, hostName: room.hostName || (prevHist && prevHist.hostName) || '농부', role: opts.role === 'host' ? '방장' : (opts.fromHistory && prevHist ? prevHist.role : '참가자'), farm: (s.p && s.p.farm) || '벚꽃 농장', date: dateLabel(s), lastAt: Date.now(), name: (s.p && s.p.name) || '' });
    updateBadge(); renderModal();
    toast(`👥 #${code} 공용 서버에 접속했어요! (${hadPersonal ? '내 개인 세이브 이어서' : '새 개인 세이브로 시작'}) ${isLeader() ? '· 👑 리더' : ''}`, 'good');
    return true;
  }
  function waitJoined(timeoutMs) {
    if (!room) return Promise.resolve(false);
    if (room.joined) return Promise.resolve(true);
    return new Promise(resolve => {
      const r = room; let done = false;
      const fin = v => { if (done) return; done = true; try { const i = r.joinResolvers.indexOf(fin); if (i >= 0) r.joinResolvers.splice(i, 1); } catch (e) { } resolve(v); };
      r.joinResolvers.push(fin);
      setTimeout(() => fin(false), timeoutMs || 8000);
    });
  }
  async function leaveRoom(quiet) {
    if (!room) return;
    const r = room;
    suppressAutoJoin = true;
    try { writePersonal(); } catch (e) { }
    try { bc('bye', { id: r.myId }); } catch (e) { }
    closeChannel();
    room = null; peersClear(); modalOpen = false;
    try { Wd().setCabin2(false); } catch (e) { }
    lastSharedJson = ''; dirtyAt = 0;
    updateBadge();
    if (!quiet) {
      // 솔로 슬롯으로 복귀 (방에 있는 동안 솔로 슬롯은 건드리지 않았다)
      try {
        if (G().activeSlot != null && G().state()) {
          const i = G().activeSlot(); const has = G().slotMetas ? G().slotMetas()[i] : null;
          if (has) { G().continueSlot(i); toast('🚪 방에서 나왔어요 — 내 솔로 농장으로 돌아왔어요', ''); }
          else { G().showScreen('title'); }
        }
      } catch (e) { }
      if (UI && UI.closeModal) UI.closeModal();
    }
    setTimeout(() => { suppressAutoJoin = false; }, 1400);
  }
  function peersClear() { Object.keys(peers).forEach(k => delete peers[k]); }

  /* ═══════ 멀티플레이 모달 UI ═══════ */
  function memberRowsHtml() {
    const arr = memberList();
    return arr.map(m => `<div class="coop-mem ${m.me ? 'me' : ''}">
      <span class="cm-av">${m.id === room.leaderId ? '👑' : '🧑‍🌾'}</span>
      <b>${esc(m.name || '농부')}</b>${m.me ? '<span class="cm-tag me">나</span>' : ''}${m.id === room.leaderId ? '<span class="cm-tag lead">리더</span>' : ''}
      ${m.farm ? `<small>${esc(m.farm)}</small>` : ''}
    </div>`).join('');
  }
  function historyHtml() {
    const a = histRead();
    if (!a.length) return `<div class="coop-empty">📭 아직 접속한 공용 서버 기록이 없어요.<br>새 방을 만들거나 친구의 방 코드를 입력하면 여기에 자동으로 저장돼요.</div>`;
    return a.map(h => `<div class="coop-hist-item" data-code="${esc(h.code)}">
      <div class="chi-main">
        <b class="chi-code">#${esc(h.code)}</b>
        <span class="chi-role ${h.role === '방장' ? 'host' : ''}">${h.role === '방장' ? '👑 방장' : '🧑‍🌾 참가자'}</span>
        <span class="chi-host">호스트 ${esc(h.hostName || '농부')}</span>
      </div>
      <div class="chi-sub"><span>🏡 ${esc(h.farm || '벚꽃 농장')}</span><span>🗓 ${esc(h.date || '')}</span><span>🕒 ${relTime(h.lastAt)} 접속</span></div>
      <div class="chi-btns">
        <button class="btn-wood sm" data-rejoin="${esc(h.code)}">🔁 다시 접속</button>
        <button class="btn-parch sm" data-hdel="${esc(h.code)}" aria-label="${esc(h.code)} 기록 삭제">✕</button>
      </div>
    </div>`).join('');
  }
  function renderModal() {
    if (!window.UI || !UI._open) return;
    // 입력 중(방 코드·닉네임)에 presence/wsync 갱신이 와도 입력 포커스를 뺏지 않는다
    try { const ae = document.activeElement; if (isCoopOpen() && ae && /INPUT|TEXTAREA/.test(ae.tagName || '') && ae.closest && ae.closest('#m-body')) return; } catch (e) { }
    const s = G().state(); if (!s) return;
    modalOpen = true;
    let html = '';
    if (!room) {
      const mini = isMiniApp();
      const notice = tableNotice ? `<div class="coop-warn">⚠️ ${esc(tableNotice)}</div>` : '';
      html = `<div class="coop-modal">
        <div class="coop-lead">🌱 <b>스타듀밸리식 친구 멀티플레이</b> — 방 코드 하나로 최대 ${MAX}명이 같은 농장에서 함께 놀아요!</div>
        <div class="coop-rules">
          <span>🤝 <b>함께 공유</b>: 날짜·시간·날씨 · 농장 밭/작물 · 야외 자원(나무·광석·채집) · 건물·설비 · 주민 NPC 위치/동선 · 잠자기 전원 동의 · 연애/결혼 선점</span>
          <span>🎒 <b>각자 개인</b>: 돈(골드) · 가방·핫바·장비·도구 · 숙련도/특전 · 개인 퀘스트/일일 의뢰 · 주민 호감도 (서버별 <code>coop_player_${'<code>'}</code> 로 분리 저장)</span>
          <span>🏡 <b>친구 오두막</b>: 방에 들어가면 농장 길 건너 왼쪽 마당에 친구용 통나무 오두막(<code>in_cabin2</code>)이 생겨요 — 혼자도, 둘이서도 자유롭게 출입!</span>
        </div>
        ${mini ? `<div class="coop-warn">📱 피클 앱 안에서는 외부 실시간 서버 연결이 제한될 수 있어요. 브라우저에서 <b>${esc(WEB_URL)}</b> 로 접속하면 친구와 실시간 멀티가 돼요!</div>` : ''}
        ${notice}
        <div class="coop-grid">
          <div class="coop-box">
            <b class="cbx-t">🌐 새 공용 서버 열기 (방 만들기)</b>
            <label class="cbx-l">내 농부 닉네임</label>
            <input id="coop-name" class="coop-in" maxlength="8" value="${esc((s.p && s.p.name) || '하나')}" placeholder="하나">
            <button class="btn-wood big" id="coop-create" ${mini ? 'disabled' : ''}>🌐 방 만들기</button>
            <small>방 코드(4자리)가 자동 발급되고, 지금 농장이 공용 서버의 시작 월드가 돼요.</small>
          </div>
          <div class="coop-box">
            <b class="cbx-t">🚪 방 코드로 참여하기</b>
            <label class="cbx-l">친구의 방 코드 (예: A4K9)</label>
            <input id="coop-code" class="coop-in code" maxlength="6" placeholder="A4K9" autocapitalize="characters" autocomplete="off">
            <button class="btn-wood big alt" id="coop-join" ${mini ? 'disabled' : ''}>🚪 코드로 입장</button>
            <small>방장이 없어도 공용 서버에 저장된 월드로 한 명이 바로 이어서 시간을 진행할 수 있어요.</small>
          </div>
        </div>
        <div class="coop-hist-wrap">
          <b class="cbx-t">🕘 최근 공용 서버 기록</b>
          <div class="coop-hist" id="coop-hist">${historyHtml()}</div>
        </div>
        <div class="coop-web">🌐 웹앱 바로가기 <code>${esc(WEB_URL)}</code> · 주소 뒤에 <code>?room=방코드</code> 를 붙여도 바로 입장돼요!</div>
      </div>`;
    } else {
      const invite = WEB_URL + '?room=' + room.code;
      const ms = memberList();
      const status = room.netErr && !room.connected ? '<span class="coop-st bad">🔴 실시간 서버 재연결 중…</span>'
        : (room.tableOk ? '<span class="coop-st ok">🟢 실시간 연결 · ☁️ 공용 서버 저장 중</span>' : `<span class="coop-st warn">🟠 ${esc(room.tableMsg || '방 저장 테이블 미생성 — 실시간 연결만 동작')}</span>`);
      const saveTxt = room.tableOk ? (saveOkAt ? `💾 마지막 서버 저장 ${relTime(saveOkAt)}` : '💾 서버 저장 준비됨') : '💾 로컬 백업으로 대체 중';
      const voteKey = dateKey(s);
      const voteN = ms.filter(m => room.votes[m.id] && room.votes[m.id].key === voteKey).length;
      html = `<div class="coop-modal in-room">
        <div class="coop-roomhead">
          <div class="coop-code-big">#${esc(room.code)}</div>
          <div class="coop-roommeta">${status}<br><small>${esc(dateLabel(s))} · ${esc((s.p && s.p.farm) || '벚꽃 농장')} · ${saveTxt}</small></div>
        </div>
        <div class="coop-invite">
          <label class="cbx-l">🔗 초대 링크</label>
          <div class="coop-invite-row"><input id="coop-link" class="coop-in" readonly value="${esc(invite)}"><button class="btn-wood" id="coop-copy-link">📋 복사</button></div>
        </div>
        <div class="coop-members-box">
          <b class="cbx-t">👥 접속 중 ${ms.length}/${MAX}</b>
          <div class="coop-members" id="coop-members">${memberRowsHtml()}</div>
        </div>
        <div class="coop-vote-row">
          <span>🌙 잠자기 전원 동의 투표 <b>${voteN}/${ms.length}</b></span>
          <button class="btn-parch" id="coop-vote-btn">${hasMyVote() ? '✅ 투표 취소하기' : '🌙 잠자기 투표하기'}</button>
        </div>
        <div class="coop-note">👑 <b>${esc((ms.find(m => m.id === room.leaderId) || {}).name || '농부')}</b> 님이 리더예요 — 리더가 나가면 남은 사람이 자동으로 리더를 이어받아 시간 진행·NPC·날씨·서버 저장을 맡아요.<br>🎒 돈·가방·호감도·퀘스트는 내 개인 세이브(<code>coop_player_${esc(room.code)}</code>)에 따로 저장돼요.</div>
        <div class="coop-btns">
          ${isLeader() ? '<button class="btn-parch" id="coop-save-now">💾 지금 공용 서버에 저장</button>' : ''}
          <button class="btn-parch" id="coop-leave">🚪 방 나가기</button>
          <button class="btn-wood" id="coop-close">닫기</button>
        </div>
        ${tableNotice && room.tableOk === false ? `<div class="coop-warn">⚠️ ${esc(tableNotice)}</div>` : ''}
      </div>`;
    }
    UI._open('coop', '👥 멀티플레이 — 친구와 함께', html, { banner: false, onMount: bindModal });
  }
  function bindModal() {
    const root = document.getElementById('m-body'); if (!root) return;
    const on = (sel, fn) => { const el = root.querySelector(sel); if (el) el.onclick = fn; };
    if (!room) {
      on('#coop-create', () => { const nm = (root.querySelector('#coop-name') || {}).value || ''; createRoom(nm); });
      const codeIn = root.querySelector('#coop-code');
      if (codeIn) codeIn.oninput = () => { codeIn.value = normCode(codeIn.value); };
      on('#coop-join', () => { const c = codeIn ? codeIn.value : ''; if (normCode(c).length < 3) { toast('방 코드를 4~5자리로 입력해 주세요', 'bad'); return; } joinRoom(c, { role: 'guest' }); });
      root.querySelectorAll('[data-rejoin]').forEach(b => b.onclick = () => { joinRoom(b.dataset.rejoin, { fromHistory: true }); });
      root.querySelectorAll('[data-hdel]').forEach(b => b.onclick = () => { histRemove(b.dataset.hdel); renderModal(); toast('✕ #' + b.dataset.hdel + ' 접속 기록을 지웠어요', ''); });
    } else {
      on('#coop-copy-link', () => { const inp = root.querySelector('#coop-link'); const link = WEB_URL + '?room=' + room.code; if (inp) { inp.value = link; inp.select(); try { inp.setSelectionRange(0, 999); } catch (e) { } } copyText(link); });
      on('#coop-vote-btn', () => requestSleep());
      on('#coop-save-now', async () => { const ok = await restSaveRoom(); toast(ok ? '💾 공용 서버에 저장했어요' : '⚠️ ' + (room.tableMsg || room.saveMsg || '저장 실패'), ok ? 'good' : ''); renderModal(); });
      on('#coop-leave', () => leaveRoom(false));
      on('#coop-close', () => { modalOpen = false; UI.closeModal(); });
    }
  }
  function updateBadge() {
    const el = document.getElementById('coop-badge'); if (!el) return;
    if (room) {
      const n = memberCount();
      if (el.dataset.v !== 'room:' + n + ':' + room.code + ':' + (room.connected ? 1 : 0) + ':' + (room.tableOk ? 1 : 0)) {
        el.dataset.v = 'room:' + n + ':' + room.code + ':' + (room.connected ? 1 : 0) + ':' + (room.tableOk ? 1 : 0);
        el.innerHTML = `<span class="cb-in">👥 ${n}/${MAX} · #${esc(room.code)}${room.tableOk ? '' : ' ⚠'}${isLeader() ? ' 👑' : ''}</span><button id="coop-copy" class="cb-copy" aria-label="초대 링크 복사" title="초대 링크 복사">📋</button>`;
      }
      el.classList.add('in-room'); el.classList.toggle('as-lead', isLeader());
    } else if (el.dataset.v !== 'solo') {
      el.dataset.v = 'solo'; el.innerHTML = '<span class="cb-in">👥 멀티</span>'; el.classList.remove('in-room', 'as-lead');
    }
  }
  function showWebGuide() {
    toast('📱 피클 앱에서는 웹앱 링크로 접속해 주세요: ' + WEB_URL, '');
    renderModal();
  }

  /* ═══════ 타이틀 · 게임 시작 훅 ═══════ */
  function urlRoomCode() { try { return normCode(new URLSearchParams(location.search).get('room') || ''); } catch (e) { return ''; } }
  /* v1.3.1 — 혼자하기 경로 진입 시 호출: 타이틀 「👥 친구와 멀티」가 남긴 bootCoop 을 지우고, 이후 ?room 자동 입장·멀티 모달을 막는다 */
  function cancelBoot() { bootCoop = false; soloIntended = true; }
  function onTitleCoop() {
    if (!window.G) return;
    soloIntended = false;   // v1.3.1 — 👥 친구와 멀티 경로에서만 멀티 자동 입장/모달 허용
    const rc = urlRoomCode();
    if (G().hasSave && G().hasSave()) {
      const metas = G().slotMetas ? G().slotMetas() : [];
      let i = metas.findIndex(Boolean); if (i < 0) i = 0;
      G().continueSlot(i);
      setTimeout(() => { if (rc) { if (!room) joinRoom(rc, { role: 'guest' }); } else openModal(); }, 420);
    } else {
      bootCoop = true; if (UI && UI._openCustomNew) UI._openCustomNew();
    }
  }
  function onNewGameStarted() {
    gameEnteredAt = Date.now();
    // v1.3.1 — 혼자하기 경로(soloIntended) 또는 👥 친구와 멀티 경로(bootCoop)가 아니면 아무것도 하지 않는다
    if (soloIntended || !bootCoop) { bootCoop = false; return; }
    bootCoop = false;
    setTimeout(() => {
      const rc = urlRoomCode();
      if (rc) joinRoom(rc, { role: 'guest' }); else openModal();
    }, 420);
  }
  function onContinueStarted() {
    gameEnteredAt = Date.now();
    if (suppressAutoJoin || soloIntended) return;
    const rc = urlRoomCode(); if (rc && !room) setTimeout(() => joinRoom(rc, { role: 'guest' }), 420);
  }
  function openModal() {
    if (!G().state()) return;
    renderModal();
  }
  function onModalClosedExternally() { if (UI && UI.modalName && UI.modalName() !== 'coop') modalOpen = false; }

  /* ═══════ 초기화 ═══════ */
  function init() {
    // 게임 시작 훅 (v100.js 래핑 이후)
    if (window.G) {
      const _ng = G().newGame, _cs = G().continueSlot;
      G().newGame = function () { const r = _ng.apply(G(), arguments); setTimeout(onNewGameStarted, 60); return r; };
      G().continueSlot = function () { const r = _cs.apply(G(), arguments); setTimeout(onContinueStarted, 60); return r; };
    }
    // HUD 뱃지 클릭 (초대 링크 복사 버튼 포함)
    document.addEventListener('click', e => {
      const t = e.target && e.target.closest ? e.target : null; if (!t) return;
      if (t.closest('#coop-copy')) { e.preventDefault(); e.stopPropagation(); if (room) copyText(WEB_URL + '?room=' + room.code); return; }
      if (t.closest('#coop-badge')) { e.preventDefault(); if (Date.now() - gameEnteredAt < 600) return; if (!G().paused() || room || (UI && UI.modalName() === 'coop')) openModal(); return; }
    });
    // 모달이 다른 모달로 바뀌면 modalOpen 정리
    setInterval(() => { if (modalOpen && window.UI && UI.modalName && UI.modalName() !== 'coop') modalOpen = false; }, 400);
    setInterval(tick, 250);
    setInterval(sendPos, 130);
    setInterval(() => { if (room && isLeader() && room.joined && !G().paused()) sendTick(); }, 600);
    setInterval(periodicPersonalSave, 8000);
    setInterval(updateBadge, 1200);
    // URL ?room= 안내 (타이틀 버튼 문구)
    const rc = urlRoomCode();
    if (rc) { const b = document.getElementById('btn-coop'); if (b) b.textContent = `👥 방 #${rc} 로 바로 입장`; }
    window.addEventListener('beforeunload', () => { if (room) { try { writePersonal(); bc('bye', { id: room.myId }); } catch (e) { } } });
    updateBadge();
  }

  /* ═══════ 디버그/QA API ═══════ */
  const debug = {
    state() {
      return {
        inRoom: !!room, code: room ? room.code : null, myId: room ? room.myId : null, joined: room ? room.joined : false, connected: room ? room.connected : false,
        leaderId: room ? room.leaderId : null, isLeader: isLeader(), hostName: room ? room.hostName : '', role: room ? room.role : null,
        tableOk: room ? room.tableOk : null, tableMsg: room ? room.tableMsg : tableNotice, saveOkAt, lastSaveErr,
        members: memberList().map(m => ({ id: m.id, name: m.name, joinedAt: m.joinedAt, leader: room && m.id === room.leaderId, me: m.me })),
        peers: Object.keys(peers).map(id => Object.assign({}, peers[id])), votes: room ? clone(room.votes) : {}, gotSnapshot: room ? room.gotSnapshot : false,
        history: histRead(), personalKey: room ? PKEY(room.code) : null, personalSaved: room ? !!readPersonal(room.code) : false,
      };
    },
    history: histRead, histRemove, createRoom, joinRoom, leaveRoom, openModal, requestSleep, claimPartner, partnerOf, isBlockedPartner,
    tableGet: restGet, snapshotShared, applyShared, applyPersonal, writePersonal, readPersonal,
    urlRoomCode, isMiniApp, copyText, renderModal,
    bootFlags() { return { bootCoop, soloIntended, gameEnteredAt }; },
    roomShared() { return room ? clone(room.shared) : null; },
    setTableNotice(t) { tableNotice = t || ''; },
  };

  return {
    init, openModal, createRoom, joinRoom, leaveRoom, onTitleCoop, onNewGameStarted, onContinueStarted, cancelBoot,
    inRoom, isLeader, isGuest: () => !!room && !isLeader(), holdTime: () => !!room && !isLeader(),
    isBlockedPartner, partnerOf, claimPartner, partnerLockText, requestSleep, hasMyVote, voteSummaryHtml, checkVotes,
    persistMine, onSlept, peerDrawables, updateBadge, renderModal, debug,
    tableNotice: () => tableNotice,
  };
})();

document.addEventListener('DOMContentLoaded', () => { setTimeout(() => { try { window.AS_COOP && window.AS_COOP.init(); } catch (e) { console.warn('[coop] init', e); } }, 0); });
