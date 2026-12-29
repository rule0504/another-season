/* ══════════ 《어나더 시즌》 sprite.js — U1 32-bit pixel-art asset loader, sprite blitter & procedural pixel farmer (v0.2.8: 자연 보행 · 도구 소지/휘두르기) ══════════ */
window.AS_SPRITE = (function () {
  const ROOT = (typeof window !== 'undefined' && window.AS_ART_ROOT) || 'assets/art/';   // v1.0.1 — QA 교차 오리진 검수용 오버라이드
  const M = window.AS_MANIFEST || { atlas: {}, npc: {}, portrait: {}, npcCols: 8, npcCell: [288, 80] };
  const IMG = {};
  let ready = false, loadedN = 0, totalN = 1;
  const readyCbs = [];
  const onReady = (cb) => { if (typeof cb === 'function') { if (ready) { try { cb(); } catch (e) { } } else readyCbs.push(cb); } };

  /* v1.0.1 — 폰 WebView 호환 로더: ① 일반 Image 로드 → ② 실패하면 fetch→blob→objectURL 로 재시도
     (blob URL 은 같은 오리진이라 캔버스가 오염되지 않는다). ③ 8초 안전 타임아웃으로 영원히 멈추지 않는다. */
  function loadImg(url, timeoutMs) {
    return new Promise(res => {
      const im = new Image(); let done = false;
      const fin = ok => { if (done) return; done = true; res({ im, ok }); };
      im.onload = () => fin(im.naturalWidth > 0);
      im.onerror = () => fin(false);
      try { im.decoding = 'sync'; } catch (e) { }
      try { im.src = url; } catch (e) { fin(false); return; }
      setTimeout(() => fin(!!im.complete && im.naturalWidth > 0), timeoutMs || 8000);
    });
  }
  function loadOne(key, url) {
    return loadImg(url, 8000).then(r => {
      if (r.ok) { IMG[key] = r.im; return; }
      if (typeof fetch !== 'function') { console.warn('[art] missing', url); return; }
      return fetch(url).then(resp => { if (!resp.ok) throw new Error('http ' + resp.status); return resp.blob(); })
        .then(blob => new Promise(res2 => {
          const u = URL.createObjectURL(blob);
          loadImg(u, 8000).then(r2 => {
            if (r2.ok) IMG[key] = r2.im; else console.warn('[art] decode failed', url);
            try { URL.revokeObjectURL(u); } catch (e) { }
            res2();
          });
        }))
        .catch(() => { console.warn('[art] missing', url); });
    }).then(() => { loadedN++; });
  }
  function loadAll() {
    const jobs = [
      loadOne('atlas', ROOT + 'atlas.webp'),
      loadOne('crops', ROOT + 'crops.webp'),
      loadOne('terrain_0', ROOT + 'terrain_0.webp'), loadOne('terrain_1', ROOT + 'terrain_1.webp'),
      loadOne('terrain_2', ROOT + 'terrain_2.webp'), loadOne('terrain_3', ROOT + 'terrain_3.webp'),
      loadOne('icons', ROOT + 'icons.webp'),
      loadOne('interiors', ROOT + 'interiors.webp'),
      loadOne('trees', ROOT + 'trees.webp'),   // v0.2.8 — 나무 8종 × 계절 (26 스프라이트)
      loadOne('chars', ROOT + 'chars.webp'),   // v1.0.4 — 원작식 슬림 도트 32×64 고해상도: 농부 프리셋 12종 + NPC 44명 × 4방향
      loadOne('seat', ROOT + 'seat.webp'),      // v1.1.7 — 의자 앉은 자세 전용 스프라이트 (프리셋 12종 × 앞·뒤·왼·오른 · 48×64 셀)
      loadOne('furniture', ROOT + 'furniture.webp'),   // v1.0.5 — 실내 가구 개별 오브젝트 (의자 4방향·식탁·침대·책장·화분·스툴·러그·매트·협탁)
      loadOne('farm_scene', ROOT + 'farm_scene.webp'), // v1.0.5 — 우리 집 배경 장면 (벽돌 난로·벚꽃 창·부엌·마당·지붕 외곽 프레임)
      loadOne('cabin2_scene', ROOT + 'cabin2_scene.webp'), // v1.3.0 — 멀티 전용 친구 오두막(in_cabin2) 실내 장면 (통나무 벽·돌벽난로·침대·부엌)
      loadOne('cabin2_room', ROOT + 'cabin2_room.webp'),   // v1.3.0 — in_cabin2 폴백 실내 타일 (interiors.webp 는 손대지 않고 별도 파일로 추가)
      loadOne('garden', ROOT + 'garden_bg.webp'),      // v1.0.5 — 실내 바깥 여백을 채우는 따뜻한 정원 도트 배경
      loadOne('terrain_edges', ROOT + 'terrain_edges.webp'),   // v1.0.9 — 자연 경계 프린지(오토타일) 4계절 × 6조각
      loadOne('weapons', ROOT + 'weapons.webp'),   // v1.1.4 — 무기 20종 아이콘 (4계열 × 5등급 · 48×48)
      loadOne('monsters', ROOT + 'monsters.webp'), // v1.1.4 — 던전 몹 12종 (잡몹 8종 64×64 + 보스 4종 128×128)
      loadOne('mine_entrance', ROOT + 'mine_entrance.webp'), // v1.3.2 — 별빛 언덕 북쪽 절벽 광산 동굴 입구 (나무 기둥·랜턴·동굴 아치·광산 레일 · 303×240)
      loadOne('mine_tiles', ROOT + 'mine_tiles.webp'), // v1.3.3 — 광산 지하 층 리마스터 타일(바닥·암벽·연못) + 소품(광석 맥·나무 버팀목·광차·횃불·랜턴·승강기·레일)
    ];
    totalN = jobs.length;
    return Promise.all(jobs).then(() => {
      ready = true;
      readyCbs.splice(0).forEach(cb => { try { cb(); } catch (e) { console.warn(e); } });
    });
  }
  const isReady = () => ready;
  const img = (n) => IMG[n] || null;

  /* ── sprite blit helpers ── */
  function size(name) { const r = M.atlas[name]; return r ? [r[2], r[3]] : [0, 0]; }
  function drawArt(ctx, name, cx, bottom, sc) {
    const r = M.atlas[name], at = IMG['atlas']; if (!r || !at) return false;
    sc = sc || 1; const w = r[2] * sc, h = r[3] * sc;
    ctx.drawImage(at, r[0], r[1], r[2], r[3], Math.round(cx - w / 2), Math.round(bottom - h), Math.round(w), Math.round(h));
    return true;
  }
  function drawArtRect(ctx, name, x, y, w, h, flip) {
    const r = M.atlas[name], at = IMG['atlas']; if (!r || !at) return false;
    if (flip) { ctx.save(); ctx.translate(Math.round(x + w), Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(at, r[0], r[1], r[2], r[3], 0, 0, Math.round(w), Math.round(h)); ctx.restore(); }
    else ctx.drawImage(at, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    return true;
  }

  /* ── terrain tiles ── */
  const TYPES = ['g', 'm', 'p', 'c', 's', 'w', 'd', 'o', 'soil', 'soilw', 'r', 'e'];
  const TIDX = {}; TYPES.forEach((t, i) => TIDX[t] = i);
  const TILE = 48;
  function drawTerrainTile(ctx, season, type, variant, dx, dy, sizePx) {
    const im = IMG['terrain_' + season]; if (!im) return false;
    const ti = TIDX[type]; if (ti == null) return false;
    const idx = ti * 16 + ((variant | 0) & 15);
    const col = idx % 4, row = (idx / 4) | 0;
    const s = sizePx || TILE;
    ctx.drawImage(im, col * TILE, row * TILE, TILE, TILE, dx, dy, s, s);
    return true;
  }
  /* v1.0.9 — 자연 경계 프린지(오토타일): 잔디↔흙길 경계 조각(107×48 가로 · 48×107 세로 · 48×48 코너) × 4계절 */
  const EDGES = M.edges || {}, EDGE_ROW_H = M.edgeRowH || 108;
  function edgeRect(name) { return EDGES[name] || null; }
  function drawTerrainEdge(ctx, season, name, dx, dy, dw, dh) {
    const im = IMG['terrain_edges']; const r = EDGES[name]; if (!im || !r || !im.naturalWidth) return false;
    const y0 = r[1] + Math.max(0, Math.min(3, season | 0)) * EDGE_ROW_H;
    const w = dw || r[2], h = dh || r[3];
    ctx.drawImage(im, r[0], y0, r[2], r[3], Math.round(dx), Math.round(dy), w, h);
    return true;
  }

  /* ══════════ v1.1.5 16비트 치비 픽셀 밀도 캐릭터 56종 × 4방향 × 4프레임 걷기 (48×64 셀 · 블록 192×256) ══════════
     · v1.1.5: work/murim-shots/v115_work/chars/chars_v115.webp (1536×1792, 8블록/줄) — v115 원화 시트(1024×1024·128px 셀,
       굵은 16비트 픽셀 블록 + 진한 갈색 외곽선 + 2.3등신 치비)를 프리멀티플라이드 LANCZOS 로 48×64 셀(키 60px)에 그대로 추출
     · 승인 시안: cozy_v115_chars_16bit_stardew_preview.png (캐릭터 밴드 = v115_work/refs/style_chars_band_x3.png)
     · v1.1.6: 남성 농부 6종(m1~m6, 블록 0~5)만 work/murim-shots/v116_work/chars/chars_v116.webp 로 교체 — 확정 시안
       cozy_v116_male_farmers_compact_preview.png 의 동글동글 아담한 비율(얼굴 길이 축소·머리 비중↑·실루엣 폭↑)을 images --edit 로 다시 뽑아
       크로마 추출·패킹(v116_work/raw/S01_v116b.png·S02_v116b.png). 여성 6종(f1~f6)·주민 44명 블록은 v1.1.5 그대로
     · 블록 = 4방향행(down · up · left · right) × 4프레임열(idle · step_l · pass · step_r) × 48×64 셀 = 192×256px
     · 발끝 앵커 보정 — 셀 내용은 1~60행(발끝 60행)에 들어 있으므로 그리기 y 를 FOOT_ANCHOR(61)×k 로 잡아
       발끝 아래 끝이 정확히 y=0(그림자 타원 중심)에 닿게 한다. 서 있는 동안의 위아래 idleBob 은 0 (공중 부양 제거).
     · 56명 전원 left(2행)=왼쪽(-x) · right(3행)=오른쪽(+x) 4프레임 통일 + right 는 left 의 정확한 수평 반전(픽셀 대칭)
     · 화면 표시 배율 CH_DRAW 1.35 → 캐릭터 신장 60×1.35 = 81px · 실내 INT_CHAR 1.22 와 함께 비율 유지 */
  const CHW = 48, CHH = 64;
  const CH_DRAW = 1.35;
  const CHAR_FRAMES = 4;
  const FOOT_ANCHOR = 61;          // 셀 위에서 발끝 아래 끝까지의 행 수 (내용 1..60행 → 61행 경계가 발바닥)
  /* v1.1.0 어린이 4명 — 어른의 0.78배 키로 렌더링 (필드·실내 공통) */
  const KID_SCALE = 0.78;
  const KID_IDS = ['chloe_kid', 'olivia', 'sam', 'toby'];
  const KID_SET = {}; KID_IDS.forEach(id => { KID_SET[id] = true; });
  function npcScale(id) { return KID_SET[id] ? KID_SCALE : 1; }
  function dirIdx(dir) { return dir === 'up' ? 1 : dir === 'left' ? 2 : dir === 'right' ? 3 : 0; }
  function drawShadow(ctx, rx, ry, a) {
    // v1.1.0: 타원 중심을 발바닥 y=0 에 정확히 — 캐릭터가 떠 보이지 않게
    ctx.save(); ctx.fillStyle = `rgba(18,24,10,${a || 0.28})`;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  function cutCell(sx, sy) {
    const cv = document.createElement('canvas'); cv.width = CHW; cv.height = CHH;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(IMG['chars'], sx, sy, CHW, CHH, 0, 0, CHW, CHH); return cv;
  }
  /* v1.2.0 — 걷기 4프레임 상체(머리·몸통 윗부분 0..24행) 가로 중심 정렬.
     일부 NPC(greta·martha·camilla·brianna·arthur 등)는 step_l/step_r 프레임에서 머리 중심이 ±2.5~3.5px 튀어
     걸을 때 덜덜 떨려 보였다. 프레임 0(idle) 상체 중심을 기준으로 나머지 프레임을 수평 보정한다.
     보정 후에도 남는 잔여 편차는 SP.frameWobble() 로 실측할 수 있다. */
  const FRAME_ALIGN_ROWS = 24;
  function upperCenter(cv) {
    try {
      const d = cv.getContext('2d').getImageData(0, 0, CHW, FRAME_ALIGN_ROWS).data;
      let mn = 999, mx = -1;
      for (let y = 0; y < FRAME_ALIGN_ROWS; y++) for (let x = 0; x < CHW; x++) if (d[(y * CHW + x) * 4 + 3] > 40) { if (x < mn) mn = x; if (x > mx) mx = x; }
      return mx >= 0 ? (mn + mx) / 2 : null;
    } catch (e) { return null; }
  }
  function alignFrames(frames) {
    const ref = upperCenter(frames[0]); if (ref == null) return frames;
    for (let i = 0; i < frames.length; i++) {
      const cx = upperCenter(frames[i]); frames[i]._shift = (i === 0 || cx == null) ? 0 : Math.round((ref - cx) * 2) / 2;
    }
    return frames;
  }
  /* v1.0.9 — 블록 원점 (bx,by) 에서 방향 행(dirIdx) × 프레임 0..3 열을 잘라 4프레임 캔버스 배열로 [idle, step_l, pass, step_r] */
  function cutFrames(bx, by, dir) {
    const im = IMG['chars']; const out = [];
    const row = by + dirIdx(dir) * CHH;
    for (let f = 0; f < CHAR_FRAMES; f++) out.push(im && im.naturalWidth ? cutCell(bx + f * CHW, row) : (() => { const cv = document.createElement('canvas'); cv.width = CHW; cv.height = CHH; return cv; })());
    return alignFrames(out);
  }
  const WALK_SEQ = [1, 2, 3, 2];   // step_l → pass → step_r → pass (실제 4프레임 걷기 사이클 · 정지는 0 idle)
  function drawChar16(ctx, poses, k, moving, phase, idleBob, dir) {
    const w = CHW * k, h = CHH * k;
    const ph = ((Math.floor((phase || 0) * 4) % 4) + 4) % 4;   // v1.0.1 — 소수점 phase → 정수 프레임 인덱스 (NaN 방지)
    const fi = moving ? WALK_SEQ[ph] : 0;
    const cv = poses[fi] || poses[0];
    ctx.imageSmoothingEnabled = false;
    // v1.1.0 발끝 앵커: 셀의 61행 경계(발바닥)가 y=0 에 오도록 FOOT_ANCHOR×k 만큼 위로 올려 그린다
    // v1.2.0 프레임 상체 중심 정렬 보정(cv._shift, 논리 픽셀)을 가로 위치에 반영
    const dy = Math.round(-FOOT_ANCHOR * k - (idleBob || 0) * k);
    ctx.drawImage(cv, 0, 0, CHW, CHH, Math.round(-w / 2 + (cv._shift || 0) * k), dy, Math.round(w), Math.round(h));
  }
  /* 손 좌표(논리 픽셀 48×64) — 방향별로 손에 쥔 도구 손잡이 끝이 정확히 물리도록
     (v1.1.5: work/murim-shots/v115_work/chars/chars_v115.webp m1 스프라이트 손끝 피부색 무게중심 실측 — down x=36 y=46 · up x=36 y=45 · left x=22 y=46 · right = 47−22 = 25)
     (v1.1.6: work/murim-shots/v116_work/chars/chars_v116.webp 컴팩트 m1 재실측 — down (37.5,46.2) · up (37.8,46.2) · left f1 (22.9,45.8) · right = 47−23 = 24 → 모두 v1.1.5 값과 2px 이내라 HAND_PX 유지)
     (v1.1.7: work/murim-shots/v117_work/chars/chars_v117.webp 슬림 m1 재실측 — down (35.0,43.1) · up (35.0,42.9) · left (20.9,43.2) · right (26.1,43.2) → 슬림 체형에 맞춰 1~3px 위·안쪽으로 당김)
     right 행은 left 행의 정확한 수평 반전(x → 47−x) 미러라 오른손도 정확히 대칭이다 */
  /* v1.2.0 손 픽셀 재실측 (chars.webp 슬림 2.3등신 m1/f1 · 48×64 셀, 4프레임 평균 피부 클러스터 중심):
     · down  앞모습: 오른손(화면 오른쪽) x34-36 y38-46 → (35, 43)
     · up    뒷모습: 오른손 x34-37 y38-46 → (35, 43)
     · left  왼쪽 보기: 몸 앞쪽으로 내민 손 x15 y41-44 → (15, 43)  (v1.1.x 의 21,44 는 몸통 안쪽이라 도끼가 등 뒤에 걸려 보였다)
     · right 오른쪽 보기: 몸 앞쪽으로 내민 손 x32 y41-44 → (32, 43)  (v1.1.x 의 26,44 는 몸통 안쪽)
     · right = 47 − left (좌우 정확한 거울) */
  const HAND_PX = { down: [35, 43], up: [35, 43], left: [15, 43], right: [32, 43] };
  function handOffset(dir, k) {
    const h = HAND_PX[dir] || HAND_PX.down; const kk = (k || 1) * CH_DRAW;
    return [(h[0] + 0.5 - CHW / 2) * kk, (h[1] + 0.5 - CHH) * kk];
  }

  /* ── NPC 슬림 직교 2D field sprites (44명 × 4방향 × 4프레임) ── */
  const npcPoseCache = {};
  function npcPoses(id, dir) {
    const key = id + '|' + dir; if (npcPoseCache[key]) return npcPoseCache[key];
    const meta = (M.npc || {})[id], im = IMG['chars']; if (!meta || !im || !im.naturalWidth) return null;
    return (npcPoseCache[key] = cutFrames(meta[0], meta[1], dir));
  }
  function drawNpc(ctx, id, cx, floorY, dir, bob, opt) {
    opt = opt || {};
    const d = dir === 'up' ? 'up' : dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'down';
    const poses = npcPoses(id, d); if (!poses) return false;
    const k = (opt.scale || 1) * CH_DRAW * npcScale(id);   // v1.1.0: 어린이 4명은 0.78배
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(floorY + (bob || 0)));
    drawShadow(ctx, 8.8 * k * 0.92, 2.0 * k * 0.92, opt.moving ? 0.24 : 0.28);
    drawChar16(ctx, poses, k, !!opt.moving, opt.phase || 0, opt.idleBob != null ? opt.idleBob : 0, d);
    ctx.restore();
    return true;
  }

  /* ── crops atlas ── */
  const CROP_ORDER = ['turnip', 'strawberry', 'potato', 'cabbage', 'tomato', 'corn', 'watermelon', 'blueberry', 'pumpkin', 'sweetpotato', 'grape', 'eggplant', 'winterradish', 'spinach', 'broccoli'];
  function drawCrop(ctx, cropId, stage, cx, floorY) {
    const r = CROP_ORDER.indexOf(cropId);
    if (r < 0) {   // v1.0.0 열대 작물(파인애플·망고·바나나) 등 아틀라스 외 작물 → 이모지로 자람 표현
      const it = window.AS_DATA && window.AS_DATA.ITEMS && window.AS_DATA.ITEMS[cropId]; if (!it) return false;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const sz = stage <= 0 ? 12 : stage === 1 ? 17 : stage === 2 ? 22 : 28;
      ctx.font = sz + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif';
      ctx.globalAlpha = stage <= 0 ? 0.7 : 1;
      ctx.fillText(stage <= 0 ? '🌱' : it.emoji, Math.round(cx), Math.round(floorY - (stage <= 0 ? 10 : 16 + stage * 3)));
      ctx.restore(); return true;
    }
    const im = IMG['crops']; if (!im) return false;
    ctx.drawImage(im, stage * 48, r * 48, 48, 48, Math.round(cx - 24), Math.round(floorY - 44), 48, 48);
    return true;
  }

  /* ══════════ v1.0.4 내 캐릭터 — 원작식 32×64 슬림 도트 농부 프리셋 12종 (남 6 · 여 6) ══════════
     원작식 슬림 도트 시트를 32×64 고해상도 셀로 추출한 스프라이트를 통째로 그린다 */
  const PJ = M.player || null;
  const PRESETS = (PJ && PJ.presets) || [];
  const PRECTS = (PJ && PJ.rects) || {};
  const PRESET_BY_ID = {}; PRESETS.forEach(p => { PRESET_BY_ID[p.id] = p; });
  const DEFAULT_PRESET = (PJ && PJ.default) || (PRESETS[0] && PRESETS[0].id) || 'm1';
  function hasPreset(id) { return !!(id && PRESET_BY_ID[id]); }
  function presetOf(o) {
    let id = null;
    if (typeof o === 'string') id = o;
    else if (o && typeof o === 'object') id = o.preset || (o.look && o.look.preset) || null;
    return hasPreset(id) ? id : (hasPreset(DEFAULT_PRESET) ? DEFAULT_PRESET : (PRESETS[0] ? PRESETS[0].id : 'm1'));
  }
  function defaultLook(presetId) { return { preset: presetOf(presetId) }; }
  function normLook(o) { return defaultLook(presetOf(o)); }
  const playerPoseCache = {};
  function playerPoses(o, dir) {
    const pid = presetOf(o); const d = dir === 'up' ? 'up' : dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'down';
    const key = pid + '|' + d;
    if (playerPoseCache[key]) return playerPoseCache[key];
    const im = IMG['chars']; const r = PRECTS[pid];
    if (!im || !im.naturalWidth || !r) { const cv = document.createElement('canvas'); cv.width = CHW; cv.height = CHH; return [cv, cv, cv, cv]; }   // 아틀라스 로딩 전/로드 실패 시 빈 프레임을 캐시하지 않는다
    return (playerPoseCache[key] = cutFrames(r[0], r[1], d));
  }
  function playerFrame(o, dir) { return playerPoses(o, dir)[0]; }
  /* v1.2.0 QA — 걷기 4프레임 상체 중심 정렬 실측: origin [bx,by] · dir → 원본/보정 후 중심 편차 */
  function frameAlignInfo(origin, dir) {
    const im = IMG['chars']; if (!im || !im.naturalWidth || !origin) return null;
    const row = origin[1] + dirIdx(dir) * CHH; const centers = [];
    for (let f = 0; f < CHAR_FRAMES; f++) centers.push(upperCenter(cutCell(origin[0] + f * CHW, row)));
    const ref = centers[0]; if (ref == null) return null;
    const aligned = centers.map((c, i) => (i === 0 || c == null) ? c : c + Math.round((ref - c) * 2) / 2);
    const valid = aligned.filter(v => v != null); const dev = a => Math.max.apply(null, a) - Math.min.apply(null, a);
    return { centers, aligned, rawDev: dev(centers), alignedDev: dev(valid) };
  }
  /* draw the farmer anchored at the feet (x,y) — opt: {action:{kind, t, dur}, moving, phase} */
  function drawPlayer(c, o, t, isMoving, dir, sc, opt) {
    opt = opt || {};
    const poses = playerPoses(o, dir || 'down');
    const k = (sc || 1) * CH_DRAW, tt = t || 0;
    const idleBob = 0;   // v1.1.0: 서 있을 때 위아래 흔들림 제거 — 발끝이 그림자 중심에 항상 닿는다
    c.save();
    c.imageSmoothingEnabled = false;
    const act = opt.action;
    if (act && act.t < 1) {
      const a = Math.sin(Math.min(1, act.t) * Math.PI);
      const lean = 0.10 * a;
      if (dir === 'right') c.rotate(lean); else if (dir === 'left') c.rotate(-lean);
      else if (dir === 'down') c.translate(0, 2 * a); else c.translate(0, -1.5 * a);
    }
    drawShadow(c, 8.8 * k, 2.0 * k, isMoving ? 0.24 : 0.30);
    drawChar16(c, poses, k, isMoving, opt.phase != null ? opt.phase : tt, idleBob, dir || 'down');
    c.restore();
  }

  /* ── v0.2.6/v0.2.8 pixel icons (icons.webp · 48×48 cells) ── */
  const ICONS = M.icons || {}, ICON_CELL = M.iconCell || 48;
  /* ── v1.1.4 무기 20종 아이콘 (weapons.webp) · 던전 몹 12종 스프라이트 (monsters.webp) ── */
  const WEP_ICONS = M.weaponIcons || {}, MON = M.monsters || {};
  function hasWeaponIcon(id) { return !!WEP_ICONS[id]; }
  function weaponIconRect(id) { return WEP_ICONS[id] || null; }
  function drawWeaponIcon(ctx, id, cx, cy, size) {
    const r = WEP_ICONS[id], im = IMG['weapons']; if (!r || !im || !im.naturalWidth) return false;
    const s = size || 48;
    ctx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(cx - s / 2), Math.round(cy - s / 2), Math.round(s), Math.round(s));
    return true;
  }
  function weaponIconStyle(id, size) {
    const r = WEP_ICONS[id]; if (!r) return '';
    size = size || 48;
    const AW = (M.weaponAtlas && M.weaponAtlas[0]) || 240, AH = (M.weaponAtlas && M.weaponAtlas[1]) || 192;
    const k = size / (r[2] || 48);
    return `background-image:url(${ROOT}weapons.webp);background-size:${Math.round(AW * k)}px ${Math.round(AH * k)}px;background-position:${-Math.round(r[0] * k)}px ${-Math.round(r[1] * k)}px;width:${size}px;height:${size}px`;
  }
  function weaponIconHtml(id, size) {
    if (!WEP_ICONS[id]) return '';
    return `<span class="pix-ico wep-ico" style="${weaponIconStyle(id, size)}" aria-hidden="true"></span>`;
  }
  /* 몹 스프라이트: bottomY = 발밑(지면) y · size = 셀을 그릴 한 변(px) */
  function hasMonster(key) { return !!MON[key]; }
  function drawMonster(ctx, key, cx, bottomY, size, alpha) {
    const r = MON[key], im = IMG['monsters']; if (!r || !im || !im.naturalWidth) return false;
    const s = size || r[2];
    ctx.save(); if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(cx - s / 2), Math.round(bottomY - s), Math.round(s), Math.round(s));
    ctx.restore(); return true;
  }
  function hasIcon(name) { return !!ICONS[name]; }
  function iconRect(name) { return ICONS[name] || null; }
  function drawIcon(ctx, name, cx, cy, size) {
    const r = ICONS[name], im = IMG['icons']; if (!r || !im) return false;
    const s = size || ICON_CELL;
    ctx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(cx - s / 2), Math.round(cy - s / 2), Math.round(s), Math.round(s));
    return true;
  }
  const CELL_FALLBACK = ICON_CELL;
  const ITEM_ICON = {
    stone: 'it_stone', coal: 'it_coal', copper: 'it_copper', iron: 'it_iron', goldore: 'it_goldore', amethyst: 'it_amethyst',
    starcrystal: 'it_starcrystal', wood: 'it_wood', hardwood: 'it_hardwood', branch: 'it_branch', slimegel: 'it_slimegel',
    sap: 'it_sap', acorn: 'it_acorn', pinecone: 'it_pinecone', maple_key: 'it_maple_key', cherry_pit: 'it_cherry_pit',
    apple_seed: 'it_apple_seed', peach_pit: 'it_peach_pit', coconut: 'it_coconut', starseed: 'it_starseed', peach: 'it_peach',
  };
  function itemIcon(id) {
    if (!id) return null;
    if (ITEM_ICON[id]) return ITEM_ICON[id];
    const it = (window.AS_DATA && window.AS_DATA.ITEMS && window.AS_DATA.ITEMS[id]) || null;
    if (it && it.cat === 'seed' && it.crop && ICONS['seed_' + it.crop]) return 'seed_' + it.crop;
    if (it && it.cat === 'sprinkler') { const sp = window.AS_DATA.SPRINKLERS && window.AS_DATA.SPRINKLERS[id]; return sp ? sp.icon : null; }
    if (window.AS_DATA && window.AS_DATA.SWORDS && window.AS_DATA.SWORDS[id]) return 'ic_sword_' + id.split('_')[0];
    return null;
  }
  function toolIcon(toolId, tier) {
    const t = ((tier | 0) % 5 + 5) % 5;
    if (toolId === 'rod') return t > 0 ? ('ic_rod_' + t) : 'ic_rod';
    return 'ic_' + toolId + '_' + t;
  }
  /* ══════════ v1.1.4 도구·무기 손 파지 규격 — 손은 자루 끝(물뿌리개는 윗손잡이)을 쥐고, 날/머리는 바깥쪽 아래로 ══════════
     grip = 아이콘 48×48 안에서 손이 잡는 점(0~1) · rot = 방향별 유휴 각도(rad, 양수=시계 방향) */
  const HELD_GRIP = {
    tool: { hoe: [0.17, 0.76], axe: [0.17, 0.76], pick: [0.17, 0.76], water: [0.50, 0.20], rod: [0.16, 0.82] },
    family: { sword: [0.20, 0.78], dagger: [0.20, 0.78], hammer: [0.20, 0.80], ranged: [0.36, 0.58] },
    ranged: { sling: [0.18, 0.80], shortbow: [0.36, 0.58], elven_bow: [0.36, 0.58], crimson_xbow: [0.42, 0.55], star_bow: [0.36, 0.58] },
    item: [0.24, 0.78],
  };
  /* v1.2.0 — 아이콘 원화(48×48)는 자루가 왼쪽 아래(잡는 점) → 머리/날이 오른쪽 위(-44°)로 뻗은 대각선.
     HELD_ROT 는 손이 잡는 점을 중심으로 한 회전각(rad, + = 시계 방향).
     목표 머리 방향 = rot − 0.77rad(44°) → down 62°(아래) · up −100°(위) · left 190°(왼쪽 앞) · right 3°(오른쪽 앞)
     ⇒ 도구 날/머리는 항상 몸 바깥쪽·앞쪽을 향하고 자루 끝은 손 안에만 물린다. */
  const HELD_ROT = {
    tool: { down: 1.85, up: -0.95, left: 4.05, right: 0.70 },
    water: { down: 0.05, up: -0.05, left: 0.12, right: -0.10 },
    weapon: { down: 1.85, up: -0.95, left: 4.05, right: 0.70 },
    bow: { down: 1.60, up: 1.20, left: 2.70, right: 1.00 },
    item: { down: 0.36, up: -0.36, left: -0.34, right: 0.34 },
  };
  /* 현재 들고 있는 도구/아이템의 아이콘 이름 (손에 쥐기 · 핫바 공용) */
  function heldInfo(tool, state) {
    if (!tool) return null;
    if (tool.kind === 'tool') {
      const tier = tool.id === 'rod' ? (state.upgrades && state.upgrades.up_rod ? 1 : 0) : Math.max(0, Math.min(4, ((state.tiers && state.tiers[tool.id]) | 0)));
      return { name: toolIcon(tool.id, tier), id: tool.id, kind: 'tool', tier,
        size: tool.id === 'rod' ? 30 : (tool.id === 'axe' || tool.id === 'pick' ? 29 : 28),
        grip: HELD_GRIP.tool[tool.id] || [0.17, 0.76], rot: tool.id === 'water' ? HELD_ROT.water : HELD_ROT.tool };
    }
    if (tool.kind === 'sword') {
      if (!state.sword) return null; const sw = window.AS_DATA.SWORDS[state.sword]; if (!sw) return null;
      const size = sw.family === 'ranged' ? 30 : (sw.family === 'hammer' ? 34 : (sw.family === 'dagger' ? 26 : 32));
      return { name: null, wep: sw.id, id: sw.id, kind: 'sword', family: sw.family, size, tier: sw.tier,
        grip: HELD_GRIP.ranged[sw.id] || HELD_GRIP.family[sw.family] || HELD_GRIP.family.sword,
        rot: sw.family === 'ranged' ? HELD_ROT.bow : HELD_ROT.weapon };
    }
    if (tool.kind === 'item' && tool.item) {
      const nm = itemIcon(tool.item);
      return { name: nm, item: tool.item, kind: 'item', size: 22, grip: HELD_GRIP.item, rot: HELD_ROT.item };
    }
    return null;
  }

  /* ── v0.2.6 icon → HTML helpers (pixelated CSS sprites from icons.webp / crops.webp) ── */
  function iconStyle(name, size) {
    const r = ICONS[name]; if (!r) return '';
    size = size || ICON_CELL;
    const im = IMG['icons'];
    const AW = im ? im.naturalWidth : (M.iconAtlas && M.iconAtlas[0]) || 384;
    const AH = im ? im.naturalHeight : (M.iconAtlas && M.iconAtlas[1]) || 432;
    const k = size / (r[2] || ICON_CELL);
    return `background-image:url(${ROOT}icons.webp);background-size:${Math.round(AW * k)}px ${Math.round(AH * k)}px;background-position:${-Math.round(r[0] * k)}px ${-Math.round(r[1] * k)}px;width:${size}px;height:${size}px`;
  }
  function iconHtml(name, size) {
    size = size || ICON_CELL;
    if (!ICONS[name]) return '';
    return `<span class="pix-ico" style="${iconStyle(name, size)}" aria-hidden="true"></span>`;
  }
  function toolIconHtml(toolId, tier, size) {
    size = size || ICON_CELL;
    const nm = toolIcon(toolId, tier);
    return iconHtml(nm, size) || `<span class="emoji-ico" style="font-size:${Math.round(size * 0.7)}px" aria-hidden="true">${toolId === 'rod' ? '🎣' : '🔧'}</span>`;
  }
  function swordIconHtml(id, size) {
    if (!id) return '';
    if (WEP_ICONS[id]) return weaponIconHtml(id, size || ICON_CELL);
    return iconHtml('ic_sword_' + String(id).split('_')[0], size || ICON_CELL);
  }
  function itemIconHtml(id, size) {
    size = size || ICON_CELL;
    const nm = itemIcon(id);
    if (nm && ICONS[nm]) return `<span class="pix-ico" style="${iconStyle(nm, size)}" aria-hidden="true"></span>`;
    const Dx = window.AS_DATA; const it = Dx && Dx.ITEMS && Dx.ITEMS[id];
    if (it && it.cat === 'crop') {
      const r = CROP_ORDER.indexOf(id);
      if (r >= 0) return `<span class="pix-ico crop-ico" style="background-image:url(${ROOT}crops.webp);background-size:${Math.round(4 * size)}px ${Math.round(15 * size)}px;background-position:${-Math.round(3 * size)}px ${-Math.round(r * size)}px;width:${size}px;height:${size}px" aria-hidden="true"></span>`;
    }
    return `<span class="emoji-ico" style="font-size:${Math.round(size * 0.7)}px" aria-hidden="true">${it ? it.emoji : ''}</span>`;
  }

  /* ── v0.2.7 실내 맵 아트 ── */
  function drawInterior(ctx, roomKey, dx, dy, dw, dh) {
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;   // v1.1.5 — 16비트 도트 크리스프(니어리스트)
    if (roomKey === 'in_cabin2') {   // v1.3.0 — 친구 오두막 폴백 타일은 별도 파일(cabin2_room.webp)에서 그린다 (interiors.webp 무손실 유지)
      const im = IMG['cabin2_room']; if (!im || !im.naturalWidth) { ctx.imageSmoothingEnabled = prev; return false; }
      ctx.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
      ctx.imageSmoothingEnabled = prev; return true;
    }
    const r = (M.interiors || {})[roomKey], at = IMG['interiors']; if (!r || !at) { ctx.imageSmoothingEnabled = prev; return false; }
    ctx.drawImage(at, r[0], r[1], r[2], r[3], Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
    ctx.imageSmoothingEnabled = prev;
    return true;
  }
  function interiorRect(roomKey) { return (M.interiors || {})[roomKey] || null; }

  /* ══════════ v1.0.5 실내 가구 개별 오브젝트 (furniture.webp) + 장면(scenes) + 정원 배경 ══════════ */
  const FURN = M.furniture || {};
  function furnRect(name) { return FURN[name] || null; }
  /* 앵커 = 하단 중앙 (cx, footY). opt.sc = 배율 · opt.sy0/sy1 = 스프라이트 행 구간(px)만 잘라 그리기(의자 앉기 앞/뒤 분리) */
  function drawFurn(ctx, name, cx, footY, opt) {
    opt = opt || {}; const r = FURN[name], at = IMG['furniture']; if (!r || !at || !at.naturalWidth) return false;
    const sc = opt.sc || 1; const w = r[2] * sc, h = r[3] * sc;
    const full = !(opt.sy0 != null || opt.sy1 != null);
    const y0 = full ? 0 : Math.max(0, Math.min(r[3], opt.sy0 || 0));
    const y1 = full ? r[3] : Math.max(0, Math.min(r[3], opt.sy1 != null ? opt.sy1 : r[3]));
    if (y1 <= y0) return true;
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(at, r[0], r[1] + y0, r[2], y1 - y0, Math.round(cx - w / 2), Math.round(footY - h + y0 * sc), Math.round(w), Math.round(y1 - y0) * sc);
    ctx.imageSmoothingEnabled = prev;
    return true;
  }
  /* 실내 배경 장면(우리 집) — image px 안 room=[x,y,w,h] 가 월드 (0,0)-(pw,ph) 에 대응 */
  function sceneOf(zoneId) { const s = (M.scenes || {})[zoneId]; return s ? s : null; }
  function drawScene(ctx, zoneId, pw, ph, dx, dy, fillToY) {
    const s = sceneOf(zoneId); if (!s) return null; const at = IMG[s.img]; if (!at || !at.naturalWidth) return null;
    const kx = pw / s.room[2], ky = ph / s.room[3];
    const wx = -s.room[0] * kx, wy = -s.room[1] * ky, ww = s.imgSize[0] * kx, wh = s.imgSize[1] * ky;
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;   // v1.1.5 — 16비트 도트 크리스프(니어리스트)
    ctx.drawImage(at, 0, 0, s.imgSize[0], s.imgSize[1], Math.round(wx + dx), Math.round(wy + dy), Math.round(ww), Math.round(wh));
    // 화면 아래가 남으면 장면 맨 아랫줄(어두운 기단 띠)을 늘려 아래까지 채운다 (핫바 뒤 여백)
    if (fillToY != null && (fillToY - dy) > wy + wh) {
      const sy0 = s.imgSize[1] - 3;
      ctx.drawImage(at, 0, sy0, s.imgSize[0], 3, Math.round(wx + dx), Math.round(wy + wh + dy), Math.round(ww), Math.round(fillToY - dy - (wy + wh)) + 2);
    }
    ctx.imageSmoothingEnabled = prev;
    return { wx, wy, ww, wh, kx, ky };
  }
  /* 정원 배경 타일 — 월드 좌표 기준 1:1 타일링 (cx,cy = 카메라, vwz,vhz = 보이는 월드 크기) */
  function drawGarden(ctx, cx, cy, vwz, vhz, alpha) {
    const at = IMG['garden']; if (!at || !at.naturalWidth) return false;
    const g = (M.garden && M.garden[0]) || 768;
    const x0 = Math.floor(cx / g) * g - g, y0 = Math.floor(cy / g) * g - g;
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    for (let y = y0; y < cy + vhz + g; y += g) for (let x = x0; x < cx + vwz + g; x += g) ctx.drawImage(at, 0, 0, at.naturalWidth, at.naturalHeight, x, y, g, g);
    ctx.restore(); ctx.imageSmoothingEnabled = prev;
    return true;
  }
  /* ══════════ v1.1.7 의자 앉기 전용 스프라이트 (seat.webp · 48×64 셀 · 프리셋 12종 × 앞/뒤/왼/오른) ══════════
     v1.1.4~6 의 걷기 프레임을 잘라 얹던 방식을 버리고, images 로 새로 뽑은 앉은 자세 원화(무릎 굽힘 · 좌석 아래로 내려온 정강이 · 발)를 그대로 그린다.
     · 셀 안 엉덩이 밑면(좌석 접촉 행) = SEAT_ROW(51) — 그리기 원점(0,0) = 의자 좌석 표면의 접촉점
     · 56종 슬림 v1.1.7 서 있는 키 60행과 같은 키로 정규화, right(3열) = left(2열) 의 정확한 수평 반전 미러 */
  const SEATROW = (M.seat && M.seat.seatRow) || 51;
  const seatCache = {};
  function seatPose(o, dir) {
    const pid = presetOf(o); const d = dir === 'up' ? 'up' : dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'down';
    const key = pid + '|' + d; if (seatCache[key]) return seatCache[key];
    const im = IMG['seat'], r = M.seat && M.seat.rects && M.seat.rects[pid]; if (!im || !im.naturalWidth || !r) return null;
    const di = d === 'up' ? 1 : d === 'left' ? 2 : d === 'right' ? 3 : 0;
    const cv = document.createElement('canvas'); cv.width = CHW; cv.height = CHH;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(im, r[0] + di * CHW, r[1], CHW, CHH, 0, 0, CHW, CHH);
    return (seatCache[key] = cv);
  }
  function hasSeat(o, dir) { return !!seatPose(o, dir); }
  /* 앉은 자세 그리기 — ctx 원점(0,0)이 좌석 접촉점(엉덩이 밑면이 앉는 의자 좌석 표면)에 오도록 translate 후 호출.
     k = sc × CH_DRAW × (opt.scale||1). 셀 행 SEATROW 가 원점 y=0 에 오게 위로 올려 그린다. */
  function drawPlayerSeated(ctx, o, dir, sc, opt) {
    opt = opt || {};
    const cv = seatPose(o, dir); if (!cv) return false;
    const k = (sc || 1) * CH_DRAW * (opt.scale || 1);
    const w = CHW * k, h = CHH * k;
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, 0, 0, CHW, CHH, Math.round(-w / 2), Math.round(-SEATROW * k), Math.round(w), Math.round(h));
    ctx.imageSmoothingEnabled = prev;
    return true;
  }

  function portraitOf(id) { return M.portrait[id] || [0, 0]; }
  return { loadAll, isReady, onReady, progress: () => [loadedN, totalN], img, size, drawArt, drawArtRect, drawTerrainTile, drawTerrainEdge, edgeRect, drawNpc, drawCrop, drawPlayer, drawPlayerSeated, seatPose, hasSeat, SEAT_ROW: SEATROW, playerFrame, portraitOf, CHW, CHH, CH_DRAW, FOOT_ANCHOR, KID_SCALE, KID_IDS, npcScale, handOffset, defaultLook, normLook, playerPoses, drawShadow, drawIcon, hasIcon, iconRect, itemIcon, toolIcon, heldInfo, iconStyle, iconHtml, toolIconHtml, swordIconHtml, itemIconHtml, drawInterior, interiorRect, furnRect, drawFurn, sceneOf, drawScene, drawGarden, hasWeaponIcon, weaponIconRect, drawWeaponIcon, weaponIconStyle, weaponIconHtml, hasMonster, drawMonster, HELD_GRIP, HELD_ROT, HAND_PX, frameAlignInfo, M, PRESETS, PRESET_BY_ID, DEFAULT_PRESET, hasPreset, presetOf, TILE, ICON_CELL, ICONS, CROP_ORDER };
})();
