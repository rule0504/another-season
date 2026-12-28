/* ══════════ 《어나더 시즌》 data.js — items, crops, fish, recipes, skills, 44 villagers ══════════ */
window.AS_DATA = (function () {
  const ITEMS = {};
  function def(id, name, emoji, sell, cat, extra) { ITEMS[id] = Object.assign({ id, name, emoji, sell, cat }, extra || {}); }

  /* ── 작물 ── */
  const CROPS = {
    turnip:       { name: '순무',    emoji: '🥬', season: 0, days: 3, sell: 35,  seedPrice: 20, item: 'turnip',       seed: 'seed_turnip',       regrow: false },
    strawberry:   { name: '딸기',    emoji: '🍓', season: 0, days: 4, sell: 120, seedPrice: 100, item: 'strawberry',   seed: 'seed_strawberry',   regrow: true },
    potato:       { name: '감자',    emoji: '🥔', season: 0, days: 4, sell: 85,  seedPrice: 50, item: 'potato',       seed: 'seed_potato',       regrow: false },
    cabbage:      { name: '양배추',  emoji: '🥬', season: 0, days: 5, sell: 175, seedPrice: 80, item: 'cabbage',      seed: 'seed_cabbage',      regrow: false },
    tomato:       { name: '토마토',  emoji: '🍅', season: 1, days: 4, sell: 75,  seedPrice: 60, item: 'tomato',       seed: 'seed_tomato',       regrow: true },
    corn:         { name: '옥수수',  emoji: '🌽', season: 1, days: 5, sell: 140, seedPrice: 70, item: 'corn',         seed: 'seed_corn',         regrow: false },
    watermelon:   { name: '수박',    emoji: '🍉', season: 1, days: 6, sell: 250, seedPrice: 80, item: 'watermelon',   seed: 'seed_watermelon',   regrow: false },
    blueberry:    { name: '블루베리', emoji: '🫐', season: 1, days: 4, sell: 145, seedPrice: 90, item: 'blueberry',    seed: 'seed_blueberry',    regrow: true },
    pumpkin:      { name: '호박',    emoji: '🎃', season: 2, days: 5, sell: 320, seedPrice: 100, item: 'pumpkin',      seed: 'seed_pumpkin',      regrow: false },
    sweetpotato:  { name: '고구마',  emoji: '🍠', season: 2, days: 4, sell: 115, seedPrice: 55, item: 'sweetpotato',  seed: 'seed_sweetpotato',  regrow: false },
    grape:        { name: '포도',    emoji: '🍇', season: 2, days: 5, sell: 150, seedPrice: 80, item: 'grape',        seed: 'seed_grape',        regrow: true },
    eggplant:     { name: '가지',    emoji: '🍆', season: 2, days: 4, sell: 80,  seedPrice: 40, item: 'eggplant',     seed: 'seed_eggplant',     regrow: false },
    winterradish: { name: '겨울무',  emoji: '🥕', season: 3, days: 4, sell: 100, seedPrice: 45, item: 'winterradish', seed: 'seed_winterradish', regrow: false },
    spinach:      { name: '시금치',  emoji: '🌿', season: 3, days: 3, sell: 65,  seedPrice: 30, item: 'spinach',      seed: 'seed_spinach',      regrow: false },
    broccoli:     { name: '브로콜리', emoji: '🥦', season: 3, days: 5, sell: 160, seedPrice: 70, item: 'broccoli',     seed: 'seed_broccoli',     regrow: false },
  };
  for (const k in CROPS) {
    const c = CROPS[k];
    def(c.item, c.name, c.emoji, c.sell, 'crop');
    def(c.seed, c.name + ' 씨앗', '🌱', Math.max(5, Math.floor(c.seedPrice / 2)), 'seed', { crop: k });
  }
  /* ── 채집·재료 ── */
  def('herb', '야생 허브', '🌿', 25, 'forage', { desc: '향긋한 약초. 차와 요리에 쓰인다.' });
  def('flower', '들꽃', '🌼', 30, 'forage', { desc: '들판에 핀 작은 꽃.' });
  def('berry', '산딸기', '🍇', 35, 'forage', { desc: '새콤달콤한 산딸기.' });
  def('mushroom', '버섯', '🍄', 45, 'forage', { desc: '숲속의 향긋한 버섯.' });
  def('apple', '사과', '🍎', 55, 'forage', { desc: '과수원에서 딴 아삭한 사과.' });
  def('blossom', '벚꽃송이', '🌸', 65, 'forage', { desc: '봄바람에 떨어진 벚꽃잎 다발.' });
  def('honey', '꿀', '🍯', 100, 'forage', { desc: '과수원 벌통의 황금빛 꿀.' });
  def('lavender', '라벤더', '💜', 70, 'forage', { desc: '은은한 향의 보라색 꽃.' });
  def('wood', '통나무', '🪵', 2, 'material');
  def('branch', '나뭇가지', '🪵', 1, 'material');
  def('stone', '돌', '🪨', 2, 'mineral');
  def('weed', '잡초', '🌿', 1, 'material');
  def('cloth', '천', '🧶', 30, 'material');
  def('coffee_bean', '원두', '🫘', 30, 'material', { desc: '볶은 커피 원두.' });
  def('tea_leaf', '찻잎', '🍃', 25, 'material', { desc: '향긋한 찻잎.' });
  def('milk', '우유', '🥛', 125, 'material', { desc: '목장의 신선한 우유.' });
  def('egg', '달걀', '🥚', 50, 'material', { desc: '축사 닭장에서 갓 주운 달걀.' });   // v0.2.7 축사 실내 돌보기
  def('bread', '빵', '🍞', 80, 'food', { desc: '한스 베이커리의 갓 구운 빵.' });
  def('jam', '딸기잼', '🍶', 180, 'food');
  def('honeyapple', '꿀사과', '🍎', 200, 'food');
  def('pie', '수제 파이', '🥧', 280, 'food');
  def('grilled', '구운 생선', '🐟', 220, 'food');
  /* ── 광물·유물 ── */
  def('coal', '석탄', '⚫', 15, 'mineral');
  def('copper', '구리 광석', '🟠', 20, 'mineral');
  def('iron', '철 광석', '⚙️', 40, 'mineral');
  def('goldore', '금 광석', '🪙', 90, 'mineral');
  def('amethyst', '자수정', '💜', 250, 'mineral');
  def('starcrystal', '별빛 수정', '💎', 1200, 'mineral', { desc: '광산 깊은 곳에서만 빛나는 전설의 수정.' });
  def('fossil', '암모나이트 화석', '🐚', 450, 'artifact');
  def('oldcoin', '고대 동전', '🪙', 350, 'artifact');
  def('oldkey', '오래된 열쇠', '🗝️', 250, 'artifact');
  def('slimegel', '슬라임 젤', '🟢', 25, 'material');
  def('hardwood', '단단한 통나무', '🪵', 15, 'material', { desc: '고급 통나무에서만 나오는 단단한 목재.' });
  /* ── v0.2.8 나무 8종 벌목 드롭 · 나무 씨앗(심으면 묘목 → 나무로 자람) ── */
  def('sap', '수액', '🍯', 5, 'material', { desc: '나무를 베면 흘러나온 달콤한 수액. 재료로 팔거나 선물로.' });
  def('acorn', '도토리', '🌰', 18, 'seed', { tree: 'oak', desc: '흙에 심으면 참나무 묘목이 자라요.' });
  def('maple_key', '단풍 열매', '🍁', 22, 'seed', { tree: 'maple', desc: '심으면 단풍나무 묘목이 자라요.' });
  def('pinecone', '솔방울', '🌲', 20, 'seed', { tree: 'pine', desc: '심으면 소나무 묘목이 자라요.' });
  def('cherry_pit', '벚꽃 씨', '🌸', 30, 'seed', { tree: 'blossom', desc: '심으면 벚꽃나무 묘목이 자라요.' });
  def('coconut', '야자 열매', '🥥', 55, 'seed', { tree: 'palm', desc: '심으면 야자수 묘목이 자라요 (모래·흙 어디든).' });
  def('apple_seed', '사과 씨', '🍎', 28, 'seed', { tree: 'apple', desc: '심으면 사과나무 묘목이 자라요.' });
  def('peach_pit', '복숭아 씨', '🍑', 32, 'seed', { tree: 'peach', desc: '심으면 복숭아나무 묘목이 자라요.' });
  def('starseed', '별빛 씨앗', '✨', 180, 'seed', { tree: 'star', desc: '심으면 별빛 신목 묘목이 자라요 (며칠 걸려요).' });
  def('peach', '복숭아', '🍑', 80, 'forage', { desc: '복숭아나무에서 딴 달콤한 복숭아.' });
  /* ── v0.2.6 제작 스프링클러(상점 판매 X · 광석으로 직접 제작) ── */
  def('sprinkler_basic', '일반 스프링클러', '💦', 0, 'sprinkler', { desc: '밭에 설치하면 매일 아침 상하좌우 4칸에 물을 줘요.' });
  def('sprinkler_adv', '고급 스프링클러', '💦', 0, 'sprinkler', { desc: '밭에 설치하면 매일 아침 주변 3×3 8칸에 물을 줘요.' });
  def('sprinkler_star', '별빛 스프링클러', '💦', 0, 'sprinkler', { desc: '밭에 설치하면 매일 아침 주변 5×5 24칸에 물을 줘요.' });
  /* ── 물고기 ── */
  def('anchovy', '멸치', '🐟', 30, 'fish');
  def('mackerel', '고등어', '🐟', 55, 'fish');
  def('bream', '도미', '🐠', 90, 'fish');
  def('squid', '오징어', '🦑', 110, 'fish');
  def('salmon', '연어', '🐟', 140, 'fish');
  def('puffer', '복어', '🐡', 200, 'fish');
  def('starcarp', '별빛 잉어', '✨', 500, 'fish', { desc: '밤바다에서만 보이는 별빛 비늘의 잉어.' });
  def('cherrytrout', '벚꽃송어', '🌸', 750, 'fish', { desc: '봄이 오면 항구에 찾아오는 전설의 송어.' });
  def('boot', '낡은 장화', '🥾', 5, 'junk');
  def('seaweed', '물풀', '🌿', 3, 'junk');
  /* ── 요리·음료 (4계열) ── */
  def('strawberry_juice', '딸기 주스', '🥤', 120, 'drink');
  def('apple_juice', '사과 주스', '🧃', 120, 'drink');
  def('cherry_ade', '벚꽃 에이드', '🍹', 170, 'drink');
  def('honey_lemonade', '꿀 레모네이드', '🍋', 160, 'drink');
  def('grape_wine', '포도주', '🍷', 450, 'wine');
  def('cherry_wine', '벚꽃주', '🍶', 550, 'wine');
  def('apple_cider', '사과 사과주', '🍺', 380, 'wine');
  def('honey_wine', '꿀 와인', '🥂', 480, 'wine');
  def('herb_tea', '허브차', '🍵', 110, 'tea');
  def('lavender_tea', '라벤더 차', '🍵', 150, 'tea');
  def('black_tea', '홍차', '🫖', 130, 'tea');
  def('cherry_tea', '벚꽃차', '🌸', 150, 'tea');
  def('black_coffee', '블랙커피', '☕', 100, 'coffee');
  def('caramel_latte', '카라멜 라떼', '🥛', 160, 'coffee');
  def('vanilla_latte', '바닐라 라떼', '🍮', 160, 'coffee');
  def('cherry_latte', '벚꽃 라떼', '☕', 180, 'coffee');

  /* ── 낚시 어종 (가중치) ── */
  const FISH = [
    { id: 'anchovy',     w: 34, size: [8, 16] },
    { id: 'mackerel',    w: 26, size: [20, 40] },
    { id: 'bream',       w: 17, size: [25, 50] },
    { id: 'squid',       w: 10, size: [20, 45] },
    { id: 'salmon',      w: 7,  size: [50, 90] },
    { id: 'puffer',      w: 4,  size: [20, 40] },
    { id: 'starcarp',    w: 1.2, size: [40, 70], night: true },
    { id: 'cherrytrout', w: 0.6, size: [60, 110], spring: true },
  ];
  const JUNK = ['boot', 'seaweed'];

  /* ── 레시피: 음료 · 술 · 차 · 커피 ── */
  const RECIPES = [
    { id: 'strawberry_juice', cat: 'drink',  ing: { strawberry: 2, flower: 1 } },
    { id: 'apple_juice',      cat: 'drink',  ing: { apple: 2 } },
    { id: 'cherry_ade',       cat: 'drink',  ing: { blossom: 2, flower: 1, honey: 1 } },
    { id: 'honey_lemonade',   cat: 'drink',  ing: { honey: 1, berry: 2, flower: 1 } },
    { id: 'grape_wine',       cat: 'wine',   ing: { grape: 2, honey: 1 } },
    { id: 'cherry_wine',      cat: 'wine',   ing: { blossom: 3, honey: 1 } },
    { id: 'apple_cider',      cat: 'wine',   ing: { apple: 3, honey: 1 } },
    { id: 'honey_wine',       cat: 'wine',   ing: { honey: 2, flower: 2 } },
    { id: 'herb_tea',         cat: 'tea',    ing: { herb: 2 } },
    { id: 'lavender_tea',     cat: 'tea',    ing: { lavender: 1, herb: 1 } },
    { id: 'black_tea',        cat: 'tea',    ing: { tea_leaf: 2 } },
    { id: 'cherry_tea',       cat: 'tea',    ing: { blossom: 1, tea_leaf: 1 } },
    { id: 'black_coffee',     cat: 'coffee', ing: { coffee_bean: 2 } },
    { id: 'caramel_latte',    cat: 'coffee', ing: { coffee_bean: 1, milk: 1, honey: 1 } },
    { id: 'vanilla_latte',    cat: 'coffee', ing: { coffee_bean: 1, milk: 1, flower: 1 } },
    { id: 'cherry_latte',     cat: 'coffee', ing: { coffee_bean: 1, milk: 1, blossom: 1 } },
  ];
  const COOK_CATS = [
    { id: 'drink',  name: '음료',  emoji: '🥤' },
    { id: 'wine',   name: '술',    emoji: '🍷' },
    { id: 'tea',    name: '차',    emoji: '🍵' },
    { id: 'coffee', name: '커피',  emoji: '☕' },
  ];

  /* ── 도감 4대 분류 (세레나 도서관) ── */
  const CODEX = [
    { id: 'fish',    name: '물고기 도감', emoji: '🐟', items: ['anchovy', 'mackerel', 'bream', 'squid', 'salmon', 'puffer', 'starcarp', 'cherrytrout'] },
    { id: 'crop',    name: '농작물 도감', emoji: '🌱', items: Object.keys(CROPS).map(k => CROPS[k].item) },
    { id: 'mineral', name: '광물·유물 도감', emoji: '💎', items: ['stone', 'coal', 'copper', 'iron', 'goldore', 'amethyst', 'starcrystal', 'fossil', 'oldcoin', 'oldkey'] },
    { id: 'cook',    name: '요리·음료 도감', emoji: '🍳', items: RECIPES.map(r => r.id) },
  ];

  /* ── 6개 생활 숙련도 × 6 특전 = 36 ── */
  const SKILLS = [
    { id: 'farm', name: '농사·원예', emoji: '💧', perks: [
      { lv: 4,  id: 'farm4a',  emoji: '🧺', name: '수확량 +1',    desc: '작물 수확 시 +1개' },
      { lv: 4,  id: 'farm4b',  emoji: '🪙', name: '판매가 +20%',  desc: '작물 판매가 +20%' },
      { lv: 8,  id: 'farm8a',  emoji: '🌰', name: '씨앗 환급',    desc: '수확 시 30% 확률로 씨앗 회수' },
      { lv: 8,  id: 'farm8b',  emoji: '🌟', name: '고급 품질 2배', desc: '20% 확률로 2배 수확' },
      { lv: 12, id: 'farm12a', emoji: '🥕', name: '전설 거대 작물', desc: '5% 확률로 거대 작물(×5 가치)' },
      { lv: 12, id: 'farm12b', emoji: '👑', name: '대지의 대박',  desc: '모든 작물 가치 +40%' },
    ] },
    { id: 'ranch', name: '목축·채집', emoji: '🐑', perks: [
      { lv: 4,  id: 'ranch4a',  emoji: '🧺', name: '채집 2배',       desc: '채집물 2개 획득' },
      { lv: 4,  id: 'ranch4b',  emoji: '🪓', name: '벌목 통나무 +1', desc: '벌목 시 통나무 +1' },
      { lv: 8,  id: 'ranch8a',  emoji: '🍀', name: '희귀 채집 2배',  desc: '희귀 채집물 확률 2배' },
      { lv: 8,  id: 'ranch8b',  emoji: '💪', name: '벌목 달인',      desc: '벌목 타격 효과 2배' },
      { lv: 12, id: 'ranch12a', emoji: '🌳', name: '숲의 축복',      desc: '채집 시 씨앗 1개 추가' },
      { lv: 12, id: 'ranch12b', emoji: '🎁', name: '대자연의 선물',  desc: '하루 첫 채집 골드 +100' },
    ] },
    { id: 'mine', name: '채광·탐험', emoji: '⛏️', perks: [
      { lv: 4,  id: 'mine4a',  emoji: '💎', name: '광석 2배',       desc: '광석 2배 확률 25%' },
      { lv: 4,  id: 'mine4b',  emoji: '⛏️', name: '곡괭이 강화',    desc: '바위 타격 효과 2배' },
      { lv: 8,  id: 'mine8a',  emoji: '💠', name: '보석 발견 +25%', desc: '보석·금 광석 확률 증가' },
      { lv: 8,  id: 'mine8b',  emoji: '🏺', name: '유물 발견 +25%', desc: '유물·화석 확률 증가' },
      { lv: 12, id: 'mine12a', emoji: '✨', name: '별빛 수정 채굴', desc: '별빛 수정이 드롭된다' },
      { lv: 12, id: 'mine12b', emoji: '🪙', name: '광산의 심장',   desc: '광물 판매가 +30%' },
    ] },
    { id: 'fish', name: '낚시', emoji: '🎣', perks: [
      { lv: 4,  id: 'fish4a',  emoji: '⏱️', name: '입질 시간 증가',   desc: '낚시 타이밍 창이 넓어진다' },
      { lv: 4,  id: 'fish4b',  emoji: '🪙', name: '물고기 판매 +20%', desc: '물고기 판매가 +20%' },
      { lv: 8,  id: 'fish8a',  emoji: '🐠', name: '희귀 어종 2배',    desc: '희귀·전설 어종 확률 2배' },
      { lv: 8,  id: 'fish8b',  emoji: '🎣', name: '미끼 절약',        desc: '실패해도 곧바로 다시 던진다' },
      { lv: 12, id: 'fish12a', emoji: '🌟', name: '전설의 어부',      desc: '전설 어종 확률 2배' },
      { lv: 12, id: 'fish12b', emoji: '🌊', name: '바다의 축복',      desc: '30% 확률로 2마리 획득' },
    ] },
    { id: 'cook', name: '요리·양조', emoji: '🍳', perks: [
      { lv: 4,  id: 'cook4a',  emoji: '🍽️', name: '추가 산출 +1',    desc: '25% 확률로 1개 더 생산' },
      { lv: 4,  id: 'cook4b',  emoji: '🌿', name: '재료 절약',        desc: '30% 확률로 재료를 아낀다' },
      { lv: 8,  id: 'cook8a',  emoji: '⭐', name: '고급 품질 2배',   desc: '20% 확률로 2배 생산' },
      { lv: 8,  id: 'cook8b',  emoji: '⏳', name: '숙성 단축',        desc: '술 제조 시 숙성 보너스 +25%' },
      { lv: 12, id: 'cook12a', emoji: '🏅', name: '장인의 레시피',    desc: '요리·음료 판매가 +40%' },
      { lv: 12, id: 'cook12b', emoji: '😋', name: '미식가의 찬사',    desc: '요리 선물 호감도 2배' },
    ] },
    { id: 'combat', name: '전투·던전', emoji: '⚔️', perks: [
      { lv: 4,  id: 'combat4a', emoji: '⚔️', name: '공격력 +20%',    desc: '적에게 주는 피해 +20%' },
      { lv: 4,  id: 'combat4b', emoji: '❤️', name: '체력 +20',       desc: '최대 체력 +20' },
      { lv: 8,  id: 'combat8a', emoji: '💥', name: '치명타 +15%',    desc: '15% 확률로 치명타' },
      { lv: 8,  id: 'combat8b', emoji: '🪙', name: '골드 획득 +25%', desc: '전투 골드 +25%' },
      { lv: 12, id: 'combat12a', emoji: '🔥', name: '불굴의 의지',   desc: '쓰러져도 하루 한 번 부활' },
      { lv: 12, id: 'combat12b', emoji: '👹', name: '던전 지배자',   desc: '보스·정예 피해 +30%' },
    ] },
  ];
  const XP_NEED = lv => 50 * lv; // Lv.1→12 총 3,300 XP

  /* ── 분기별 4대 축제 ── */
  const SEASONS = [
    { name: '봄', emoji: '🌸', tint: '#9ccf7a' },
    { name: '여름', emoji: '🌻', tint: '#7fbf62' },
    { name: '가을', emoji: '🍂', tint: '#d8a85c' },
    { name: '겨울', emoji: '❄️', tint: '#b9cfd8' },
  ];
  const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];
  const FESTIVALS = [
    { season: 0, day: 13, name: '벚꽃 축제', emoji: '🌸', desc: '광장에 벚꽃이 흐드러지게 핀다. 온 마을이 꽃잎 아래에서 차를 나눈다.' },
    { season: 1, day: 19, name: '불꽃놀이 축제', emoji: '🎆', desc: '항구 밤하늘에 불꽃이 터진다. 바닷바람과 함께 여름이 절정에 이른다.' },
    { season: 2, day: 20, name: '수확 감사제', emoji: '🍂', desc: '한 해의 수확에 감사하는 날. 광장에 햇곡식과 과일이 가득하다.' },
    { season: 3, day: 25, name: '별빛 축제', emoji: '✨', desc: '별빛 언덕에서 쏟아지는 별을 보며 소원을 빈다.' },
  ];

  /* ── 벚꽃 성소 복원 번들 ── */
  const BUNDLES = [
    { id: 'spring', name: '봄의 샘', emoji: '🌷', desc: '얼었던 샘터에 봄기운을 되돌린다.', need: { turnip: 2, strawberry: 2, flower: 3, blossom: 2 }, reward: 500, rewardItem: 'honey' },
    { id: 'star',   name: '별빛 제단', emoji: '✨', desc: '제단에 별의 조각들을 바친다.', need: { copper: 3, iron: 2, starcrystal: 1, herb: 2 }, reward: 800, rewardItem: 'amethyst' },
    { id: 'harbor', name: '항구의 등대', emoji: '🗼', desc: '등대에 바다의 선물을 바친다.', need: { bream: 1, salmon: 1, squid: 1, wood: 3 }, reward: 700, rewardItem: 'fossil' },
    { id: 'feast',  name: '풍요의 창고', emoji: '🎁', desc: '창고에 마을의 정성을 채운다.', need: { bread: 2, herb_tea: 1, black_coffee: 1, honey: 2 }, reward: 900, rewardItem: 'starcarp' },
  ];

  /* ── 상점 ── */
  const SHOP_TABS = [
    { id: 'seed', name: '🌱 씨앗' },
    { id: 'food', name: '🍞 먹거리' },
    { id: 'tool', name: '🛠 도구·재료' },
    { id: 'forge', name: '🔨 도구 강화' },
    { id: 'sword', name: '⚔️ 무기' },
  ];
  /* v0.2.6 — 상점에서 도구 강화를 5단계(대장간)로 일원화. 낚싯대 개량만 잡화점에 남는다. */
  const UPGRADES = {
    up_rod: { id: 'up_rod', name: '낚싯대 개량', emoji: '🎣', price: 2500, desc: '낚시 타이밍 창이 넓어진다' },
  };
  const SHOPS = {
    general: { id: 'general', name: '마사 잡화점', emoji: '🛍️', tabs: ['seed', 'tool', 'sword'],
      food: [], tool: ['up_rod', 'wood', 'stone', 'cloth'], sword: ['sling'] },
    bakery:  { id: 'bakery', name: '한스 베이커리', emoji: '🍞', tabs: ['food'],
      food: ['bread', 'pie', 'jam', 'honeyapple', 'milk', 'honey', 'coffee_bean', 'tea_leaf', 'lavender', 'black_tea', 'herb_tea'] },
    smith:   { id: 'smith', name: '브리아나 대장간', emoji: '⚒️', tabs: ['forge', 'tool'],
      tool: ['copper', 'iron', 'coal'] },
    guild:   { id: 'guild', name: '헌터 길드', emoji: '⚔️', tabs: ['sword'],
      sword: ['wood_sword', 'steel_sword', 'flint_dagger', 'oak_club', 'shortbow'] },
    teahouse: { id: 'teahouse', name: '이사벨 티하우스', emoji: '🫖', tabs: ['food'],
      food: ['herb_tea', 'lavender_tea', 'black_tea', 'cherry_tea', 'black_coffee', 'caramel_latte', 'vanilla_latte', 'cherry_latte', 'cherry_ade'] },
    flower:  { id: 'flower', name: '로즈의 꽃집', emoji: '💐', tabs: ['food'],
      food: ['flower', 'lavender', 'blossom', 'herb', 'honey'] },
  };

  /* ── v0.2.6: 대장간 5단계 도구 강화 (괭이·물뿌리개·도끼·곡괭이 4종 · 검 제외) ──
     0: 기본 → 1: 구리 → 2: 철 → 3: 금 → 4: 별빛 (벚꽃 장식 없는 깔끔한 별빛 티어) */
  const TIER_NAMES = ['기본', '구리', '철', '금', '별빛'];
  const TIERABLE = ['hoe', 'water', 'axe', 'pick'];
  const TIER_PRICE = {
    hoe:   [0, 500, 1400, 3500, 9000],
    water: [0, 450, 1300, 3200, 8500],
    axe:   [0, 550, 1500, 3800, 9500],
    pick:  [0, 600, 1600, 4000, 10000],
  };
  const TIER_DESC = {
    hoe:   ['1칸 갈기', '1×3 갈기', '1×5 갈기', '3×3 갈기', '3×6 갈기'],
    water: ['물통 20 · 1칸', '물통 35 · 1×3', '물통 50 · 1×5', '물통 70 · 3×3', '물통 100 · 3×6'],
    axe:   ['나무 4타', '나무 3타', '나무 2타 · 별빛 신목 해금', '나무 1타 · 별빛 신목 해금', '나무 1타 · 별빛 신목 해금'],
    pick:  ['바위 4타', '바위 3타', '바위 2타 · 고급 광맥 해금', '바위 1타 · 고급 광맥 해금', '바위 1타 · 별빛 광맥 해금'],
  };
  /* v1.1.4 — 대장간 도구 강화 티어별 광물 재료 소모 (1구리 copper_bar×3 · 2칠 iron_bar×3 · 3금 gold_bar×3 · 4별빛 starcrystal×2) */
  const TIER_MATS = [null, { copper_bar: 3 }, { iron_bar: 3 }, { gold_bar: 3 }, { starcrystal: 2 }];
  const WATER_CAP = [20, 35, 50, 70, 100];   // 물뿌리개 티어별 물통 용량
  const PICK_HITS = [4, 3, 2, 1, 1];        // 곡괭이 티어별 바위 타격 횟수
  const AXE_HITS = [4, 3, 2, 1, 1];         // 도끼 티어별 통나무 타격 횟수
  /* 괭이·물뿌리개 범위: 티어 0=1칸 · 1=1×3 · 2=1×5 · 3=3×3 · 4=3×6 */
  const AREA_TIERS = [1, 2, 3, 4, 5];

  /* ── v1.1.4: 무기 4계열 × 5등급 = 20종 (직검 · 단검 · 둔기 · 원거리) ──
     공격 간격 cd(초) · 치명타 crit(0~1) · 기절 stun(초) · 넉백 knock(px) · 관통 pierce(명) · range(px) */
  const WEAPON_TIERS = [
    { id: 0, key: 'common',   name: '일반', emoji: '⚪', color: '#66727e', bg: '#e8ebee', ring: '#9da8b3', glow: 'rgba(160,170,180,.35)' },
    { id: 1, key: 'uncommon', name: '고급', emoji: '🔵', color: '#1f62c4', bg: '#dbe9fb', ring: '#5f97e8', glow: 'rgba(70,130,230,.35)' },
    { id: 2, key: 'rare',     name: '희귀', emoji: '🟡', color: '#a47000', bg: '#fbf0c6', ring: '#e2b53e', glow: 'rgba(230,180,60,.40)' },
    { id: 3, key: 'epic',     name: '영웅', emoji: '🟣', color: '#7a36bb', bg: '#eee0fb', ring: '#b07fe8', glow: 'rgba(150,90,220,.40)' },
    { id: 4, key: 'legend',   name: '전설', emoji: '🌟', color: '#b8540c', bg: '#ffe6ba', ring: '#f0a23c', glow: 'rgba(240,160,60,.45)' },
  ];
  const WEAPON_FAMILIES = {
    sword:  { id: 'sword',  name: '직검',   trait: '균형',          desc: '균형 잡힌 근접 베기' },
    dagger: { id: 'dagger', name: '단검',   trait: '공속 2배·치명', desc: '공격 속도 2배 · 높은 치명타 확률' },
    hammer: { id: 'hammer', name: '둔기',   trait: '강타·기절',     desc: '강타 · 넉백 · 기절' },
    ranged: { id: 'ranged', name: '원거리', trait: '안전 사격',     desc: '멀리서 안전하게 사격' },
  };
  const SWORDS = {
    /* ── ① 직검 (균형) ── */
    wood_sword:  { id: 'wood_sword',  name: '나무 검',         family: 'sword',  tier: 0, dmg: 3,  cd: 0.28, range: 78,  price: 1500, from: '헌터 길드 상점 (1,500 G)' },
    steel_sword: { id: 'steel_sword', name: '강철 사냥검',     family: 'sword',  tier: 1, dmg: 6,  cd: 0.28, range: 80,  price: 4000, from: '헌터 길드 상점 (4,000 G) · 광산 1~10층', drop: 'mine1' },
    gold_sword:  { id: 'gold_sword',  name: '황금 기사검',     family: 'sword',  tier: 2, dmg: 11, cd: 0.28, range: 82,  price: 0,    from: '광산 10~20층 보스·보물상자', drop: 'mine2' },
    ruby_sword:  { id: 'ruby_sword',  name: '진홍 루비 세이버', family: 'sword',  tier: 3, dmg: 18, cd: 0.28, range: 84,  price: 0,    from: '무한 유적 20~60층 보물상자·드롭', drop: 'ruins3' },
    star_sword:  { id: 'star_sword',  name: '별빛 대검',       family: 'sword',  tier: 4, dmg: 28, cd: 0.28, range: 88,  price: 0,    from: '무한 유적 60~100층 보스·비밀 상자', drop: 'ruins4' },
    /* ── ② 단검 (공속 2배 · 치명) ── */
    flint_dagger:    { id: 'flint_dagger',    name: '부싯돌 단검',     family: 'dagger', tier: 0, dmg: 2,  crit: 0.20, cd: 0.14, range: 68, price: 1200, from: '헌터 길드 상점 (1,200 G)' },
    iron_dagger:     { id: 'iron_dagger',     name: '철 암살 단검',    family: 'dagger', tier: 1, dmg: 4,  crit: 0.25, cd: 0.14, range: 70, price: 0,    from: '광산 1~10층 드롭·보물상자', drop: 'mine1' },
    emerald_dagger:  { id: 'emerald_dagger',  name: '에메랄드 단검',   family: 'dagger', tier: 2, dmg: 7,  crit: 0.30, cd: 0.14, range: 70, price: 0,    from: '광산 10~20층 보스·보물상자', drop: 'mine2' },
    amethyst_dagger: { id: 'amethyst_dagger', name: '자수정 단검',     family: 'dagger', tier: 3, dmg: 12, crit: 0.35, cd: 0.14, range: 72, price: 0,    from: '무한 유적 20~60층 보물상자·드롭', drop: 'ruins3' },
    star_dagger:     { id: 'star_dagger',     name: '천상 별빛 크리스', family: 'dagger', tier: 4, dmg: 19, crit: 0.45, cd: 0.14, range: 74, price: 0,    from: '무한 유적 60~100층 보스·비밀 상자', drop: 'ruins4' },
    /* ── ③ 둔기·망치 (넉백 · 기절) ── */
    oak_club:      { id: 'oak_club',      name: '참나무 몽둥이',   family: 'hammer', tier: 0, dmg: 4,  stun: 0.6, knock: 26, cd: 0.46, range: 78, price: 1400, from: '헌터 길드 상점 (1,400 G)' },
    iron_hammer:   { id: 'iron_hammer',   name: '대장간 망치',     family: 'hammer', tier: 1, dmg: 8,  stun: 0.8, knock: 34, cd: 0.46, range: 80, price: 0,    from: '광산 1~10층 드롭·보물상자', drop: 'mine1' },
    gold_maul:     { id: 'gold_maul',     name: '황금 전쟁망치',   family: 'hammer', tier: 2, dmg: 15, stun: 1.0, knock: 44, cd: 0.45, range: 82, price: 0,    from: '광산 10~20층 보스·보물상자', drop: 'mine2' },
    obsidian_mace: { id: 'obsidian_mace', name: '흑요석 철퇴',     family: 'hammer', tier: 3, dmg: 24, stun: 1.2, knock: 54, cd: 0.44, range: 84, price: 0,    from: '무한 유적 20~60층 보물상자·드롭', drop: 'ruins3' },
    star_hammer:   { id: 'star_hammer',   name: '은하 별빛 해머',   family: 'hammer', tier: 4, dmg: 38, stun: 1.5, knock: 66, cd: 0.43, range: 88, price: 0,    from: '무한 유적 60~100층 보스·비밀 상자', drop: 'ruins4' },
    /* ── ④ 원거리 (새총 · 활 · 석궁) ── */
    sling:        { id: 'sling',        name: '나무 새총',       family: 'ranged', tier: 0, dmg: 2,  cd: 0.36, range: 250, ammo: true, proj: 'stone',  price: 800,  from: '마사 잡화점 (800 G)' },
    shortbow:     { id: 'shortbow',     name: '사냥꾼 단궁',     family: 'ranged', tier: 1, dmg: 5,  cd: 0.32, range: 280, proj: 'arrow',  price: 3500, from: '헌터 길드 상점 (3,500 G) · 광산 1~10층', drop: 'mine1' },
    elven_bow:    { id: 'elven_bow',    name: '엘프 곡궁',       family: 'ranged', tier: 2, dmg: 9,  cd: 0.18, range: 300, proj: 'arrow',  price: 0,    from: '광산 10~20층 보스·보물상자', drop: 'mine2' },
    crimson_xbow: { id: 'crimson_xbow', name: '진홍 석궁',       family: 'ranged', tier: 3, dmg: 16, cd: 0.40, range: 320, proj: 'bolt', pierce: 2, price: 0, from: '무한 유적 20~60층 보물상자·드롭', drop: 'ruins3' },
    star_bow:     { id: 'star_bow',     name: '성좌 별빛 활',   family: 'ranged', tier: 4, dmg: 25, cd: 0.28, range: 340, proj: 'bolt', pierce: 2, price: 0, from: '무한 유적 60~100층 보스·비밀 상자', drop: 'ruins4' },
  };
  for (const k in SWORDS) {
    const w = SWORDS[k]; const tl = WEAPON_TIERS[w.tier];
    let parts = [`피해 ${w.dmg}`];
    if (w.crit) parts.push(`치명타 ${Math.round(w.crit * 100)}%`);
    if (w.stun) parts.push(`기절 ${w.stun}초 · 넉백`);
    if (w.ammo) parts.push('탄환: 돌·광석');
    if (w.pierce) parts.push(`관통 ${w.pierce}`);
    if (w.family === 'dagger') parts.push('공격 속도 2배');
    if (w.family === 'ranged' && !w.ammo) parts.push('화살 무제한');
    if (w.family === 'ranged') parts.push(`사거리 ${w.range}`);
    w.desc = parts.join(' · ');
    w.tierName = tl.name; w.tierEmoji = tl.emoji; w.tierColor = tl.color; w.tierBg = tl.bg; w.tierRing = tl.ring;
    w.familyName = WEAPON_FAMILIES[w.family].name;
  }
  const SWORD_ORDER = ['wood_sword', 'steel_sword', 'gold_sword', 'ruby_sword', 'star_sword',
    'flint_dagger', 'iron_dagger', 'emerald_dagger', 'amethyst_dagger', 'star_dagger',
    'oak_club', 'iron_hammer', 'gold_maul', 'obsidian_mace', 'star_hammer',
    'sling', 'shortbow', 'elven_bow', 'crimson_xbow', 'star_bow'];
  const WEAPON_BY_TIER = WEAPON_TIERS.map(t => SWORD_ORDER.filter(id => SWORDS[id].tier === t.id));
  /* 층·보물상자 무기 등급: 광산 1~10층=1(고급) · 10~20층 보스=2(희귀) · 유적 20~60층=3(영웅) · 유적 60~100층=4(전설) */
  function weaponTierForFloor(kind, n) {
    if (kind === 'mine') return n <= 9 ? 1 : 2;
    if (n >= 60) return 4;
    return n >= 10 ? 3 : 2;
  }

  /* ── v0.2.6: 스프링클러 3종 직접 제작 (상점 판매 X) ── */
  const SPRINKLERS = {
    sprinkler_basic: { id: 'sprinkler_basic', name: '일반 스프링클러', icon: 'spr_basic', ing: { copper: 1, iron: 1 },       range: 'cross', cells: 4,  desc: '상하좌우 십자 4칸에 물주기' },
    sprinkler_adv:   { id: 'sprinkler_adv',   name: '고급 스프링클러', icon: 'spr_adv',   ing: { iron: 1, goldore: 1 },      range: 'ring3', cells: 8,  desc: '주변 3×3 8칸에 물주기' },
    sprinkler_star:  { id: 'sprinkler_star',  name: '별빛 스프링클러', icon: 'spr_star',  ing: { goldore: 1, starcrystal: 1 }, range: 'ring5', cells: 24, desc: '주변 5×5 24칸에 물주기' },
  };
  const SPRINKLER_ORDER = ['sprinkler_basic', 'sprinkler_adv', 'sprinkler_star'];

  /* ── v0.2.6: 계절 30일 전환 (1년 120일) ── */
  const DAYS_PER_SEASON = 30;
  const YEAR_DAYS = 120;
  // buy prices for shop food items
  /* v1.1.3 — 스타듀밸리 기준 전체 물가 개편 (상점 구매가) */
  const BUY = { bread: 250, pie: 650, jam: 400, honeyapple: 450, milk: 200, honey: 300, coffee_bean: 120, tea_leaf: 100, lavender: 150,
    black_tea: 420, herb_tea: 380, lavender_tea: 480, cherry_tea: 500, black_coffee: 350, caramel_latte: 550, vanilla_latte: 550,
    cherry_latte: 620, cherry_ade: 600, flower: 70, blossom: 130, herb: 60, wood: 100, stone: 50, cloth: 180, copper: 150, iron: 300, coal: 80 };
  function buyPrice(id) {
    if (UPGRADES[id]) return UPGRADES[id].price;
    if (BUY[id]) return BUY[id];
    const it = ITEMS[id];
    return it ? Math.max(10, Math.round(it.sell * 1.5)) : 10;
  }

  /* ── 44명 주민 ── */
  // cat: 'b' 결혼 가능 남성, 'g' 결혼 가능 여성, 'n' 비혼
  // s: [오전, 오후, 저녁] [zone, spot] · alt: {rain, mon..sun, + slot index(0~2)}
  const RAW = [
    ['noah', '노아', 'Noah', '목수', 'b', 'orchard', [0, 12],
      [['orchard', 'barn_front'], ['square', 'plaza_e'], ['hill', 'observatory_front']], { rain: ['orchard', 'barn_front'], wed1: ['hill', 'lookout'] },
      ['헛간 지붕을 새로 올리고 있어요. 손끝이 따뜻해야 목재도 잘 붙는 법이거든요.', '밤이 되면 별을 세곤 해요. 목수가 별을 세다니 웃기죠? 하지만 별자리도 하나의 설계도니까요.'],
      ['starcarp', 'black_coffee'], ['wood', 'apple', 'herb_tea'], ['weed', 'slimegel']],
    ['julian', '줄리안', 'Julian', '와이너리·포도원 후계자', 'b', 'hill', [2, 10],
      [['hill', 'brewery_front'], ['orchard', 'orchard'], ['square', 'fountain']], { rain: ['hill', 'brewery_front'], fri2: ['harbor', 'shore'] },
      ['올해 포도는 햇살을 듬뿍 받아 당도가 기가 막혀요. 한 통 숙성해 볼까 해요.', '잘 익은 포도 한 알을 고르는 건 사람 마음을 고르는 것과 비슷하다던데… 그렇게 어렵진 않더라고요.'],
      ['grape_wine', 'grape'], ['grape', 'apple', 'herb'], ['weed', 'boot']],
    ['liam', '리암', 'Liam', '청년 어부', 'b', 'harbor', [1, 18],
      [['harbor', 'shore'], ['harbor', 'pier_mid'], ['harbor', 'fishshop_front']], { rain: ['harbor', 'pier_end'], wed1: ['harbor', 'beach_east'] },
      ['오늘 물결이 좋아요. 이 정도면 한 바구니 가득 잡을 수 있겠는데요?', '할아버지가 가르쳐 준 비법이 있어요. 바다는 서두르지 않는 사람에게 답한다고요.'],
      ['cherrytrout', 'grilled'], ['bream', 'salmon', 'mackerel'], ['weed', 'boot']],
    ['oliver', '올리버', 'Oliver', '식물학자', 'b', 'orchard', [0, 20],
      [['orchard', 'greenhouse'], ['orchard', 'meadow'], ['square', 'library_front']], { rain: ['orchard', 'greenhouse'] },
      ['온실의 새싹 하나하나가 오늘도 조금씩 자랐어요. 그 작은 변화를 보는 게 제 하루의 보람이죠.', '혹시 희귀한 꽃씨나 허브를 보시면 꼭 저에게 들려 주세요. 연구에 큰 도움이 될 거예요.'],
      ['herb_tea', 'lavender'], ['herb', 'flower', 'lavender_tea'], ['weed', 'slimegel']],
    ['theodore', '테오도어', 'Theodore', '마을 의사', 'b', 'shops', [3, 8],
      [['square', 'fountain'], ['shops', 'street'], ['square', 'bench']], { rain: ['shops', 'street'] },
      ['걷는 것만큼 좋은 약은 없어요. 오늘은 어디까지 걸어 보실래요?', '따뜻한 차 한 잔이면 하루의 피로가 절반쯤은 사라진답니다.'],
      ['black_coffee', 'herb_tea'], ['bread', 'lavender_tea', 'apple'], ['slimegel', 'boot']],
    ['gabriel', '가브리엘', 'Gabriel', '산림감시원', 'b', 'hill', [2, 22],
      [['hill', 'hillside'], ['orchard', 'orchard'], ['hill', 'lookout']], { rain: ['hill', 'hut_front'], thu0: ['hill', 'mine_mouth'] },
      ['숲길을 매일 걷다 보면 나무들이 저마다 다른 인사를 건네요. 오늘은 바람 냄새가 좋네요.', '산에 들어갈 땐 항상 조심하세요. 필요하면 제가 함께 걸어 드릴게요.'],
      ['grilled', 'wood'], ['mushroom', 'herb', 'apple'], ['slimegel', 'weed']],
    ['felix', '펠릭스', 'Felix', '보석세공사', 'b', 'hill', [3, 14],
      [['hill', 'mine_inside'], ['shops', 'street'], ['square', 'fountain']], { rain: ['hill', 'mine_inside'] },
      ['원석은 보석이 되기 전까지는 그냥 돌이에요. 사람도 그렇죠. 조금만 다듬어 주면 빛이 나니까요.', '오늘 광산에서 뭔가 반짝이는 걸 봤어요. 아마 좋은 원석일지도 몰라요.'],
      ['amethyst', 'starcrystal'], ['goldore', 'copper', 'iron'], ['weed', 'slimegel']],
    ['rowan', '로완', 'Rowan', '바이올리니스트', 'b', 'square', [1, 6],
      [['square', 'sakura'], ['harbor', 'shore'], ['square', 'fountain']], { rain: ['square', 'hall_front'], fri1: ['harbor', 'pier_end'] },
      ['벚꽃이 흩날리는 걸 보면 저절로 멜로디가 떠올라요. 들어 보실래요?', '바이올린 줄은 계절이 바뀌면 소리가 달라져요. 봄엔 유난히 맑게 울린답니다.'],
      ['cherry_wine', 'blossom'], ['flower', 'cherry_tea', 'apple'], ['weed', 'boot']],
    ['daniel', '다니엘', 'Daniel', '유쾌한 도예가', 'b', 'shops', [2, 4],
      [['shops', 'stall'], ['harbor', 'beach_east'], ['square', 'plaza_e']], { rain: ['shops', 'street'] },
      ['흙을 만지고 있으면 마음이 스르르 풀려요. 한 번 해 보실래요? 옷은 더러워질 수 있어요!', '오늘 물레에서 그릇 하나가 예쁘게 나왔어요. 이 정도면 장인 냄새가 나죠?'],
      ['flower', 'pie'], ['milk', 'bread', 'apple'], ['coal', 'slimegel']],
    ['chloe', '클로에', 'Chloe', '파티시에', 'g', 'shops', [0, 8],
      [['shops', 'bakery'], ['orchard', 'creek'], ['farm', 'yard']], { rain: ['shops', 'bakery'], wed1: ['square', 'bench'] },
      ['갓 구운 타르트 냄새가 막 퍼지기 시작했어요! 하나 드실래요?', '딸기와 버터의 비율… 저는 아직도 매일 조금씩 바꿔 보고 있답니다.'],
      ['strawberry', 'pie'], ['jam', 'milk', 'bread', 'honey'], ['weed', 'boot']],
    ['serena', '세레나', 'Serena', '고고학자·사서', 'g', 'square', [2, 16],
      [['square', 'library_front'], ['square', 'sanctuary'], ['square', 'library_front']], { rain: ['square', 'library_front'], thu1: ['square', 'sakura'] },
      ['도서관에 오신 걸 환영해요. 오늘은 벚꽃 해안 계곡의 옛 기록을 정리하고 있었어요.', '성소의 비석에는 아직 읽지 못한 문장이 남아 있어요. 번들이 모두 복원되면 무엇이 적혀 있을까요?'],
      ['oldcoin', 'fossil'], ['oldkey', 'black_tea', 'amethyst'], ['weed', 'slimegel']],
    ['lily', '릴리', 'Lily', '마을 우체부', 'g', 'harbor', [1, 10],
      [['harbor', 'harbor_mouth'], ['square', 'hall_front'], ['shops', 'street']], { rain: ['square', 'hall_front'] },
      ['편지가 마음을 실어 나르는 거라면, 저는 매일 행복을 배달하는 셈이죠!', '오늘은 유난히 편지가 많았어요. 모두에게 좋은 소식이었으면 좋겠네요.'],
      ['flower', 'cherry_tea'], ['blossom', 'bread', 'berry'], ['slimegel', 'boot']],
    ['vivian', '비비안', 'Vivian', '양봉·과수원', 'g', 'orchard', [0, 26],
      [['orchard', 'beehive'], ['orchard', 'orchard'], ['orchard', 'meadow']], { rain: ['orchard', 'greenhouse'], wed1: ['shops', 'flower'] },
      ['벌들은 오늘도 부지런해요. 꿀 향기가 이렇게 좋은 날엔 하루가 다 포근해져요.', '사과꽃이 피면 벌통 곁이 세상에서 제일 예쁜 자리가 된답니다.'],
      ['honey', 'honeyapple'], ['apple', 'flower', 'berry'], ['weed', 'coal']],
    ['aria', '아리아', 'Aria', '수채화 화가', 'g', 'square', [1, 24],
      [['square', 'sakura'], ['harbor', 'beach_east'], ['hill', 'lookout']], { rain: ['square', 'hall_front'] },
      ['오늘 빛은 유난히 부드러워요. 이 색을 팔레트에 담아 두고 싶을 정도예요.', '풍경을 그리다 보면 사람이 먼저 눈에 들어와요. 지금 이 순간의 당신도 참 예쁜 색이에요.'],
      ['flower', 'blossom'], ['lavender', 'cherry_ade', 'blueberry'], ['coal', 'slimegel']],
    ['camilla', '카밀라', 'Camilla', '양조장 주인', 'g', 'hill', [2, 2],
      [['hill', 'brewery_front'], ['hill', 'brewery_front'], ['square', 'fountain']], { rain: ['hill', 'brewery_front'], fri1: ['orchard', 'orchard'] },
      ['양조장 문을 열면 온통 누룩 향이에요. 오늘은 새 술을 시음해 볼까 해요.', '좋은 술은 기다림이 만든다고 하잖아요. 저는 기다리는 시간도 꽤 좋아해요.'],
      ['grape_wine', 'honey_wine'], ['grape', 'honey', 'apple_cider'], ['weed', 'boot']],
    ['celeste', '셀레스테', 'Celeste', '천문학자', 'g', 'hill', [3, 22],
      [['hill', 'observatory_front'], ['square', 'library_front'], ['hill', 'observatory_front']], { rain: ['square', 'library_front'], sat2: ['hill', 'lookout'] },
      ['밤하늘의 별자리는 계절마다 자리를 바꿔요. 오늘 밤엔 유난히 밝은 별이 하나 보여요.', '혹시 밤에 별빛 언덕에 와 보셨어요? 쏟아지는 별을 보면 말을 잃게 된답니다.'],
      ['starcarp', 'starcrystal'], ['amethyst', 'black_coffee', 'blossom'], ['coal', 'slimegel']],
    ['mia', '미아', 'Mia', '피아니스트', 'g', 'square', [1, 28],
      [['square', 'sakura'], ['shops', 'teahouse'], ['square', 'hall_front']], { rain: ['shops', 'teahouse'] },
      ['피아노 건반을 누르면 벚꽃 잎이 하나씩 떨어지는 소리가 나는 것 같아요.', '오늘은 새 곡을 연습하고 있어요. 마음이 편안해지는 멜로디예요.'],
      ['cherry_tea', 'blossom'], ['black_tea', 'pie', 'flower'], ['weed', 'boot']],
    ['isabel', '이사벨', 'Isabel', '허브 티하우스·조향사', 'g', 'shops', [0, 16],
      [['shops', 'teahouse'], ['shops', 'teahouse'], ['shops', 'teahouse']], { rain: ['shops', 'teahouse'], wed1: ['orchard', 'greenhouse'] },
      ['티하우스에 오신 걸 환영해요. 오늘의 추천은 라벤더 블렌드예요.', '허브 향은 마음을 차분하게 해 주죠. 차 한 잔 드시고 가실래요?'],
      ['lavender_tea', 'lavender'], ['herb', 'herb_tea', 'black_tea'], ['coal', 'weed']],
    ['arthur', '아더', 'Arthur', '이장', 'n', 'square', [0, 2],
      [['square', 'hall_front'], ['square', 'fountain'], ['square', 'bench']], { rain: ['square', 'hall_front'], sun1: ['square', 'bench'] },
      ['회중시계를 보니 벌써 이만큼 시간이 흘렀군요. 마을의 계절도 그만큼 깊어지고 있겠지요.', '젊은이가 마을에 와 주어서 참 다행입니다. 무슨 일이든 이장에게 말씀해 주세요.'],
      ['black_tea', 'oldkey'], ['pie', 'flower'], ['weed', 'slimegel']],
    ['brianna', '브리아나', 'Brianna', '대장장이', 'n', 'shops', [1, 12],
      [['shops', 'smith'], ['shops', 'smith'], ['shops', 'smith']], { rain: ['shops', 'smith'], fri1: ['square', 'market'] },
      ['용광로 앞에 서면 얼굴이 뜨뜻해져요. 도구 손질이 필요하면 언제든 오세요!', '곡괭이 날이 무뎌지면 돌이 잘 안 깨져요. 한 번 맡겨 보실래요?'],
      ['iron', 'goldore'], ['copper', 'coal', 'amethyst'], ['weed', 'boot']],
    ['peter', '피터', 'Peter', '어부 선장', 'n', 'harbor', [3, 18],
      [['harbor', 'fishshop_front'], ['harbor', 'pier_end'], ['harbor', 'inn_front']], { rain: ['harbor', 'pier_end'], sun0: ['harbor', 'lighthouse_front'] },
      ['허허, 오늘 바람이 참 좋구먼! 저 멀리 안개 너머에 미개척 섬이 보인다네.', '전설의 물고기란 말야, 욕심을 버린 사람의 낚싯줄에만 걸린다는 말이 있어.'],
      ['salmon', 'cherrytrout'], ['squid', 'bream', 'grilled'], ['weed', 'slimegel']],
    ['hans', '한스', 'Hans', '빵집 할아버지', 'n', 'shops', [2, 26],
      [['shops', 'bakery'], ['shops', 'bakery'], ['square', 'fountain']], { rain: ['shops', 'bakery'], wed: ['harbor', 'shore'] },
      ['아침마다 오븐에서 빵 굽는 냄새가 퍼지면 마을이 눈을 뜨는 거야.', '따뜻한 빵 한 덩이엔 사람 마음을 부드럽게 하는 힘이 있지.'],
      ['bread', 'pie'], ['milk', 'honey', 'jam'], ['slimegel', 'weed']],
    ['morgana', '모르가나', 'Morgana', '숲속 연금술사', 'n', 'hill', [2, 28],
      [['hill', 'hut_front'], ['hill', 'hut_front'], ['hill', 'hut_front']], { sun1: ['hill', 'lookout'], rain: ['hill', 'hut_front'] },
      ['오두막에 오면 조심해야 해. 끓고 있는 물약이 가끔 폭발하거든.', '허브와 광물로 만든 물약은 사람의 피로를 풀어 주지. 원재료가 있으면 가져와 봐.'],
      ['starcrystal', 'herb'], ['mushroom', 'lavender', 'amethyst'], ['slimegel', 'boot']],
    ['martha', '마사', 'Martha', '잡화점 할머니', 'n', 'shops', [3, 4],
      [['shops', 'shop_front'], ['shops', 'shop_front'], ['shops', 'shop_front']], { sun1: ['square', 'bench'], rain: ['shops', 'shop_front'] },
      ['어서 오세요. 씨앗이며 도구며 다 있단다. 무엇을 찾으시나?', '밭일은 정직한 거야. 땀 흘린 만큼 반드시 돌아오니까.'],
      ['pie', 'herb_tea'], ['milk', 'bread', 'flower'], ['weed', 'slimegel']],
    ['toby', '토비', 'Toby', '꽃집 꼬마', 'n', 'shops', [1, 20],
      [['shops', 'flower'], ['orchard', 'meadow'], ['square', 'sakura']], { rain: ['shops', 'flower'] },
      ['꽃도 곤충도 다 세어 봤어요! 오늘은 나비를 세 개나 봤다니까요!', '누나가 꽃 가게를 하고 있어요. 저는 꽃 배달을 도와요!'],
      ['flower', 'mushroom'], ['blueberry', 'berry', 'blossom'], ['weed', 'coal']],
    ['vincent', '빈센트', 'Vincent', '가구 장인', 'n', 'shops', [3, 26],
      [['shops', 'furniture'], ['shops', 'furniture'], ['square', 'hall_front']], { rain: ['shops', 'furniture'], fri1: ['square', 'market'] },
      ['나무결을 만지고 있으면 마음이 차분해집니다. 좋은 가구는 백 년을 가니까요.', '이 공방의 의자 하나하나에 제 정성이 들어가 있지요.'],
      ['wood', 'goldore'], ['cloth', 'amethyst', 'apple'], ['slimegel', 'weed']],
    ['rose', '로즈', 'Rose', '꽃집 주인', 'n', 'shops', [0, 22],
      [['shops', 'flower'], ['shops', 'flower'], ['orchard', 'meadow']], { rain: ['shops', 'flower'], wed1: ['harbor', 'beach_east'] },
      ['오늘 들여온 꽃은 전부 이슬을 머금고 있어요. 한 송이 골라 가실래요?', '꽃을 돌보고 있으면 마음이 한결 포근해져요. 당신의 하루는 어떠셨어요?'],
      ['flower', 'blossom'], ['lavender', 'herb', 'cherry_tea'], ['coal', 'boot']],
    ['claire', '클레어', 'Claire', '달빛 여관·피아노 강사', 'n', 'harbor', [0, 18],
      [['harbor', 'inn_front'], ['square', 'hall_front'], ['harbor', 'inn_front']], { rain: ['harbor', 'inn_front'], sat1: ['square', 'plaza_e'] },
      ['여관에 오신 걸 환영해요. 저녁엔 피아노 소리가 들릴 거예요.', '아이들이 피아노를 배우는 모습을 보면 마음이 참 따뜻해져요.'],
      ['black_tea', 'lavender'], ['pie', 'blossom', 'jam'], ['weed', 'slimegel']],
    ['marcus', '마커스', 'Marcus', '악기 장인', 'n', 'shops', [2, 14],
      [['shops', 'street'], ['hill', 'hillside'], ['harbor', 'shore']], { rain: ['shops', 'furniture'], thu1: ['hill', 'hillside'] },
      ['좋은 악기는 좋은 나무에서 나와요. 오늘 숲에서 쓸 만한 원목을 찾아봐야겠어요.', '현을 고르는 일은 성격을 고르는 일과 비슷하죠. 묵직한 소리, 맑은 소리…'],
      ['wood', 'cloth'], ['copper', 'iron', 'apple'], ['weed', 'slimegel']],
    ['helena', '헬레나', 'Helena', '성악가', 'n', 'square', [1, 16],
      [['square', 'fountain'], ['square', 'sakura'], ['harbor', 'shore']], { rain: ['square', 'hall_front'], fri1: ['shops', 'stall'] },
      ['오늘은 해변에서 발성 연습을 해요. 파도 소리에 목소리를 맞추면 참 시원하지요.', '노래는 마음을 그대로 담아야 해요. 오늘의 당신은 어떤 노래인가요?'],
      ['cherry_ade', 'lavender_tea'], ['flower', 'blossom', 'jam'], ['weed', 'coal']],
    ['edward', '에드워드', 'Edward', '온실 원예가·박물관 관장', 'n', 'orchard', [2, 20],
      [['orchard', 'greenhouse'], ['orchard', 'greenhouse'], ['square', 'library_front']], { rain: ['orchard', 'greenhouse'], tue1: ['hill', 'mine_mouth'], thu0: ['hill', 'mine_mouth'] },
      ['온실에 희귀한 식물이 하나 늘었어요. 먼 계절의 씨앗을 키우고 있답니다.', '광산에서 화석이나 고대 유물을 찾으면 꼭 박물관으로 가져오세요. 제가 감정해 드리지요.'],
      ['fossil', 'oldcoin'], ['oldkey', 'amethyst', 'black_coffee'], ['weed', 'slimegel']],
    ['mary', '메리', 'Mary', '약초·원예가', 'n', 'orchard', [0, 14],
      [['orchard', 'meadow'], ['orchard', 'orchard'], ['square', 'market']], { rain: ['orchard', 'greenhouse'] },
      ['들에 핀 약초는 때를 만나야 제 빛이 나요. 오늘은 귀한 허브가 보이네요.', '꽃과 약초를 엮어 작은 다발을 만들었어요. 마음이 차분해지는 향이에요.'],
      ['herb', 'lavender'], ['flower', 'herb_tea', 'mushroom'], ['coal', 'slimegel']],
    ['david', '데이비드', 'David', '목장주', 'n', 'orchard', [2, 8],
      [['orchard', 'pasture_gate'], ['orchard', 'pasture_gate'], ['orchard', 'barn_front']], { rain: ['orchard', 'barn_front'] },
      ['우리 양들이 오늘은 유난히 부지런해. 풀 냄새가 좋다는 뜻이지.', '목장에선 서두르지 않는 게 비법이야. 동물도 사람의 마음을 다 알거든.'],
      ['apple', 'pie'], ['wood', 'milk', 'honey'], ['slimegel', 'weed']],
    ['sarah', '사라', 'Sarah', '치즈·제과 장인', 'n', 'orchard', [0, 10],
      [['orchard', 'barn_front'], ['orchard', 'pasture_gate'], ['orchard', 'barn_front']], { rain: ['orchard', 'barn_front'] },
      ['우유로 치즈를 만들고 남은 것으로 빵을 구워요. 오늘은 부드러운 치즈가 잘 됐어요.', '목장에서 나는 것들은 정말 고마운 것투성이죠.'],
      ['milk', 'bread'], ['honey', 'apple', 'pie'], ['weed', 'slimegel']],
    ['grace', '그레이스', 'Grace', '등대지기', 'n', 'harbor', [3, 10],
      [['harbor', 'lighthouse_front'], ['harbor', 'lighthouse_front'], ['harbor', 'lighthouse_front']], { sun1: ['harbor', 'shore'], rain: ['harbor', 'lighthouse_front'] },
      ['등대 불빛이 오늘도 바다를 비추고 있어요. 저 불빛을 보고 배들이 집으로 돌아온답니다.', '조개껍데기로 작은 공예품을 만들어요. 바다가 준 선물이니까요.'],
      ['blossom', 'bream'], ['flower', 'apple', 'honey'], ['slimegel', 'boot']],
    ['sophia', '소피아', 'Sophia', '별자리 지도학자', 'n', 'hill', [1, 4],
      [['hill', 'observatory_front'], ['square', 'library_front'], ['hill', 'observatory_front']], { rain: ['square', 'library_front'] },
      ['별자리를 지도로 그리는 일은 바다에 길을 그리는 것과 비슷해요.', '우리 아들 노아도 별을 참 좋아한답니다. 목수 일을 하면서도 밤이면 별을 세고 있더라고요.'],
      ['starcarp', 'blossom'], ['black_tea', 'lavender', 'oldkey'], ['coal', 'slimegel']],
    ['gordon', '고든', 'Gordon', '광산·산림 감시원', 'n', 'hill', [2, 12],
      [['hill', 'mine_mouth'], ['hill', 'mine_inside'], ['hill', 'mine_mouth']], { rain: ['hill', 'hut_front'], sun1: ['hill', 'hillside'] },
      ['광산 안은 어두워요. 랜턴을 꼭 챙기고 들어가세요. 사고는 조심해야죠.', '산을 지키는 일은 별거 아닌 것처럼 보여도, 이 마을의 뿌리를 지키는 일이에요.'],
      ['grilled', 'iron'], ['wood', 'copper', 'mushroom'], ['slimegel', 'weed']],
    ['lewis', '루이스', 'Lewis', '마을 기록가', 'n', 'square', [3, 20],
      [['square', 'library_front'], ['square', 'bench'], ['harbor', 'inn_front']], { rain: ['square', 'library_front'] },
      ['평생 편지를 날라 다녔더니, 이제는 마을의 옛이야기를 적는 게 일이 되었네.', '과거의 편지를 읽다 보면 마을 사람들의 마음이 그대로 보여서 참 재미있어.'],
      ['oldkey', 'oldcoin'], ['herb_tea', 'black_tea', 'flower'], ['slimegel', 'weed']],
    ['olivia', '올리비아', 'Olivia', '개울가 낚시 소녀', 'n', 'harbor', [1, 22],
      [['harbor', 'shore'], ['harbor', 'pier_mid'], ['orchard', 'creek']], { rain: ['harbor', 'inn_front'], sat1: ['harbor', 'pier_end'] },
      ['물고기가 방울방울 올라와요! 오늘은 몇 마리나 잡을 수 있을까요?', '할아버지께 낚시를 배웠어요. 물속을 들여다보고 있으면 시간 가는 줄 몰라요.'],
      ['squid', 'flower'], ['anchovy', 'mackerel', 'berry'], ['weed', 'boot']],
    ['sam', '샘', 'Sam', '모험가 꼬마', 'n', 'hill', [1, 26],
      [['hill', 'mine_mouth'], ['square', 'fountain'], ['orchard', 'meadow']], { rain: ['square', 'hall_front'], sat0: ['hill', 'hillside'] },
      ['나중에 커서 광산을 탐험하는 모험가가 될 거예요! 이 나무검 보세요!', '용감한 모험가는 박물관에도 전시될 거래요. 헤헤.'],
      ['slimegel', 'berry'], ['apple', 'bread', 'flower'], ['weed', 'boot']],
    ['chloe_kid', '클로이', 'Chloe', '꽃화관 소녀', 'n', 'square', [0, 6],
      [['square', 'sakura'], ['shops', 'flower'], ['orchard', 'meadow']], { rain: ['shops', 'flower'] },
      ['이 꽃 화관 예쁘죠? 오늘 벚꽃으로 새로 만들었어요!', '꽃을 찾으면 저에게 보여 주세요. 예쁜 화관을 만들어 드릴게요.'],
      ['flower', 'blossom'], ['berry', 'blueberry', 'apple'], ['weed', 'slimegel']],
    ['barnaby', '바나비', 'Barnaby', '해변 악사·시인', 'n', 'harbor', [2, 18],
      [['harbor', 'shore'], ['harbor', 'inn_front'], ['harbor', 'pier_mid']], { rain: ['harbor', 'inn_front'], fri2: ['square', 'fountain'] },
      ['파도 소리를 가사로 적어 보았어요. 들어 보실래요? 한 소절이면 충분해요.', '만돌린 현을 퉁기면 바닷바람이 따라 부릅니다. 이게 바로 해변의 음악이죠.'],
      ['cherry_wine', 'grape_wine'], ['blossom', 'apple', 'cherry_tea'], ['weed', 'slimegel']],
    ['greta', '그레타', 'Greta', '마을 원로', 'n', 'square', [3, 24],
      [['square', 'bench'], ['square', 'fountain'], ['harbor', 'inn_front']], { rain: ['square', 'library_front'] },
      ['내가 어릴 적에도 이 광장엔 벚꽃이 참 많았단다. 세월이 흘러도 그대로구나.', '젊은 친구가 와서 함께 이야기 나눠 주니 기쁘구나. 차 한 잔 들겠니?'],
      ['herb_tea', 'pie'], ['flower', 'bread', 'milk'], ['slimegel', 'weed']],
    ['leo', '레오', 'Leo', '은퇴 우체부', 'n', 'square', [1, 2],
      [['square', 'hall_front'], ['shops', 'street'], ['harbor', 'shore']], { rain: ['square', 'hall_front'], sat1: ['harbor', 'pier_mid'] },
      ['한평생 편지를 날라 다녔지. 이제는 경치 구경하며 걸어 다니는 게 낙이야.', '마을 곳곳을 돌다 보면 새로 생긴 것도 보이고, 반가운 얼굴도 만나지.'],
      ['bread', 'black_tea'], ['flower', 'apple', 'herb_tea'], ['slimegel', 'weed']],
  ];
  const VILLAGERS = RAW.map(r => ({
    id: r[0], name: r[1], en: r[2], job: r[3], cat: r[4], zone: r[5], bday: r[6],
    s: r[7].map(x => ({ zone: x[0], spot: x[1] })), alt: r[8] || {},
    lines: r[9], loves: r[10], likes: r[11], hates: r[12],
    romance: r[4] !== 'n',
  }));
  const VMAP = {}; VILLAGERS.forEach(v => VMAP[v.id] = v);

  /* ── 대사 라이브러리 ── */
  const DLG = {
    greetM: ['좋은 아침이에요, {p}님!', '아침 공기가 참 상쾌하네요, {p}님!', '좋은 아침! 오늘도 좋은 하루가 될 것 같아요.'],
    greetA: ['안녕하세요, {p}님!', '오후 햇살이 참 좋네요, {p}님.', '오늘 하루는 어떠세요, {p}님?'],
    greetE: ['수고 많으셨어요, {p}님.', '저녁 노을이 참 곱네요, {p}님.', '좋은 저녁이에요, {p}님.'],
    rain: ['비가 오네요… 우산 챙기셨어요?', '빗소리가 참 포근하네요. 밭에 물 주기 걱정은 없겠어요.', '비 오는 날엔 따뜻한 차 한 잔이 최고죠.'],
    festival: ['오늘은 {fest} 날이에요! 다들 광장으로 모인다니 저도 설레네요.', '{fest}이라니, 마을이 벌써 들떠 있어요!'],
    bday: ['오늘은 제 생일이에요! 이렇게 찾아와 주시다니 정말 기뻐요, {p}님!', '오늘이 제 생일이라니… 잊고 지냈는데 당신이 기억해 줬네요.'],
    talkAgain: ['음… 그렇군요.', '그러니까요, 참 그렇죠.', '저도 같은 생각이에요.', '헤헤, 그런 날도 있는 거죠.'],
    giftLove: ['우와, {item}! 제가 정말 좋아하는 건데… 어떻게 아셨어요? 정말 고마워요, {p}님!', '{item}이라니! 이거 제 최애인데… 오늘 하루가 다 행복해졌어요!'],
    giftLike: ['{item}, 고맙습니다! 정말 좋은 선물이에요.', '와, {item}! 마음이 따뜻해지네요. 고마워요, {p}님.'],
    giftNeutral: ['{item}… 고맙게 받을게요, {p}님.', '아, {item}이군요. 잘 쓸게요.'],
    giftDislike: ['으음… {item}은(는) 제 취향은 아니네요. 마음만 받을게요.', '아… {item}… 고맙지만, 조금 어렵네요.'],
    giftHate: ['{item}이라니… 저 이거 정말 싫어해요. 다음엔 다른 걸로 부탁해요.', '으윽, {item}… 기분이 좀 가라앉네요.'],
    noGiftToday: ['오늘은 이미 선물을 받았어요. 마음은 충분히 전해졌답니다!'],
    confessAsk: ['{p}님… 사실 저, {p}님과 조금 더 가까워지고 싶어요. 저와 사귀어 주실래요?'],
    confessYes: ['정말요?! 저… 너무 기뻐서 무슨 말을 해야 할지 모르겠어요. 잘 부탁해요, {p}님! 💕'],
    confessNo: ['아… 그렇군요. 괜찮아요. 천천히 시간을 두고 지켜볼게요.'],
    proposeAsk: ['{p}님, 평생을 함께하고 싶어요. 저와 결혼해 주실래요? 💍'],
    proposeYes: ['여보… 오늘은 평생 잊지 못할 거예요. 우리 함께 모든 계절을 보내요! 💍'],
    proposeNo: ['아직 준비가 안 되셨군요. 언제까지고 기다릴게요.'],
    marriedGreet: ['다녀오셨어요, {p}님? 밥은 드셨어요?', '오늘도 함께라서 참 좋네요, 여보.'],
    special: {
      _default: ['벚꽃이 흩날리는 언덕 위에서, 우리는 오랫동안 아무 말 없이 서로를 바라보았어요. 평생 잊지 못할 봄날이었답니다. 🌸'],
    },
    milestones: {
      4: '조금씩 가까워진 것 같아요. {name}님이 편하게 느껴져요.',
      6: '{name}님이 지어 준 별명을 혼자 몇 번이나 중얼거렸는지 몰라요.',
      10: '요즘 {name}님 생각이 자꾸 나요. 이 마음, 어떻게 해야 할까요?',
      12: '{name}님과 함께라면 어떤 계절이 와도 좋을 것 같아요.',
      16: '{name}님… 오늘따라 유난히 가까이 느껴져요.',
      18: '곧 있으면 무언가 특별한 이야기를 나눌 수 있을 것 같아요.',
    },
  };

  /* ── v0.2.7: 온실(사계절 경작) 밭 8칸 — v0.2.8 에서 state.soil 은 좌표 키 맵 { 'f:x,y' | 'g:x,y': plot } ── */
  const GH_BASE = 40;
  const GH_TILES = [[3, 6], [4, 6], [7, 6], [8, 6], [3, 8], [4, 8], [7, 8], [8, 8]];   // in_greenhouse 타일 좌표
  const SOIL_TOTAL = GH_BASE + GH_TILES.length;
  const LEGACY_FIELD = { x: 3, y: 10, w: 8, h: 5 };   // v0.2.7 이하 고정 밭(0..39) → 좌표 마이그레이션용

  /* ── v0.2.6: 12칸 통합 핫바 — 1~5번 5대 도구 고정 · 6번 검 · 7~12번 소지 아이템/빈칸(맨손) ── */
  const TOOLS = [
    { id: 'hoe',   name: '괭이',     icon: 'ic_hoe',   hint: '어디든 밭 갈기' },
    { id: 'water', name: '물뿌리개', icon: 'ic_water', hint: '물 주기·물 뜨기' },
    { id: 'axe',   name: '도끼',     icon: 'ic_axe',   hint: '나무 벌목 · 그루터기 파기' },
    { id: 'pick',  name: '곡괭이',   icon: 'ic_pick',  hint: '채광 · 빈 밭 되돌리기' },
    { id: 'rod',   name: '낚싯대',   icon: 'ic_rod',   hint: '낚시' },
  ];
  const HOTBAR_SLOTS = 12;
  const TOOL_SLOTS = 5;      // 0..4
  const SWORD_SLOT = 5;      // 5
  const ITEM_SLOTS = 6;      // 6..11

  return { ITEMS, CROPS, FISH, JUNK, RECIPES, COOK_CATS, CODEX, SKILLS, XP_NEED, SEASONS, WEEKDAYS, FESTIVALS, BUNDLES,
    SHOP_TABS, UPGRADES, SHOPS, BUY, buyPrice, VILLAGERS, VMAP, DLG, TOOLS,
    TIER_NAMES, TIERABLE, TIER_PRICE, TIER_DESC, TIER_MATS, WATER_CAP, PICK_HITS, AXE_HITS, AREA_TIERS,
    SWORDS, SWORD_ORDER, WEAPON_TIERS, WEAPON_FAMILIES, WEAPON_BY_TIER, weaponTierForFloor, SPRINKLERS, SPRINKLER_ORDER, DAYS_PER_SEASON, YEAR_DAYS,
    HOTBAR_SLOTS, TOOL_SLOTS, SWORD_SLOT, ITEM_SLOTS, GH_BASE, GH_TILES, SOIL_TOTAL, LEGACY_FIELD };
})();
