/* ══════════ 《어나더 시즌》 v1.0.0 — 최종 완성작 마스터 모듈 ══════════
   v0.3.0~v1.0.0 로드맵 전체: 농장 설비·가축·집 증축·광산/무한 유적·품질·수집·사운드·엔드게임
   game.js / ui.js / world.js 의 공개 API(G, UI, AS_WORLD, AS_DATA, AS_SPRITE) 위에 얹는다. */
window.AS100 = (function () {
  const D = window.AS_DATA, Wd = window.AS_WORLD, G = window.G, UI = window.UI, SP = window.AS_SPRITE;
  const TS = Wd.TS;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const chance = q => Math.random() < q;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const A = {};
  function sfx(n) { try { sfxFn(n); } catch (e) { } }
  function addPhoto(id, title, desc, emoji) { if (A.addPhoto) A.addPhoto(id, title, desc, emoji); }

  /* ═══════════ 1. 데이터 확장 ═══════════ */
  const ITEMS = D.ITEMS;
  function def(id, name, emoji, sell, cat, extra) { ITEMS[id] = Object.assign({ id, name, emoji, sell, cat }, extra || {}); }

  /* ── 주괴·가공품 ── */
  def('copper_bar', '구리 주괴', '🧱', 60, 'material', { desc: '용광로에서 구리 광석을 녹여 만든 주괴.' });
  def('iron_bar', '철 주괴', '⛓️', 120, 'material', { desc: '용광로에서 철 광석을 녹여 만든 단단한 주괴.' });
  def('gold_bar', '금 주괴', '🪙', 250, 'material', { desc: '반짝이는 금빛 주괴. 고급 제작과 인챈트에 쓰인다.' });
  def('cheese', '치즈', '🧀', 230, 'food', { desc: '우유를 가공해 만든 부드러운 치즈.' });
  def('mayo', '마요네즈', '🥫', 190, 'food', { desc: '달걀을 부드럽게 가공한 크리미한 마요네즈.' });
  def('pickles', '절임 채소', '🥒', 300, 'food', { desc: '숙성통에서 절인 아삭한 채소 절임.' });
  def('aged_wine', '숙성 와인', '🍾', 1200, 'wine', { desc: '오크통에서 오래 숙성해 깊은 향을 담은 와인.' });
  def('honey_cherry', '벚꽃 꿀', '🌸', 280, 'forage', { desc: '벚꽃밭 벌통에서 모은 향긋한 꽃꿀.' });
  def('honey_lavender', '라벤더 꿀', '💜', 280, 'forage', { desc: '라벤더 향이 감도는 보라빛 꿀.' });
  def('hay', '건초', '🌾', 10, 'material', { desc: '가축의 먹이. 잡화점에서 사거나 풀밭에서 얻어요.' });
  def('stardust', '별가루', '✨', 160, 'material', { desc: '유성우의 밤에 떨어진 반짝이는 별가루.' });
  def('treasure_map', '보물 지도', '🗺️', 90, 'material', { desc: '보물섬의 발굴 지점을 알려 주는 낡은 지도.' });

  /* ── 장비·반지·토템 (v1.1.4: 새총은 ITEMS 아이템에서 4계열 무기 20종(SWORDS.sling)으로 승격) ── */
  const RINGS = {
    ring_sun:     { id: 'ring_sun',     name: '태양의 반지',   emoji: '☀️', desc: '이동 속도 +12% · 햇살처럼 빠르게!',  sell: 0 },
    ring_fortune: { id: 'ring_fortune', name: '행운의 반지',   emoji: '🍀', desc: '품질·희귀 드롭 확률 대폭 상승',        sell: 0 },
    ring_miner:   { id: 'ring_miner',   name: '광부의 반지',   emoji: '⛏️', desc: '광석 2배 확률 +20% · 채광 XP +',        sell: 0 },
    ring_warrior: { id: 'ring_warrior', name: '전사의 반지',   emoji: '⚔️', desc: '공격 피해 +35%',                        sell: 0 },
  };
  D.RINGS = RINGS; D.RING_ORDER = Object.keys(RINGS);
  Object.values(RINGS).forEach(r => def(r.id, r.name, r.emoji, r.sell, 'ring', { desc: r.desc }));

  const TOTEMS = {
    totem_spring: { zone: 'square', name: '봄의 토템', emoji: '🌸', desc: '마을 광장으로 즉시 워프' },
    totem_summer: { zone: 'harbor', name: '여름의 토템', emoji: '🌊', desc: '벚꽃 항구로 즉시 워프' },
    totem_autumn: { zone: 'orchard', name: '가을의 토템', emoji: '🍂', desc: '과수원·목장으로 즉시 워프' },
    totem_winter: { zone: 'hill',   name: '겨울의 토템', emoji: '❄️', desc: '별빛 언덕으로 즉시 워프' },
  };
  D.TOTEMS = TOTEMS;
  Object.keys(TOTEMS).forEach(id => { ITEMS[id] = { id, name: TOTEMS[id].name, emoji: TOTEMS[id].emoji, sell: 150, cat: 'totem', desc: TOTEMS[id].desc, totem: TOTEMS[id].zone }; });

  /* ── 농장 설비 13종 (제작해서 핫바에서 골라 설치) ── */
  const MACHINES = {
    m_chest:    { t: 'chest',    name: '상자',        emoji: '📦', desc: '보관함 24칸 · 여러 개 설치 가능', solid: true,  ing: { wood: 8 } },
    m_furnace:  { t: 'furnace',  name: '용광로',      emoji: '🔥', desc: '광석 2 + 석탄 1 → 주괴 1 (즉시 제련)', solid: true, ing: { stone: 10, copper: 2 } },
    m_keg:      { t: 'keg',      name: '절임·숙성통', emoji: '🛢️', desc: '작물→절임 · 술→숙성 와인 (하룻밤)', solid: true, ing: { wood: 10, copper_bar: 1 } },
    m_dairy:    { t: 'dairy',    name: '가공기',      emoji: '🥛', desc: '우유→치즈 · 달걀→마요네즈 (하룻밤)', solid: true, ing: { copper_bar: 1, wood: 4 } },
    m_tapper:   { t: 'tapper',   name: '수액 채취기', emoji: '🍯', desc: '나무에 설치 → 매일 수액·단풍당 (하룻밤)', solid: false, ing: { wood: 4, copper_bar: 1 } },
    m_scarecrow: { t: 'scarecrow', name: '허수아비',  emoji: '🎃', desc: '까마귀가 다 자란 작물을 먹지 못하게 막아요', solid: true, ing: { wood: 6, cloth: 2 } },
    m_beehive:  { t: 'beehive',  name: '벌통',        emoji: '🐝', desc: '매일 꿀 생산 · 근처 꽃에 따라 벚꽃꿀·라벤더꿀', solid: true, ing: { wood: 6, honey: 1 } },
    m_crabpot:  { t: 'crabpot',  name: '통발',        emoji: '🦀', desc: '물가에 설치 → 매일 어획물 (하룻밤)', solid: false, ing: { wood: 4, cloth: 1 } },
    m_fence:    { t: 'fence',    name: '울타리',      emoji: '🪵', desc: '농장 장식용 울타리', solid: true, ing: { wood: 2 } },
    m_path_stone: { t: 'path_stone', name: '돌길',    emoji: '🧱', desc: '농장 장식용 돌길 조각', solid: false, ing: { stone: 2 } },
    m_path_wood: { t: 'path_wood', name: '나무길',    emoji: '🟫', desc: '농장 장식용 나무길 조각', solid: false, ing: { wood: 1 } },
    m_fert_basic: { t: 'fert_basic', name: '일반 비료', emoji: '🌿', desc: '밭에 뿌리면 물만 줘도 +1 성장 (1회)', solid: false, ing: { weed: 3, sap: 1 } },
    m_fert_quality: { t: 'fert_quality', name: '고급 비료', emoji: '💎', desc: '밭에 뿌리면 고급 품질 확률 대폭 상승', solid: false, ing: { hay: 2, slimegel: 2 } },
  };
  D.MACHINES = MACHINES;
  Object.keys(MACHINES).forEach(id => { const m = MACHINES[id]; def(id, m.name, m.emoji, 0, 'machine', { desc: m.desc, machine: m.t }); });

  /* ── 가구 9종 (자유 배치) — v1.1.7: 나무 스툴(furn_stool) 추가 · furniture.webp 16비트 도트 오브젝트로 배치 ── */
  const FURN = {
    /* v1.1.3 스타듀밸리 기준 물가 */
    furn_chair: { name: '나무 의자', emoji: '🪑', price: 1500 },
    furn_stool: { name: '나무 스툴', emoji: '🪑', price: 800 },
    furn_table: { name: '식탁', emoji: '🍽️', price: 3000 },
    furn_sofa:  { name: '소파', emoji: '🛋️', price: 5000 },
    furn_rug:   { name: '러그', emoji: '🟥', price: 2000 },
    furn_lamp:  { name: '스탠드 램프', emoji: '🪔', price: 2400 },
    furn_shelf: { name: '서재 책장', emoji: '📚', price: 4200 },
    furn_piano: { name: '피아노', emoji: '🎹', price: 12000 },
    furn_plant: { name: '화분', emoji: '🪴', price: 1000 },
  };
  D.FURN = FURN;
  Object.keys(FURN).forEach(id => def(id, FURN[id].name, FURN[id].emoji, Math.round(FURN[id].price * 0.5), 'furniture', { desc: '가구 · 어디든 자유 배치 (핫바에서 골라 설치)' }));
  /* v1.1.7 가구 아이템 → furniture.webp 아트 · 충돌 박스(기준점 x,발밑 y 기준 상대 px) · 앉을 수 있는 가구 */
  /* v1.1.8 의자(furn_chair)는 핫바에서 배치할 때 캐릭터가 보고 있는 방향(state.dir)의 의자 아트로 놓인다 —
     down → f_chair_down / up → f_chair_up / left → f_chair_left / right → f_chair_right.
     앉는 방향(sit.face)과 앉은 뒤 일어설 자리(stand)도 그 방향에 맞춰 함께 만든다(기본 의자 4개의 sit 규격과 동일). */
  const CHAIR_DIRS = ['down', 'up', 'left', 'right'];
  const CHAIR_ART = { down: 'f_chair_down', up: 'f_chair_up', left: 'f_chair_left', right: 'f_chair_right' };
  const CHAIR_SIT = {
    down:  { face: 'down',  stand: [0, -30] },
    up:    { face: 'up',    stand: [0, 18] },
    left:  { face: 'left',  stand: [-2, 22] },
    right: { face: 'right', stand: [2, 22] },
  };
  const CHAIR_DIR_KO = { down: '아래', up: '위', left: '왼쪽', right: '오른쪽' };
  const FURN_ART = { furn_chair: 'f_chair_down', furn_table: 'f_table', furn_stool: 'f_stool', furn_rug: 'f_rug', furn_plant: 'f_plant', furn_shelf: 'f_bookshelf' };
  const FURN_SOLID = { f_chair_down: [-18, -22, 18, -2], f_chair_up: [-18, -22, 18, -2], f_chair_left: [-18, -22, 18, -2], f_chair_right: [-18, -22, 18, -2], f_table: [-60, -72, 60, -4], f_stool: [-14, -12, 14, -2], f_plant: [-16, -14, 16, -2], f_bookshelf: [-36, -28, 36, -2] };
  const FURN_SITTABLE = { furn_chair: 1, furn_stool: 1 };
  A.FURN_ART = FURN_ART; A.FURN_SITTABLE = FURN_SITTABLE; A.CHAIR_ART = CHAIR_ART; A.CHAIR_SIT = CHAIR_SIT;
  A.chairArtFor = (dir) => CHAIR_ART[dir] || CHAIR_ART.down;

  /* ── 열대 작물 3종 (보물섬) ── */
  const TROPIC = {
    pineapple: { name: '파인애플', emoji: '🍍', season: 1, days: 5, sell: 680, seedPrice: 350, item: 'pineapple', seed: 'seed_pineapple', regrow: false, island: true },
    mango:     { name: '망고',     emoji: '🥭', season: 1, days: 5, sell: 300, seedPrice: 200, item: 'mango', seed: 'seed_mango', regrow: true, island: true },
    banana:    { name: '바나나',   emoji: '🍌', season: 1, days: 4, sell: 220, seedPrice: 150,  item: 'banana', seed: 'seed_banana', regrow: true, island: true },
  };
  Object.keys(TROPIC).forEach(k => {
    const c = TROPIC[k]; D.CROPS[k] = c;
    def(c.item, c.name, c.emoji, c.sell, 'crop', { desc: '보물섬의 햇살을 머금은 열대 작물' });
    def(c.seed, c.name + ' 씨앗', '🌱', Math.floor(c.seedPrice / 2), 'seed', { crop: k, desc: '보물섬 흙에서 잘 자라는 열대 씨앗' });
  });
  const codexCrop = D.CODEX.find(c => c.id === 'crop'); if (codexCrop) codexCrop.items = Object.keys(D.CROPS).map(k => D.CROPS[k].item);

  /* ── 전설 물고기 5대장 (보물섬) ── */
  const LEGEND_FISH = [
    ['rainbow_bream', '무지개 도미', '🐠', 1500, 60, 90],
    ['golden_tuna',   '황금 참치',   '🐟', 2200, 90, 140],
    ['moonfish',      '달빛 개복치', '🐡', 2800, 80, 120],
    ['deep_king',     '심해 용왕',   '🐉', 3600, 110, 170],
    ['star_dragon',   '별빛 해룡',   '✨', 5000, 120, 190],
  ];
  LEGEND_FISH.forEach(([id, name, emoji, sell, a, b]) => {
    def(id, name, emoji, sell, 'fish', { desc: '보물섬 바다에만 사는 전설의 물고기 5대장', legend: true });
    D.FISH.push({ id, w: 1.0, size: [a, b], island: true, legend: true });
  });
  const codexFish = D.CODEX.find(c => c.id === 'fish'); if (codexFish) LEGEND_FISH.forEach(([id]) => codexFish.items.push(id));

  /* ── 유물 30종 (도서관 박물관 기증) ── */
  const ARTIFACT_NEW = [
    ['amber', '호박 화석', '🟠'], ['arrowhead', '돌 화살촉', '🏹'], ['claypot', '고대 토기', '🏺'], ['goldmask', '황금 가면', '🎭'],
    ['ancient_scroll', '고대 두루마리', '📜'], ['crown_frag', '왕관 조각', '👑'], ['silver_spoon', '은 수저', '🥄'], ['compass_old', '낡은 나침반', '🧭'],
    ['idol', '별빛 우상', '🗿'], ['shell_horn', '조개 나팔', '🐚'], ['bronze_bell', '청동 종', '🔔'], ['carved_bone', '새김 뼈', '🦴'],
    ['map_frag', '낡은 해도 조각', '🗺️'], ['gem_eye', '보석 눈알', '👁️'], ['music_box', '오래된 오르골', '🎵'], ['tea_set', '고대 찻잔', '🍵'],
    ['lens_old', '오래된 렌즈', '🔍'], ['feather_quill', '깃펜', '🪶'], ['stone_tablet', '문자 석판', '📋'], ['sailor_badge', '선장의 훈장', '🎖️'],
    ['ring_ancient', '고대 반지', '💍'], ['star_coin', '별빛 주화', '🪙'], ['dragon_scale', '용의 비늘', '🐉'], ['crystal_skull', '수정 해골', '💀'],
    ['puzzle_box', '비밀 상자', '🧩'], ['anchor_old', '낡은 닻', '⚓'], ['lighthouse_key', '등대의 열쇠', '🗝️'],
  ];
  ARTIFACT_NEW.forEach(([id, name, emoji]) => def(id, name, emoji, 300, 'artifact', { desc: '도서관 박물관에 기증할 수 있는 귀한 유물' }));
  ['goldmask', 'crown_frag', 'idol', 'crystal_skull', 'dragon_scale'].forEach(id => { ITEMS[id].sell = 550; });   // v1.1.3 고급 유물 550
  const ARTIFACTS = ['fossil', 'oldcoin', 'oldkey'].concat(ARTIFACT_NEW.map(x => x[0]));
  D.ARTIFACTS = ARTIFACTS;
  const codexMin = D.CODEX.find(c => c.id === 'mineral'); if (codexMin) ARTIFACTS.forEach(id => { if (!codexMin.items.includes(id)) codexMin.items.push(id); });

  /* ── 12궁 별자리 ── */
  D.CONSTELLATIONS = [
    ['aries', '양자리', '♈'], ['taurus', '황소자리', '♉'], ['gemini', '쌍둥이자리', '♊'], ['cancer', '게자리', '♋'],
    ['leo', '사자자리', '♌'], ['virgo', '처녀자리', '♍'], ['libra', '천칭자리', '♎'], ['scorpio', '전갈자리', '♏'],
    ['sagittarius', '사수자리', '♐'], ['capricorn', '염소자리', '♑'], ['aquarius', '물병자리', '♒'], ['pisces', '물고기자리', '♓'],
  ];

  /* ── 상점 보강 ── */
  if (D.SHOPS && D.SHOPS.general) {
    const tool = D.SHOPS.general.tool;
    ['apple_seed', 'peach_pit', 'cherry_pit', 'coconut', 'starseed', 'hay', 'seed_pineapple', 'seed_mango', 'seed_banana'].forEach(id => { if (!tool.includes(id)) tool.push(id); });
    const ti = tool.indexOf('sling'); if (ti >= 0) tool.splice(ti, 1);   // v1.1.4 — 새총은 잡화점 '⚔️ 무기' 탭(D.SHOPS.general.sword)에서 판매
  }
  if (D.SHOPS && D.SHOPS.bakery) { ['cheese', 'mayo', 'pickles'].forEach(id => { if (!D.SHOPS.bakery.food.includes(id)) D.SHOPS.bakery.food.push(id); }); }

  /* ── 의뢰판 풀 ── */
  const QUEST_POOL = [
    { item: 'turnip', n: 4, reward: 260 }, { item: 'strawberry', n: 3, reward: 320 }, { item: 'potato', n: 4, reward: 300 },
    { item: 'anchovy', n: 3, reward: 220 }, { item: 'bream', n: 1, reward: 280 }, { item: 'wood', n: 8, reward: 300 },
    { item: 'stone', n: 8, reward: 260 }, { item: 'slimegel', n: 3, reward: 300 }, { item: 'herb', n: 4, reward: 240 },
    { item: 'flower', n: 4, reward: 240 }, { item: 'milk', n: 2, reward: 320 }, { item: 'egg', n: 2, reward: 280 },
    { item: 'copper', n: 4, reward: 300 }, { item: 'coal', n: 4, reward: 240 }, { item: 'bread', n: 2, reward: 280 },
    { item: 'tomato', n: 3, reward: 320 }, { item: 'corn', n: 3, reward: 360 }, { item: 'pumpkin', n: 2, reward: 380 },
  ];

  /* ── 주민 서브 스토리 퀘스트 ── */
  const SUBQ = [
    { id: 'sq_noah',    vid: 'noah',    title: '노아의 새 지붕',     heart: 400,  need: { wood: 8, hardwood: 1 }, reward: 700, rewardItem: 'ring_fortune', story: '노아가 헛간 지붕을 함께 올려 달라고 해요. 통나무를 나르자 그는 별을 세던 밤 이야기를 꺼냈어요. "당신도 밤하늘을 보러 자주 오세요."' },
    { id: 'sq_chloe',   vid: 'chloe',   title: '클로에의 타르트',   heart: 400,  need: { strawberry: 4, milk: 2 }, reward: 600, rewardItem: 'furn_table', story: '클로에가 새 타르트를 시험 삼아 구워 줬어요. 딸기와 우유의 비율을 맞추느라 며칠을 고민했대요.' },
    { id: 'sq_serena',  vid: 'serena',  title: '세레나의 옛 기록', heart: 500,  need: { oldcoin: 1, fossil: 1 }, reward: 900, rewardItem: 'starcrystal', story: '세레나가 도서관 서고 깊은 곳에서 찾은 옛 기록을 펼쳐 보였어요. 성소의 비석은 이 계곡의 첫 축제를 노래하고 있었어요.' },
    { id: 'sq_brianna', vid: 'brianna', title: '브리아나의 불꽃',   heart: 500,  need: { iron: 4, coal: 4 }, reward: 800, rewardItem: 'copper_bar', story: '브리아나가 대장간 불을 지피며 "네 손은 장인의 손이야"라며 직접 두드리는 법을 가르쳐 줬어요.' },
    { id: 'sq_peter',   vid: 'peter',   title: '선장의 옛 항해담',  heart: 400,  need: { salmon: 2, squid: 2 }, reward: 750, rewardItem: 'treasure_map', story: '피터 선장이 술 한잔 곁들이듯 안개 너머 보물섬에 다녀온 이야기를 들려줬어요. "욕심 없는 낚시꾼만 그 섬에 닿지."' },
    { id: 'sq_celeste', vid: 'celeste', title: '셀레스테의 혜성',   heart: 500,  need: { amethyst: 2, starstardust_placeholder: 0 }, reward: 900, rewardItem: 'ring_sun', story: '셀레스테와 밤하늘을 오래 바라봤어요. 그녀는 "별은 제자리를 찾아가는 법"이라며 미소 지었어요.' },
    { id: 'sq_edward',  vid: 'edward',  title: '에드워드의 온실',   heart: 400,  need: { flower: 5, herb: 5, lavender: 2 }, reward: 800, rewardItem: 'm_beehive', story: '에드워드가 온실에 새로 들인 희귀 꽃의 이름을 알려 줬어요. "이 꽃은 함께 돌보는 사람에게만 피어납니다."' },
    { id: 'sq_vincent', vid: 'vincent', title: '빈센트의 의자',     heart: 400,  need: { wood: 10, cloth: 3 }, reward: 850, rewardItem: 'furn_piano', story: '빈센트가 나무결을 쓰다듬으며 말했어요. "좋은 가구는 만든 사람의 정성이 백 년을 갑니다. 당신의 농가도 그렇게 오래 남기를."' },
  ].map(q => { if (q.need.starstardust_placeholder != null) delete q.need.starstardust_placeholder; if (q.id === 'sq_celeste') q.need = { amethyst: 2, stardust: 1 }; return q; });
  D.SUBQ = SUBQ;

  /* ── 집 증축 비용 ── */
  D.HOUSE = {
    2: { name: '2단계 — 침실·부엌 확장', cost: { gold: 10000, wood: 250, hardwood: 30 }, desc: '넓은 침실과 부엌이 생겨 집에서 바로 요리·양조를 할 수 있어요.' },
    3: { name: '3단계 — 지하 숙성실·아기방', cost: { gold: 50000, hardwood: 80, starcrystal: 5 }, desc: '오크통이 놓인 지하 숙성실과 아기방이 생겨요.' },
  };
  /* 큰 집을 위한 온실 화단 8칸 (우리 농장 온실 전용) */
  D.GH2_TILES = (D.GH_TILES || [[3, 6], [4, 6], [7, 6], [8, 6], [3, 8], [4, 8], [7, 8], [8, 8]]).map(t => t.slice());

  /* ── 허브 스타일 ── */
  if (!document.getElementById('v100-style')) {
    const st = document.createElement('style'); st.id = 'v100-style';
    st.textContent = `
    .v100-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
    .v100-card{display:flex;align-items:center;gap:8px;border-radius:12px;border:2px solid #b98a55;background:linear-gradient(#fbf0d6,#f0dfb8);padding:7px 9px;font-size:12px;color:var(--ink)}
    .v100-card .vico{flex:none;width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:24px;background:radial-gradient(circle at 35% 30%, #fff6dc, #e8c88e 70%);border:2px solid #b98a55}
    .v100-card .vt{flex:1;min-width:0}
    .v100-card .vt b{display:block;font-family:var(--font-title);font-weight:400;font-size:13.5px;line-height:1.15}
    .v100-card .vt small{display:block;font-size:11px;color:#7a5632;line-height:1.3}
    .v100-card button{flex:none}
    .v100-note{border-radius:12px;border:2px dashed #c79a5c;background:#fff7e2;padding:7px 10px;font-size:12px;color:var(--ink);margin-bottom:9px;line-height:1.5}
    .v100-tabs{display:flex;gap:6px;margin-bottom:9px;flex-wrap:wrap}
    .v100-tabs .tab{min-height:40px;padding:4px 12px;border-radius:12px 12px 4px 4px;border:2px solid var(--wood-l);background:linear-gradient(#f1dfb6,#e0c58f);font-family:var(--font-title);font-size:13px;color:var(--ink);cursor:pointer}
    .v100-tabs .tab.on{background:linear-gradient(#fff1c2,#f4c766);border-color:#8a5518;box-shadow:0 3px 0 #8a5518}
    .v100-bar{height:12px;border-radius:7px;background:#d9c39a;border:1px solid #a67b48;overflow:hidden;margin:4px 0}
    .v100-bar i{display:block;height:100%;background:linear-gradient(90deg,#f0b53c,#e8734a)}
    .v100-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;margin-top:8px}
    .v100-mini{min-height:38px;padding:4px 10px;border-radius:10px;border:2px solid var(--wood);background:linear-gradient(#fbf0d6,#eed9ac);font-size:12px;color:var(--ink);cursor:pointer;font-family:var(--font-ui)}
    .v100-mini:active{transform:translateY(2px)}
    .v100-mini.on,.v100-mini.gold{background:linear-gradient(#ffe6a0,#f3be57);border-color:#8a5518}
    .v100-mini:disabled{opacity:.45;filter:grayscale(.6)}
    .v100-photo{border-radius:14px;border:3px solid var(--wood);background:linear-gradient(#fff7e2,#f3e2ba);padding:12px;text-align:center;color:var(--ink)}
    .v100-photo .pe{font-size:40px;line-height:1.1}
    .v100-photo b{display:block;font-family:var(--font-title);font-size:15px;margin:4px 0;font-weight:400}
    .v100-photo small{display:block;font-size:11px;color:#7a5632;margin-top:4px}
    .v100-pin{position:absolute;transform:translate(-50%,-50%);font-size:15px;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5));z-index:5;text-align:center;line-height:1}
    .v100-pin small{display:block;font-family:var(--font-ui);font-size:9px;background:rgba(80,48,18,.85);color:#ffe9c2;border-radius:6px;padding:1px 4px;margin-top:1px;white-space:nowrap}
    .v100-memozone{margin-top:8px;font-size:11.5px;color:var(--ink)}
    .v100-memozone b{font-family:var(--font-title);font-weight:400;font-size:13px}
    .v100-memozone .mrow{display:inline-flex;gap:3px;flex-wrap:wrap;vertical-align:middle;margin:2px 0}
    .v100-memozone .mrow span{background:#fff3d4;border:1px solid #c79a5c;border-radius:8px;padding:1px 5px}
    #hud-stam{min-width:62px;justify-content:center}
    #hud-stam.low{color:#ffb3a0}
    .v100-seq{display:flex;gap:10px;justify-content:center;margin:12px 0}
    .v100-seq button{width:64px;height:64px;border-radius:16px;font-size:30px;border:3px solid var(--wood);background:linear-gradient(#fff7e2,#f0d9a8);cursor:pointer}
    .v100-seq button.on{background:linear-gradient(#ffe6a0,#f3be57);border-color:#8a5518;box-shadow:0 0 0 4px rgba(240,181,60,.4)}
    .v100-track{position:relative;height:34px;border-radius:12px;background:#d9c39a;border:2px solid #8a5518;overflow:hidden;margin:10px 0}
    .v100-track .zone{position:absolute;top:0;bottom:0;background:rgba(110,190,110,.75)}
    .v100-track .nd{position:absolute;top:-2px;bottom:-2px;width:6px;background:#c7392b;border-radius:3px}
    `;
    document.head.appendChild(st);
  }

  A.MACHINES = MACHINES; A.FURN = FURN; A.RINGS = RINGS; A.TOTEMS = TOTEMS; A.QUEST_POOL = QUEST_POOL; A.SUBQ = SUBQ; A.ARTIFACTS = ARTIFACTS;
  A.TROPIC = TROPIC; A.LEGEND_FISH = LEGEND_FISH;
  A._helpers = { $, esc, rnd, pick, chance, clamp, def };
  // (계속 — 코어 로직은 아래에서 같은 IIFE 안에 이어짐)

  /* ═══════════ 2. 상태 확보 · 공용 헬퍼 ═══════════ */
  function ensureState() {
    const s = G.state(); if (!s) return null;
    const d = {
      machines: {}, qual: {}, animals: [], farmBuild: { barn: false, coop: false, greenhouse: false }, well: false,
      houseLv: 1, aquarium: [], museum: {}, constellations: {}, quests: null, memo: {}, photos: [],
      rings: [], ring: null, ench: { hoe: null, water: null, axe: null, pick: null }, pets: [], petHearts: {},
      pony: false, riding: false, baby: null, buffs: {}, stamina: 100, shipLog: null,
      mine: { floor: 1, maxFloor: 1, bossDead: false, ruinsBest: 0, inRuins: false },
      islandUnlocked: false, festDone: {}, subStory: {}, monument: null, tappers: {}, digs: {},
      weapons: [], mail: null,
      sound: { bgm: true, sfx: true, vol: 0.45 }, weatherSpec: null, warmthBuffDay: 0,
    };
    Object.keys(d).forEach(k => { if (s[k] == null) s[k] = JSON.parse(JSON.stringify(d[k])); });
    ['machines', 'qual', 'memo', 'museum', 'constellations', 'tappers', 'digs', 'festDone', 'subStory', 'buffs', 'petHearts'].forEach(k => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.mine || typeof s.mine !== 'object') s.mine = { floor: 1, maxFloor: 1, bossDead: false, ruinsBest: 0, inRuins: false };
    if (!s.mine.maxFloor) s.mine.maxFloor = 1;
    if (!s.farmBuild || typeof s.farmBuild !== 'object') s.farmBuild = { barn: false, coop: false, greenhouse: false };
    if (!s.ench || typeof s.ench !== 'object') s.ench = { hoe: null, water: null, axe: null, pick: null };
    if (!s.sound || typeof s.sound !== 'object') s.sound = { bgm: true, sfx: true, vol: 0.45 };
    if (!Array.isArray(s.animals)) s.animals = [];
    if (!Array.isArray(s.photos)) s.photos = [];
    if (!Array.isArray(s.pets)) s.pets = [];
    if (!Array.isArray(s.rings)) s.rings = [];
    if (!Array.isArray(s.aquarium)) s.aquarium = [];
    s.stamina = clamp(Number(s.stamina) || 0, 0, 100);
    if (s.stamina === 0 && !s.staminaSet) s.stamina = 100;
    s.staminaSet = true;
    s.houseLv = clamp(s.houseLv | 0 || 1, 1, 3);
    /* v1.1.4 — 보유 무기 · 우편함 */
    if (!Array.isArray(s.weapons)) s.weapons = [];
    if (s.sword && !s.weapons.includes(s.sword)) s.weapons.push(s.sword);
    if (!Array.isArray(s.mail)) s.mail = [];
    if (!s.mailInit) {
      s.mailInit = 1;
      if (s.daysPlayed <= 1 && !s.mail.some(m => m.id === 'welcome')) s.mail.push(welcomeMail());
    }
    return s;
  }
  A.ensureState = ensureState;
  const st = () => G.state();
  const _newGame = G.newGame, _continueSlot = G.continueSlot;
  G.newGame = function () { const r = _newGame.apply(G, arguments); try { ensureState(); } catch (e) { console.warn(e); } return r; };
  G.continueSlot = function () { const r = _continueSlot.apply(G, arguments); try { ensureState(); } catch (e) { console.warn(e); } return r; };

  function toast(t, c) { UI.toast(t, c || ''); }
  function save() { try { G.save(); } catch (e) { } }
  function gold(n) { G.goldFn(n); }
  let fxPickup = null;   // v1.3.3 — 몬스터 처치·발굴처럼 v100 안에서 바로 얻는 아이템도 자석 픽업 연출을 띄운다
  function addItem(id, n, silent) {
    G.addItem(id, n || 1, { silent: !!silent });
    if (fxPickup && G.spawnPickupFx) { try { G.spawnPickupFx(id, n || 1, fxPickup.x, fxPickup.y, (fxPickup.i++) % 5, 5); } catch (e) { } }
  }
  function has(id, n) { return (st().inv[id] || 0) >= (n || 1); }
  function canPay(cost) { const s = st(); for (const k in cost) { if (k === 'gold') { if (s.gold < cost.gold) return false; } else if ((s.inv[k] || 0) < cost[k]) return false; } return true; }
  function pay(cost) { const s = st(); for (const k in cost) { if (k === 'gold') gold(-cost.gold); else G.removeItem(k, cost[k]); } }
  function costHtml(cost) {
    const s = st();
    return Object.keys(cost).map(k => {
      const have = k === 'gold' ? s.gold : (s.inv[k] || 0), need = cost[k];
      const nm = k === 'gold' ? '💰 골드' : ((ITEMS[k] || {}).emoji + ' ' + ((ITEMS[k] || {}).name || k));
      return `<span style="display:inline-block;border-radius:8px;padding:1px 6px;border:1px solid ${have >= need ? '#7fa86a' : '#d06189'};background:${have >= need ? '#e8f5d8' : '#fbe2da'};margin:2px;font-size:11.5px">${nm} ${have}/${need}</span>`;
    }).join(' ');
  }
  function itemIcon(id, size) { return SP.itemIconHtml(id, size || 32); }

  /* ═══════════ v1.1.4 우편함 · 무기 20종 보유/장착 ═══════════ */
  function welcomeMail() {
    return { id: 'welcome', from: '릴리 · 벚꽃 우체국', icon: '💌', title: '🌸 환영해요, 새 농부님!',
      body: '어서 오세요! 벚꽃 해안 계곡의 새 농부님께 첫 선물을 보내요. 밭에 심어 보세요 — 순무 씨앗 5개! 오늘부터 좋은 계절이 시작되길 바랄게요. 🌱',
      items: [{ id: 'seed_turnip', n: 5 }], gold: 0, read: false, claimed: false, day: 1 };
  }
  function mailHasGift(m) { return !!((m.items && m.items.length) || m.gold); }
  function mailPending() {
    const s = st(); if (!s || !Array.isArray(s.mail)) return 0;
    return s.mail.filter(m => !m.read || (mailHasGift(m) && !m.claimed)).length;
  }
  A.mailPending = mailPending;
  function sendMail(m) {
    const s = st(); if (!s) return null; s.mail = s.mail || [];
    const mail = Object.assign({ id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100), icon: '✉️', read: false, claimed: false, day: s.daysPlayed || 1 }, m);
    s.mail.unshift(mail); save(); return mail;
  }
  A.sendMail = sendMail;
  function openMailbox() {
    const s = st(); if (!s) return; s.mail = s.mail || [];
    const rows = s.mail.length ? s.mail.map(m => {
      const gift = mailHasGift(m);
      const giftHtml = gift ? `<div class="mail-gift">${m.gold ? `<span class="pill gold">💰 ${m.gold} G</span>` : ''}${(m.items || []).map(it => `<span class="pill">${(ITEMS[it.id] || {}).emoji || '🎁'} ${(ITEMS[it.id] || {}).name || it.id} ×${it.n}</span>`).join(' ')}</div>` : '';
      return `<div class="mail-card ${m.read ? 'read' : 'unread'}" data-mail="${esc(m.id)}">
        <div class="mail-head"><span class="mail-ico">${m.icon || '✉️'}</span><div class="mail-tt"><b>${esc(m.title)}</b><small>${esc(m.from || '마을 우체국')} · ${m.day || 1}일째 우편</small></div>${!m.read ? '<span class="pill red">NEW</span>' : ''}</div>
        ${m.read ? `<div class="mail-body">${esc(m.body || '')}</div>${giftHtml}` : `<div class="mail-peek">💌 봉인된 편지 — 눌러서 열어 보세요</div>`}
        <div class="mail-act">${!m.read ? `<button class="v100-mini" data-mailread="${esc(m.id)}">✉️ 편지 열기</button>` : ''}${gift && !m.claimed ? `<button class="v100-mini gold" data-mailclaim="${esc(m.id)}">🎁 선물 받기</button>` : ''}${m.read && (!gift || m.claimed) ? `<button class="v100-mini" data-maildel="${esc(m.id)}">🗑️ 치우기</button>` : ''}</div>
      </div>`;
    }).join('') : `<div class="v100-note">📭 우편함이 비어 있어요. 새 편지가 오면 우리 집 앞 우체통 위에 <b>❗</b>가 뜰 거예요.</div>`;
    UI._open('v100_mail', '📮 우리 집 앞 우체통 — 우편함', `<div class="mail-list">${rows}</div>`, {
      foot: `<span class="paused-tag">읽지 않았거나 선물이 남은 우편 → 우체통 ❗</span>`,
      onMount() {
        const find = id => s.mail.find(x => x.id === id);
        document.querySelectorAll('[data-mailread]').forEach(b => b.onclick = () => { const m = find(b.dataset.mailread); if (!m) return; m.read = true; sfxFn('pop'); save(); openMailbox(); });
        document.querySelectorAll('[data-mailclaim]').forEach(b => b.onclick = () => {
          const m = find(b.dataset.mailclaim); if (!m || m.claimed) return; m.claimed = true; m.read = true; const got = [];
          if (m.gold) { gold(m.gold); got.push(`💰 ${m.gold} G`); }
          (m.items || []).forEach(it => { addItem(it.id, it.n, true); got.push(`${(ITEMS[it.id] || {}).emoji || ''} ${(ITEMS[it.id] || {}).name || it.id} ×${it.n}`); });
          if (m.id === 'welcome' && A.onWelcomeSeed) A.onWelcomeSeed();
          sfxFn('win'); G.buildHotbar(); save(); toast(`📮 우편 선물 도착! ${got.join(' · ')}`, 'gold'); openMailbox();
        });
        document.querySelectorAll('[data-maildel]').forEach(b => b.onclick = () => { s.mail = s.mail.filter(x => x.id !== b.dataset.maildel); save(); openMailbox(); });
      }
    });
  }
  A.openMailbox = openMailbox;
  function weaponOwned(id) { const s = st(); return !!(s && s.weapons && s.weapons.includes(id)); }
  function equipWeapon(id) {
    const s = st(); if (!D.SWORDS[id]) return false;
    if (!s.weapons.includes(id)) s.weapons.push(id);
    s.sword = id; G.buildHotbar(); save(); return true;
  }
  function grantWeapon(id, opt) {
    opt = opt || {}; const s = st(); if (!s) return null;
    if (!id) {
      const pool = D.WEAPON_BY_TIER[opt.tier == null ? 0 : opt.tier].filter(w => !s.weapons.includes(w));
      if (!pool.length) return null;
      id = pool[Math.floor(Math.random() * pool.length)];
    }
    const sw = D.SWORDS[id]; if (!sw) return null;
    if (!s.weapons.includes(id)) s.weapons.push(id);
    const cur = s.sword ? D.SWORDS[s.sword] : null;
    let equipped = false;
    if (!cur || sw.tier > cur.tier || (sw.tier === cur.tier && sw.dmg > cur.dmg)) { s.sword = id; equipped = true; }
    G.buildHotbar(); save();
    if (!opt.silent) toast(`${sw.tierEmoji} ${sw.tierName} 무기 — ${sw.name} 획득!${equipped ? ' (6번 무기 칸 장착)' : ' (헌터 길드 상점에서 교체 장착)'} · ${sw.desc}`, 'gold');
    return sw;
  }
  A.grantWeapon = grantWeapon; A.equipWeapon = equipWeapon; A.weaponOwned = weaponOwned;

  /* ═══════════ 3. 농장 건설 · 설비 · 가구 배치 ═══════════ */
  const SITES = {
    /* v1.0.1 v8 — 축사·닭장은 동쪽 과수원 터, 온실은 서쪽 '무너진 옛 온실 폐허' 자리(복원 전 폐허 스프라이트) */
    barn: { id: 'barn', name: '축사', x: 50, y: 16, w: 4, h: 3, door: [52, 19], art: 'bld_barn', cost: { gold: 6000, wood: 200, stone: 80 }, desc: '소·양을 입양해 키울 수 있어요. 문 앞에서 【행동】 → 돌보기·입양.' },
    coop: { id: 'coop', name: '닭장', x: 56, y: 16, w: 3, h: 2, door: [57, 18], art: null, cost: { gold: 4000, wood: 150, stone: 50 }, desc: '닭을 입양해 매일 달걀을 주워요. 문 앞에서 【행동】 → 돌보기·입양.' },
    greenhouse: { id: 'greenhouse', name: '우리 농장 온실', x: 6, y: 20, w: 5, h: 4, door: [8, 24], art: 'bld_greenhouse', ruin: 'bld_greenhouse_ruin', cost: { gold: 25000, wood: 250, stone: 150, hardwood: 25 }, desc: '무너진 옛 온실을 복원하면 사계절 내내 자라는 온실 화단 8칸! 문 앞에서 【행동】로 입장.' },
  };
  A.SITES = SITES;
  /* ── v1.0.1 우물 건설 터 (처음엔 없는 야생 농장 → 건설 의뢰 모달에서 돈+돌+목재로 석조 우물 설치) ── */
  const WELL = { tx: 42, ty: 14, cost: { gold: 1000, stone: 75, wood: 20 }, name: '석조 우물' };
  A.WELL = WELL;
  function siteAt(tx, ty) {
    const s = st(); if (!s || s.zone !== 'farm') return null;
    for (const k in SITES) { const it = SITES[k]; if (!s.farmBuild[k]) continue; if (tx >= it.x && tx < it.x + it.w && ty >= it.y && ty < it.y + it.h) return it; }
    return null;
  }
  function mkey(zone, tx, ty) { return zone + ':' + tx + ',' + ty; }
  function machineAt(tx, ty) { const s = st(); if (!s) return null; const k = mkey(s.zone, tx, ty); const m = s.machines[k]; return m ? Object.assign({ key: k, tx, ty }, m) : null; }
  function machineNearPx(px, py, maxD) { const s = st(); if (!s) return null; let best = null, bd = maxD || 64; const pref = s.zone + ':'; for (const k in s.machines) { if (k.indexOf(pref) !== 0) continue; const mm = s.machines[k]; if (!mm || mm.t === 'fence' || mm.t === 'path_stone' || mm.t === 'path_wood') continue; const p = k.slice(pref.length).split(','); const x = (+p[0]) * TS + TS / 2, y = (+p[1]) * TS + TS / 2 + 8; const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = Object.assign({ key: k, tx: +p[0], ty: +p[1] }, mm); } } return best; }
  A.machineAt = machineAt; A.machineNearPx = machineNearPx;
  A.tapperAt = function (tx, ty) { const s = st(); if (!s) return null; return s.tappers[s.zone + ':' + tx + ',' + ty] || null; };

  A.solidAt = function (tx, ty) {
    const s = st(); if (!s) return false;
    const it = siteAt(tx, ty); if (it) return true;
    if (s.zone === 'farm' && s.well && tx === WELL.tx && ty === WELL.ty) return true;
    const m = machineAt(tx, ty);
    if (m && m.t !== 'furn') { const mm = MACHINES[m.item]; if (mm && mm.solid) return true; }
    return false;
  };
  A.blockedTile = function (tx, ty) {
    const s = st(); if (!s) return false;
    if (s.zone !== 'farm') return false;
    const it = siteAt(tx, ty); if (it) return true;
    if (s.well && tx === WELL.tx && ty === WELL.ty) return true;
    for (const k in SITES) { const sd = SITES[k]; if (!s.farmBuild[k] && tx >= sd.x && tx < sd.x + sd.w && ty >= sd.y && ty < sd.y + sd.h) return true; }
    const m = machineAt(tx, ty); if (m) return true;
    return false;
  };
  A.islandTillable = function (tx, ty) {
    const s = st(); if (!s || s.zone !== 'island') return false;
    if (tx < 11 || tx > 17 || ty < 10 || ty > 13) return false;
    const z = Wd.ZONES.island; const ch = z && z.tiles[ty] ? z.tiles[ty][tx] : null;
    return ch === 's';
  };

  /* ══════════ v1.2.0 가구 회수 = 도끼(v1.1.7 배치 모드 폐지) ══════════
     배치된 가구는 state.furni[zone] 목록(G.furnList)에 있고, 렌더·앉기·충돌은 game.js 의 zoneObjs 가 담당한다.
     v1.2.0 — decoMode/setDeco 토글 삭제: 플레이어가 도끼(axe)를 들고 가구 앞에서 【행동】 → 도끼 휘두름과 함께 톡! 회수되어
     인벤토리 아이템(furn_chair/furn_stool/furn_table…)으로 돌아오고, 핫바에서 골라 【행동】 으로 바로 다시 배치한다.
     맨손·다른 도구를 들었을 때는 의자 앉기 등 기존 상호작용이 그대로 동작한다. */
  function furnOccupied(zone, x, y) {
    const list = G.furnList(zone);
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (Math.abs(e.x - x) < 30 && Math.abs(e.y - y) < 26) return e; }
    return null;
  }
  function furnNewId(zone) {
    const list = G.furnList(zone); const used = {}; list.forEach(e => { used[e.id] = 1; });
    let n = 1; while (used['fu' + n]) n++; return 'fu' + n;
  }
  function nearestDynFurn(maxD) {
    const s = st(); if (!s) return null; const list = G.furnList(s.zone); let best = null, bd = maxD || 52;
    for (let i = 0; i < list.length; i++) { const e = list[i]; const d = Math.hypot(e.x - s.px, (e.y - 18) - s.py); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  A.pickUpFurn = function (id) {
    const s = st(); if (!s) return false; const e = G.pickFurn(s.zone, id); if (!e) return false;
    addItem(e.item, 1, true); save();
    const inBag = G.ensureBag().some(x => x && x.k === 'item' && x.id === e.item);
    G.buildHotbar();
    const f = FURN[e.item] || {};
    toast(`🪓 톡! ${f.emoji || '🪑'} ${f.name || '가구'} 회수 — ${inBag ? '가방으로 돌아왔어요 (핫바에서 골라 다시 배치)' : '가방이 가득 차 소지품에 담아 뒀어요 — 잡화점 배낭을 넓히거나 칸을 비워 주세요'}`, 'good');
    return true;
  };
  A.pickNearFurn = function (maxD) {
    const s = st(); if (!s) return false; const e = nearestDynFurn(maxD); if (!e) return false; return A.pickUpFurn(e.id);
  };
  /* 도끼로 가구 회수: 도끼 휘두름 모션 + 나무 조각 효과 → 톡! 회수 */
  A.tryAxeFurn = function (tool) {
    if (!tool || tool.id !== 'axe') return false;
    const s = st(); if (!s) return false;
    const e = nearestDynFurn(62); if (!e) return false;
    try { if (G.swing) G.swing('axe', Math.floor(e.x / TS), Math.floor((e.y - 6) / TS), 'chip'); } catch (err) { }
    try { sfxFn('chop'); } catch (err) { }
    return A.pickUpFurn(e.id);
  };
  A.nearestDynFurn = (maxD) => { const e = nearestDynFurn(maxD); return e ? Object.assign({}, e) : null; };

  /* ── 설비·가구 설치 (핫바 아이템을 골라 바라보는 칸에 【행동】) ── */
  A.tryPlaceItem = function (id, tx, ty) {
    const s = st(); const z = Wd.ZONES[s.zone];
    if (MACHINES[id]) {
      const mm = MACHINES[id];
      if (!has(id, 1)) return false;
      // 비료 → 밭에 뿌리기
      if (mm.t === 'fert_basic' || mm.t === 'fert_quality') {
        let key = null;
        if (z && z.interior) return false;
        const test = (x, y) => { for (const pref of [s.zone === 'island' ? 't:' : 'f:', 'g:', 'h:']) { const k = pref + x + ',' + y; if (s.soil[k] && s.soil[k].tilled) return k; } return null; };
        key = test(tx, ty) || test(Math.floor(s.px / TS), Math.floor((s.py - 4) / TS));
        if (!key) { toast('🌿 비료는 갈아 놓은 밭에만 뿌릴 수 있어요', ''); return true; }
        s.soil[key].fert = mm.t === 'fert_quality' ? 'quality' : 'basic';
        G.removeItem(id, 1); G.xp('farm', 4); save(); G.buildHotbar();
        toast(`${mm.emoji} ${mm.name}를 뿌렸어요! ${mm.desc}`, 'good'); return true;
      }
      // 수액 채취기 → 나무에 설치
      if (mm.t === 'tapper') {
        const tr = G.debug.treeInfo(tx, ty);
        if (!tr || tr.stage !== 2) { toast('🍯 수액 채취기는 다 자란 나무를 바라보고 설치해요', ''); return true; }
        const k = s.zone + ':' + tx + ',' + ty;
        if (s.tappers[k]) { toast('이 나무에는 이미 수액 채취기가 있어요', ''); return true; }
        s.tappers[k] = { ready: false, sp: tr.sp };
        G.removeItem(id, 1); save(); G.buildHotbar();
        toast('🍯 수액 채취기를 나무에 걸었어요! 내일 아침 수액을 걷어 보세요', 'good'); return true;
      }
      // 통발 → 물가 물 타일에 설치
      if (mm.t === 'crabpot') {
        if (Wd.tileAt(z, tx, ty) !== 'w') { toast('🦀 통발은 물가(물 타일)에 설치해요 — 물을 바라보고 【행동】', ''); return true; }
        const k = mkey(s.zone, tx, ty); if (s.machines[k]) { toast('여기엔 이미 통발이 있어요', ''); return true; }
        s.machines[k] = { t: 'crabpot', item: id, ready: false, catch: null };
        G.removeItem(id, 1); save(); G.buildHotbar();
        toast('🦀 통발을 물에 넣었어요! 내일 아침 어획물을 걷어 보세요', 'good'); return true;
      }
      // 일반 설비 — 걸어 다닐 수 있는 빈 땅(내 농장·보물섬)
      if (z.interior) { toast('이 설비는 야외 농장에만 설치할 수 있어요', ''); return true; }
      if (s.zone !== 'farm' && s.zone !== 'island') { toast('농장(내 농장·보물섬)에만 설치할 수 있어요', ''); return true; }
      if (!Wd.walkable(z, tx, ty)) { toast('평평한 빈 땅을 바라보고 설치해요', ''); return true; }
      if (machineAt(tx, ty)) { toast('이미 설비가 있는 칸이에요', ''); return true; }
      const sk = (s.zone === 'farm' ? 'f:' : 't:') + tx + ',' + ty;
      if (s.soil[sk] && s.soil[sk].crop) { toast('작물이 자라는 밭에는 설치할 수 없어요', ''); return true; }
      s.machines[mkey(s.zone, tx, ty)] = { t: mm.t, item: id, ...(mm.t === 'chest' ? { store: {} } : {}), ...(mm.t === 'keg' ? { put: null, out: null, ready: false } : {}), ...(mm.t === 'dairy' ? { put: null, out: null, ready: false } : {}) };
      G.removeItem(id, 1); G.xp('farm', 3); save(); G.buildHotbar();
      toast(`${mm.emoji} ${mm.name} 설치 완료! ${mm.desc}`, 'good'); return true;
    }
    if (FURN[id]) {
      const f = FURN[id]; if (!has(id, 1)) return false;
      const cdir = CHAIR_DIRS.indexOf(s.dir) >= 0 ? s.dir : 'down';   // v1.1.8 캐릭터가 보고 있는 방향
      const art = (id === 'furn_chair') ? CHAIR_ART[cdir] : FURN_ART[id];
      if (!art) { toast(`${f.emoji} ${f.name} — 이 가구는 아직 배치할 수 없어요`, ''); return true; }
      if (!Wd.walkable(z, tx, ty) || machineAt(tx, ty)) { toast('가구는 걸어 다닐 수 있는 빈 바닥에 놓아요', ''); return true; }
      const fxp = tx * TS + TS / 2, fyp = (ty + 1) * TS;
      if (furnOccupied(s.zone, fxp, fyp)) { toast('이미 가구가 있는 자리예요', ''); return true; }
      const e = { id: furnNewId(s.zone), item: id, art, x: fxp, y: fyp };
      if (id === 'furn_rug') { e.layer = 'floor'; }
      else if (FURN_SOLID[art]) e.solid = [fxp + FURN_SOLID[art][0], fyp + FURN_SOLID[art][1], fxp + FURN_SOLID[art][2], fyp + FURN_SOLID[art][3]];
      if (id === 'furn_chair') {          // v1.1.8 의자: 바라보는 방향으로 앉기 + 그 방향에 맞는 일어설 자리
        const cs = CHAIR_SIT[cdir];
        e.face = cs.face; e.sit = { face: cs.face, stand: [fxp + cs.stand[0], fyp + cs.stand[1]] };
      } else if (FURN_SITTABLE[id]) { e.face = 'down'; e.sit = { face: 'down', stand: [fxp, fyp + 26] }; }
      G.furnList(s.zone).push(e);
      G.removeItem(id, 1); save(); G.buildHotbar();
      const dirNote = id === 'furn_chair' ? ` (${CHAIR_DIR_KO[cdir]} 방향)` : '';
      toast(`${f.emoji} ${f.name}${dirNote} 배치 완료!${FURN_SITTABLE[id] ? ' 가까이에서 【행동】 → 앉기 · 도끼로 【행동】 → 회수' : ' 도끼로 【행동】 하면 회수할 수 있어요'}`, 'good'); return true;
    }
    return false;
  };

  /* ═══════════ 4. 설비 상호작용 UI ═══════════ */
  const FURNACE_RECIPES = [
    { in: { copper: 2, coal: 1 }, out: 'copper_bar', n: 1 },
    { in: { iron: 2, coal: 2 }, out: 'iron_bar', n: 1 },
    { in: { goldore: 2, coal: 3 }, out: 'gold_bar', n: 1 },
    { in: { amethyst: 2, coal: 2 }, out: 'gold_bar', n: 1 },
  ];
  function openMachine(m) {
    const s = st(); const mm = MACHINES[m.item] || MACHINES['m_' + m.t] || {};
    if (m.t === 'chest') return openChestMachine(m);
    if (m.t === 'furnace') {
      const rows = FURNACE_RECIPES.map((r, i) => `<div class="v100-card"><div class="vico">${ITEMS[r.out].emoji}</div><div class="vt"><b>${ITEMS[r.out].name} ×${r.n}</b><small>재료: ${Object.keys(r.in).map(k => `${ITEMS[k].emoji} ${ITEMS[k].name} ${r.in[k]}`).join(' + ')}</small></div><button class="v100-mini ${canPay(r.in) ? 'gold' : ''}" data-smelt="${i}" ${canPay(r.in) ? '' : 'disabled'}>제련</button></div>`).join('');
      UI._open('v100_furnace', '🔥 용광로 — 광석 제련', `<div class="v100-note">광석과 석탄을 넣으면 바로 주괴가 나와요. 주괴는 숙성통·가공기·마법 인챈트 재료로 쓰여요.</div><div class="v100-grid">${rows}</div>`, { onMount() { document.querySelectorAll('[data-smelt]').forEach(b => b.onclick = () => { const r = FURNACE_RECIPES[+b.dataset.smelt]; if (!canPay(r.in)) { toast('재료가 부족해요', 'bad'); return; } pay(r.in); addItem(r.out, r.n, true); G.xp('mine', 8); G.buildHotbar(); save(); toast(`🔥 ${ITEMS[r.out].name} ×${r.n} 제련 완료!`, 'gold'); openMachine(m); }); } });
      return;
    }
    if (m.t === 'keg') {
      if (m.ready && m.out) {
        addItem(m.out, m.readyN || 1, true); G.xp('cook', 15); s.machines[m.key].ready = false; s.machines[m.key].put = null; s.machines[m.key].out = null; save(); G.buildHotbar();
        toast(`🛢️ 숙성 완료! ${ITEMS[m.out].emoji} ${ITEMS[m.out].name} ×${m.readyN || 1} 획득!`, 'gold'); return;
      }
      if (m.put) { toast(`🛢️ ${ITEMS[m.put].name}을(를) 숙성 중이에요 — 내일 아침에 완성돼요`, ''); return; }
      const cand = Object.keys(s.inv).filter(id => s.inv[id] > 0 && ITEMS[id] && (ITEMS[id].cat === 'crop' || ITEMS[id].cat === 'wine' || id === 'cheese' || id === 'honey'));
      const html = cand.length ? `<div class="v100-note">숙성통에 넣을 재료를 고르세요. <b>작물·치즈 → 절임 채소</b>, <b>술 → 숙성 와인</b> (하룻밤 뒤 완성)</div><div class="v100-grid">${cand.map(id => `<div class="v100-card"><div class="vico">${itemIcon(id, 30)}</div><div class="vt"><b>${esc(ITEMS[id].name)} ×${s.inv[id]}</b><small>→ ${ITEMS[id].cat === 'wine' ? '🍾 숙성 와인' : '🥒 절임 채소'}</small></div><button class="v100-mini gold" data-keg="${id}">넣기</button></div>`).join('')}</div>` : `<div class="v100-note">🛢️ 숙성통에 넣을 작물·술이 없어요. 작물을 수확하거나 술을 빚어 와요!</div>`;
      UI._open('v100_keg', '🛢️ 절임·숙성통', html, { onMount() { document.querySelectorAll('[data-keg]').forEach(b => b.onclick = () => { const id = b.dataset.keg; G.removeItem(id, 1); const rec = s.machines[m.key]; rec.put = id; rec.ready = false; rec.out = ITEMS[id].cat === 'wine' ? 'aged_wine' : 'pickles'; save(); G.buildHotbar(); toast(`🛢️ ${ITEMS[id].name}을(를) 숙성통에 넣었어요 — 내일 아침 완성!`, 'good'); UI.closeModal(); }); } });
      return;
    }
    if (m.t === 'dairy') {
      if (m.ready && m.out) { addItem(m.out, 1, true); G.xp('cook', 12); s.machines[m.key].ready = false; s.machines[m.key].put = null; s.machines[m.key].out = null; save(); G.buildHotbar(); toast(`🥛 가공 완료! ${ITEMS[m.out].emoji} ${ITEMS[m.out].name} 획득!`, 'gold'); return; }
      if (m.put) { toast(`🥛 ${ITEMS[m.put].name}을(를) 가공 중이에요 — 내일 아침에 완성돼요`, ''); return; }
      const cand = ['milk', 'egg'].filter(id => s.inv[id] > 0);
      const html = `<div class="v100-note">가공기에 넣을 재료를 고르세요. <b>우유 → 치즈</b>, <b>달걀 → 마요네즈</b> (하룻밤 뒤 완성)</div><div class="v100-grid">${cand.length ? cand.map(id => `<div class="v100-card"><div class="vico">${ITEMS[id].emoji}</div><div class="vt"><b>${ITEMS[id].name} ×${s.inv[id]}</b><small>→ ${id === 'milk' ? '🧀 치즈' : '🥫 마요네즈'}</small></div><button class="v100-mini gold" data-dairy="${id}">넣기</button></div>`).join('') : '<div class="v100-note">우유나 달걀이 없어요 — 가축을 돌보거나 상점에서 사 와요!</div>'}</div>`;
      UI._open('v100_dairy', '🥛 치즈·마요네즈 가공기', html, { onMount() { document.querySelectorAll('[data-dairy]').forEach(b => b.onclick = () => { const id = b.dataset.dairy; G.removeItem(id, 1); const rec = s.machines[m.key]; rec.put = id; rec.ready = false; rec.out = id === 'milk' ? 'cheese' : 'mayo'; save(); G.buildHotbar(); toast(`🥛 ${ITEMS[id].name}을(를) 가공기에 넣었어요 — 내일 아침 완성!`, 'good'); UI.closeModal(); }); } });
      return;
    }
    if (m.t === 'crabpot') {
      if (m.ready && m.catch) {
        addItem(m.catch, 1, true); G.xp('fish', 10); s.machines[m.key].ready = false; s.machines[m.key].catch = null; save(); G.buildHotbar();
        toast(`🦀 통발에서 ${ITEMS[m.catch].emoji} ${ITEMS[m.catch].name}을(를) 건졌어요!`, 'good'); return;
      }
      toast('🦀 통발이 비어 있어요 — 하룻밤 자고 나면 어획물이 들어요', ''); return;
    }
    if (m.t === 'beehive') { toast('🐝 벌통 — 내일 아침 꿀이 가득 차요. 근처 꽃에 따라 벚꽃꿀·라벤더꿀이 나와요!', ''); return; }
    if (m.t === 'scarecrow') { toast('🎃 허수아비가 까마귀를 쫓고 있어요 — 다 자란 작물이 안전해요!', ''); return; }
    if (m.t === 'furn') { const f = FURN[m.id]; toast(`${f ? f.emoji : '🪑'} ${f ? f.name : '가구'} — 아늑한 집 꾸미기!`, ''); return; }
    toast(`${mm.emoji || ''} ${mm.name || '설비'}`, '');
  }
  A.openMachine = openMachine;

  function openChestMachine(m) {
    const s = st(); const rec = s.machines[m.key]; rec.store = rec.store || {};
    const invIds = Object.keys(s.inv).filter(id => s.inv[id] > 0 && ITEMS[id]).sort();
    const storedN = Object.values(rec.store).reduce((a, b) => a + b, 0);
    const left = invIds.length ? `<div class="v100-grid">${invIds.map(id => `<div class="v100-card"><div class="vico">${itemIcon(id, 30)}</div><div class="vt"><b>${esc(ITEMS[id].name)} ×${s.inv[id]}</b><small>${rec.store[id] ? '상자 안 ×' + rec.store[id] : '보관함에 없음'}</small></div><div style="display:flex;flex-direction:column;gap:3px"><button class="v100-mini" data-dep="${id}">넣기</button></div></div>`).join('')}</div>` : '<div class="v100-note">가방이 비어 있어요.</div>';
    const stored = Object.keys(rec.store).filter(id => rec.store[id] > 0);
    const right = stored.length ? `<div class="v100-grid">${stored.map(id => `<div class="v100-card"><div class="vico">${itemIcon(id, 30)}</div><div class="vt"><b>${esc(ITEMS[id].name)} ×${rec.store[id]}</b><small>보관 중</small></div><button class="v100-mini gold" data-wd="${id}">꺼내기</button></div>`).join('')}</div>` : '<div class="v100-note">📦 상자가 비어 있어요 — 가방의 아이템을 넣어 보세요! (24칸 보관함 · 상자 여러 개 설치 가능)</div>';
    UI._open('v100_chest', `📦 상자 — 보관함 (${Math.min(24, stored.length)}/24칸)`, `<div class="v100-note">왼쪽에서 넣고, 오른쪽에서 꺼내요. 상자는 여러 개 설치할 수 있어요.</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><b style="font-size:12px;color:var(--ink)">🎒 내 가방</b><div style="margin-top:5px">${left}</div></div><div><b style="font-size:12px;color:var(--ink)">📦 상자 안 (${stored.reduce((a, id) => a + rec.store[id], 0)}개)</b><div style="margin-top:5px">${right}</div></div></div>`, {
      onMount() {
        document.querySelectorAll('[data-dep]').forEach(b => b.onclick = () => {
          const id = b.dataset.dep; if (!has(id, 1)) return;
          if (Object.keys(rec.store).filter(k => rec.store[k] > 0).length >= 24 && !rec.store[id]) { toast('📦 상자가 가득 찼어요 (24칸)', 'bad'); return; }
          G.removeItem(id, 1); rec.store[id] = (rec.store[id] || 0) + 1; save(); G.buildHotbar(); openChestMachine(m);
        });
        document.querySelectorAll('[data-wd]').forEach(b => b.onclick = () => {
          const id = b.dataset.wd; if (!rec.store[id]) return; rec.store[id]--; if (!rec.store[id]) delete rec.store[id];
          addItem(id, 1, true); save(); G.buildHotbar(); openChestMachine(m);
        });
      }
    });
  }

  /* ═══════════ 5. 하룻밤 처리 (설비·가축·까마귀·영수증) ═══════════ */
  A.overnight = function () {
    const s = st(); if (!s) return null;
    ensureState();
    const produced = []; const rep = { produced, crows: 0, ship: s.shipLog ? JSON.parse(JSON.stringify(s.shipLog)) : null };
    s.shipLog = null;
    // 1) 설비
    let hasScarecrow = false;
    Object.keys(s.machines).forEach(k => {
      const m = s.machines[k]; if (!m) return;
      if (m.t === 'scarecrow') hasScarecrow = true;
      if (m.t === 'keg' && m.put && !m.ready) { m.ready = true; m.readyN = m.out === 'aged_wine' ? 1 : 1 + (chance(0.25) ? 1 : 0); produced.push(m.out); }
      if (m.t === 'dairy' && m.put && !m.ready) { m.ready = true; produced.push(m.out); }
      if (m.t === 'crabpot' && !m.ready) { m.ready = true; const pool = ['anchovy', 'anchovy', 'mackerel', 'mackerel', 'bream', 'squid', 'boot', 'seaweed']; m.catch = pick(pool); }
      if (m.t === 'beehive') {
        // 근처 꽃: 벚꽃나무 / 라벤더 밭 / 꽃밭 소품
        const p = k.slice(s.zone.length + 1).split(','); const tx = +p[0], ty = +p[1];
        const z = Wd.ZONES[s.zone] || Wd.ZONES.farm; let blossom = false, lav = false, flower = false;
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const ch = z.tiles[ty + dy] ? z.tiles[ty + dy][tx + dx] : null;
          if (ch === 'b') blossom = true;
          if (ch === 'g' || ch === 'm') flower = true;
        }
        (z.props || []).forEach(pr => { if (pr.type === 'flowerbed' && Math.abs(pr.tx - tx) <= 4 && Math.abs(pr.ty - ty) <= 4) flower = true; });
        if ((s.soil['f:' + (tx + 1) + ',' + ty] || {}).crop === 'lavender') lav = true;
        let honey = 'honey';
        if (blossom && chance(0.55)) honey = 'honey_cherry'; else if (lav && chance(0.6)) honey = 'honey_lavender'; else if (flower && chance(0.35)) honey = 'honey_cherry';
        addItem(honey, 1 + (chance(0.2) ? 1 : 0), true); produced.push(honey);
      }
    });
    // 2) 수액 채취기
    Object.keys(s.tappers).forEach(k => { const t = s.tappers[k]; if (!t.ready) { t.ready = true; } });
    // 3) 까마귀 — 허수아비 없으면 다 자란 작물 10% 확률로 1칸 먹힘
    if (!hasScarecrow) {
      const mature = Object.keys(s.soil).filter(k => /^f:/.test(k) && s.soil[k] && s.soil[k].crop && s.soil[k].grown >= D.CROPS[s.soil[k].crop].days);
      if (mature.length && chance(0.12)) {
        const k = pick(mature); s.soil[k] = { tilled: true, water: false, crop: null, grown: 0, wilt: false }; rep.crows = 1;
      }
    }
    // 4) 비료 성장 보너스 — 물 주고 성장하는 밭에 fert basic 이면 +1 추가 성장 (game.js 성장 단계 앞에서 처리)
    Object.keys(s.soil).forEach(k => { const p = s.soil[k]; if (p && p.crop && p.water && p.fert === 'basic') p.grown += 1; });
    // 5) 가축
    s.animals.forEach(a => {
      if (a.fedDay === s.daysPlayed) { a.hearts = clamp((a.hearts || 0) + (a.out ? 7 : 4), 0, 1000); a.ready = true; }
      else { a.hearts = clamp((a.hearts || 0) - 10, 0, 1000); a.ready = false; }
      a.fedDay = -1; a.petDay = -1; a.colDay = -1;
    });
    // 6) 반려동물
    s.pets.forEach(pet => { if (pet.fedDay === s.daysPlayed) { pet.hearts = clamp((pet.hearts || 0) + 6, 0, 1000); } else pet.hearts = clamp((pet.hearts || 0) - 5, 0, 1000); pet.fedDay = -1; });
    // 7) 아기 성장
    if (s.baby) { if (s.baby.careDay === s.daysPlayed) s.baby.days = (s.baby.days || 0) + 1; s.baby.careDay = -1; }
    // 8) 일일 의뢰 초기화 · 버프 초기화 · 기력 회복
    s.quests = null; s.buffs = {};
    s.resReq = null;   // v1.2.0 광장 주민 의뢰 게시판 — 매일 아침 새 의뢰 3건
    s.stamina = 100; s.staminaSet = true;
    if (s.petFollow) { s.petFollow.x = 0; s.petFollow.y = 0; }
    return rep;
  };

  A.afterSleep = function (rep) {
    ensureState(); const s = st();
    // 상태이상 날씨: 맑음일 때만 특별 날씨 확률 (계절별)
    if (s.weather === 'sun' && !s.weatherSpec) {
      const roll = Math.random();
      if (s.season === 0 && roll < 0.10) s.weather = 'blossomstorm';
      else if ((s.season === 0 || s.season === 1) && roll < 0.16) s.weather = 'rainbow';
      else if ((s.season === 1 || s.season === 2) && roll < 0.11) s.weather = 'meteor';
      if (s.weather !== 'sun') { s.weatherSpec = s.weather; setTimeout(() => { const w = WEATHER[s.weather]; if (w) toast(`${w.emoji} 오늘은 특별한 날씨 — ${w.name}! ${w.desc}`, 'love'); }, 1500); }
    } else s.weatherSpec = (s.weather === 'rain' || s.weather === 'sun') ? null : s.weather;
    if (rep && rep.crows) setTimeout(() => toast('🐦 까마귀가 다 자란 작물 1칸을 먹어 버렸어요… 허수아비를 세워 두세요!', 'bad'), 1250);
    if (rep && rep.produced && rep.produced.length) {
      const cnt = {}; rep.produced.forEach(id => cnt[id] = (cnt[id] || 0) + 1);
      const txt = Object.keys(cnt).map(id => `${ITEMS[id].emoji}${ITEMS[id].name}×${cnt[id]}`).join(' · ');
      setTimeout(() => toast(`🏭 설비가 하룻밤 사이 완성했어요: ${txt}`, 'good'), 1700);
    }
    if (rep && rep.ship && Object.keys(rep.ship.items || {}).length) setTimeout(() => showReceipt(rep.ship), 600);
  };
  function showReceipt(ship) {
    try { if (UI.clearToast) UI.clearToast(); } catch (e) { }
    const ids = Object.keys(ship.items || {});
    let total = 0; ids.forEach(id => total += ship.items[id].gold);
    const rows = ids.map(id => `<div class="v100-card"><div class="vico">${itemIcon(id, 30)}</div><div class="vt"><b>${esc((ITEMS[id] || {}).name || id)}</b><small>×${ship.items[id].n}${ship.items[id].q ? ' · 품질 포함' : ''}</small></div><b class="gold-tag">${ship.items[id].gold.toLocaleString()} G</b></div>`).join('');
    const html = `<div class="kn-lead">어제 출하한 물건이 반짝이는 숫자로 돌아왔어요 🌸</div>
      <div class="kn-badges"><span class="kn-badge ok">🧾 ${ids.length}종 정산</span><span class="kn-badge gold">💰 ${total.toLocaleString()} G</span><span class="kn-badge">📦 출하 상자</span></div>
      <div class="kn-cards">${rows}</div>
      <div class="kn-total"><span>합계</span><span>${total.toLocaleString()} G</span></div>
      <div class="kn-actions"><button class="kn-btn go" id="rcpt-ok">☀️ 오늘 하루 시작하기</button></div>`;
    UI._open('receipt', '🧾 어제의 출하 정산', html, { onMount() { const ok = $('#rcpt-ok'); if (ok) ok.onclick = () => UI.closeModal(); } });
  }
  A.showReceipt = showReceipt;

  /* ── 출하 (품질 등급 반영 + 오늘의 영수증 기록) ── */
  A.shipSell = function (id, n) {
    const s = st(); const it = ITEMS[id]; if (!it) return;
    const base = G.sellPrice(id);
    const q = s.qual[id] || { s: 0, g: 0, st: 0 };
    let gain = 0, sold = 0, qUsed = false;
    const normalHave = s.inv[id] || 0;
    if (n === 'all' || n === '전부') n = normalHave;
    n = Math.min(normalHave, n | 0);
    if (n > 0) { G.removeItem(id, n); gain += base * n; sold += n; }
    if (sold > 0 || n === 0) {
      // '전부'면 품질분도 함께 판매, 1개면 일반만
      const sellAll = false;
    }
    // 품질분은 전부 판매 버튼에서 함께 처리: 호출 쪽에서 n===normalHave && normalHave>0 이면 품질 포함
    if (n === normalHave && (q.s || q.g || q.st)) {
      gain += Math.round(base * 1.25) * q.s + Math.round(base * 1.55) * q.g + Math.round(base * 2.1) * q.st;
      sold += q.s + q.g + q.st; qUsed = true;
      s.qual[id] = {};
    }
    if (!sold) return;
    s.gold += gain; s.shipped = (s.shipped || 0) + gain;
    if (A.onShipped) A.onShipped();
    s.shipLog = s.shipLog || { items: {} };
    const e = s.shipLog.items[id] || (s.shipLog.items[id] = { n: 0, gold: 0, q: false });
    e.n += sold; e.gold += gain; if (qUsed) e.q = true;
    G.discover && G.discover(id);
    save(); toast(`📦 ${it.name} ×${sold}${qUsed ? ' (은별·금별·별빛 포함)' : ''} 출하! +${gain.toLocaleString()} G`, 'gold');
    UI.openShip();
  };

  /* ═══════════ 6. 날씨 · 품질 · 거대작물 · 수확 훅 ═══════════ */
  const WEATHER = {
    rain: { name: '비', emoji: '🌧️', desc: '밭에 자동으로 물이 뿌려져요' },
    meteor: { name: '유성우', emoji: '🌠', desc: '밤이 되면 별빛 언덕에 별가루가 떨어져요!' },
    blossomstorm: { name: '벚꽃 폭풍', emoji: '🌸', desc: '벚꽃잎이 폭풍처럼 흩날려요. 채집 보너스!' },
    rainbow: { name: '무지개', emoji: '🌈', desc: '오늘은 행운이 가득 — 품질·희귀 확률이 올라가요!' },
  };
  A.WEATHER = WEATHER;
  A.weatherLabel = function (s) {
    if (s.weather === 'rain') return s.time >= 1200 || s.time < 390 ? '🌙 🌧️ 비' : '🌧️ 비';
    if (WEATHER[s.weather]) return WEATHER[s.weather].emoji + ' ' + WEATHER[s.weather].name;
    return null;
  };
  function luckBonus() {
    const s = st(); if (!s) return 0;
    let b = 0;
    if (s.buffs && s.buffs.luck && s.time < s.buffs.luck.until) b += 0.5;
    if (s.ring === 'ring_fortune') b += 0.5;
    if (s.weather === 'rainbow') b += 0.5;
    if (s.weather === 'blossomstorm') b += 0.2;
    return b;
  }
  A.luckBonus = luckBonus;

  A.onHarvest = function (key, plot, c) {
    const s = st();
    let bonusN = 0; const tags = [];
    // 거대 작물 — 3×3 같은 작물이 모두 다 자랐으면 확률로 거대 작물
    if (/^[ft]:/.test(key)) {
      const [tx, ty] = key.split(':')[1].split(',').map(Number); const pref = key.split(':')[0] + ':';
      const same = (x, y) => { const p = s.soil[pref + x + ',' + y]; return p && p.crop === plot.crop && p.grown >= D.CROPS[p.crop].days; };
      let cnt = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (same(tx + dx, ty + dy) || (dx === 0 && dy === 0)) cnt++;
      if (cnt === 9 && chance(0.35 + luckBonus() * 0.1)) {
        bonusN += 4; tags.push('🌟 거대 작물!');
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const k2 = pref + (tx + dx) + ',' + (ty + dy); delete s.soil[k2]; if (s.sprinklers && s.sprinklers[k2]) delete s.sprinklers[k2]; }
        G.xp('farm', 30);
      }
    }
    // 품질 등급 (일반 · 은별 · 금별 · 별빛)
    const luck = luckBonus() + (plot.fert === 'quality' ? 0.35 : 0);
    let q = null;
    const r = Math.random();
    if (r < 0.03 + luck * 0.05) q = 'st'; else if (r < 0.12 + luck * 0.12) q = 'g'; else if (r < 0.32 + luck * 0.22) q = 's';
    if (q) { s.qual[c.item] = s.qual[c.item] || { s: 0, g: 0, st: 0 }; s.qual[c.item][q]++; tags.push({ s: '은별', g: '금별', st: '별빛' }[q] + (q === 's' ? '★' : q === 'g' ? '★★' : '★★★')); }
    // 인챈트 풍요
    const en = s.ench && s.ench.hoe; if (en && en.kind === 'bounty' && chance(0.1 * en.lv)) { bonusN += 1; }
    // 비료 소모 (일반 비료는 2회 성장분 후 사라짐)
    if (plot.fert === 'basic') { plot.fertN = (plot.fertN || 0) + 1; if (plot.fertN >= 2) plot.fert = null; }
    if (tags.length) toast(`🌾 수확 등급: ${tags.join(' · ')}`, 'gold');
    if (A.onHarvested) A.onHarvested();
    return { n: bonusN, text: tags.join(' ') };
  };

  /* ═══════════ 7. 농장 건설 · 가축 · 반려동물 ═══════════ */
  ITEMS.wool = { id: 'wool', name: '양털', emoji: '🐑', sell: 340, cat: 'material', desc: '양에게서 깎아 낸 폭신한 양털.' };
  const ANIMAL_INFO = {
    cow: { name: '젖소', emoji: '🐄', price: 5000, home: 'barn', product: 'milk', art: 'cow' },
    sheep: { name: '양', emoji: '🐑', price: 4000, home: 'barn', product: 'wool', art: 'sheep' },
    chicken: { name: '닭', emoji: '🐔', price: 800, home: 'coop', product: 'egg', art: 'chicken' },
  };
  A.ANIMAL_INFO = ANIMAL_INFO;
  function animalPos(a, idx, t) {
    // 구조물 앞 고정 목초지에서 살랑살랑
    /* v1.0.1 v8 — 축사(동쪽 50..53,16..18)·닭장(56..58,16..17) 앞 목초지 */
    if (a.kind === 'chicken') return { x: (55.2 + (idx % 4) * 0.85) * TS, y: (18.6 + Math.floor(idx / 4) * 0.7) * TS + 24 };
    return { x: (48.8 + (idx % 4) * 1.3) * TS + Math.sin((t || 0) * 0.6 + idx * 1.7) * 14, y: (20.2 + Math.floor(idx / 4) * 0.7) * TS + 22 };
  }
  function animalList() { const s = st(); return (s && s.animals) || []; }
  function careAnimal(a) {
    const s = st(); const info = ANIMAL_INFO[a.kind]; if (!info) return;
    if (a.petDay !== s.daysPlayed) {
      a.petDay = s.daysPlayed; a.hearts = clamp((a.hearts || 0) + 15, 0, 1000); G.xp('ranch', 8); sfx('pop'); save();
      toast(`${info.emoji} ${a.name}를 쓰다듬어 줬어요! (호감도 ${(a.hearts / 100).toFixed(1)}/10 ♥ · 하루 돌보기 성공)`, 'good'); return;
    }
    if (a.fedDay !== s.daysPlayed) {
      if (!has('hay', 1)) { toast(`🌾 ${a.name}에게 줄 건초가 없어요 — 잡화점에서 건초를 사거나 사료를 채워 주세요`, 'bad'); return; }
      G.removeItem('hay', 1); a.fedDay = s.daysPlayed; a.hearts = clamp((a.hearts || 0) + 10, 0, 1000); G.xp('ranch', 10); sfx('pop'); save(); G.buildHotbar();
      toast(`🌾 ${a.name}에게 건초를 먹였어요! (배부름 · 호감도 ${(a.hearts / 100).toFixed(1)}/10 ♥)`, 'good'); return;
    }
    if (a.ready && a.colDay !== s.daysPlayed) {
      a.colDay = s.daysPlayed; a.ready = false; const n = 1 + ((a.hearts || 0) >= 600 && chance(0.5) ? 1 : 0);
      addItem(info.product, n, true); G.xp('ranch', 14); sfx('pop'); save(); G.buildHotbar();
      toast(`${info.emoji} ${a.name}에게서 ${ITEMS[info.product].emoji} ${ITEMS[info.product].name} ×${n}을(를) 받았어요!`, 'good'); return;
    }
    toast(`${info.emoji} ${a.name} — 오늘 돌보기는 다 끝났어요! 내일 아침 다시 만나요 (호감도 ${((a.hearts || 0) / 100).toFixed(1)}/10 ♥)`, '');
  }
  function openBarn() {
    const s = st(); const list = animalList().filter(a => a.kind !== 'chicken');
    const card = (a, idx) => {
      const info = ANIMAL_INFO[a.kind]; const petOk = a.petDay === s.daysPlayed, fedOk = a.fedDay === s.daysPlayed, colOk = a.colDay === s.daysPlayed;
      return `<div class="v100-card"><div class="vico">${info.emoji}</div><div class="vt"><b>${esc(a.name)} <span style="font-size:11px">${info.name}</span></b><small>호감도 ${((a.hearts || 0) / 100).toFixed(1)}/10 ♥ · 오늘: ${petOk ? '✔쓰다듬기 ' : '·쓰다듬기 '}${fedOk ? '✔먹이 ' : '·먹이 '}${colOk ? '✔수확' : (a.ready ? '·수확 가능' : '·수확(아침)')}</small></div><button class="v100-mini ${!petOk || !fedOk || (a.ready && !colOk) ? 'gold' : ''}" data-care="${a.id}">돌보기</button></div>`;
    };
    const adopt = Object.keys(ANIMAL_INFO).filter(k => ANIMAL_INFO[k].home === (s._panelKind || 'barn')).map(k => {
      const info = ANIMAL_INFO[k]; const ok = s.gold >= info.price && list.length < 4;
      return `<div class="v100-card"><div class="vico">${info.emoji}</div><div class="vt"><b>${info.name} 입양</b><small>${info.price.toLocaleString()} G · 매일 ${ITEMS[info.product].emoji} ${ITEMS[info.product].name} · 방목 시 호감도↑</small></div><button class="v100-mini ${ok ? 'gold' : ''}" data-adopt="${k}" ${ok ? '' : 'disabled'}>${list.length >= 4 ? '자리 없음' : '입양'}</button></div>`;
    }).join('');
    const isBarn = (s._panelKind || 'barn') === 'barn';
    const shown = isBarn ? list : animalList().filter(a => a.kind === 'chicken');
    const html = `<div class="v100-note">🏡 ${isBarn ? '축사 — 소·양 (최대 4마리)' : '닭장 — 닭 (최대 4마리)'}. 매일 <b>쓰다듬기 → 건초 먹이기 → 산물 수확</b> 순서로 돌보세요. 방목한 아이들은 밤마다 호감도가 더 빨리 올라요.</div>
      <div class="v100-grid">${shown.length ? shown.map((a, i) => card(a, i)).join('') : '<div class="v100-note">아직 입양한 가축이 없어요. 아래에서 첫 가축을 맞이해 보세요!</div>'}</div>
      <h4 style="font-family:var(--font-title);font-weight:400;color:var(--ink);margin:10px 0 6px;font-size:15px">🐾 가축 입양</h4>
      <div class="v100-grid">${adopt || '<div class="v100-note">입양 가능한 가축이 없어요</div>'}</div>`;
    UI._open('v100_barn', isBarn ? '🐄 축사 — 가축 돌보기' : '🐔 닭장 — 가축 돌보기', html, {
      foot: `<span class="paused-tag">🌾 건초 보유 ${s.inv.hay || 0}개 · 💰 ${s.gold.toLocaleString()} G</span>`,
      onMount() {
        document.querySelectorAll('[data-care]').forEach(b => b.onclick = () => { const a = animalList().find(x => x.id === b.dataset.care); if (a) { careAnimal(a); openBarn(); } });
        document.querySelectorAll('[data-adopt]').forEach(b => b.onclick = () => {
          const k = b.dataset.adopt, info = ANIMAL_INFO[k]; const cur = isBarn ? animalList().filter(a => a.kind !== 'chicken') : animalList().filter(a => a.kind === 'chicken');
          if (s.gold < info.price) { toast('💰 골드가 부족해요', 'bad'); return; }
          if (cur.length >= 4) { toast('자리가 가득 찼어요 (최대 4마리)', 'bad'); return; }
          gold(-info.price);
          const nm = { cow: ['초코', '우유', '밀크', '버터'], sheep: ['솜이', '구름', '양순이', '메리'], chicken: ['삐약', '노란', '꼬꼬', '콕콕'] }[k];
          const a = { id: 'an' + Date.now().toString(36) + Math.floor(Math.random() * 99), kind: k, name: pick(nm), hearts: 100, petDay: -1, fedDay: -1, colDay: -1, ready: false, out: true };
          s.animals.push(a); s.daysPlayed && (a.fedDay = -1);
          save(); toast(`${info.emoji} ${a.name}(${info.name})을(를) 입양했어요! 문 앞에서 매일 돌봐 주세요`, 'love'); openBarn();
        });
      }
    });
  }
  A.openBarn = openBarn;
  function openBuild() {
    const s = st();
    const cards = Object.keys(SITES).map(k => {
      const it = SITES[k]; const built = !!s.farmBuild[k];
      return `<div class="v100-card" style="align-items:flex-start;flex-wrap:wrap"><div class="vico">${k === 'barn' ? '🐄' : k === 'coop' ? '🐔' : '🌿'}</div><div class="vt"><b>${esc(it.name)} ${built ? '<span style="color:#4f8a3a">✔ 건설됨</span>' : ''}</b><small>${esc(it.desc)}</small>${built ? '' : `<div style="margin-top:4px">${costHtml(it.cost)}</div>`}</div>${built ? `<button class="v100-mini gold" data-gosite="${k}">${k === 'greenhouse' ? '입장' : '돌보기'}</button>` : `<button class="v100-mini ${canPay(it.cost) ? 'gold' : ''}" data-build="${k}" ${canPay(it.cost) ? '' : 'disabled'}>건설</button>`}</div>`;
    }).join('');
    const extras = `<div class="v100-grid" style="margin-top:8px">
      <div class="v100-card"><div class="vico">🐶</div><div class="vt"><b>반려동물 입양소</b><small>강아지·고양이가 농장을 따라다녀요</small></div><button class="v100-mini" data-v100go="pets">열기</button></div>
      <div class="v100-card"><div class="vico">🐴</div><div class="vt"><b>조랑말 탈것 ${s.pony ? '<span style="color:#4f8a3a">보유</span>' : ''}</b><small>${s.pony ? (s.riding ? '타는 중 — 이동 속도 ×1.5!' : '타고 다니면 이동 속도 ×1.5') : '5,000 G · 목장에서 분양받아요'}</small></div><button class="v100-mini ${s.pony ? '' : 'gold'}" data-pony="1" ${!s.pony && s.gold < 5000 ? 'disabled' : ''}>${s.pony ? (s.riding ? '내리기' : '타기') : '분양'}</button></div>
    </div>`;
    UI._open('v100_build', '🏗️ 농장 건설 — 축사·닭장·온실', `<div class="kn-lead">동쪽 터엔 <b>축사·닭장</b>, 서쪽엔 <b>무너진 옛 온실</b> — 터에 지으면 문 앞 【행동】으로 이용해요.</div><div class="v100-grid">${cards}</div>${extras}`, {
      onMount() {
        document.querySelectorAll('[data-build]').forEach(b => b.onclick = () => {
          const k = b.dataset.build, it = SITES[k];
          if (!canPay(it.cost)) { toast('재료가 부족해요', 'bad'); return; }
          pay(it.cost); s.farmBuild[k] = true; G.xp('farm', 40); sfx('door'); save();
          toast(`🏗️ ${it.name} 건설 완료! 우리 농장에 생겼어요`, 'gold'); openBuild();
        });
        document.querySelectorAll('[data-gosite]').forEach(b => b.onclick = () => { const k = b.dataset.gosite; UI.closeModal(); if (k === 'greenhouse') enterFarmGH(); else { s._panelKind = k; openBarn(); } });
        document.querySelectorAll('[data-pony]').forEach(b => b.onclick = () => {
          if (!s.pony) { if (s.gold < 5000) return; gold(-5000); s.pony = true; s.riding = true; toast('🐴 조랑말을 분양받았어요! 이동 속도 ×1.5 — 빈센트 가구공방 「수족관·옷장·반려동물」 탭에서 타고 내릴 수 있어요', 'love'); }
          else { s.riding = !s.riding; toast(s.riding ? '🐴 조랑말 등에 올랐어요! (이동 속도 ×1.5)' : '🐴 조랑말에서 내렸어요', ''); }
          sfx('pop'); save(); openBuild();
        });
        document.querySelectorAll('[data-v100go]').forEach(b => b.onclick = () => { const k = b.dataset.v100go; if (k === 'pets') openPetAdopt(); });
      }
    });
  }
  A.openBuild = openBuild;

  /* ── v1.0.1 우물 건설 의뢰 모달 + 우물 상호작용 (물뿌리개 리필) ── */
  function openWellBuild() {
    const s = st(); const cost = WELL.cost; const okPay = canPay(cost);
    const badge = (ic, txt, cls) => `<span class="kn-badge ${cls || ''}">${ic} ${txt}</span>`;
    const body = `<div class="kn-ribbon2">★ 우리 농장 석조 우물 ★</div>
      <div class="kn-lead">돌과 목재를 모아 <b>석조 우물</b>을 지으면 언제든 물뿌리개를 가득 채울 수 있어요.</div>
      <div class="kn-badges">${badge('💰', cost.gold.toLocaleString() + ' G', s.gold >= cost.gold ? 'ok' : 'lack')}${badge('🪨', '돌 ' + cost.stone, (s.inv.stone || 0) >= cost.stone ? 'ok' : 'lack')}${badge('🪵', '목재 ' + cost.wood, (s.inv.wood || 0) >= cost.wood ? 'ok' : 'lack')}${badge('💧', '물뿌리개 가득', 'ok')}</div>
      <div class="kn-actions"><button class="kn-btn back" id="well-no">↩ 나중에</button><button class="kn-btn go" id="well-yes" ${okPay ? '' : 'disabled'}>🔨 우물 짓기</button></div>`;
    UI._open('v100_well', '🏗️ 우물 건설 의뢰', body, {
      onMount() {
        const no = $('#well-no'), yes = $('#well-yes');
        if (no) no.onclick = () => UI.closeModal();
        if (yes) yes.onclick = () => {
          if (!canPay(cost)) { toast('재료가 부족해요 — 돌·목재를 모아 오세요', 'bad'); return; }
          pay(cost); s.well = true; G.xp('farm', 30); sfx('door'); save();
          toast('🪨 석조 우물이 완성됐어요! 우물 앞에서 【행동】 → 물뿌리개 채우기', 'gold');
          UI.closeModal();
        };
      }
    });
  }
  A.openWellBuild = openWellBuild;
  function refillAtWell() {
    const s = st(); const cap = D.WATER_CAP[s.tiers.water] || 20;
    if (s.water >= cap) { toast(`💧 물뿌리개가 이미 가득해요 (${s.water}/${cap})`, ''); return; }
    s.water = cap; sfx('water'); save(); G.buildHotbar();
    toast(`💧 우물에서 물뿌리개를 가득 채웠어요! (${cap}/${cap})`, 'good');
  }
  A.refillAtWell = refillAtWell;

  /* ── 우리 농장 온실 (복제 내부 존) ── */
  function ensureFarmGH() {
    if (Wd.ZONES.in_farmgh) return;
    const src = Wd.ZONES.in_greenhouse; if (!src) return;
    const z = JSON.parse(JSON.stringify(src));
    z.id = 'in_farmgh'; z.name = '우리 농장 온실'; z.room = 'in_greenhouse';
    z.home = { zone: 'farm', tx: 8, ty: 25 }; z.homeZone = 'farm';
    z.exits = [{ tx: 5, ty: 11, to: ['farm', 8, 25] }, { tx: 6, ty: 11, to: ['farm', 8, 25] }, { tx: 7, ty: 11, to: ['farm', 8, 25] }];
    z.exitTo = ['farm', 8, 25]; z.spawn = [6, 10]; z.entry = [6, 10];
    z.keeper = null;
    z.hotspots = [{ id: 'sink_farmgh', tx: 2, ty: 9, w: 3, h: 2, label: '🚰 온실 싱크대 — 물뿌리개 채우기', kind: 'sink' }];
    Wd.ZONES.in_farmgh = z;
  }
  function enterFarmGH() {
    const s = st(); if (!s.farmBuild.greenhouse) { toast('온실을 먼저 건설하세요', ''); return; }
    ensureFarmGH(); sfx('door'); G.enterInterior('in_farmgh');
  }

  /* ── 반려동물 ── */
  function openPetAdopt() {
    const s = st();
    const options = [['dog', '강아지', '🐶', 1200], ['cat', '고양이', '🐱', 1200]];
    const html = `<div class="v100-note">반려동물은 농장·마을을 따라다니며 매일 먹이를 주면 호감도가 쌓여요. 가까이에서 【행동】 → 먹이·쓰다듬기!</div><div class="v100-grid">${options.map(([k, nm, em, pr]) => {
      const own = s.pets.find(p => p.kind === k);
      return `<div class="v100-card"><div class="vico">${em}</div><div class="vt"><b>${nm} ${own ? '<span style="color:#4f8a3a">✔ 입양됨</span>' : ''}</b><small>${own ? `${esc(own.name)} · 호감도 ${((own.hearts || 0) / 100).toFixed(1)}/10 ♥` : pr.toLocaleString() + ' G · 평생 함께!'}</small></div>${own ? '' : `<button class="v100-mini ${s.gold >= pr && s.pets.length < 2 ? 'gold' : ''}" data-petadopt="${k}" ${s.gold >= pr && s.pets.length < 2 ? '' : 'disabled'}>입양</button>`}</div>`;
    }).join('')}</div>`;
    UI._open('v100_pets', '🐾 반려동물 입양소', html, {
      onMount() { document.querySelectorAll('[data-petadopt]').forEach(b => b.onclick = () => {
        const k = b.dataset.petadopt; if (s.pets.length >= 2 || s.gold < 1200) return; gold(-1200);
        const pet = { id: 'p' + Date.now().toString(36), kind: k, name: k === 'dog' ? pick(['보리', '콩이', '멍이']) : pick(['나비', '호두', '깜냥']), hearts: 100, fedDay: -1 };
        s.pets.push(pet); save(); toast(`🐾 ${pet.name}(${k === 'dog' ? '강아지' : '고양이'})가 우리 가족이 됐어요!`, 'love'); openPetAdopt();
      }); }
    });
  }
  function carePet(pet) {
    const s = st();
    if (pet.fedDay !== s.daysPlayed) {
      const food = ['bread', 'grilled', 'milk', 'egg', 'pie'].find(id => has(id, 1));
      if (food) { G.removeItem(food, 1); pet.hearts = clamp((pet.hearts || 0) + 18, 0, 1000); }
      else pet.hearts = clamp((pet.hearts || 0) + 12, 0, 1000);
      pet.fedDay = s.daysPlayed; sfx('pop'); save(); G.buildHotbar();
      toast(`🐾 ${pet.name}에게 ${food ? ITEMS[food].name : '쓰다듬기'}를 줬어요! (호감도 ${(pet.hearts / 100).toFixed(1)}/10 ♥)`, 'good'); return;
    }
    toast(`🐾 ${pet.name}가 꼬리를 흔들어요! 오늘은 이미 배불러요`, '');
  }

  /* ═══════════ 8. 집 증축 · 가구공방 · 수족관 · 옷장 · 아기방 ═══════════ */
  function openFurnitureShop(tab) {
    const s = st(); const t = tab || 'house';
    const tabs = [['house', '🏠 집 증축'], ['furn', '🛋️ 가구 구매'], ['conv', '🧺 수족관·옷장·반려동물']].map(([k, n]) => `<button class="tab ${k === t ? 'on' : ''}" data-vt="${k}">${n}</button>`).join('');
    let body = '';
    if (t === 'house') {
      body = `<div class="v100-note">🏠 <b>빈센트 가구공방 — 집 증축 의뢰</b> · 우리 집 2·3단계 증축은 여기서만 의뢰할 수 있어요. 현재 <b>${s.houseLv}단계 집</b> · 최대 3단계!</div>`;
      for (let lv = 2; lv <= 3; lv++) {
        const h = D.HOUSE[lv]; const own = s.houseLv >= lv;
        body += `<div class="v100-card" style="margin-bottom:7px;align-items:flex-start"><div class="vico">${lv === 2 ? '🛏️' : '👶'}</div><div class="vt"><b>${esc(h.name)} ${own ? '<span style="color:#4f8a3a">✔ 완공</span>' : ''}</b><small>${esc(h.desc)}</small>${own ? '' : `<div style="margin-top:4px">${costHtml(h.cost)}</div>`}</div>${own ? '' : `<button class="v100-mini ${s.houseLv === lv - 1 && canPay(h.cost) ? 'gold' : ''}" data-houseup="${lv}" ${s.houseLv === lv - 1 && canPay(h.cost) ? '' : 'disabled'}>${s.houseLv < lv - 1 ? '이전 단계 먼저' : '증축'}</button>`}</div>`;
      }
      body += `<div class="v100-note">증축 혜택: 2단계 → 우리 집 부엌 요리 해금 · 3단계 → <b>지하 숙성실 오크통 3개</b> + <b>아기방</b>. 3단계 증축 뒤에는 <b>우리 집 벽면의 🛢️ 지하 숙성실 · 👶 아기방</b> 앞에서 【행동】으로 들어가요!</div>`;
    } else if (t === 'furn') {
      body = `<div class="v100-note">가구는 사서 핫바에서 골라 <b>집 안·야외 어디든 자유롭게 배치</b>해요 (걸어 다닐 수 있는 바닥을 바라보고 【행동】). 의자·스툴은 다가가 【행동】 → 앉기! 의자는 <b>바라보는 방향</b>으로 놓여요(앞·뒤·좌·우 4방향). <b>≡ 메뉴 → 🪑 가구 배치 모드</b>에서 배치한 가구(기본 의자·스툴·식탁 포함)를 【행동】으로 회수(들기)·이동할 수 있어요.</div><div class="v100-grid">${Object.keys(FURN).map(id => { const f = FURN[id]; const n = s.inv[id] || 0; return `<div class="v100-card"><div class="vico">${f.emoji}</div><div class="vt"><b>${esc(f.name)} ${n ? `<span style="font-size:11px">보유 ×${n}</span>` : ''}</b><small>${f.price.toLocaleString()} G · 배치용 가구${FURN_ART[id] ? '' : ' (준비 중)'}</small></div><button class="v100-mini ${s.gold >= f.price ? 'gold' : ''}" data-buyfurn="${id}" ${s.gold >= f.price ? '' : 'disabled'}>구매</button></div>`; }).join('')}</div>`;
    } else {
      body = `<div class="v100-grid">
        <div class="v100-card"><div class="vico">🐠</div><div class="vt"><b>수족관</b><small>잡은 물고기를 전시해요 (${s.aquarium.length}마리 전시 중)</small></div><button class="v100-mini gold" data-vt2="aqua">열기</button></div>
        <div class="v100-card"><div class="vico">👗</div><div class="vt"><b>계절 옷장</b><small>언제 어디서든 원작식 32×64 고해상도 농부 스타일 12종으로 갈아입어요</small></div><button class="v100-mini gold" data-vt2="wardrobe">열기</button></div>
        <div class="v100-card"><div class="vico">🐾</div><div class="vt"><b>반려동물 입양소</b><small>강아지·고양이와 함께 살아요</small></div><button class="v100-mini gold" data-vt2="pets">열기</button></div>
        <div class="v100-card"><div class="vico">🐴</div><div class="vt"><b>조랑말 탈것</b><small>${s.pony ? (s.riding ? '🐴 타는 중 · 속도 ×1.5' : '보유 중 · 타고 내리기') : '5,000 G · 이동 속도 ×1.5'}</small></div><button class="v100-mini ${(!s.pony && s.gold >= 5000) || s.pony ? 'gold' : ''}" data-vt2="pony" ${!s.pony && s.gold < 5000 ? 'disabled' : ''}>${s.pony ? (s.riding ? '내리기' : '타기') : '분양'}</button></div>
      </div>`;
    }
    UI._open('v100_furnish', '🪑 빈센트 가구공방', `<div class="v100-tabs">${tabs}</div>${body}`, {
      foot: `<span class="paused-tag">💰 보유 골드: <b class="gold-tag">${s.gold.toLocaleString()} G</b></span>`,
      onMount() {
        document.querySelectorAll('[data-vt]').forEach(b => b.onclick = () => openFurnitureShop(b.dataset.vt));
        document.querySelectorAll('[data-houseup]').forEach(b => b.onclick = () => {
          const lv = +b.dataset.houseup, h = D.HOUSE[lv]; if (s.houseLv !== lv - 1 || !canPay(h.cost)) return;
          pay(h.cost); s.houseLv = lv; G.xp('farm', 60); sfx('door'); save(); addPhoto('house' + lv, '🏠 집 ' + lv + '단계 증축', h.name + ' — ' + h.desc, '🏡');
          toast(`🏠 집이 ${lv}단계로 커졌어요! ${h.desc}`, 'love'); openFurnitureShop('house');
        });
        document.querySelectorAll('[data-buyfurn]').forEach(b => b.onclick = () => { const id = b.dataset.buyfurn, f = FURN[id]; if (s.gold < f.price) return; gold(-f.price); addItem(id, 1, true); save(); G.buildHotbar(); toast(`🛋️ ${f.name} 구매! 핫바에서 골라 바닥에 배치하세요`, 'good'); openFurnitureShop('furn'); });
        document.querySelectorAll('[data-vt2]').forEach(b => b.onclick = () => { const k = b.dataset.vt2; if (k === 'aqua') openAquarium(); else if (k === 'wardrobe') openWardrobe(); else if (k === 'pets') openPetAdopt(); else if (k === 'pony') { if (!s.pony) { if (s.gold < 5000) return; gold(-5000); s.pony = true; s.riding = true; toast('🐴 조랑말 분양 완료! 이동 속도 ×1.5', 'love'); } else { s.riding = !s.riding; toast(s.riding ? '🐴 조랑말에 올랐어요 (속도 ×1.5)' : '🐴 조랑말에서 내렸어요', ''); } save(); openFurnitureShop('conv'); } });
      }
    });
  }
  A.openFurnitureShop = openFurnitureShop;
  /* v1.1.4 — 빈센트 가구공방 안에서 빈센트에게 말을 걸면 바로 가구 구매·집 증축 창을 연다 */
  (function () {
    const _odlg = UI.openDialogue;
    UI.openDialogue = function (npc) {
      try { const s = st(); if (npc && npc.keeper && npc.v && npc.v.id === 'vincent' && s && s.zone === 'in_furniture') { openFurnitureShop('house'); return; } } catch (e) { }
      return _odlg.apply(UI, arguments);
    };
  })();

  function openAquarium() {
    const s = st(); const fishIds = Object.keys(s.inv).filter(id => ITEMS[id] && ITEMS[id].cat === 'fish' && s.inv[id] > 0);
    const shown = s.aquarium.map((f, i) => `<div class="v100-card"><div class="vico">${ITEMS[f.id].emoji}</div><div class="vt"><b>${esc(ITEMS[f.id].name)} ${f.legend ? '👑' : ''}</b><small>${f.size}cm · 전시 중</small></div><button class="v100-mini" data-aqout="${i}">꺼내기</button></div>`).join('');
    const html = `<div style="border-radius:14px;border:3px solid #4a8fa8;background:linear-gradient(#bfe8f4,#6fc3d0 60%,#3d8fa8);padding:12px;min-height:110px;box-shadow:inset 0 0 18px rgba(255,255,255,.5)">
      <div style="text-align:center;font-family:var(--font-title);color:#fff;text-shadow:0 1px 2px #1f5a72;font-size:15px;margin-bottom:6px">🐠 우리 집 수족관 — ${s.aquarium.length}마리</div>
      <div style="font-size:28px;letter-spacing:8px;text-align:center;line-height:1.4">${s.aquarium.length ? s.aquarium.map(f => ITEMS[f.id].emoji).join('') : '<span style="font-size:13px;letter-spacing:0;color:#eaf7ff">아직 비어 있어요 — 물고기를 넣어 전시해 보세요!</span>'}</div></div>
      <div class="v100-note" style="margin-top:8px">넣은 물고기는 출하·선물에 쓸 수 없어요 (전시). 아래에서 넣거나 꺼내요.</div>
      <h4 style="font-family:var(--font-title);font-weight:400;color:var(--ink);margin:8px 0 5px;font-size:14px">🎣 가방의 물고기</h4>
      <div class="v100-grid">${fishIds.length ? fishIds.map(id => `<div class="v100-card"><div class="vico">${ITEMS[id].emoji}</div><div class="vt"><b>${esc(ITEMS[id].name)} ×${s.inv[id]}</b><small>${ITEMS[id].sell} G</small></div><button class="v100-mini gold" data-aqin="${id}" ${s.aquarium.length >= 12 ? 'disabled' : ''}>넣기</button></div>`).join('') : '<div class="v100-note">가방에 물고기가 없어요 — 항구·보물섬에서 낚시해 오세요!</div>'}</div>
      ${shown ? `<h4 style="font-family:var(--font-title);font-weight:400;color:var(--ink);margin:10px 0 5px;font-size:14px">🐠 전시 중</h4><div class="v100-grid">${shown}</div>` : ''}`;
    UI._open('v100_aqua', '🐠 수족관', html, {
      onMount() {
        document.querySelectorAll('[data-aqin]').forEach(b => b.onclick = () => { const id = b.dataset.aqin; if (s.aquarium.length >= 12 || !has(id, 1)) return; G.removeItem(id, 1); s.aquarium.push({ id, size: Math.floor(rnd(20, 80)), legend: !!ITEMS[id].legend }); save(); G.buildHotbar(); openAquarium(); });
        document.querySelectorAll('[data-aqout]').forEach(b => b.onclick = () => { const i = +b.dataset.aqout; const f = s.aquarium.splice(i, 1)[0]; if (f) addItem(f.id, 1, true); save(); G.buildHotbar(); openAquarium(); });
      }
    });
  }
  A.openAquarium = openAquarium;

  function openWardrobe() {
    const s = st(); const L = SP.PRESETS || [];
    const cur = SP.presetOf(s.p); s.p.preset = cur; if (s.p.look) s.p.look = { preset: cur };
    const btn = (p) => `<button class="v100-mini ${p.id === cur ? 'on' : ''}" data-wp="${p.id}" aria-pressed="${p.id === cur}">${esc((p.tag ? p.tag + ' ' : '') + p.name)}</button>`;
    const html = `<div class="v100-note">👗 계절 옷장 — 언제 어디서든 원작식 32×64 고해상도 도트 농부 스타일 12종 중에서 갈아입을 수 있어요. 고른 모습은 바로 저장돼요!</div>`
      + `<div style="margin-bottom:8px"><b style="font-family:var(--font-title);font-weight:400;color:var(--ink);font-size:13px">남성 6종</b><div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px">${L.filter(p => p.gender === 'm').map(btn).join('')}</div></div>`
      + `<div style="margin-bottom:8px"><b style="font-family:var(--font-title);font-weight:400;color:var(--ink);font-size:13px">여성 6종</b><div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px">${L.filter(p => p.gender === 'f').map(btn).join('')}</div></div>`;
    UI._open('v100_wardrobe', '👗 계절 옷장', html, {
      onMount() { document.querySelectorAll('[data-wp]').forEach(b => b.onclick = () => { const id = b.dataset.wp; if (!SP.hasPreset(id)) return; s.p.preset = id; s.p.look = SP.defaultLook(id); save(); openWardrobe(); }); }
    });
  }
  A.openWardrobe = openWardrobe;
  A.openPetAdopt = openPetAdopt; A.openAquarium = openAquarium;

  function openCellar() {
    const s = st(); if (s.houseLv < 3) { toast('지하 숙성실은 집 3단계 증축 후 열려요', ''); return; }
    s.machines['cellar:1,0'] = s.machines['cellar:1,0'] || { t: 'keg', item: 'm_keg', put: null, out: null, ready: false };
    s.machines['cellar:2,0'] = s.machines['cellar:2,0'] || { t: 'keg', item: 'm_keg', put: null, out: null, ready: false };
    s.machines['cellar:3,0'] = s.machines['cellar:3,0'] || { t: 'keg', item: 'm_keg', put: null, out: null, ready: false };
    const cards = [1, 2, 3].map(i => {
      const k = 'cellar:' + i + ',0'; const m = s.machines[k];
      const stt = m.ready && m.out ? `<span style="color:#b56a1a">✔ 숙성 완료 — ${ITEMS[m.out].emoji} ${ITEMS[m.out].name}</span>` : m.put ? `⏳ ${ITEMS[m.put].name} 숙성 중…` : '비어 있음';
      return `<div class="v100-card"><div class="vico">🛢️</div><div class="vt"><b>오크통 ${i}</b><small>${stt}</small></div><button class="v100-mini ${m.ready || !m.put ? 'gold' : ''}" data-cellar="${i}">${m.ready ? '꺼내기' : m.put ? '확인' : '넣기'}</button></div>`;
    }).join('');
    UI._open('v100_cellar', '🛢️ 지하 숙성실 — 오크통', `<div class="v100-note">집 3단계에 마련된 서늘한 지하 숙성실. 오크통 3개에 술·작물을 넣으면 하룻밤 뒤 더 값진 숙성품이 돼요!</div><div class="v100-grid">${cards}</div>`, {
      onMount() { document.querySelectorAll('[data-cellar]').forEach(b => b.onclick = () => { const k = 'cellar:' + b.dataset.cellar + ',0'; openMachine(Object.assign({ key: k }, s.machines[k])); setTimeout(() => { if (UI.modalName() === 'v100_keg' || UI.modalName() === 'v100_cellar') return; }, 0); }); }
    });
  }
  A.openCellar = openCellar;

  function openBabyRoom() {
    const s = st(); if (s.houseLv < 3) { toast('아기방은 집 3단계 증축 후 열려요', ''); return; }
    if (!s.married) { UI._open('v100_baby', '👶 아기방', '<div class="kn-lead">💍 결혼한 뒤에 아기를 맞이할 수 있어요!</div>'); return; }
    const spouse = D.VMAP[s.married];
    if (!s.baby) {
      UI._open('v100_baby', '👶 아기방 — 새 가족 맞이', `<div class="kn-lead">${esc(spouse.name)}와(과)의 아기를 맞이할 준비가 됐어요! 이름을 지어 주세요.</div>
        <div class="kn-badges"><span class="kn-badge ok">💍 ${esc(spouse.name)}</span><span class="kn-badge">🍼 매일 돌보기</span><span class="kn-badge">🌱 4일 걸음마 · 10일 어린이</span></div>
        <div class="kn-input"><input id="baby-name" maxlength="6" value="봄이" aria-label="아기 이름"><button class="kn-btn go" id="baby-born">👶 아기 낳기</button></div>`, {
        onMount() { $('#baby-born').onclick = () => { const nm = ($('#baby-name').value || '봄이').trim().slice(0, 6) || '봄이'; s.baby = { name: nm, days: 0, careDay: -1, bornDay: s.daysPlayed }; addPhoto('baby', '👶 ' + nm + ' 탄생', spouse.name + '와(과)의 아기 ' + nm + '이(가) 태어났어요. 아기방에 울음소리가 가득해요!', '🍼'); toast(`👶 아기 ${nm}이(가) 태어났어요! 매일 아기방에서 돌봐 주세요`, 'love'); save(); openBabyRoom(); };
        }
      }); return;
    }
    const b = s.baby; const stage = b.days >= 10 ? '어린이' : b.days >= 4 ? '걸음마' : '아기'; const cared = b.careDay === s.daysPlayed;
    UI._open('v100_baby', '👶 아기방 — ' + b.name, `<div class="kn-lead">${stage === '아기' ? '👶' : stage === '걸음마' ? '🧸' : '🧒'} <b>${esc(b.name)}</b> · ${stage} (${b.days}일째) — 부모 ${esc(G.state().p.name)} & ${esc(spouse.name)}</div>
      <div class="kn-badges"><span class="kn-badge ok">🍼 오늘 돌보기</span><span class="kn-badge ${b.days >= 4 ? 'ok' : ''}">🧸 걸음마 4일</span><span class="kn-badge ${b.days >= 10 ? 'ok' : ''}">🧒 어린이 10일</span></div>
      <div class="kn-actions"><button class="kn-btn go" id="baby-care" ${cared ? 'disabled' : ''}>${cared ? '오늘 돌보기 완료 ✔' : '🍼 돌보기 (먹이고 놀아주기)'}</button></div>`, {
      onMount() { const el = $('#baby-care'); if (el) el.onclick = () => { b.careDay = s.daysPlayed; s.baby.days = b.days; sfx('pop'); save(); toast(`👶 ${b.name}이(가) 웃었어요! (${b.days}일째)`, 'love'); openBabyRoom(); }; }
    });
  }

  A.openBabyRoom = openBabyRoom;

  /* ═══════════ 9. 미개척 보물섬 ═══════════ */
  const ISLAND_DIGS = [[16, 7], [31, 9], [26, 13], [35, 15], [14, 18], [28, 17]];   // v1.1.3 — 풀 클러스터를 피해 모래사장 위로 재배치
  function buildIsland() {
    if (Wd.ZONES.island) return Wd.ZONES.island;
    const W2 = 44, H2 = 30;
    const tiles = Array.from({ length: H2 }, () => Array(W2).fill('s'));
    const shoreY = x => 22 + (Math.sin(x * 0.55) * 1.2 > 0.4 ? 1 : 0) - (x > 36 ? 1 : 0);
    for (let x = 0; x < W2; x++) for (let y = shoreY(x); y < H2; y++) tiles[y][x] = 'w';
    /* v1.1.3 — 체커보드처럼 흩어지던 모래-풀 경계를 '뭉친 섬 숲 클러스터'로:
       ① 타원 군락(노이즈로 가장자리 흔들림) → ② 고립·가느다란 1칸 잔가지 반복 제거(직교 이웃 < 2)
       → ③ 1칸 구멍 메움 → ④ 4칸 미만 자투리 제거. 모든 풀 타일이 2×2 이상 덩어리로 뭉친다. */
    const keep = (x, y) => (x >= 9 && x <= 19 && y >= 8 && y <= 15) || (x >= 19 && x <= 23 && y >= 16 && y <= 24) || y < 1 || y > 27 || x < 1 || x > 42;
    const CL = [[8, 4.0, 6.0, 2.6], [19, 3.4, 3.4, 2.2], [28, 4.2, 4.6, 2.4], [38, 4.6, 4.2, 2.6],
      [38.5, 11.5, 4.2, 4.8], [39, 16.5, 3.0, 2.0], [4.5, 12.0, 2.8, 3.2], [4.5, 19.0, 2.4, 1.7], [25, 6.4, 2.6, 1.8]];
    for (let y = 1; y < H2 - 1; y++) for (let x = 1; x < W2 - 1; x++) {
      if (tiles[y][x] !== 's' || keep(x, y)) continue;
      for (let i = 0; i < CL.length; i++) {
        const c = CL[i]; const dd = ((x - c[0]) / c[2]) * ((x - c[0]) / c[2]) + ((y - c[1]) / c[3]) * ((y - c[1]) / c[3]);
        if (dd <= 1.0 + (Wd.h2(x, y, 771) - 0.5) * 0.45) { tiles[y][x] = 'm'; break; }
      }
    }
    const nbM = (x, y) => (tiles[y][x + 1] === 'm' ? 1 : 0) + (tiles[y][x - 1] === 'm' ? 1 : 0) + (tiles[y + 1][x] === 'm' ? 1 : 0) + (tiles[y - 1][x] === 'm' ? 1 : 0);
    // ② 잔가지·고립 타일 제거
    for (let ch = true; ch;) {
      ch = false;
      for (let y = 1; y < H2 - 1; y++) for (let x = 1; x < W2 - 1; x++) if (tiles[y][x] === 'm' && nbM(x, y) < 2) { tiles[y][x] = 's'; ch = true; }
    }
    // ③ 1칸 구멍 메움 + ② 재적용
    for (let r = 0; r < 3; r++) {
      const fills = [];
      for (let y = 1; y < H2 - 1; y++) for (let x = 1; x < W2 - 1; x++) if (tiles[y][x] === 's' && !keep(x, y) && nbM(x, y) >= 3) fills.push([x, y]);
      fills.forEach(p => { tiles[p[1]][p[0]] = 'm'; });
      for (let y = 1; y < H2 - 1; y++) for (let x = 1; x < W2 - 1; x++) if (tiles[y][x] === 'm' && nbM(x, y) < 2) tiles[y][x] = 's';
    }
    // ④ 4칸 미만 자투리 덩어리 제거
    {
      const seen = new Set();
      for (let y = 1; y < H2 - 1; y++) for (let x = 1; x < W2 - 1; x++) {
        if (tiles[y][x] !== 'm' || seen.has(x + ',' + y)) continue;
        const st = [[x, y]], comp = []; seen.add(x + ',' + y);
        while (st.length) {
          const a = st.pop(); comp.push(a);
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => {
            const nx = a[0] + d[0], ny = a[1] + d[1], k = nx + ',' + ny;
            if (tiles[ny] && tiles[ny][nx] === 'm' && !seen.has(k)) { seen.add(k); st.push([nx, ny]); }
          });
        }
        if (comp.length < 4) comp.forEach(p => { tiles[p[1]][p[0]] = 's'; });
      }
    }
    for (let y = 19; y <= 22; y++) tiles[y][21] = 'd';
    // 야자수 — 체험/발굴/텃밭/부두 자리는 비운다 (밀린 밑바닥 타일 's'/'m' 을 treeBase 에 기억)
    const treeBase = {}; const trees = [];
    const palmSpots = [[5, 4], [12, 4], [20, 3], [27, 4], [31, 7], [38, 4], [41, 10], [40, 17], [34, 18], [29, 14], [24, 10], [17, 17], [11, 18], [6, 12], [3, 16], [36, 22], [15, 6], [33, 2]];
    palmSpots.forEach(([x, y]) => {
      if (keep(x, y) || tiles[y][x] === 'w' || tiles[y][x] === 'd') return;
      treeBase[x + ',' + y] = tiles[y][x]; tiles[y][x] = 'Y';
      trees.push({ tx: x, ty: y, ch: 'Y', sp: 'palm', big: false });
    });
    const rocks = [[10, 15], [30, 13], [24, 18], [36, 6]].filter(r => tiles[r[1]][r[0]] === 's' || tiles[r[1]][r[0]] === 'm');
    const z = {
      id: 'island', name: '미개척 보물섬', w: W2, h: H2, tiles, buildings: [],
      props: [],
      rocks, rockMap: {}, water: [], bmap: {}, pset: {}, chests: [],
      trees, treeBase, treeMap: {},
      forages: [['berry', 6, 8], ['flower', 32, 6], ['herb', 13, 19], ['mushroom', 36, 13], ['berry', 28, 11], ['flower', 40, 19], ['honey', 15, 17]].map((f, i) => ({ item: f[0], tx: f[1], ty: f[2], key: 'island' + i })),
      spots: { dock: [21, 20], field: [14, 12], ruins: [36, 8], camp: [8, 18], shore: [30, 20], jungle: [38, 12] },
      exits: [{ tx: 21, ty: 22, to: ['harbor', 27, 23] }],
      entry: [21, 20], pw: W2 * TS, ph: H2 * TS,
      _digs: ISLAND_DIGS,
    };
    rocks.forEach((r, i) => z.rockMap[r[0] + ',' + r[1]] = i);
    Wd.ZONES.island = z;
    return z;
  }
  A.buildIsland = buildIsland;

  function unlockIsland(travel) {
    const s = st(); s.islandUnlocked = true;
    const mz = Wd.MAP_ZONES.find(z => z.id === 'island'); if (mz) { mz.locked = false; mz.name = '미개척 보물섬'; mz.desc = '피터 선장의 항해로 열린 보물섬 — 열대 작물·유물 발굴·전설 물고기 5대장'; }
    buildIsland(); addPhoto('island', '🏝️ 미개척 보물섬 상륙', '피터 선장의 배를 타고 안개 너머 보물섬에 첫 발을 내디뎠어요. 야자수와 전설의 바다가 펼쳐져 있다!', '🏝️');
    save();
    if (travel) { UI.closeModal(); G.transition(() => { s.zone = 'island'; s.px = 21 * TS + TS / 2; s.py = 20 * TS + TS / 2 + 8; s.dir = 'down'; G.onZoneEnter('island'); save(); }, 600); }
  }
  A.unlockIsland = unlockIsland;
  function openSail() {
    const s = st();
    if (!s.islandUnlocked) {
      UI._open('v100_sail', '⛵ 피터 선장의 보물섬 항해', `<div class="kn-lead">🧔‍♂️ 피터 선장: “바람이 참 좋구먼. 안개 너머 <b>미개척 보물섬</b>으로 함께 가 보겠나?”</div>
        <div class="kn-badges"><span class="kn-badge">🏝️ 열대 텃밭</span><span class="kn-badge">⛏️ 발굴 지점 6곳</span><span class="kn-badge ok">🐟 전설 물고기 5대장</span></div>
        <div class="kn-actions"><button class="kn-btn back" id="sail-go">⛵ 배에 올라 보물섬으로 출항!</button></div>`, { onMount() { $('#sail-go').onclick = () => { sfx('door'); unlockIsland(true); }; } });
      return;
    }
    buildIsland();
    UI._open('v100_sail', '⛵ 보물섬 항해', `<div class="kn-lead">🏝️ <b>미개척 보물섬</b> — 열대 작물·발굴·전설의 물고기 5대장이 기다려요. 돌아오려면 부두 끝 출구로!</div>
      <div class="kn-badges"><span class="kn-badge">🌴 열대 텃밭 7×4</span><span class="kn-badge">⛏️ 발굴</span><span class="kn-badge ok">🐟 전설 어장</span></div>
      <div class="kn-actions"><button class="kn-btn back" id="sail-here">항구에 남기</button><button class="kn-btn go" id="sail-isle">🏝️ 보물섬으로 출항</button></div>`, {
      onMount() { $('#sail-isle').onclick = () => { sfx('door'); UI.closeModal(); G.transition(() => { s.zone = 'island'; s.px = 21 * TS + TS / 2; s.py = 20 * TS + TS / 2 + 8; s.dir = 'down'; G.onZoneEnter('island'); save(); }, 500); }; $('#sail-here').onclick = () => UI.closeModal(); }
    });
  }

  /* ═══════════ 10. 별빛 광산 20층 · 100층 무한 유적 — v1.1.4 몹 12종 & 매 10층 보스 ═══════════ */
  function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const FW = 26, FH = 18;
  function floorId(kind, n) { return (kind === 'mine' ? 'mine_f' : 'ruins_f') + n; }
  /* v1.1.4 — 잡몹 8종 (등장 층 · 체력/공격력) */
  const MON_DEF = {
    slime:    { name: '숲 슬라임',      range: [1, 5],    hp: [10, 10],   dmg: [4, 4] },
    bat:      { name: '동굴 박쥐',      range: [3, 9],    hp: [14, 14],   dmg: [6, 6] },
    mushroom: { name: '독포자 버섯',    range: [6, 12],   hp: [22, 22],   dmg: [8, 8] },
    goblin:   { name: '광부 고블린',    range: [8, 15],   hp: [28, 28],   dmg: [9, 9], ore: true },
    golem:    { name: '바위 골렘',      range: [11, 19],  hp: [42, 42],   dmg: [12, 12] },
    skeleton: { name: '고대 해골 기사', range: [1, 39],   hp: [55, 85],   dmg: [14, 18] },
    lava:     { name: '용암 정령',      range: [41, 79],  hp: [95, 135],  dmg: [20, 25] },
    wraith:   { name: '별빛 망령',      range: [61, 99],  hp: [140, 190], dmg: [26, 32] },
  };
  /* v1.1.4 — 보스 4종 */
  const BOSS_DEF = {
    boss_slime:  { name: '거대 킹 슬라임',   hp: [110, 110], dmg: [12, 12] },
    boss_golem:  { name: '별빛 골렘 왕',     hp: [240, 240], dmg: [18, 18] },
    boss_demon:  { name: '진홍 흑요석 마왕', hp: [350, 850], dmg: [22, 34] },
    boss_dragon: { name: '천상 성룡 가디언', hp: [1200, 1200], dmg: [40, 40] },
  };
  A.MON_DEF = MON_DEF; A.BOSS_DEF = BOSS_DEF;
  function isBossFloor(kind, n) {
    if (kind === 'mine') return n === 10 || n === 20;
    return n >= 10 && n <= 100 && n % 10 === 0;
  }
  function floorBossKind(kind, n) {
    if (kind === 'mine') return n === 10 ? 'boss_slime' : (n === 20 ? 'boss_golem' : null);
    if (n === 100) return 'boss_dragon';
    if (n % 10 === 0) return 'boss_demon';
    return null;
  }
  function floorMobKinds(kind, n) {
    const out = [];
    for (const k in MON_DEF) {
      const kd = MON_DEF[k];
      if (kind === 'mine') { if (n >= kd.range[0] && n <= kd.range[1] && kd.range[1] <= 19) out.push(k); }
      else { if ((k === 'skeleton' && n <= 39) || (k === 'lava' && n >= 41 && n <= 79) || (k === 'wraith' && n >= 61 && n <= 99)) out.push(k); }
    }
    if (!out.length) out.push(kind === 'mine' ? 'slime' : 'skeleton');
    return out;
  }
  function mobStats(kind, n) {
    const d = MON_DEF[kind]; const t = Math.max(0, Math.min(1, (n - d.range[0]) / Math.max(1, d.range[1] - d.range[0])));
    return { hp: Math.round(d.hp[0] + (d.hp[1] - d.hp[0]) * t), dmg: Math.round((d.dmg[0] + (d.dmg[1] - d.dmg[0]) * t) * 10) / 10 };
  }
  function bossStats(bkind, n) {
    const d = BOSS_DEF[bkind];
    if (bkind === 'boss_demon') { const t = Math.max(0, Math.min(1, (n - 10) / 80)); return { hp: Math.round(d.hp[0] + (d.hp[1] - d.hp[0]) * t), dmg: Math.round((d.dmg[0] + (d.dmg[1] - d.dmg[0]) * t) * 10) / 10 }; }
    return { hp: d.hp[0], dmg: d.dmg[0] };
  }
  A.floorInfo = function (kind, n) {
    const boss = floorBossKind(kind, n);
    return { id: floorId(kind, n), kind, n, boss, bossName: boss ? BOSS_DEF[boss].name : null, bossStats: boss ? bossStats(boss, n) : null,
      mobs: boss ? [] : floorMobKinds(kind, n).map(k => ({ kind: k, name: MON_DEF[k].name, ...mobStats(k, n) })), chestTier: D.weaponTierForFloor(kind, n) };
  };
  function buildFloor(kind, n) {
    const id = floorId(kind, n); if (Wd.ZONES[id]) return Wd.ZONES[id];
    const rand = mulberry((kind === 'mine' ? 9100 : 42000) + n * 7919);
    const tiles = Array.from({ length: FH }, () => Array(FW).fill('r'));
    for (let y = 1; y < FH - 1; y++) for (let x = 1; x < FW - 1; x++) tiles[y][x] = 'o';
    const entry = [2, 2], down = [FW - 3, FH - 3], up = [3, 2];
    const safe = (x, y, r) => (Math.hypot(x - 2, y - 2) < (r || 3)) || (Math.hypot(x - down[0], y - down[1]) < 3) || (Math.hypot(x - 12, y - 8) < 3) || x < 1 || y < 1 || x >= FW - 1 || y >= FH - 1;
    /* v1.3.3 — 지하 광산 리마스터 배치: 광차 레일(상단 y=2 가로 직선) · 지하 연못(18..20, 5..6) */
    const rails = {}; for (let x = 5; x <= 22; x++) rails[x + ',2'] = 'h';
    const pond = [];
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) { const tx = 18 + dx, ty = 5 + dy; tiles[ty][tx] = 'w'; pond.push([tx, ty]); }
    const onRail = (x, y) => !!rails[x + ',' + y];
    const onPond = (x, y) => tiles[y] && tiles[y][x] === 'w';
    // 기둥 벽
    for (let i = 0; i < 10 + Math.floor(rand() * 6); i++) {
      const x = 3 + Math.floor(rand() * (FW - 7)), y = 3 + Math.floor(rand() * (FH - 6));
      if (safe(x, y, 3) || onRail(x, y) || onPond(x, y)) continue; tiles[y][x] = 'r';
      if (rand() < 0.5 && !safe(x + 1, y, 3) && tiles[y][x + 1] === 'o' && !onRail(x + 1, y)) tiles[y][x + 1] = 'r';
    }
    const isBoss = isBossFloor(kind, n);
    const rocks = [];
    const rcount = isBoss ? 4 : 7 + Math.min(9, Math.floor(n / 2));
    for (let i = 0; i < rcount * 8 && rocks.length < rcount; i++) {
      const x = 1 + Math.floor(rand() * (FW - 2)), y = 1 + Math.floor(rand() * (FH - 2));
      if (tiles[y][x] !== 'o' || safe(x, y, 2) || onRail(x, y)) continue; if (rocks.some(r => r[0] === x && r[1] === y)) continue;
      const rk = rand();
      let kd = 'rock';
      if (kind === 'ruins' && n >= 4 && rk > 0.8) kd = 'star'; else if (rk > 0.55 && (kind === 'ruins' || n >= 2)) kd = 'ore'; else if (rk > 0.9 && n >= 12) kd = 'star';
      rocks.push([x, y, kd]);
    }
    // v1.1.4 몹 — 보스 층은 보스 1마리, 일반 층은 층별 잡몹 구성으로 섞어서 배치
    const slimes = [];
    if (isBoss) {
      const bkind = floorBossKind(kind, n); const bs = bossStats(bkind, n);
      slimes.push([12, 8, { custom: true, floorN: n, floorKind: kind, hp: bs.hp, maxHp: bs.hp, dmg: bs.dmg, kind: bkind, boss: true, name: BOSS_DEF[bkind].name }]);
    } else {
      const kinds = floorMobKinds(kind, n);
      const cnt = kind === 'mine' ? Math.min(8, 3 + Math.floor(n / 3)) : Math.min(10, 5 + Math.floor(n / 5));
      for (let i = 0; i < cnt * 14 && slimes.length < cnt; i++) {
        const x = 3 + Math.floor(rand() * (FW - 6)), y = 3 + Math.floor(rand() * (FH - 6));
        if (tiles[y][x] !== 'o' || safe(x, y, 4) || onRail(x, y)) continue; if (slimes.some(s => s[0] === x && s[1] === y)) continue;
        const kd = kinds[Math.floor(rand() * kinds.length)];
        const ms = mobStats(kd, n);
        slimes.push([x, y, { custom: true, floorN: n, floorKind: kind, hp: ms.hp, maxHp: ms.hp, dmg: ms.dmg, kind: kd, name: MON_DEF[kd].name }]);
      }
    }
    // 발굴 지점
    const digs = [];
    const dc = kind === 'mine' ? 2 + (n % 2) : 3;
    for (let i = 0; i < dc * 12 && digs.length < dc; i++) {
      const x = 2 + Math.floor(rand() * (FW - 4)), y = 2 + Math.floor(rand() * (FH - 4));
      if (tiles[y][x] !== 'o' || safe(x, y, 3) || onRail(x, y)) continue; if (digs.some(d => d[0] === x && d[1] === y) || rocks.some(r => r[0] === x && r[1] === y)) continue;
      digs.push([x, y]);
    }
    // v1.1.4 층별 보물상자 (보스 층 2개 · 일반 층 1개) — 층 등급에 맞는 무기·재료
    const props = [];
    const chestTier = D.weaponTierForFloor(kind, n);
    const chestN = isBoss ? 2 : 1;
    let cid = 0;
    for (let i = 0; i < chestN * 16 && cid < chestN; i++) {
      const x = 3 + Math.floor(rand() * (FW - 6)), y = 3 + Math.floor(rand() * (FH - 6));
      if (tiles[y][x] !== 'o' || safe(x, y, 3) || onRail(x, y)) continue;
      if (slimes.some(s => s[0] === x && s[1] === y) || rocks.some(r => r[0] === x && r[1] === y) || digs.some(d => d[0] === x && d[1] === y)) continue;
      if (props.some(p => p.tx === x && p.ty === y)) continue;
      if (props.some(p => Math.abs(p.tx - x) <= 2 && Math.abs(p.ty - y) <= 2)) continue;   // 상자가 나란히 붙어 겹쳐 보이지 않게 최소 2칸 간격
      props.push({ type: 'chest', tx: x, ty: y, cid: cid++, wtier: chestTier, deep: chestTier >= 3, floorN: n, floorKind: kind });
    }
    const exits = [{ tx: up[0], ty: up[1], to: n <= 1 ? ['in_mine_lobby', 6, 10] : [floorId(kind, n - 1), 2, 2] }];
    const bossGone = isBoss && st() && st().slimeDead && st().slimeDead['s' + id + ':0'];
    if (!isBoss) {
      if (kind === 'ruins' && n >= 100) { /* 100층 정점: 아래 출구 없음 */ }
      else exits.push({ tx: down[0], ty: down[1], to: [floorId(kind, n + 1), 2, 2] });
    } else if (bossGone) {
      if (kind === 'mine') exits.push({ tx: down[0], ty: down[1], to: n === 20 ? ['ruins_f1', 2, 2] : ['mine_f11', 2, 2] });
      else if (n < 100) exits.push({ tx: down[0], ty: down[1], to: [floorId('ruins', n + 1), 2, 2] });
    }
    const rockMap = {}; rocks.forEach((r, i) => rockMap[r[0] + ',' + r[1]] = i);
    /* v1.3.3 — 광산 데코 배치 (배치가 끝난 뒤 층 번호 해시로 결정적 선택 — 난수 순서를 건드리지 않는다)
       · 나무 버팀목(상단 벽) · 횃불(상·좌·우 벽) · 랜턴(하단 벽) · 광석 맥(구리·철·금·자수정) · 광차(레일 위) */
    const wallSpots = [];
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      if (tiles[y][x] !== 'r') continue;
      const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(d => { const tx = x + d[0], ty = y + d[1]; return tx >= 0 && ty >= 0 && tx < FW && ty < FH && tiles[ty][tx] !== 'r'; });
      if (nb) wallSpots.push([x, y]);
    }
    const hs = (x, y, sd) => { let v = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(n + sd * 17, 83492791)) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    const torches = [], lanterns = [], oreVeins = [], timbers = [];
    [6, 13, 20].forEach((bx, i) => { const tx = bx + ((n + i) % 3) - 1; if (tx >= 2 && tx <= FW - 3 && tiles[0][tx] === 'r' && tiles[1][tx] !== 'r') timbers.push([tx, 0]); });
    const isTimber = (x, y) => timbers.some(t => t[0] === x && t[1] === y);
    wallSpots.forEach(([x, y]) => {
      if (isTimber(x, y)) return;
      const r1 = hs(x, y, 1);
      if (y === 0 || x === 0 || x === FW - 1) { if (r1 < 0.10) torches.push([x, y]); }
      else if (y === FH - 1) { if (r1 < 0.12) lanterns.push([x, y]); }
      if (r1 > 0.72 && torches.length + lanterns.length < 12) {
        const r2 = hs(x, y, 2); const deep = kind === 'ruins' ? Math.min(1, n / 60) : Math.min(1, n / 20);
        let k = 'ore_copper';
        if (r2 < 0.28) k = 'ore_copper'; else if (r2 < 0.55) k = 'ore_iron'; else if (r2 < 0.82 - deep * 0.06) k = 'ore_gold'; else k = 'ore_amethyst';
        oreVeins.push([x, y, k]);
      }
    });
    if (torches.length > 7) torches.length = 7;
    if (lanterns.length > 4) lanterns.length = 4;
    if (oreVeins.length > 14) oreVeins.length = 14;
    const carts = [[7 + (n % 6), 2]];
    const bname = isBoss ? ' — 👑 ' + BOSS_DEF[floorBossKind(kind, n)].name : '';
    const z = {
      id, name: (kind === 'mine' ? `별빛 광산 ${n}층` : `무한 유적 ${n}층`) + bname,
      w: FW, h: FH, tiles, buildings: [], props, forages: [], rocks, rockMap, water: pond, bmap: {}, pset: {}, chests: [], trees: [], treeBase: {}, treeMap: {},
      slimes, exits, spots: { entry, ladder_up: up, ladder_down: down, boss: [12, 8] }, entry, pw: FW * TS, ph: FH * TS,
      _digs: digs, _floor: { kind, n }, _isBoss: isBoss,
      _rails: rails, _pond: pond, _carts: carts, _torches: torches, _lanterns: lanterns, _oreVeins: oreVeins, _timbers: timbers,
    };
    Wd.ZONES[id] = z;
    return z;
  }
  A.buildFloor = buildFloor;
  A.prepareZone = function (id) {
    if (!id) return;
    if (id === 'in_farmhouse') { ensureHouseHotspots(); return; }
    if (id === 'island') { buildIsland(); return; }
    let m = /^mine_f(\d+)$/.exec(id); if (m) { const n = clamp(+m[1], 1, 20); buildFloor('mine', n); return; }
    m = /^ruins_f(\d+)$/.exec(id); if (m) { const n = clamp(+m[1], 1, 100); buildFloor('ruins', n); return; }
  };
  /* v1.1.9 — 지하 숙성실 · 아기방은 ≡ 메뉴가 아니라 우리 집 안 벽면 핫스팟으로 직접 찾아간다 (집 3단계 해금)
     · (10,4)-(11,4) 🛢️ 지하 숙성실 문 · (15,4) 👶 아기방 문 — 벽 아래(5행)에 서서 위를 보고 【행동】 */
  function ensureHouseHotspots() {
    const z = Wd.ZONES.in_farmhouse; if (!z || !z.hotspots) return;
    /* v1.2.0 — 우리 집 벽면 달력 핫스팟 (집 단계와 무관하게 항상) — 벽 아래(5행)에 서서 위를 보고 【행동】 → 축제·생일 달력 */
    if (!z.hotspots.some(h => h.id === 'wall_calendar')) z.hotspots.push({ id: 'wall_calendar', tx: 14, ty: 4, w: 1, h: 1, label: '🗓️ 벽면 달력 — 축제·생일', kind: 'calendar' });
    const s = st(); const lv = s ? (s.houseLv || 1) : 1;
    const has = z.hotspots.some(h => h.id === 'cellar_door');
    if (lv >= 3 && !has) {
      z.hotspots.push({ id: 'cellar_door', tx: 10, ty: 4, w: 2, h: 1, label: '🛢️ 지하 숙성실 — 오크통 3개', kind: 'cellar' });
      z.hotspots.push({ id: 'baby_room', tx: 15, ty: 4, w: 1, h: 1, label: '👶 아기방 — 아기 돌보기', kind: 'baby' });
    } else if (lv < 3 && has) {
      z.hotspots = z.hotspots.filter(h => h.id !== 'cellar_door' && h.id !== 'baby_room');
    }
  }
  function enterFloor(kind, n) {
    const s = st(); n = kind === 'mine' ? clamp(n | 0, 1, 20) : clamp(n | 0, 1, 100);
    if (kind === 'ruins' && !s.mine.bossDead) { toast('🔒 무한 유적은 별빛 광산 20층 보스를 격파하면 열려요', ''); return; }
    if (kind === 'mine' && n > s.mine.maxFloor) { n = s.mine.maxFloor; }
    s.mine.floor = n; s.mine.inRuins = kind === 'ruins';
    if (kind === 'mine') s.mine.maxFloor = Math.max(s.mine.maxFloor, n);
    if (kind === 'ruins') s.mine.ruinsBest = Math.max(s.mine.ruinsBest || 0, n);
    const id = floorId(kind, n); A.prepareZone(id);
    UI.closeModal(); sfx('door');
    G.transition(() => { s.zone = id; s.px = 2 * TS + TS / 2; s.py = 2 * TS + TS / 2 + 8; s.dir = 'down'; G.onZoneEnter(id); save(); }, 300);
  }
  A.enterFloor = enterFloor;
  function openMineElevator() {
    const s = st(); const maxF = s.mine.maxFloor || 1;
    const mineBtns = [1, 5, 10, 15, 20].filter(f => f <= maxF).map(f => `<button class="kn-btn small ${f === (s.mine.floor || 1) && !s.mine.inRuins ? 'go' : ''}" data-elev="mine:${f}">${f === 20 ? '👑 20층 보스' : f === 10 ? '👑 10층 보스' : f + '층'}</button>`).join('') + (maxF < 20 ? `<button class="kn-btn small go" data-elev="mine:${maxF}">▶ 다음 층 (${maxF}층)</button>` : '');
    const ruins = s.mine.bossDead
      ? `<div class="kn-lead">🌀 <b>100층 무한 유적</b> — 보스를 무찌르고 열린 끝없는 유적! 매 10층마다 <b>진홍 흑요석 마왕</b>, 100층엔 <b>천상 성룡 가디언</b>이 기다려요. 최고 기록 ${s.mine.ruinsBest || 0}층</div><div class="kn-actions"><button class="kn-btn go" data-elev="ruins:1">🌀 유적 1층부터</button>${(s.mine.ruinsBest || 0) > 1 ? `<button class="kn-btn" data-elev="ruins:${s.mine.ruinsBest}">기록 지점 (${s.mine.ruinsBest}층)</button>` : ''}</div>`
      : `<div class="kn-lead dim">🔒 <b>100층 무한 유적</b> — 20층 보스 「별빛 골렘 왕」을 격파하면 열려요!</div>`;
    UI._open('v100_elev', '🛗 광산 승강기 — 별빛 광산 · 무한 유적', `<div class="kn-lead">⛏️ 내려갈 층을 골라요 — <b>매 10층 보스</b>(10·20층 · 유적 10~100층)가 기다립니다!</div>
      <div class="kn-badges"><span class="kn-badge">🏔️ 최고 도달 ${maxF}층</span><span class="kn-badge ok">⚡ 기력 ${Math.round(s.stamina)}/100</span><span class="kn-badge ${s.mine.bossDead ? 'ok' : ''}">🌀 유적 ${s.mine.ruinsBest || 0}층</span></div>
      <div class="kn-choices">${mineBtns}</div>${ruins}<div class="kn-actions"><button class="kn-btn back" id="elev-close">닫기</button></div>`, {
      onMount() {
        document.querySelectorAll('[data-elev]').forEach(b => b.onclick = () => { const [k, f] = b.dataset.elev.split(':'); enterFloor(k, +f); });
        const c = $('#elev-close'); if (c) c.onclick = () => UI.closeModal();
      }
    });
  }

  let sfxFn = () => { };
  function grantRing() {
    const s = st(); const unowned = D.RING_ORDER.filter(r => !s.rings.includes(r));
    if (!unowned.length) { gold(1500); toast('💍 전설 반지를 이미 모두 모았어요 — 대신 1,500 G를 받았어요!', 'gold'); return null; }
    const id = pick(unowned); s.rings.push(id);
    toast(`💍 전설의 반지 — ${RINGS[id].emoji} ${RINGS[id].name} 획득! 벚꽃 성소 제단에서 장착하세요 (${RINGS[id].desc})`, 'love');
    return id;
  }
  A.grantRing = grantRing;
  A.onMonsterKill = function (s) {
    const stt = st(); if (!s || !s.custom) return false;
    const n = s.floorN || 1; const kind = s.floorKind || 'mine';
    fxPickup = { x: s.x, y: s.y + 8, i: 0 };
    const extra = [];
    // v1.1.4 잡몹별 드롭
    if (s.kind === 'goblin') { const ore = pick(['copper', 'iron', 'coal', 'goldore']); const on = 1 + (chance(0.5) ? 1 : 0); addItem(ore, on, true); extra.push(`${ITEMS[ore].emoji}${ITEMS[ore].name}×${on}`); }
    else if (!s.boss) addItem('slimegel', 1 + (chance(0.4) ? 1 : 0), true);
    if (s.kind === 'skeleton' && chance(0.12)) { const art = pick(['oldcoin', 'fossil', 'oldkey']); addItem(art, 1, true); extra.push(`${ITEMS[art].emoji}${ITEMS[art].name}`); }
    if (kind === 'mine' && n > stt.mine.maxFloor && !s.boss) { stt.mine.maxFloor = n; }
    const g = Math.round((16 + n * (kind === 'ruins' ? 7 : 5)) * (G.perk('combat8b') ? 1.25 : 1)); gold(g);
    G.xp('combat', 15 + Math.min(35, n));
    const artChance = 0.15 + (kind === 'ruins' ? 0.12 : 0) + luckBonus() * 0.08;
    if (chance(artChance)) { const art = pick(ARTIFACTS); addItem(art, 1, true); extra.push(`${ITEMS[art].emoji}${ITEMS[art].name}`); }
    if (chance(0.35)) { const ore = pick(['copper', 'iron', 'coal', 'goldore']); addItem(ore, 1, true); extra.push(`${ITEMS[ore].emoji}${ITEMS[ore].name}`); }
    const wt = D.weaponTierForFloor(kind, n);
    if (s.boss) {
      // 보스: 층 등급 무기 1종 확정 + 보상 + 아래 계단 개방
      const wg = grantWeapon(null, { tier: wt, silent: true });
      if (wg) extra.push(`${wg.tierEmoji}${wg.name}`); else { addItem('starcrystal', 1, true); extra.push('💎별빛 수정×1'); }
      let goldB = 0, photo = null;
      if (s.kind === 'boss_slime') { goldB = 600; addItem('starcrystal', 1, true); addItem('gold_bar', 1, true); addItem('copper_bar', 2, true); photo = ['boss_slime', '👑 거대 킹 슬라임 격파', '별빛 광산 10층의 거대 킹 슬라임을 물리치고 11층으로 가는 계단을 열었어요!', '⚔️']; s.mq.boss10 = 1; setTimeout(() => { try { checkMainQuests(); } catch (e) { } }, 0); }
      else if (s.kind === 'boss_golem') { goldB = 1500; addItem('starcrystal', 3, true); addItem('gold_bar', 2, true); stt.mine.bossDead = true; stt.mine.ruinsUnlocked = true; photo = ['boss', '👑 별빛 골렘 왕 격파', '별빛 광산 20층의 보스를 무찌르고 100층 무한 유적의 문을 열었어요!', '⚔️']; }
      else if (s.kind === 'boss_demon') { goldB = 1200 + n * 10; addItem('starcrystal', 2, true); addItem('gold_bar', 1, true); photo = ['boss_demon_' + n, '👑 진홍 흑요석 마왕 격파 (' + n + '층)', '무한 유적 ' + n + '층의 진홍 흑요석 마왕을 물리쳤어요!', '🔥']; }
      else if (s.kind === 'boss_dragon') { goldB = 10000; addItem('starcrystal', 10, true); addItem('gold_bar', 5, true); photo = ['boss_dragon', '🐉 천상 성룡 가디언 격파', '무한 유적 100층 최종 보스 천상 성룡 가디언을 물리쳤어요!', '🐉']; }
      gold(goldB);
      const artN = s.kind === 'boss_dragon' ? 3 : (s.kind === 'boss_slime' ? 1 : 2);
      for (let i = 0; i < artN; i++) { const art = pick(ARTIFACTS); addItem(art, 1, true); extra.push(`${ITEMS[art].emoji}${ITEMS[art].name}`); }
      if (s.kind === 'boss_golem' || s.kind === 'boss_dragon' || chance(0.5)) grantRing();
      if (photo) addPhoto(photo[0], photo[1], photo[2], photo[3]);
      // 보스 격파 후 아래층 계단 개방 (mine 10→11층 · mine 20→유적 1층 · 유적 n→n+1층)
      const zid = floorId(kind, n); const z = Wd.ZONES[zid];
      if (z) {
        let to = null;
        if (kind === 'mine' && n === 20) to = ['ruins_f1', 2, 2];
        else if (kind === 'mine' && n === 10) to = ['mine_f11', 2, 2];
        else if (kind === 'ruins' && n < 100) to = [floorId('ruins', n + 1), 2, 2];
        if (to && !z.exits.some(e => e.to[0] === to[0])) { z.exits.push({ tx: FW - 3, ty: FH - 3, to }); Wd.invalidateTerrain(); }
      }
      toast(`👑 ${s.name} 격파!! +${goldB.toLocaleString()} G${extra.length ? ' · ' + extra.join(' · ') : ''}`, 'gold');
      sfxFn('win');
    } else {
      if (chance(kind === 'ruins' ? 0.045 : 0.03)) { const wg = grantWeapon(null, { tier: wt, silent: true }); if (wg) extra.push(`${wg.tierEmoji} ${wg.name} 드롭!`); }
      else if (chance(0.012 + luckBonus() * 0.008 + (kind === 'ruins' ? n * 0.0006 : 0))) grantRing();
    }
    save(); G.buildHotbar();
    fxPickup = null;
    if (!s.boss) toast(`⚔️ ${s.name} 처치! +${g} G${extra.length ? ' · ' + extra.join(' · ') : ''}`, 'good');
    return true;
  };
  A.ringDmg = () => { const s = st(); return s && s.ring === 'ring_warrior' ? 1.35 : 1; };

  /* ── 발굴 (광산·보물섬) ── */
  function tryDig(zoneZ, tx, ty) {
    const s = st(); const digs = zoneZ._digs || []; const idx = digs.findIndex(d => d[0] === tx && d[1] === ty); if (idx < 0) return false;
    const k = zoneZ.id + ':' + idx; if (s.digs[k]) return false;
    s.digs[k] = 1; G.xp('mine', 14); sfxFn('mine');
    fxPickup = { x: tx * TS + TS / 2, y: ty * TS + TS / 2 + 14, i: 0 };
    const roll = Math.random() + luckBonus() * 0.12 + (zoneZ.id === 'island' ? 0.2 : 0);
    if (roll > 0.82) { const art = pick(ARTIFACTS); addItem(art, 1, true); toast(`⛏️ 유물 발굴! ${ITEMS[art].emoji} ${ITEMS[art].name}을(를) 찾았어요!`, 'gold'); }
    else if (roll > 0.55) { const it = pick(['oldcoin', 'fossil', 'treasure_map', 'coal', 'copper']); addItem(it, 1, true); toast(`⛏️ 발굴 성공! ${ITEMS[it].emoji} ${ITEMS[it].name} 획득!`, 'good'); }
    else if (roll > 0.35) { addItem('stone', 2, true); toast('⛏️ 돌 조각 몇 개가 나왔어요 (돌 ×2)', ''); }
    else toast('⛏️ 파 보니 아무것도 없네요… 다른 발굴 지점을 찾아보세요', '');
    fxPickup = null;
    save(); G.buildHotbar(); return true;
  }

  /* ═══════════ 11. 장비 · 전설 반지 · 마법 인챈트 ═══════════ */
  const ENCH = {
    bounty: { name: '풍요', emoji: '🌿', desc: lv => `수확 +${lv * 10}% · 광석 2배 +${lv * 6}%` },
    luck:   { name: '행운', emoji: '🍀', desc: lv => `품질·희귀 확률 +${lv * 12}%` },
    swift:  { name: '신속', emoji: '💨', desc: lv => `이동 속도 +${lv * 3}%` },
  };
  A.ENCH = ENCH;
  function openGear() {
    const s = st();
    const ringCards = D.RING_ORDER.map(id => { const r = RINGS[id]; const own = s.rings.includes(id); const on = s.ring === id; return `<div class="v100-card"><div class="vico">${r.emoji}</div><div class="vt"><b>${esc(r.name)} ${on ? '<span style="color:#4f8a3a">✔ 장착 중</span>' : ''}</b><small>${own ? esc(r.desc) : '🔒 아직 얻지 못함 — 광산 보스·유적에서 드롭'}</small></div>${own ? `<button class="v100-mini ${on ? '' : 'gold'}" data-ring="${id}">${on ? '해제' : '장착'}</button>` : ''}</div>`; }).join('');
    const toolNames = { hoe: '괭이', water: '물뿌리개', axe: '도끼', pick: '곡괭이' };
    const enchCards = Object.keys(toolNames).map(tool => {
      const cur = s.ench[tool];
      const opts = Object.keys(ENCH).map(k => {
        const lv = cur && cur.kind === k ? cur.lv : 0; const next = lv + 1; const maxed = next > 3;
        const cost = 800 * next + 300; const needCrystal = next;
        const can = !maxed && s.gold >= cost && (s.inv.starcrystal || 0) >= needCrystal;
        return `<div class="v100-card"><div class="vico">${ENCH[k].emoji}</div><div class="vt"><b>${ENCH[k].name} ${lv ? 'Lv.' + lv : ''}</b><small>${ENCH[k].desc(Math.max(1, lv))}${maxed ? ' · MAX' : ` → 다음 Lv.${next}: ${cost.toLocaleString()}G + ✨별빛 수정 ${needCrystal}`}</small></div>${maxed ? '<span class="pill">MAX</span>' : `<button class="v100-mini ${can ? 'gold' : ''}" data-ench="${tool}:${k}" ${can ? '' : 'disabled'}>${lv ? '강화' : '부여'}</button>`}</div>`;
      }).join('');
      return `<div style="margin-bottom:9px"><b style="font-family:var(--font-title);font-weight:400;color:var(--ink);font-size:14px">${toolNames[tool]} ${cur ? `— ${ENCH[cur.kind].emoji} ${ENCH[cur.kind].name} Lv.${cur.lv}` : '(인챈트 없음)'}</b><div class="v100-grid" style="margin-top:4px">${opts}</div></div>`;
    }).join('');
    const html = `<div class="v100-note">💍 <b>전설의 반지 4종</b> — 하나만 장착할 수 있어요. 광산 보스·유적 몬스터·주민 서브 스토리에서 얻어요.</div><div class="v100-grid">${ringCards}</div>
      <div class="v100-note" style="margin-top:10px">✨ <b>마법 인챈트</b> — 벚꽃 성소의 천년 벚꽃나무(성소 안) 또는 여기에서 도구 4종에 마법을 부여·강화해요 (최대 Lv.3 · 골드 + 별빛 수정)</div>${enchCards}`;
    UI._open('v100_gear', '💍 장비 — 전설 반지 · 마법 인챈트', html, {
      foot: `<span class="paused-tag">💰 ${s.gold.toLocaleString()} G · ✨ 별빛 수정 ${s.inv.starcrystal || 0}개</span>`,
      onMount() {
        document.querySelectorAll('[data-ring]').forEach(b => b.onclick = () => { const id = b.dataset.ring; s.ring = s.ring === id ? null : id; save(); toast(s.ring ? `💍 ${RINGS[id].name} 장착! ${RINGS[id].desc}` : '💍 반지를 해제했어요', ''); openGear(); });
        document.querySelectorAll('[data-ench]').forEach(b => b.onclick = () => {
          const [tool, k] = b.dataset.ench.split(':'); const cur = s.ench[tool]; const lv = cur && cur.kind === k ? cur.lv : 0; const next = lv + 1; if (next > 3) return;
          const cost = 800 * next + 300; if (s.gold < cost || (s.inv.starcrystal || 0) < next) { toast('재료가 부족해요', 'bad'); return; }
          gold(-cost); G.removeItem('starcrystal', next); s.ench[tool] = { kind: k, lv: next }; save(); sfx('win');
          toast(`✨ ${toolNames[tool]}에 ${ENCH[k].name} Lv.${next} 부여! ${ENCH[k].desc(next)}`, 'gold'); openGear();
        });
      }
    });
  }
  A.openGear = openGear;

  /* ═══════════ 12. 사계절 축제 미니게임 4종 ═══════════ */
  function festWin(fest, bonusText) {
    const s = st(); const key = s.year + ':' + fest.season; s.festDone[key] = true;
    const reward = 400 + fest.season * 150; gold(reward);
    const item = ['cherry_ade', 'grilled', 'pie', 'starcrystal'][fest.season]; addItem(item, 2, true);
    G.xp('cook', 20); G.xp('combat', 0);
    addPhoto('fest_' + fest.season + '_' + s.year, `${fest.emoji} ${fest.name}`, `${s.year}년차 ${D.SEASONS[fest.season].name}의 ${fest.name} — ${bonusText || fest.desc}`, fest.emoji);
    save(); G.buildHotbar(); sfx('win');
    UI._open('v100_festwin', `${fest.emoji} ${fest.name} — 축제 성공!`, `<div class="v100-photo"><div class="pe">${fest.emoji}</div><b>${esc(fest.name)}</b><small>${esc(bonusText || fest.desc)}</small></div><div class="v100-note" style="margin-top:8px">🏅 축제 보상: <b>+${reward} G</b> · ${ITEMS[item].emoji} ${ITEMS[item].name} ×2 · 사진첩에 추억 저장!</div><div class="v100-row"><button class="btn-wood" id="fest-ok">신난다! 🎉</button></div>`, { onMount() { $('#fest-ok').onclick = () => UI.closeModal(); } });
  }
  function openFestival(fest) {
    const s = st(); const key = s.year + ':' + fest.season;
    if (s.festDone[key]) { UI._open('v100_fest', `${fest.emoji} ${fest.name}`, `<div class="v100-note">오늘 축제는 이미 즐겼어요! 내년에 또 만나요 🌸</div>`); return; }
    const head = `<div class="kn-lead">${fest.emoji} <b>${esc(fest.name)}</b> — ${esc(fest.desc)}</div>`;
    const seasons = [
      function spring() {
        const seq = Array.from({ length: 4 }, () => pick(['🌸', '🌼', '🌷', '🍀']));
        let pos = 0;
        const html = head + `<div style="text-align:center;font-family:var(--font-title);color:var(--ink);font-size:15px">봄 꽃춤 — 꽃잎이 반짝이는 순서를 기억해서 따라 춰 보세요!</div><div style="text-align:center;font-size:26px;letter-spacing:6px;margin:8px 0" id="f-seq">${seq.map((e, i) => `<span data-i="${i}" style="opacity:.25">${e}</span>`).join('')}</div><div class="v100-seq">${['🌸', '🌼', '🌷', '🍀'].map(e => `<button data-fbtn="${e}">${e}</button>`).join('')}</div><div style="text-align:center;font-size:12px;color:#7a5632" id="f-hint">순서대로 4번 눌러 보세요!</div>`;
        const open = () => UI._open('v100_fest', `${fest.emoji} ${fest.name}`, html, {
          onMount() {
            const seqEl = $('#f-seq');
            const light = () => { let i = 0; const tm = setInterval(() => { if (UI.modalName() !== 'v100_fest') { clearInterval(tm); return; } seqEl.querySelectorAll('span').forEach((sp, k) => sp.style.opacity = k === i ? '1' : (k < i ? '.7' : '.25')); i++; if (i > seq.length) { clearInterval(tm); seqEl.querySelectorAll('span').forEach(sp => sp.style.opacity = '.25'); } }, 420); };
            light();
            document.querySelectorAll('[data-fbtn]').forEach(b => b.onclick = () => {
              if (b.dataset.fbtn === seq[pos]) { pos++; if (pos >= seq.length) { clearInterval(); festWin(fest, '멋진 봄 꽃춤을 완성했어요! 모두가 환호했답니다.'); } else $('#f-hint').textContent = `${pos} / ${seq.length} — 계속!`; }
              else { pos = 0; $('#f-hint').textContent = '✗ 앗, 순서가 달라졌어요 — 처음부터 다시!'; }
            });
          }
        });
        open();
      },
      function summer() {
        let pos = 0, hits = 0, tries = 0, raf = null, dir = 1;
        const html = head + `<div style="text-align:center;font-family:var(--font-title);color:var(--ink);font-size:15px">여름 낚시대회 — 초록 구간에 바늘이 왔을 때 「잡아라!」를 3번 맞히세요!</div><div class="v100-track"><div class="zone" style="left:38%;width:24%"></div><div class="nd" id="f-nd" style="left:0"></div></div><div class="v100-row"><button class="btn-wood" id="f-catch">🎣 잡아라!</button></div><div style="text-align:center;font-size:12px;color:#7a5632;margin-top:6px" id="f-sch">성공 0 / 3 · 시도 0 / 5</div>`;
        UI._open('v100_fest', `${fest.emoji} ${fest.name}`, html, {
          onMount() {
            const nd = $('#f-nd');
            const step = () => { if (UI.modalName() !== 'v100_fest') return; pos += dir * 1.9; if (pos > 100) { pos = 100; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } nd.style.left = pos + '%'; raf = requestAnimationFrame(step); };
            raf = requestAnimationFrame(step);
            $('#f-catch').onclick = () => {
              tries++; const ok = pos >= 38 && pos <= 62;
              if (ok) hits++;
              $('#f-sch').textContent = `성공 ${hits} / 3 · 시도 ${tries} / 5`;
              if (hits >= 3) { cancelAnimationFrame(raf); festWin(fest, '낚시대회에서 큰 물고기를 3번이나 낚아 올렸어요!'); }
              else if (tries >= 5) { cancelAnimationFrame(raf); $('#f-sch').textContent = '아쉽! 물고기를 놓쳤어요 — 다시 도전해 보세요'; document.querySelector('.v100-row').innerHTML = '<button class="btn-wood" onclick="UI.closeModal()">다음에 다시!</button>'; }
            };
          }
        });
      },
      function autumn() {
        const ids = Object.keys(s.inv).filter(id => ITEMS[id] && (ITEMS[id].cat === 'crop') && s.inv[id] > 0);
        const cards = ids.length ? ids.map(id => { const q = s.qual[id] || {}; const bonus = (q.s || 0) * 20 + (q.g || 0) * 45 + (q.st || 0) * 90; const score = ITEMS[id].sell + bonus + Math.min(30, (q.s || 0) + (q.g || 0) * 2 + (q.st || 0) * 4); return `<div class="v100-card"><div class="vico">${itemIcon(id, 30)}</div><div class="vt"><b>${esc(ITEMS[id].name)} ×${s.inv[id]}</b><small>은별·금별·별빛 보너스 +${bonus}점</small></div><button class="v100-mini gold" data-judge="${id}">출품하기</button></div>`; }).join('') : '<div class="v100-note">출품할 작물이 없어요 — 수확한 작물을 가져와 보세요!</div>';
        UI._open('v100_fest', `${fest.emoji} ${fest.name}`, head + `<div style="text-align:center;font-family:var(--font-title);color:var(--ink);font-size:15px;margin-bottom:6px">가을 수확품평회 — 자랑할 작물을 출품해 심사위원의 점수를 받으세요!</div><div class="v100-grid">${cards}</div>`, {
          onMount() { document.querySelectorAll('[data-judge]').forEach(b => b.onclick = () => { const id = b.dataset.judge; G.removeItem(id, 1); const q = s.qual[id] || {}; const score = ITEMS[id].sell + (q.s || 0) * 20 + (q.g || 0) * 45 + (q.st || 0) * 90 + Math.floor(rnd(0, 25)); save(); festWin(fest, `「${ITEMS[id].name}」이(가) 심사위원 점수 ${score}점을 받아 품평회 우승을 차지했어요!`); }); }
        });
      },
      function winter() {
        const wishes = [['🌟', '내일의 행운 — 내일 하루 품질·희귀 확률 대폭 상승!'], ['💰', '풍요의 소원 — +800 G'], ['🧪', '별빛의 소원 — ✨ 별빛 수정 ×2'], ['💗', '사랑의 소원 — 주민 모두와 호감도 +30']];
        UI._open('v100_fest', `${fest.emoji} ${fest.name}`, head + `<div style="text-align:center;font-family:var(--font-title);color:var(--ink);font-size:15px;margin-bottom:6px">별빛 축제 — 하늘로 띄울 소원 등불을 하나 고르세요!</div><div class="v100-grid">${wishes.map((w, i) => `<div class="v100-card"><div class="vico">${w[0]}</div><div class="vt"><b>${w[1].split(' — ')[0]}</b><small>${w[1].split(' — ')[1]}</small></div><button class="v100-mini gold" data-wish="${i}">등불 띄우기</button></div>`).join('')}</div>`, {
          onMount() {
            document.querySelectorAll('[data-wish]').forEach(b => b.onclick = () => {
              const i = +b.dataset.wish;
              if (i === 0) s.buffs.luck = { until: 1560 };
              if (i === 1) gold(800);
              if (i === 2) addItem('starcrystal', 2, true);
              if (i === 3) Object.keys(s.hearts).forEach(k => { s.hearts[k] = clamp((s.hearts[k] || 0) + 30, 0, 2000); });
              save(); festWin(fest, '소원 등불이 별빛 하늘로 천천히 떠올랐어요. 소원이 이루어질 것 같아요!');
            });
          }
        });
      },
    ];
    seasons[fest.season]();
  }
  A.openFestival = openFestival;

  /* ═══════════ 13. 별빛 온천 · 천문대 · 박물관 · 주말 마차 · 의뢰판 ═══════════ */
  function openHotSpring() {
    const s = st();
    const hm = String(Math.floor(s.time / 60)).padStart(2, '0') + ':' + String(Math.floor(s.time % 60)).padStart(2, '0');
    UI._open('v100_spring', '♨️ 별빛 온천 — 입욕', `<div class="kn-lead">별빛이 둥둥 뜬 따뜻한 물에 몸을 담그면 하루의 피로가 싹 풀려요.</div>
      <div class="kn-badges"><span class="kn-badge ok">⚡ 기력 100%</span><span class="kn-badge ok">❤️ 체력 +30</span><span class="kn-badge">🕐 1시간 경과</span><span class="kn-badge ok">🍀 행운 버프</span></div>
      <div class="kn-now">지금 ⚡ ${Math.round(s.stamina)}/100 · ❤️ ${Math.round(s.hp)} · 🕐 ${hm}</div>
      <div class="kn-actions"><button class="kn-btn back" id="spring-out">나가기</button><button class="kn-btn go" id="spring-soak">♨️ 입욕하기 (1시간)</button></div>`, {
      onMount() {
        $('#spring-out').onclick = () => UI.closeModal();
        $('#spring-soak').onclick = () => {
          s.time = Math.min(1540, s.time + 60); s.stamina = 100; s.staminaSet = true; s.hp = Math.min(G.maxHp(), s.hp + 30);
          s.buffs.luck = { until: Math.min(1560, s.time + 240) }; s.warmthBuffDay = s.daysPlayed;
          addPhoto('hotspring', '♨️ 별빛 온천 입욕', '별빛이 반짝이는 온천에 몸을 담그고 하루의 피로를 씻어 냈어요.', '♨️');
          sfx('pop'); save(); UI.closeModal(); toast('♨️ 별빛 온천 입욕! 기력 100% · 체력 +30 · 행운 버프!', 'love');
        };
      }
    });
  }
  function openObservatory() {
    const s = st(); const night = s.time >= 1140 || s.time < 390;
    const list = D.CONSTELLATIONS.map(([id, nm, em]) => { const got = !!s.constellations[id]; return `<div class="v100-card" style="opacity:${got ? 1 : .72}"><div class="vico">${got ? em : '❔'}</div><div class="vt"><b>${got ? esc(nm) : '???'}</b><small>${got ? '관측 완료 ✔' : ' 아직 보지 못한 별자리'}</small></div></div>`; }).join('');
    const gotN = D.CONSTELLATIONS.filter(c => s.constellations[c[0]]).length;
    const canObs = night && s.constellations._lastDay !== s.daysPlayed;
    const html = `<div class="v100-note">🔭 <b>12궁 별자리 수집</b> — 밤(18:00 이후)에 천문대 망원경으로 별자리를 관측해요. 하루에 한 번! (${gotN}/12 수집)</div>
      <div class="v100-bar"><i style="width:${gotN / 12 * 100}%"></i></div>
      <div class="v100-row">${canObs ? '<button class="btn-wood" id="obs-go">🔭 밤하늘 관측하기</button>' : `<span class="v100-note" style="margin:0">${night ? '오늘은 이미 관측했어요 — 내일 밤에 또!' : '🌙 밤(18:00 이후)에 다시 오면 별자리를 관측할 수 있어요 (지금 ' + String(Math.floor(s.time / 60)).padStart(2, '0') + ':' + String(Math.floor(s.time % 60)).padStart(2, '0') + ')'}</span>`}</div>
      <div class="v100-grid" style="margin-top:8px">${list}</div>`;
    UI._open('v100_obs', '🔭 별빛 천문대 — 12궁 별자리', html, {
      onMount() {
        const b = $('#obs-go'); if (!b) return;
        b.onclick = () => {
          const rest = D.CONSTELLATIONS.filter(c => !s.constellations[c[0]]);
          if (!rest.length) { toast('12궁 별자리를 모두 모았어요!', 'gold'); return; }
          const c = pick(rest); s.constellations[c[0]] = true; s.constellations._lastDay = s.daysPlayed; G.xp('mine', 15); sfx('pop'); save();
          if (rest.length === 1) { gold(2000); addItem('starcrystal', 3, true); addPhoto('const', '✨ 12궁 별자리 완성', '별빛 천문대에서 12궁 별자리를 모두 관측했어요! 밤하늘이 온전히 내 것이 된 기분이에요.', '🔭'); toast('✨ 12궁 별자리 완성! +2,000 G · 별빛 수정 ×3', 'gold'); }
          else toast(`${c[2]} ${c[1]}을(를) 관측했어요! (${gotN + 1}/12)`, 'good');
          UI.closeModal(); openObservatory();
        };
      }
    });
  }
  function openMuseum() {
    const s = st(); s.museum = s.museum || {}; s.museum._claimed = s.museum._claimed || {};
    const donatedN = ARTIFACTS.filter(id => s.museum[id]).length;
    const cards = ARTIFACTS.map(id => { const it = ITEMS[id]; const don = !!s.museum[id]; const own = s.inv[id] || 0; return `<div class="v100-card" style="opacity:${don ? 1 : own ? .95 : .62}"><div class="vico">${don || own ? it.emoji : '❔'}</div><div class="vt"><b>${don || own ? esc(it.name) : '???'} ${don ? '✔' : ''}</b><small>${don ? '기증 완료 · 박물관 전시 중' : own ? '보유 ×' + own : '미발견'}</small></div>${!don && own ? `<button class="v100-mini gold" data-don="${id}">기증</button>` : ''}</div>`; }).join('');
    const mile = [[10, 1000, 'oldcoin'], [20, 2500, 'starcrystal'], [30, 5000, 'ring_fortune']];
    const mileHtml = mile.map(([n, g, it]) => { const done = donatedN >= n; const claimed = s.museum._claimed[n]; return `<div class="v100-card" style="opacity:${done ? 1 : .7}"><div class="vico">${done ? '🏅' : '🔒'}</div><div class="vt"><b>${n}종 기증 기념품</b><small>${g.toLocaleString()} G + ${(ITEMS[it] || {}).emoji || ''} ${(ITEMS[it] || {}).name || ''}</small></div>${claimed ? '<span class="pill">수령 ✔</span>' : done ? `<button class="v100-mini gold" data-mile="${n}">받기</button>` : ''}</div>`; }).join('');
    const html = `<div class="v100-note">🏺 <b>세레나 도서관 박물관</b> — 광산·유적·보물섬 발굴로 찾은 유물 30종을 기증해 전시해요. (${donatedN}/30 기증)</div>
      <div class="v100-bar"><i style="width:${donatedN / 30 * 100}%"></i></div>
      <div class="v100-grid" style="margin-top:6px">${mileHtml}</div>
      <div class="v100-grid" style="margin-top:9px">${cards}</div>`;
    UI._open('v100_museum', '🏺 도서관 박물관 — 유물 30종', html, {
      onMount() {
        document.querySelectorAll('[data-don]').forEach(b => b.onclick = () => { const id = b.dataset.don; if (!s.museum[id] && has(id, 1)) { G.removeItem(id, 1); s.museum[id] = true; G.xp('mine', 20); sfx('pop'); save(); G.buildHotbar(); toast(`🏺 ${ITEMS[id].name}을(를) 박물관에 기증했어요!`, 'gold'); openMuseum(); } });
        document.querySelectorAll('[data-mile]').forEach(b => b.onclick = () => { const n = +b.dataset.mile; const m = mile.find(x => x[0] === n); if (!m || s.museum._claimed[n] || donatedN < n) return; s.museum._claimed[n] = true; gold(m[1]); addItem(m[2], 1, true); addPhoto('museum' + n, `🏅 박물관 ${n}종 기증 기념품`, `도서관 박물관에 유물 ${n}종을 기증해 기념품을 받았어요!`, '🏺'); save(); G.buildHotbar(); toast(`🏅 ${n}종 기증 기념품! +${m[1].toLocaleString()} G · ${ITEMS[m[2]].emoji} ${ITEMS[m[2]].name}`, 'gold'); openMuseum(); });
      }
    });
  }
  function openCart() {
    const s = st(); if (s.wd !== 5 && s.wd !== 6) { toast('🐫 보따리 상인 마차는 주말(토·일)에만 와요', ''); return; }
    const stock = [
      ['seed_pineapple', 180], ['seed_mango', 150], ['seed_banana', 120], ['treasure_map', 220], ['starseed', 260],
      [pick(ARTIFACTS.slice(3)), 420], [pick(ARTIFACTS.slice(3)), 420], [pick(Object.keys(FURN)), 700], [pick(Object.keys(FURN)), 700],
      [pick(Object.keys(TOTEMS)), 320], ['stardust', 240],
    ];
    const seen = {}; const uniq = stock.filter(([id]) => { if (seen[id]) return false; seen[id] = true; return ITEMS[id]; });
    const cards = uniq.map(([id, price], i) => `<div class="v100-card"><div class="vico">${ITEMS[id].emoji}</div><div class="vt"><b>${esc(ITEMS[id].name)}</b><small>${esc(ITEMS[id].desc || '희귀 물품')} · <b>${price} G</b></small></div><button class="v100-mini ${s.gold >= price ? 'gold' : ''}" data-cart="${i}" ${s.gold >= price ? '' : 'disabled'}>구매</button></div>`).join('');
    UI._open('v100_cart', '🐫 주말 보따리 상인 마차', `<div class="v100-note">🐫 주말에만 상점가에 들르는 보따리 상인! 희귀 씨앗·유물·가구·토템을 팔아요. (오늘은 ${D.WEEKDAYS[s.wd]}요일)</div><div class="v100-grid">${cards}</div>`, {
      foot: `<span class="paused-tag">💰 ${s.gold.toLocaleString()} G</span>`,
      onMount() { document.querySelectorAll('[data-cart]').forEach(b => b.onclick = () => { const [id, price] = uniq[+b.dataset.cart]; if (s.gold < price) return; gold(-price); addItem(id, 1, true); save(); G.buildHotbar(); toast(`🐫 ${ITEMS[id].emoji} ${ITEMS[id].name} 구매! (-${price} G)`, 'good'); openCart(); }); }
    });
  }

  /* ── 마을 일일 의뢰판 (3종 수주·보상) ── */
  function genQuests() {
    const s = st();
    if (s.quests && s.quests.day === s.daysPlayed && Array.isArray(s.quests.list)) return s.quests;
    const pool = QUEST_POOL.slice(); const list = [];
    for (let i = 0; i < 3 && pool.length; i++) { const q = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; list.push(Object.assign({}, q, { done: false, id: 'q' + i })); }
    s.quests = { day: s.daysPlayed, list, bonus: false };
    return s.quests;
  }
  function openQuests() {
    const s = st(); const Q = genQuests();
    const cards = Q.list.map(q => { const it = ITEMS[q.item]; const have = s.inv[q.item] || 0; const ok = have >= q.n && !q.done; return `<div class="v100-card"><div class="vico">${it.emoji}</div><div class="vt"><b>${esc(it.name)} ${q.n}개 납품 ${q.done ? '✔' : ''}</b><small>보유 ${have}/${q.n} · 보상 💰 ${q.reward} G + 주민 호감도</small></div>${q.done ? '<span class="pill">완료 ✔</span>' : `<button class="v100-mini ${ok ? 'gold' : ''}" data-q="${q.id}" ${ok ? '' : 'disabled'}>납품</button>`}</div>`; }).join('');
    const allDone = Q.list.every(q => q.done);
    UI._open('v100_quests', '📜 마을 회관 의뢰판 — 오늘의 의뢰 3종', `<div class="v100-note">📜 오늘의 마을 의뢰 3건이 걸려 있어요. 물건을 모아 납품하면 골드와 보상을 받아요. 매일 아침 새 의뢰가 걸려요!${allDone && !Q.bonus ? ' 🎉 <b>3건 모두 완료 — 보너스 300 G를 받으세요!</b>' : ''}</div><div class="v100-grid">${cards}</div><div class="v100-row">${allDone && !Q.bonus ? '<button class="btn-wood" id="q-bonus">🎉 완료 보너스 받기 (+300 G)</button>' : ''}<button class="btn-parch" id="q-close">닫기</button></div>`, {
      onMount() {
        const cl = $('#q-close'); if (cl) cl.onclick = () => UI.closeModal();
        const bn = $('#q-bonus'); if (bn) bn.onclick = () => { if (Q.bonus) return; Q.bonus = true; gold(300); G.xp('farm', 20); save(); toast('📜 오늘의 의뢰 3건 완료 보너스! +300 G', 'gold'); openQuests(); };
        document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = Q.list.find(x => x.id === b.dataset.q); if (!q || q.done || (s.inv[q.item] || 0) < q.n) return; G.removeItem(q.item, q.n); q.done = true; gold(q.reward); const vid = pick(D.VILLAGERS).id; G.addAff(vid, 20); G.xp('farm', 18); sfx('pop'); save(); G.buildHotbar(); toast(`📜 의뢰 완료! ${ITEMS[q.item].name} ×${q.n} 납품 → +${q.reward} G`, 'gold'); openQuests(); });
      }
    });
  }
  A.openQuests = openQuests; A.genQuests = genQuests;

  /* ═══════════ 14. 주민 수첩 (취향 메모 + 서브 스토리) · 사진첩 · 기념물 ═══════════ */
  A.noteGift = function (vid, id, kind) {
    const s = st(); if (!s || !ITEMS[id]) return;
    const m = s.memo[vid] || (s.memo[vid] = { love: [], like: [], neutral: [], hate: [] });
    if (!m[kind].includes(id)) m[kind].push(id);
    save();
  };
  A.addPhoto = function (id, title, desc, emoji) {
    const s = st(); if (!s) return; s.photos = s.photos || [];
    if (s.photos.some(p => p.id === id)) return;
    s.photos.push({ id, title, desc, emoji: emoji || '📸', date: `${s.year}년차 ${D.SEASONS[s.season].name} ${s.day}일` });
  };
  function openNotebook(tab) {
    const s = st(); const t = tab || 'memo';
    const tabs = `<div class="v100-tabs"><button class="tab ${t === 'memo' ? 'on' : ''}" data-nbt="memo">💌 주민 취향 메모</button><button class="tab ${t === 'subq' ? 'on' : ''}" data-nbt="subq">📖 주민 서브 스토리</button></div>`;
    let body = '';
    if (t === 'memo') {
      const ids = Object.keys(s.memo).filter(vid => D.VMAP[vid]);
      if (!ids.length) body = '<div class="v100-note">💌 아직 선물 기록이 없어요. 주민에게 선물하면 어떤 걸 좋아하고 싫어하는지 여기에 자동으로 기록돼요!</div>';
      else body = ids.map(vid => { const v = D.VMAP[vid]; const m = s.memo[vid]; const nm = arr => arr.length ? arr.map(id => (ITEMS[id] ? ITEMS[id].emoji + ITEMS[id].name : id)).join(', ') : '—'; return `<div class="v100-card" style="align-items:flex-start;margin-bottom:6px"><div class="vico">${(v.romance ? '💕' : '🏡')}</div><div class="vt"><b>${esc(v.name)} <span style="font-size:11px">${esc(v.job)} · ${(G.heartsPts(vid) / 100).toFixed(1)}/20 ♥</span></b><small>❤ 최애: ${nm(m.love)}</small><small>👍 좋아함: ${nm(m.like)}</small><small>💔 싫어함: ${nm(m.hate)}</small><small style="color:#9a8a70">😐 보통 ${m.neutral.length}종 기록됨</small></div></div>`; }).join('');
    } else {
      body = SUBQ.map(q => {
        const v = D.VMAP[q.vid]; const pts = G.heartsPts(q.vid); const avail = pts >= q.heart; const done = !!s.subStory[q.id];
        const can = avail && !done && Object.keys(q.need).every(k => (s.inv[k] || 0) >= q.need[k]);
        return `<div class="v100-card" style="align-items:flex-start;margin-bottom:6px;flex-wrap:wrap;opacity:${avail || done ? 1 : .72}"><div class="vico">${done ? '📖' : avail ? (v.name === '노아' ? '🔨' : '⭐') : '🔒'}</div><div class="vt"><b>${esc(q.title)} — ${esc(v.name)} ${done ? '<span style="color:#4f8a3a">✔ 완료</span>' : ''}</b><small>${done ? esc(q.story) : avail ? esc(v.name) + '의 부탁: ' + Object.keys(q.need).map(k => `${ITEMS[k].emoji} ${ITEMS[k].name} ${q.need[k]}`).join(' + ') + ` · 보상 ${q.reward} G + ${ITEMS[q.rewardItem].emoji}${ITEMS[q.rewardItem].name}` : `${v.name}와(과) ${q.heart / 100}하트가 되면 열려요 (지금 ${(pts / 100).toFixed(1)}♥)`}</small></div>${avail && !done ? `<button class="v100-mini ${can ? 'gold' : ''}" data-subq="${q.id}" ${can ? '' : 'disabled'}>완료하기</button>` : ''}</div>`;
      }).join('');
    }
    UI._open('v100_notebook', '📔 주민 수첩 — 취향 메모 · 서브 스토리', tabs + body, {
      onMount() {
        document.querySelectorAll('[data-nbt]').forEach(b => b.onclick = () => openNotebook(b.dataset.nbt));
        document.querySelectorAll('[data-subq]').forEach(b => b.onclick = () => { const q = SUBQ.find(x => x.id === b.dataset.subq); if (!q || s.subStory[q.id]) return; if (!Object.keys(q.need).every(k => (s.inv[k] || 0) >= q.need[k])) return; pay(q.need); s.subStory[q.id] = true; gold(q.reward); addItem(q.rewardItem, 1, true); G.addAff(q.vid, 150); G.xp('ranch', 30); addPhoto('subq_' + q.id, '📖 ' + q.title, q.story, '💌'); sfx('win'); save(); G.buildHotbar(); toast(`📖 「${q.title}」 완료! +${q.reward} G · ${ITEMS[q.rewardItem].emoji} ${ITEMS[q.rewardItem].name} · 호감도 +150`, 'love'); openNotebook('subq'); });
      }
    });
  }
  A.openNotebook = openNotebook;
  function openAlbum() {
    const s = st(); const photos = s.photos || [];
    const html = photos.length ? `<div class="v100-grid">${photos.map(p => `<div class="v100-photo"><div class="pe">${p.emoji || '📸'}</div><b>${esc(p.title)}</b><small>${esc(p.desc)}</small><small style="margin-top:6px;color:#a88a62">${esc(p.date)}</small></div>`).join('')}</div>` : '<div class="v100-note">📸 아직 사진이 없어요 — 고백·결혼·축제·생일 같은 특별한 순간이 이 앨범에 차곡차곡 저장돼요!</div>';
    UI._open('v100_album', `📸 데이트 사진첩 (${photos.length}장)`, html);
  }
  A.openAlbum = openAlbum;
  function openMonument() {
    const s = st();
    if (s.monument) {
      UI._open('v100_monument', '🏛️ 영원의 기념물', `<div class="kn-lead">${s.monument === 'clock' ? '🕰️ <b>황금 시계</b>' : '🌸 <b>벚꽃 기념상</b>'} — 광장 한가운데, 계곡의 모든 주민이 당신의 이름을 기억해요.</div>
        <div class="kn-badges"><span class="kn-badge gold">🏛️ 건립 완료</span><span class="kn-badge ok">📸 사진첩 기록</span></div>
        <div class="kn-actions"><button class="kn-btn back" id="mon-close">닫기</button></div>`, { onMount() { const b = $('#mon-close'); if (b) b.onclick = () => UI.closeModal(); } });
      return;
    }
    const ok = s.gold >= 1000000;
    UI._open('v100_monument', '🏛️ 영원의 기념물', `<div class="kn-lead">마을에 <b>1,000,000 G</b>를 기부하면 광장에 영원의 기념물을 세울 수 있어요.</div>
      <div class="kn-badges"><span class="kn-badge ${ok ? 'gold' : 'lack'}">💰 보유 ${s.gold.toLocaleString()} G</span><span class="kn-badge">🏛️ 1,000,000 G</span></div>
      <div class="kn-cards"><div class="v100-card"><div class="vico">🕰️</div><div class="vt"><b>황금 시계</b><small>계곡의 시간을 영원히 새기는 금빛 회중시계</small></div><button class="kn-btn small ${ok ? 'go' : ''}" data-mon="clock" ${ok ? '' : 'disabled'}>건립</button></div><div class="v100-card"><div class="vico">🌸</div><div class="vt"><b>벚꽃 기념상</b><small>벚꽃 가지를 든 농부의 청동 거상</small></div><button class="kn-btn small ${ok ? 'go' : ''}" data-mon="statue" ${ok ? '' : 'disabled'}>건립</button></div></div>`, {
      onMount() { document.querySelectorAll('[data-mon]').forEach(b => b.onclick = () => { if (s.gold < 1000000) return; gold(-1000000); s.monument = b.dataset.mon; addPhoto('monument', '🏛️ 영원의 기념물', '마을 광장에 ' + (s.monument === 'clock' ? '황금 시계' : '벚꽃 기념상') + '을(를) 세웠어요. 1,000,000 G의 마음이 계곡에 영원히 남아요.', s.monument === 'clock' ? '🕰️' : '🌸'); sfx('win'); save(); toast('🏛️ 영원의 기념물이 광장에 세워졌어요!', 'love'); openMonument(); }); }
    });
  }

  A.openMonument = openMonument;

  /* ═══════════ 15. 사운드 (Web Audio · 계절 BGM + 효과음) ═══════════ */
  let actx = null, bgmTimer = null, bgmStep = 0, audioArmed = false;
  const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };
  const BGM_SCALES = [
    ['C4', 'E4', 'G4', 'A4', 'C5', 'G4', 'E4', 'D4', 'G4', 'A4', 'C5', 'D5', 'E5', 'C5', 'A4', 'G4'],
    ['D4', 'G4', 'A4', 'D5', 'E5', 'D5', 'A4', 'G4', 'E4', 'G4', 'D4', 'E4', 'G4', 'A4', 'D4', 'E4'],
    ['A4', 'G4', 'E4', 'D4', 'E4', 'G4', 'A4', 'C5', 'A4', 'G4', 'E4', 'D4', 'C4', 'D4', 'E4', 'G4'],
    ['E4', 'G4', 'A4', 'E4', 'D4', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'A4', 'G4', 'E4', 'D4', 'C4'],
  ];
  function audioCtx() {
    if (!actx) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) { actx = null; } }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) { } }
    return actx;
  }
  function tone(freq, dur, type, vol) {
    const ctx = audioCtx(); if (!ctx) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'triangle'; o.frequency.value = freq;
      const t0 = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.2));
      o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + (dur || 0.2) + 0.05);
    } catch (e) { }
  }
  sfxFn = function (name) {
    const s = st(); if (!s || !s.sound || !s.sound.sfx) return;
    const v = 0.055 * (s.sound.vol != null ? s.sound.vol : 0.45) * 2;
    try {
      if (name === 'till') { tone(150, 0.09, 'square', v * 0.7); tone(110, 0.12, 'triangle', v); }
      else if (name === 'water') tone(620, 0.08, 'sine', v * 0.8);
      else if (name === 'chop') { tone(220, 0.09, 'square', v * 0.8); tone(160, 0.1, 'triangle', v); }
      else if (name === 'mine') { tone(340, 0.06, 'square', v * 0.8); tone(520, 0.05, 'triangle', v * 0.6); }
      else if (name === 'swing') tone(430, 0.08, 'sawtooth', v * 0.4);
      else if (name === 'pop') { tone(660, 0.07, 'sine', v); setTimeout(() => tone(880, 0.09, 'sine', v * 0.8), 55); }
      else if (name === 'talk') { tone(520, 0.06, 'triangle', v * 0.7); setTimeout(() => tone(620, 0.07, 'triangle', v * 0.6), 60); }
      else if (name === 'door') { tone(300, 0.1, 'triangle', v * 0.8); setTimeout(() => tone(400, 0.12, 'triangle', v * 0.7), 80); }
      else if (name === 'step') tone(180 + Math.random() * 40, 0.04, 'triangle', v * 0.35);
      else if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', v), i * 110));
    } catch (e) { }
  };
  A.sfx = sfxFn;
  function startBgm() {
    if (bgmTimer) return;
    bgmTimer = setInterval(() => {
      const s = st(); if (!s || G.screen() !== 'game' || !s.sound || !s.sound.bgm || document.hidden) return;
      const ctx = audioCtx(); if (!ctx) return;
      const scale = BGM_SCALES[s.season] || BGM_SCALES[0]; const nm = scale[bgmStep % scale.length]; bgmStep++;
      const vol = 0.045 * (s.sound.vol != null ? s.sound.vol : 0.45) * 2;
      tone(NOTE[nm] || 440, 0.34, 'triangle', vol);
      if (bgmStep % 4 === 0) tone((NOTE[nm] || 440) / 2, 0.5, 'sine', vol * 0.8);
    }, 380);
  }
  function openSound() {
    const s = st(); const sd = s.sound;
    UI._open('v100_sound', '🔊 사운드 설정 — 계절 BGM · 효과음', `<div class="v100-note">🎵 계절마다 다른 따뜻한 BGM과 도구·걷기·대화·문 효과음이 Web Audio로 재생돼요.</div>
      <div class="v100-card" style="margin-bottom:7px"><div class="vico">🎵</div><div class="vt"><b>계절별 BGM</b><small>${sd.bgm ? '켜짐 — 마을의 계절 노래가 흘러요' : '꺼짐'}</small></div><button class="v100-mini ${sd.bgm ? 'gold' : ''}" id="snd-bgm">${sd.bgm ? '끄기' : '켜기'}</button></div>
      <div class="v100-card" style="margin-bottom:7px"><div class="vico">🔔</div><div class="vt"><b>효과음</b><small>${sd.sfx ? '켜짐 — 걷기·괭이·도끼·물·수확·대화·문' : '꺼짐'}</small></div><button class="v100-mini ${sd.sfx ? 'gold' : ''}" id="snd-sfx">${sd.sfx ? '끄기' : '켜기'}</button></div>
      <div class="v100-card"><div class="vico">🔈</div><div class="vt"><b id="snd-vlab">볼륨 ${Math.round((sd.vol || 0.45) * 100)}%</b><small><input type="range" id="snd-vol" min="0" max="100" value="${Math.round((sd.vol || 0.45) * 100)}" style="width:100%"></small></div></div>`, {
      onMount() {
        $('#snd-bgm').onclick = () => { sd.bgm = !sd.bgm; audioCtx(); startBgm(); save(); openSound(); if (sd.bgm) sfxFn('pop'); };
        $('#snd-sfx').onclick = () => { sd.sfx = !sd.sfx; save(); openSound(); sfxFn('pop'); };
        const vol = $('#snd-vol'); if (vol) { vol.oninput = () => { sd.vol = (+vol.value) / 100; save(); const l = $('#snd-vlab'); if (l) l.textContent = `볼륨 ${vol.value}%`; }; vol.onchange = () => sfxFn('pop'); }
      }
    });
  }
  A.openSound = openSound;
  window.addEventListener('pointerdown', () => { if (!audioArmed) { audioArmed = true; audioCtx(); startBgm(); } }, { passive: true });
  window.addEventListener('keydown', () => { if (!audioArmed) { audioArmed = true; audioCtx(); startBgm(); } }, { passive: true });

  /* ═══════════ 16. 확장 【행동】 우선순위 ═══════════ */
  function nearTile(tx, ty, r) { const s = st(); return Math.hypot(tx * TS + TS / 2 - s.px, ty * TS + TS / 2 - s.py) < (r || 58); }
  function nearRect(x, y, w, h, pad) { const s = st(); const p = pad == null ? 10 : pad; return s.px >= x * TS - p && s.px <= (x + w) * TS + p && s.py >= y * TS - p && s.py <= (y + h) * TS + p; }
  function animalPx(a, idx, t) { return animalPos(a, idx, t); }
  function nearestAnimal(maxD) {
    const s = st(); if (s.zone !== 'farm' || !s.animals.length) return null;
    let best = null, bd = maxD || 60;
    s.animals.forEach((a, i) => { const p = animalPos(a, i, 0); const d = Math.hypot(p.x - s.px, p.y - s.py); if (d < bd) { bd = d; best = a; } });
    return best;
  }
  function petPos(pet, idx) {
    const s = st(); if (!s.petFollow) s.petFollow = { x: s.px - 30, y: s.py + 16, ready: true };
    return s.petFollow;
  }
  function nearestPet(maxD) {
    const s = st(); if (!s.pets.length || s.zone === 'island') return null;
    const pf = s.petFollow; if (!pf) return null;
    return Math.hypot(pf.x - s.px, pf.y - s.py) < (maxD || 58) ? s.pets[0] : null;
  }
  /* v1.1.4 — 새총은 4계열 무기 20종의 원거리 일반 등급(SWORDS.sling)으로 통합 — 핫바 6번 무기 칸에서 발사 */
  function warpTotem(id, zone) {
    const s = st(); if (!Wd.ZONES[zone]) return;
    if (s.zone === zone) { toast('📍 이미 그곳에 있어요', ''); return; }
    G.removeItem(id, 1); G.buildHotbar(); sfxFn('door');
    G.transition(() => { s.zone = zone; const en = Wd.ZONES[zone].entry; s.px = en[0] * TS + TS / 2; s.py = en[1] * TS + TS / 2 + 8; s.dir = 'down'; G.onZoneEnter(zone); save(); }, 300);
    toast(`${ITEMS[id].emoji} ${ITEMS[id].name} 사용! ${Wd.ZONES[zone].name}(으)로 순간이동!`, 'good');
  }
  function openBoard() {
    const s = st();
    UI._open('v100_board', '📌 마을 회관 게시판', `<div class="v100-grid">
      <div class="v100-card"><div class="vico">📜</div><div class="vt"><b>광장 주민 의뢰 게시판</b><small>기본 퀘스트 10종 · 주민 의뢰 · 성소 번들 한눈에</small></div><button class="v100-mini gold" data-brd="quests">열기</button></div>
      <div class="v100-card"><div class="vico">🏛️</div><div class="vt"><b>영원의 기념물</b><small>${s.monument ? (s.monument === 'clock' ? '🕰️ 황금 시계 건립됨' : '🌸 벚꽃 기념상 건립됨') : '1,000,000 G로 광장에 기념물 세우기'}</small></div><button class="v100-mini gold" data-brd="monument">열기</button></div>
      <div class="v100-card"><div class="vico">🏺</div><div class="vt"><b>박물관 기증 안내</b><small>발굴한 유물은 도서관 열람 데스크로!</small></div><button class="v100-mini" data-brd="museum">열기</button></div>
    </div>`, { onMount() { document.querySelectorAll('[data-brd]').forEach(b => b.onclick = () => { const k = b.dataset.brd; if (k === 'quests') UI.openQuests(); else if (k === 'monument') openMonument(); else openMuseum(); }); } });
  }
  /* ═══════════ 15b. v1.2.0 기본 퀘스트 10종 체인 · 44인 인사 · 광장 주민 의뢰 게시판 ═══════════ */
  const GREET_NEED = 44;
  const MQ_CHAIN = [
    { id: 'mq_start', title: '시작하기', giver: '우리 집 우체통 · 내 농장 밭', rewardTxt: '300 G + 🍞 빵 2개', gold: 300, items: [['bread', 2]] },
    { id: 'mq_harvest', title: '첫 수확과 출하', giver: '내 농장 밭 · 출하 상자', rewardTxt: '500 G + 💎 고급 비료 3개', gold: 500, items: [['m_fert_quality', 3]] },
    { id: 'mq_fish', title: '항구에서 낚시하기', giver: '벚꽃 항구 부두', rewardTxt: '700 G', gold: 700 },
    { id: 'mq_mine', title: '광산과 대장간', giver: '별빛 광산 · 브리아나 대장간', rewardTxt: '1,000 G + 🧱 구리 주괴 3개', gold: 1000, items: [['copper_bar', 3]] },
    { id: 'mq_boss10', title: '10층 보스 토벌', giver: '별빛 광산 10층', rewardTxt: '1,500 G + ⛓️ 철 주괴 3개', gold: 1500, items: [['iron_bar', 3]] },
    { id: 'mq_farm', title: '농장과 집 키우기', giver: '농장 건설 표지판 · 빈센트 가구공방', rewardTxt: '2,500 G', gold: 2500 },
    { id: 'mq_bundle', title: '벚꽃 성소 복원', giver: '벚꽃 성소 제단', rewardTxt: '3,000 G + ✨ 별빛 수정 2개', gold: 3000, items: [['starcrystal', 2]] },
    { id: 'mq_ruins', title: '유적과 보물섬', giver: '별빛 광산 20층 · 벚꽃 항구 부두 끝', rewardTxt: '5,000 G + ⚔️ 영웅 무기 상자', gold: 5000, weaponTier: 3 },
    { id: 'mq_bond', title: '소중한 인연 / 유적 50층', giver: '마을 주민 · 100층 무한 유적', rewardTxt: '10,000 G', gold: 10000 },
  ];
  A.MQ_CHAIN = MQ_CHAIN; A.GREET_NEED = GREET_NEED;

  function mqData() {
    const s = st(); if (!s) return null;
    if (!s.mq) s.mq = {};
    ['seed', 'planted', 'watered', 'harvest', 'fish', 'ore', 'boss10'].forEach(k => { if (s.mq[k] == null) s.mq[k] = 0; });
    if (!s.greeted) s.greeted = {};
    if (!s.qdone) s.qdone = {};
    if (s.qchain == null) s.qchain = 0;
    return s;
  }
  function greetCount() { const s = st(); if (!s) return 0; return Object.keys(s.greeted || {}).filter(id => D.VMAP[id]).length; }
  A.greetCount = greetCount;

  /* 각 체인 퀘스트의 하위 목표(실시간 진행도) — 기존 세이브도 state 로부터 자연스럽게 파생 체크 */
  function mqSteps(i) {
    const s = mqData(); if (!s) return [];
    const inv = s.inv || {}, soil = s.soil || {};
    const plots = Object.keys(soil).map(k => soil[k]).filter(Boolean);
    const cropInSoil = plots.some(p => p.crop), anyWater = plots.some(p => p.water);
    const cropCodex = Object.keys(s.codex || {}).some(id => ITEMS[id] && ITEMS[id].cat === 'crop');
    const cropInv = Object.keys(inv).some(id => ITEMS[id] && ITEMS[id].cat === 'crop' && inv[id] > 0);
    const mailWelcome = (s.mail || []).some(m => m.id === 'welcome' && m.claimed);
    const tiersUp = Object.keys(s.tiers || {}).some(k => (s.tiers[k] || 0) >= 1);
    const fb = s.farmBuild || {}; const bundles = Object.keys(s.bundles || {}).filter(id => s.bundles[id] && s.bundles[id].done).length;
    const maxHeart = Object.keys(s.hearts || {}).reduce((a, k) => Math.max(a, s.hearts[k] || 0), 0);
    const steps = [];
    if (i === 0) {
      const seedOk = mailWelcome || s.mq.seed > 0 || s.mq.planted > 0 || cropInSoil || cropCodex;
      const plantOk = s.mq.planted > 0 || cropInSoil || cropCodex || cropInv;
      const waterOk = s.mq.watered > 0 || anyWater || (s.daysPlayed > 1 && plots.some(p => p.tilled));
      steps.push({ txt: '우편함에서 첫 씨앗 받기', cur: seedOk ? 1 : 0, need: 1 }, { txt: '밭 갈고 씨앗 심기', cur: plantOk ? 1 : 0, need: 1 }, { txt: '물 주기', cur: waterOk ? 1 : 0, need: 1 });
    } else if (i === 1) {
      const hOk = s.mq.harvest > 0 || cropCodex || cropInv, sOk = s.shipped > 0 || s.mq.shipped > 0;
      steps.push({ txt: '자란 작물 수확하기', cur: hOk ? 1 : 0, need: 1 }, { txt: '출하 상자에 첫 판매하기', cur: sOk ? 1 : 0, need: 1 });
    } else if (i === 2) steps.push({ txt: '벚꽃 항구 부두에서 물고기 낚기', cur: Math.min(3, s.mq.fish || 0), need: 3 });
    else if (i === 3) steps.push({ txt: '별빛 광산에서 광석 캐기', cur: Math.min(10, s.mq.ore || 0), need: 10 }, { txt: '브리아나 대장간에서 도구 구리 등급 강화', cur: tiersUp ? 1 : 0, need: 1 });
    else if (i === 4) { const ok = s.mq.boss10 > 0 || (s.mine && s.mine.maxFloor >= 11) || (s.photos || []).some(p => p.id === 'boss_slime'); steps.push({ txt: '별빛 광산 10층 거대 킹 슬라임 처치', cur: ok ? 1 : 0, need: 1 }); }
    else if (i === 5) { const ok = !!(fb.coop || fb.barn) || (s.houseLv || 1) >= 2; steps.push({ txt: '닭장·축사 짓기 또는 집 2단계 증축', cur: ok ? 1 : 0, need: 1 }); }
    else if (i === 6) steps.push({ txt: '벚꽃 성소 번들 복원', cur: Math.min(2, bundles), need: 2 });
    else if (i === 7) { const ok = !!(s.mine && s.mine.bossDead), isl = !!s.islandUnlocked; steps.push({ txt: '20층 별빛 골렘 왕 처치 후 유적 열기', cur: ok ? 1 : 0, need: 1 }, { txt: '항구에서 보물섬 다녀오기', cur: isl ? 1 : 0, need: 1 }); }
    else if (i === 8) { const r50 = !!((s.mine && (s.mine.ruinsBest || 0) >= 50)); const ok = !!s.married || maxHeart >= 1400 || r50; steps.push({ txt: '결혼 또는 14하트 달성', cur: (!!s.married || maxHeart >= 1400) ? 1 : 0, need: 1 }, { txt: '고대 유적 50층 돌파', cur: r50 ? 1 : 0, need: 1 }); }
    return steps;
  }
  function mqDone(i) { const st2 = mqSteps(i); if (!st2.length) return false; return i === 8 ? st2.some(x => x.cur >= x.need) : st2.every(x => x.cur >= x.need); }
  A.mqSteps = (i) => mqSteps(i); A.mqDone = (i) => mqDone(i);
  A.mqState = function () {
    const s = mqData(); if (!s) return null;
    const idx = Math.min(MQ_CHAIN.length, s.qchain | 0);
    const chain = MQ_CHAIN.map((q, i) => ({ id: q.id, title: q.title, giver: q.giver, rewardTxt: q.rewardTxt, done: !!s.qdone[q.id] || i < idx, cur: idx === i, steps: mqSteps(i) }));
    return { idx, done: idx >= MQ_CHAIN.length, chain, greet: { count: greetCount(), need: GREET_NEED, done: !!s.greetDone } };
  };
  function grantMQReward(def) {
    if (def.gold) gold(def.gold);
    (def.items || []).forEach(([id, n]) => { addItem(id, n, true); });
    if (def.weaponTier != null) { const w = grantWeapon(null, { tier: def.weaponTier, silent: true }); return w; }
    return null;
  }
  /* 조건을 달성한 기본 퀘스트를 자동 완료 + 보상 지급 + 다음 퀘스트로 갱신 (여러 단계 연쇄 처리) */
  function checkMainQuests(quiet) {
    const s = mqData(); if (!s) return false;
    let changed = false;
    if (!s.greetDone && greetCount() >= GREET_NEED) {
      s.greetDone = true; changed = true;
      gold(1000); D.VILLAGERS.forEach(v => { try { G.addAff(v.id, 30); } catch (e) { } });
      addPhoto('mq_greet', '🤝 모든 주민에게 인사하기', '벚꽃 해안 계곡의 주민 44명 모두에게 첫 인사를 나누었어요!', '🤝');
      try { sfxFn('win'); } catch (e) { }
      if (!quiet) toast('🎉 주민 인사 퀘스트 완료! 「모든 주민에게 인사하기 44/44」 → 1,000 G + 전 주민 호감도 +30', 'gold');
      save();
    }
    while ((s.qchain | 0) < MQ_CHAIN.length) {
      const i = s.qchain | 0;
      if (!mqDone(i)) break;
      const def = MQ_CHAIN[i];
      const wg = grantMQReward(def);
      s.qdone[def.id] = true; s.qchain = i + 1; changed = true;
      try { sfxFn('win'); } catch (e) { }
      if (!quiet) {
        toast(`🎉 기본 퀘스트 완료! 「${def.title}」 → ${def.rewardTxt}${wg ? ' (' + wg.tierEmoji + ' ' + wg.name + ')' : ''}`, 'gold');
        if (i + 1 < MQ_CHAIN.length) setTimeout(() => { try { toast(`📜 다음 퀘스트: 「${MQ_CHAIN[i + 1].title}」`, 'good'); } catch (e) { } }, 700);
      }
      save();
      try { G.buildHotbar(); } catch (e) { }
    }
    return changed;
  }
  A.checkMainQuests = checkMainQuests;
  /* 진행 카운터 훅 (game.js · ui.js 가 호출) */
  A.onWelcomeSeed = function () { const s = mqData(); if (!s) return; s.mq.seed = 1; checkMainQuests(); };
  A.onSeedPlanted = function () { const s = mqData(); if (!s) return; s.mq.planted = 1; checkMainQuests(); };
  A.onWatered = function () { const s = mqData(); if (!s) return; s.mq.watered = 1; checkMainQuests(); };
  A.onFishCatch = function () { const s = mqData(); if (!s) return; s.mq.fish = (s.mq.fish || 0) + 1; setTimeout(() => checkMainQuests(), 0); };
  A.onMine = function () { const s = mqData(); if (!s) return; s.mq.ore = (s.mq.ore || 0) + 1; setTimeout(() => checkMainQuests(), 0); };
  A.onGreeted = function (vid) { const s = mqData(); if (!s) return; if (vid && D.VMAP[vid]) s.greeted[vid] = true; checkMainQuests(); };
  A.onShipped = function () { const s = mqData(); if (!s) return; s.mq.shipped = 1; setTimeout(() => checkMainQuests(), 0); };
  A.onHarvested = function () { const s = mqData(); if (!s) return; s.mq.harvest = 1; setTimeout(() => checkMainQuests(), 0); };

  /* ── 광장 주민 의뢰 게시판 (하루 3건 · 수주 → 납품 → 보상 · 자동 다음 날 갱신) ── */
  const RESQ_AFF = 20;
  function ensureResReq() {
    const s = st(); if (!s) return null;
    if (s.resReq && s.resReq.day === s.daysPlayed && Array.isArray(s.resReq.list)) return s.resReq;
    const pool = QUEST_POOL.slice(); const list = []; const vids = D.VILLAGERS.map(v => v.id);
    for (let i = 0; i < 3 && pool.length; i++) {
      const q = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      const vid = vids.splice(Math.floor(Math.random() * vids.length), 1)[0];
      list.push({ id: 'rq' + i, vid, item: q.item, n: q.n, reward: q.reward + 100, aff: RESQ_AFF, accepted: false, done: false });
    }
    s.resReq = { day: s.daysPlayed, list };
    return s.resReq;
  }
  A.ensureResReq = ensureResReq;
  function resReqList() { const R = ensureResReq(); return R ? R.list : []; }
  A.resReqPending = function () { return resReqList().filter(q => !q.accepted && !q.done).length; };
  A.resReqActive = function () { return resReqList().filter(q => q.accepted && !q.done); };
  A.resReqDone = function () { return resReqList().filter(q => q.done); };
  function openResidentBoard() {
    const s = st(); if (!s) return;
    const R = ensureResReq(); const list = R.list;
    const rowOf = (q) => {
      const v = D.VMAP[q.vid], it = ITEMS[q.item] || { emoji: '📦', name: q.item }; const have = s.inv[q.item] || 0;
      const reqTxt = `${it.emoji} ${it.name} ${q.n}개 ${q.accepted ? '납품' : '배달'}`;
      let act = '';
      if (q.done) act = '<span class="rb-done">완료 ✓</span>';
      else if (!q.accepted) act = `<button class="rb-btn go" data-rq-accept="${q.id}">수주하기</button>`;
      else if (have >= q.n) act = `<button class="rb-btn go" data-rq-deliver="${q.id}">납품하기</button>`;
      else act = `<button class="rb-btn" disabled>진행 중 ${have}/${q.n}</button>`;
      const prog = q.accepted && !q.done ? `<div class="rb-prog">보유 ${have}/${q.n}${have >= q.n ? ' — 지금 납품할 수 있어요!' : ''}</div>` : '';
      return `<div class="rb-row ${q.done ? 'done' : q.accepted ? 'ing' : ''}" data-rq="${q.id}">
        <div class="rb-pic" role="img" aria-label="${esc(v.name)}" style="${UI.portraitBg ? UI.portraitBg(q.vid, 'normal') : ''}"></div>
        <div class="rb-main"><div class="rb-head"><b>${esc(v.name)}</b><small>${esc(v.job)}</small>${q.accepted && !q.done ? '<span class="rb-tag">진행 중</span>' : ''}</div>
          <div class="rb-req">${esc(reqTxt)}</div>
          <div class="rb-rew">보상: ${q.reward.toLocaleString()} G + 호감도 +${q.aff}</div>${prog}</div>
        <div class="rb-act">${act}</div></div>`;
    };
    const rows = list.map(rowOf).join('');
    const pending = list.filter(q => !q.accepted && !q.done).length;
    const html = `<div class="rb-note">📜 <b>마을 주민 의뢰 게시판</b> — 오늘 마을 주민들이 부탁한 심부름 ${list.length}건. 수주하면 진행 중 의뢰가 되고, 물건을 모아 납품하면 골드와 호감도를 받아요. 매일 아침 새 의뢰로 바뀌어요.${pending ? ` <b>남은 의뢰 ${pending}건</b>` : (list.every(q => q.done) ? ' 🎉 오늘의 의뢰를 모두 해냈어요!' : ' — 오늘 의뢰는 모두 수주했어요!')}</div>
      <div class="rb-list">${rows}</div>
      <div class="rb-foot-note">🌱 기본 퀘스트(10종)는 수주 없이 조건을 달성하면 자동으로 완료·다음 단계로 갱신돼요 — 오른쪽 📜 퀘스트 버튼에서 확인!</div>`;
    UI._open('resboard', '📜 마을 주민 의뢰 게시판', html, {
      foot: `<span class="paused-tag">💛 수주한 의뢰는 이 게시판과 📜 퀘스트 모음에서 실시간 진행도를 볼 수 있어요</span><span class="paused-tag">오늘 ${s.daysPlayed}일째</span>`,
      onMount() {
        document.querySelectorAll('[data-rq-accept]').forEach(b => b.onclick = () => {
          const q = list.find(x => x.id === b.dataset.rqAccept); if (!q || q.accepted) return;
          q.accepted = true; sfx('pop'); save();
          const v = D.VMAP[q.vid]; toast(`📜 ${v.name}의 의뢰를 수주했어요! — ${ITEMS[q.item].emoji} ${ITEMS[q.item].name} ${q.n}개`, 'good');
          G.buildHotbar(); openResidentBoard();
        });
        document.querySelectorAll('[data-rq-deliver]').forEach(b => b.onclick = () => {
          const q = list.find(x => x.id === b.dataset.rqDeliver); if (!q || !q.accepted || q.done) return;
          if ((s.inv[q.item] || 0) < q.n) { toast('아직 물건이 모자라요', 'bad'); return; }
          G.removeItem(q.item, q.n); q.done = true; gold(q.reward); try { G.addAff(q.vid, q.aff); } catch (e) { } G.xp('farm', 15); sfx('win'); save(); G.buildHotbar();
          const v = D.VMAP[q.vid];
          toast(`📜 ${v.name}의 의뢰 완료! +${q.reward.toLocaleString()} G · ${v.name} 호감도 +${q.aff}`, 'gold');
          openResidentBoard();
        });
      }
    });
  }
  A.openResidentBoard = openResidentBoard;

  /* v1.1.8 — 옛 식탁 앞 「우리 집」 메뉴(openHouseMenu) 제거: 식탁은 움직일 수 있는 가구가 됐고, 옷장·가구 배치 모드·반려동물·숙성실·아기방·제작·요리는 ≡ 메뉴와 각 장소에서 바로 연다. */

  A.tryAct = function (tool) {
    const s = st(); if (!s) return false; ensureState();
    const z = Wd.ZONES[s.zone]; if (!z) return false;
    const zv = z.id;
    const ft = G.debug.facing(); const ftx = ft[0], fty = ft[1];
    const inMine = /^mine_f|^ruins_f/.test(zv);
    // 0a) v1.2.0 도끼로 가구 회수 — 도끼를 들고 배치 가구 앞에서 【행동】 (실내·야외 공통 · v1.1.7 가구 배치 모드 폐지)
    if (tool && tool.id === 'axe' && A.tryAxeFurn(tool)) return true;
    // 0) 기력 게이트
    if (s.stamina <= 0 && (tool.kind === 'tool' || tool.kind === 'sword')) {
      if (inMine) { toast('😵 기력이 다 되었어요 — 계단으로 광산 로비에 돌아가 쉬어 가세요!', 'bad'); return true; }
      if (!G.nearExit() && !G.nearHotspot()) { toast('😵 너무 지쳤어요… 침대에서 자거나 별빛 온천·음식으로 기력을 회복하세요!', 'bad'); return true; }
    }
    // 1) 실내 핫스팟 대체·추가
    if (zv === 'in_mine_lobby' && nearRect(5, 3, 3, 3, 18)) { openMineElevator(); return true; }
    if (zv === 'in_observatory' && nearRect(5, 5, 2, 2, 18)) { openObservatory(); return true; }
    if (zv === 'in_furniture' && (nearRect(1, 6, 4, 3, 14) || nearRect(8, 4, 3, 2, 14) || nearRect(8, 6, 3, 3, 14))) { openFurnitureShop('house'); return true; }
    if (zv === 'in_townhall' && nearRect(5, 1, 3, 2, 18)) { openBoard(); return true; }
    if (zv === 'in_library' && nearRect(1, 5, 3, 3, 14)) { openMuseum(); return true; }
    if (zv === 'in_sanctuary' && nearRect(5, 4, 3, 3, 14)) { openGear(); return true; }
    /* v1.1.8: 식탁 앞 「우리 집」 메뉴 자동 팝업 제거 — 식탁 주변 의자 앉기·가구 배치를 방해하지 않는다 (집 기능은 ≡ 메뉴 · 침대 모달에서) */
    // 2) 설비·가구 상호작용
    const m = machineNearPx(s.px, s.py, z.interior ? 58 : 62);
    if (m && (z.interior ? m.t === 'furn' : true)) { openMachine(m); return true; }
    // 3) 수액 채취기 수확
    if (!z.interior) {
      let tpKey = null; const pref = zv + ':';
      for (const k in s.tappers) { if (k.indexOf(pref) !== 0) continue; const xy = k.slice(pref.length).split(','); const d = Math.hypot((+xy[0]) * TS + TS / 2 - s.px, (+xy[1]) * TS + TS / 2 - s.py); if (d < 78) { tpKey = k; break; } }
      if (tpKey) {
        const tp = s.tappers[tpKey];
        if (tp.ready) { tp.ready = false; const n = 1 + (chance(0.3) ? 1 : 0); addItem('sap', n, true); if (tp.sp === 'maple' && chance(0.5)) addItem('maple_key', 1, true); G.xp('ranch', 10); sfxFn('pop'); save(); G.buildHotbar(); toast(`🍯 수액 채취기에서 수액 ×${n}을(를) 걷었어요!`, 'good'); }
        else toast('🍯 수액이 아직 고이지 않았어요 — 내일 아침에 걷어요', '');
        return true;
      }
    }
    // 4) 우리 농장 구조물·가축·건설 표지판
    if (zv === 'farm') {
      for (const k in SITES) {
        const it = SITES[k];
        if (!s.farmBuild[k]) { if (k === 'greenhouse' && (nearTile(it.door[0], it.door[1], 86) || nearRect(it.x, it.y, it.w, it.h, 10))) { openBuild(); return true; } continue; }
        if (nearTile(it.door[0], it.door[1], 74) || nearRect(it.x, it.y, it.w, it.h, 10)) { if (k === 'greenhouse') { enterFarmGH(); return true; } sfxFn('door'); s._panelKind = k; openBarn(); return true; }
      }
      // v1.0.1 우물: 건설 전엔 이정표에서 건설 의뢰, 지은 뒤엔 물뿌리개 채우기
      if (nearTile(WELL.tx, WELL.ty, 78)) { if (s.well) refillAtWell(); else openWellBuild(); return true; }
      if (nearTile(40, 11, 66)) { openBuild(); return true; }
      const an = nearestAnimal(60); if (an) { careAnimal(an); return true; }
    }
    // 5) 반려동물 (맨손일 때만 — 도구 사용을 방해하지 않게)
    const pet = nearestPet(52); if (pet && tool.kind === 'empty') { carePet(pet); return true; }
    // 6) 광산·유적·보물섬 발굴
    if (inMine || zv === 'island') { if (tryDig(z, ftx, fty)) return true; }
    // 7) 항구 → 보물섬 항해
    if (zv === 'harbor' && (nearTile(27, 23, 78) || nearTile(26, 24, 78) || nearTile(25, 24, 72))) { openSail(); return true; }   // v1.1.3 부두 끝(25~27, 24) 데크
    // 8) 마을 광장 주민 의뢰 게시판(v1.2.0) · 광장 축제 미니게임
    if (zv === 'square' && nearRect(16, 13, 2, 1, 42)) { openResidentBoard(); return true; }
    if (zv === 'square') { const fest = G.festivalToday(); if (fest && (nearTile(19, 16, 110) || nearTile(26, 18, 72))) { openFestival(fest); return true; } }
    // 9) 별빛 온천
    if (zv === 'hill' && Math.hypot(32 * TS - s.px, 23 * TS - s.py) < 3.4 * TS) { openHotSpring(); return true; }
    // 10) 주말 보따리 상인 마차
    if (zv === 'shops' && (s.wd === 5 || s.wd === 6) && nearTile(30, 17, 80)) { openCart(); return true; }
    // 11) 아이템 사용 훅
    if (tool.kind === 'item' && tool.item) {
      const id = tool.item; const it = ITEMS[id]; if (!it) return false;
      if (MACHINES[id] || FURN[id]) return A.tryPlaceItem(id, ftx, fty);
      if (it.totem) { warpTotem(id, it.totem); return true; }
      if (it.cat === 'ring') { s.ring = s.ring === id ? null : id; save(); sfxFn('pop'); toast(s.ring ? `💍 ${it.name} 장착! ${it.desc}` : '💍 반지를 해제했어요', ''); return true; }
      if (id === 'treasure_map') { toast('🗺️ 보물 지도 — 보물섬 모래사장의 반짝이는 발굴 지점을 찾아가 【행동】으로 파 보세요!', ''); return true; }
    }
    return false;
  };

  /* ═══════════ 17. 월드 그리기 (설비·가축·건설·광산·보물섬·기념물·특별 날씨) ═══════════ */
  function emoji(c, ch, x, y, size) { c.save(); c.font = Math.round(size || 26) + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, Math.round(x), Math.round(y)); c.restore(); }
  function chip(c, text, cx, y, bg, fg, stroke) {
    c.save(); c.font = 'bold 11px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = c.measureText(text).width + 16; const x0 = Math.round(cx - tw / 2), y0 = Math.round(y - 9);
    c.fillStyle = bg || 'rgba(250,238,210,.95)'; Wd.roundRect(c, x0, y0, tw, 18, 8); c.fill();
    c.strokeStyle = stroke || '#7a4a20'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = fg || '#4a2e17'; c.fillText(text, cx, y0 + 9.5); c.restore();
  }
  function drawSite(c, k, it, cx, cy, t) {
    const dx = it.x * TS - cx, dy = it.y * TS - cy;
    if (it.art) {
      const sz = SP.size('bld_' + it.art);
      if (sz && sz[0]) {
        const aw = (it.w + 1.2) * TS, ah = Math.min(232, aw * sz[1] / sz[0]);
        const doorPx = it.door[0] * TS + TS / 2 - cx; const bottom = (it.y + it.h) * TS + 4 - cy;
        c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(doorPx, bottom - 5, Math.min(aw * 0.46, it.w * TS * 0.62), 9, 0, 0, 7); c.fill();
        c.imageSmoothingEnabled = true; SP.drawArtRect(c, 'bld_' + it.art, doorPx - aw * 0.5, bottom - ah, aw, ah); c.imageSmoothingEnabled = false;
        chip(c, it.name, doorPx, bottom + 12);
        return;
      }
    }
    // 닭장 — 수제 픽셀 오두막
    const x0 = dx, y0 = (it.y + it.h) * TS - cy;
    c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(x0 + it.w * TS / 2, y0 - 2, it.w * TS * 0.45, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#8a5a2c'; c.fillRect(x0 + 8, y0 - 62, it.w * TS - 16, 62);
    c.fillStyle = '#a86e36'; for (let i = 0; i < 4; i++) c.fillRect(x0 + 12, y0 - 56 + i * 14, it.w * TS - 24, 8);
    c.fillStyle = '#b3452f'; c.beginPath(); c.moveTo(x0, y0 - 60); c.lineTo(x0 + it.w * TS / 2, y0 - 96); c.lineTo(x0 + it.w * TS, y0 - 60); c.closePath(); c.fill();
    c.fillStyle = '#5a3414'; c.fillRect(x0 + it.w * TS / 2 - 14, y0 - 34, 28, 34);
    emoji(c, '🐔', x0 + it.w * TS - 24, y0 - 42, 22);
    chip(c, it.name, x0 + it.w * TS / 2, y0 + 12);
  }
  function drawMachine(c, m, cx, cy, t) {
    const sx = m.tx * TS + TS / 2 - cx, sy = (m.ty + 1) * TS - 4 - cy;
    /* v1.0.1 — 이모지·나무판 대신 평면 2D 도트 스프라이트(atlas: m_*)로 선명하게 */
    if (m.t === 'crabpot') { c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(sx, sy - 2, 18, 5, 0, 0, 7); c.fill(); SP.drawArt(c, 'm_crabpot', sx, sy + 4 + Math.sin(t * 2 + m.tx) * 1.2, 0.95); if (m.ready) emoji(c, '🦀', sx + 14, sy - 22 + Math.sin(t * 4) * 2, 16); return; }
    if (m.t === 'path_stone') { SP.drawArtRect(c, 'm_path_stone', sx - 24, sy - 44, 48, 48); return; }
    if (m.t === 'path_wood') { SP.drawArtRect(c, 'm_path_wood', sx - 24, sy - 44, 48, 48); return; }
    if (m.t === 'fence') { SP.drawArtRect(c, 'fence', sx - 24, sy - 26, 48, 26); return; }
    if (m.t === 'furn') { emoji(c, (FURN[m.id] || {}).emoji || '🪑', sx, sy - 16 + Math.sin(t * 2 + m.tx) * 0.8, 30); return; }
    const art = { chest: 'm_chest', scarecrow: 'scarecrow', beehive: 'beehive', furnace: 'm_furnace', keg: 'm_keg', dairy: 'm_dairy' }[m.t] || null;
    if (!art) return;
    c.fillStyle = 'rgba(20,26,12,.24)'; c.beginPath(); c.ellipse(sx, sy, art === 'scarecrow' ? 16 : 20, 5, 0, 0, 7); c.fill();
    const bob = (m.ready && m.t !== 'scarecrow') ? Math.sin(t * 3 + m.tx) * 1.2 : 0;
    SP.drawArt(c, art, sx, sy + 3 + bob, art === 'scarecrow' ? 0.86 : art === 'beehive' ? 0.84 : 1);
    if (m.t === 'furnace' && Math.sin(t * 6 + m.tx) > 0.2) { c.fillStyle = '#ffd45a'; c.fillRect(Math.round(sx + 15), Math.round(sy - 62 + Math.sin(t * 9) * 2), 3, 3); }
    if (m.t === 'beehive' && Math.sin(t * 5 + m.tx) > 0.3) emoji(c, '🐝', sx + 16 + Math.sin(t * 3) * 5, sy - 36 + Math.cos(t * 4) * 4, 12);
    if (m.ready && Math.sin(t * 4 + m.ty) > 0.3) { c.fillStyle = '#fff3b0'; c.fillRect(Math.round(sx + 14), Math.round(sy - 44), 3, 3); c.fillStyle = '#fff'; c.fillRect(Math.round(sx + 14), Math.round(sy - 44), 1, 1); }
    if (m.t === 'keg' && m.put && !m.ready) { c.fillStyle = '#f2e2c0'; c.beginPath(); c.arc(sx - 16, sy - 36, 7, 0, 7); c.fill(); c.fillStyle = '#8a5a2a'; c.fillRect(sx - 17, sy - 40, 2, 4); c.fillRect(sx - 17, sy - 36, 2, 4); }
  }
  function drawMound(c, x, y, t) {
    c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(x, y, 16, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#9a7a4a'; c.beginPath(); c.ellipse(x, y - 6, 14, 8, 0, 0, 7); c.fill();
    c.fillStyle = '#c09a62'; c.beginPath(); c.ellipse(x - 3, y - 9, 7, 4, 0, 0, 7); c.fill();
    c.fillStyle = '#6e5530'; c.fillRect(x - 1, y - 10, 3, 3);
    if (Math.sin(t * 3 + x) > 0.5) { c.fillStyle = '#fff3b0'; c.fillRect(x + 10, y - 16, 3, 3); c.fillStyle = '#fff'; c.fillRect(x + 10, y - 16, 1, 1); }
  }
  function drawLadder(c, x, y) {
    c.fillStyle = 'rgba(30,20,10,.5)'; c.fillRect(x - 14, y - 44, 28, 44);
    c.fillStyle = '#c2924f'; c.fillRect(x - 11, y - 42, 4, 40); c.fillRect(x + 7, y - 42, 4, 40);
    c.fillStyle = '#e0b26a'; for (let i = 0; i < 4; i++) c.fillRect(x - 11, y - 39 + i * 10, 22, 3);
  }
  /* ═══════════ v1.3.3 지하 광산·유적 리마스터 — mine_tiles.webp (바닥 8 · 암벽 8 · 연못 8 · 광석 맥 4 · 버팀목 · 광차 · 횃불 · 랜턴 · 승강기 · 레일) ═══════════ */
  function mineAtlas() {
    const M = (window.AS_MANIFEST || {}).mineTiles; const SP = window.AS_SPRITE; const im = SP && SP.img ? SP.img('mine_tiles') : null;
    return (M && im && im.naturalWidth) ? { M, im } : null;
  }
  function mineBlit(c, im, r, x, y, w, h) {
    if (!r) return false;
    c.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), Math.round(w == null ? r[2] : w), Math.round(h == null ? r[3] : h));
    return true;
  }
  A.drawMineTerrain = function (g, z) {
    const A2 = mineAtlas(); const W = z.w || FW, H = z.h || FH;
    if (!A2) { g.fillStyle = '#3a2c22'; g.fillRect(0, 0, W * TS, H * TS); return; }
    const { M, im } = A2;
    const hsh = (x, y, s) => { let v = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177)) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    const pick = (arr, x, y, s) => arr[Math.floor(hsh(x, y, s) * arr.length) % arr.length];
    g.imageSmoothingEnabled = false;
    // 1) 바닥(o) · 암벽(r) · 지하 연못(w) 타일
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = z.tiles[y][x]; const arr = ch === 'r' ? M.wall : ch === 'w' ? M.pond : M.floor;
      mineBlit(g, im, pick(arr, x, y, 7), x * TS, y * TS, TS, TS);
    }
    // 2) 광차 레일 — 레일 타일(가로 직선) 위에 통나무 침목·쇠레일
    if (z._rails) for (const k in z._rails) { const p = k.split(','); mineBlit(g, im, M.spr.rail_h, (+p[0]) * TS, (+p[1]) * TS + 6, 48, 36); }
    // 3) 벽·연못 가장자리 명암 — 벽 아래 바닥 그림자 · 벽 윗면 하이라이트 · 연못 둑
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 'r' : z.tiles[y][x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = z.tiles[y][x]; const sx = x * TS, sy = y * TS;
      if (ch === 'r') {
        if (at(x, y - 1) !== 'r') { g.fillStyle = 'rgba(255,224,176,.20)'; g.fillRect(sx, sy, TS, 3); g.fillStyle = 'rgba(255,224,176,.09)'; g.fillRect(sx, sy + 3, TS, 3); }
        if (at(x, y + 1) !== 'r') {
          g.fillStyle = 'rgba(14,9,6,.42)'; g.fillRect(sx, sy + TS, TS, 8);
          g.fillStyle = 'rgba(14,9,6,.22)'; g.fillRect(sx, sy + TS + 8, TS, 7);
          g.fillStyle = 'rgba(14,9,6,.10)'; g.fillRect(sx, sy + TS + 15, TS, 6);
          g.fillStyle = 'rgba(255,214,158,.20)'; g.fillRect(sx, sy + TS - 3, TS, 3);
        }
        if (at(x - 1, y) !== 'r') { g.fillStyle = 'rgba(14,9,6,.34)'; g.fillRect(sx + TS, sy, 6, TS); g.fillStyle = 'rgba(14,9,6,.16)'; g.fillRect(sx + TS + 6, sy, 5, TS); }
        if (at(x + 1, y) !== 'r') { g.fillStyle = 'rgba(14,9,6,.34)'; g.fillRect(sx - 6, sy, 6, TS); g.fillStyle = 'rgba(14,9,6,.16)'; g.fillRect(sx - 11, sy, 5, TS); }
      } else if (ch === 'w') {
        if (at(x, y - 1) !== 'w') { g.fillStyle = 'rgba(8,20,28,.72)'; g.fillRect(sx, sy, TS, 5); g.fillStyle = 'rgba(120,220,230,.26)'; g.fillRect(sx, sy + 5, TS, 2); }
        if (at(x, y + 1) !== 'w') { g.fillStyle = 'rgba(8,20,28,.62)'; g.fillRect(sx, sy + TS - 5, TS, 5); g.fillStyle = 'rgba(120,220,230,.14)'; g.fillRect(sx, sy + TS - 7, TS, 2); }
        if (at(x - 1, y) !== 'w') { g.fillStyle = 'rgba(8,20,28,.72)'; g.fillRect(sx, sy, 5, TS); g.fillStyle = 'rgba(120,220,230,.20)'; g.fillRect(sx + 5, sy, 2, TS); }
        if (at(x + 1, y) !== 'w') { g.fillStyle = 'rgba(8,20,28,.62)'; g.fillRect(sx + TS - 5, sy, 5, TS); g.fillStyle = 'rgba(120,220,230,.14)'; g.fillRect(sx + TS - 7, sy, 2, TS); }
        if (at(x, y - 1) !== 'w') { g.fillStyle = 'rgba(210,245,248,.18)'; for (let k = 0; k < 3; k++) g.fillRect(sx + 6 + k * 15, sy + 7, 8, 1); }
      }
    }
    // 4) 나무 버팀목 — 상단 벽에 기대어 선 갱도 지지틀 (정적 · 벽 레이어)
    (z._timbers || []).forEach(([tx, ty]) => { const r = M.spr.timber; if (r) mineBlit(g, im, r, tx * TS + TS / 2 - r[2] / 2, (ty + 1) * TS + 14 - r[3], r[2], r[3]); });
  };
  /* 지하 광산 층 동적 데코 — 광석 맥 반짝임 · 횃불·랜턴 불빛 · 광차 · 지하 연못 발광 · 승강기 */
  function drawMineFloorWorld(c, add, cx, cy, t, z, vis, s) {
    const A2 = mineAtlas(); if (!A2) return;
    const { M, im } = A2; const spr = M.spr || {};
    // 광석 맥 (벽에 박힌 구리·철·금·자수정) + 반짝임
    (z._oreVeins || []).forEach(([tx, ty, k], i) => {
      const r = spr[k]; if (!r) return; const wx = tx * TS + TS / 2, wy = ty * TS + TS / 2 + 8;
      if (!vis(wx, wy)) return;
      add(wy, () => {
        mineBlit(c, im, r, wx - cx - r[2] / 2, wy - cy - r[3] + 4, r[2], r[3]);
        const tw = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 1.9 + tx);
        const col = k === 'ore_amethyst' ? '#e6c8ff' : k === 'ore_gold' ? '#fff0a0' : k === 'ore_copper' ? '#ffc28a' : '#e6eef8';
        c.save(); c.globalAlpha = 0.3 + 0.7 * tw; c.fillStyle = col;
        const px = Math.round(wx - cx), py = Math.round(wy - cy - r[3] + 8);
        c.fillRect(px - 8, py, 3, 3); c.fillRect(px + 6, py + 9, 2, 2); c.fillStyle = '#fff'; c.fillRect(px - 8, py, 1, 1); c.restore();
      });
    });
    // 횃불 (상·좌·우 벽) — 불꽃 일렁임 + 주황빛 웅덩이
    (z._torches || []).forEach(([tx, ty], i) => {
      const r = spr.torch; if (!r) return; const wx = tx * TS + TS / 2, wy = ty * TS + TS / 2 + 6;
      if (!vis(wx, wy)) return;
      add(wy, () => {
        const fl = 0.78 + 0.22 * Math.sin(t * 9 + i * 2.1);
        const gx = wx - cx, gy = wy - cy - 12;
        const gr = c.createRadialGradient(gx, gy, 2, gx, gy, 98); gr.addColorStop(0, `rgba(255,176,84,${0.32 * fl})`); gr.addColorStop(1, 'rgba(255,140,40,0)');
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.beginPath(); c.arc(gx, gy, 98, 0, 7); c.fill(); c.restore();
        mineBlit(c, im, r, wx - cx - r[2] / 2, wy - cy - r[3] + 6 + Math.sin(t * 7 + i) * 0.8, r[2], r[3]);
        c.fillStyle = `rgba(255,232,128,${0.55 + 0.35 * Math.sin(t * 11 + i * 1.3)})`; c.fillRect(Math.round(gx - 1), Math.round(gy - 14), 3, 4);
      });
    });
    // 랜턴 (하단 벽) — 은은한 노란 불빛
    (z._lanterns || []).forEach(([tx, ty], i) => {
      const r = spr.lantern; if (!r) return; const wx = tx * TS + TS / 2, wy = ty * TS + TS / 2 + 4;
      if (!vis(wx, wy)) return;
      add(wy, () => {
        const fl = 0.8 + 0.2 * Math.sin(t * 5 + i * 1.7);
        const gx = wx - cx, gy = wy - cy - 4;
        const gr = c.createRadialGradient(gx, gy, 2, gx, gy, 74); gr.addColorStop(0, `rgba(255,214,120,${0.26 * fl})`); gr.addColorStop(1, 'rgba(255,190,70,0)');
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.beginPath(); c.arc(gx, gy, 74, 0, 7); c.fill(); c.restore();
        mineBlit(c, im, r, wx - cx - r[2] / 2, wy - cy - r[3] / 2 + Math.sin(t * 2.4 + i) * 1.2, r[2], r[3]);
      });
    });
    // 광차 (레일 위)
    (z._carts || []).forEach(([tx, ty], i) => {
      const r = spr.cart; if (!r) return; const wx = tx * TS + TS / 2, wy = ty * TS + TS / 2 + 20;
      if (!vis(wx, wy)) return;
      add(wy, () => {
        mineBlit(c, im, r, wx - cx - r[2] / 2, wy - cy - r[3] + 4, r[2], r[3]);
        if (Math.sin(t * 2.2 + i) > 0.7) { c.fillStyle = 'rgba(206,168,255,.9)'; c.fillRect(Math.round(wx - cx + 4), Math.round(wy - cy - 40), 3, 3); }
      });
    });
    // 지하 연못 — 잔물결 반짝임 + 은은한 청록 발광 (발광은 연못 전체에 한 번만)
    const pondT = z._pond || [];
    if (pondT.length) {
      let px0 = 0, py0 = 0; pondT.forEach(([tx, ty]) => { px0 += tx * TS + TS / 2; py0 += ty * TS + TS / 2; });
      const pcx = px0 / pondT.length, pcy = py0 / pondT.length;
      const spanX = Math.max.apply(null, pondT.map(([tx]) => tx)) - Math.min.apply(null, pondT.map(([tx]) => tx));
      const spanY = Math.max.apply(null, pondT.map(([, ty]) => ty)) - Math.min.apply(null, pondT.map(([, ty]) => ty));
      if (vis(pcx, pcy)) add(1, () => {
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.8);
        const gx = pcx - cx, gy = pcy - cy; const rad = Math.max(spanX, spanY) * TS * 0.62 + 60;
        c.save(); c.globalCompositeOperation = 'lighter';
        const gr = c.createRadialGradient(gx, gy, 6, gx, gy, rad); gr.addColorStop(0, `rgba(80,200,215,${0.10 + 0.05 * pulse})`); gr.addColorStop(1, 'rgba(60,160,200,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(gx, gy, rad, 0, 7); c.fill(); c.restore();
      });
      pondT.forEach(([tx, ty], i) => {
        const wx = tx * TS + TS / 2, wy = ty * TS + TS / 2; if (!vis(wx, wy)) return;
        add(2, () => {
          const pulse = 0.5 + 0.5 * Math.sin(t * 1.9 + tx * 0.9 + ty * 0.7 + i);
          const gx = wx - cx, gy = wy - cy;
          c.fillStyle = `rgba(190,246,250,${0.3 + 0.35 * pulse})`; c.fillRect(Math.round(gx + 6), Math.round(gy - 8 + Math.sin(t * 2 + i) * 2), 7, 2);
          c.fillRect(Math.round(gx - 10), Math.round(gy + 8 - Math.sin(t * 1.6 + i) * 2), 5, 2);
        });
      });
    }
  }
  A.drawWorld = function (c, add, cx, cy, t) {
    const s = st(); if (!s) return; const z = Wd.ZONES[s.zone]; if (!z || z.interior) return;
    const sz = G.viewSize(), zoom = G.zoom(); const vw = sz[0] / zoom, vh = sz[1] / zoom;
    const vis = (x, y) => x > cx - 100 && x < cx + vw + 100 && y > cy - 180 && y < cy + vh + 100;
    const zv = z.id;
    /* v1.3.2 우체통 ❗ 알림 — 우리 집 앞 우체통(farm)에만 표시 (마을 우체통은 내 우편함과 무관) */
    if (zv === 'farm' && mailPending() > 0) {
      (z.props || []).forEach(p => {
        if (p.type !== 'pmail') return;
        const wx = (p.tx + 0.5) * TS, wy = (p.ty + 1) * TS + 5 - 58;
        if (!vis(wx, wy)) return;
        add((p.ty + 2) * TS + 30, () => {
          const x = wx - cx, y = wy - cy + Math.sin(t * 3.4 + p.tx) * 3.5;
          c.save();
          const g = c.createRadialGradient(x, y, 1, x, y, 20); g.addColorStop(0, 'rgba(255,244,170,.85)'); g.addColorStop(1, 'rgba(255,220,90,0)');
          c.fillStyle = g; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill();
          c.fillStyle = '#ffe14a'; c.strokeStyle = '#8a3a10'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); c.stroke();
          c.fillStyle = '#ffe14a'; c.beginPath(); c.moveTo(x - 5, y + 10); c.lineTo(x + 5, y + 10); c.lineTo(x, y + 19); c.closePath(); c.fill();
          c.strokeStyle = '#8a3a10'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 5, y + 11); c.lineTo(x, y + 19); c.lineTo(x + 5, y + 11); c.stroke();
          c.font = 'bold 19px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = '#d8281c'; c.fillText('!', x, y + 1);
          c.restore();
        });
      });
    }
    /* v1.2.0 마을 광장 주민 의뢰 게시판 — 수주 가능한 의뢰가 남아 있으면 노란 말풍선 + 빨간 ! 이 둥둥 (수주 후 남은 의뢰가 없으면 소멸) */
    if (zv === 'square') {
      const bx = 17 * TS, by = 14 * TS + 5;
      if (vis(bx, by - 60)) {
        add(by + 2, () => {
          if (A.resReqPending() > 0) {
            const x = bx - cx, y = by - 112 - 16 - cy + Math.sin(t * 3.4) * 3.5;
            c.save();
            const g = c.createRadialGradient(x, y, 1, x, y, 22); g.addColorStop(0, 'rgba(255,244,170,.85)'); g.addColorStop(1, 'rgba(255,220,90,0)');
            c.fillStyle = g; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill();
            c.fillStyle = '#ffe14a'; c.strokeStyle = '#8a3a10'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.stroke();
            c.fillStyle = '#ffe14a'; c.beginPath(); c.moveTo(x - 5, y + 11); c.lineTo(x + 5, y + 11); c.lineTo(x, y + 20); c.closePath(); c.fill();
            c.strokeStyle = '#8a3a10'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 5, y + 12); c.lineTo(x, y + 20); c.lineTo(x + 5, y + 12); c.stroke();
            c.font = 'bold 20px Galmuri11, Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillStyle = '#d8281c'; c.fillText('!', x, y + 1);
            c.restore();
          }
          if (Math.hypot(s.px - bx, s.py - by) < 150) chip(c, '📜 주민 의뢰 게시판 — 【행동】', bx - cx, by - 112 - 62 - cy + Math.sin(t * 4) * 1.5, 'rgba(250,238,210,.95)');
        });
      }
    }
    if (zv === 'farm') {
      Object.keys(SITES).forEach(k => {
        const it = SITES[k]; const px = (it.x + it.w / 2) * TS, py = (it.y + it.h) * TS;
        if (!vis(px, py)) return;
        if (s.farmBuild[k]) add((it.y + it.h) * TS + 4, () => drawSite(c, k, it, cx, cy, t));
        else if (it.ruin) { add((it.y + it.h) * TS + 4, () => {   // v1.0.1 — 무너진 옛 온실 폐허 (덩굴·깨진 유리)
            const doorPx = it.door[0] * TS + TS / 2 - cx, bottom = (it.y + it.h) * TS + 4 - cy;
            const sz = SP.size(it.ruin); const aw = (it.w + 1.2) * TS, ah = sz && sz[0] ? Math.min(236, aw * sz[1] / sz[0]) : 232;
            c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(doorPx, bottom - 5, Math.min(aw * 0.46, it.w * TS * 0.62), 9, 0, 0, 7); c.fill();
            c.imageSmoothingEnabled = true; SP.drawArtRect(c, it.ruin, doorPx - aw * 0.5, bottom - ah, aw, ah); c.imageSmoothingEnabled = false;
            chip(c, '🏚️ 무너진 옛 온실 — 【행동】으로 복원', doorPx, bottom + 12, 'rgba(250,238,210,.95)');
          }); }
        else { add((it.y + it.h) * TS + 4, () => { const x = px - cx, y = py - cy; c.save(); c.globalAlpha = 0.82; c.fillStyle = 'rgba(120,90,50,.28)'; Wd.roundRect(c, it.x * TS - cx + 4, it.y * TS - cy + 10, it.w * TS - 8, it.h * TS - 10, 12); c.fill(); c.setLineDash([7, 5]); c.strokeStyle = 'rgba(120,80,36,.75)'; c.lineWidth = 2; c.stroke(); c.setLineDash([]); c.restore(); chip(c, `🚧 ${it.name} 터`, x, y + 4, 'rgba(250,238,210,.85)', '#6a4a2a', '#a47a48'); }); }
      });
      // v1.0.1 우물 (건설 전: 나무 이정표 표지판 → 건설 후: 평면 2D 석조 우물)
      { const wx = WELL.tx * TS + TS / 2, wy = (WELL.ty + 1) * TS; if (vis(wx, wy)) add(wy, () => {
          const sx = wx - cx, sy = wy - cy;
          if (s.well) {
            c.fillStyle = 'rgba(20,26,12,.26)'; c.beginPath(); c.ellipse(sx, sy - 3, 30, 8, 0, 0, 7); c.fill();
            SP.drawArt(c, 'well', sx, sy + 2, 1);
            if (Math.hypot(s.px - wx, s.py - wy) < 140) chip(c, '💧 우물 — 물뿌리개 채우기', sx, sy + 16);
          } else {
            c.fillStyle = 'rgba(20,26,12,.22)'; c.beginPath(); c.ellipse(sx, sy - 3, 14, 4, 0, 0, 7); c.fill();
            SP.drawArt(c, 'signpost', sx, sy + 2, 1);
            if (Math.hypot(s.px - wx, s.py - wy) < 150) chip(c, '🔨 우물 건설 의뢰', sx, sy + 16, 'rgba(250,238,210,.95)');
          }
        }); }
      // 동물들
      s.animals.forEach((a, i) => { const p = animalPos(a, i, t); if (!vis(p.x, p.y)) return; add(p.y, () => { const info = ANIMAL_INFO[a.kind]; const sx = p.x - cx, sy = p.y - cy; c.fillStyle = 'rgba(20,26,12,.24)'; c.beginPath(); c.ellipse(sx, sy + 2, 18, 5, 0, 0, 7); c.fill(); SP.drawArt(c, info.art, sx, sy + 4, 1); if (a.ready && a.colDay !== s.daysPlayed) { emoji(c, '✨', sx + 14, sy - 32 + Math.sin(t * 4 + i) * 2, 14); } const d = Math.hypot(p.x - s.px, p.y - s.py); if (d < 120) chip(c, a.name, sx, sy - 46, 'rgba(250,238,210,.92)'); }); });
    }
    // 반려동물 — 야외 어느 구역에서든 따라다닌다 (맨손으로 【행동】 → 먹이·쓰다듬기)
    if (s.pets.length && s.petFollow && !/^mine_f|^ruins_f/.test(zv)) {
      const pf = s.petFollow; if (vis(pf.x, pf.y)) add(pf.y, () => { const sx = pf.x - cx, sy = pf.y - cy; c.fillStyle = 'rgba(20,26,12,.24)'; c.beginPath(); c.ellipse(sx, sy + 2, 13, 4, 0, 0, 7); c.fill(); emoji(c, s.pets[0].kind === 'dog' ? '🐶' : '🐱', sx, sy - 12 + Math.sin(t * 3) * 1.2, 26); const d = Math.hypot(pf.x - s.px, pf.y - s.py); if (d < 110) chip(c, s.pets[0].name, sx, sy - 34, 'rgba(250,238,210,.92)'); });
    }
    if (zv === 'island') {
      // 열대 텃밭 구역 안내 (11..17 × 10..13 — 괭이로 갈기)
      { const fx = 14 * TS, fy = 12 * TS; if (vis(fx, fy)) add(1, () => { const x0 = 11 * TS - cx - 4, y0 = 10 * TS - cy - 4, w = 7 * TS + 8, h = 4 * TS + 8; c.save(); c.setLineDash([8, 6]); c.strokeStyle = 'rgba(120,80,36,.65)'; c.lineWidth = 2.4; Wd.roundRect(c, x0, y0, w, h, 14); c.stroke(); c.setLineDash([]); c.restore(); chip(c, '🌱 열대 텃밭 — 괭이로 갈아 열대 씨앗 심기', fx - cx, y0 + h + 16, 'rgba(250,238,210,.9)', '#5a3c18', '#a47a48'); }); }
      (z._digs || []).forEach((d, i) => { if (s.digs[zv + ':' + i]) return; const x = d[0] * TS + TS / 2, y = d[1] * TS + TS / 2 + 10; if (!vis(x, y)) return; add(y, () => drawMound(c, x - cx, y - cy, t)); });
      if (vis(21 * TS, 21 * TS)) add(21 * TS + 20, () => { Wd.drawProp(c, { type: 'boat', tx: 20, ty: 21 }, t, s.season, cx, cy); chip(c, '⛵ 항구로 돌아가기', 21 * TS + TS / 2 - cx, 21 * TS + 58 - cy, 'rgba(224,244,255,.95)', '#1f5a72', '#4a8fa8'); });
    }
    if (/^mine_f|^ruins_f/.test(zv)) {
      drawMineFloorWorld(c, add, cx, cy, t, z, vis, s);   // v1.3.3 — 광석 맥·횃불·랜턴·광차·연못 발광
      (z.exits || []).forEach(e => {
        const x = e.tx * TS + TS / 2, y = e.ty * TS + TS; if (!vis(x, y)) return;
        const isLift = !!(z._floor && z._floor.kind === 'mine' && e.ty < 5);   // v1.3.3 — 광산 상행 출구는 승강기 아트 + 승하강 연출
        if (isLift) {
          add(y + 1, () => {
            const A2 = mineAtlas(); const r = A2 && A2.M.spr.elevator;
            const ex = x - cx, ey = y - cy;
            const pul = 0.5 + 0.5 * Math.sin(t * 2.2);
            const gr = c.createRadialGradient(ex, ey - 58, 4, ex, ey - 58, 92); gr.addColorStop(0, `rgba(255,200,110,${0.22 + 0.12 * pul})`); gr.addColorStop(1, 'rgba(255,170,60,0)');
            c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.beginPath(); c.arc(ex, ey - 58, 92, 0, 7); c.fill(); c.restore();
            if (A2 && r) mineBlit(c, A2.im, r, ex - r[2] / 2, ey - r[3] + 6, r[2], r[3]); else drawLadder(c, ex, ey);
            chip(c, '🛗 승강기 — 위층으로', ex, ey + 12, 'rgba(250,238,210,.94)');
          });
          return;
        }
        add(y + 1, () => { drawLadder(c, x - cx, y - cy); chip(c, e.ty < 5 ? '⬆ 올라가기' : '⬇ 내려가기', x - cx, y + 12 - cy, 'rgba(250,238,210,.92)'); });
      });
      (z._digs || []).forEach((d, i) => { if (s.digs[zv + ':' + i]) return; const x = d[0] * TS + TS / 2, y = d[1] * TS + TS / 2 + 10; if (!vis(x, y)) return; add(y, () => drawMound(c, x - cx, y - cy, t)); });
    }
    if (zv === 'square' && s.monument) {
      const x = 17.5 * TS, y = 18 * TS; if (vis(x, y)) add(y, () => { const sx = x - cx, sy = y - cy; c.fillStyle = 'rgba(20,26,12,.25)'; c.beginPath(); c.ellipse(sx, sy, 26, 7, 0, 0, 7); c.fill(); c.fillStyle = '#c9c2b2'; c.fillRect(sx - 18, sy - 22, 36, 22); c.fillStyle = '#e8e2d2'; c.fillRect(sx - 14, sy - 22, 28, 4); emoji(c, s.monument === 'clock' ? '🕰️' : '🌸', sx, sy - 46 + Math.sin(t * 1.5) * 2, 40); chip(c, s.monument === 'clock' ? '황금 시계' : '벚꽃 기념상', sx, sy + 14, 'rgba(255,244,200,.96)', '#7a5a10', '#c9a040'); });
    }
    if (zv === 'shops' && (s.wd === 5 || s.wd === 6)) {
      const x = 30.5 * TS, y = 17.5 * TS; if (vis(x, y)) add(y, () => { const sx = x - cx, sy = y - cy; c.fillStyle = 'rgba(20,26,12,.25)'; c.beginPath(); c.ellipse(sx, sy + 4, 34, 8, 0, 0, 7); c.fill(); emoji(c, '🛻', sx - 6, sy - 10 + Math.sin(t * 2) * 1, 40); emoji(c, '🐫', sx + 20, sy - 16, 26); chip(c, '🐫 주말 보따리 상인', sx, sy + 16, 'rgba(255,240,206,.96)', '#6a4210', '#c99a40'); });
    }
    // 설비 · 가구 · 수액 채취기
    const pref = zv + ':';
    for (const k in s.machines) {
      if (k.indexOf(pref) !== 0) continue; const p = k.slice(pref.length).split(','); const tx = +p[0], ty = +p[1];
      const m = Object.assign({ tx, ty }, s.machines[k]); const x = tx * TS + TS / 2, y = (ty + 1) * TS;
      if (!vis(x, y)) continue;
      add(y - 2, () => drawMachine(c, m, cx, cy, t));
    }
    for (const k in s.tappers) {
      if (k.indexOf(pref) !== 0) continue; const p = k.slice(pref.length).split(','); const tx = +p[0], ty = +p[1];
      const x = tx * TS + TS / 2, y = ty * TS + TS; if (!vis(x, y)) continue;
      add(y + 1, () => { SP.drawArt(c, 'm_tapper', x - cx, y - cy + 4, 0.9); const tp = s.tappers[k]; if (tp.ready && Math.sin(t * 4 + tx) > 0.2) { c.fillStyle = '#fff3b0'; c.fillRect(Math.round(x - cx + 16), Math.round(y - cy - 46), 3, 3); } });
    }
    // 특별 날씨 연출
    if (s.weather === 'blossomstorm') { for (let i = 0; i < 26; i++) { const px = ((i * 97 + t * (120 + i * 9)) % (vw + 120)) - 60, py = ((i * 53 + t * (70 + i * 5)) % (vh + 80)) - 40; c.save(); c.translate(cx + px, cy + py); c.rotate(t * 2 + i); c.fillStyle = 'rgba(255,178,208,.85)'; c.beginPath(); c.ellipse(0, 0, 6, 3.4, 0, 0, 7); c.fill(); c.restore(); } }
    if (s.weather === 'rainbow') { c.save(); c.globalAlpha = 0.32; const cols = ['#ff6b6b', '#ffa94d', '#ffe066', '#8ce99a', '#74c0fc', '#b197fc']; cols.forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 9; c.beginPath(); c.arc(cx + vw * 0.5, cy + vh * 0.95, vw * 0.42 - i * 9, Math.PI, Math.PI * 2); c.stroke(); }); c.restore(); }
    if (s.weather === 'meteor' && (s.time >= 1140 || s.time < 390)) { for (let i = 0; i < 5; i++) { const ph = (t * 0.35 + i * 0.37) % 1; const px = cx + (i * 197) % vw + ph * 120, py = cy + ((i * 83) % (vh * 0.6)) + ph * 70; c.save(); c.globalAlpha = Math.sin(ph * Math.PI) * 0.9; c.strokeStyle = '#fff6c8'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(px, py); c.lineTo(px - 26, py - 14); c.stroke(); c.restore(); } }
    if (s.weather === 'rainbow') { /* 무지개 */ }
  };

  /* 실내 확장 그리기: 배우자 동거 · 아기 · 반려동물 (v1.1.7: 배치 가구는 game.js renderInterior 가 furniture.webp 스프라이트로 깊이 정렬해 그린다) */
  A.drawInterior = function (c, cx, cy, t) {
    const s = st(); if (!s) return;
    if (s.zone === 'in_farmhouse') {
      // v1.0.7 — 왼쪽 현관 4칸 확장(+4타일 = +192px)에 맞춰 배우자·아기·반려동물 위치도 이동
      if (s.married && D.VMAP[s.married]) { SP.drawNpc(c, s.married, 9.6 * TS - cx, 6.5 * TS - cy, 'down', 0, { t, scale: 1.0 }); chip(c, D.VMAP[s.married].name, 9.6 * TS - cx, 6.5 * TS - 78 - cy, 'rgba(255,228,238,.95)', '#8a3155', '#d08aa4'); }
      if (s.baby) { const stg = s.baby.days >= 10 ? '🧒' : s.baby.days >= 4 ? '🧸' : '👶'; emoji(c, stg, 11.2 * TS - cx, 6.6 * TS - cy + Math.sin(t * 2.4) * 1.5, 22); chip(c, s.baby.name, 11.2 * TS - cx, 6.6 * TS - 22 - cy, 'rgba(255,244,220,.95)'); }
      if (s.pets.length) emoji(c, s.pets[0].kind === 'dog' ? '🐶' : '🐱', 11.6 * TS - cx, 7.6 * TS - cy + Math.sin(t * 2) * 1, 26);
    }
  };

  /* ═══════════ 18. 업데이트 — 기력 · 반려동물 · HUD ═══════════ */
  let lastActionRef = null, lastFishPhase = 'idle', stepT = 0, hudT = 0, tiredWarned = false, mqT = 0.4;
  function spendStamina(n) {
    const s = st(); if (!s || !n) return;
    s.stamina = clamp(Math.round((s.stamina - n) * 10) / 10, 0, 100); s.staminaSet = true;
    if (s.stamina <= 0 && !tiredWarned) { tiredWarned = true; toast('😵 기력이 다 되었어요 — 잠을 자거나 온천·음식으로 회복하세요!', 'bad'); }
  }
  function updateStaminaHud() {
    const s = st(); if (!s) return;
    let el = document.getElementById('hud-stam');
    if (!el) { const bar = document.querySelector('.hud-bar'); if (!bar) return; el = document.createElement('div'); el.className = 'hud-chip'; el.id = 'hud-stam'; bar.insertBefore(el, document.getElementById('btn-menu')); }
    const b = []; if (s.buffs) { if (s.buffs.speed && s.time < s.buffs.speed.until) b.push('💨'); if (s.buffs.luck && s.time < s.buffs.luck.until) b.push('🍀'); if (s.buffs.mine && s.time < s.buffs.mine.until) b.push('⛏️'); }
    if (s.riding && s.pony) b.push('🐴');
    const txt = `⚡ ${Math.round(s.stamina)}${b.length ? ' ' + b.join('') : ''}`;
    if (el.textContent !== txt) el.textContent = txt;
    el.classList.toggle('low', s.stamina < 20);
  }
  function updatePets(dt) {
    const s = st(); if (!s || !s.pets.length) return;
    if (!s.petFollow) s.petFollow = { x: s.px - 28, y: s.py + 14 };
    const pf = s.petFollow; const z = Wd.ZONES[s.zone]; if (!z || z.interior) return;
    const dx = s.px - 30 - pf.x, dy = s.py + 12 - pf.y; const d = Math.hypot(dx, dy);
    if (d > 10) { const sp = Math.min(d, 200 * dt); pf.x += dx / d * sp; pf.y += dy / d * sp; }
  }
  A.update = function (dt, moving) {
    const s = st(); if (!s) return;
    if (s.stamina == null) ensureState();
    if (G.action && G.action !== lastActionRef) {
      lastActionRef = G.action;
      if (G.action.t < 0.3) { const k = G.action.kind; const cost = { hoe: 2, water: 1, axe: 3, pick: 3, sword: 2 }[k] || 0; spendStamina(cost); if (k === 'hoe') sfxFn('till'); else if (k === 'water') sfxFn('water'); else if (k === 'axe') sfxFn('chop'); else if (k === 'pick') sfxFn('mine'); else if (k === 'sword') sfxFn('swing'); }
    }
    const fp = G.fish && G.fish.phase; if (fp !== lastFishPhase) { if (fp === 'cast' && lastFishPhase === 'idle') spendStamina(2); lastFishPhase = fp; }
    if (moving) { stepT -= dt; if (stepT <= 0) { stepT = 0.34; sfxFn('step'); } } else stepT = 0.05;
    updatePets(dt);
    hudT -= dt; if (hudT <= 0) { hudT = 0.25; updateStaminaHud(); }
    /* v1.2.0 기본 퀘스트 자동 체크 — 모달이 닫혀 있을 때만 (축하 토스트가 모달 위로 뜨지 않게) */
    mqT -= dt; if (mqT <= 0) { mqT = 0.7; try { if (!(UI.modalOpen && UI.modalOpen())) checkMainQuests(); } catch (e) { } }
    if (s.riding && !s.pony) s.riding = false;
    if (s.stamina > 0) tiredWarned = false;
  };
  A.speedMul = function () {
    const s = st(); if (!s) return 1; let m = 1;
    if (s.ring === 'ring_sun') m *= 1.12;
    if (s.riding && s.pony) m *= 1.5;
    if (s.buffs && s.buffs.speed && s.time < s.buffs.speed.until) m *= 1.15;
    if (s.ench) { let sw = 0; for (const k in s.ench) if (s.ench[k] && s.ench[k].kind === 'swift') sw = Math.max(sw, s.ench[k].lv); m *= 1 + sw * 0.03; }
    if (s.stamina <= 0) m *= 0.8;
    return m;
  };
  A.oreDouble = function () {
    const s = st(); if (!s) return false; let p = 0;
    if (s.ring === 'ring_miner') p += 0.2;
    if (s.buffs && s.buffs.mine && s.time < s.buffs.mine.until) p += 0.15;
    if (s.ench && s.ench.pick && s.ench.pick.kind === 'bounty') p += 0.06 * s.ench.pick.lv;
    return p > 0 && Math.random() < p;
  };
  A.onEat = function (id) {
    const s = st(); const it = ITEMS[id]; if (!it) return '';
    const cat = it.cat; const stn = cat === 'food' ? 30 : cat === 'wine' ? 12 : cat === 'tea' ? 25 : cat === 'coffee' ? 22 : 18;
    s.stamina = clamp(Math.round(s.stamina + stn), 0, 100); s.staminaSet = true;
    let buff = ''; const until = Math.min(1560, s.time + 240);
    if (cat === 'coffee') { s.buffs.speed = { until }; buff = '💨 속도↑ 4시간'; }
    else if (cat === 'tea') { s.buffs.luck = { until }; buff = '🍀 행운↑ 4시간'; }
    else if (cat === 'food' || cat === 'wine') { s.buffs.mine = { until }; buff = '⛏️ 채광↑ 4시간'; }
    sfxFn('pop');
    return `기력 +${stn}${buff ? ' · ' + buff : ''}`;
  };
  A.onEnter = function (zoneId) {
    const s = st(); if (!s) return;
    let m = /^mine_f(\d+)$/.exec(zoneId);
    if (m) { const n = +m[1]; if (n > s.mine.maxFloor && n < 20) s.mine.maxFloor = n; s.mine.floor = n; s.mine.inRuins = false; if (n === 20) setTimeout(() => toast('👑 20층 — 별빛 골렘 왕이 기다려요! 검을 들고 도전하세요!', 'love'), 500); }
    m = /^ruins_f(\d+)$/.exec(zoneId);
    if (m) { const n = +m[1]; if (n > (s.mine.ruinsBest || 0)) s.mine.ruinsBest = n; s.mine.floor = n; s.mine.inRuins = true; }
  };

  /* ═══════════ 19. UI 후킹 · 메뉴 확장 · 지도 핀 ═══════════ */
  function openV100Help() {
    UI._open('v100_help', '📘 어나더 시즌 v1.0.0 — 최종 완성작 안내', `<div style="font-size:12.5px;line-height:1.65;color:var(--ink);display:flex;flex-direction:column;gap:7px">
      <div class="v100-note">🏗️ <b>농장 설비·제작</b> — 🛠 제작(메뉴·I)에서 <b>상자·용광로·숙성통·가공기·수액 채취기·허수아비·벌통·통발·울타리·길·비료</b>를 만들어 핫바에서 골라 설치! 상자(24칸)·용광로(주괴)·숙성통·가공기는 하룻밤 또는 즉시 가공, 통발·벌통·수액 채취기는 매일 아침 산물을 줘요. 농장 표지판(🏗️)에서 <b>축사·닭장·온실</b> 건설과 <b>소·양·닭 입양</b>, <b>조랑말</b>, <b>반려동물</b>!</div>
      <div class="v100-note">🏠 <b>집 증축·꾸미기</b> — 빈센트 가구공방(상점가)에서만 2단계(부엌)→3단계(지하 숙성실·아기방) 증축 의뢰, 가구 구매·자유 배치, 수족관, 계절 옷장.</div>
      <div class="v100-note">⛏️ <b>별빛 광산 20층 & 100층 무한 유적</b> — 광산 로비 승강기에서 입장! 20층 보스 「별빛 골렘 왕」을 잡으면 무한 유적이 열려요. 새총(원거리)·전설 반지 4종·마법 인챈트·유물 30종·발굴.</div>
      <div class="v100-note">🌾 <b>품질·양봉·수집·편의</b> — 작물 품질(은별·금별·별빛)과 3×3 거대 작물, 꽃별 벌통, 과수 묘목 5종(잡화점), 도서관 박물관 30종 기증, 12궁 별자리(밤 천문대), 주말 보따리 상인 마차(상점가), 지도 NPC 핀, 주민 취향 메모·서브 스토리, 데이트 사진첩, 특별 날씨(유성우·벚꽃 폭풍·무지개).</div>
      <div class="v100-note">🎵 <b>사운드·야경</b> — 계절마다 다른 BGM + 걷기·도구·대화·문 효과음(메뉴 → 사운드 설정), 밤에는 등불·창문 불빛이 켜져요.</div>
      <div class="v100-note">🏝️ <b>엔드게임</b> — 항구 부두 끝(피터 선장 ⛵)에서 <b>보물섬</b> 항해! 열대 작물·유물 발굴·전설 물고기 5대장, 결혼 동거·아기 육아, 반려동물, 사계절 축제 미니게임 4종(축제일 광장 분수 앞), 조랑말 탈것, 계절 워프 토템, 기력·요리 버프·별빛 온천 입욕, 밤 잠자기 🧾 출하 영수증 정산, 주민 서브 스토리, <b>100만 G 영원의 기념물</b>!</div></div>`);
  }
  function augmentMenu() {
    const grid = document.querySelector('#m-body .menu-grid'); if (!grid || grid.dataset.v100) return; grid.dataset.v100 = '1';
    const s = st() || {};
    const items = [
      ['v_build', '🏗️', '농장 건설·가축·설비', '축사·닭장·온실·입양·조랑말'],
      ['v_house', '🏠', '빈센트 가구공방', '집 증축·가구·수족관·옷장'],
      ['v_gear', '💍', '장비·반지·인챈트', '전설 반지 4종 · 마법 인챈트'],
      ['v_quests', '📜', '오늘의 의뢰판', '마을 일일 의뢰 3종'],
      ['v_notebook', '📔', '주민 수첩·서브 스토리', '취향 메모 · 서브 퀘스트'],
      ['v_museum', '🏺', '유물 박물관 · 별자리', '유물 30종 · 12궁 별자리'],
      ['v_album', '📸', '데이트 사진첩', `${(s.photos || []).length}장의 추억`],
      ['v_monument', '🏛️', '영원의 기념물', '1,000,000 G 기부'],
      ['v_sound', '🔊', '사운드 설정', '계절 BGM · 효과음 · 볼륨'],
      ['v_help', '📘', 'v1.0.0 신규 콘텐츠 안내', '최종 완성작 로드맵 한눈에'],
    ];
    items.forEach(([k, ic, nm, ds]) => { const b = document.createElement('button'); b.className = 'menu-item'; b.dataset.v100m = k; b.innerHTML = `<span class="mi">${ic}</span><span>${nm}<small>${ds}</small></span>`; b.onclick = () => menuAction(k); grid.appendChild(b); });
  }
  function menuAction(k) {
    if (k === 'v_build') openBuild();
    else if (k === 'v_house') openFurnitureShop('house');
    else if (k === 'v_gear') openGear();
    else if (k === 'v_quests') openQuests();
    else if (k === 'v_notebook') openNotebook('memo');
    else if (k === 'v_museum') openMuseum();
    else if (k === 'v_album') openAlbum();
    else if (k === 'v_monument') openMonument();
    else if (k === 'v_sound') openSound();
    else if (k === 'v_help') openV100Help();
  }
  const _openMenu = UI.openMenu;
  /* v1.1.9 — ≡ 메뉴는 「확인·정보·모드 전환」 8항목(ui.js openMenu)으로 정리. v1.0.0 확장 10항목을 메뉴에 덧붙이던 augmentMenu 후크는 제거했다.
     (각 기능은 세계 속 장소에서 연다: 건설 표지판 · 빈센트 가구공방 · 성소 제단 · 도서관 · 회관 게시판 · 천문대 등) */
  void _openMenu;

  /* v1.1.4 — 침대/우리 집 모달은 ui.js openSleepSheet 하나로 심플하게 정리 (중복 버튼 제거) — 여기서는 더 이상 버튼을 덧붙이지 않는다 */
  function augmentSleep() { /* no-op (v1.1.4: 중복·미해금 버튼 정리됨) */ }
  const _oss = UI.openSleepSheet;
  UI.openSleepSheet = function () { _oss(); };
  A.openSleepSheet = () => UI.openSleepSheet();

  function npcLocationsNow() {
    const s = st(); if (!s) return {};
    const slot = s.time < 720 ? 0 : s.time < 1020 ? 1 : 2; const wd = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][s.wd];
    const out = {};
    D.VILLAGERS.forEach(v => {
      // v1.2.1 — keeper(상점·시설 19명)는 state.time 기준 실제 위치 한 곳: 출근 이동(야외)·근무(자기 건물 실내)·퇴근 이동/저녁(야외)
      const kz = (G && G.keeperZoneAt) ? G.keeperZoneAt(v.id, s.time) : null;
      if (kz) { (out[kz] = out[kz] || []).push(v); return; }
      let zone = v.s[slot].zone;
      for (const c of [s.weather === 'rain' ? 'rain' : null, wd]) { if (!c) continue; const a = v.alt[c + slot] || v.alt[c]; if (a) { zone = a[0]; break; } }
      if (!Wd.ZONES[zone]) zone = v.s[slot].zone;
      (out[zone] = out[zone] || []).push(v);
    });
    return out;
  }
  A.npcLocationsNow = npcLocationsNow;
  /* v1.2.1 — 지도(7개 야외 구역)용: 실내 존(예: in_general)에 있는 주민은 그 건물이 속한 야외 구역(homeZone)으로 묶어 표시한다 (1인 1구역 · 중복 없음) */
  function npcLocationsForMap() {
    const locs = npcLocationsNow(); const out = {};
    Object.keys(locs).forEach(z => { const hz = Wd.homeOf(z) || z; (out[hz] = out[hz] || []).push.apply(out[hz], locs[z]); });
    return out;
  }
  A.npcLocationsForMap = npcLocationsForMap;
  function decorateMap() {
    const stage = document.querySelector('#modal-root .map-stage'), side = document.querySelector('#modal-root .map-side'); if (!stage) return;
    const locs = npcLocationsForMap();
    Wd.MAP_ZONES.forEach((z, zi) => {
      const list = locs[z.id]; if (!list || !list.length) return;
      const el = document.createElement('div'); el.className = 'v100-pin'; el.dataset.v100pin = z.id;
      el.style.left = (z.x + (zi % 2 ? 5.5 : -5.5)) + '%'; el.style.top = (z.y - 9) + '%';
      el.innerHTML = `🧑‍🌾<small>${list.length}명</small>`;
      stage.appendChild(el);
    });
    if (side) {
      const box = document.createElement('div'); box.className = 'v100-memozone';
      box.innerHTML = `<b>🧑‍🌾 지금 이 시간대 주민 위치 핀</b><div style="display:flex;flex-direction:column;gap:3px;margin-top:4px">${Wd.MAP_ZONES.filter(z => locs[z.id]).map(z => `<div class="mrow"><span>${z.emoji} ${esc(z.name)}</span> ${locs[z.id].slice(0, 8).map(v => esc(v.name)).join(', ')}${locs[z.id].length > 8 ? ' 외 ' + (locs[z.id].length - 8) + '명' : ''}</div>`).join('')}</div>`;
      const info = side.querySelector('.map-info'); if (info) side.insertBefore(box, info); else side.appendChild(box);
    }
  }
  const _openMap = UI.openMap;
  UI.openMap = function () { try { const mz = Wd.MAP_ZONES.find(z => z.id === 'island'); if (mz && st()) mz.locked = !st().islandUnlocked; } catch (e) { } _openMap(); try { decorateMap(); } catch (e) { console.warn(e); } };

  /* ═══════════ 20. 디버그 / QA API ═══════════ */
  A.debug = {
    open: {
      build: openBuild, gear: openGear, quests: openQuests, notebook: openNotebook, album: openAlbum, museum: openMuseum,
      obs: openObservatory, spring: openHotSpring, cart: openCart, sound: openSound, house: openFurnitureShop, cellar: openCellar,
      baby: openBabyRoom, wardrobe: openWardrobe, aquarium: openAquarium, pets: openPetAdopt, sail: openSail, elev: openMineElevator,
      board: openBoard, monument: openMonument, help: openV100Help,
    },
    give(id, n) { addItem(id, n || 1, true); save(); G.buildHotbar(); },
    setStamina(v) { const s = st(); s.stamina = clamp(v, 0, 100); s.staminaSet = true; updateStaminaHud(); },
    addTime(m) { const s = st(); s.time = clamp(s.time + m, 360, 1550); },
    setPos(tx, ty, zone, dir) { G.debug.setPos(tx, ty, zone); if (dir && st()) st().dir = dir; },
    setSlot(i) { G.debug.setSlot(i); },
    selectItem(id) { const bag = G.ensureBag(); const gi = bag.findIndex(e => e && e.k === 'item' && e.id === id); if (gi < 0) return -1; st().hbPage = Math.floor(gi / 12); G.buildHotbar(); G.debug.setSlot(gi % 12); return gi % 12; },
    buildAll() { const s = st(); s.farmBuild = { barn: true, coop: true, greenhouse: true }; save(); },
    build(k) { const s = st(); s.farmBuild[k] = true; save(); },
    place(item, tx, ty) { const s = st(); if (!s.inv[item]) s.inv[item] = 1; return A.tryPlaceItem(item, tx, ty); },
    addAnimal(kind, name) { const s = st(); const a = { id: 'an' + Date.now().toString(36) + Math.floor(Math.random() * 99), kind, name: name || ANIMAL_INFO[kind].name, hearts: 100, petDay: -1, fedDay: -1, colDay: -1, ready: false, out: true }; s.animals.push(a); save(); return a; },
    setHouse(lv) { st().houseLv = clamp(lv | 0, 1, 3); save(); },
    setRing(id) { const s = st(); if (id && !s.rings.includes(id)) s.rings.push(id); s.ring = id || null; save(); },
    unlockIsland() { unlockIsland(false); },
    openFloor(kind, n) { const id = floorId(kind, n); A.prepareZone(id); const s = st(); s.zone = id; s.px = 2 * TS + TS / 2; s.py = 2 * TS + TS / 2 + 8; s.dir = 'down'; G.onZoneEnter(id); },
    enterFloor(kind, n) { enterFloor(kind, n); },
    setWeather(w) { const s = st(); s.weather = w; s.weatherSpec = w; },
    setWeekday(w) { G.debug.setWeekday(w); },
    npcLocations() { return npcLocationsNow(); },
    machines() { return st().machines; },
    animals() { return st().animals; },
    get s() { return st(); },
    killAllMonsters() { const list = G.monsterList(); list.forEach(m => { if (m.alive) G.strikeMonster(m.i, 9999, 'QA'); }); },
  };
  if (G.debug) G.debug.v100 = A.debug;

  /* ═══════════ 20b. 제작(🛠) 확장 — 설비 13종 · 스프링클러 · 새총 · 계절 토템 ═══════════ */
  const CRAFT_MACH = Object.keys(MACHINES).map(id => ({ id, ing: MACHINES[id].ing }));
  const CRAFT_EXTRA = [
    { id: 'totem_spring', ing: { starcrystal: 1, blossom: 3 } }, { id: 'totem_summer', ing: { starcrystal: 1, shell_horn: 1 } },
    { id: 'totem_autumn', ing: { starcrystal: 1, apple: 3 } }, { id: 'totem_winter', ing: { starcrystal: 1, oldcoin: 1 } },
  ].filter(c => c.id !== 'totem_summer');
  let craftTab = 'mach';
  A.openCraft = function (tab) {
    const s = st(); if (!s) return; if (tab) craftTab = tab;
    const tabs = `<div class="v100-tabs"><button class="tab ${craftTab === 'mach' ? 'on' : ''}" data-vct="mach">🏭 농장 설비·도구·토템</button><button class="tab ${craftTab === 'spr' ? 'on' : ''}" data-vct="spr">💦 스프링클러</button></div>`;
    let cards = '';
    if (craftTab === 'mach') {
      cards = CRAFT_MACH.concat(CRAFT_EXTRA).map(c => {
        const it = ITEMS[c.id]; const can = canPay(c.ing); const own = s.inv[c.id] || 0;
        const ing = Object.keys(c.ing).map(k => `<span style="display:inline-block;border-radius:8px;padding:0 5px;border:1px solid ${ (s.inv[k]||0) >= c.ing[k] ? '#7fa86a' : '#d06189'};background:${ (s.inv[k]||0) >= c.ing[k] ? '#e8f5d8' : '#fbe2da'};margin:1px;font-size:11px">${ITEMS[k].emoji}${ITEMS[k].name} ${s.inv[k]||0}/${c.ing[k]}</span>`).join(' ');
        return `<div class="v100-card" style="align-items:flex-start;flex-wrap:wrap"><div class="vico">${it.emoji}</div><div class="vt"><b>${esc(it.name)} ${own ? `<span style="font-size:11px">보유 ×${own}</span>` : ''}</b><small>${esc(it.desc || '')}</small><div style="margin-top:3px">${ing}</div></div><button class="v100-mini ${can ? 'gold' : ''}" data-vcraft="${c.id}" ${can ? '' : 'disabled'}>제작</button></div>`;
      }).join('');
    } else {
      cards = D.SPRINKLER_ORDER.map(id => { const sp = D.SPRINKLERS[id]; const can = canPay(sp.ing); const own = s.inv[id] || 0; const ing = Object.keys(sp.ing).map(k => `<span style="display:inline-block;border-radius:8px;padding:0 5px;border:1px solid ${(s.inv[k]||0) >= sp.ing[k] ? '#7fa86a' : '#d06189'};background:${(s.inv[k]||0) >= sp.ing[k] ? '#e8f5d8' : '#fbe2da'};margin:1px;font-size:11px">${ITEMS[k].emoji}${ITEMS[k].name} ${s.inv[k]||0}/${sp.ing[k]}</span>`).join(' '); return `<div class="v100-card" style="align-items:flex-start;flex-wrap:wrap"><div class="vico">${SP.iconHtml(sp.icon, 40)}</div><div class="vt"><b>${esc(sp.name)} ${own ? `<span style="font-size:11px">보유 ×${own}</span>` : ''}</b><small>${esc(sp.desc)} · ${sp.cells}칸</small><div style="margin-top:3px">${ing}</div></div><button class="v100-mini ${can ? 'gold' : ''}" data-vcraft="${id}" ${can ? '' : 'disabled'}>제작</button></div>`; }).join('');
    }
    UI._open('craft', '🛠 제작 — 농장 설비 · 스프링클러', `${tabs}<div class="v100-note">🛠 만든 설비·가구는 <b>12칸 핫바에서 골라 바라보는 칸에 【행동】</b>으로 설치해요. 비료는 갈아 놓은 밭에, 수액 채취기는 나무에, 통발은 물타일에 설치! (가구 구매·집 증축은 빈센트 가구공방)</div><div class="v100-grid">${cards}</div><div class="v100-row"><button class="btn-parch" id="vcraft-build">🏗️ 농장 건설(축사·닭장·온실) 열기</button></div>`, {
      onMount() {
        document.querySelectorAll('[data-vct]').forEach(b => b.onclick = () => A.openCraft(b.dataset.vct));
        const bb = $('#vcraft-build'); if (bb) bb.onclick = () => openBuild();
        document.querySelectorAll('[data-vcraft]').forEach(b => b.onclick = () => {
          const id = b.dataset.vcraft; const ing = MACHINES[id] ? MACHINES[id].ing : (D.SPRINKLERS[id] ? D.SPRINKLERS[id].ing : (CRAFT_EXTRA.find(c => c.id === id) || {}).ing);
          if (!ing || !canPay(ing)) { toast('재료가 부족해요', 'bad'); return; }
          pay(ing); addItem(id, 1, true); G.xp('farm', 8); sfxFn('pop'); save(); G.buildHotbar();
          toast(`🛠 ${ITEMS[id].name} 제작 완료! 핫바 아이템 칸에 들어왔어요`, 'gold'); A.openCraft(craftTab);
        });
      }
    });
  };
  const _origCraft = UI.openCraft; UI.openCraft = function () { return A.openCraft(); };
  A.debug.open.craft = A.openCraft;

  /* ═══════════ 21. 초기화 ═══════════ */
  A.init = function () {
    try {
      const bar = document.querySelector('.hud-bar');
      if (bar && !document.getElementById('hud-stam')) { const d = document.createElement('div'); d.className = 'hud-chip'; d.id = 'hud-stam'; d.textContent = '⚡ 100'; bar.insertBefore(d, document.getElementById('btn-menu')); }
      buildIsland();
    } catch (e) { }
    const _dlg = UI.openDialogue; UI.openDialogue = function () { sfxFn('talk'); return _dlg.apply(UI, arguments); };
    startBgm();
  };
  setTimeout(() => { try { A.init(); } catch (e) { console.warn('[v100 init]', e); } }, 0);
  return A;
})();
