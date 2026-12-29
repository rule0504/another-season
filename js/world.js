/* ══════════ 《어나더 시즌》 world.js — 7 zones, pixel terrain, buildings, props, trees (v0.2.9 대확장 6구역) ══════════ */
window.AS_WORLD = (function () {
  const TS = 48, W = 28, H = 18;      // 내부(실내) 기본 크기 · 야외 구역은 각자 z.w · z.h 를 가진다
  const WALK = new Set(['g', 'm', 'p', 'c', 's', 'd', 'o', 'e']);   // 'e' = 실내 출구 매트
  /* v0.2.7 — 야외 건물 id → 실내 존 id (문 앞에서 【행동】 시 실내로 입장) */
  const B_IN = {
    farmhouse: 'in_farmhouse', cabin2: 'in_cabin2', barn: 'in_barn', greenhouse: 'in_greenhouse', observatory: 'in_observatory',
    brewery: 'in_brewery', morgana: 'in_alchemist', library: 'in_library', townhall: 'in_townhall', sanctuary: 'in_sanctuary',
    sh_general: 'in_general', sh_bakery: 'in_bakery', sh_flower: 'in_flower', sh_smith: 'in_smith',
    sh_furniture: 'in_furniture', sh_teahouse: 'in_teahouse', lighthouse: 'in_lighthouse', inn: 'in_inn', fishshop: 'in_fishshop',
  };
  /* ── buildings (v0.2.9 정면 탑다운 ortho front — 문이 b.ix/b.iy 와 직교 정렬) ──
     v1.1.3: 구역 생성(plantForest) 시점에 건물 렌더 영역이 필요해 상수·함수를 위로 올렸다 (함수 선언은 호이스팅, 상수는 TDZ 주의) */
  const BLD_DOOR_X = {
    farmhouse: 0.30, cabin2: 0.31, smith: 0.64, general: 0.47, inn: 0.52, barn: 0.46, greenhouse: 0.46, observatory: 0.48, brewery: 0.53,
    teahouse: 0.53, hut: 0.47, library: 0.48, townhall: 0.50, sanctuary: 0.49, bakery: 0.47, flower: 0.54, furniture: 0.53,
    lighthouse: 0.52, fishshop: 0.54,
  };
  const BLD_MAXH = { lighthouse: 336, observatory: 264, townhall: 248, sanctuary: 240, library: 236, inn: 232, barn: 232, brewery: 232 };
  /* ═══ v1.3.2 — 별빛 언덕 북쪽 절벽 광산 동굴 입구 (시안 cozy_v132_north_cliff_ingame_preview.png) ═══
     · 절벽 'r' 밴드(15..27, 1..4) 가운데에 16비트 동굴 입구 아트(나무 기둥·랜턴·어두운 동굴 아치·광산 레일)를 얹는다
     · prop('mine_entrance', 18, 1, {w:6, h:4}) → 그리기 중심 (18+3)×48 = 1008px · 바닥 (1+4)×48+5 = 245px
     · 별도 에셋 assets/art/mine_entrance.webp + window.AS_MANIFEST.mineEntrance = [x, y, w, h] */
  const MINE_GATE = { tx: 18, ty: 1, w: 6, h: 4 };
  /* v1.1.3 — 건물 비겹침 보장 구역: 실제 렌더 rect(지붕 꼭대기~바닥)에서 좌우 ±1.5타일 · 아래(문 앞) +2타일 */
  const BLD_MARGIN_X = 1.5 * TS, BLD_MARGIN_FRONT = 2 * TS;
  function buildingKeepoutPx(b) {
    const rc = buildingRect(b); if (!rc) return null;
    return { x0: rc.x - BLD_MARGIN_X, x1: rc.x + rc.w + BLD_MARGIN_X, y0: rc.y, y1: rc.bottom + BLD_MARGIN_FRONT };
  }
  /* 나무 1그루의 실제 그리기 bbox(128×144 셀 · 밑둥 앵커 64,142) */
  function treeBBoxPx(tr) {
    const cx = tr.tx * TS + TS / 2, bottom = tr.ty * TS + TS + 8;
    return { x0: cx - 64, x1: cx + 64, y0: bottom - 142, y1: bottom + 2 };
  }

  /* ═══ v0.2.8 나무 8종 — 타일 문자 → 종 ═══
     t 참나무 · M 단풍나무 · T 소나무 · b 벚꽃나무 · Y 해변 야자수 · a 사과나무 · P 복숭아나무 · S 별빛 신목 */
  const TREE_SPECIES = {
    t: { id: 'oak',     name: '층진 린덴',   seed: 'acorn',      art: 'oak',     big: false },
    M: { id: 'maple',   name: '수양버들',   seed: 'maple_key',  art: 'maple',   big: false },
    T: { id: 'pine',    name: '측백나무',   seed: 'pinecone',   art: 'pine',    big: false },
    b: { id: 'blossom', name: '벚꽃나무',   seed: 'cherry_pit', art: 'blossom', big: false },
    Y: { id: 'palm',    name: '열대 야자',  seed: 'coconut',    art: 'palm',    big: false },
    a: { id: 'apple',   name: '사과 과수',  seed: 'apple_seed', art: 'apple',   big: false },
    P: { id: 'peach',   name: '복숭아 과수', seed: 'peach_pit',  art: 'peach',   big: false },
    B: { id: 'birch',   name: '은백 자작',  seed: 'acorn',      art: 'birch',   big: false },
    S: { id: 'star',    name: '별빛 신목',   seed: 'starseed',   art: 'star',    big: true },
  };
  const TREE_BY_ID = {}, TREE_CH_BY_ID = {};
  Object.keys(TREE_SPECIES).forEach(ch => { TREE_BY_ID[TREE_SPECIES[ch].id] = TREE_SPECIES[ch]; TREE_CH_BY_ID[TREE_SPECIES[ch].id] = ch; });
  const isTreeCh = (ch) => !!TREE_SPECIES[ch];

  function h2(x, y, s) { let n = (x + 1) * 374761393 + (y + 1) * 668265263 + (s || 0) * 144665 + 97; n = (n ^ (n >> 13)) * 1274126177; n = n ^ (n >> 16); return ((n >>> 0) % 100000) / 100000; }
  function gnew(w, h) { return Array.from({ length: h || H }, () => Array(w || W).fill('g')); }
  function R(g, x0, y0, x1, y1, ch) { const gw = g[0].length, gh = g.length; for (let y = Math.max(0, y0); y <= Math.min(gh - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(gw - 1, x1); x++) g[y][x] = ch; }
  function Hl(g, y, x0, x1, ch) { R(g, x0, y, x1, y, ch); }
  function Vl(g, x, y0, y1, ch) { R(g, x, y0, x, y1, ch); }
  function border(g, ch) { const gw = g[0].length, gh = g.length; R(g, 0, 0, gw - 1, 0, ch); R(g, 0, gh - 1, gw - 1, gh - 1, ch); R(g, 0, 0, 0, gh - 1, ch); R(g, gw - 1, 0, gw - 1, gh - 1, ch); }
  /* 유기적(타원) 물웅덩이 — 타일 칸을 타원 방정식으로 채운다 */
  function ellipse(g, cx, cy, rx, ry, ch) {
    const gw = g[0].length, gh = g.length;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.02) g[y][x] = ch;
    }
  }
  function bld(id, name, kind, x, y, w, h, door, style, extra) {
    return Object.assign({ id, name, kind, x, y, w, h, door: [x + door, y + h - 1], ix: x + door, iy: y + h, style, emblem: '🏠' }, extra || {});
  }
  function prop(type, tx, ty, extra) { return Object.assign({ type, tx, ty }, extra || {}); }

  /* ═══ ZONE BUILDERS (v0.2.9 대확장 · 완성 지도 배치) — 바닥·물·길·건물만 정의하고, 나무는 아래 plantForest()가 자연 숲으로 심는다 ═══ */
  function zFarm() {
    /* ═══ v1.0.1 「야생 농장 v8」 (시안 cozy_flat2d_starter_farm_u1_v8.png) ═══
       · 북동: 우리 집 + 출하함, 집 주변 울타리 0개, 시원한 앞마당
       · 서쪽 중앙: 무너진 옛 온실 폐허 (복원 전 폐허 스프라이트 → 복원 후 온실 입장)
       · 남서: 청록 호수 + 나무 부두
       · 3방향 길: 북(별빛 언덕) · 동(마을 광장) · 남(벚꽃 항구·해변) + 나무 이정표 */
    const W2 = 64, H2 = 48; const g = gnew(W2, H2); border(g, 'G');
    // 북쪽 길 (x=42..43) → 별빛 언덕
    R(g, 42, 0, 43, 11, 'p');
    // 북동쪽 우리 집 + 앞마당 (울타리 없음)
    R(g, 41, 8, 57, 14, 'm');
    R(g, 42, 8, 47, 11, 'p');                       // 현관(46,8) 앞 마당 길
    // 동서 대로 (y=12..13): 남쪽 큰길 ↔ 앞마당 ↔ 동쪽 마을 광장 출구(63,12/13)
    R(g, 32, 12, 63, 13, 'p');
    // 남쪽 큰길 (x=32..33) → 벚꽃 항구·해변 출구(32,47/33,47)
    R(g, 32, 13, 33, 47, 'p');
    // 서쪽 온실 폐허 앞길 (8,25) → 구불구불 남쪽 큰길 합류
    R(g, 8, 25, 16, 25, 'p'); R(g, 15, 25, 16, 30, 'p'); Hl(g, 30, 16, 32, 'p');
    // 남서쪽 청록 호수 + 나무 부두
    ellipse(g, 14, 37, 7.4, 4.8, 'm'); ellipse(g, 14, 37, 5.8, 3.4, 'w');
    R(g, 13, 40, 15, 43, 'd');                      // 부두 데크 (물 위)
    Hl(g, 44, 12, 33, 'p'); Hl(g, 43, 14, 15, 'p'); // 부두 → 동쪽 남쪽 큰길
    // 중앙·남동쪽 자유 경작 들꽃 벌판
    R(g, 18, 15, 47, 30, 'm'); R(g, 20, 31, 58, 46, 'm'); R(g, 48, 15, 60, 30, 'm');
    // 가장자리 잔디
    R(g, 1, 1, 4, 15, 'g'); R(g, 1, 28, 4, 46, 'g'); R(g, 59, 31, 62, 46, 'g'); R(g, 46, 1, 62, 3, 'g'); R(g, 1, 1, 40, 3, 'g');
    return {
      id: 'farm', name: '내 농장', w: W2, h: H2, tiles: g,
      buildings: [bld('farmhouse', '우리 집', 'house', 44, 4, 7, 4, 2, 'farmhouse', { emblem: '🏡' })],   // v1.0.6 — 새 외형(좌측 문)에 맞춰 폭 6→7타일(44~50), 문 타일(46,7)은 그대로
      props: [
        prop('bin', 48, 10), prop('pmail', 47, 9), prop('lamp', 43, 9), prop('lamp', 48, 11),
        prop('flowerbed', 41, 9), prop('flowerbed', 49, 10), prop('bench', 52, 14),
        prop('signpost', 41, 11, { label: '↑ 별빛 언덕' }), prop('signpost', 60, 11, { label: '→ 마을 광장 · 과수원' }),
        prop('signpost', 34, 45, { label: '↓ 벚꽃 항구 · 해변' }), prop('signpost', 40, 11, { label: '🔨 건설 의뢰' }),
        prop('lantern', 9, 24), prop('lantern', 17, 29),
      ],
      spots: { yard: [46, 9], field: [26, 22], pond: [14, 33], blossom: [24, 20], gate: [60, 12], house: [46, 8], grove: [10, 31], meadow: [36, 17], dock: [14, 43], ruin: [8, 25], well: [42, 15] },
      exits: [
        { tx: 42, ty: 0, to: ['hill', 22, 28] }, { tx: 43, ty: 0, to: ['hill', 23, 28] },
        { tx: 63, ty: 12, to: ['square', 1, 14] }, { tx: 63, ty: 13, to: ['square', 1, 15] },
        { tx: 32, ty: 47, to: ['harbor', 19, 1] }, { tx: 33, ty: 47, to: ['harbor', 20, 1] },
      ],
      forages: [['flower', 24, 29], ['herb', 44, 26], ['berry', 10, 41], ['flower', 52, 38], ['mushroom', 40, 30], ['apple', 54, 36]],
      entry: [60, 12],
    };
  }

  function zOrchard() {
    const W2 = 40, H2 = 28; const g = gnew(W2, H2); border(g, 'G');
    R(g, 0, 0, 12, 0, 'b'); R(g, 30, 0, 39, 0, 'a'); R(g, 0, 1, 0, 12, 'a'); R(g, 39, 1, 39, 6, 't');
    // 길: 북쪽 입구(21/22,0) → 대로 y=5
    R(g, 21, 0, 22, 5, 'p'); Hl(g, 5, 6, 37, 'p');
    // 축사 앞길 (문 10,10) · 온실 앞길 (문 28,10)
    Vl(g, 10, 10, 11, 'p'); Hl(g, 11, 8, 20, 'p'); Vl(g, 8, 5, 11, 'p');
    Vl(g, 28, 10, 12, 'p'); Hl(g, 12, 20, 36, 'p'); Vl(g, 36, 5, 12, 'p');
    // 동쪽 출구 → 마을 광장 (39,12),(39,13)
    R(g, 37, 12, 39, 13, 'p');
    // 목장 (울타리 안 들꽃 잔디)
    R(g, 14, 15, 29, 25, 'f'); R(g, 15, 16, 28, 24, 'm'); g[15][21] = 'm'; g[25][21] = 'm';
    // 연못·개울
    ellipse(g, 34, 20, 4.2, 3.4, 'm'); ellipse(g, 34, 20, 2.6, 1.9, 'w');
    R(g, 6, 18, 12, 21, 'm');
    return {
      id: 'orchard', name: '과수원·목장', w: W2, h: H2, tiles: g,
      buildings: [
        bld('barn', '축사', 'flavor', 8, 6, 5, 4, 2, 'barn', { emblem: '🐄' }),
        bld('greenhouse', '온실', 'flavor', 27, 6, 4, 4, 1, 'greenhouse', { emblem: '🌿', ix: 28, iy: 10 }),
      ],
      props: [prop('beehive', 15, 12), prop('beehive', 16, 12), prop('beehive', 15, 13), prop('scarecrow', 13, 13),
        prop('sheep', 17, 18), prop('sheep', 25, 18), prop('sheep', 21, 21), prop('cow', 18, 22), prop('cow', 25, 22),
        prop('chicken', 16, 17), prop('chicken', 26, 17), prop('chicken', 22, 17),
        prop('lamp', 12, 5), prop('lamp', 24, 5), prop('crate', 6, 13), prop('barrel', 7, 13), prop('flowerbed', 19, 5), prop('sign', 20, 4)],
      spots: { barn_front: [10, 11], orchard: [5, 20], pasture_gate: [21, 14], beehive: [16, 11], greenhouse: [28, 11], meadow: [21, 20], creek: [34, 17], exit_hill: [38, 12], silo: [14, 11] },
      exits: [
        { tx: 21, ty: 0, to: ['farm', 32, 46] }, { tx: 22, ty: 0, to: ['farm', 33, 46] },
        { tx: 39, ty: 12, to: ['square', 1, 21] }, { tx: 39, ty: 13, to: ['square', 1, 22] },
      ],
      forages: [['apple', 5, 15], ['apple', 8, 24], ['flower', 18, 13], ['berry', 31, 25], ['honey', 14, 12], ['mushroom', 35, 17]],
      entry: [21, 2],
    };
  }

  function zHill() {
    const W2 = 42, H2 = 30; const g = gnew(W2, H2); border(g, 'G');
    R(g, 0, 0, 41, 0, 'T'); R(g, 0, 1, 2, 12, 'T'); R(g, 38, 1, 41, 4, 'T');
    /* v1.3.2 — 북쪽 산등성이 바위 절벽 (x 15..27, y 1..4) 가운데(18..23)에 광산 동굴 입구 아트(MINE_GATE)를 얹는다.
       기존 서남쪽 광산 입구(투명 워프 7,18 → in_mine_lobby)는 없애고, 동굴 입구 앞 (20,5)·(21,5) 가 출입 타일이다.
       (시안 cozy_v132_north_cliff_ingame_preview.png · 배치도 cozy_v132_hill_map_moved.png) */
    R(g, 15, 1, 27, 4, 'r');
    // 길: 대로 y=10 (서→동), 남쪽 → 마을 광장 (18/19,29), 남쪽 → 내 농장 (22/23,29), 동쪽 → 상점가 (41,18/19)
    Hl(g, 10, 2, 40, 'p'); R(g, 18, 11, 19, 29, 'p'); Hl(g, 18, 18, 41, 'p'); R(g, 40, 18, 41, 19, 'p');
    R(g, 22, 11, 23, 29, 'p');                     // v1.0.1 내 농장(북쪽 길) ↔ 별빛 언덕
    // v1.3.2 — 북쪽 절벽 광산 동굴 입구 앞 출입로: 출입 타일 (20,5)·(21,5) → 대로 y=10
    R(g, 20, 5, 21, 10, 'p');
    // 건물 앞길
    Vl(g, 11, 8, 10, 'p'); Vl(g, 28, 9, 10, 'p'); Vl(g, 34, 16, 18, 'p');
    // 서남쪽 야외 채석장: 바위 테두리 + 채석장 웅덩이
    R(g, 2, 17, 15, 28, 'r'); R(g, 3, 18, 14, 27, 'o');
    // 별빛 온천 (동남쪽 온천 연못)
    ellipse(g, 32, 23, 5.4, 3.8, 'm'); ellipse(g, 32, 23, 3.4, 2.2, 'w');
    // 풀밭/들꽃 잔디
    R(g, 20, 12, 24, 15, 'm'); R(g, 28, 12, 38, 16, 'm'); R(g, 22, 20, 26, 26, 'm'); R(g, 3, 11, 15, 15, 'm');
    /* v1.3.2 — 서남쪽 야외 채석장 연결 길. 잔디(m)·채석장(o·r) 뒤에 그어야 덮이지 않는다.
       · x=7 세로 길: 대로(10행) ↔ 채석장 안 다리 (11..24행)
       · y=18 가로 길: x=7 ↔ 중앙 대로 x=18 (x=8..14 는 채석장 위 물가 길, 15 는 바위 테두리를 지난다) */
    Vl(g, 7, 10, 24, 'p');
    Hl(g, 18, 7, 17, 'p');
    /* v1.3.2 — NPC 가 서거나 산책·길찾기로 밟으면 안 되는 '물가·다리 위' 칸 (채석장 18..24행 × 3..15열 안의 길 타일).
       사용자 제보: 물 타일 위/다리 아래 물가에 펠릭스 등 NPC 가 서 있던 문제 */
    const npcNoGo = {};
    for (let y = 18; y <= 24; y++) for (let x = 3; x <= 15; x++) if (g[y][x] === 'p') npcNoGo[x + ',' + y] = 1;
    return {
      id: 'hill', name: '별빛 언덕 & 광산', w: W2, h: H2, tiles: g,
      buildings: [
        bld('observatory', '별빛 천문대', 'flavor', 9, 4, 5, 4, 2, 'observatory', { emblem: '🔭' }),
        bld('brewery', '양조장', 'cook', 26, 5, 5, 4, 2, 'brewery', { emblem: '🍷', cookCat: 'wine' }),
        bld('morgana', '모르가나의 오두막', 'flavor', 33, 12, 4, 4, 1, 'hut', { emblem: '🧪' }),
      ],
      props: [prop('barrel', 25, 8), prop('barrel', 31, 9), prop('crate', 31, 8), prop('lamp', 15, 10), prop('lamp', 24, 10),
        prop('bench', 36, 16), prop('lantern', 27, 21), prop('lantern', 37, 21), prop('sign', 30, 9), prop('flowerbed', 15, 9),
        prop('stall', 4, 14),
        prop('mine_entrance', 18, 1, { w: 6, h: 4 }),   // v1.3.2 — 북쪽 절벽 광산 동굴 입구 아트 (18..23, 1..4)
        prop('chest', 4, 25, { cid: 0, deep: false }), prop('chest', 12, 26, { cid: 1, deep: true })],
      rocks: [[5, 21], [6, 22], [9, 21], [10, 22], [11, 21], [4, 23], [5, 25], [9, 25], [10, 24], [11, 26], [4, 26], [8, 26],
        [8, 20, 'ore'], [12, 22, 'ore'], [13, 24, 'star']],
      slimes: [[6, 24], [8, 23], [10, 26]],
      /* v1.3.2 — 광산 입구가 북쪽 절벽(18..23, 1..4)으로 옮겨가며 mine_mouth=[20,8] · mine_inside=[21,6] 는 동굴 입구 앞 출입로.
         서남쪽 야외 채석장은 물가·다리 위(npcNoGo)에 NPC 가 서지 않는다 */
      spots: { observatory_front: [11, 9], brewery_front: [28, 10], hut_front: [34, 17], mine_mouth: [20, 8], mine_inside: [21, 6], hillside: [23, 14], lookout: [39, 10], guild_front: [4, 15], spring: [32, 19], vineyard: [25, 14] },
      exits: [
        { tx: 18, ty: 29, to: ['square', 20, 1] }, { tx: 19, ty: 29, to: ['square', 21, 1] },
        { tx: 41, ty: 18, to: ['shops', 38, 1] }, { tx: 41, ty: 19, to: ['shops', 39, 1] },
        { tx: 20, ty: 5, to: ['in_mine_lobby', 6, 10] }, { tx: 21, ty: 5, to: ['in_mine_lobby', 6, 10] },
        { tx: 22, ty: 29, to: ['farm', 42, 1] }, { tx: 23, ty: 29, to: ['farm', 43, 1] },
      ],
      npcNoGo: npcNoGo,
      forages: [['herb', 22, 12], ['mushroom', 30, 14], ['lavender', 30, 25], ['berry', 36, 15], ['flower', 37, 14], ['berry', 3, 12]],
      entry: [40, 18],
    };
  }

  function zSquare() {
    const W2 = 40, H2 = 28; const g = gnew(W2, H2); border(g, 'b');
    /* ═══ v1.1.3 — 북쪽 세 건물을 한 줄로 세우지 않고 깊이를 1~3칸씩 어긋나게:
       도서관(문 6,11 — 광장 가장 앞) · 마을 회관(문 14,8 — 3칸 뒤로 물러선 북쪽 언덕) · 벚꽃 성소(문 30,10 — 중간 깊이) ═══ */
    R(g, 0, 0, 39, 0, 'b'); R(g, 0, 1, 1, 12, 't'); R(g, 0, 24, 1, 27, 't'); R(g, 0, 27, 12, 27, 'b'); R(g, 28, 27, 39, 27, 'b');
    R(g, 38, 0, 39, 12, 't'); R(g, 38, 18, 39, 27, 't');
    // 중앙 광장 (돌 포장) + 길
    R(g, 10, 12, 29, 21, 'c');
    R(g, 0, 14, 9, 15, 'p'); R(g, 0, 21, 9, 22, 'p');            // 서쪽: 내 농장(위) · 과수원(아래)
    R(g, 30, 14, 39, 15, 'c');                                  // 동쪽: 상점가
    R(g, 19, 22, 20, 27, 'c');                                  // 남쪽: 항구
    R(g, 20, 0, 21, 4, 'p'); Vl(g, 20, 5, 12, 'c');             // 북쪽: 별빛 언덕
    // 건물 앞길 — 회관(14, 8→11) · 도서관(6, 11→12 → 광장) · 성소(30, 10→12)
    Vl(g, 14, 8, 11, 'c'); Vl(g, 6, 11, 11, 'c'); R(g, 6, 12, 10, 12, 'c'); Vl(g, 30, 10, 12, 'c');
    // 벚꽃 잔디밭 (서쪽 사쿠라 정원 · 성소 동쪽 공원 · 도서관/성소 앞 들꽃 · 회관 옆 숲 입구)
    R(g, 1, 16, 8, 20, 'm'); R(g, 31, 17, 37, 24, 'm'); R(g, 2, 8, 4, 13, 'm'); R(g, 22, 4, 25, 11, 'm'); R(g, 34, 4, 37, 12, 'm');
    g[14][0] = 'p'; g[15][0] = 'p'; g[21][0] = 'p'; g[22][0] = 'p'; g[14][39] = 'c'; g[15][39] = 'c';
    return {
      id: 'square', name: '마을 광장', w: W2, h: H2, tiles: g,
      buildings: [
        bld('library', '세레나 도서관', 'codex', 4, 7, 5, 4, 2, 'library', { emblem: '📚' }),
        bld('townhall', '마을 회관', 'calendar', 12, 4, 6, 4, 2, 'townhall', { emblem: '🏛️' }),
        bld('sanctuary', '벚꽃 성소', 'bundle', 28, 5, 5, 5, 2, 'sanctuary', { emblem: '🌸' }),
      ],
      props: [prop('fountain', 19, 15, { w: 2, h: 2 }), prop('bench', 14, 19), prop('bench', 25, 19), prop('stall', 26, 18),
        prop('lamp', 11, 13), prop('lamp', 28, 13), prop('lamp', 12, 20), prop('lamp', 27, 20), prop('flowerbed', 11, 12), prop('flowerbed', 28, 12),
        prop('pmail', 12, 10), prop('sign', 18, 23), prop('flowerbed', 22, 19), prop('lamp', 13, 9), prop('flowerbed', 5, 13),
        /* v1.2.0 — 광장 북서쪽(회관 앞길과 분수대 사이) 16비트 원목 주민 의뢰 게시판 (2×1칸 충돌 · 시안 cozy_v120_quest_board_preview.png) */
        prop('questboard', 16, 13, { w: 2, h: 1 })],
      spots: { hall_front: [14, 10], fountain: [19, 13], plaza_e: [26, 14], library_front: [8, 12], sanctuary: [30, 12], bench: [14, 20], sakura: [4, 18], market: [26, 20], gate_s: [19, 24], eastgate: [37, 15], plaza_w: [12, 14] },
      exits: [
        { tx: 0, ty: 14, to: ['farm', 62, 12] }, { tx: 0, ty: 15, to: ['farm', 62, 13] },
        { tx: 0, ty: 21, to: ['orchard', 38, 12] }, { tx: 0, ty: 22, to: ['orchard', 38, 13] },
        { tx: 39, ty: 14, to: ['shops', 1, 14] }, { tx: 39, ty: 15, to: ['shops', 1, 15] },
        { tx: 19, ty: 27, to: ['harbor', 19, 1] }, { tx: 20, ty: 27, to: ['harbor', 20, 1] },
        { tx: 20, ty: 0, to: ['hill', 18, 28] }, { tx: 21, ty: 0, to: ['hill', 19, 28] },
      ],
      forages: [['flower', 3, 17], ['blossom', 5, 24], ['flower', 35, 22], ['herb', 36, 8], ['blossom', 2, 10]],
      entry: [37, 15],
    };
  }

  function zShops() {
    const W2 = 44, H2 = 28; const g = gnew(W2, H2); border(g, 'G');
    /* ═══ v1.1.3 — 확정 시안(cozy_v113_shops_no_overlap_preview.png):
       6채 일렬 배치를 버리고 돌길 위 3채(잡화점·베이커리·꽃집, y 1칸씩 어긋남) + 돌길 아래 3채(대장간·가구공방·티하우스, 지그재그) ═══
       · 돌길(돌 포장) y 12~17 — 서쪽(0,14/15) ↔ 마을 광장 · 북쪽 길 x 38~39 → 별빛 언덕 · 남쪽 길 x 30~31 → 벚꽃 항구 */
    R(g, 0, 12, 42, 17, 'c');
    R(g, 38, 0, 39, 11, 'p'); R(g, 30, 18, 31, 27, 'p');
    // 아래쪽 상점 앞 디딤길 (문 12,22 · 25,22 · 35,22 → 돌길 17행)
    R(g, 5, 10, 5, 11, 'p'); R(g, 32, 10, 32, 11, 'p');            // 위쪽 상점 두 곳: 문 앞(10행) → 돌길(12행) 디딤길
    Vl(g, 12, 18, 22, 'p'); Vl(g, 25, 18, 23, 'p'); Vl(g, 35, 18, 22, 'p');
    // 티하우스 노천 테라스 (울타리 앞 23행 · 남쪽 길과 이어짐)
    R(g, 32, 23, 38, 23, 'p');
    // 들꽃 잔디 정원 — 상점 사이 . 남쪽 공원 . 동쪽 입구
    R(g, 1, 8, 2, 11, 'm'); R(g, 11, 7, 13, 11, 'm'); R(g, 24, 7, 26, 11, 'm');
    R(g, 1, 18, 6, 25, 'm'); R(g, 17, 18, 19, 24, 'm'); R(g, 40, 18, 42, 25, 'm'); R(g, 1, 26, 42, 26, 'm');
    // 앞마당 울타리 (문 앞은 열어 둠) — 잡화점(문 5,12) · 꽃집(문 32,12)
    [[2, 10], [3, 10], [4, 10], [6, 10], [7, 10], [8, 10], [29, 10], [30, 10], [31, 10], [33, 10], [34, 10], [35, 10]].forEach(p => g[p[1]][p[0]] = 'f');
    // 대장간(문 12,22) · 가구공방(문 25,22) · 티하우스(문 35,22) 앞마당 울타리 (22행)
    [[8, 22], [9, 22], [10, 22], [11, 22], [13, 22], [14, 22], [15, 22],
     [22, 23], [23, 23], [24, 23], [26, 23], [27, 23], [28, 23],
     [32, 22], [33, 22], [34, 22], [36, 22], [37, 22], [38, 22]].forEach(p => g[p[1]][p[0]] = 'f');
    return {
      id: 'shops', name: '상점가', w: W2, h: H2, tiles: g,
      buildings: [
        bld('sh_general', '마사 잡화점', 'shop', 4, 6, 4, 4, 1, 'general', { emblem: '🛍️', shop: 'general' }),      // 문 (5,10) → 디딤길 (5,10~11)
        bld('sh_bakery', '한스 베이커리', 'shop', 17, 8, 4, 4, 1, 'bakery', { emblem: '🍞', shop: 'bakery' }),       // 문 (18,12) — 돌길에 1칸 앞으로
        bld('sh_flower', '로즈의 꽃집', 'shop', 31, 6, 4, 4, 1, 'flower', { emblem: '💐', shop: 'flower' }),         // 문 (32,10) → 디딤길 (32,10~11)
        bld('sh_smith', '브리아나 대장간', 'shop', 11, 18, 4, 4, 1, 'smith', { emblem: '⚒️', shop: 'smith' }),        // 문 (12,22)
        bld('sh_furniture', '빈센트 가구공방', 'flavor', 24, 19, 4, 4, 1, 'furniture', { emblem: '🪑' }),            // 문 (25,23) — 1칸 뒤로 (지그재그)
        bld('sh_teahouse', '이사벨 티하우스', 'shop', 34, 18, 4, 4, 1, 'teahouse', { emblem: '🫖', shop: 'teahouse' }), // 문 (35,22)
      ],
      props: [
        // 거리 남쪽 노점 마차 · 벤치 · 가로등
        prop('stall', 6, 16), prop('stall', 12, 16), prop('stall', 25, 16),
        prop('bench', 15, 17), prop('lamp', 18, 17), prop('lamp', 40, 17),
        // 돌길 위 가장자리 가로등 · 꽃상자 (상점 사이사이)
        prop('lamp', 1, 11), prop('lamp', 10, 11), prop('flowerbed', 14, 11), prop('lamp', 22, 11), prop('flowerbed', 24, 11), prop('lamp', 36, 11),
        // 대장간 앞 모루 대신 놓인 자재 상자·나무통
        prop('crate', 9, 23), prop('barrel', 10, 23), prop('barrel', 15, 23),
        // 가구공방 앞 원목 상자
        prop('crate', 27, 24), prop('crate', 28, 24),
        // 티하우스 테라스 (파라솔 찻상 · 벤치)
        prop('parasol', 33, 24), prop('parasol', 37, 24), prop('bench', 38, 24),
        // 우체통 · 표지판
        prop('pmail', 36, 12), prop('sign', 27, 14),
        /* v1.2.0 — 마사 잡화점 앞 달력판 (【행동】 → 축제·생일 달력) */
        prop('calendar', 4, 11),
        prop('signpost', 1, 13, { label: '🛍️ 상점가' }),
      ],
      spots: { shop_front: [5, 13], bakery: [18, 15], flower: [32, 13], smith: [12, 25], furniture: [25, 26], teahouse: [35, 25], stall: [8, 17], street: [20, 14], cafe_terrace: [37, 23], north_path: [38, 4], south_path: [30, 24], cart: [30, 17] },
      exits: [
        { tx: 0, ty: 14, to: ['square', 38, 14] }, { tx: 0, ty: 15, to: ['square', 38, 15] },
        { tx: 38, ty: 0, to: ['hill', 40, 18] }, { tx: 39, ty: 0, to: ['hill', 40, 19] },
        { tx: 30, ty: 27, to: ['harbor', 30, 1] }, { tx: 31, ty: 27, to: ['harbor', 31, 1] },
      ],
      forages: [['flower', 2, 22], ['flower', 39, 22], ['herb', 41, 8], ['berry', 20, 23]],
      entry: [1, 14],
    };
  }

  function zHarbor() {
    const W2 = 46, H2 = 28; const g = gnew(W2, H2); border(g, 'G');
    /* ═══ v1.1.3 — 확정 시안(cozy_v113_harbor_layout_preview.png):
       · 벚꽃 등대(4..6, 17..21 · 문 5,22): 왼쪽 바다로 내민 곶 끝 — 바다를 비추는 자리
       · 달빛 여관(9..13, 5..8 · 문 11,9): 북서쪽 넉넉한 풀밭 마당 — 울타리·가로등·꽃상자·벤치
       · 피터의 낚시점(30..33, 12..15 · 문 31,16): 동쪽 부두 옆 해변가
       · 잔디→모래 경계 sandTop[x] 곡선(만입 해안선) · 가운데 부두(24..27, 17..24)는 바다로 ═══ */
    // 1) 들꽃 잔디 패치 — 먼저 칠하고 모래가 덮어 곡선 경계로 자연스럽게 잘리게 한다
    R(g, 0, 2, 6, 8, 'm'); R(g, 15, 2, 19, 8, 'm'); R(g, 3, 11, 25, 14, 'm'); R(g, 34, 2, 45, 7, 'm');
    // 2) 잔디→모래 경계(첫 모래 행 sandTop[x]) · 해안선(첫 물 행 shY[x]) — 구간별 값으로 매끄러운 곡선
    const stB = [[0, 10], [3, 11], [6, 12], [11, 13], [17, 14], [21, 13], [24, 12], [25, 11], [34, 12], [37, 13], [40, 14]];
    const sandTop = []; for (let i = 0; i < stB.length; i++) { const x0 = stB[i][0], x1 = i + 1 < stB.length ? stB[i + 1][0] : W2; for (let x = x0; x < x1; x++) sandTop[x] = stB[i][1]; }
    const shB = [[0, 19], [2, 23], [3, 24], [4, 25], [8, 24], [9, 22], [10, 20], [11, 19], [13, 20], [15, 19], [17, 18], [19, 19], [20, 18], [22, 19], [23, 20], [24, 19], [25, 18], [28, 20], [30, 20], [31, 21], [33, 20], [34, 19], [36, 20], [38, 21], [41, 20], [43, 19]];
    const shY = []; for (let i = 0; i < shB.length; i++) { const x0 = shB[i][0], x1 = i + 1 < shB.length ? shB[i + 1][0] : W2; for (let x = x0; x < x1; x++) shY[x] = shB[i][1]; }
    for (let x = 0; x < W2; x++) {
      for (let y = sandTop[x]; y < shY[x]; y++) g[y][x] = 's';
      for (let y = shY[x]; y < H2; y++) g[y][x] = 'w';
    }
    // 3) 길: 해안 대로(9~10행, x 3~35) · 북쪽 입구(마을 광장 19/20 · 상점가 30/31) · 부두로 내려가는 길(26~27, 11~16행)
    R(g, 3, 9, 35, 10, 'p');
    R(g, 19, 0, 20, 8, 'p'); R(g, 30, 0, 31, 8, 'p');
    R(g, 26, 11, 27, 16, 'p');
    // 4) 부두 데크 — T자 플랫폼(24~27, 17~19) + 잔교(25~27, 20~24). 끝 (27,23) 은 보물섬 배 출항 자리
    R(g, 24, 17, 27, 19, 'd'); R(g, 25, 20, 27, 24, 'd');
    // 5) 등대 곶 울타리·정원 (등대 문 5,22 앞은 열어 둠)
    // (v1.1.3 1차 검수 후 곶 끝 울타리 제거 — 모래 위 초록 타일 조각이 떠 보여서 꽃상자·등불만 둔다)
    // 6) 여관 마당 좌우 울타리 (문 11,9 은 대로에 바로 면함)
    [[7, 5], [7, 6], [7, 7], [15, 5], [15, 6], [15, 7]].forEach(p => g[p[1]][p[0]] = 'f');
    return {
      id: 'harbor', name: '벚꽃 항구·해변', w: W2, h: H2, tiles: g,
      buildings: [
        bld('lighthouse', '벚꽃 등대', 'flavor', 4, 17, 3, 5, 1, 'lighthouse', { emblem: '🗼', ix: 5, iy: 22 }),
        bld('inn', '달빛 여관', 'flavor', 9, 5, 5, 4, 2, 'inn', { emblem: '🏨' }),
        bld('fishshop', '피터의 낚시점', 'shop', 30, 12, 4, 4, 1, 'fishshop', { emblem: '🎣', shop: 'general', shopTab: 'tool' }),
      ],
      props: [
        // 여관 마당: 가로등 · 꽃상자 · 벤치
        prop('lamp', 7, 8), prop('lamp', 15, 8), prop('flowerbed', 8, 8), prop('flowerbed', 14, 8), prop('bench', 17, 8),
        // 등대 곶: 꽃상자 · 등불
        prop('flowerbed', 3, 20), prop('flowerbed', 7, 20), prop('lantern', 2, 20),
        // 낚시점 앞: 상자 · 나무통 · 꽃상자
        prop('crate', 29, 12), prop('flowerbed', 29, 14), prop('barrel', 34, 13), prop('barrel', 34, 14),
        // 해변 파라솔 · 벤치
        prop('parasol', 7, 13), prop('parasol', 12, 15), prop('parasol', 20, 16), prop('parasol', 36, 15), prop('parasol', 41, 16),
        prop('bench', 5, 12), prop('bench', 16, 12),
        // 부두 입구 등불 · 보트 2척 (물 위)
        prop('lantern', 23, 17), prop('lantern', 28, 17), prop('boat', 28, 21), prop('boat', 31, 22),
        // 이정표
        prop('signpost', 18, 8, { label: '⛵ 벚꽃 항구' }),
      ],
      spots: { lighthouse_front: [3, 21], inn_front: [11, 11], fishshop_front: [31, 18], pier_mid: [26, 21], pier_end: [27, 24], shore: [16, 15], beach_east: [8, 15], beach_west: [21, 15], harbor_mouth: [20, 4], steps: [30, 4], pier_start: [26, 17] },
      exits: [
        { tx: 19, ty: 0, to: ['square', 19, 26] }, { tx: 20, ty: 0, to: ['square', 20, 26] },
        { tx: 30, ty: 0, to: ['shops', 30, 26] }, { tx: 31, ty: 0, to: ['shops', 31, 26] },
      ],
      forages: [['flower', 2, 12], ['herb', 35, 13], ['blossom', 13, 11], ['flower', 18, 16], ['berry', 6, 12], ['mushroom', 38, 18]],
      entry: [19, 10],
    };
  }

  /* ═══ v0.2.8 — 자연 숲 배치 (가로수 격자 탈피) ═══
     1) 먼저 모든 구역의 옛 나무 타일을 바닥(경계는 'G' 봉인 잔디)으로 정리한다.
     2) 구역별 숲 규칙(FOREST_SPEC)으로 시드 기반 불규칙 군락 + 가장자리 숲 띠 + 흩어진 나무를 심는다.
        · 출입구·건물 문 앞·스팟·채집물·바위·통나무·소품 주변은 절대 막지 않는다.
        · 나무를 하나 심을 때마다 BFS 연결성 검사 — 스팟·출입구·건물 문이 막히면 그 나무는 되돌린다.
     3) 나무 밑바닥 타일 종류(treeBase)를 기억해 지형 렌더링에 쓴다 (모래 위 야자수 등). */
  const BFS_NEI = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function clearTrees(z) {
    const g = z.tiles, zw = z.w || W, zh = z.h || H;
    for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) {
      if (!isTreeCh(g[y][x])) continue;
      if (x === 0 || y === 0 || x === zw - 1 || y === zh - 1) { g[y][x] = 'G'; continue; }
      const cnt = {};
      BFS_NEI.forEach(d => { const ny = y + d[1], nx = x + d[0]; if (ny < 0 || nx < 0 || ny >= zh || nx >= zw) return; const c = g[ny][nx]; if (isTreeCh(c)) return; cnt[c] = (cnt[c] || 0) + 1; });
      let base = 'g', best = 1;
      for (const c in cnt) if (cnt[c] > best) { best = cnt[c]; base = c; }
      if (base === 't' || base === 'T' || base === 'b' || base === 'a') base = 'g';
      g[y][x] = base;
    }
  }

  function rng(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const FOREST_SPEC = {
    farm: {
      seed: 1107, ground: ['g', 'm', 'G'],
      // v1.0.1 — 집 앞마당·온실 폐허 터·축사/닭장 터·호수/부두 주변만 비우고, 중앙·서쪽·남서·남동 끝자리까지 고른 밀도로 야생 숲
      // v1.3.0 — 북서쪽 길 건너 왼쪽 마당([30,1,42,12])은 멀티 전용 친구 오두막(cabin2) 자리 · 사방 숲을 비워 둔다
      keep: [[40, 0, 63, 15], [30, 1, 42, 12], [5, 18, 17, 26], [14, 25, 17, 30], [17, 29, 33, 31], [48, 15, 61, 20], [6, 32, 22, 42], [11, 43, 34, 45], [38, 11, 44, 15]],
      weights: [['t', 26], ['M', 14], ['b', 22], ['a', 6], ['P', 6], ['B', 14], ['T', 12]],
      edgeP: 0.80, groves: 40, scatter: 36, special: [[20, 20, 'S'], [38, 24, 'S']],
    },
    orchard: {
      seed: 2203, ground: ['g', 'm', 'G'],
      keep: [[7, 4, 37, 13], [13, 14, 30, 26], [31, 17, 38, 25], [1, 13, 13, 25]],
      weights: [['a', 34], ['P', 26], ['t', 10], ['M', 8], ['b', 8], ['B', 10], ['S', 4]],
      edgeP: 0.55, groves: 7, scatter: 26, special: [[10, 16, 'S'], [5, 15, 'a'], [7, 20, 'P']],
      orchardZone: [2, 15, 12, 26],
    },
    hill: {
      seed: 3301, ground: ['g', 'm', 'G'],
      keep: [[2, 9, 41, 11], [5, 3, 15, 10], [24, 3, 33, 10], [31, 11, 38, 16], [16, 10, 21, 29], [20, 17, 41, 28], [2, 12, 15, 29]],
      weights: [['T', 38], ['M', 20], ['t', 14], ['b', 8], ['a', 5], ['B', 10], ['S', 5]],
      edgeP: 0.64, groves: 8, scatter: 6, special: [[30, 13, 'S'], [21, 12, 'S'], [37, 22, 'T']],
    },
    square: {
      /* v1.1.3 — 어긋난 세 건물(도서관 4..8,7..10 · 회관 12..17,4..7 · 성소 28..32,5..9)의 렌더 keepout + 광장·길을 비우고
         건물 뒤·사이·남쪽 사쿠라 정원·동쪽 공원·가장자리에 벚꽃나무 숲을 풍성하게 */
      seed: 4409, ground: ['g', 'm', 'G'],
      keep: [[1, 6, 11, 13], [9, 2, 19, 11], [25, 5, 35, 12], [10, 12, 29, 21], [19, 22, 20, 27], [20, 0, 21, 11],
        [0, 14, 9, 15], [0, 21, 9, 22], [30, 14, 39, 15]],
      weights: [['b', 52], ['t', 14], ['M', 12], ['T', 6], ['P', 6], ['B', 10]],
      edgeP: 0.52, groves: 6, scatter: 5, special: [[23, 5, 'b'], [23, 8, 'b'], [6, 3, 'b']],
    },
    shops: {
      /* v1.1.3 — 돌길 위 3채(잡화점 4..7 · 베이커리 17..20 · 꽃집 31..34) + 돌길 아래 3채(대장간 11..14 · 가구공방 24..27 · 티하우스 34..37)
         keepout(±1.5타일, 문 앞 +2타일)를 비우고 건물 사이 정원·남쪽 공원·위쪽 숲 띠에 나무를 심는다 */
      seed: 5507, ground: ['g', 'm', 'G'],
      keep: [[1, 6, 10, 12], [14, 8, 23, 15], [27, 5, 36, 12], [7, 17, 16, 24], [20, 18, 29, 25], [30, 17, 39, 24],
        [37, 0, 40, 11], [29, 18, 32, 27], [0, 12, 43, 17]],
      weights: [['b', 30], ['t', 24], ['M', 18], ['a', 8], ['T', 10], ['B', 8]],
      edgeP: 0.6, groves: 5, scatter: 4, special: [[12, 9, 'b'], [25, 8, 'b']],
    },
    harbor: {
      /* v1.1.3 — 여관 마당(6..16,3..10) · 낚시점 해변(26..35,11..18) · 등대 곶(2..8,15..24) · 대로·길·부두를 비우고
         모래사장(ground 's')에는 야자수, 북쪽·동쪽 풀밭에는 벚꽃나무 */
      seed: 6601, ground: ['g', 'm', 's', 'G'],
      keep: [[6, 3, 16, 10], [26, 11, 35, 18], [2, 15, 8, 24], [3, 9, 35, 10], [19, 0, 20, 8], [30, 0, 31, 8], [26, 11, 27, 16], [24, 17, 27, 24]],
      weights: [['Y', 44], ['b', 22], ['T', 10], ['t', 10], ['M', 8], ['a', 2], ['B', 4]],
      edgeP: 0.5, groves: 5, scatter: 10,
      special: [[4, 5, 'b'], [18, 5, 'b'], [36, 5, 'b'], [40, 9, 'b'], [5, 13, 'Y'], [12, 17, 'Y'], [22, 17, 'Y'], [39, 17, 'Y'], [43, 17, 'Y']],
    },
  };
  const CHOPS_AT = { farm: [[15, 30], [53, 24]], orchard: [[5, 22], [34, 16], [24, 12]], hill: [[9, 12], [24, 14], [36, 22]] };

  /* v1.0.1 — 내 농장 야생 분산 배치: 이끼 바위·광맥·쓰러진 통나무·베리 덤불·풀숲·돌멩이·잡초를
     앞마당·터·길·물가만 빼고 끝자리까지 고르게 흩뿌린다(시드 고정). */
  function scatterFarmWild(z) {
    const g = z.tiles, ZW = z.w, ZH = z.h, rand = rng('farmwild:101');
    const reserved = [[40, 0, 63, 15], [30, 1, 42, 12], [5, 18, 17, 26], [14, 25, 17, 30], [17, 29, 33, 31], [48, 15, 61, 20], [6, 32, 22, 42], [11, 43, 34, 45], [38, 11, 44, 15]];
    const inRes = (x, y) => reserved.some(r => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]);
    const nearEdge = (x, y) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = (g[y + dy] || [])[x + dx]; if (c === 'p' || c === 'w' || c === 'd' || c === 'G') return true; }
      return false;
    };
    const taken = new Set(); const tk = (x, y) => taken.has(x + ',' + y);
    z.deco = []; z.rocks = z.rocks || []; const chops = CHOPS_AT.farm;
    for (let y = 1; y < ZH - 1; y++) for (let x = 1; x < ZW - 1; x++) {
      const c = g[y][x]; if (c !== 'g' && c !== 'm') continue;
      if (inRes(x, y) || nearEdge(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => tk(x + d[0], y + d[1]))) continue;
      const r = rand();
      if (r < 0.022) { z.rocks.push([x, y, rand() < 0.22 ? 'ore' : 'rock']); taken.add(x + ',' + y); }
      else if (r < 0.050) { chops.push([x, y, 'log']); taken.add(x + ',' + y); }
      else if (r < 0.090) { z.deco.push([x, y, 'berrybush']); taken.add(x + ',' + y); }
      else if (r < 0.140) { z.deco.push([x, y, rand() < 0.45 ? 'bush' : 'bush_' + (1 + Math.floor(rand() * 3))]); taken.add(x + ',' + y); }
      else if (r < 0.240) { z.deco.push([x, y, 'weed']); taken.add(x + ',' + y); }
      else if (r < 0.320) { z.deco.push([x, y, 'stone']); taken.add(x + ',' + y); }
    }
  }

  function targetsOf(z) {
    const out = [];
    for (const s in z.spots) out.push(z.spots[s]);
    z.exits.forEach(e => out.push([e.tx, e.ty]));
    z.buildings.forEach(b => out.push([b.ix, b.iy]));
    return out;
  }
  function walkCell(z, x, y) {
    const zw = z.w || W, zh = z.h || H;
    if (x < 0 || y < 0 || x >= zw || y >= zh) return false;
    const ch = z.tiles[y][x];
    if (!WALK.has(ch)) return false;
    if (z.bmap[x + ',' + y]) return false;
    if (z.pset && z.pset[x + ',' + y] != null) return false;
    return true;
  }
  function connected(z) {
    const entry = z.entry || [1, 1];
    // 시작점은 입구 주변이 아닌 아무 walkable 타일 하나 (정적 연결성)
    const zw = z.w || W, zh = z.h || H;
    let start = null;
    for (let y = 0; y < zh && !start; y++) for (let x = 0; x < zw; x++) if (walkCell(z, x, y)) { start = [x, y]; break; }
    if (!start) return false;
    const seen = new Set([start[0] + ',' + start[1]]); const q = [start];
    while (q.length) {
      const [x, y] = q.pop();
      for (const d of BFS_NEI) { const nx = x + d[0], ny = y + d[1]; const k = nx + ',' + ny; if (seen.has(k) || !walkCell(z, nx, ny)) continue; seen.add(k); q.push([nx, ny]); }
    }
    return targetsOf(z).every(t => seen.has(t[0] + ',' + t[1]));
  }

  function plantForest(z) {
    const spec = FOREST_SPEC[z.id]; if (!spec) return;
    const g = z.tiles, ZW = z.w || W, ZH = z.h || H;
    const rand = rng('forest:' + spec.seed);
    const blocked = new Set();
    const blk = (x, y) => blocked.add(x + ',' + y);
    z.exits.forEach(e => { blk(e.tx, e.ty); BFS_NEI.forEach(d => blk(e.tx + d[0], e.ty + d[1])); });
    z.buildings.forEach(b => {
      for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) blk(x, y);
      blk(b.ix, b.iy); blk(b.ix, b.iy + 1); blk(b.ix - 1, b.iy); blk(b.ix + 1, b.iy); blk(b.ix, b.iy + 2);
      // v1.1.3 — 실제 렌더 영역(지붕 꼭대기~문 앞 2타일, 좌우 ±1.5타일) 안에는 아예 심지 않는다
      const kp = buildingKeepoutPx(b);
      if (kp) { for (let y = Math.floor(kp.y0 / TS); y <= Math.floor((kp.y1 - 1) / TS); y++) for (let x = Math.floor(kp.x0 / TS); x <= Math.floor((kp.x1 - 1) / TS); x++) blk(x, y); }
    });
    (z.props || []).forEach(p => { const pw = p.w || 1, ph = p.h || 1; for (let y = p.ty; y < p.ty + ph; y++) for (let x = p.tx; x < p.tx + pw; x++) { blk(x, y); blk(x - 1, y); blk(x + 1, y); blk(x, y - 1); blk(x, y + 1); } });
    for (const s in z.spots) { const a = z.spots[s]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) blk(a[0] + dx, a[1] + dy); }
    (z.forages || []).forEach(f => { blk(f[1], f[2]); blk(f[1] + 1, f[2]); blk(f[1] - 1, f[2]); blk(f[1], f[2] + 1); blk(f[1], f[2] - 1); });
    (z.rocks || []).forEach(r => { blk(r[0], r[1]); blk(r[0] + 1, r[1]); blk(r[0] - 1, r[1]); blk(r[0], r[1] + 1); });
    (CHOPS_AT[z.id] || []).forEach(p => { blk(p[0], p[1]); blk(p[0] + 1, p[1]); blk(p[0] - 1, p[1]); blk(p[0], p[1] + 1); });
    (z.deco || []).forEach(d => { blk(d[0], d[1]); });
    (spec.keep || []).forEach(r => { for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) blk(x, y); });

    z.treeBase = {}; z.trees = []; z.treeMap = {};
    const targets = targetsOf(z);
    const canPlant = (x, y) => {
      if (x < 0 || y < 0 || x >= ZW || y >= ZH) return false;
      if (blocked.has(x + ',' + y)) return false;
      if (isTreeCh(g[y][x])) return false;
      return spec.ground.indexOf(g[y][x]) >= 0;
    };
    function put(x, y, ch) {
      if (!canPlant(x, y)) return false;
      // 가로수(일정 간격 직선 나열) 방지 — 심으면 가로 또는 세로로 4연속 이상이 되면 거부
      const isT = (px, py) => (px >= 0 && py >= 0 && px < ZW && py < ZH) ? isTreeCh(g[py][px]) : false;
      let hrun = 1, vrun = 1;
      for (let k = 1; k < 8 && isT(x + k, y); k++) hrun++;
      for (let k = 1; k < 8 && isT(x - k, y); k++) hrun++;
      for (let k = 1; k < 8 && isT(x, y + k); k++) vrun++;
      for (let k = 1; k < 8 && isT(x, y - k); k++) vrun++;
      if (hrun >= 4 || vrun >= 4) return false;
      const prev = g[y][x];
      g[y][x] = ch;
      if (!connected(z)) { g[y][x] = prev; return false; }
      z.treeBase[x + ',' + y] = prev;   // 경계 'G' 는 'G' 로 유지(봉인 — 베어도 경계는 못 지나간다)
      return true;
    }
    function pickSpecies(x, y) {
      if (g[y][x] === 's') return 'Y';             // 모래 위는 야자수
      // 물가 근처(반경 2) 참나무·벚꽃 가중
      let wsum = 0; const ws = spec.weights.map(w => { let v = w[1]; if ((w[0] === 'b' || w[0] === 't') && nearWater(x, y, 2)) v *= 1.8; if (w[0] === 'T' || w[0] === 'M') v *= (1.25 - h2(x, y, 5) * 0.5); wsum += v; return [w[0], wsum]; });
      const r = rand() * wsum;
      for (const [ch, acc] of ws) if (r <= acc) return ch;
      return ws[0][0];
    }
    function nearWater(x, y, rad) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= ZW || ny >= ZH) continue; if (g[ny][nx] === 'w') return true; }
      return false;
    }
    // 1) 가장자리 숲 띠 — 유기적 노이즈로 빈틈을 만든다 (가로수 X)
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) {
      const band = Math.min(x, y, ZW - 1 - x, ZH - 1 - y);
      if (band > 1) continue;
      if (!canPlant(x, y)) continue;
      const n1 = h2(x * 2 + 3, y * 2 + 7, spec.seed);
      const n2 = h2(x, y, spec.seed + 31);
      const p = spec.edgeP * (band === 0 ? 1.08 : 0.62);
      // 2×2 블록 단위 군락 노이즈 (덩어리지고 비는 곳도 생기게)
      const blk2 = h2(Math.floor(x / 2) * 5 + 1, Math.floor(y / 2) * 5 + 2, spec.seed + 77);
      if (n1 * 0.55 + blk2 * 0.45 < 1 - p) continue;
      if (n2 < 0.1) continue;
      put(x, y, pickSpecies(x, y));
    }
    // 2) 흩어진 나무 (과수원 과목 등) — 무작위 간격
    const scatter = spec.scatter || 0;
    let placedScatter = 0;
    for (let k = 0; k < scatter * 12 && placedScatter < scatter; k++) {
      let x, y;
      if (spec.orchardZone && k % 3 !== 2) {
        const zr = spec.orchardZone; x = zr[0] + Math.floor(rand() * (zr[2] - zr[0] + 1)); y = zr[1] + Math.floor(rand() * (zr[3] - zr[1] + 1));
      } else { x = 1 + Math.floor(rand() * (ZW - 2)); y = 1 + Math.floor(rand() * (ZH - 2)); }
      if (!canPlant(x, y)) continue;
      // 바로 옆(4방향)에 이미 나무가 있으면 건너뜀 — 숲 사이로 걸을 틈을 남긴다
      if (BFS_NEI.some(d => isTreeCh((g[y + d[1]] || [])[x + d[0]]))) continue;
      const ch = spec.orchardZone && (spec.id === 'orchard') ? (rand() < 0.6 ? 'a' : 'P') : pickSpecies(x, y);
      if (put(x, y, ch)) placedScatter++;
    }
    // 3) 군락(숲 그루브) — 씨앗 타일 주변으로 1~4그루가 비스듬히 뭉친다
    for (let gi = 0; gi < spec.groves; gi++) {
      let sx = -1, sy = -1;
      for (let t = 0; t < 50; t++) { const x = 2 + Math.floor(rand() * (ZW - 4)), y = 2 + Math.floor(rand() * (ZH - 4)); if (canPlant(x, y)) { sx = x; sy = y; break; } }
      if (sx < 0) continue;
      put(sx, sy, pickSpecies(sx, sy));
      const n = 1 + Math.floor(rand() * 4);
      for (let k = 0; k < n; k++) {
        const dx = Math.round((rand() - 0.5) * 4), dy = Math.round((rand() - 0.5) * 4);
        if (!dx && !dy) continue;
        put(sx + dx, sy + dy, pickSpecies(sx + dx, sy + dy));
      }
    }
    // 4) 특별 나무 (별빛 신목 등) — 지정 좌표 주변에서 첫 유효 칸
    (spec.special || []).forEach(s => {
      const [sx, sy, ch] = s;
      for (const d of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]]) if (put(sx + d[0], sy + d[1], ch)) break;
    });
    // 5) z.trees 목록 작성
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) {
      if (!isTreeCh(g[y][x])) continue;
      const sp = TREE_SPECIES[g[y][x]];
      z.treeMap[x + ',' + y] = z.trees.length;
      z.trees.push({ tx: x, ty: y, ch: g[y][x], sp: sp.id, big: !!sp.big });
    }
  }

  const ZONES = {};
  [zFarm(), zOrchard(), zHill(), zSquare(), zShops(), zHarbor()].forEach(z => {
    ZONES[z.id] = z;
    if (z.id === 'farm') scatterFarmWild(z);
    finishZone(z);
  });

  /* ═══ v0.2.7 — 실내 존 20곳 (window.AS_INTERIORS ← tools/interiors_spec.py 생성) ═══ */
  const INT = window.AS_INTERIORS || { order: [], zones: {} };
  const INTERIOR_IDS = (INT.order || []).slice();
  INTERIOR_IDS.forEach(id => {
    const s = INT.zones[id]; if (!s) return;
    const z = {
      id, name: s.name, interior: true, room: s.room, w: s.w, h: s.h,
      tiles: s.tiles.map(r => r.split('')),
      buildings: [], props: [], rocks: [], forages: [], chests: [], water: [], bmap: {}, rockMap: {}, pset: {},
      spots: { exit: s.spawn.slice() }, exits: [], hotspots: s.hotspots || [], keeper: s.keeper || null, objects: s.objects || [],
      home: s.home, homeZone: s.home.zone, spawn: s.spawn.slice(), entry: s.spawn.slice(), pw: s.px, ph: s.py,
    };
    let to = null;
    if (s.home && s.home.bld) {
      const oz = ZONES[s.home.zone]; const b = oz && oz.buildings.find(x => x.id === s.home.bld);
      if (b) to = [s.home.zone, b.ix, b.iy];
      else if (s.home.bld === 'cabin2') to = [s.home.zone, 36, 8];   // v1.3.0 — cabin2 는 멀티 전용(동적 추가)이라 입구 좌표를 미리 연결
    } else if (s.home && s.home.zone) to = [s.home.zone, s.home.tx, s.home.ty];
    z.exitTo = to;
    (s.exits || []).forEach(e => z.exits.push({ tx: e.tx, ty: e.ty, to: to || ['farm', 8, 6] }));
    ZONES[id] = z;
  });
  function homeOf(zoneId) { const z = ZONES[zoneId]; return z && z.interior ? z.homeZone : zoneId; }

  /* ═══ v1.3.0 — 멀티 전용 친구 오두막 (cabin2) — 솔로에서는 없고, 멀티 방이 열리면 길 건너 왼쪽 마당(33..39, 4..7)에 추가된다 ═══
     · farmhouse(44..50, 4..7) 와 같은 7×4타일 크기 · 문 (36,7) → 문 앞 (36,8) · 아래 큰길(y=12..13)과 돌길(x=36, y=8..11)로 연결
     · 솔로일 때는 타일·숲·바위·장식이 원래 잔디 그대로 있고, setCabin2(true)가 돌길·건물·bmap·keepout 정리를 수행한다. */
  const CABIN2 = { id: 'cabin2', name: '친구 오두막', kind: 'house', x: 33, y: 4, w: 7, h: 4, door: 3, style: 'cabin2', emblem: '🏡', ix: 36, iy: 8 };
  const CABIN2_REGION = [30, 1, 42, 12];            // 나무·바위·장식 정리 + 숲 제외 영역
  const CABIN2_PATH = [[35, 8], [36, 8], [37, 8], [36, 9], [36, 10], [36, 11]];
  let cabin2On = false;
  function inCabinRect(x, y, r) { return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; }
  function setCabin2(on) {
    const z = ZONES.farm; if (!z) return false;
    on = !!on; if (cabin2On === on) return cabin2On;
    cabin2On = on;
    const g = z.tiles;
    // 돌길 타일을 제자리에서 켜고 끈다 (솔로에서는 잔디 그대로)
    CABIN2_PATH.forEach(([x, y]) => { if (on) g[y][x] = 'p'; else if (g[y][x] === 'p') g[y][x] = 'g'; });
    if (on) {
      // 이 자리에 혹시 남아 있을 야생 나무·바위·장식 정리 (숲 keep 로 평소엔 없지만 옛 세이브의 state.trees 도 여기서 정리)
      if (z.trees && z.trees.length) {
        const gone = new Set();
        z.trees.forEach(tr => { if (inCabinRect(tr.tx, tr.ty, CABIN2_REGION)) gone.add(tr.tx + ',' + tr.ty); });
        if (gone.size) {
          z.trees = z.trees.filter(tr => !gone.has(tr.tx + ',' + tr.ty));
          gone.forEach(k => { const cc = k.split(','); const x = +cc[0], y = +cc[1]; g[y][x] = (z.treeBase && z.treeBase[k]) || 'g'; if (z.treeBase) delete z.treeBase[k]; });
          z.treeMap = {}; z.trees.forEach((tr, i) => z.treeMap[tr.tx + ',' + tr.ty] = i);
        }
      }
      if (z.rocks && z.rocks.length) { z.rocks = z.rocks.filter(r => !inCabinRect(r[0], r[1], CABIN2_REGION)); z.rockMap = {}; z.rocks.forEach((r, i) => z.rockMap[r[0] + ',' + r[1]] = i); }
      if (z.deco && z.deco.length) z.deco = z.deco.filter(d => !inCabinRect(d[0], d[1], CABIN2_REGION));
      if (z.forages && z.forages.length) z.forages = z.forages.filter(f => !inCabinRect(f.tx, f.ty, CABIN2_REGION));
      // 건물 등록
      z.buildings = z.buildings.filter(b => b.id !== 'cabin2');
      const b = { id: CABIN2.id, name: CABIN2.name, kind: CABIN2.kind, x: CABIN2.x, y: CABIN2.y, w: CABIN2.w, h: CABIN2.h, door: [CABIN2.ix, CABIN2.y + CABIN2.h - 1], ix: CABIN2.ix, iy: CABIN2.iy, style: CABIN2.style, emblem: CABIN2.emblem };
      b.px = b.x * TS; b.py = b.y * TS; b.pw = b.w * TS; b.ph = b.h * TS; b.cx = b.px + b.pw / 2; b.cy = b.py + b.ph / 2;
      b.ixpx = b.ix * TS + TS / 2; b.iypx = b.iy * TS + TS / 2; b.in = B_IN[b.id];
      z.buildings.push(b);
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) z.bmap[x + ',' + y] = b;
      // 실내 출구 목적지 갱신
      const iz = ZONES.in_cabin2; if (iz) { iz.exitTo = ['farm', CABIN2.ix, CABIN2.iy]; (iz.exits || []).forEach(e => { e.to = ['farm', CABIN2.ix, CABIN2.iy]; }); }
    } else {
      z.buildings = z.buildings.filter(b => b.id !== 'cabin2');
      for (let y = CABIN2.y; y < CABIN2.y + CABIN2.h; y++) for (let x = CABIN2.x; x < CABIN2.x + CABIN2.w; x++) delete z.bmap[x + ',' + y];
    }
    invalidateTerrain();
    return cabin2On;
  }
  function cabin2() { return cabin2On ? (ZONES.farm.buildings.find(b => b.id === 'cabin2') || null) : null; }

  // world-map 7-zone metadata (hotspot % on worldmap.webp 1120x630)
  const MAP_ZONES = [
    { id: 'farm', name: '내 농장', emoji: '🏡', x: 19, y: 49, desc: '농가와 자유 경작지, 벚꽃이 있는 우리 집' },
    { id: 'orchard', name: '과수원·목장', emoji: '🍎', x: 14, y: 71, desc: '사과·복숭아 과수원과 양·소 목장, 온실' },
    { id: 'hill', name: '별빛 언덕 & 광산', emoji: '🔭', x: 30, y: 23, desc: '천문대·양조장·연금술사 오두막·광산' },
    { id: 'square', name: '마을 광장', emoji: '⛲', x: 47.5, y: 59, desc: '회관·도서관·분수대·벚꽃 성소' },
    { id: 'shops', name: '상점가', emoji: '🛍️', x: 72, y: 52, desc: '잡화점·베이커리·꽃집·대장간·티하우스' },
    { id: 'harbor', name: '벚꽃 항구·해변', emoji: '⛵', x: 53, y: 83, desc: '등대·여관·낚시 부두·모래사장' },
    { id: 'island', name: '미개척 섬', emoji: '🏝️', x: 86, y: 80, desc: '피터 선장의 항해로 열리는 곳 (다음 업데이트 예정)', locked: true },
  ];

  function finishZone(z) {
    // 1) 먼저 물·건물·소품·바위/통나무·스팟 캐시를 만든 뒤 나무를 심는다 (심기 전에 bmap/pset 필요)
    z.chests = (z.props || []).filter(p => p.type === 'chest').map((p, i) => ({ cid: p.cid != null ? p.cid : i, tx: p.tx, ty: p.ty, deep: !!p.deep }));
    z.water = []; z.bmap = {};
    const fzw = z.w || W, fzh = z.h || H;
    z.pw = fzw * TS; z.ph = fzh * TS; z.entry = z.entry || [2, 2];
    for (let y = 0; y < fzh; y++) for (let x = 0; x < fzw; x++) if (z.tiles[y][x] === 'w') z.water.push([x, y]);
    z.buildings.forEach(b => {
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) z.bmap[x + ',' + y] = b;
      if (b.ix == null) { b.ix = b.door[0]; b.iy = b.door[1] + 1; }
      b.px = b.x * TS; b.py = b.y * TS; b.pw = b.w * TS; b.ph = b.h * TS;
      b.cx = b.px + b.pw / 2; b.cy = b.py + b.ph / 2;
      b.ixpx = b.ix * TS + TS / 2; b.iypx = b.iy * TS + TS / 2;
      if (B_IN[b.id]) b.in = B_IN[b.id];
    });
    z.forages = (z.forages || []).map((f, i) => ({ item: f[0], tx: f[1], ty: f[2], key: z.id + i }));
    z.rockMap = {}; (z.rocks || []).forEach((r, i) => { z.rockMap[r[0] + ',' + r[1]] = i; });
    z.pset = {}; (z.props || []).forEach((p, i) => {
      const pw = p.w || 1, ph = p.h || 1;
      if (p.type !== 'boat') for (let yy = p.ty; yy < p.ty + ph; yy++) for (let xx = p.tx; xx < p.tx + pw; xx++) z.pset[xx + ',' + yy] = i;
    });
    // 2) 옛 격자 나무 정리 → 자연 숲 심기
    clearTrees(z);
    plantForest(z);
    filterBuildingOverlaps(z);     // v1.1.3 — 건물 렌더 bbox 와 나무·바위·장식 bbox 겹침 후처리 제거 (원천 차단)
    filterMineGate(z);             // v1.3.2 — 북쪽 절벽 광산 동굴 입구 아트와 겹치는 나무·바위·장식 제거
  }

  /* v1.1.3 — 건물·나무 비겹침 후처리 필터:
     건물마다 buildingKeepoutPx(지붕 꼭대기~문 앞 2타일 · 좌우 ±1.5타일)와 실제 픽셀 bbox 로 겹치는
     나무(z.trees) · 바위(z.rocks) · 장식(z.deco)을 모두 제거한다. 제거된 나무 칸은 원래 바닥(treeBase)으로 되돌린다. */
  function filterBuildingOverlaps(z) {
    if (!z.buildings || !z.buildings.length) return 0;
    const keep = z.buildings.map(buildingKeepoutPx).filter(Boolean);
    if (!keep.length) return 0;
    const hit = (x0, y0, x1, y1) => keep.some(k => x1 > k.x0 && x0 < k.x1 && y1 > k.y0 && y0 < k.y1);
    let removed = 0;
    // 나무 — 128×144 실제 스프라이트 셀 bbox
    if (z.trees && z.trees.length) {
      const gone = new Set();
      z.trees.forEach(tr => { const bb = treeBBoxPx(tr); if (hit(bb.x0, bb.y0, bb.x1, bb.y1)) gone.add(tr.tx + ',' + tr.ty); });
      if (gone.size) {
        removed += gone.size;
        z.trees = z.trees.filter(tr => !gone.has(tr.tx + ',' + tr.ty));
        gone.forEach(k => {
          const c = k.split(','); const x = +c[0], y = +c[1];
          const base = (z.treeBase && z.treeBase[k]) || 'g';
          z.tiles[y][x] = base; delete z.treeBase[k];
        });
        z.treeMap = {}; z.trees.forEach((tr, i) => z.treeMap[tr.tx + ',' + tr.ty] = i);
      }
    }
    // 바위 — drawRock(sx = tx·TS, sy = ty·TS) 기준 56×44 + 여유
    if (z.rocks && z.rocks.length) {
      const before = z.rocks.length;
      z.rocks = z.rocks.filter(r => !hit(r[0] * TS - 4, r[1] * TS, r[0] * TS + TS + 8, r[1] * TS + TS));
      if (z.rocks.length !== before) { removed += before - z.rocks.length; z.rockMap = {}; z.rocks.forEach((r, i) => z.rockMap[r[0] + ',' + r[1]] = i); }
    }
    // 야생 장식(덤불·잡초·돌멩이 등)
    if (z.deco && z.deco.length) {
      const before = z.deco.length;
      z.deco = z.deco.filter(d => !hit(d[0] * TS - 8, d[1] * TS - 8, (d[0] + 1) * TS + 8, (d[1] + 1) * TS + 4));
      removed += before - z.deco.length;
    }
    return removed;
  }

  function tileAt(z, tx, ty) { const zw = z.w || W, zh = z.h || H; if (tx < 0 || ty < 0 || tx >= zw || ty >= zh) return null; return z.tiles[ty][tx]; }
  function buildingAt(z, tx, ty) { return z.bmap[tx + ',' + ty] || null; }
  function propAt(z, tx, ty) { const i = z.pset[tx + ',' + ty]; return i == null ? null : z.props[i]; }
  function walkable(z, tx, ty) {
    const ch = tileAt(z, tx, ty);
    if (!ch || !WALK.has(ch)) return false;
    if (buildingAt(z, tx, ty)) return false;
    if (propAt(z, tx, ty)) return false;
    return true;
  }
  function validate() {
    const issues = [];
    for (const id in ZONES) {
      const z = ZONES[id];
      const zw = z.w || W, zh = z.h || H;
      if (z.tiles.length !== zh) issues.push(id + ' rows ' + z.tiles.length);
      z.tiles.forEach((row, y) => { if (row.length !== zw) issues.push(id + ' row ' + y + ' len ' + row.length); });
      for (const s in z.spots) { const p = z.spots[s]; if (!walkable(z, p[0], p[1])) issues.push(id + ' spot ' + s + ' ' + p + ' blocked(' + tileAt(z, p[0], p[1]) + ')'); }
      z.exits.forEach(e => {
        if (!tileAt(z, e.tx, e.ty) || !WALK.has(tileAt(z, e.tx, e.ty))) issues.push(id + ' exit blocked ' + e.tx + ',' + e.ty);
        const tz = ZONES[e.to[0]];
        if (tz && !walkable(tz, e.to[1], e.to[2])) issues.push(id + ' exit target blocked ' + e.to.join(',') + ' tile=' + tileAt(tz, e.to[1], e.to[2]));
      });
      (z.rocks || []).forEach(r => { if (!walkable(z, r[0], r[1])) issues.push(id + ' rock on blocked tile ' + r); });
      if (!z.interior && !connected(z)) issues.push(id + ' walk connectivity broken (spot/exit/door unreachable)');
    }
    const D = window.AS_DATA;
    D.VILLAGERS.forEach(v => {
      const check = (zone, spot) => { const z = ZONES[zone]; if (!z) { issues.push(v.id + ' bad zone ' + zone); return; } if (!z.spots[spot]) issues.push(v.id + ' bad spot ' + zone + '.' + spot); };
      v.s.forEach(s => check(s.zone, s.spot));
      for (const k in v.alt) check(v.alt[k][0], v.alt[k][1]);
    });
    D.BUNDLES.forEach(b => { for (const it in b.need) if (!D.ITEMS[it]) issues.push('bundle item missing ' + it); if (!D.ITEMS[b.rewardItem]) issues.push('bundle reward item missing ' + b.rewardItem); });
    D.RECIPES.forEach(r => { for (const it in r.ing) if (!D.ITEMS[it]) issues.push('recipe ing missing ' + it); });
    return issues;
  }

  /* ══════════ v0.2.8 TERRAIN RENDERING — seamless ground · procedural detail · rounded shore ══════════ */
  const ART = () => window.AS_SPRITE;
  const TCHAR = { g: 'g', m: 'm', p: 'p', c: 'c', s: 's', w: 'w', d: 'd', o: 'o', r: 'r', e: 'e', f: 'g', G: 'g' };
  /* 4방향 반전 변형(0..3)을 해시로 골라 반복 무늬 제거 — 밝기 차이가 없어 체커보드가 생기지 않는다 */
  function tileVariant(x, y, zid) { return Math.floor(h2(x, y, (zid || '').length * 13 + 5) * 16) & 15; }
  function groundVariant(x, y, zid) { return Math.floor(h2(x + 7, y + 3, (zid || '').length * 29 + 11) * 4) & 3; }

  let cache = { key: '', canvas: null };
  function invalidateTerrain() { cache = { key: '', canvas: null }; }

  function groundAt(z, x, y) {
    if (x < 0 || y < 0 || x >= (z.w || W) || y >= (z.h || H)) return 'g';
    const ch = z.tiles[y][x];
    if (isTreeCh(ch)) { const b = z.treeBase && z.treeBase[x + ',' + y]; return TCHAR[b] || 'g'; }
    if (ch === 'f') return 'g';
    return TCHAR[ch] || 'g';
  }

  function addRounded(g, x, y, w, h, r) {   // r = [tl,tr,br,bl]
    let [tl, tr, br, bl] = r;
    const mx = Math.max(tl, tr, br, bl);
    if (mx <= 0) { g.rect(x, y, w, h); return; }
    tl = Math.min(tl, w / 2, h / 2); tr = Math.min(tr, w / 2, h / 2); br = Math.min(br, w / 2, h / 2); bl = Math.min(bl, w / 2, h / 2);
    g.moveTo(x + tl, y);
    g.lineTo(x + w - tr, y); if (tr) g.quadraticCurveTo(x + w, y, x + w, y + tr);
    g.lineTo(x + w, y + h - br); if (br) g.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    g.lineTo(x + bl, y + h); if (bl) g.quadraticCurveTo(x, y + h, x, y + h - bl);
    g.lineTo(x, y + tl); if (tl) g.quadraticCurveTo(x, y, x + tl, y);
    g.closePath();
  }

  function shoreColors(season) {
    if (season === 3) return { bank: '#dfe7ee', bankD: '#b6c5d3', bankL: '#ffffff', foam: 'rgba(255,255,255,.9)' };
    if (season === 2) return { bank: '#e0c79a', bankD: '#b99b6c', bankL: '#f0dbb4', foam: 'rgba(255,250,235,.75)' };
    if (season === 1) return { bank: '#e6cd9c', bankD: '#bfa173', bankL: '#f3e0b8', foam: 'rgba(255,255,255,.8)' };
    return { bank: '#e8d2a2', bankD: '#c2a679', bankL: '#f6e6c0', foam: 'rgba(255,255,255,.82)' };
  }

  const DETAIL = {
    0: { bladeD: '#7fae76', bladeL: '#bcdca6', flowers: ['#fff8ea', '#ffe28a', '#ffbcd4', '#ffe9f0'], dots: ['#fff8ea', '#ffd6e2'], leaf: '#e8925a' },
    1: { bladeD: '#6c9e6e', bladeL: '#a6d097', flowers: ['#ffe28a', '#fff8ea', '#bfe0ff', '#ffc6d8'], dots: ['#ffe28a', '#fff8ea'], leaf: '#e8a04a' },
    2: { bladeD: '#87936b', bladeL: '#c3cd92', flowers: ['#e8a84a', '#d8683a'], dots: ['#e07a3c', '#c85a30'], leaf: '#d8683a' },
    3: { bladeD: '#b8c8d6', bladeL: '#ffffff', flowers: [], dots: ['#e6eff6', '#ffffff'], leaf: '#c9d4dc' },
  };

  function drawGroundDetails(g, z, season, cx0, cy0) {
    const P = DETAIL[season] || DETAIL[0];
    const seed = (z.id || '').length * 37 + season * 101;
    for (let y = 0; y < (z.h || H); y++) for (let x = 0; x < (z.w || W); x++) {
      const ch = z.tiles[y][x];
      const base = groundAt(z, x, y);
      const sx = x * TS, sy = y * TS;
      if (isTreeCh(ch)) continue;                        // 나무 밑 타일은 디테일 생략 (겹침 방지)
      if (base === 'g' || base === 'm') {
        const meadow = base === 'm';
        const r0 = h2(x, y, seed);
        // 1) 풀잎 다발
        const tuftP = meadow ? 0.62 : 0.34;
        if (r0 < tuftP) {
          const n = 1 + Math.floor(h2(x + 1, y + 2, seed) * (meadow ? 3 : 2));
          for (let k = 0; k < n; k++) {
            const rx = Math.floor(h2(x * 3 + k, y * 7, seed + k) * 34) + 6, ry = Math.floor(h2(x * 5, y * 3 + k, seed + k * 3) * 34) + 8;
            const big = h2(x + k * 3, y + k, seed + 9) > 0.55;
            g.fillStyle = P.bladeD;
            g.fillRect(sx + rx, sy + ry + 2, 2, big ? 5 : 3); g.fillRect(sx + rx + 3, sy + ry, 2, big ? 6 : 4);
            g.fillStyle = P.bladeL;
            g.fillRect(sx + rx + 1, sy + ry + 1, 1, big ? 4 : 2); g.fillRect(sx + rx + 5, sy + ry + 1, 1, 3);
          }
        }
        // 2) 들꽃 (봄·여름 잔디 / 들꽃 잔디는 더 자주)
        const flP = meadow ? (season === 3 ? 0 : 0.5) : (season === 3 ? 0 : 0.1);
        if (season !== 3 && r0 > 1 - flP) {
          const n = meadow ? 1 + Math.floor(h2(x + 9, y + 4, seed) * 2.4) : 1;
          for (let k = 0; k < n; k++) {
            const fx = Math.floor(h2(x * 11 + k, y * 13, seed + 2) * 34) + 8, fy = Math.floor(h2(x * 7, y * 17 + k, seed + 4) * 34) + 8;
            const col = P.flowers[Math.floor(h2(x + k * 5, y + k * 7, seed + 6) * P.flowers.length) % P.flowers.length];
            g.fillStyle = P.bladeD; g.fillRect(sx + fx, sy + fy + 2, 1, 4);
            g.fillStyle = col;
            g.fillRect(sx + fx - 1, sy + fy, 3, 3); g.fillRect(sx + fx, sy + fy - 1, 1, 5);
            g.fillStyle = '#ffd24a'; g.fillRect(sx + fx, sy + fy, 1, 1);
          }
        }
        // 3) 가을 낙엽 / 겨울 눈 반짝임
        if (season === 2 && r0 > 0.72) {
          const lx = Math.floor(h2(x + 21, y + 3, seed) * 38) + 4, ly = Math.floor(h2(x + 3, y + 21, seed) * 38) + 4;
          g.fillStyle = r0 > 0.86 ? '#d8683a' : '#e8a04a'; g.fillRect(sx + lx, sy + ly, 4, 2); g.fillRect(sx + lx + 1, sy + ly + 2, 3, 1);
        }
        if (season === 3 && r0 > 0.8) { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(sx + Math.floor(h2(x, y, seed + 8) * 40) + 4, sy + Math.floor(h2(x, y, seed + 9) * 40) + 4, 2, 2); }
      } else if (base === 'p' || base === 's' || base === 'r') {
        // 흙길·모래·바위흙: 작은 조약돌/자갈 & 길가 풀잎 (바운더리에 자란 잔디)
        const r1 = h2(x, y, seed + 55);
        if (r1 < 0.3) {
          const px = Math.floor(h2(x + 3, y + 9, seed + 12) * 36) + 6, py = Math.floor(h2(x + 9, y + 3, seed + 13) * 36) + 6;
          g.fillStyle = base === 's' ? 'rgba(190,160,110,.55)' : 'rgba(90,70,45,.45)';
          g.fillRect(sx + px, sy + py, 3, 2); g.fillStyle = 'rgba(255,250,230,.4)'; g.fillRect(sx + px, sy + py, 2, 1);
        }
        if (season !== 3 && (base === 'p') && r1 > 0.72) {
          // 길 가장자리에 잔디가 살짝 번진다 (상하좌우에 풀 타일이 있는 방향)
          ['up', 'down', 'left', 'right'].forEach((d, di) => {
            const nx = x + (d === 'left' ? -1 : d === 'right' ? 1 : 0), ny = y + (d === 'up' ? -1 : d === 'down' ? 1 : 0);
            const nb = groundAt(z, nx, ny);
            if (nb !== 'g' && nb !== 'm') return;
            for (let k = 0; k < 5; k++) {
              const t = 6 + Math.floor(h2(x * 3 + k, y * 5 + di, seed + 30 + di) * 34);
              const ox = d === 'left' ? 0 : d === 'right' ? TS - 5 : t, oy = d === 'up' ? 0 : d === 'down' ? TS - 5 : t;
              const len = 3 + Math.floor(h2(x + k, y + di, seed + 44) * 5);
              g.fillStyle = P.bladeD;
              if (d === 'left') g.fillRect(sx + ox, sy + oy, len, 2); else if (d === 'right') g.fillRect(sx + TS - len, sy + oy, len, 2);
              else if (d === 'up') g.fillRect(sx + ox, sy + oy, 2, len); else g.fillRect(sx + ox, sy + TS - len, 2, len);
              g.fillStyle = P.bladeL;
              if (d === 'left') g.fillRect(sx + ox, sy + oy, Math.max(1, len - 2), 1); else if (d === 'right') g.fillRect(sx + TS - len + 2, sy + oy, Math.max(1, len - 2), 1);
              else if (d === 'up') g.fillRect(sx + ox, sy + oy, 1, Math.max(1, len - 2)); else g.fillRect(sx + ox, sy + TS - len + 2, 1, Math.max(1, len - 2));
            }
          });
        }
      }
    }
  }

  function buildTerrain(zoneId, season) {
    const z = ZONES[zoneId];
    if (z && z.interior) return null;
    const key = zoneId + ':' + season;
    if (cache.key === key && cache.canvas) return cache.canvas;
    const ZW = (z && z.w) || ZW, ZH = (z && z.h) || ZH;
    const cv = document.createElement('canvas'); cv.width = ZW * TS; cv.height = ZH * TS;
    const g = cv.getContext('2d');
    const A = ART();
    if (!A || !A.isReady()) { g.fillStyle = '#86ad62'; g.fillRect(0, 0, cv.width, cv.height); return cv; }
    g.imageSmoothingEnabled = false;
    /* v1.3.3 — 지하 광산·유적 층(_floor): 바다 물 타일·흙 타일 대신 전용 고품질 32비트 광산 타일(mine_tiles.webp)로 통째로 그린다 */
    if (z && z._floor && window.AS100 && window.AS100.drawMineTerrain) {
      window.AS100.drawMineTerrain(g, z);
      cache = { key, canvas: cv };
      return cv;
    }
    // 1) 바닥 베이스 타일 (seamless + 4방향 반전 변형)
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) {
      const base = groundAt(z, x, y);
      const ch = z.tiles[y][x];
      const v = base === 'w' ? groundVariant(x, y, zoneId) : groundVariant(x, y, zoneId);
      A.drawTerrainTile(g, season, base, v, x * TS, y * TS);
      if (ch === 'f') A.drawArtRect(g, 'fence', x * TS, y * TS + 18, 48, 23);
    }
    // 1b) v1.0.9 자연 경계 프린지(오토타일) — 잔디↔흙길 경계에 잔디 프린지를 겹쳐 직각 바둑판 경계를 없앤다
    if (A.drawTerrainEdge) {
      const isGr = b => b === 'g' || b === 'm';
      const isDirt = b => b === 'p' || b === 'c' || b === 'r' || b === 's';   // v1.1.3: 잔디↔모래(해변·보물섬) 경계에도 잔디 프린지
      const baseAt = (x, y) => (x < 0 || y < 0 || x >= ZW || y >= ZH) ? 'g' : groundAt(z, x, y);
      // 가로 경계(위/아래): 흙 타일 줄에서 연속 구간(run)을 찾아 107×48 조각을 79px 간격으로 이어 붙인다
      for (let y = 0; y < ZH; y++) {
        for (const isTop of [true, false]) {
          let x = 0;
          while (x < ZW) {
            const ok = (tx) => isDirt(baseAt(tx, y)) && (isTop ? (y > 0 && isGr(baseAt(tx, y - 1))) : (y < ZH - 1 && isGr(baseAt(tx, y + 1))));
            if (!ok(x)) { x++; continue; }
            const x0 = x; while (x < ZW && ok(x)) x++;
            const run = (x - x0) * TS;
            const name = isTop ? (((y + x0) % 3 === 0) ? 'edge_top_flowers' : 'edge_top') : 'edge_bottom';
            const rect = A.edgeRect(name); if (!rect) continue;
            const step = rect[2] - 28, px0 = x0 * TS - 14, py = isTop ? y * TS - 33 : (y + 1) * TS - 15;
            g.save(); g.beginPath(); g.rect(px0, py, run + 28, 48); g.clip();
            for (let px = px0; px < px0 + run + 28; px += step) A.drawTerrainEdge(g, season, name, px, py);
            g.restore();
          }
        }
      }
      // 세로 경계(왼쪽/오른쪽): 48×107 조각을 79px 간격으로 이어 붙인다
      for (let x = 0; x < ZW; x++) {
        for (const isLeft of [true, false]) {
          let y = 0;
          while (y < ZH) {
            const ok = (ty) => isDirt(baseAt(x, ty)) && (isLeft ? (x > 0 && isGr(baseAt(x - 1, ty))) : (x < ZW - 1 && isGr(baseAt(x + 1, ty))));
            if (!ok(y)) { y++; continue; }
            const y0 = y; while (y < ZH && ok(y)) y++;
            const run = (y - y0) * TS;
            const name = isLeft ? 'edge_left' : 'edge_right';
            const rect = A.edgeRect(name); if (!rect) continue;
            const step = rect[3] - 28, px = isLeft ? x * TS - 33 : (x + 1) * TS - 15, py0 = y0 * TS - 14;
            g.save(); g.beginPath(); g.rect(px, py0, 48, run + 28); g.clip();
            for (let py = py0; py < py0 + run + 28; py += step) A.drawTerrainEdge(g, season, name, px, py);
            g.restore();
          }
        }
      }
    }
    // 2) 물가 둥근 둑 (오토타일) — 물 실루엣 마스크를 합성(dilate/erode)해 둑·물·거품을 깔끔히 연결
    const SC = shoreColors(season);
    const wAt = (x, y) => (x >= 0 && y >= 0 && x < ZW && y < ZH) ? z.tiles[y][x] : null;
    const wet = (x, y) => wAt(x, y) === 'w';
    const borderW = (x, y) => wAt(x, y) === 'd';
    const WP = ZW * TS, HP = ZH * TS;
    const mkC = () => { const c = document.createElement('canvas'); c.width = WP; c.height = HP; return c; };
    const M = mkC(); const mg = M.getContext('2d');
    mg.fillStyle = '#fff';
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) {
      if (z.tiles[y][x] !== 'w') continue;
      const N = wet(x, y - 1), S = wet(x, y + 1), Wt = wet(x - 1, y), E = wet(x + 1, y);
      const R1 = 22;
      const rTL = (!N && !Wt && !borderW(x, y - 1) && !borderW(x - 1, y)) ? R1 : 0;
      const rTR = (!N && !E && !borderW(x, y - 1) && !borderW(x + 1, y)) ? R1 : 0;
      const rBR = (!S && !E && !borderW(x, y + 1) && !borderW(x + 1, y)) ? R1 : 0;
      const rBL = (!S && !Wt && !borderW(x, y + 1) && !borderW(x - 1, y)) ? R1 : 0;
      mg.beginPath(); addRounded(mg, x * TS, y * TS, TS, TS, [rTL, rTR, rBR, rBL]); mg.fill();
    }
    // 2a-2) 육지의 볼록 모서리 (양쪽 직교 이웃 + 대각선까지 물) → 물 마스크에 사분원 필렛을 더해 육지 모서리를 둥글게 깎는다
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) {
      const ch = z.tiles[y][x]; if (ch === 'w' || ch === 'd' || ch === 'o') continue;
      const chk = (qx, qy) => (qx < 0 || qy < 0 || qx >= ZW || qy >= ZH) ? false : z.tiles[qy][qx] === 'w';
      // [cornerX, cornerY, ox1, oy1, ox2, oy2, diagX, diagY, arcStart, arcEnd]  — 필렛 사분원 = 타일 내부 쪽
      const cs = [
        [x, y, x - 1, y, x, y - 1, x - 1, y - 1, 0, 0.5],                // TL → SE 사분원 (0..π/2)
        [x + 1, y, x + 1, y, x, y - 1, x + 1, y - 1, 0.5, 1.0],          // TR → SW 사분원 (π/2..π)
        [x + 1, y + 1, x + 1, y, x, y + 1, x + 1, y + 1, 1.0, 1.5],      // BR → NW 사분원 (π..3π/2)
        [x, y + 1, x - 1, y, x, y + 1, x - 1, y + 1, 1.5, 2.0],          // BL → NE 사분원 (3π/2..2π)
      ];
      cs.forEach(c => {
        if (chk(c[2], c[3]) && chk(c[4], c[5]) && chk(c[6], c[7])) {
          mg.beginPath(); mg.moveTo(c[0] * TS, c[1] * TS); mg.arc(c[0] * TS, c[1] * TS, 20, c[8] * Math.PI, c[9] * Math.PI); mg.closePath(); mg.fill();
        }
      });
    }
    function dilate(src, R, steps) {
      const out = mkC(), og = out.getContext('2d');
      for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; og.drawImage(src, Math.round(Math.cos(a) * R), Math.round(Math.sin(a) * R)); }
      og.drawImage(src, 0, 0); return out;
    }
    function erode(src, R, steps) {
      const out = mkC(), og = out.getContext('2d'); og.drawImage(src, 0, 0);
      for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; og.globalCompositeOperation = 'destination-in'; og.drawImage(src, Math.round(Math.cos(a) * R), Math.round(Math.sin(a) * R)); }
      og.globalCompositeOperation = 'source-over'; return out;
    }
    function tint(mask, color) {
      const out = mkC(), og = out.getContext('2d'); og.fillStyle = color; og.fillRect(0, 0, WP, HP);
      og.globalCompositeOperation = 'destination-in'; og.drawImage(mask, 0, 0); og.globalCompositeOperation = 'source-over'; return out;
    }
    function ringDiff(outer, inner) {
      const out = mkC(), og = out.getContext('2d'); og.drawImage(outer, 0, 0); og.globalCompositeOperation = 'destination-out'; og.drawImage(inner, 0, 0); og.globalCompositeOperation = 'source-over'; return out;
    }
    // 2b) 바깥 둑(모래) — 물을 7px 부풀린 모양(어두운 테두리) + 5px 부푼 모래 둑
    g.drawImage(tint(dilate(M, 7.5, 24), SC.bankD), 0, 0);
    g.drawImage(tint(dilate(M, 5, 24), SC.bank), 0, 0);
    // 2c) 물 — seamless 물 타일 패턴을 마스크로 잘라 부으기
    const wt = document.createElement('canvas'); wt.width = TS; wt.height = TS;
    const wc = wt.getContext('2d'); wc.imageSmoothingEnabled = false;
    A.drawTerrainTile(wc, season, 'w', 0, 0, 0);
    const pat = g.createPattern(wt, 'repeat');
    const wlayer = mkC(), lg = wlayer.getContext('2d');
    lg.fillStyle = pat || '#4aa8bc'; lg.fillRect(0, 0, WP, HP);
    lg.globalCompositeOperation = 'destination-in'; lg.drawImage(M, 0, 0); lg.globalCompositeOperation = 'source-over';
    g.drawImage(wlayer, 0, 0);
    // 2d) 얕은 물 그늘(안쪽 7px) + 거품 띠(안쪽 3.5px)
    g.save(); g.globalAlpha = 0.22; g.drawImage(tint(ringDiff(M, erode(M, 7, 20)), '#155a78'), 0, 0); g.restore();
    g.save(); g.globalAlpha = season === 3 ? 0.9 : 0.62; g.drawImage(tint(ringDiff(M, erode(M, 3.4, 16)), '#ffffff'), 0, 0); g.restore();
    // 2e) (위 물 마스크 필렛으로 처리됨 — 별도 보정 없음)
    // 2f) 둑 위 작은 돌·수초 (해시 기반)
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) {
      if (z.tiles[y][x] !== 'w') continue;
      const N = wet(x, y - 1), S = wet(x, y + 1), Wt = wet(x - 1, y), E = wet(x + 1, y);
      const sides = [];
      if (!N && wAt(x, y - 1) && wAt(x, y - 1) !== 'd') sides.push([0, 1, x, y]);
      if (!S && wAt(x, y + 1) && wAt(x, y + 1) !== 'd') sides.push([1, 0, x, y]);
      if (!Wt && wAt(x - 1, y) && wAt(x - 1, y) !== 'd') sides.push([2, 1, x, y]);
      if (!E && wAt(x + 1, y) && wAt(x + 1, y) !== 'd') sides.push([3, 0, x, y]);
      sides.forEach((sd, si) => {
        const r = h2(x * 5 + si, y * 7, 91);
        if (r > 0.45) return;
        const t = (h2(x + si * 3, y, 17) < 0.5 ? 4 + Math.floor(h2(x + si, y, 17) * 10) : 34 + Math.floor(h2(x + si, y, 17) * 10));   // 둑 가운데(24px 지점)는 비워 둔다
        let px = x * TS, py = y * TS;
        if (sd[0] === 0) { px += t; py += -7; } else if (sd[0] === 1) { px += t; py += TS + 2; }
        else if (sd[0] === 2) { px += -7; py += t; } else { px += TS + 2; py += t; }
        if (r < 0.2) { // 둥근 돌
          g.fillStyle = SC.bankD; g.fillRect(px, py + 1, 6, 4); g.fillRect(px + 1, py, 4, 6);
          g.fillStyle = season === 3 ? '#ffffff' : '#cfc6b4'; g.fillRect(px + 1, py + 1, 3, 3);
        } else { // 수초 잎
          g.fillStyle = season === 3 ? '#c8d4dc' : '#4e8a44'; g.fillRect(px + 2, py - 4, 2, 8); g.fillRect(px + 4, py - 6, 2, 9);
          g.fillStyle = season === 3 ? '#ffffff' : '#7cba58'; g.fillRect(px + 1, py - 3, 1, 6);
        }
      });
    }
    // 3) 절차적 잔디·흙 디테일 (바둑판 없는 자연 질감)
    drawGroundDetails(g, z, season, 0, 0);
    // 4) (v1.1.0 제거) 출구 바닥 화살표(>>) — 이동 길목 바닥의 화살표 그래픽은 그리지 않는다 (구역 이동 기능·exits 데이터는 그대로)
    cache = { key, canvas: cv };
    return cv;
  }

  /* ── buildings (v0.2.9 정면 탑다운 ortho front — 문이 b.ix/b.iy 와 직교 정렬; BLD_DOOR_X·BLD_MAXH 는 파일 상단으로 이동) ── */
  function buildingRect(b) {
    const A = window.AS_SPRITE; if (!A) return null;   // v1.1.3: ART() const 는 아래에서 선언되므로 직접 참조 (구역 생성 시점 호출 TDZ 방지)
    const sz = A.size('bld_' + b.style); if (!sz || !sz[0]) return null;
    const maxH = BLD_MAXH[b.style] || 228;                   // 문 앞에 서서도 건물 전체가 화면에 들어오는 높이 (≈4.75타일)
    const sc = Math.min(((b.w + 2.0) * TS) / sz[0], maxH / sz[1]);
    const aw = sz[0] * sc, ah = sz[1] * sc;
    const doorPx = b.ix * TS + TS / 2;
    const bottom = b.py + b.ph + 4;
    return { x: doorPx - (BLD_DOOR_X[b.style] || 0.5) * aw, y: bottom - ah, w: aw, h: ah, doorPx, bottom };
  }
  function drawBuilding(ctx, b, season, t, camx, camy) {
    const A = ART(); if (!A) return;
    camx = camx || 0; camy = camy || 0;
    const rc = buildingRect(b); if (!rc) return;
    const dx = rc.x - camx, dy = rc.y - camy, aw = rc.w, ah = rc.h;
    const cx = rc.doorPx - camx, bottom = rc.bottom - camy;
    ctx.fillStyle = 'rgba(20,26,12,.22)';
    ctx.beginPath(); ctx.ellipse(cx, bottom - 5, Math.min(aw * 0.46, b.pw * 0.62), 9, 0, 0, 7); ctx.fill();
    ctx.imageSmoothingEnabled = true;
    A.drawArtRect(ctx, 'bld_' + b.style, dx, dy, aw, ah);
    ctx.imageSmoothingEnabled = false;
    // 문 앞 디딤돌 힌트(입구 타일 위치 표시)
    ctx.fillStyle = 'rgba(255,244,214,.22)';
    ctx.fillRect(Math.round(b.ix * TS - camx + 6), Math.round((b.iy - 1) * TS + TS - camy - 6), TS - 12, 5);
    // 건물 이름 칩 — 문 바로 아래에 깔끔히
    ctx.save();
    ctx.font = 'bold 11px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(b.name).width + 16;
    const px0 = Math.round(cx - tw / 2), py0 = Math.round(bottom + 3);
    ctx.fillStyle = 'rgba(250,238,210,.95)'; roundRect(ctx, px0, py0, tw, 17, 6); ctx.fill();
    ctx.strokeStyle = '#7a4a20'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#4a2e17'; ctx.fillText(b.name, cx, py0 + 9);
    ctx.restore();
  }

  /* ── v0.2.8 나무 그리기 — 8종 × 계절 + 흔들림/쓰러짐/그루터기/묘목 ──
     opt: { sp:'oak'..'star', stage:2 나무 · 1 묘목 · 0 그루터기, shake:0..1, alpha:1, fall:0..1, scale:1 }
     좌표 규약: (cx, bottom) = 밑둥 중앙(밑둥 바닥). 기본 크기 128×144 셀. */
  const TREE_DRAW = { w: 128, h: 144, ax: 64, ay: 142 };
  function treeArtName(sp, season) {
    const k = sp === 'palm' || sp === 'star' ? sp : (season > 0 ? sp + '_' + season : sp);
    return k;
  }
  function drawTreeSprite(ctx, sp, season, cx, bottom, scale, opt) {
    const A = ART(); if (!A) return;
    const im = A.img && A.img('trees'); const M = window.AS_MANIFEST || {};
    const r = (M.tree || {})[treeArtName(sp, season)] || (M.tree || {})[sp]; if (!r || !im) return;
    const sc = scale || 1;
    const w = r[2] * sc, h = r[3] * sc;
    const ox = cx - (TREE_DRAW.ax / TREE_DRAW.w) * w, oy = bottom - (TREE_DRAW.ay / TREE_DRAW.h) * h;
    ctx.save();
    if (opt) {
      if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
      if (opt.fall) {   // 쓰러짐: 밑둥을 축으로 회전 + 살짝 페이드
        ctx.translate(cx, bottom);
        ctx.rotate(opt.fall * (Math.PI / 2) * (opt.fallDir || 1) * 0.92);
        ctx.translate(-cx, -bottom);
        ctx.globalAlpha = (opt.alpha != null ? opt.alpha : 1) * (1 - opt.fall * 0.55);
      }
      if (opt.shake) { ctx.translate(Math.sin((opt.shake || 0) * 34) * 3.2 * (opt.shake), 0); }
    }
    ctx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(ox), Math.round(oy), Math.round(w), Math.round(h));
    ctx.restore();
  }
  /* 기존 이름 유지 (다른 코드 호환): drawTree(ctx, ch, tx, ty, season, t, camx, camy, opt) */
  function drawTree(ctx, ch, tx, ty, season, t, camx, camy, opt) {
    const sp = TREE_SPECIES[ch]; if (!sp) return;
    camx = camx || 0; camy = camy || 0;
    const opt2 = opt || {};
    const cx = tx * TS + TS / 2 - camx, bottom = ty * TS + TS + 8 - camy;
    // 밑둥 그림자
    ctx.save(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(20,26,12,.26)';
    ctx.beginPath(); ctx.ellipse(cx, bottom - 5, opt2.scale ? 20 * opt2.scale + 6 : 26, opt2.scale ? 5 * opt2.scale + 2 : 8, 0, 0, 7); ctx.fill();
    ctx.restore();
    if (opt2.stage === 0) { drawStump(ctx, cx, bottom, sp.id, season, opt2); return; }
    const sway = Math.sin((t || 0) * 1.05 + tx * 0.7 + ty * 0.4) * (opt2.big ? 0.9 : 1.5);
    ctx.save(); ctx.translate(sway, 0);
    drawTreeSprite(ctx, sp.art, season, cx, bottom, opt2.scale || 1, opt2);
    ctx.restore();
    // 별빛 신목: 반짝이는 별가루
    if (sp.id === 'star' && opt2.stage !== 1) {
      for (let i = 0; i < 6; i++) {
        const a = (t || 0) * 1.3 + i * 1.047;
        const px = cx + Math.cos(a) * (28 + (i % 2) * 12), py = bottom - 90 - (i % 3) * 16 + Math.sin(a * 1.7) * 8;
        const al = 0.45 + 0.5 * Math.abs(Math.sin((t || 0) * 2.4 + i * 1.5));
        ctx.fillStyle = `rgba(255,240,170,${al})`; ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
        ctx.fillStyle = `rgba(255,255,255,${al * 0.8})`; ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
      }
    }
  }
  function drawStump(ctx, cx, bottom, spId, season, opt) {
    const A = ART(); if (!A) return;
    const isPalm = spId === 'palm', isStar = spId === 'star';
    // 그루터기: atlas 'stump' 아트 + 종별 색조 포인트
    A.drawArt(ctx, 'stump', cx, bottom + 2, 1.1);
    if (isStar) { ctx.fillStyle = 'rgba(214,190,255,.85)'; ctx.fillRect(cx - 3, bottom - 20, 2, 2); ctx.fillRect(cx + 6, bottom - 14, 2, 2); ctx.fillRect(cx + 1, bottom - 26, 2, 2); }
    if (isPalm) { ctx.fillStyle = 'rgba(120,170,80,.7)'; ctx.fillRect(cx - 9, bottom - 6, 5, 2); ctx.fillRect(cx + 4, bottom - 4, 5, 2); }
    if (opt && opt.shake) { /* 흔들림은 상위에서 처리 */ }
  }

  /* ── props ── */
  const PROP_ART = { bin: 'bin', lamp: 'lamp', stall: 'stall', bench: 'bench', crate: 'crate', barrel: 'barrel', sign: 'sign', signpost: 'signpost', flowerbed: 'flowerbed', beehive: 'beehive', scarecrow: 'scarecrow', pmail: 'pmail', lantern: 'lantern', parasol: 'parasol', boat: 'boat', fountain: 'fountain', sheep: 'sheep', cow: 'cow', chicken: 'chicken', guild: 'stall', questboard: 'questboard', calendar: 'calendar_board' };
  /* v1.3.2 — 북쪽 절벽 광산 동굴 입구 (별도 에셋 assets/art/mine_entrance.webp · AS_MANIFEST.mineEntrance = [x, y, w, h])
     · prop('mine_entrance', 18, 1, { w: 6, h: 4 }) 의 그리기 중심 cx=1008px · 바닥 bottom=245px 에 그대로 그린다
     · 깊이 정렬 (ty+ph)×TS+5 = 245 는 drawProp 공통 규칙을 따르므로 출입 타일(20,5)·(21,5)에 선 플레이어보다 뒤에 그려진다 */
  function drawMineEntrance(ctx, cx, bottom) {
    const A = ART(); const im = A && A.img ? A.img('mine_entrance') : null;
    const r = (window.AS_MANIFEST || {}).mineEntrance;
    if (!im || !im.naturalWidth || !r) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(cx - r[2] / 2), Math.round(bottom - r[3]), r[2], r[3]);
  }
  /* v1.3.2 — 광산 동굴 입구 아트(mine_entrance.webp) bbox 와 겹치는 나무·바위·장식을 입구 앞에서 정리 (hill 전용) */
  function filterMineGate(z) {
    if (!z || z.id !== 'hill') return 0;
    const r = (window.AS_MANIFEST || {}).mineEntrance;
    const w = (r && r[2]) || 303, h = (r && r[3]) || 240;
    const cx = (MINE_GATE.tx + MINE_GATE.w / 2) * TS, bottom = (MINE_GATE.ty + MINE_GATE.h) * TS + 5;
    const rect = { x0: cx - w / 2 - 8, x1: cx + w / 2 + 8, y0: bottom - h - 6, y1: bottom + 2 };
    const hit = (x0, y0, x1, y1) => x1 > rect.x0 && x0 < rect.x1 && y1 > rect.y0 && y0 < rect.y1;
    let removed = 0;
    if (z.trees && z.trees.length) {
      const gone = new Set();
      z.trees.forEach(tr => { const bb = treeBBoxPx(tr); if (hit(bb.x0, bb.y0, bb.x1, bb.y1)) gone.add(tr.tx + ',' + tr.ty); });
      if (gone.size) {
        removed += gone.size;
        z.trees = z.trees.filter(tr => !gone.has(tr.tx + ',' + tr.ty));
        gone.forEach(k => { const cc = k.split(','); const x = +cc[0], y = +cc[1]; z.tiles[y][x] = (z.treeBase && z.treeBase[k]) || 'g'; if (z.treeBase) delete z.treeBase[k]; });
        z.treeMap = {}; z.trees.forEach((tr, i) => z.treeMap[tr.tx + ',' + tr.ty] = i);
      }
    }
    if (z.rocks && z.rocks.length) {
      const before = z.rocks.length;
      z.rocks = z.rocks.filter(r2 => !hit(r2[0] * TS - 4, r2[1] * TS, r2[0] * TS + TS + 8, r2[1] * TS + TS));
      if (z.rocks.length !== before) { removed += before - z.rocks.length; z.rockMap = {}; z.rocks.forEach((r2, i) => z.rockMap[r2[0] + ',' + r2[1]] = i); }
    }
    if (z.deco && z.deco.length) {
      const before = z.deco.length;
      z.deco = z.deco.filter(d => !hit(d[0] * TS - 8, d[1] * TS - 8, (d[0] + 1) * TS + 8, (d[1] + 1) * TS + 4));
      removed += before - z.deco.length;
    }
    return removed;
  }
  const PROP_LABEL = { guild: '⚔️ 헌터 길드', calendar: '🗓️ 달력판 — 축제·생일' };
  function drawProp(ctx, p, t, season, camx, camy) {
    const A = ART(); if (!A) return;
    camx = camx || 0; camy = camy || 0;
    const pw = p.w || 1, ph = p.h || 1;
    const cx = (p.tx + pw / 2) * TS - camx, bottom = (p.ty + ph) * TS + 5 - camy;
    if (p.type === 'mine_entrance') { drawMineEntrance(ctx, cx, bottom); return; }   // v1.3.2 — 북쪽 절벽 광산 동굴 입구
    const name = PROP_ART[p.type]; if (!name) return;
    let bob = 0;
    if (p.type === 'sheep' || p.type === 'cow') bob = Math.sin(t * 2 + p.tx * 1.3) * 0.8;
    else if (p.type === 'chicken') bob = Math.sin(t * 5 + p.tx * 2) * 1.0;
    else if (p.type === 'boat') bob = Math.sin(t * 1.6 + p.tx) * 1.8;
    if (p.type !== 'boat' && p.type !== 'fountain') {
      ctx.fillStyle = 'rgba(20,26,12,.26)';
      ctx.beginPath(); ctx.ellipse(cx, bottom - 4, Math.min(52, 10 + (p.type === 'stall' ? 16 : p.type === 'parasol' ? 12 : p.type === 'questboard' ? 42 : p.type === 'calendar' ? 16 : 4)), 5, 0, 0, 7); ctx.fill();
    }
    if (p.type === 'boat') {
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(cx, bottom - 8 + bob, 44, 8, 0, 0, 7); ctx.fill();
    }
    A.drawArt(ctx, name, cx, bottom + bob, 1);
    if (p.type === 'signpost' && p.label) {
      ctx.save();
      ctx.font = 'bold 10px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lab = p.label; const tw = ctx.measureText(lab).width + 14; const py0 = bottom - 10 + bob;
      ctx.fillStyle = 'rgba(250,238,210,.95)'; roundRect(ctx, Math.round(cx - tw / 2), py0, tw, 16, 6); ctx.fill();
      ctx.strokeStyle = '#7a4a20'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#4a2e17'; ctx.fillText(lab, cx, py0 + 8.5);
      ctx.restore();
    }
    if (PROP_LABEL[p.type]) {
      ctx.save();
      ctx.font = 'bold 11px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lab = PROP_LABEL[p.type]; const tw = ctx.measureText(lab).width + 16; const py0 = bottom - 10 + bob;
      ctx.fillStyle = 'rgba(250,238,210,.96)'; roundRect(ctx, Math.round(cx - tw / 2), py0, tw, 17, 6); ctx.fill();
      ctx.strokeStyle = '#7a4a20'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#4a2e17'; ctx.fillText(lab, cx, py0 + 9);
      ctx.restore();
    }
    if (p.type === 'fountain') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + t * 1.8, r = 18 + (i % 2) * 8;
        ctx.fillStyle = 'rgba(225,248,255,' + (0.55 + 0.35 * Math.sin(t * 3 + i)) + ')';
        ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(bottom - 88 + Math.abs(Math.sin(a + t * 2)) * 16), 2, 2);
      }
    }
  }

  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  return { TS, W, H, ZONES, MAP_ZONES, INTERIOR_IDS, homeOf, walkable, tileAt, buildingAt, propAt, validate, buildTerrain, invalidateTerrain, drawProp, drawBuilding, buildingRect, buildingKeepoutPx, treeBBoxPx, filterBuildingOverlaps, BLD_DOOR_X, CABIN2, CABIN2_REGION, setCabin2, cabin2, drawTree, drawTreeSprite, drawStump, tileVariant, groundVariant, groundAt, h2, roundRect,
    TREE_SPECIES, TREE_BY_ID, TREE_CH_BY_ID, isTreeCh, TREE_DRAW, treeArtName, connected, drawTileUnused: null };
})();
