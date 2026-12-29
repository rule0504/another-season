/* ══════════ 《어나더 시즌》 ui.js — modals, D-1 dialogue, world map, skills, shop, cook, bundles, calendar, codex, fishing ══════════ */
window.UI = (function () {
  const D = window.AS_DATA, Wd = window.AS_WORLD;
  const $ = s => document.querySelector(s);
  const G = () => window.G;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  let modal = null, dlg = null;
  const sk = { sel: 'farm', all: false };
  const cal = { season: 0 };
  const cx = { tab: 'fish' };
  const st = { shopTab: null, cookTab: 'drink' };
  const fr = { tab: 'all' };    // v1.1.9 주민 호감도 필터 탭
  const qs = { tab: 'all' };    // v1.1.9 퀘스트 모음 분류 탭
  const bp = { sel: null };     // v1.2.0 가방(배낭) 모달 선택 슬롯
  let cust = { preset: 'm1', genderTab: 'all', dir: 'down', look: null }, custT = 0;
  let fishShown = '';
  const UI = {};

  UI.modalOpen = () => !!modal;
  UI.dlgOpen = () => !!dlg;
  UI.modalName = () => modal && modal.name;
  UI._open = (name, title, html, opts) => openModal(name, title, html, opts);

  /* ═══════ TOAST (v0.2.9 — 상단 HUD 아래 1줄 칩 1개만 · 같은 메시지는 타이머만 리셋) ═══════ */
  let toastEl = null, toastTimer = 0, toastText = '';
  function clearToast() { clearTimeout(toastTimer); if (toastEl) { toastEl.remove(); toastEl = null; toastText = ''; } toastTimer = 0; }   // v1.1.8: 예전 토스트의 예약 타이머가 새 토스트를 지우지 않게 clearTimeout
  UI.toast = function (text, cls) {
    const root = $('#toast-root'); if (!root) return;
    text = String(text == null ? '' : text);
    if (toastEl && toastText === text) {            // 같은 메시지 → 새로 쌓지 않고 타이머만 리셋
      toastEl.className = 'toast on ' + (cls || '');
      clearTimeout(toastTimer); toastTimer = setTimeout(clearToast, 2600); return;
    }
    clearTimeout(toastTimer); root.innerHTML = '';
    const d = document.createElement('div'); d.className = 'toast on ' + (cls || ''); d.textContent = text;
    root.appendChild(d); toastEl = d; toastText = text;
    toastTimer = setTimeout(clearToast, 2600);
  };
  UI.clearToast = clearToast;
  const toast = UI.toast;

  /* v1.3.1 — 혼자하기(새로 시작·불러오기·슬롯·뒤로) 경로에서는 타이틀 「👥 친구와 멀티」의 멀티 자동 입장/모달을 취소한다 */
  function cancelCoopBoot() { try { if (window.AS_COOP && window.AS_COOP.cancelBoot) window.AS_COOP.cancelBoot(); } catch (e) { } }

  /* ═══════ MODAL CORE ═══════ */
  /* v1.1.4 — 터치 관통(Ghost click) 가드: 모달/대화창이 열린 직후 250ms 동안의 클릭은 내부 버튼돼도 무시 */
  const GUARD_MS = 250;
  let modalOpenedAt = 0, dlgOpenedAt = 0;
  function installClickGuards() {
    const mr = document.getElementById('modal-root');
    if (mr && !mr.__asGuard) { mr.__asGuard = true;
      mr.addEventListener('click', e => { if (!modalOpenedAt || (performance.now() - modalOpenedAt) < GUARD_MS) { e.stopPropagation(); e.preventDefault(); } }, true);
      mr.addEventListener('pointerdown', e => { if (!modalOpenedAt || (performance.now() - modalOpenedAt) < 120) { e.stopPropagation(); } }, true);
    }
    const dr = document.getElementById('dlg-root');
    if (dr && !dr.__asGuard) { dr.__asGuard = true;
      dr.addEventListener('click', e => { if (!dlgOpenedAt || (performance.now() - dlgOpenedAt) < GUARD_MS) { e.stopPropagation(); e.preventDefault(); } }, true);
      dr.addEventListener('pointerdown', e => { if (!dlgOpenedAt || (performance.now() - dlgOpenedAt) < 120) { e.stopPropagation(); } }, true);
    }
  }
  UI.modalOpenedAt = () => modalOpenedAt;
  UI.dlgOpenedAt = () => dlgOpenedAt;
  /* v1.0.1 — 시스템 모달별 미니 픽셀 풍경 배너 (assets/art/ui/banner_<key>.webp) */
  const MODAL_BANNER = { v100_spring: 'hotspring', v100_sail: 'sail', v100_build: 'build', v100_well: 'well', v100_elev: 'mine', v100_fest: 'fest', v100_baby: 'family', v100_monument: 'monument', receipt: 'receipt' };
  function openModal(name, title, html, opts) {
    opts = opts || {}; modal = { name, opts };
    const root = $('#modal-root');
    const bn = opts.banner === false ? null : (opts.banner || MODAL_BANNER[name] || null);
    const bnHtml = bn ? `<div class="kn-banner" style="background-image:url(assets/art/ui/banner_${bn}.webp)" role="img" aria-hidden="true"></div>` : '';
    root.innerHTML = `<div class="panel${bn ? ' has-bn' : ''}" role="dialog" aria-label="${esc(title)}">
      <i class="pnl-rv tl" aria-hidden="true"></i><i class="pnl-rv tr" aria-hidden="true"></i><i class="pnl-rv bl" aria-hidden="true"></i><i class="pnl-rv br" aria-hidden="true"></i>
      <div class="pnl-blossom tl" aria-hidden="true"></div><div class="pnl-blossom br" aria-hidden="true"></div>
      <div class="pnl-ribbon"><span class="pnl-ribbon-in"><b class="panel-title">${title}</b></span></div>
      <button class="panel-close" id="m-close" aria-label="닫기">✕</button>
      <div class="panel-body" id="m-body">${bnHtml}${html}</div>
      ${opts.foot ? `<div class="panel-foot">${opts.foot}</div>` : ''}</div>`;
    root.classList.add('on'); document.body.classList.add('modal-open');
    modalOpenedAt = performance.now();
    $('#m-close').onclick = () => { if (performance.now() - modalOpenedAt >= GUARD_MS) UI.closeModal(); };
    root.onclick = e => { if (e.target === root && performance.now() - modalOpenedAt >= GUARD_MS) UI.closeModal(); };
    const body = $('#m-body'); if (body) body.scrollTop = 0;
    if (opts.onMount) opts.onMount();
  }
  UI.closeModal = function () { modal = null; const r = $('#modal-root'); if (r) { r.classList.remove('on'); r.innerHTML = ''; } document.body.classList.remove('modal-open'); };
  UI.closeTop = function () { if (modal) { UI.closeModal(); return true; } if (dlg) { closeDialogue(); return true; } return false; };

  /* ═══════ HEARTS RENDER ═══════ */
  function heartsHtml(pts) {
    let h = '';
    for (let i = 0; i < 20; i++) {
      const v = Math.max(0, Math.min(100, pts - i * 100));
      if (v >= 100) h += '<span class="heart">♥<i style="width:100%">♥</i></span>';
      else if (v >= 50) h += '<span class="heart">♥<i class="half">♥</i></span>';
      else h += '<span class="heart">♥</span>';
    }
    return h;
  }
  UI.heartsHtml = heartsHtml;

  /* ═══════ DIALOGUE (v0.2.2 — 2안 slim pop-out) ═══════ */
  function closeDialogue() {
    if (modal && modal.name === 'gift') UI.closeModal();
    dlg = null; const r = $('#dlg-root'); if (r) { r.classList.remove('on'); r.innerHTML = ''; } document.body.classList.remove('dlg-open');
  }
  UI.closeDialogue = closeDialogue;

  /* v0.2.9 64×64 도트 초상화 — NPC마다 16칸: [봄여름 4표정][가을 4표정][겨울 4표정][연애·결혼 봄여름][연애·결혼 겨울] */
  function portraitBg(id, expr) {
    const SP = window.AS_SPRITE; const M = (SP && SP.M) || { portraitCols: 16, portraitRows: 44 };
    const cols = M.portraitCols || 16, rows = M.portraitRows || 44;
    const idx = (M.portrait && M.portrait[id] != null) ? M.portrait[id] : 0;
    const p = G().state();
    const season = !p ? 0 : (p.season === 2 ? 1 : p.season === 3 ? 2 : 0);
    const rel = !p ? null : (p.married === id ? 'married' : (p.dating === id ? 'dating' : null));
    let k;
    if (rel) {
      if (season === 2) k = rel === 'dating' ? 14 : 15;
      else k = rel === 'dating' ? 12 : 13;
    } else {
      const ei = Math.max(0, ['normal', 'smile', 'blush', 'surprise'].indexOf(expr || 'normal'));
      k = season * 4 + ei;
    }
    return `background-position:${(k / (cols - 1) * 100).toFixed(3)}% ${(idx / (rows - 1) * 100).toFixed(3)}%`;
  }
  UI.portraitBg = portraitBg;
  /* shrink the dialogue text until it fits the fixed 31.5% bar (never overflow the box) */
  function fitDialogue() {
    const root = $('#dlg-root'); if (!root) return;
    const main = root.querySelector('.dlg-main'), text = root.querySelector('.dlg-text');
    if (!main || !text) return;
    text.style.fontSize = ''; text.classList.remove('clamped');
    let guard = 0;
    while (main.scrollHeight > main.clientHeight + 1 && guard < 10) {
      guard++;
      const cs = parseFloat(getComputedStyle(text).fontSize);
      if (cs <= 10.5) break;
      text.style.fontSize = (cs - 0.6).toFixed(1) + 'px';
    }
    if (main.scrollHeight > main.clientHeight + 1) text.classList.add('clamped');
  }
  UI.fitDialogue = fitDialogue;
  function renderDialogue() {
    if (!dlg) return;
    const v = dlg.npc.v, p = G().state(); const pts = G().heartsPts(v.id);
    let choices;
    if (dlg.mode === 'confess') choices = [
      { k: 'decline', t: '조금 더 생각해 볼게요', aria: '조금 더 생각해 볼게요', cls: 'ghost wide', fn: declineConfess },
      { k: 'accept', t: '네, 좋아요! 💕', aria: '네, 좋아요!', cls: 'pink wide', fn: acceptConfess },
    ];
    else if (dlg.mode === 'propose') choices = [
      { k: 'decline', t: '아직은 조금…', aria: '아직은 조금…', cls: 'ghost wide', fn: declinePropose },
      { k: 'accept', t: '네, 결혼해요! 💍', aria: '네, 결혼해요!', cls: 'pink wide', fn: acceptPropose },
    ];
    else {
      choices = [
        { k: 'talk', t: '💬 대화', aria: '더 이야기하기', cls: '', fn: moreTalk },
        { k: 'gift', t: '🎁 선물', aria: '선물 주기', cls: '', fn: () => openGiftPicker(v) },
      ];
      const sp = [];
      // v1.3.0 — 멀티 연애/결혼 선점: 다른 플레이어가 연인이거나 배우자인 주민은 고백·청혼·추억 버튼을 막는다
      const coopLocked = !!(window.AS_COOP && window.AS_COOP.isBlockedPartner && window.AS_COOP.isBlockedPartner(v.id));
      if (!coopLocked) {
        if (v.romance && pts >= 700 && !p.dating && !p.married) sp.push({ k: 'confess', t: '💗 고백', aria: '고백하기', cls: 'pink', fn: askConfess });
        if (v.romance && p.dating === v.id && !p.married && pts >= 1400) sp.push({ k: 'propose', t: '💍 청혼', aria: '청혼하기', cls: 'pink', fn: askPropose });
        if (p.married === v.id && pts >= 2000 && !p.special[v.id]) sp.push({ k: 'special', t: '💕 추억', aria: '특별한 추억 나누기', cls: 'pink', fn: doSpecial });
      }
      if (sp.length) choices.push(...sp, { k: 'close', t: '닫기', aria: '그만 이야기하기', cls: 'ghost', fn: closeDialogue });
      else choices.push({ k: 'close', t: '닫기', aria: '그만 이야기하기', cls: 'ghost wide', fn: closeDialogue });
    }
    const sub = [];
    if (dlg.extra) sub.push(`<div class="dlg-extra">${dlg.extra}</div>`);
    if (dlg.aff) sub.push(`<div class="dlg-aff ${dlg.affCls || ''}">${dlg.aff}</div>`);
    const lockTxt = (window.AS_COOP && window.AS_COOP.partnerLockText) ? window.AS_COOP.partnerLockText(v.id) : '';
    if (lockTxt) sub.push(`<div class="dlg-lock" data-coop-lock="1">💘 ${lockTxt}</div>`);
    const root = $('#dlg-root');
    root.innerHTML = `<div class="dlg"><div class="dlg-inner">
      <div class="dlg-pic-wrap" role="img" aria-label="${esc(v.name)}"><div class="dlg-pic exp-${dlg.expr || 'normal'}" style="${portraitBg(v.id, dlg.expr)}"></div><i class="dlg-bloom b1">🌸</i><i class="dlg-bloom b2">🌸</i></div>
      <div class="dlg-main">
        <div class="dlg-badge">
          <div class="dlg-badge-row"><span class="dlg-name">${esc(v.name)}</span><span class="dlg-job">${esc(v.job)}</span><span class="dlg-rel">${v.romance ? '💕 연애 가능' : '🏡 주민'}</span></div>
          <div class="dlg-hearts" aria-label="호감도 ${(pts / 100).toFixed(1)} / 20">${heartsHtml(pts)}</div>
        </div>
        <div class="dlg-text">${dlg.text}</div>
        ${sub.length ? `<div class="dlg-sub">${sub.join('')}</div>` : ''}
      </div>
      <div class="dlg-choices">${choices.map((c, i) => `<button class="dlg-choice ${c.cls || ''}" data-act="${c.k}" data-i="${i}" aria-label="${esc(c.aria || c.t)}">${c.t}</button>`).join('')}</div>
    </div></div>`;
    const wasOpen = root.classList.contains('on');
    root.classList.add('on'); document.body.classList.add('dlg-open');
    if (!wasOpen) dlgOpenedAt = performance.now();
    root.querySelectorAll('.dlg-choice').forEach(b => b.onclick = () => choices[+b.dataset.i].fn());
    fitDialogue();
  }
  UI.openDialogue = function (npc) {
    const v = npc.v, p = G().state();
    const slot = p.time < 720 ? 0 : p.time < 1020 ? 1 : 2;
    const first = !p.talked[v.id];
    if (first) { p.talked[v.id] = true; G().addAff(v.id, 15); G().save(); if (window.AS100 && window.AS100.onGreeted) { try { window.AS100.onGreeted(v.id); } catch (e) { } } }
    const greet = pick(D.DLG[['greetM', 'greetA', 'greetE'][slot]]).replace(/\{p\}/g, p.p.name);
    const bday = v.bday[0] === p.season && v.bday[1] === p.day;
    const fest = G().festivalToday();
    let extra = '';
    if (bday) extra = pick(D.DLG.bday).replace(/\{p\}/g, p.p.name);
    else if (fest && Math.random() < 0.7) extra = pick(D.DLG.festival).replace('{fest}', fest.name);
    else if (p.weather === 'rain' && Math.random() < 0.65) extra = pick(D.DLG.rain);
    const line = pick(v.lines);
    let text = p.married === v.id ? pick(D.DLG.marriedGreet).replace(/\{p\}/g, p.p.name) + ' ' + line : `${greet} ${line}`;
    const relNow = p.married === v.id ? 'married' : (p.dating === v.id ? 'dating' : null);
    const ex0 = relNow ? 'smile' : (v.romance && G().heartsPts(v.id) >= 700 && Math.random() < 0.45 ? 'smile' : 'normal');
    dlg = { npc, text, extra, aff: first ? '호감도 +15 · 오늘 첫 인사' : '', affCls: '', mode: 'idle', expr: ex0 };
    renderDialogue();
  };
  function moreTalk() {
    const v = dlg.npc.v, p = G().state(); const pts = G().heartsPts(v.id);
    dlg.text = Math.random() < 0.6 ? pick(v.lines) : pick(D.DLG.talkAgain); dlg.extra = ''; dlg.aff = ''; dlg.affCls = ''; dlg.mode = 'idle';
    dlg.expr = (v.romance && (p.dating === v.id || p.married === v.id) && Math.random() < 0.5) ? 'blush' : (Math.random() < 0.45 || pts >= 1400 ? 'smile' : 'normal');
    renderDialogue();
  }
  function openGiftPicker(v) {
    const p = G().state(); const ids = Object.keys(p.inv).filter(id => p.inv[id] > 0);
    const html = ids.length ? `<p style="margin:0 0 8px;font-size:12px;color:#7a5632">${esc(v.name)}님께 드릴 선물을 선택하세요. (하루 1회)</p>
      <div class="list-grid">${ids.map(id => { const it = D.ITEMS[id]; return `<button class="card" data-gift="${id}"><div class="ci">${iconOf(id, 40)}</div><div class="cn"><b>${esc(it.name)}</b><small>보유 ×${p.inv[id]}</small></div></button>`; }).join('')}</div>`
      : `<div class="empty-note">🎒 가진 아이템이 없어요. 채집하거나 상점가에서 사 와요!</div>`;
    openModal('gift', `🎁 ${esc(v.name)}님께 선물`, html, {
      onMount() {
        document.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => giveGift(v, b.dataset.gift));
      }
    });
  }
  function giveGift(v, id) {
    const p = G().state();
    if (p.gifted[v.id]) { dlg.text = pick(D.DLG.noGiftToday); dlg.extra = ''; dlg.aff = ''; dlg.affCls = ''; closeModal(); renderDialogue(); return; }
    if (!G().removeItem(id, 1)) return;
    p.gifted[v.id] = true;
    const it = D.ITEMS[id];
    let kind = v.loves.includes(id) ? 'love' : v.likes.includes(id) ? 'like' : v.hates.includes(id) ? 'hate' : 'neutral';
    if (window.AS100) window.AS100.noteGift(v.id, id, kind);
    let pts = { love: 100, like: 60, neutral: 20, hate: -30 }[kind];
    if (['drink', 'wine', 'tea', 'coffee', 'food'].includes(it.cat) && G().perk('cook12b')) pts *= 2;
    G().addAff(v.id, pts);
    const tpl = { love: D.DLG.giftLove, like: D.DLG.giftLike, neutral: D.DLG.giftNeutral, hate: D.DLG.giftDislike }[kind];
    const total = G().heartsPts(v.id) / 100;
    dlg.text = pick(tpl).replace('{item}', it.name).replace(/\{item\}/g, it.name).replace(/\{p\}/g, p.p.name);
    dlg.extra = ''; dlg.mode = 'idle';
    const relNow = p.married === v.id || p.dating === v.id;
    dlg.expr = kind === 'love' ? (relNow ? 'blush' : 'smile') : kind === 'like' ? 'smile' : kind === 'hate' ? 'surprise' : 'normal';
    dlg.aff = `호감도 ${pts > 0 ? '+' : ''}${pts} → ${total.toFixed(1)} / 20 ❤`; dlg.affCls = pts > 0 ? '' : 'bad';
    UI.closeModal(); G().save(); renderDialogue();
  }
  function lockBlocked(v) { if (window.AS_COOP && window.AS_COOP.isBlockedPartner && window.AS_COOP.isBlockedPartner(v.id)) { toast('🔒 ' + window.AS_COOP.partnerLockText(v.id), 'bad'); if (dlg) renderDialogue(); return true; } return false; }
  function askConfess() { const v = dlg.npc.v; if (lockBlocked(v)) return; dlg.text = pick(D.DLG.confessAsk).replace(/\{p\}/g, G().state().p.name); dlg.extra = ''; dlg.aff = ''; dlg.affCls = ''; dlg.mode = 'confess'; dlg.expr = 'blush'; renderDialogue(); }
  function acceptConfess() { const v = dlg.npc.v, p = G().state(); if (lockBlocked(v)) return; p.dating = v.id; if (window.AS_COOP && window.AS_COOP.claimPartner) window.AS_COOP.claimPartner(v.id, 'dating'); G().addAff(v.id, 200); if (window.AS100) window.AS100.addPhoto('confess_' + v.id, '💕 고백 — ' + v.name, v.name + '와(과) 처음 마음을 나눈 날. 벚꽃이 흩날리는 언덕 위에서 둘만의 약속을 했다.', '💐'); dlg.text = pick(D.DLG.confessYes).replace(/\{p\}/g, p.p.name); dlg.extra = ''; dlg.aff = '💕 연인 관계가 되었습니다 (+200 호감도)'; dlg.affCls = ''; dlg.mode = 'idle'; dlg.expr = 'blush'; toast(`💕 ${v.name}와(과) 사귀기 시작했어요!`, 'love'); G().save(); renderDialogue(); }
  function declineConfess() { dlg.text = pick(D.DLG.confessNo); dlg.extra = ''; dlg.aff = ''; dlg.affCls = ''; dlg.mode = 'idle'; dlg.expr = 'surprise'; renderDialogue(); }
  function askPropose() { const v = dlg.npc.v; if (lockBlocked(v)) return; dlg.text = pick(D.DLG.proposeAsk).replace(/\{p\}/g, G().state().p.name); dlg.extra = ''; dlg.aff = ''; dlg.affCls = ''; dlg.mode = 'propose'; dlg.expr = 'blush'; renderDialogue(); }
  function acceptPropose() { const v = dlg.npc.v, p = G().state(); if (lockBlocked(v)) return; p.married = v.id; p.dating = v.id; if (window.AS_COOP && window.AS_COOP.claimPartner) window.AS_COOP.claimPartner(v.id, 'married'); G().addAff(v.id, 200); if (window.AS100) window.AS100.addPhoto('wed_' + v.id, '💍 결혼 — ' + v.name, '평생을 함께하기로 맹세한 날. 마을 사람들의 박수와 꽃잎이 쏟아졌다.', '💒'); dlg.text = pick(D.DLG.proposeYes).replace(/\{p\}/g, p.p.name); dlg.extra = ''; dlg.aff = '💍 부부가 되었습니다 (+200 호감도)'; dlg.affCls = ''; dlg.mode = 'idle'; dlg.expr = 'blush'; toast(`💍 ${v.name}와 결혼했어요!`, 'love'); G().save(); renderDialogue(); }
  function declinePropose() { dlg.text = pick(D.DLG.proposeNo); dlg.extra = ''; dlg.aff = ''; dlg.affCls = ''; dlg.mode = 'idle'; renderDialogue(); }
  function doSpecial() { const v = dlg.npc.v, p = G().state(); p.special[v.id] = true; if (window.AS100) window.AS100.addPhoto('special_' + v.id, '💕 특별한 추억 — ' + v.name, v.name + '와(과) 별빛 아래서 나눈 20하트 특별한 하루.', '🌙'); dlg.text = pick(D.DLG.special._default); dlg.extra = ''; dlg.aff = '🌸 20하트 부부 특별 이벤트 완료!'; dlg.affCls = ''; dlg.mode = 'idle'; dlg.expr = 'blush'; toast(`🌸 ${v.name}와의 특별한 추억이 마음에 남았어요`, 'love'); G().save(); renderDialogue(); }

  /* ═══════ WORLD MAP (v1.1.9 — 원클릭 순간이동(텔레포트) 제거 · 순수 지도 안내: 위치·주요 시설·지금 이 구역의 주민) ═══════ */
  const ZONE_FACIL = {
    farm: ['🏡 우리 집(침대·주방) · 📦 출하 상자 · 📮 우체통', '🌿 무너진 옛 온실(복원 터) · 🏗️ 건설 의뢰 표지판 · 💧 우물 터', '🚣 청록 호수 나무 부두 · 🌸 들꽃 벌판'],
    orchard: ['🐄 축사 · 🌿 온실 · 🐝 벌통 · 🍎 사과·복숭아 과수원', '🌊 개울 · 🐑 양·소·닭 목장'],
    hill: ['🔭 별빛 천문대 · 🍷 양조장 · 🧪 연금술사 오두막', '⛏️ 별빛 광산 입구 · ⚔️ 헌터 길드 부스 · ♨️ 별빛 온천'],
    square: ['🏛️ 마을 회관(축제·달력) · 📖 도서관(도감·박물관)', '⛲ 분수대 · 🌸 벚꽃 성소 · 🌳 천년 벚꽃나무 · 🎪 축제 광장'],
    shops: ['🛍️ 잡화점 · 🥖 베이커리 · 💐 꽃집 · ⚒️ 대장간 · 🪑 가구공방 · 🫖 티하우스', '🐫 주말 보따리 상인 마차'],
    harbor: ['🗼 등대 · 🛏️ 달빛 여관 · 🎣 낚시점 · ⚓ 부두 · 🏖️ 모래사장', '⛵ 피터 선장의 보물섬 항해'],
    island: ['🏝️ 피터 선장의 항해로 열리는 미개척 섬 (다음 업데이트 예정)'],
  };
  UI.openMap = function () {
    const p = G().state(); if (!p) return;
    const curHome = Wd.homeOf(p.zone);   // v0.2.7 실내에 있으면 그 건물이 있는 야외 구역을 현재 위치로 표시
    const hereName = Wd.ZONES[p.zone].name;
    const locs = (window.AS100 && window.AS100.npcLocationsForMap) ? window.AS100.npcLocationsForMap() : ((window.AS100 && window.AS100.npcLocationsNow) ? window.AS100.npcLocationsNow() : {});
    const detailHtml = (zid) => {
      const z = Wd.MAP_ZONES.find(x => x.id === zid); if (!z) return '';
      const here = z.id === curHome; const list = locs[z.id] || [];
      const facs = (ZONE_FACIL[z.id] || []).map(t => `<div>${t}</div>`).join('');
      return `<div class="md-head"><span class="md-emoji">${z.emoji}</span><b>${esc(z.name)}</b>${here ? '<span class="md-here">📍 현재 위치</span>' : z.locked ? '<span class="md-lock">🔒 준비 중</span>' : ''}</div>
        <div class="md-desc">${esc(z.desc)}</div>
        <div class="md-sec"><span class="md-k">🏛️ 주요 시설</span>${facs}</div>
        <div class="md-sec"><span class="md-k">🧑‍🌾 지금 이 시간대 주민 ${list.length}명</span>${list.length ? `<div class="md-npcs">${list.map(v => `<span class="md-npc ${v.romance ? 'rom' : ''}">${esc(v.name)}</span>`).join('')}</div>` : '<div class="md-none">지금은 이 구역에 주민이 없어요</div>'}</div>`;
    };
    const html = `<div class="map-layout">
      <div class="map-wrap"><div class="map-stage"><img src="assets/worldmap.webp" alt="벚꽃 해안 계곡 전체 지도" draggable="false">
      ${Wd.MAP_ZONES.map(z => {
        const here = z.id === curHome;
        return `<button class="map-hot ${here ? 'here' : ''} ${z.locked ? 'locked' : ''}" data-mz="${z.id}" style="left:${z.x}%;top:${z.y}%" title="${esc(z.name)}">
          <span class="pin ${here ? 'here' : z.locked ? 'locked' : ''}"><span>${here ? '📍' : z.emoji}</span></span><span class="lab">${here ? '📍 ' : ''}${esc(z.name)}${z.locked ? ' 🔒' : ''}</span></button>`;
      }).join('')}</div></div>
      <div class="map-side">
        <div class="map-detail" id="map-detail" data-mzd="${curHome}">${detailHtml(curHome)}</div>
        <div class="map-list">${Wd.MAP_ZONES.map(z => { const here = z.id === curHome; return `<button class="map-item ${here ? 'here' : ''} ${z.locked ? 'locked' : ''}" data-mz2="${z.id}"><span class="mi">${z.emoji}</span><span class="mt"><b>${esc(z.name)}</b><small>${esc(z.desc)}</small></span><span class="ms">${here ? '현재 위치' : z.locked ? '🔒 준비 중' : '안내 보기'}</span></button>`; }).join('')}</div>
        <div class="map-info"><span class="paused-tag">📍 ${esc(hereName)}${Wd.ZONES[p.zone].interior ? ` (${esc(Wd.ZONES[curHome].name)} 안)` : ''} · 지도 안내 · 걸어서 이동 · 핀/목록을 누르면 구역 안내를 보여줘요 · 🕰️ 여는 동안 시간은 멈춰요</span></div>
      </div></div>`;
    openModal('map', '🗺️ 벚꽃 해안 계곡 전체 지도', html, {
      onMount() {
        /* v1.1.9 — 핀·목록 클릭은 텔레포트가 아니라 구역 안내(위치·주요 시설·주민)만 보여준다. 이동은 문·경계·부두로 걸어서! */
        const showZone = (zid) => {
          const z = Wd.MAP_ZONES.find(x => x.id === zid); if (!z) return;
          const box = document.querySelector('#map-detail'); if (box) { box.innerHTML = detailHtml(zid); box.dataset.mzd = zid; }
          const here = z.id === curHome;
          toast(`📍 ${z.name} · ${z.locked ? z.desc : here ? '현재 이곳에 있어요 (지금 시간대 주민 ' + ((locs[z.id] || []).length) + '명)' : '지도 안내 — 걸어서 이동해요 (주민 ' + ((locs[z.id] || []).length) + '명)'}`, '');
        };
        document.querySelectorAll('[data-mz2]').forEach(b => b.onclick = () => showZone(b.dataset.mz2));
        document.querySelectorAll('[data-mz]').forEach(b => b.onclick = () => showZone(b.dataset.mz));
      }
    });
  };

  /* ═══════ SKILLS ═══════ */
  function perkCard(pk, open) {
    return `<div class="perk ${open ? 'unlocked' : 'locked'}"><div class="pico">${pk.emoji}</div><b>${esc(pk.name)}</b><small>${esc(pk.desc)}</small><span class="chk">✓</span></div>`;
  }
  UI.openSkills = function () {
    const p = G().state(); if (!p) return;
    const skill = D.SKILLS.find(s => s.id === sk.sel) || D.SKILLS[0]; const info = G().skillInfo(skill.id);
    let body;
    if (sk.all) {
      body = `<div class="sk-all">${D.SKILLS.map(s => { const inf = G().skillInfo(s.id); return `<div class="sk-all-card"><h4><span>${s.emoji} ${s.name}</span><span style="font-size:11px">Lv.${inf.lv}/12</span></h4><div class="sk-all-mini">${s.perks.map(pk => `<span class="${inf.lv >= pk.lv ? 'u' : ''}" title="${esc(pk.desc)}">${pk.emoji} ${esc(pk.name)}</span>`).join('')}</div></div>`; }).join('')}</div>`;
    } else {
      body = `<div class="skills-grid">
        <div class="sk-list">${D.SKILLS.map(s => { const inf = G().skillInfo(s.id); const pct = Math.min(100, inf.lv >= 12 ? 100 : inf.cur / inf.need * 100); return `<button class="sk-row ${s.id === sk.sel ? 'on' : ''}" data-sk="${s.id}"><div class="sk-ico">${s.emoji}</div><div class="sk-info"><div class="sk-name"><span>${esc(s.name)}</span><small>Lv.${inf.lv} / 12</small></div><div class="sk-bar"><i style="width:${pct}%"></i></div><div class="sk-xp">${inf.lv >= 12 ? 'MAX' : inf.cur + ' / ' + inf.need} XP</div></div></button>`; }).join('')}</div>
        <div class="sk-tree"><div class="sk-tree-head">${skill.emoji} ${esc(skill.name)} 전체 특전 · Lv.${info.lv}/12</div>
          ${[4, 8, 12].map(lv => `<div class="tier"><div class="tier-badge ${info.lv >= lv ? 'open' : ''}">Lv.${lv}<small>${info.lv >= lv ? '해금' : '잠김'}</small></div>${skill.perks.filter(k => k.lv === lv).map(k => perkCard(k, info.lv >= lv)).join('')}</div>`).join('')}
        </div></div>`;
    }
    const foot = `<div class="tabs" style="margin:0"><button class="tab ${sk.all ? '' : 'on'}" data-skall="0">숙련도별 특전</button><button class="tab ${sk.all ? 'on' : ''}" data-skall="1">전체 36 특전</button></div><span class="paused-tag">특전은 Lv.4 · Lv.8 · Lv.12에서 2개씩 열려요 · 총 36개</span>`;
    openModal('skills', '⭐ 생활 숙련도', body, { foot, onMount() {
      document.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { sk.sel = b.dataset.sk; sk.all = false; UI.openSkills(); });
      document.querySelectorAll('[data-skall]').forEach(b => b.onclick = () => { sk.all = b.dataset.skall === '1'; UI.openSkills(); });
    } });
  };

  /* ═══════ v0.2.6: 별도 가방(36칸 인벤토리) 창 제거 — 소지품은 12칸 통합 핫바로 ═══════ */
  const CAT_ORDER = ['crop', 'seed', 'forage', 'fish', 'mineral', 'artifact', 'material', 'food', 'drink', 'wine', 'tea', 'coffee', 'junk'];
  const CAT_NAME = { crop: '작물', seed: '씨앗', forage: '채집', fish: '물고기', mineral: '광물', artifact: '유물', material: '재료', food: '음식', drink: '음료', wine: '술', tea: '차', coffee: '커피', junk: '기타', sprinkler: '제작' };
  const EAT_CATS = ['food', 'drink', 'wine', 'tea', 'coffee'];
  function iconOf(id, size) { const SP = window.AS_SPRITE; return (SP && SP.itemIconHtml) ? SP.itemIconHtml(id, size || 32) : (D.ITEMS[id] ? D.ITEMS[id].emoji : ''); }
  UI.iconOf = iconOf;

  /* ═══════ v0.2.6: 제작(크래프팅) — 스프링클러 3종 (상점 판매 X · 광석으로 직접 제작) ═══════ */
  UI.openCraft = function () {
    const p = G().state(); if (!p) return;
    const SP = window.AS_SPRITE;
    const cards = D.SPRINKLER_ORDER.map(id => {
      const sp = D.SPRINKLERS[id];
      const can = Object.keys(sp.ing).every(k => (p.inv[k] || 0) >= sp.ing[k]);
      const ing = Object.keys(sp.ing).map(k => { const have = p.inv[k] || 0, need = sp.ing[k]; return `<span class="pill ${have >= need ? 'good' : 'bad'}">${iconOf(k, 16)} ${esc(D.ITEMS[k].name)} ${have}/${need}</span>`; }).join(' ');
      const own = p.inv[id] || 0;
      return `<div class="craft-card ${can ? 'can' : ''}" data-craft-card="${id}">
        <div class="craft-ico">${SP.iconHtml(sp.icon, 64)}</div>
        <div class="craft-info"><b>${esc(sp.name)} ${own ? `<span class="pill gold">보유 ×${own}</span>` : ''}</b>
          <small>${esc(sp.desc)} · 범위 ${sp.cells}칸</small>
          <div class="craft-ing">${ing}</div></div>
        <div class="craft-act"><button class="mini-btn" data-craft-spr="${id}" ${can ? '' : 'disabled'}>제작</button></div>
      </div>`;
    }).join('');
    const placed = Object.keys(p.sprinklers || {}).length;
    const html = `<div class="craft-note">🛠 스프링클러는 <b>상점에서 팔지 않아요</b>. 광석을 모아 여기서 직접 제작한 뒤, <b>12칸 핫바의 아이템 칸(7~12번)에서 골라 밭 타일에 설치</b>하세요. 매일 아침 설치한 스프링클러 범위의 밭에 자동으로 물이 뿌려져요.</div>
      <div class="craft-list">${cards}</div>
      <div class="craft-foot-note">설치된 스프링클러: <b>${placed}개</b> · 핫바에서 스프링클러를 고르고 밭 타일을 바라본 채 【행동】 버튼!</div>`;
    openModal('craft', '🛠 제작 — 스프링클러', html, {
      foot: `<span class="paused-tag">보유 광석: ${iconOf('copper', 24)}구리 ${p.inv.copper || 0} · ${iconOf('iron', 24)}철 ${p.inv.iron || 0} · ${iconOf('goldore', 24)}금 ${p.inv.goldore || 0} · ${iconOf('starcrystal', 24)}별빛수정 ${p.inv.starcrystal || 0}</span><span>💰 보유 골드: <b class="gold-tag">${p.gold.toLocaleString()} G</b></span>`,
      onMount() {
        document.querySelectorAll('[data-craft-spr]').forEach(b => b.onclick = () => craftSprinkler(b.dataset.craftSpr));
      }
    });
  };
  function craftSprinkler(id) {
    const p = G().state(); const sp = D.SPRINKLERS[id]; if (!sp) return;
    if (!Object.keys(sp.ing).every(k => (p.inv[k] || 0) >= sp.ing[k])) { toast('재료가 부족해요', 'bad'); return; }
    Object.keys(sp.ing).forEach(k => G().removeItem(k, sp.ing[k]));
    G().addItem(id, 1, { silent: true }); G().save(); G().buildHotbar();
    toast(`🛠 ${sp.name} 제작 완료! 12칸 핫바 아이템 칸에 들어왔어요`, 'good');
    UI.openCraft();
  }

  /* ═══════ SHIPPING BIN ═══════ */
  UI.openShip = function () {
    const p = G().state(); if (!p) return;
    const ids = Object.keys(p.inv).filter(id => p.inv[id] > 0 && D.ITEMS[id] && D.ITEMS[id].cat !== 'seed' && D.ITEMS[id].sell > 0).sort((a, b) => G().sellPrice(b) - G().sellPrice(a));
    const list = ids.length ? `<div class="list-grid">${ids.map(id => { const it = D.ITEMS[id]; const sp = G().sellPrice(id); return `<div class="card"><div class="ci">${iconOf(id, 40)}</div><div class="cn"><b>${esc(it.name)}</b><small>×${p.inv[id]} · 개당 <span class="gold-tag">${sp} G</span></small><div style="display:flex;gap:4px;margin-top:4px"><button class="mini-btn" data-sell="1" data-id="${id}">1개</button><button class="mini-btn" data-sell="all" data-id="${id}">전부</button></div></div></div>`; }).join('')}</div>`
      : `<div class="empty-note">📦 출하할 물건이 없어요. 작물·물고기·광물·요리를 가져와 출하해 보세요!</div>`;
    openModal('ship', '📦 출하 상자', `<p style="margin:0 0 8px;font-size:12px;color:#7a5632">물건을 출하하면 바로 골드로 바뀌어요. (특전 보너스 반영)</p>${list}`,
      { foot: `<span>💰 보유 골드: <b class="gold-tag">${p.gold.toLocaleString()} G</b></span><span class="paused-tag">누적 출하 ${p.shipped.toLocaleString()} G</span>`, onMount() {
        document.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => {
          const id = b.dataset.id, s = G().state(); const n = b.dataset.sell === 'all' ? s.inv[id] : 1; if (!n) return;
          if (window.AS100) { window.AS100.shipSell(id, n); return; }
          const gain = G().sellPrice(id) * n; G().removeItem(id, n); s.gold += gain; s.shipped += gain; G().save();
          toast(`📦 ${D.ITEMS[id].name} ×${n} 출하! +${gain.toLocaleString()} G`, 'gold'); UI.openShip();
        });
      } });
  };

  /* ═══════ SHOP (v0.2.6: 대장간 5단계 도구 강화 · 헌터 길드 검 상점) ═══════ */
  function cardHtml(c) {
    return `<div class="card"><div class="ci">${c.icon}</div><div class="cn"><b>${esc(c.name)}</b> <small class="gold-tag">${c.price} G</small> ${c.badge || ''}<br><small>${esc(c.desc || '')}</small>${c.sub ? `<br><small>${c.sub}</small>` : ''}</div><div class="cb"><button class="mini-btn" data-buy="${c.id}" ${c.disabled ? 'disabled' : ''}>구매</button></div></div>`;
  }
  /* 브리아나 대장간 — 괭이·물뿌리개·도끼·곡괭이 4종 × 5단계(기본→구리→철→금→별빛) · v1.1.4 티어별 광물 재료 소모 */
  function matPill(id, need) {
    const p = G().state(); const have = (p.inv[id] || 0); const it = D.ITEMS[id] || {}; const ok = have >= need;
    const ic = window.AS_SPRITE && window.AS_SPRITE.itemIconHtml ? window.AS_SPRITE.itemIconHtml(id, 16) : '';
    return `<span class="mat-pill ${ok ? 'ok' : 'lack'}" data-mat="${id}">${ic}${esc(it.name || id)} <b>${have}/${need}</b></span>`;
  }
  function renderForge(p) {
    const SP = window.AS_SPRITE;
    const rows = D.TIERABLE.map(tool => {
      const tl = D.TOOLS.find(t => t.id === tool); const cur = G().tierOf(tool);
      const pips = D.TIER_NAMES.map((nm, t) => {
        const ic = SP.toolIconHtml(tool, t, 32);
        return `<div class="tier-pip ${t === cur ? 'cur' : ''} ${t < cur ? 'past' : ''} ${t === 4 ? 'star' : ''}" data-piptier="${t}" title="${nm} · ${esc(D.TIER_DESC[tool][t])}">${ic}<span>${nm}</span></div>`;
      }).join('');
      let act;
      if (cur >= 4) act = `<span class="pill good">MAX ✓</span>`;
      else {
        const price = D.TIER_PRICE[tool][cur + 1]; const mats = D.TIER_MATS[cur + 1] || {};
        const canGold = p.gold >= price; const canMats = Object.keys(mats).every(k => (p.inv[k] || 0) >= mats[k]);
        const matHtml = Object.keys(mats).map(k => matPill(k, mats[k])).join('');
        act = `<button class="mini-btn forge-up" data-tierup="${tool}" data-tier="${cur + 1}" ${(canGold && canMats) ? '' : 'disabled'}>${D.TIER_NAMES[cur + 1]} 강화<small>💰 ${price.toLocaleString()} G</small></button><div class="forge-mats" data-forge-mats="${tool}">${matHtml}</div>`;
      }
      return `<div class="forge-row" data-forge-row="${tool}">
        <div class="forge-name"><div class="forge-ic">${SP.toolIconHtml(tool, cur, 32)}</div><b>${esc(tl.name)}</b><small>${esc(D.TIER_DESC[tool][cur])}</small></div>
        <div class="forge-track">${pips}</div>
        <div class="forge-act">${act}</div>
      </div>`;
    }).join('');
    return `<div class="forge-note">🔨 브리아나 대장간 · 도구 5단계 강화 — <b>괭이 · 물뿌리개 · 도끼 · 곡괭이</b> 4종만. 기본 → 구리 → 철 → 금 → 별빛<br><b>⛏️ 강화 재료: 구리 → 🧱 구리 주괴 ×3 · 철 → ⛓️ 철 주괴 ×3 · 금 → 🪙 금 주괴 ×3 · 별빛 → ✨ 별빛 수정 ×2</b> (용광로에서 광석→주괴 제련!)</div>
      <div class="forge-list">${rows}</div>
      <div class="forge-total">⚠️ 곡괭이·도끼가 <b>2단계(철)</b>부터 고급 광맥·고급 통나무 해금 · <b>4단계(별빛)</b> 곡괭이는 별빛 광맥을 캘 수 있어요!</div>`;
  }
  UI.openShop = function (shopId, tab) {
    const p = G().state(); if (!p) return;
    const shop = D.SHOPS[shopId]; if (!shop) return;
    if (tab) st.shopTab = tab; if (!st.shopTab || !shop.tabs.includes(st.shopTab)) st.shopTab = shop.tabs[0];
    const cur = st.shopTab;
    const tabs = shop.tabs.map(t => `<button class="tab ${t === cur ? 'on' : ''}" data-shtab="${t}">${D.SHOP_TABS.find(x => x.id === t).name}</button>`).join('');
    let bodyHtml = '';
    if (cur === 'forge') {
      bodyHtml = renderForge(p);
    } else if (cur === 'sword') {
      const SP = window.AS_SPRITE;
      const ids = shop.sword || [];
      const owned = p.weapons || [];
      const T = D.WEAPON_TIERS;
      const curSw = p.sword ? D.SWORDS[p.sword] : null;
      const cards = ids.map(id => {
        const sw = D.SWORDS[id]; const own = owned.includes(id) || p.sword === id; const eq = p.sword === id;
        return `<div class="card wep-card t${sw.tier}"><div class="ci">${SP.swordIconHtml(id, 40)}</div><div class="cn"><b>${esc(sw.name)}</b> <span class="wtier t${sw.tier}">${sw.tierEmoji} ${sw.tierName}</span> <small class="gold-tag">${sw.price ? sw.price.toLocaleString() + ' G' : '비매품'}</small><br><small>${esc(sw.familyName)} · ${esc(sw.desc)}</small><br><small class="wfrom">획득: ${esc(sw.from)}</small>${eq ? '<br><span class="pill good">장착 중 ✓</span>' : own ? '<br><span class="pill">보유 중</span>' : ''}</div><div class="cb">${own && !eq ? `<button class="mini-btn" data-equip="${id}">장착</button>` : `<button class="mini-btn" data-buy="${id}" ${(own || !sw.price) ? 'disabled' : ''}>${own ? '장착 중' : sw.price ? '구매' : '비매품'}</button>`}</div></div>`;
      }).join('');
      const ownCards = owned.length ? owned.map(id => { const sw = D.SWORDS[id]; if (!sw) return ''; const eq = p.sword === id; return `<div class="wep-own t${sw.tier} ${eq ? 'on' : ''}" data-ownwep="${id}"><div class="wep-ic">${SP.swordIconHtml(id, 34)}</div><div class="wep-tt"><b>${esc(sw.name)}</b><small>${sw.tierEmoji} ${sw.tierName} · ${esc(sw.familyName)} · ${esc(sw.desc)}</small></div><button class="mini-btn" data-equip="${id}" ${eq ? 'disabled' : ''}>${eq ? '장착 중 ✓' : '장착'}</button></div>`; }).join('') : '';
      bodyHtml = `<div class="tabs" style="margin-bottom:8px">${tabs}</div>
        <div class="guild-note">⚔️ ${shopId === 'guild' ? '헌터 길드 상점' : '잡화점 원거리 무기'} — <b>무기 4계열 × 5등급 (20종)</b> · 직검(균형) · 단검(공속 2배·치명) · 둔기(넉백·기절) · 원거리(새총·활·석궁)<br>등급: ${T.map(t => `<span class="wtier t${t.id}">${t.emoji} ${t.name}</span>`).join(' ')} — 희귀·영웅·전설 무기는 광산·유적 보스와 보물상자에서!</div>
        <div class="list-grid wide">${cards}</div>
        ${owned.length ? `<div class="wep-own-head">🎒 보유 무기 ${owned.length}/20 — 눌러서 교체 장착 (6번 무기 칸)</div><div class="wep-owns">${ownCards}</div>` : `<div class="wep-own-head dim">🎒 아직 보유한 무기가 없어요 — 첫 무기를 사거나 던전에서 주워 보세요!</div>`}`;
    } else if (cur === 'seed') {
      const crops = Object.values(D.CROPS).filter(c => c.season === p.season);
      const cards = crops.map(c => { const it = D.ITEMS[c.seed]; return { id: it.id, icon: iconOf(it.id, 40), name: `${c.name} 씨앗`, desc: `${D.SEASONS[c.season].name} 작물 · ${c.days}일 성장${c.regrow ? ' · 계속 수확' : ''}`, price: c.seedPrice, badge: `<span class="pill">보유 ${p.inv[it.id] || 0}</span>`, sub: `수확물 ${c.emoji} ${c.name} (${c.sell} G)` }; });
      bodyHtml = `<div class="tabs">${tabs}</div><div class="list-grid">${cards.map(cardHtml).join('')}</div>`;
    } else {
      const ids = shop[cur] || [];
      const cards = ids.map(id => {
        if (D.UPGRADES[id]) { const u = D.UPGRADES[id], own = p.upgrades[id]; return { id, icon: u.emoji, name: u.name, desc: u.desc, price: u.price, badge: own ? '<span class="pill good">보유 중 ✓</span>' : '', disabled: !!own }; }
        const it = D.ITEMS[id]; return { id, icon: iconOf(id, 40), name: it.name, desc: it.desc || (CAT_NAME[it.cat] || ''), price: D.buyPrice(id), badge: `<span class="pill">보유 ${p.inv[id] || 0}</span>` };
      });
      /* v1.2.0 — 마사 잡화점 · 배낭 업그레이드 2종 (큰 배낭 24칸 2,000 G · 디럭스 배낭 36칸 10,000 G) */
      let packHtml = '';
      if (shopId === 'general' && cur === 'tool') {
        const lv = p.backpackLv | 0;
        const opts = [
          { id: 'pack24', name: '큰 배낭 (24칸 · 2줄)', desc: '가방 칸이 12칸(1줄) → 24칸(2줄)으로 넓어져요', price: 2000, own: lv >= 2, can: lv < 2 },
          { id: 'pack36', name: '디럭스 배낭 (36칸 · 3줄)', desc: '가방 칸이 24칸(2줄) → 36칸(3줄)으로 넓어져요', price: 10000, own: lv >= 3, can: lv >= 2 && lv < 3, need: '🔒 24칸 큰 배낭 해금 후 구매 가능' },
        ];
        packHtml = `<div class="bp-shop-note">🎒 <b>배낭 업그레이드</b> — 핫바 끝 🎒 버튼(가방 인벤토리)의 칸을 넓혀요! (현재 ${lv >= 3 ? 36 : lv === 2 ? 24 : 12}칸)</div>` + opts.map(o => `<div class="card pack-card ${o.own ? 'own' : ''}" data-pack="${o.id}"><div class="ci">🎒</div><div class="cn"><b>${o.name}</b> <small class="gold-tag">${o.price.toLocaleString()} G</small> ${o.own ? '<span class="pill good">보유 중 ✓</span>' : (o.need ? `<span class="pill">${o.need}</span>` : '')}<br><small>${o.desc}</small></div><div class="cb"><button class="mini-btn" data-buypack="${o.id}" ${o.can ? '' : 'disabled'}>${o.own ? '보유 중' : '구매'}</button></div></div>`).join('');
      }
      bodyHtml = `<div class="tabs">${tabs}</div>` + packHtml + (cards.length ? `<div class="list-grid">${cards.map(cardHtml).join('')}</div>` : `<div class="empty-note">오늘은 이 칸에 물건이 없어요.</div>`);
    }
    /* v1.3.3 — 카운터 너머 keeper 가 근무 중이면 상점 창에서 한 번에 대화로 넘어간다 (카운터 핫스팟과 겹쳐도 상점·대화 둘 다 열 수 있게) */
    const zcur = (window.AS_WORLD && p) ? window.AS_WORLD.ZONES[p.zone] : null;
    let keepBtn = '';
    if (zcur && zcur.interior && zcur.keeper && zcur.keeper.vid && D.VMAP && D.VMAP[zcur.keeper.vid]) {
      const kvid = zcur.keeper.vid; const working = !G().keeperWorkingAt || G().keeperWorkingAt(kvid, p.time);
      if (working) keepBtn = `<button class="mini-btn keeper-talk" id="shop-keeper-talk" data-keeper="${kvid}">💬 ${esc(D.VMAP[kvid].name)}와 대화</button>`;
    }
    openModal('shop', `${shop.emoji} ${esc(shop.name)}`, bodyHtml,
      { foot: `<span>💰 보유 골드: <b class="gold-tag">${p.gold.toLocaleString()} G</b></span>${keepBtn}<span class="paused-tag">상점을 보는 동안 시간은 멈춰 있어요</span>`, onMount() {
        const kt = document.querySelector('#shop-keeper-talk');
        if (kt) kt.onclick = () => { const list = G().npcListForZone ? G().npcListForZone() : []; const kn = list.find(n => n.keeper && n.v && n.v.id === kt.dataset.keeper); if (kn) { UI.closeModal(); UI.openDialogue(kn); } };
        document.querySelectorAll('[data-shtab]').forEach(b => b.onclick = () => { st.shopTab = b.dataset.shtab; UI.openShop(shopId); });
        document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buyItem(shopId, b.dataset.buy));
        document.querySelectorAll('[data-tierup]').forEach(b => b.onclick = () => buyTier(b.dataset.tierup));
        document.querySelectorAll('[data-equip]').forEach(b => b.onclick = () => equipBuy(b.dataset.equip, shopId));
        document.querySelectorAll('[data-buypack]').forEach(b => b.onclick = () => buyBackpack(b.dataset.buypack));
      } });
  };
  /* v1.2.0 — 배낭 업그레이드 구매 (12 → 24 → 36칸) */
  function buyBackpack(id) {
    const p = G().state(); const lv = p.backpackLv | 0;
    if (id === 'pack24') {
      if (lv >= 2) return; if (p.gold < 2000) { toast('💰 골드가 부족해요', 'bad'); return; }
      p.gold -= 2000; p.backpackLv = 2; toast('🎒 큰 배낭(24칸 · 2줄) 구매! 가방이 24칸으로 넓어졌어요', 'gold');
    } else if (id === 'pack36') {
      if (lv < 2) { toast('24칸 큰 배낭을 먼저 구매해 주세요', 'bad'); return; } if (lv >= 3) return;
      if (p.gold < 10000) { toast('💰 골드가 부족해요', 'bad'); return; }
      p.gold -= 10000; p.backpackLv = 3; toast('🎒 디럭스 배낭(36칸 · 3줄) 구매! 가방이 36칸으로 넓어졌어요', 'gold');
    }
    G().save(); G().buildHotbar(); UI.openShop('general', 'tool');
  }
  function equipBuy(id, shopId) {
    const p = G().state(); const sw = D.SWORDS[id]; if (!sw) return;
    if (window.AS100 && window.AS100.equipWeapon) window.AS100.equipWeapon(id); else { p.sword = id; G().buildHotbar(); G().save(); }
    toast(`⚔️ ${sw.tierEmoji} ${sw.name} 장착! (${sw.tierName} · ${sw.familyName} · ${sw.desc})`, 'gold');
    UI.openShop(shopId || 'guild', 'sword');
  }
  function buyTier(tool) {
    const p = G().state(); const cur = G().tierOf(tool); if (cur >= 4) return;
    const price = D.TIER_PRICE[tool][cur + 1]; const mats = D.TIER_MATS[cur + 1] || {};
    if (p.gold < price) { toast('💰 골드가 부족해요', 'bad'); return; }
    for (const k in mats) { if ((p.inv[k] || 0) < mats[k]) { const it = D.ITEMS[k] || {}; toast(`⛏️ 재료가 부족해요 — ${it.emoji || ''} ${it.name || k} ${p.inv[k] || 0}/${mats[k]} (${cur + 1}단계 강화 재료)`, 'bad'); return; } }
    p.gold -= price; for (const k in mats) G().removeItem(k, mats[k]); p.tiers[tool] = cur + 1;
    if (tool === 'water') p.water = G().waterMax();
    const tl = D.TOOLS.find(t => t.id === tool);
    const matTxt = Object.keys(mats).map(k => `${(D.ITEMS[k] || {}).name || k} ×${mats[k]}`).join(' · ');
    toast(`🔨 ${tl.name} → ${D.TIER_NAMES[cur + 1]} 강화! ${D.TIER_DESC[tool][cur + 1]} (${matTxt} 소모)`, 'gold');
    G().save(); G().buildHotbar(); UI.openShop('smith', 'forge');
  }
  function buyItem(shopId, id) {
    const p = G().state();
    if (D.SWORDS[id]) {
      const sw = D.SWORDS[id];
      const owned = p.weapons || [];
      if (!sw.price) { toast('이 무기는 상점에서 팔지 않아요 — 던전 보스·보물상자에서 획득!', ''); return; }
      if (owned.includes(id) || p.sword === id) { equipBuy(id, shopId); return; }
      if (p.gold < sw.price) { toast('💰 골드가 부족해요', 'bad'); return; }
      p.gold -= sw.price;
      if (!owned.includes(id)) owned.push(id);
      p.weapons = owned; p.sword = id;
      toast(`⚔️ ${sw.tierEmoji} ${sw.tierName} ${sw.name} 구매! 6번 무기 칸에 장착했어요 (${sw.desc})`, 'gold'); G().save(); G().buildHotbar(); UI.openShop(shopId, 'sword'); return;
    }
    if (D.UPGRADES[id]) {
      const u = D.UPGRADES[id]; if (p.upgrades[id]) return; if (p.gold < u.price) { toast('💰 골드가 부족해요', 'bad'); return; }
      p.gold -= u.price; p.upgrades[id] = true;
      toast(`${u.emoji} ${u.name} 완료! ${u.desc}`, 'gold'); G().save(); G().buildHotbar(); UI.openShop(shopId); return;
    }
    const price = D.buyPrice(id); if (p.gold < price) { toast('💰 골드가 부족해요', 'bad'); return; }
    p.gold -= price; G().addItem(id, 1, { silent: true }); toast(`🛒 ${D.ITEMS[id].emoji} ${D.ITEMS[id].name} 구매! (-${price} G)`, 'good'); G().save(); G().buildHotbar(); UI.openShop(shopId);
  }

  /* ═══════ COOKING & BREWING ═══════ */
  UI.openCook = function (cat) {
    const p = G().state(); if (!p) return;
    if (cat) st.cookTab = cat;
    const cur = st.cookTab;
    const tabs = D.COOK_CATS.map(c => `<button class="tab ${c.id === cur ? 'on' : ''}" data-cktab="${c.id}">${c.emoji} ${c.name}</button>`).join('');
    const recipes = D.RECIPES.filter(r => r.cat === cur);
    const cards = recipes.map(r => {
      const it = D.ITEMS[r.id]; const can = Object.keys(r.ing).every(k => (p.inv[k] || 0) >= r.ing[k]);
      const ing = Object.keys(r.ing).map(k => { const have = p.inv[k] || 0, need = r.ing[k]; return `<span class="pill ${have >= need ? 'good' : 'bad'}">${iconOf(k, 16)} ${D.ITEMS[k].name} ${have}/${need}</span>`; }).join(' ');
      return `<div class="card" style="align-items:flex-start;flex-wrap:wrap"><div class="ci">${iconOf(r.id, 40)}</div><div class="cn"><b>${esc(it.name)} <span class="pill gold">${G().sellPrice(r.id)} G</span></b><div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px">${ing}</div></div><div class="cb"><button class="mini-btn" data-craft="${r.id}" ${can ? '' : 'disabled'}>${cur === 'wine' ? '양조' : '만들기'}</button></div></div>`;
    }).join('');
    openModal('cook', '🍳 요리·양조', `<div class="tabs">${tabs}</div><div class="list-grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${cards}</div>`,
      { foot: `<span class="paused-tag">${cur === 'wine' ? '🍇 양조장에서 술을 빚어요' : '🍳 주방에서 만들어요'} · 재료는 채집·농사·상점에서 · 특전(요리·양조)이 적용돼요</span>`, onMount() {
        document.querySelectorAll('[data-cktab]').forEach(b => b.onclick = () => { st.cookTab = b.dataset.cktab; UI.openCook(); });
        document.querySelectorAll('[data-craft]').forEach(b => b.onclick = () => craftRecipe(b.dataset.craft));
      } });
  };
  function craftRecipe(id) {
    const p = G().state(); const r = D.RECIPES.find(x => x.id === id); if (!r) return;
    if (!Object.keys(r.ing).every(k => (p.inv[k] || 0) >= r.ing[k])) { toast('재료가 부족해요', 'bad'); return; }
    let saved = false; if (G().perk('cook4b') && Math.random() < 0.3) { saved = true; }
    if (!saved) for (const k in r.ing) G().removeItem(k, r.ing[k]);
    let out = 1; if (G().perk('cook4a') && Math.random() < 0.25) out++; if (G().perk('cook8a') && Math.random() < 0.2) out *= 2; if (r.cat === 'wine' && G().perk('cook8b') && Math.random() < 0.25) out++;
    G().addItem(r.id, out, { silent: true }); G().xp('cook', 15); G().save();
    toast(`${D.ITEMS[r.id].emoji} ${D.ITEMS[r.id].name} ×${out} 완성!${saved ? ' (재료 절약!)' : ''} (+15 요리 XP)`, 'good');
    UI.openCook();
  }

  /* ═══════ BUNDLES ═══════ */
  UI.openBundles = function () {
    const p = G().state(); if (!p) return;
    p.bundles = p.bundles || {};
    const done = D.BUNDLES.filter(b => p.bundles[b.id] && p.bundles[b.id].done).length;
    const cards = D.BUNDLES.map(b => {
      const stt = p.bundles[b.id] || { delivered: {}, done: false };
      const need = Object.keys(b.need).map(k => { const d = stt.delivered[k] || 0, n = b.need[k]; return `<div class="b-item ${d >= n ? 'ok' : ''}"><span>${D.ITEMS[k].emoji}</span>${esc(D.ITEMS[k].name)}<small>${d}/${n}</small></div>`; }).join('');
      return `<div class="bundle ${stt.done ? 'done' : ''}"><h3>${b.emoji} ${esc(b.name)} ${stt.done ? '✓ 복원 완료' : ''}</h3><p>${esc(b.desc)}</p><div class="b-need">${need}</div>
        <div class="bundle-foot"><span>보상: <b class="gold-tag">${b.reward} G</b> + ${D.ITEMS[b.rewardItem].emoji} ${esc(D.ITEMS[b.rewardItem].name)}</span>
        ${stt.done ? '<span class="pill good">등불이 켜졌어요 ✨</span>' : `<button class="mini-btn" data-bundle="${b.id}">가지고 있는 만큼 바치기</button>`}</div></div>`;
    }).join('');
    const html = `<div class="bundle-prog"><span style="font-family:var(--font-title);font-size:16px">🌸 성소 복원</span><div class="bar"><i style="width:${done / D.BUNDLES.length * 100}%"></i></div><b>${done} / ${D.BUNDLES.length}</b></div>
      <p style="margin:0 0 10px;font-size:12px;color:#7a5632">벚꽃 성소의 네 곳에 바칠 물건을 모아 오세요. 하나씩 복원될 때마다 성소에 등불이 켜집니다.</p>
      <div class="bundle-grid">${cards}</div>`;
    openModal('bundle', '🌸 벚꽃 성소 복원 번들', html, { onMount() {
      document.querySelectorAll('[data-bundle]').forEach(btn => btn.onclick = () => submitBundle(btn.dataset.bundle));
    } });
  };
  function submitBundle(id) {
    const p = G().state(); const b = D.BUNDLES.find(x => x.id === id); const stt = p.bundles[id] || (p.bundles[id] = { delivered: {}, done: false });
    let any = false;
    Object.keys(b.need).forEach(k => { const rem = b.need[k] - (stt.delivered[k] || 0); if (rem <= 0) return; const take = Math.min(rem, p.inv[k] || 0); if (take > 0) { G().removeItem(k, take); stt.delivered[k] = (stt.delivered[k] || 0) + take; any = true; } });
    if (!any) { toast('바칠 수 있는 아이템이 없어요', ''); return; }
    const complete = Object.keys(b.need).every(k => (stt.delivered[k] || 0) >= b.need[k]);
    if (complete && !stt.done) { stt.done = true; p.gold += b.reward; G().addItem(b.rewardItem, 1, { silent: true }); toast(`🌸 「${b.name}」 복원 완료! 성소에 등불이 하나 켜졌어요 (+${b.reward} G, ${D.ITEMS[b.rewardItem].emoji} ${D.ITEMS[b.rewardItem].name})`, 'love'); }
    else toast('📦 번들에 물건을 바쳤어요!', 'good');
    G().save(); UI.openBundles();
  }

  /* ═══════ CALENDAR ═══════ */
  UI.openCalendar = function (s) {
    const p = G().state(); if (!p) return;
    if (s != null) cal.season = s;
    const cs = cal.season, S = D.SEASONS[cs];
    let cells = '';
    for (let d = 1; d <= D.DAYS_PER_SEASON; d++) {
      const fest = D.FESTIVALS.find(f => f.season === cs && f.day === d);
      const bds = D.VILLAGERS.filter(v => v.bday[0] === cs && v.bday[1] === d);
      const isToday = cs === p.season && d === p.day;
      const past = cs === p.season && d < p.day;
      cells += `<div class="cal-cell ${fest ? 'fest' : ''} ${isToday ? 'today' : ''} ${past ? 'past' : ''}"><b>${d}</b>${fest ? `<small>${fest.emoji}${esc(fest.name.slice(0, 4))}</small>` : ''}${bds.length ? `<small>🎂${esc(bds.map(v => v.name).join(','))}</small>` : ''}</div>`;
    }
    const fests = D.FESTIVALS.filter(f => f.season === cs);
    const bdays = D.VILLAGERS.filter(v => v.bday[0] === cs).sort((a, b) => a.bday[1] - b.bday[1]);
    const html = `<div class="tabs">${D.SEASONS.map((x, i) => `<button class="tab ${i === cs ? 'on' : ''}" data-calseason="${i}">${x.emoji} ${x.name}</button>`).join('')}</div>
      <div class="cal-grid">${D.WEEKDAYS.map((w, i) => `<div class="cal-dow ${i === 6 ? 'sun' : i === 5 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>
      <div class="cal-legend">
        ${fests.map(f => `<div><b>${f.emoji} ${cs + 1}월 ${f.day}일 · ${esc(f.name)}</b><span>${esc(f.desc)}</span></div>`).join('')}
        ${bdays.length ? `<div><b>🎂 생일</b><span style="display:flex;flex-wrap:wrap;gap:4px">${bdays.map(v => `<span class="pill">${v.bday[1]}일 ${esc(v.name)} (${esc(v.job)})</span>`).join('')}</span></div>` : ''}
      </div>`;
    openModal('calendar', '🗓️ 축제·생일 달력', html, { foot: `<span class="paused-tag">오늘: ${D.SEASONS[p.season].emoji} ${p.day}일 (${D.WEEKDAYS[p.wd]}) · 생일인 주민에게 말을 걸면 특별한 반응을 보여요!</span>`, onMount() {
      document.querySelectorAll('[data-calseason]').forEach(b => b.onclick = () => { cal.season = +b.dataset.calseason; UI.openCalendar(); });
    } });
  };

  /* ═══════ CODEX (세레나 도서관 4대 도감) ═══════ */
  UI.openCodex = function (tab) {
    const p = G().state(); if (!p) return;
    if (tab) cx.tab = tab;
    const cat = D.CODEX.find(c => c.id === cx.tab) || D.CODEX[0]; cx.tab = cat.id;
    const got = cat.items.filter(id => p.codex[id]).length;
    const cards = cat.items.map((id, i) => { const it = D.ITEMS[id]; const has = !!p.codex[id]; const rare = ['starcrystal', 'cherrytrout', 'starcarp'].includes(id); return `<div class="cx ${has ? (rare ? 'got-rare' : 'got') : ''}"><div class="ce">${has ? iconOf(id, 32) : '❔'}</div><b>${has ? esc(it.name) : '???'}</b><small>${has ? it.sell + ' G' : '미발견'}</small></div>`; }).join('');
    const html = `<div class="tabs">${D.CODEX.map(c => `<button class="tab ${c.id === cat.id ? 'on' : ''}" data-cxtab="${c.id}">${c.emoji} ${c.name}</button>`).join('')}</div>
      <div class="bundle-prog"><span style="font-family:var(--font-title);font-size:15px">${cat.emoji} ${cat.name}</span><div class="bar"><i style="width:${got / cat.items.length * 100}%"></i></div><b>${got} / ${cat.items.length}</b></div>
      <div class="codex-grid">${cards}</div>`;
    openModal('codex', '📖 세레나 도서관 · 4대 도감', html, { foot: `<span class="paused-tag">물고기·작물·광물·유물·요리를 처음 얻으면 자동으로 등록돼요</span>`, onMount() {
      document.querySelectorAll('[data-cxtab]').forEach(b => b.onclick = () => UI.openCodex(b.dataset.cxtab));
    } });
  };

  /* ═══════ SLEEP SHEET / 우리 집 (farmhouse) — v1.1.8 정리: 잠자리에 들기(#sleep-go) + 오늘의 밭 요약 + 집 증축 위치 안내(house-note)만.
     제작·옷장·가구 배치·반려동물·숙성실·아기방 버튼(house-grid)은 제거 — 제작은 🛠 사이드 버튼, 나머지는 ≡ 메뉴·각 장소에서 이용한다. ═══════ */
  UI.openSleepSheet = function () {
    const p = G().state(); if (!p) return;
    const coop = !!(window.AS_COOP && window.AS_COOP.inRoom && window.AS_COOP.inRoom());
    const coopVoted = coop && window.AS_COOP.hasMyVote();
    let tilled = 0, watered = 0, crops = 0, mature = 0;
    Object.values(p.soil || {}).forEach(pl => { if (pl) { tilled++; if (pl.water) watered++; if (pl.crop) { crops++; if (pl.grown >= D.CROPS[pl.crop].days) mature++; } } });
    const html = `<div class="sleep-art">달빛이 드는 아늑한 침실… 🛏️</div>
      <div class="day-summary"><b>${D.SEASONS[p.season].emoji} ${p.year}년차 ${D.SEASONS[p.season].name} ${p.day}일 (${D.WEEKDAYS[p.wd]}) ${fmtTime(p.time)}</b><br>
      밭: 갈아 놓은 곳 ${tilled}칸 · 물 준 곳 ${watered}칸 · 자라는 작물 ${crops}개(수확 가능 ${mature})<br>
      잠자리에 들면 물을 준 작물이 자라고, 다음 날 아침 06:00에 눈을 떠요.</div>
      ${coop ? (window.AS_COOP.voteSummaryHtml ? window.AS_COOP.voteSummaryHtml() : '') : ''}
      <div class="row-center"><button class="btn-wood big" id="sleep-go">${coop ? (coopVoted ? '✅ 투표 완료 — 모두 동의하면 다음 날로! (취소하려면 누르기)' : '🌙 잠자리에 들기 — 전원 동의 투표') : '🌙 잠자리에 들기'}</button></div>
      <div class="row-center house-links"><button class="btn-parch" id="house-album">📸 사진첩</button><button class="btn-parch" id="house-sound">🔊 사운드</button><button class="btn-parch" id="house-help">❓ 도움말</button></div>
      <div class="house-note">🏠 집 증축(2·3단계)은 <b>상점가 빈센트 가구공방</b>에서 의뢰할 수 있어요.<br>🪓 배치한 가구 회수는 <b>도끼</b>를 들고 가구 앞에서 【행동】 — 맨손으로는 의자 앉기.<br>🎒 가방(배낭 12/24/36칸)은 핫바 끝 <b>🎒 버튼</b>, 👗 옷장 · 🐾 반려동물은 <b>빈센트 가구공방</b>의 「수족관·옷장·반려동물」 탭에서 이용해요.<br>🛢️ 지하 숙성실 · 👶 아기방은 3단계 증축 뒤 <b>우리 집 벽면</b>에서 들어가요.</div>`;
    openModal('sleep', coop ? '🏡 집 — 잠자리 (멀티 동의 투표)' : '🏡 우리 집', html, { onMount() {
      $('#sleep-go').onclick = () => { if (coop) { if (window.AS_COOP && window.AS_COOP.requestSleep) window.AS_COOP.requestSleep(); } else G().sleepNight(false); };
      const a = $('#house-album'), snd = $('#house-sound'), hp = $('#house-help');
      if (a) a.onclick = () => { if (window.AS100 && window.AS100.openAlbum) window.AS100.openAlbum(); };
      if (snd) snd.onclick = () => { if (window.AS100 && window.AS100.openSound) window.AS100.openSound(); };
      if (hp) hp.onclick = () => UI.openHelp();
    } });
  };
  function fmtTime(t) { const tt = Math.floor(t); const h = Math.floor(tt / 60) % 24, m = tt % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }

  /* ═══════ FLAVOR / MENU / HELP ═══════ */
  UI.flavor = function (title, text) {
    openModal('flavor', title, `<div style="text-align:center;padding:6px 4px 10px"><div style="font-size:44px;line-height:1.1;margin-bottom:8px">${title.split(' ')[0]}</div><p style="font-size:15px;line-height:1.6;margin:0 0 12px;color:var(--ink);font-family:Pretendard,Galmuri11,sans-serif">${esc(text)}</p><button class="btn-wood" id="fl-ok">알겠어요</button></div>`, { onMount() { $('#fl-ok').onclick = () => UI.closeModal(); } });
  };
  /* v1.2.0 — ≡ 메뉴 버튼 제거: 확인·정보 항목은 오른쪽 사이드 바로가기(🔍 🗺️ 🛠 ⭐ 💖 📜)와 세계 속 장소·우리 집 밑줄 링크로 옮겼다. (함수는 남겨 두되 메뉴 버튼과 연결하지 않는다) */
  UI.openMenu = function () {
    const p = G().state(); if (!p) return;
    const items = [
      ['friendship', '💖', '주민 호감도', '44명 하트·오늘 대화/선물·선물 힌트'],
      ['quests', '📜', '퀘스트 모음', '기본 퀘스트 10종·주민 의뢰·성소 번들·목표'],
      ['map', '🗺️', '전체 지도', '7개 구역 위치·주민 안내 (M)'],
      ['skills', '⭐', '생활 숙련도', '6 숙련도 · 36 특전 (K)'],
      ['codex', '📖', '도감', '세레나 도서관 4대 도감'],
      ['cal', '🗓️', '축제·생일 달력', '계절 30일 · 44명 생일'],
      ['help', '❓', '도움말·조작', '키보드·터치 안내'],
    ];
    const html = `<div class="menu-grid">${items.map(it => `<button class="menu-item" data-menu="${it[0]}"><span class="mi">${it[1]}</span><span>${it[2]}<small>${it[3]}</small></span></button>`).join('')}</div>
      <div class="save-line">💾 <b>하루 단위 저장</b> — 밤에 침대에서 자고 다음 날 아침이 될 때만 ${G().activeSlot ? G().activeSlot() + 1 : 1}번 슬롯에 저장돼요 (하루 중에는 저장되지 않아요) · ${D.SEASONS[p.season].emoji} ${esc(p.p.name)} / ${esc(p.p.farm)}</div>`;
    openModal('menu', '☰ 메뉴', html, { onMount() {
      document.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => {
        const k = b.dataset.menu;
        if (k === 'friendship') UI.openFriendship();
        else if (k === 'quests') UI.openQuests();
        else if (k === 'map') UI.openMap();
        else if (k === 'skills') UI.openSkills();
        else if (k === 'codex') UI.openCodex();
        else if (k === 'cal') UI.openCalendar(G().state().season);
        else if (k === 'help') UI.openHelp();
      });
    } });
  };
  /* ═══════ FRIENDSHIP (v1.1.9 — 주민 44명 호감도 현황: 도트 초상화·하트 게이지·관계·오늘 대화/선물·선물 힌트 + 필터 탭) ═══════ */
  UI.openFriendship = function (tab) {
    const p = G().state(); if (!p) return;
    if (tab) fr.tab = tab;
    const cur = fr.tab || 'all';
    const locs = (window.AS100 && window.AS100.npcLocationsNow) ? window.AS100.npcLocationsNow() : {};
    const zoneOf = {}; Object.keys(locs).forEach(z => locs[z].forEach(v => { zoneOf[v.id] = z; }));
    const ptsOf = v => G().heartsPts(v.id);
    const relOf = v => (p.married === v.id) ? ['배우자', 'married'] : (p.dating === v.id) ? ['연인', 'dating'] : ptsOf(v) >= 400 ? ['친구', 'friend'] : ['이웃', 'neighbor'];
    const allV = D.VILLAGERS;
    const romanceN = allV.filter(v => v.romance).length;
    const talkedN = allV.filter(v => p.talked && p.talked[v.id]).length, giftedN = allV.filter(v => p.gifted && p.gifted[v.id]).length;
    let list = allV.slice();
    if (cur === 'romance') list = list.filter(v => v.romance);
    else if (cur === 'top') list.sort((a, b) => ptsOf(b) - ptsOf(a));
    else if (cur === 'notalk') list = list.filter(v => !(p.talked && p.talked[v.id]));
    const tabs = [['all', '전체 ' + allV.length], ['romance', '💕 결혼 가능 ' + romanceN], ['top', '💖 호감도 높은 순'], ['notalk', '💬 오늘 미대화 ' + (allV.length - talkedN)]]
      .map(([k, lb]) => `<button class="tab ${k === cur ? 'on' : ''}" data-frtab="${k}">${lb}</button>`).join('');
    const giftTxt = (v) => {
      const nm = arr => arr.map(id => D.ITEMS[id]).filter(Boolean).map(it => `${it.emoji}${it.name}`).join(' · ');
      return `<span class="fg-love">❤ 최애: ${esc(nm(v.loves))}</span><span class="fg-like">👍 좋아함: ${esc(nm(v.likes))}</span>`;
    };
    const cards = list.map(v => {
      const pts = ptsOf(v), h = pts / 100; const relInfo = relOf(v); const rel = relInfo[0], relCls = relInfo[1];
      const zid = zoneOf[v.id]; const z = zid && Wd.ZONES[zid];
      const here = zid === p.zone;
      const talk = !!(p.talked && p.talked[v.id]), gift = !!(p.gifted && p.gifted[v.id]);
      return `<div class="fr-card ${relCls}" data-fr="${v.id}" data-pts="${pts}" data-rel="${rel}">
        <div class="fr-pic" role="img" aria-label="${esc(v.name)}" style="${portraitBg(v.id, 'normal')}"></div>
        <div class="fr-main">
          <div class="fr-head"><b>${esc(v.name)}</b><small>${esc(v.job)}</small><span class="fr-rel ${relCls}">${rel}</span></div>
          <div class="fr-loc">📍 ${here ? '<b>지금 이곳</b> · ' : ''}${esc(z ? z.name : '—')}<span class="fr-tag ${talk ? 'on' : ''}" data-frtalk="${talk ? 1 : 0}">💬 ${talk ? '대화함' : '대화 전'}</span><span class="fr-tag gift ${gift ? 'on' : ''}" data-frgift="${gift ? 1 : 0}">🎁 ${gift ? '선물함' : '선물 전'}</span></div>
          <div class="fr-hearts"><span class="fr-h-row">${heartsHtml(pts)}</span><b class="fr-num">${h.toFixed(1)} / 20 ❤</b></div>
          <div class="fr-gift">${giftTxt(v)}</div>
        </div></div>`;
    }).join('');
    const html = `<div class="fr-note">💖 <b>주민 호감도</b> — 주민 ${allV.length}명 (💕 결혼 가능 ${romanceN} · 🏡 일반 ${allV.length - romanceN}) · 최대 20하트 · 오늘 대화 <b>${talkedN}</b>/${allV.length} · 오늘 선물 <b>${giftedN}</b>/${allV.length}<br>💗 7하트 고백 · 💍 14하트 청혼 · 💕 20하트 특별한 추억 · 첫 인사 +15 · 선물 최애 +100 (하루 1회) · 반칸(0.5♥) 단위 표시</div>
      <div class="tabs fr-tabs">${tabs}</div>
      <div class="fr-grid" data-frtab-cur="${cur}">${cards || '<div class="empty-note">해당하는 주민이 없어요 — 모두와 오늘 대화했어요! 🎉</div>'}</div>`;
    openModal('friendship', '💖 주민 호감도', html, { foot: `<span class="paused-tag">🧑‍🌾 지금 이 시간대 위치 기준 · 💬 대화함/대화 전 · 🎁 선물함/선물 전 · 여는 동안 시간은 멈춰요</span><span class="paused-tag">표시 ${list.length} / ${allV.length}명</span>`, onMount() {
      document.querySelectorAll('[data-frtab]').forEach(b => b.onclick = () => UI.openFriendship(b.dataset.frtab));
    } });
  };

  /* ═══════ QUESTS (v1.1.9 — 게임 속 모든 퀘스트·의뢰를 한곳에: 일일 의뢰 · 주민 퀘스트 · 성소 번들 · 현상수배 · 주요 목표) ═══════ */
  const QS_STAT = { done: '✅ 완료', prog: '⏳ 진행 중', avail: '📜 수주 가능', lock: '🔒 잠김' };
  const QS_CAT = { main: '📜 기본 퀘스트', res: '📋 주민 의뢰', sub: '📖 주민 퀘스트', bundle: '🌸 성소 번들', bounty: '⚔️ 현상수배', goal: '🏡 주요 목표' };
  UI.openQuests = function (tab) {
    const p = G().state(); const A2 = window.AS100 || {}; if (!p) return;
    if (tab) qs.tab = tab;
    const cur = qs.tab || 'all';
    const list = []; const add = (o) => list.push(o);
    const haveOf = (k) => k === 'gold' ? p.gold : (p.inv[k] || 0);
    const costTxt = (cost) => Object.keys(cost).map(k => {
      const nm = k === 'gold' ? '💰 골드' : ((D.ITEMS[k] || {}).emoji + ' ' + ((D.ITEMS[k] || {}).name || k));
      const have = haveOf(k);
      return `${nm} ${k === 'gold' ? have.toLocaleString() : have}/${cost[k].toLocaleString()}`;
    }).join(' · ');
    const canPay = (cost) => Object.keys(cost).every(k => haveOf(k) >= cost[k]);
    /* 0) v1.2.0 기본 퀘스트 10종 체인 — 현재 진행 중인 1단계 + 모든 주민에게 인사하기 0/44 (병렬 상시) */
    const MQ = A2.mqState ? A2.mqState() : null;
    if (MQ) {
      const stepMark = st2 => st2.map(x => `${x.cur >= x.need ? '✓' : '☐'} ${x.txt} ${x.cur}/${x.need}`).join(' · ');
      if (!MQ.done) {
        const cq = MQ.chain[MQ.idx];
        add({ id: 'main_cur', cat: 'main', emoji: '📜', title: `${cq.title}`, giver: `기본 퀘스트 ${MQ.idx + 1}/${MQ.chain.length}단계 · ${cq.giver}`,
          goal: `🎯 ${stepMark(cq.steps)}`, reward: `🎁 ${cq.rewardTxt} · 달성하면 자동 완료 + 다음 퀘스트로 갱신!`, status: 'prog' });
      } else {
        add({ id: 'main_done', cat: 'main', emoji: '🏆', title: '기본 퀘스트 10종 체인 완료!', giver: '벚꽃 해안 계곡의 새 농부', goal: '🎯 시작하기부터 소중한 인연 / 유적 50층까지 모두 완료했어요!', reward: '🎁 모든 보상 지급 완료', status: 'done' });
      }
      add({ id: 'main_greet', cat: 'main', emoji: MQ.greet.done ? '🤝' : '💞', title: `모든 주민에게 인사하기 (${MQ.greet.count}/${MQ.greet.need})`, giver: '벚꽃 해안 계곡 주민 44명 전원 · 다른 퀘스트와 병렬로 상시 진행',
        goal: MQ.greet.done ? `🎯 주민 44명 모두에게 첫 인사 완료 ✓ (${MQ.greet.count}/44)` : `🎯 아직 인사하지 않은 주민에게 【행동】 대화 나누기 ${MQ.greet.count}/${MQ.greet.need}`,
        reward: '🎁 1,000 G + 전 주민 호감도 +30', status: MQ.greet.done ? 'done' : 'prog' });
    }
    /* 0b) 광장 주민 의뢰 게시판 — 수주한(진행 중) 의뢰 + 수주 가능 + 완료 */
    if (A2.ensureResReq) {
      try { (A2.ensureResReq().list || []).forEach(q => {
        const v = D.VMAP[q.vid], it = D.ITEMS[q.item] || { emoji: '📦', name: q.item }; const have = p.inv[q.item] || 0;
        const status = q.done ? 'done' : q.accepted ? 'prog' : 'avail';
        add({ id: 'res_' + q.id, cat: 'res', emoji: it.emoji, title: `${v.name} — ${it.name} ${q.n}개 ${q.accepted ? '납품' : '배달'}`,
          giver: `광장 주민 의뢰 게시판 · ${v.name} (${v.job})`,
          goal: q.done ? `🎯 ${it.name} ${q.n}개 납품 완료 ✓` : q.accepted ? `🎯 보유 ${have}/${q.n}` + (have >= q.n ? ' — 게시판에서 지금 납품할 수 있어요!' : ' — 모으는 중') : `🎯 광장 게시판에서 수주하기 (${it.name} ${q.n}개)`,
          reward: `💰 ${q.reward.toLocaleString()} G + ${v.name} 호감도 +${q.aff}`, status });
      }); } catch (e) { }
    }
    /* 2) 주민 개별 호감도(서브 스토리) 퀘스트 sq_* */
    (A2.SUBQ || []).forEach(q => {
      const v = D.VMAP[q.vid]; const pts = G().heartsPts(q.vid); const done = !!(p.subStory && p.subStory[q.id]); const unlocked = pts >= q.heart;
      const keys = Object.keys(q.need);
      const haveAll = keys.every(k => (p.inv[k] || 0) >= q.need[k]);
      const some = keys.some(k => (p.inv[k] || 0) > 0);
      const status = done ? 'done' : !unlocked ? 'lock' : haveAll ? 'avail' : some ? 'prog' : 'avail';
      const prog = keys.map(k => { const it = D.ITEMS[k] || { emoji: '📦', name: k }; return `${it.emoji} ${it.name} ${p.inv[k] || 0}/${q.need[k]}`; }).join(' · ');
      const rIt = D.ITEMS[q.rewardItem] || { emoji: '🎁', name: q.rewardItem };
      add({ id: q.id, cat: 'sub', emoji: done ? '📖' : unlocked ? '⭐' : '🔒', title: q.title, giver: `${v.name} (${v.job})`,
        goal: done ? `🎯 완료 — ${q.story}` : `🎯 ${prog}` + (unlocked ? (haveAll ? ' — 지금 완료할 수 있어요!' : '') : ` · 🔒 ${v.name}와 ${q.heart / 100}하트 필요 (지금 ${(pts / 100).toFixed(1)}♥)`),
        reward: `💰 ${q.reward.toLocaleString()} G + ${rIt.emoji} ${rIt.name} + 호감도 +150`, status });
    });
    /* 3) 벚꽃 성소 복원 번들 */
    (D.BUNDLES || []).forEach(b => {
      const stt = (p.bundles || {})[b.id] || { delivered: {}, done: false };
      const keys = Object.keys(b.need);
      const prog = keys.map(k => { const it = D.ITEMS[k] || { emoji: '📦', name: k }; const d = Math.min(stt.delivered[k] || 0, b.need[k]); return `${it.emoji} ${it.name} ${d}/${b.need[k]}`; }).join(' · ');
      const total = keys.reduce((a, k) => a + Math.min(stt.delivered[k] || 0, b.need[k]), 0), need = keys.reduce((a, k) => a + b.need[k], 0);
      const rIt = D.ITEMS[b.rewardItem] || { emoji: '🎁', name: b.rewardItem };
      const status = stt.done ? 'done' : total > 0 ? 'prog' : 'avail';
      add({ id: 'bundle_' + b.id, cat: 'bundle', emoji: b.emoji, title: `${b.name} — ${b.desc}`, giver: '벚꽃 성소 제단 (마을 광장)',
        goal: `🎯 ${prog} (${total}/${need})` + (stt.done ? ' — 복원 완료 ✓' : ''), reward: `💰 ${b.reward.toLocaleString()} G + ${rIt.emoji} ${rIt.name}`, status });
    });
    /* 4) 헌터 길드 현상수배 */
    const mine = p.mine || {};
    add({ id: 'bounty_slime', cat: 'bounty', emoji: '⚔️', title: '슬라임 소탕 현상금 — 별빛 광산', giver: '헌터 길드 현상수배 게시판 (별빛 언덕)',
      goal: `🎯 광산 최고 도달 ${mine.maxFloor || 1}/20층 · 보스 「별빛 골렘 왕」 ${mine.bossDead ? '처치 완료 ✓' : '미처치'}`, reward: '🎁 슬라임 젤 · 골드 · 보물상자에서 강철 사냥검·별빛 대검',
      status: mine.bossDead ? 'done' : (mine.maxFloor || 1) > 1 ? 'prog' : 'avail' });
    add({ id: 'bounty_ruins', cat: 'bounty', emoji: '🌀', title: '100층 무한 유적 정벌', giver: '헌터 길드 · 광산 승강기',
      goal: `🎯 최고 기록 ${mine.ruinsBest || 0}/100층` + (mine.bossDead ? '' : ' · 🔒 광산 20층 보스 격파 후 개방'), reward: '🎁 전설 반지 · 별빛 수정 · 100층 「천상 성룡 가디언」',
      status: mine.bossDead ? ((mine.ruinsBest || 0) >= 100 ? 'done' : (mine.ruinsBest || 0) > 0 ? 'prog' : 'avail') : 'lock' });
    /* 5) 주요 목표 — 집 증축 · 농장 설비 · 우물 · 섬 · 기념물 · 박물관 · 별자리 */
    const lv = p.houseLv || 1;
    for (const l of [2, 3]) {
      const h = D.HOUSE && D.HOUSE[l]; if (!h) continue;
      const status = lv >= l ? 'done' : lv < l - 1 ? 'lock' : canPay(h.cost) ? 'avail' : 'prog';
      add({ id: 'goal_house' + l, cat: 'goal', emoji: l === 2 ? '🛏️' : '👶', title: `집 증축 ${h.name}`, giver: '빈센트 가구공방 (상점가)',
        goal: lv >= l ? `🎯 ${h.desc} — 완공 ✓` : `🎯 ${h.desc} · ${costTxt(h.cost)}` + (status === 'lock' ? ` · 🔒 ${l - 1}단계 증축 먼저` : ''),
        reward: l === 2 ? '🎁 2단계 부엌 요리 해금' : '🎁 3단계 우리 집 🛢️ 지하 숙성실 · 👶 아기방', status });
    }
    const sites = A2.SITES || {};
    Object.keys(sites).forEach(k => { const it = sites[k]; const built = !!(p.farmBuild && p.farmBuild[k]); const status = built ? 'done' : canPay(it.cost) ? 'avail' : 'prog';
      add({ id: 'goal_site_' + k, cat: 'goal', emoji: k === 'barn' ? '🐄' : k === 'coop' ? '🐔' : '🌿', title: `${it.name} 건설`, giver: '내 농장 건설 표지판 (🔨)',
        goal: built ? `🎯 ${it.desc} — 건설 완료 ✓` : `🎯 ${it.desc} · ${costTxt(it.cost)}`, reward: '🎁 농장 설비 확장', status }); });
    const well = A2.WELL;
    if (well) add({ id: 'goal_well', cat: 'goal', emoji: '💧', title: `${well.name} 건설`, giver: '내 농장 우물 터 이정표',
      goal: p.well ? '🎯 석조 우물 완성 — 물뿌리개를 채울 수 있어요 ✓' : `🎯 물뿌리개 채우기용 석조 우물 · ${costTxt(well.cost)}`, reward: '🎁 물뿌리개 물 보충', status: p.well ? 'done' : canPay(well.cost) ? 'avail' : 'prog' });
    add({ id: 'goal_island', cat: 'goal', emoji: '🏝️', title: '미개척 보물섬 항해', giver: '피터 선장 · 벚꽃 항구 부두 끝',
      goal: p.islandUnlocked ? '🎯 보물섬 상륙 완료 ✓' : '🎯 피터 선장에게 말을 걸어 미개척 섬으로 항해', reward: '🎁 열대 작물 · 보물섬 유물 · 전설 물고기 5대장', status: p.islandUnlocked ? 'done' : 'avail' });
    add({ id: 'goal_monument', cat: 'goal', emoji: '🏛️', title: '영원의 기념물', giver: '마을 회관 게시판 (광장 기념비)',
      goal: p.monument ? `🎯 ${p.monument === 'clock' ? '🕰️ 황금 시계' : '🌸 벚꽃 기념상'} 건립 완료 ✓` : `🎯 마을에 1,000,000 G 기부 · 💰 보유 ${p.gold.toLocaleString()} / 1,000,000`,
      reward: '🎁 광장 기념물 · 📸 사진첩 기록', status: p.monument ? 'done' : 'prog' });
    const arts = A2.ARTIFACTS || [];
    const donated = arts.filter(id => p.museum && p.museum[id]).length;
    add({ id: 'goal_museum', cat: 'goal', emoji: '🏺', title: '도서관 박물관 유물 30종 기증', giver: '세레나 도서관 박물관',
      goal: `🎯 유물 ${donated}/30 기증` + (donated >= 30 ? ' — 전시 완성 ✓' : ''), reward: '🎁 10·20·30종 기증 기념품 (1,000~5,000 G + 아이템)', status: donated >= 30 ? 'done' : donated > 0 ? 'prog' : 'avail' });
    const consts = D.CONSTELLATIONS || [];
    const gotC = consts.filter(c => p.constellations && p.constellations[c[0]]).length;
    add({ id: 'goal_const', cat: 'goal', emoji: '🌌', title: '12궁 별자리 관측', giver: '별빛 천문대 망원경 (밤 18시 이후)',
      goal: `🎯 별자리 ${gotC}/12 수집` + (gotC >= 12 ? ' — 완성 ✓' : ''), reward: '🎁 12궁 완성 +2,000 G · 별빛 수정 ×3', status: gotC >= 12 ? 'done' : gotC > 0 ? 'prog' : 'avail' });
    const counts = { done: 0, prog: 0, avail: 0, lock: 0 }; list.forEach(q => counts[q.status]++);
    const cats = [['all', '전체'], ['main', QS_CAT.main], ['res', QS_CAT.res], ['sub', QS_CAT.sub], ['bundle', QS_CAT.bundle], ['bounty', QS_CAT.bounty], ['goal', QS_CAT.goal]];
    const tabs = cats.map(([k, lb]) => `<button class="tab ${k === cur ? 'on' : ''}" data-qtab="${k}">${lb} ${k === 'all' ? list.length : list.filter(x => x.cat === k).length}</button>`).join('');
    const shown = cur === 'all' ? list : list.filter(x => x.cat === cur);
    const cards = shown.length ? shown.map(q => `<div class="q-card ${q.status}" data-quest="${esc(q.id)}" data-qcat="${q.cat}" data-qstatus="${q.status}">
        <div class="q-ico">${q.emoji}</div>
        <div class="q-main">
          <div class="q-top"><span class="q-cat">${QS_CAT[q.cat]}</span><b>${esc(q.title)}</b><span class="q-badge ${q.status}" data-qbadge="${q.status}">${QS_STAT[q.status]}</span></div>
          <div class="q-giver">🧑 의뢰인: ${esc(q.giver)}</div>
          <div class="q-goal">${esc(q.goal)}</div>
          <div class="q-reward">${esc(q.reward)}</div>
        </div></div>`).join('') : '<div class="empty-note">이 분류에는 표시할 퀘스트가 없어요.</div>';
    const html = `<div class="q-note">📜 <b>퀘스트 모음</b> — 이 계절에 할 수 있는 모든 의뢰와 목표를 모았어요. ✅ 완료 ${counts.done} · ⏳ 진행 중 ${counts.prog} · 📜 수주 가능 ${counts.avail} · 🔒 잠김 ${counts.lock}</div>
      <div class="tabs q-tabs">${tabs}</div>
      <div class="q-list" data-qtab-cur="${cur}">${cards}</div>`;
    openModal('quests', '📜 퀘스트 모음', html, { foot: `<span class="paused-tag">🎯 진행도는 지금 가진 물건·하트·기록 기준 · 완료하려면 의뢰인·장소로 걸어가세요</span><span class="paused-tag">표시 ${shown.length} / ${list.length}건</span>`, onMount() {
      document.querySelectorAll('[data-qtab]').forEach(b => b.onclick = () => UI.openQuests(b.dataset.qtab));
    } });
  };
  /* ═══════ BACKPACK (v1.2.0 — 스타듀밸리식 가방 인벤토리: 3줄 × 12칸 · 12/24/36칸 · 미해금 줄 잠금 · 오른쪽 농부 프리뷰·장착 슬롯·골드·휴지통) ═══════ */
  UI.openBackpack = function (sel) {
    const p = G().state(); if (!p) return; const SP = window.AS_SPRITE;
    if (sel !== undefined) bp.sel = sel;
    const lv = Math.max(1, Math.min(3, p.backpackLv | 0)); const cap = lv >= 3 ? 36 : lv === 2 ? 24 : 12;
    const bag = G().ensureBag();
    if (bp.sel != null && (bp.sel < 0 || bp.sel >= cap)) bp.sel = null;
    const esc2 = esc;
    const cellInner = (idx) => {
      const e = bag[idx] || null;
      if (idx === 5) {   // 6번 무기 칸
        if (p.sword && D.SWORDS[p.sword]) return SP.swordIconHtml(p.sword, 34) + '<span class="bp-tag">무기</span>';
        return '<span class="bp-ph">⚔️</span>';
      }
      if (!e) return idx < 5 ? `<span class="bp-ph">${['⛏️', '🪓', '⛏️', '💧', '🎣'][idx] || '🔧'}</span>` : '';
      if (e.k === 'tool') { const tl = D.TOOLS.find(t => t.id === e.id); const tier = tl.id === 'rod' ? (p.upgrades && p.upgrades.up_rod ? 1 : 0) : Math.max(0, Math.min(4, (p.tiers && p.tiers[tl.id]) | 0)); return SP.toolIconHtml(tl.id, tier, 34); }
      if (e.k === 'sword') return (p.sword && D.SWORDS[p.sword]) ? SP.swordIconHtml(p.sword, 34) : '<span class="bp-ph">⚔️</span>';
      if (e.k === 'item') { const n = p.inv[e.id] || 0; const it = D.ITEMS[e.id]; return SP.itemIconHtml(e.id, 34) + (n > 1 ? `<span class="bp-cnt">${n > 99 ? '99+' : n}</span>` : '') + `<span class="bp-nm">${esc2(it ? it.name : e.id)}</span>`; }
      return '';
    };
    const rowsHtml = [0, 1, 2].map(r => {
      const unlocked = r < lv;
      const cells = [];
      for (let c = 0; c < 12; c++) {
        const idx = r * 12 + c;
        if (!unlocked) { cells.push(`<div class="bp-cell locked" data-bpidx="${idx}" aria-label="잠긴 칸">🔒</div>`); continue; }
        const e = bag[idx] || null; const selected = bp.sel === idx;
        cells.push(`<div class="bp-cell ${selected ? 'sel' : ''} ${e ? 'has' : 'empty'} ${idx < 6 ? 'hotzone' : ''}" data-bpidx="${idx}" role="button" aria-label="${idx + 1}번 칸${e ? '' : ' 빈칸'}">${cellInner(idx)}<small>${idx + 1}</small></div>`);
      }
      return `<div class="bp-row ${unlocked ? '' : 'locked-row'}" data-bprow="${r}">${cells.join('')}</div>`;
    }).join('');
    let charUrl = '';
    try { charUrl = SP.playerPoses(p.p, 'down')[0].toDataURL(); } catch (e) { charUrl = ''; }
    const sw = p.sword ? D.SWORDS[p.sword] : null;
    const ring = p.ring && window.AS100 && window.AS100.RINGS ? window.AS100.RINGS[p.ring] : null;
    const ringTxt = p.ring ? ((D.ITEMS[p.ring] || {}).emoji || '💍') : '💍';
    const petTxt = (p.pets && p.pets.length) ? (p.pets[0].kind === 'dog' ? '🐶' : '🐱') : ((p.riding && p.pony) ? '🐴' : '🐾');
    const selEntry = bp.sel != null ? (bag[bp.sel] || null) : null;
    const canTrash = !!(selEntry && selEntry.k === 'item');
    const lockNote = lv === 1 ? '🔒 잡화점 · 큰 배낭 2,000 G (24칸) → 디럭스 배낭 10,000 G (36칸)' : lv === 2 ? '🔒 잡화점 · 디럭스 배낭 10,000 G (36칸) 해금' : '🎒 36칸 최대 배낭 — 모든 칸이 열려 있어요';
    const selInfo = bp.sel != null ? (selEntry ? `${bp.sel + 1}번 칸 선택됨 — 다른 칸을 탭하면 자리 바꾸기` : `${bp.sel + 1}번 칸(빈칸) 선택됨 — 아이템 칸을 탭하면 옮기기`) : '칸을 탭해 선택 → 다른 칸을 탭하면 자리 바꾸기 (핫바 ↔ 가방 이동)';
    const html = `<div class="bp-wrap">
      <div class="bp-left">
        <div class="bp-grid">${rowsHtml}</div>
        <div class="bp-note">${esc2(lockNote)}</div>
        <div class="bp-hint" id="bp-hint">${esc2(selInfo)}</div>
      </div>
      <div class="bp-side">
        <div class="bp-portrait">${charUrl ? `<img src="${charUrl}" alt="내 농부" draggable="false">` : '🧑‍🌾'}</div>
        <div class="bp-equip">
          <div class="bp-eq" title="장착 무기">${sw ? SP.swordIconHtml(sw.id, 28) : '⚔️'}</div>
          <div class="bp-eq" title="장착 반지">${ringTxt}</div>
          <div class="bp-eq" title="반려동물">${petTxt}</div>
          <div class="bp-eq" title="배낭 단계">🎒<small>${lv}/3</small></div>
        </div>
        <div class="bp-gold">💰 ${p.gold.toLocaleString()} G</div>
        <button class="bp-trash" id="bp-trash" ${canTrash ? '' : 'disabled'} aria-label="선택한 아이템 버리기">🗑️</button>
      </div>
    </div>`;
    openModal('backpack', `🎒 가방 (인벤토리 · ${cap}/36칸)`, html, { foot: `<span class="paused-tag">1~5 도구 · 6 무기 · 7~36 일반 아이템 칸 · 가방을 보는 동안 시간은 멈춰 있어요</span><span class="paused-tag">배낭 ${cap}/36칸</span>`, onMount() {
      document.querySelectorAll('.bp-cell').forEach(el => el.onclick = () => {
        const idx = +el.dataset.bpidx;
        if (el.classList.contains('locked')) { toast('🔒 잠긴 줄이에요 — 마사 잡화점에서 배낭을 넓혀 보세요', ''); return; }
        if (bp.sel == null) {
          const e = G().ensureBag()[idx] || null;
          if (!e && idx !== 5) { toast('빈 칸이에요 — 아이템이 있는 칸을 먼저 선택하세요', ''); return; }
          bp.sel = idx; UI.openBackpack(); return;
        }
        if (bp.sel === idx) { bp.sel = null; UI.openBackpack(); return; }
        const r = G().bagSwapSlots(bp.sel, idx);
        if (r && r.ok) { toast(`🎒 자리 바꾸기 완료 (${bp.sel + 1} ↔ ${idx + 1}번 칸)`, 'good'); G().buildHotbar(); } else if (r && r.msg) toast(r.msg, 'bad');
        bp.sel = null; UI.openBackpack();
      });
      const tr = $('#bp-trash'); if (tr) tr.onclick = () => {
        if (bp.sel == null) return; const r = G().bagDiscard(bp.sel);
        if (r && r.ok) { toast(`🗑️ ${r.msg}`, ''); bp.sel = null; G().buildHotbar(); UI.openBackpack(); } else if (r && r.msg) toast(r.msg, 'bad');
      };
    } });
  };
  UI.openHelp = function () {
    const html = `<div style="font-size:13px;line-height:1.65;color:var(--ink)">
      <div class="card" style="margin-bottom:8px;display:block"><b>🏡 주민 출근·근무·퇴근 동선 (v1.2.1 · v1.2.2)</b><br>상점·시설 주인 19명은 <b>06:00</b>에 아침 스팟에서 출발해 보통 걸음 속도(40px/s)로 가게 문 앞까지 걸어가고, <b>문 앞에 도착하면 바로</b>(늦어도 08:50) 자기 건물 실내 카운터로 들어가 <b>18:00</b>까지 거기 있어요(문이 열려 있으면 카운터에서 만나요). 18:00에는 가게 문 앞에서 출발해 같은 속도로 저녁 목적지까지 걸어 <b>도착하면 그 자리에 멈춰요</b>(밤까지 머물러요). 어느 시간에든 같은 주민이 실내·야외에 두 번 나타나지 않아요! 지도·호감도의 위치 표시도 지금 시각의 실제 위치와 같아요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🏠 실내 맵 20곳 (v0.2.7)</b><br>야외 건물 문 앞에서 【행동】을 누르면 안으로 걸어 들어가요. 하단 <b>WELCOME 매트</b>(출구)로 걸어 나가거나 매트 앞에서 【행동】을 누르면 원래 문 앞으로 돌아옵니다. 실내에서는 카메라가 방 크기에 맞게 자동 정렬돼요. 카운터·침대·제단·게시판 앞에서 【행동】, 상점 주인에게 말을 걸면 대화·선물도 돼요!</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🌿 온실 · 축사 · 광산 로비 · 헌터 길드</b><br><b>온실</b>의 화단 8칸은 계절과 상관없이 사계절 내내 작물이 자라요 (괭이→씨앗→물뿌리개→수확, 싱크대에서 물 보충). <b>축사</b>에서는 매일 젖소 돌보기(우유)와 닭 돌보기(달걀) 가능! <b>별빛 언덕</b>의 등잔 사이 광산 입구로 광산 로비에 들어가고(보급 상자·승강기), 헌터 길드 부스로 들어가면 길드 카운터에서 검을 사고 현상수배 게시판을 볼 수 있어요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>⌨️ 데스크톱</b><br>이동: <span class="pill">WASD / 방향키</span> · 행동/대화: <span class="pill">Space / E</span> · 핫바 칸 선택: <span class="pill">1~9 · 0 · - · =</span> · 도구 전환: <span class="pill">Q</span> · 핫바 페이지: <span class="pill">[ ]</span> · 제작 <span class="pill">I</span> · 지도 <span class="pill">M</span> · 숙련도 <span class="pill">K</span> · 화면 축소 <span class="pill">Z / 마우스 휠 / 🔍</span> · 닫기 <span class="pill">Esc</span></div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🎒 배낭 가방 · 12 → 24 → 36칸 (v1.2.0)</b><br>핫바 끝 <b>🎒 버튼</b>(또는 핫바 ◀▶로 줄 넘김)으로 <b>가방(인벤토리)</b>을 열어요. 기본 12칸(1줄) → <b>마사 잡화점</b>에서 <b>큰 배낭 24칸(2,000 G)</b> · <b>디럭스 배낭 36칸(10,000 G)</b>을 살 수 있어요. 슬롯 두 개를 차례로 탭해 자리 바꾸기, 고른 아이템은 휴지통으로 버리기. 1~5번 도구 · 6번 무기 · 7번 이후는 자유로운 가방 칸!</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>📜 마을 광장 주민 의뢰 게시판 · 기본 퀘스트 10종 (v1.2.0)</b><br>마을 광장 분수대 북서쪽 나무 게시판에서 【행동】 → 주민 도트 초상화와 요구 품목을 보고 <b>수주하기</b> → 물건을 모아 <b>납품하기</b>! 수주할 의뢰가 남아 있으면 게시판 위에 ❗가 둥둥 떠요. 기본 퀘스트 10종(시작하기 → 첫 수확과 출하 → 항구 낚시 → 광산과 대장간 → 10층 보스 → 농장·집 → 성소 복원 → 유적·보물섬 → 인연/유적 50층)과 <b>모든 주민에게 인사하기 0/44</b>는 수주 없이 조건을 달성하면 자동 완료·보상·다음 단계 갱신!</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🪓 가구 회수 · 🗓️ 달력 · 🗺️ 지도 · 📖 도감</b><br>배치한 가구(우리 집 기본 의자 4·스툴·식탁과 새로 놓은 가구)는 <b>도끼를 들고 【행동】</b> → 도끼 휘두르며 톡! 회수(맨손이면 의자 앉기). 설치는 핫바에서 가구 아이템을 골라 【행동】. <b>달력</b>은 마사 잡화점 앞 달력판 · 우리 집 벽면 달력 · 마을 회관 접수대에서, <b>도감</b>은 세레나 도서관 전시대에서 열어요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>📱 모바일</b><br>왼쪽 조이스틱으로 이동, 오른쪽 아래 【행동】 버튼으로 대화·수확·채집·도구 사용. 오른쪽 사이드 버튼 6종: 🔍 줌 · 🗺️ 지도 · 🛠 제작 · ⭐ 숙련도 · 💖 호감도 · 📜 퀘스트. 핫바 ◀▶ 버튼으로 배낭 줄을 넘겨요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🤝 도구를 들어도 상호작용이 먼저!</b><br>어떤 도구를 들고 있어도 주민·건물 문·상점·출하 상자·보물상자·수확 가능한 작물·채집물 앞에서 【행동】을 누르면 대화/입장/수확/채집이 최우선으로 실행돼요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🌱 농사 루프</b><br>1) <b>괭이</b>로 밭 갈기 → 2) 7~12번의 <b>씨앗 봉투</b>를 골라 심기 → 3) <b>물뿌리개</b>로 물 주기(연못에서 물 보충) → 4) 집에서 <b>잠자리에 들기</b> → 5) 다 자란 작물 <b>수확</b> → 6) <b>📦 출하 상자</b>에서 판매! 계절은 30일(1년 120일)이고 계절이 바뀌면 지난 계절 작물은 시들어요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🔨 대장간 5단계 도구 강화</b><br>브리아나 대장간에서 괭이 · 물뿌리개 · 도끼 · 곡괭이 4종만 <b>기본 → 구리 → 철 → 금 → 별빛</b> 5단계로 강화! 괭이·물뿌리개는 범위(1칸 → 1×3 → 1×5 → 3×3 → 3×6, 물통 20→35→50→70→100), 도끼·곡괭이는 타격 횟수(4→3→2→1타)와 고급 통나무·고급 광맥·별빛 광맥 해금!</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>💦 스프링클러 제작</b><br>스프링클러는 상점에서 팔지 않아요. <b>🛠 제작</b>(오른쪽 🛠 버튼 또는 I)에서 광석으로 직접 제작 → 핫바 아이템 칸에서 골라 밭 타일을 바라보고 【행동】으로 설치. 매일 아침 설치 범위의 밭에 자동으로 물을 줘요. (일반 십자 4칸 · 고급 3×3 8칸 · 별빛 5×5 24칸)</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>⚔️ 검은 헌터 길드·던전에서</b><br>별빛 언덕 광산 앞 <b>헌터 길드</b> 부스로 들어가 실내 카운터에서 나무 검·강철 사냥검을 사고, 게시판에서 현상수배를 확인하세요. 광산 슬라임과 보물상자에서 <b>강철 사냥검</b>·<b>별빛 대검</b>을 얻어요. 얻은 검은 자동으로 6번 슬롯에 장착돼요.</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>🎣 낚시</b><br>항구 부두에서 <b>낚싯대</b>를 들고 행동 → "물었다!"가 뜨면 바로 행동 → 초록 구간에 바늘이 올 때 행동!</div>
      <div class="card" style="margin-bottom:8px;display:block"><b>💕 호감도</b><br>주민과 대화(+15/첫 인사) · 선물(최애 +100)로 최대 20하트. 7하트 고백 · 14하트 청혼 · 20하트 특별한 추억. 반칸(0.5하트)도 표시돼요.</div>
      <div class="card" style="display:block"><b>🕰️ 시간</b><br>하루는 실제 15분(06:00~02:00). 대화·지도·숙련도·상점·제작·도감·가방 등을 여는 동안 시간이 멈춰요.</div>
      <div style="text-align:center;margin-top:10px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn-parch" id="help-album">📸 데이트 사진첩</button><button class="btn-parch" id="help-sound">🔊 사운드 설정</button><a class="btn-parch" style="display:inline-flex;align-items:center;text-decoration:none" href="prompt:어나더 시즌 v1.2.2를 해 봤는데 이런 점이 좋았고 / 이런 부분을 고치면 좋겠어요: ">🌸 감상·버그 보내기</a></div>
    </div>`;
    openModal('help', '❓ 도움말·조작', html, { onMount() { const a = $('#help-album'), s = $('#help-sound'); if (a) a.onclick = () => { if (window.AS100 && window.AS100.openAlbum) window.AS100.openAlbum(); }; if (s) s.onclick = () => { if (window.AS100 && window.AS100.openSound) window.AS100.openSound(); }; } });
  };

  /* ═══════ FISHING UI ═══════ */
  UI.renderFishing = function () {
    const root = $('#fish-root'); if (!root) return; const f = G().fish;
    if (f.phase === 'idle') { root.classList.remove('on'); root.innerHTML = ''; fishShown = ''; return; }
    root.classList.add('on');
    if (fishShown !== f.phase) {
      fishShown = f.phase;
      let msg = '', cls = '', inner = '';
      if (f.phase === 'cast') { msg = '🌊 낚싯줄을 던졌어요… 기다려 보자'; inner = `<div class="fish-hint">물고기가 물면 【행동】 버튼! (한 번 더 누르면 그만두기)</div>`; }
      else if (f.phase === 'bite') { msg = '❗ 물고기가 물었다! 지금 잡아라!'; cls = 'bite'; inner = `<div class="fish-hint" id="fish-tick"></div>`; }
      else if (f.phase === 'reel') { msg = '🎣 타이밍에 맞춰 잡아라!'; inner = `<div class="fish-track"><div class="fish-zone" id="fish-zone"></div><div class="fish-needle" id="fish-needle"></div></div><div class="fish-hint">초록 구간에 바늘이 올 때 【행동】!</div>`; }
      root.innerHTML = `<div class="fish-box"><div class="fish-msg ${cls}" id="fish-msg">${msg}</div>${inner}</div>`;
    }
    if (f.phase === 'bite') { const el = $('#fish-tick'); if (el) el.textContent = Math.max(0, f.dur - f.t).toFixed(1) + '초 안에 【행동】!'; }
    if (f.phase === 'reel') { const z = $('#fish-zone'), n = $('#fish-needle'); if (z) { z.style.left = (f.zoneX * 100) + '%'; z.style.width = (f.wid * 100) + '%'; } if (n) n.style.left = (f.needle * 100) + '%'; }
  };

  /* ═══════ CUSTOMIZATION (v1.0.4 — 원작식 32×64 고해상도 슬림 도트 농부 프리셋 12종: 남 6 · 여 6) ═══════ */
  const DIR_ORDER = ['down', 'left', 'up', 'right'];
  function presetById(id) {
    const SP = window.AS_SPRITE; const L = (SP && SP.PRESETS) || [];
    for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
    return L[0] || { id: 'm1', tag: '남1', name: '밀짚모자 멜빵', gender: 'm' };
  }
  function curLook() {
    const SP = window.AS_SPRITE;
    if (cust.look && cust.look.preset === cust.preset) return cust.look;
    cust.look = SP.defaultLook(cust.preset);
    return cust.look;
  }
  function drawCustPreview() {
    const cv = $('#cust-preview'); if (!cv) return; const c = cv.getContext('2d'), W = cv.width, H = cv.height; custT += 0.05;
    c.imageSmoothingEnabled = false;
    const SP = window.AS_SPRITE;
    if (!SP || !SP.isReady()) { c.fillStyle = '#86ad62'; c.fillRect(0, 0, W, H); }
    else {
      for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
        const v = Math.floor(Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5) % 1 * 16);
        SP.drawTerrainTile(c, 0, 'm', v, x * 48, y * 48);
      }
      for (let x = 0; x < 5; x++) SP.drawTerrainTile(c, 0, 'p', (x * 5 + 2) & 15, x * 48, 5 * 48);
      for (let x = 0; x < 5; x++) SP.drawArtRect(c, 'fence', x * 48, 176, 48, 23);
      SP.drawArt(c, 'flowerbed', 30, 250, 0.9); SP.drawArt(c, 'flowerbed', 210, 250, 0.9);
      for (let i = 0; i < 8; i++) {
        const px = (i * 37 + custT * 20 * (i % 3 + 1)) % W, py = (i * 53 + custT * 26 * (i % 2 + 1)) % H;
        c.fillStyle = 'rgba(255,190,214,.9)'; c.fillRect(px | 0, py | 0, 4, 3);
      }
    }
    c.save(); c.translate(120, 268);
    /* v1.0.7 — 48×64 셀 × CH_DRAW 1.35 × 2.2 = 142×190px 미리보기 (스타듀풍 2.1등신 아담한 몸) */
    try { G().drawChar(c, { preset: cust.preset }, custT, false, cust.dir, 2.2); } catch (e) { /* v1.0.1 — 미리보기 오류가 화면 전체를 막지 않는다 */ }
    c.restore();
  }
  function paintThumb(cv, lookOrId, dir) {
    const SP = window.AS_SPRITE; if (!cv || !SP || !SP.isReady()) return;
    try {
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
      const o = (typeof lookOrId === 'string') ? { preset: lookOrId } : { look: lookOrId };
      const fr = SP.playerFrame(o, dir || 'down'); if (!fr) return;
      const cw = SP.CHW || 16, ch = SP.CHH || 32;
      const k = Math.min(cv.width / cw, cv.height / ch);
      const w = Math.round(cw * k), h = Math.round(ch * k);
      c.drawImage(fr, 0, 0, cw, ch, Math.round((cv.width - w) / 2), Math.round((cv.height - h) / 2), w, h);
    } catch (e) { console.warn('[cust] thumb', e && e.message); }
  }
  function renderCustChips() {
    const SP = window.AS_SPRITE; const L = (SP && SP.PRESETS) || [];
    const grid = $('#preset-grid'); if (!grid) return;
    const g = cust.genderTab;
    const shown = L.filter(p => g === 'all' || p.gender === g);
    grid.innerHTML = shown.map(p => `<button class="preset-card ${p.id === cust.preset ? 'on' : ''}" data-preset="${p.id}" aria-label="${p.tag || ''} ${p.name}" aria-pressed="${p.id === cust.preset}">` +
      `<canvas class="pc-thumb" width="64" height="128" data-p="${p.id}"></canvas>` +
      `<span class="pc-tag">${p.tag || ''}</span><b class="pc-name">${p.name}</b></button>`).join('');
    document.querySelectorAll('#cust-gender .cust-tab').forEach(b => { const on = b.dataset.gender === g; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    document.querySelectorAll('#cust-dirs .cust-dir').forEach(b => { const on = b.dataset.dir === cust.dir; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const pk = presetById(cust.preset);
    const lab = $('#cust-picked'); if (lab) lab.textContent = (pk.tag ? pk.tag + ' · ' : '') + pk.name + ' · 48×64 도트';
    // v1.0.1 — 썸네일은 마지막에(각각 try/catch) · 에셋 로딩 전이면 그리지 않고 SP.onReady 가 다시 부른다
    if (SP && SP.isReady()) grid.querySelectorAll('.pc-thumb').forEach(cv => paintThumb(cv, cv.dataset.p, 'down'));
    drawCustPreview();
  }
  function bindCustom() {
    const wrap = $('#cust-options');
    if (wrap) wrap.addEventListener('click', e => {
      const tab = e.target.closest('.cust-tab');
      if (tab) { cust.genderTab = tab.dataset.gender; renderCustChips(); return; }
      const card = e.target.closest('.preset-card');
      if (card) { cust.preset = card.dataset.preset; cust.look = (window.AS_SPRITE && window.AS_SPRITE.defaultLook) ? window.AS_SPRITE.defaultLook(cust.preset) : null; cust.dir = 'down'; renderCustChips(); return; }
    });
    const dirs = $('#cust-dirs');
    if (dirs) dirs.addEventListener('click', e => {
      const b = e.target.closest('.cust-dir'); if (!b) return;
      cust.dir = b.dataset.dir; renderCustChips();
    });
    const pv = $('#cust-preview');
    if (pv) pv.addEventListener('click', () => { cust.dir = DIR_ORDER[(DIR_ORDER.indexOf(cust.dir) + 1) % 4]; renderCustChips(); });
    ['in-name', 'in-farm'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('input', () => { el.value = el.value.slice(0, id === 'in-name' ? 8 : 10); }); });
    $('#btn-cust-back').onclick = () => { cancelCoopBoot(); G().showScreen('title'); };
    $('#btn-start').onclick = () => {
      const name = ($('#in-name').value || '').trim().slice(0, 8) || '하나';
      const farm = ($('#in-farm').value || '').trim().slice(0, 10) || '벚꽃 농장';
      const pl = { preset: cust.preset, name, farm, look: (window.AS_SPRITE && window.AS_SPRITE.defaultLook) ? window.AS_SPRITE.defaultLook(cust.preset) : null };
      const slot = pendingSlot; pendingSlot = null;
      G().newGame(pl, slot);
    };
  }

  /* ═══════ v0.2.9 멀티 세이브 슬롯 4개 ═══════ */
  let pendingSlot = null, slotDel = null, slotPick = false;
  function relTime(ts) {
    if (!ts) return '';
    const d = Date.now() - ts; const m = Math.floor(d / 60000);
    if (m < 1) return '방금 전'; if (m < 60) return m + '분 전'; const h = Math.floor(m / 60);
    if (h < 24) return h + '시간 전'; return Math.floor(h / 24) + '일 전';
  }
  function paintSlotPreview(cv, m) {
    const SP = window.AS_SPRITE; if (!cv || !SP || !SP.isReady()) return;
    try {
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
      // 잔디 배경칩
      c.fillStyle = '#9cc878'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#86b565'; c.fillRect(0, cv.height - 14, cv.width, 14);
      const fr = SP.playerFrame(lookOf(m), 'down');
      if (!fr) return;
      const fw = fr.width, fh = fr.height; const k = Math.min(cv.width / fw, (cv.height - 10) / fh) * 0.95;
      c.drawImage(fr, 0, 0, fw, fh, Math.round(cv.width / 2 - fw * k / 2), Math.round(cv.height - 6 - fh * k), Math.round(fw * k), Math.round(fh * k));
    } catch (e) { console.warn('[slot] preview', e && e.message); }
  }
  function lookOf(m) {
    if (m && m.look) return { look: m.look };
    return { preset: (m && m.preset) || 'm1' };
  }
  function renderSlots() {
    const grid = $('#slots-grid'); if (!grid) return;
    const metas = G().slotMetas();
    const SE = ['봄', '여름', '가을', '겨울'];
    grid.innerHTML = metas.map((m, i) => {
      const no = (i + 1) + '번 슬롯';
      if (!m) return `<div class="slot-card empty" data-slot="${i}">
        <div class="sc-head"><span class="sc-no">${no}</span><span class="sc-season">비어 있음</span></div>
        <div class="sc-empty">🌱 새 농장을 시작해 보세요</div>
        <div class="sc-btns"><button class="btn-wood alt" data-new="${i}">🌱 새 농장 만들기</button></div></div>`;
      const delOpen = slotDel === i;
      const rel = m.married ? '💍 ' + ((D.VMAP[m.married] || {}).name || '') + '와 결혼' : m.dating ? '💕 ' + ((D.VMAP[m.dating] || {}).name || '') + '와 연인' : '💌 연인이 없어요';
      const btn = slotPick
        ? `<button class="btn-wood alt" data-new="${i}">🌱 이 슬롯에 새로 시작</button>`
        : `<button class="btn-wood" data-load="${i}">📖 불러오기</button>`;
      const del = slotPick ? '' : (delOpen
        ? `<span class="sc-del-q">정말 삭제할까요?</span><button class="btn-parch danger" data-delyes="${i}">삭제</button><button class="btn-parch" data-delno="${i}">취소</button>`
        : `<button class="btn-parch" data-del="${i}">🗑 삭제</button>`);
      return `<div class="slot-card filled" data-slot="${i}">
        <div class="sc-head"><span class="sc-no">${no}</span><span class="sc-season">${m.seasonEmoji} ${m.year}년차 ${m.seasonName} ${m.day}일</span></div>
        <div class="sc-body">
          <canvas class="sc-prev" width="72" height="92" data-slot="${i}" aria-label="${esc(m.name)} 캐릭터 미리보기"></canvas>
          <div class="sc-info">
            <b class="sc-farm">${esc(m.farm)}</b>
            <div class="sc-line">🧑‍🌾 ${esc(m.name)} · 💰 ${Number(m.gold).toLocaleString()} G</div>
            <div class="sc-line">💗 호감도 합계 ${m.heartTotal} ♥ · 📖 도감 ${m.codex}/${m.codexTotal}</div>
            <div class="sc-line">${rel}</div>
            <div class="sc-line dim">🗓 ${m.daysPlayed}일째 · 💾 ${relTime(m.lastSeen)} 저장</div>
          </div>
        </div>
        <div class="sc-btns">${btn}${del}</div></div>`;
    }).join('');
    // v1.0.1 — 핸들러를 먼저 붙인 뒤 미리보기를 그린다(미리보기 예외가 불러오기/삭제 버튼을 막지 않는다)
    grid.querySelectorAll('[data-load]').forEach(b => b.onclick = () => { cancelCoopBoot(); const i = +b.dataset.load; pendingSlot = null; G().continueSlot(i); });
    grid.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { cancelCoopBoot(); pendingSlot = +b.dataset.new; slotDel = null; openCustom(); });
    grid.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { slotDel = +b.dataset.del; renderSlots(); });
    grid.querySelectorAll('[data-delno]').forEach(b => b.onclick = () => { slotDel = null; renderSlots(); });
    grid.querySelectorAll('[data-delyes]').forEach(b => b.onclick = () => { G().deleteSlot(+b.dataset.delyes); slotDel = null; renderSlots(); refreshTitle(); });
    if (window.AS_SPRITE && window.AS_SPRITE.isReady()) grid.querySelectorAll('canvas.sc-prev').forEach(cv => paintSlotPreview(cv, metas[+cv.dataset.slot]));
  }
  function openCustom() {
    cust.genderTab = 'all'; cust.dir = 'down';
    cust.look = (window.AS_SPRITE && window.AS_SPRITE.defaultLook) ? window.AS_SPRITE.defaultLook(cust.preset) : null;
    G().showScreen('custom');
    renderCustChips();
  }
  function refreshTitle() {
    const bc = $('#btn-continue'); if (bc) bc.hidden = !G().hasSave();
  }
  UI.refreshTitle = refreshTitle;
  UI.openSlots = function (pick) { slotPick = !!pick; slotDel = null; G().showScreen('slots'); renderSlots(); };
  /* v1.3.0 — 타이틀 「👥 친구와 멀티」: 새 농부 고르기 화면으로 (새 게임 뒤 coop 모달 / ?room 자동 입장) */
  UI._openCustomNew = function () { const e = G().firstEmptySlot(); pendingSlot = e >= 0 ? e : null; openCustom(); };
  UI.slotsPickMode = () => slotPick;
  UI.pendingSlot = () => pendingSlot;

  /* ═══════ TITLE PETALS ═══════ */
  function titlePetals() {
    const root = $('#title-petals'); if (!root) return;
    for (let i = 0; i < 22; i++) {
      const d = document.createElement('div'); d.className = 'tpetal';
      d.style.left = Math.random() * 100 + '%'; d.style.animationDuration = (7 + Math.random() * 8) + 's'; d.style.animationDelay = (-Math.random() * 12) + 's';
      d.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); d.style.opacity = 0.5 + Math.random() * 0.5; d.style.transform = `scale(${0.7 + Math.random() * 0.9})`;
      root.appendChild(d);
    }
  }

  /* ═══════ INIT ═══════ */
  UI.init = function () {
    installClickGuards();
    titlePetals();
    $('#btn-new').onclick = () => {
      cancelCoopBoot();
      const e = G().firstEmptySlot();
      if (e >= 0) { pendingSlot = e; openCustom(); } else { pendingSlot = null; UI.openSlots(true); }
    };
    const bc = $('#btn-continue'); bc.onclick = () => { cancelCoopBoot(); UI.openSlots(false); refreshTitle(); };
    /* v1.3.0 — 타이틀 👥 친구와 멀티 버튼 (v1.3.1: 이 경로만 멀티 자동 입장/모달) */
    const bco = $('#btn-coop'); if (bco) bco.onclick = () => { if (window.AS_COOP && window.AS_COOP.onTitleCoop) window.AS_COOP.onTitleCoop(); };
    const sb = $('#btn-slots-back'); if (sb) sb.onclick = () => { cancelCoopBoot(); pendingSlot = null; G().showScreen('title'); };
    bindCustom(); renderCustChips();
    const qz = $('#q-zoom'); if (qz) qz.onclick = () => { if (!UI.modalOpen() && !UI.dlgOpen()) G().cycleZoom(); };
    const qmap = $('#q-map'); if (qmap) qmap.onclick = () => { if (!G().paused() || UI.modalName() === 'map') UI.openMap(); };
    const qc = $('#q-craft'); if (qc) qc.onclick = () => { if (!UI.modalOpen() && !UI.dlgOpen()) UI.openCraft(); };
    const qsk = $('#q-skill'); if (qsk) qsk.onclick = () => { if (!UI.modalOpen() && !UI.dlgOpen()) UI.openSkills(); };
    /* v1.2.0 오른쪽 사이드 바로가기 6종 — 💖 호감도 · 📜 퀘스트 · 🎒 가방 */
    const qfr = $('#q-friend'); if (qfr) qfr.onclick = () => { if (!UI.modalOpen() && !UI.dlgOpen()) UI.openFriendship(); };
    const qqu = $('#q-quest'); if (qqu) qqu.onclick = () => { if (!UI.modalOpen() && !UI.dlgOpen()) UI.openQuests(); };
    /* v1.2.0 핫바 왼쪽 끝 🎒 가방 버튼은 buildHotbar 가 매번 다시 그리므로 문서 위임으로 받는다 */
    document.addEventListener('click', e => { const b = e.target && e.target.closest ? e.target.closest('#bag-btn') : null; if (!b) return; if (UI.modalOpen() || UI.dlgOpen()) return; if (performance.now() - (UI.modalOpenedAt() || 0) < GUARD_MS && UI.modalOpenedAt() > 0) { } UI.openBackpack(); });
    const bm = $('#btn-menu'); if (bm) bm.onclick = () => { if (!UI.modalOpen() && !UI.dlgOpen() && !G().transitioning) UI.openMenu(); };
    setInterval(() => { if (G().screen() === 'custom') drawCustPreview(); }, 120);
    // v1.0.1 — 에셋 로딩이 끝나면 커스터마이징 썸네일·슬롯 미리보기·타이틀을 자동으로 다시 그린다
    if (window.AS_SPRITE && window.AS_SPRITE.onReady) window.AS_SPRITE.onReady(() => {
      const sc = G().screen();
      if (sc === 'custom') renderCustChips();
      else if (sc === 'slots') renderSlots();
      refreshTitle();
    });
  };
  return UI;
})();
document.addEventListener('DOMContentLoaded', () => { window.G.init(); });
