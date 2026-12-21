/* 챈카이브 블로그 스튜디오 — 메인 로직 */
(function () {
  'use strict';
  const D = window.CS_DATA;
  const B = window.CS_BOARD || null;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('cs_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cs_' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('cs_' + k); } catch (e) {} }
  };
  const now = () => new Date();
  const dateKey = () => {
    const d = now(), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  const num = n => (n == null || isNaN(n)) ? '—' : Number(n).toLocaleString('ko-KR');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const noSpace = t => (t || '').replace(/\s/g, '');

  /* 대기 원고 + 전용 스레드·클립 대본 */
  const QUEUE_EXTRA = window.CS_QUEUE_EXTRA || {};
  function queueAll() {
    return (window.CS_QUEUE || []).map(q => {
      const x = QUEUE_EXTRA[q.id];
      return x ? Object.assign({}, q, { thread: x.t || '', comment: x.c || '', clip: x.k || null }) : Object.assign({}, q, { thread: '', comment: '', clip: null });
    });
  }
  /* ── 발행 완료 이력 ──
     window.CS_PUBLISHED: 이미 발행된 글(기본 시드)
     cs_doneLog: 이 폰에서 ✅ 발행 완료를 누른 글 (localStorage 유지)
     cs_publishLog: 1일 1블로그 체크 날짜 */
  const PUB_SEED = '2026-12-19a';
  function seedDone() {
    let list = LS.get('doneLog', null);
    if (!Array.isArray(list)) list = [];
    if (LS.get('doneSeed', '') !== PUB_SEED) {
      (window.CS_PUBLISHED || []).forEach(p => {
        if (!list.some(x => x.id === p.id)) list.push({
          id: p.id, title: p.title, kw: p.kw, date: p.date, url: p.url || '',
          thread: p.thread || '', comment: p.comment || '', clip: p.clip || null
        });
      });
      LS.set('doneLog', list); LS.set('doneSeed', PUB_SEED);
    }
    return list;
  }
  function doneIds() { return new Set(seedDone().map(x => x.id)); }
  /* 대기열 = 아직 발행하지 않은 글만 */
  function queueOpen() { const d = doneIds(); return queueAll().filter(q => !d.has(q.id)); }
  function postById(id) { return seedDone().find(x => x.id === id) || null; }

  /* 대기 원고 유형 → 카드뉴스 푸터 주제 */
  const TOPIC_OF = { info: 'INFO', fit: 'RUN', food: 'FOOD', cafe: 'CAFE', trip: 'TRIP', item: 'LIFE' };
  const topicOfQueue = q => TOPIC_OF[q.type] || (D.templates[q.type] || {}).topic || 'LIFE';
  const typeLabel = q => (D.templates[q.type] || {}).label || '원고';

  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms || 1900);
  }
  async function copyText(text) {
    if (!text) { toast('복사할 내용이 없어요'); return false; }
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
        return ok;
      } catch (e2) { toast('복사가 막혔어요. 길게 눌러 복사해 주세요'); return false; }
    }
  }
  async function copyHtml(html, text) {
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' })
        })]);
        return true;
      }
      throw new Error('no clipboardItem');
    } catch (e) { return copyText(text); }
  }

  /* ══════════ 탭 ══════════ */
  const VIEW_MAP = {
    home: ['home'], kw: ['kw'], write: ['write'], growth: ['growth'],
    draft: ['write', 'draft'], queue: ['write', 'queue'], clip: ['write', 'clip'],
    index: ['growth', 'index'], routine: ['growth', 'routine'], bench: ['growth', 'bench'], sponsor: ['growth', 'sponsor']
  };
  function setWriteView(v) {
    $$('#writeTabs button').forEach(b => b.classList.toggle('on', b.dataset.w === v));
    ['draft', 'clip', 'queue'].forEach(k => {
      const el = $('#w-' + k); if (el) el.classList.toggle('hidden', k !== v);
    });
  }
  function setGrowthView(v) {
    $$('#growthTabs button').forEach(b => b.classList.toggle('on', b.dataset.g === v));
    ['sponsor', 'index', 'bench', 'routine'].forEach(k => {
      const el = $('#g-' + k); if (el) el.classList.toggle('hidden', k !== v);
    });
    if (v === 'index') { renderIndex(); renderChart(); }
    if (v === 'routine') renderRoutine();
    if (v === 'sponsor') { renderMonthCard(); renderSponsor(); }
    if (v === 'bench') renderBench();
  }
  function goTab(id) {
    const m = VIEW_MAP[id] || ['home'];
    const tab = m[0];
    $$('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + tab));
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    if (m[1]) { if (tab === 'write') setWriteView(m[1]); else setGrowthView(m[1]); }
    if (tab === 'home') renderHome();
    if (tab === 'kw') { renderKwToday(); renderKeywords(); }
    if (tab === 'write' && (!m[1] || m[1] === 'draft')) {
      if (!$('#eTitle').value.trim()) $('#eTitle').value = $('#dTitle').value;
      updateTitleCount(); updateTitleIdeas(); updateDiag();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('#nav button').forEach(b => b.addEventListener('click', () => goTab(b.dataset.tab)));
  $('#writeTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; setWriteView(b.dataset.w);
  });
  $('#growthTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; setGrowthView(b.dataset.g);
  });

  const appHead = $('#appHead');
  window.addEventListener('scroll', () => appHead.classList.toggle('stuck', window.scrollY > 4), { passive: true });

  /* ══════════ 키워드 ══════════ */
  const customKw = LS.get('customKw', []);
  let kwFilter = { grade: 'all', cat: 'all', q: '', sort: 'comp' };

  const gradeOf = comp => comp == null ? 'C' : (comp < 0.5 ? 'S' : (comp <= 1.5 ? 'A' : 'C'));
  const compOf = k => (k.comp != null ? k.comp : (k.total ? k.posts / k.total : null));

  function allKeywords() {
    return customKw.map(k => Object.assign({ custom: true }, k)).concat(D.keywords.map(k => Object.assign({}, k)));
  }

  function renderCatChips() {
    const cats = ['all'].concat(Array.from(new Set(allKeywords().map(k => k.cat))));
    $('#kwCatChips').innerHTML = cats.map(c =>
      `<button class="chip${c === kwFilter.cat ? ' on' : ''}" data-cat="${esc(c)}">${c === 'all' ? '카테고리 전체' : esc(c)}</button>`
    ).join('');
  }

  function kwCard(k, isCur) {
    const comp = compOf(k), g = gradeOf(comp);
    const pct = Math.max(3, Math.min(100, Math.round((1 - Math.min(comp, 2) / 2) * 100)));
    const barColor = g === 'S' ? 'var(--point)' : g === 'A' ? 'var(--blue)' : 'var(--ink-3)';
    const titles = (k.titles || []).filter(Boolean);
    return `<article class="kw${isCur ? ' cur' : ''}" data-k="${esc(k.k)}">
      <div class="kw-top">
        <div class="kw-name">${esc(k.k)}</div>
        <span class="badge ${g}">${g}</span>
        <span class="badge cat">${esc(k.cat)}</span>
      </div>
      <div class="kw-meta">
        <span>월 검색 <b>${num(k.total)}</b></span>
        <span>발행 <b>${num(k.posts)}</b></span>
        <span>경쟁 <b>${comp == null ? '—' : comp.toFixed(2)}</b></span>
        ${k.pc ? `<span style="color:var(--ink-3)">PC ${num(k.pc)} · 모바일 ${num(k.mo)}</span>` : ''}
      </div>
      <div class="kw-bar"><i style="width:${pct}%;background:${barColor}"></i></div>
      ${k.intent ? `<div class="kw-sub"><span class="lbl">의도</span>${esc(k.intent)}</div>` : ''}
      ${titles.length ? `<div class="kw-title">💡 ${esc(titles[0])}<span style="color:var(--ink-3)"> · ${titles[0].length}자</span></div>` : ''}
      ${connectHtml(k.k)}
      ${k.note ? `<div class="kw-note reveal">${esc(k.note)}</div>` : ''}
      <div class="kw-actions">
        <button class="btn xs" data-act="write">이 키워드로 글쓰기</button>
        ${titles.length ? '<button class="btn xs ghost" data-act="copyTitle">제목 복사</button>' : ''}
        ${k.custom ? '<button class="btn xs ghost" data-act="del">삭제</button>' : '<button class="btn xs ghost" data-act="more">메모</button>'}
      </div>
    </article>`;
  }

  function renderKeywords() {
    $('#kwGradeChips').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.grade === kwFilter.grade));
    renderCatChips();
    let list = allKeywords();
    if (kwFilter.grade !== 'all') list = list.filter(k => gradeOf(compOf(k)) === kwFilter.grade);
    if (kwFilter.cat !== 'all') list = list.filter(k => k.cat === kwFilter.cat);
    if (kwFilter.q) {
      const q = kwFilter.q.toLowerCase();
      list = list.filter(k => (k.k + ' ' + (k.note || '') + ' ' + (k.intent || '')).toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      if (kwFilter.sort === 'comp') return compOf(a) - compOf(b);
      if (kwFilter.sort === 'total') return (b.total || 0) - (a.total || 0);
      return (a.posts || 0) - (b.posts || 0);
    });
    $('#kwList').innerHTML = list.length ? list.map(k => kwCard(k, k.k === (kwTodayPick() || {}).k)).join('')
      : '<div class="card" style="text-align:center;color:var(--ink-3);font-size:13px">조건에 맞는 키워드가 없어요</div>';
    $('#kwCount').textContent = list.length + '개 · S ' + list.filter(k => gradeOf(compOf(k)) === 'S').length;
  }

  $('#kwGradeChips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    kwFilter.grade = b.dataset.grade; renderKeywords();
  });
  $('#kwCatChips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    kwFilter.cat = b.dataset.cat; renderKeywords();
  });
  $('#kwSortChips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    kwFilter.sort = b.dataset.sort;
    $('#kwSortChips').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
    renderKeywords();
  });
  $('#kwSearch').addEventListener('input', e => { kwFilter.q = e.target.value.trim(); renderKeywords(); });

  $('#kwList').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    const cardEl = e.target.closest('.kw');
    if (!btn) { if (cardEl) kwPin(cardEl.dataset.k); return; }
    const card = btn.closest('.kw'); const name = card.dataset.k;
    const k = allKeywords().find(x => x.k === name);
    if (btn.dataset.act === 'more') { card.classList.toggle('open'); return; }
    if (!k) return;
    if (btn.dataset.act === 'copyTitle') {
      const t = (k.titles || [])[0] || '';
      copyText(t).then(ok => ok && toast('제목을 복사했어요'));
      return;
    }
    if (btn.dataset.act === 'del') {
      if (!confirm('이 키워드를 삭제할까요?')) return;
      const i = customKw.findIndex(x => x.k === k.k);
      if (i >= 0) { customKw.splice(i, 1); LS.set('customKw', customKw); renderKeywords(); buildDatalist(); toast('삭제했어요'); }
      return;
    }
    if (btn.dataset.act === 'write') {
      $('#dKw').value = k.k;
      $('#dType').value = pickType(k.k, k.cat);
      if ((k.titles || [])[0]) $('#dTitle').value = k.titles[0];
      updateTitleCount(); updateTitleIdeas();
      goTab('draft');
      toast('원고 탭으로 키워드를 넘겼어요');
    }
  });

  function pickType(kw, cat) {
    const k = kw || '';
    if (/러닝|운동|스트레칭|F45|하이록스|요가/.test(k)) return 'fit';
    if (/카페|디저트|베이커리|빵/.test(k)) return 'cafe';
    if (/맛집|국밥|양꼬치|순대|갈비|파스타|식당/.test(k)) return 'food';
    if (cat === '동네') return 'food';
    if (cat === '여행') return 'trip';
    if (cat === '제도·혜택') return 'info';
    if (/공휴일|제철|세액|지원금|신청|정리|방법/.test(k)) return 'info';
    return 'item';
  }

  /* 키워드 추가 */
  function addPreview() {
    const s = parseFloat($('#addSearch').value), p = parseFloat($('#addPosts').value);
    const el = $('#addPreview');
    if (s > 0 && p >= 0) {
      const c = p / s, g = gradeOf(c);
      el.innerHTML = `경쟁강도 <b>${c.toFixed(2)}</b> · <b style="color:${g === 'S' ? 'var(--point)' : g === 'A' ? 'var(--blue)' : 'var(--ink-2)'}">${g}급</b>${c < 0.5 ? ' 초황금' : c <= 1.5 ? ' 황금' : ' — 1면은 어려워요'}`;
    } else {
      el.textContent = '경쟁강도를 넣으면 등급을 자동 계산해요 (0.5 미만 S / 1.5 이하 A).';
    }
  }
  ['#addSearch', '#addPosts'].forEach(s => $(s).addEventListener('input', addPreview));

  $('#btnAddKw').addEventListener('click', () => {
    const k = $('#addKw').value.trim();
    const total = parseFloat($('#addSearch').value);
    const posts = parseFloat($('#addPosts').value);
    const cat = $('#addCat').value;
    const note = $('#addNote').value.trim();
    if (!k) { toast('키워드를 입력해 주세요'); $('#addKw').focus(); return; }
    if (!(total > 0) || !(posts >= 0)) { toast('검색량과 발행량을 숫자로 넣어 주세요'); return; }
    if (allKeywords().some(x => x.k === k)) { toast('이미 있는 키워드예요'); return; }
    customKw.push({ k, cat, total, posts, comp: posts / total, note: note || '', intent: '', titles: [], added: dateKey() });
    LS.set('customKw', customKw);
    $('#addKw').value = ''; $('#addSearch').value = ''; $('#addPosts').value = ''; $('#addNote').value = '';
    addPreview(); renderKeywords(); buildDatalist();
    toast('저장했어요 · ' + k);
  });

  function buildDatalist() {
    $('#kwDatalist').innerHTML = allKeywords().map(k => `<option value="${esc(k.k)}">`).join('');
  }

  function renderRefs() {
    $('#refList').innerHTML = '<div class="rank-list">' + D.reference.map(r => `
      <div class="rank">
        <div class="rk first">1위</div>
        <div class="body"><div class="kw2">${esc(r.k)}</div><div class="meta">${esc(r.result)} · ${esc(r.note)}</div></div>
        <div class="go" style="color:var(--ink-3)">${esc(r.date)}</div>
      </div>`).join('') + '</div>';
  }
  function renderDropped() {
    $('#dropList').innerHTML = D.dropped.map(d =>
      `<span class="pill-note">${esc(d.k)} <b>${num(d.total)}</b><span style="color:var(--ink-3)"> / ${d.comp}</span></span>`
    ).join('');
  }

  /* ══════════ 원고 생성 ══════════ */
  /* 예전에는 빈칸을 머스태시(중괄호 두 겹)로 남겨서, 복사해 붙이면 템플릿 문법이 그대로 노출됐어요.
     2026-12-01 수정: 머스태시를 없애고 [대괄호 안내] 또는 실제 입력값으로만 채웁니다. */
  const TODO = s => '[' + s + ']';
  const typeTpl = () => D.templates[$('#dType').value] || D.templates.item;
  const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const hasNum = s => /[0-9]/.test(s);
  const uniq = arr => arr.filter((v, i) => arr.indexOf(v) === i);

  function draftInput() {
    return {
      kw: $('#dKw').value.trim(),
      name: $('#dName').value.trim(),
      /* 소재 제목칸만 — 에디터에 열려 있는 다른 글 제목이 섞이지 않게 (#eTitle 폴백 제거) */
      title: $('#dTitle').value.trim(),
      type: $('#dType').value,
      info: $('#dInfo').value.trim(),
      good: $('#dGood').value.trim(),
      bad: $('#dBad').value.trim(),
      q: [$('#dQ1').value.trim(), $('#dQ2').value.trim(), $('#dQ3').value.trim()].filter(Boolean),
      sp: spDraftState()
    };
  }

  function editorBody() {
    const el = $('#eBody');
    return el ? String(el.value || '').trim() : '';
  }

  /* 메모·에디터 본문에서 '실제 문장'만 뽑기 — 소제목·표 행·Q/A·태그·이모지 항목 줄은 뺍니다 */
  function realLines() {
    return uniq(arguments.length
      ? Array.from(arguments).filter(Boolean).join('\n')
        .replace(/([.!?])\s+/g, '$1\n').split('\n')
        .map(l => clean(l))
        .filter(l => l.length >= 6 && l.length <= 90)
        .filter(l => l.indexOf('|') < 0)
        .filter(l => !/^[0-9]+[.)]\s/.test(l))
        .filter(l => !/^(Q|A)\s*[.)]/.test(l))
        .filter(l => !/^[#\-·•*>]/.test(l))
        .filter(l => !/^[📍🕒📞💰⭐]/.test(l))
        .filter(l => !/[{}]/.test(l))
      : []);
  }

  /* 키워드·제목으로 대기 원고(18편) 찾기 */
  function queueHit(d) {
    const list = queueAll();
    const nk = norm(d.kw), nt = norm(d.title);
    let hit = null;
    if (nk) hit = list.find(q => norm(q.kw) === nk);
    if (!hit && nk) hit = list.find(q => norm(q.kw) && (norm(q.kw).indexOf(nk) >= 0 || nk.indexOf(norm(q.kw)) >= 0));
    if (!hit && nt) hit = list.find(q => norm(q.title) === nt);
    if (!hit && nt && nt.length >= 12) hit = list.find(q => norm(q.title).indexOf(nt.slice(0, 12)) >= 0);
    return hit || null;
  }

  function firstCommentOf(q) {
    return [q.comment, q.title, D.blogUrl].filter(Boolean).join('\n');
  }

  function defaultAsk(d) {
    const who = d.name || d.kw;
    const byType = {
      food: who + ' 가보신 분 있나요?',
      cafe: who + ' 자리 어디가 좋으셨어요?',
      item: who + ' 써보신 분 계세요?',
      fit: d.kw + ', 어떻게들 하고 계세요?',
      trip: who + ' 다녀오실 계획 있나요?',
      info: d.kw + ' 챙기실 분 있나요?'
    };
    return byType[d.type] || who + ' 어떻게 생각하세요?';
  }

  function shorten(s, n) {
    s = clean(s);
    if (s.length <= n) return s;
    const cut = s.slice(0, n);
    const i = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf(','), cut.lastIndexOf(' '));
    return (i > n * 0.5 ? cut.slice(0, i) : cut).trim() + '…';
  }

  /* 실제 문장으로 스레드 2종 짜기 (a: 어그로·반전형 / b: 공감·수다형) */
  function composeThread(d, text, opts) {
    opts = opts || {};
    const kw = d.kw || '';
    const name = d.name || '';
    const pool = realLines(text);
    const nums = pool.filter(hasNum);
    const soft = pool.filter(l => !hasNum(l));
    const caveat = pool.filter(l => /(다만|아쉽|단점|주의|조심|번거|불편|걱정|놓치)/.test(l));
    const asks = pool.filter(l => /\?\s*$/.test(l));
    const ask = asks[0] || (d.q && d.q[0]) || defaultAsk(d);
    const link = '자세한 건 첫 댓글 링크에 있어요.';

    if (!pool.length) {
      /* 아직 아무것도 안 적힌 상태 — 자리표시자 대신 자연스러운 안내 */
      const a = [
        kw ? kw + ', 지금은 소재 메모가 비어 있어요.' : '소재 메모가 아직 비어 있어요.',
        '한 줄만 적어 주시면 바로 스레드로 바꿔 드릴게요. (얼마였는지, 어디서 봤는지, 아쉬웠던 것 하나)',
        '자세한 내용은 첫 댓글 링크에 달아두는 방식이에요.',
        ask
      ].join('\n');
      const b = [
        '요즘 ' + (kw || '이 주제') + ' 찾아보시는 분들 많죠.',
        '저는 이번엔 ' + (typeTpl().label || '정보') + ' 쪽으로 정리해 보려고요.',
        '숫자랑 조건부터 확인하고, 확인한 것만 적을게요.',
        '올리고 나면 첫 댓글에 링크 달아둘게요.',
        ask
      ].join('\n');
      return { a, b, c: [d.title || kw, D.blogUrl].filter(Boolean).join('\n') };
    }

    /* 경험 기록이 있으면 1인칭으로, 없으면 '정리했다' 톤으로 — 안 가본 곳을 다녀온 것처럼 쓰지 않습니다 */
    const visited = opts.visited != null ? opts.visited : !!(d.good || d.bad || d.info || editorBody());

    /* 본문 순서를 지켜 첫 문장 → 숫자 문장 → 아쉬운 문장 순으로 */
    const first = pool[0];
    const second = pool.find((l, i) => i > 0 && l !== first) || '';
    const numLine = pool.find(l => hasNum(l) && l !== first && l !== second) || '';

    const aLines = [
      first ? shorten(first, 68) : '',
      second ? shorten(second, 68) : '',
      numLine ? shorten(numLine, 68) : '',
      caveat[0] && caveat[0] !== numLine ? shorten(caveat[0], 68) : '',
      link,
      ask
    ].filter(Boolean);

    const bHead = visited
      ? [kw ? '요즘 ' + kw + ' 찾는 분들 많더라고요.' : '요즘 이것저것 찾아보고 있어요.',
         name ? '저도 그중 하나였는데 ' + name + ' 쪽으로 정리했어요.' : '저도 그중 하나였어요.']
      : [kw ? '요즘 ' + kw + ' 검색하시는 분들 많죠.' : '요즘 이것저것 찾아보고 있어요.',
         '저도 필요해서 이번에 정리해 봤어요.'];
    /* 수다형은 첫 문장이 인사말과 겹치니 두 번째 문장부터 */
    const bMid = [second, numLine]
      .filter(l => l && l !== first)
      .map(l => shorten(l, 68))
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 2);
    const bLines = bHead.concat(bMid, [
      caveat[0] ? shorten(caveat[0], 68) : '',
      visited ? '사진이랑 숫자는 블로그에 다 적어뒀어요.' : '정리한 내용은 첫 댓글 링크에 모아뒀어요.',
      ask
    ].filter(Boolean)).filter(Boolean);

    return {
      a: uniq(aLines).slice(0, 6).join('\n'),
      b: uniq(bLines).slice(0, 7).join('\n'),
      c: [d.title || kw, D.blogUrl].filter(Boolean).join('\n')
    };
  }

  function buildThread(d) {
    /* 1) 대기 원고 18편과 매칭되면 이미 써 둔 스레드 본문 + 첫 댓글 틀을 그대로 */
    const q = queueHit(d);
    if (q && q.thread) {
      const alt = composeThread({ kw: q.kw, name: '', type: q.type, q: [] }, q.body, { visited: true });
      return { a: q.thread, b: alt.b, c: firstCommentOf(q) };
    }
    /* 2) 새 키워드·메모 — 입력한 문장/숫자로 채움 */
    let text = [d.info, d.good, d.bad, editorBody()].filter(Boolean).join('\n');
    if (!text && q && q.body) text = q.body;
    return composeThread(d, text);
  }

  function infoLines(info) {
    if (!info) return ['📍 주소: ' + TODO('주소'), '🕒 영업시간: ' + TODO('영업시간')];
    return info.split('\n').map(l => l.trim()).filter(Boolean);
  }

  function buildSkeleton(d) {
    const t = typeTpl();
    const name = d.name || TODO('제품·장소 이름');
    const kw = d.kw || TODO('메인 키워드');
    /* 정보형 중 날짜·일정 계열(공휴일·축제 등)은 '대상·혜택·신청' 틀이 안 맞아 따로 짭니다 */
    const infoCal = d.type === 'info' && INFO_CALENDAR_RE.test([d.kw, d.title].join(' '));
    const S = infoCal ? ['한눈에 보는 일정', '월별 · 구간 정리', '알아둘 점', '마무리'] : t.sections;
    const info = d.info.split('\n').map(l => l.trim()).filter(Boolean);
    const tips = TODO('웨이팅·주차·포장·관리법 같은 실용 팁');
    const qa = d.q.length ? 'Q. ' + d.q[0] + '\nA. ' + TODO('짧은 답') : TODO('자주 묻는 질문 하나와 답');

    const intros = {
      food: [`${kw} 찾다가 ${name} 얘기가 자주 보여서 다녀왔어요.`, TODO('거리·시간·날씨 같은 계기 한 줄'), '생각보다 괜찮아서 기록으로 남겨 둡니다.'],
      cafe: [`${kw} 찾다가 ${name}에서 쉬어 가기로 했어요.`, TODO('들른 날·시간대 같은 계기 한 줄'), '자리랑 메뉴 위주로 적어 둡니다.'],
      item: [`${kw} 찾다 보면 ${name}이 계속 눈에 밟혀서 결국 샀어요.`, TODO('필요했던 상황·비교하다 고른 이유 한 줄'), '며칠 써 보고 느낀 것만 적어 둡니다.'],
      fit: [`${kw} 때문에 옷장을 뒤적이다가 ${name}을 꺼내 입어봤어요.`, TODO('뛴 날씨·거리처럼 계기가 된 상황 한 줄'), '입어본 느낌 위주로 적어 둡니다.'],
      trip: [`${kw} 정리하다가 ${name} 사진을 다시 보게 됐어요.`, TODO('가게 된 계기·함께 간 사람 한 줄'), '기억에 남는 것만 적어 둡니다.'],
      info: [`${kw}, 12월에 챙길 것만 추려서 적어 둡니다.`, TODO('확인한 기준일·자료 출처 한 줄'), '숫자만 봐도 되게 정리했어요.'],
      infoCal: [`${kw}, 내년 일정만 추려서 적어 둡니다.`, TODO('확인한 기준일·자료 출처 한 줄 — 정부·천문연 등'), '달력만 봐도 되게 정리했어요.']
    };

    const bodies = {
      food: [
        info.length ? info : ['📍 주소: ' + TODO('주소'), '🕒 영업시간: ' + TODO('영업시간')],
        [TODO('메뉴 이름과 가격을 한 줄씩')],
        [d.good || TODO('먹어본 느낌·디테일 두세 줄')],
        [tips, d.bad ? '아쉬운 점: ' + d.bad : '', qa],
        [TODO('한 줄 평'), TODO('A vs B 질문 — 예: 국물 vs 볶음, 어느 쪽?')]
      ],
      cafe: [
        info.length ? info : ['📍 주소: ' + TODO('주소'), '🕒 영업시간: ' + TODO('영업시간')],
        [TODO('마신 메뉴와 가격, 자리 배치 한 줄')],
        [d.good || TODO('마셔본 느낌·분위기 두세 줄')],
        [tips, d.bad ? '아쉬운 점: ' + d.bad : '', qa],
        [TODO('한 줄 평'), TODO('A vs B 질문 — 예: 창가 vs 구석, 어느 자리?')]
      ],
      item: [
        [TODO('왜 이걸 골랐는지 — 비교하다 남은 이유 두 줄')],
        info.length ? info : ['모델: ' + TODO('정확한 제품명'), '가격: ' + TODO('구매가')],
        [d.good || TODO('써본 느낌·디테일 두세 줄')],
        [d.bad ? '아쉬운 점: ' + d.bad : TODO('아직 아쉬운 점 한 줄'), tips, qa],
        [TODO('한 줄 평'), TODO('A vs B 질문 — 예: 이 모델 vs 저 모델, 어느 쪽?')]
      ],
      fit: [
        [TODO('기온·거리 같은 기준 한 줄'), TODO('겹 수와 순서')],
        info.length ? info : [TODO('입어본 조합 — 안쪽·가운데·겉옷')],
        [d.good || TODO('입어보고 느낀 점 두세 줄')],
        [d.bad ? '아쉬운 점: ' + d.bad : '', tips, qa],
        [TODO('한 줄 평'), TODO('A vs B 질문 — 예: 반팔 vs 긴팔 레이어, 어느 쪽?')]
      ],
      trip: [
        [TODO('가게 된 계기·동행 한 줄')],
        info.length ? info : [TODO('가는 방법·동선')],
        [d.good || TODO('직접 보고 느낀 것 두세 줄')],
        [tips, d.bad ? '아쉬운 점: ' + d.bad : '', qa],
        [TODO('한 줄 평'), TODO('A vs B 질문 — 예: 오전 vs 오후, 언제 갈래요?')]
      ],
      info: [
        ['대상: ' + TODO('누가 받을 수 있는지'), '조건: ' + TODO('소득·기간 같은 조건')],
        info.length ? info : ['금액·혜택: ' + TODO('숫자로'), '기간: ' + TODO('언제까지')],
        [TODO('신청 사이트·창구와 순서 세 줄')],
        [TODO('놓치기 쉬운 점'), d.bad ? d.bad : '', qa],
        [TODO('한 줄 평'), TODO('A vs B 질문 — 예: 지금 신청 vs 연초, 어느 쪽?')]
      ],
      infoCal: [
        ['일수·기간: ' + TODO('총 며칠인지, 언제부터 언제까지')],
        info.length ? info : [TODO('월별 일정을 한 줄씩 (확인한 자료만)')],
        [TODO('주말 겹침·대체휴일처럼 헷갈리는 점'), d.bad ? d.bad : '', qa],
        [TODO('한 줄 정리'), TODO('A vs B 질문 — 예: 5월 연차 vs 9월 연차, 어느 쪽?')]
      ]
    };

    const head = infoCal ? intros.infoCal : (intros[d.type] || intros.item);
    const body = infoCal ? bodies.infoCal : (bodies[d.type] || bodies.item);
    const blocks = S.map((sec, i) => sec + '\n' + (body[i] || []).filter(Boolean).join('\n'));

    const tagBase = kw.replace(/[\s\[\]]/g, '');
    /* 정보형은 '#키워드후기' 대신 '#키워드정리' — 후기 태그가 어울리지 않습니다 */
    const tags = ['#' + tagBase, '#' + tagBase + (d.type === 'info' ? '정리' : '후기')].concat(d.type === 'fit' ? ['#겨울러닝', '#러닝복장'] : []).join(' ');

    return head.join('\n') + '\n\n' + blocks.join('\n\n') + '\n\n' + tags;
  }

  /* ── 글 유형 분기 (2026-12-01) ──
     정보·제도 글에 '후기·추천' 서브 키워드와 [제품·장소] 자리가 그대로 붙어 나오던 문제를 고칩니다.
     체험단·후기(맛집·카페·제품·여행·운동)는 기존 그대로, 정보형만 정보형 보조어로 바꿉니다. */
  const INFO_FILING_RE = /(지원|급여|수당|연금|공제|환급|보조|바우처|신청|접수|공모|공고|제도|혜택|감면|면제|납부|보험|대출|청약|기부|포인트|적립|쿠폰)/;
  const INFO_CALENDAR_RE = /(공휴일|연휴|휴일|일정|날짜|달력|축제|행사|개막|마감|시즌|모집|개강|출시|발표|기간)/;

  function infoSubKeywords(d) {
    const kw = d.kw || TODO('메인 키워드');
    /* 직접 넣은 보조 키워드가 있으면 그것만 — 없으면 키워드 맥락에 맞는 보조어 */
    if (clean(d.name)) return [clean(d.name)];
    const src = [d.kw, d.title].join(' ');
    const ctx = INFO_FILING_RE.test(src) ? ['조건', '신청방법']
      : INFO_CALENDAR_RE.test(src) ? ['일정', '정리']
      : ['정리'];
    return uniq(ctx.map(w => clean(kw + ' ' + w))).filter(Boolean);
  }

  function subKeywords(d) {
    if (d.type !== 'info') return [d.name, d.kw + ' 후기', d.kw + ' 추천'].filter(Boolean);
    return infoSubKeywords(d);
  }

  /* 프롬프트 대신 감자(피클)에게 한 줄로 시키는 문장 */
  function oneLineAsk(kw, title) {
    const k = clean(kw) || TODO('키워드');
    const t = clean(title);
    return '"' + k + '" 키워드로 블로그 글 써줘' + (t ? ' (제목: ' + t + ')' : '');
  }

  function buildPrompt(d) {
    const t = typeTpl();
    const isInfo = d.type === 'info';
    const srcText = [d.kw, d.title].join(' ');
    const sections = isInfo && INFO_CALENDAR_RE.test(srcText)
      ? ['한눈에 보는 일정', '월별 · 구간 정리', '알아둘 점', '마무리']
      : t.sections;
    const kwRow = D.keywords.find(k => k.k === d.kw);
    const kwInfo = kwRow
      ? `- 실측(2026-11-30, 블랙키위): 월 검색 ${num(kwRow.total)}건 / 월 블로그 발행 ${num(kwRow.posts)}건 / 경쟁강도 ${(kwRow.posts / kwRow.total).toFixed(2)} (${gradeOf(kwRow.posts / kwRow.total)}급)`
      : '- 실측 수치는 앱 키워드 탭에서 골라 붙여 주세요.';
    const memoHead = isInfo ? '[확인한 정보 메모 — 이 내용만 사실로 씁니다]' : '[실제 경험 메모 — 이 내용만 사실로 씁니다]';
    const introLine = isInfo
      ? '1. 서론 3~4줄 (왜 이걸 정리했는지 → 독자가 얻는 결론 1줄). 긴 배경 설명은 1번 섹션으로 넘김.'
      : '1. 서론 3~4줄 (인사 → 방문·사용 계기 → 핵심 결론 1줄). 긴 개인 스토리는 1번 섹션으로 넘김.';
    const lineRule = isInfo
      ? '4. 각 섹션은 1~2문장마다 줄바꿈. 기간·금액·대상은 💰 금액: / 📅 기간: 처럼 항목별 한 줄.'
      : '4. 각 섹션은 1~2문장마다 줄바꿈. 주소·영업시간·가격은 📍 주소: / 🕒 영업시간: / 💰 가격: 처럼 항목별 한 줄.';
    const factRule = isInfo
      ? '- 기간·금액·조건은 공고·공식 사이트 원문에서 확인된 값만. 확인 안 되면 [확인 필요].'
      : '- 가격·영업시간·스펙은 확인된 값만. 확인 안 되면 [확인 필요].';
    const forbid = '결론부터 말하면, 광고 문구보다 솔직하게, 체험단으로 다녀왔지만, 솔직히 말씀드리면, 지금부터 소개해, 오늘은 ~에 대해 알아보겠습니다, 많은 분들이 궁금해하시는, 정리하면, 크게 N가지로 나눠, 이번 글에서는, 마지막으로, 이상으로, ~인 셈이죠, ~라고 보시면 됩니다, ~할 이유는 충분, ~한 분께 추천합니다, 정말, 너무나도, 압도적, 완벽한, 무조건, 필수템, 눈에 걸리는 건, 매력 포인트';
    return `챈카이브(chan0_0u) 블로그 원고를 아래 조건으로 써 주세요. 기록에 없는 사실은 절대 지어내지 말고, 모르면 [확인 필요]로 남겨 주세요.

[키워드]
${d.kw || TODO('메인 키워드')}
${kwInfo}
- 서브 키워드: ${subKeywords(d).join(', ')}

[글 유형] ${t.label}
[확정 제목] ${d.title || TODO('30~35자 제목')}
${isInfo ? '' : `[제품·장소] ${d.name || TODO('이름')}\n`}
${memoHead}
기본 정보:
${d.info || '(없음)'}
${isInfo ? '확인한 내용' : '좋았던 점'}:
${d.good || '(없음)'}
${isInfo ? '애매한 부분·주의할 점' : '아쉬운 점·속마음'}:
${d.bad || '(없음)'}
${d.q.length ? '네이버 AI 관련질문 3종:\n- ' + d.q.join('\n- ') : '네이버 AI 관련질문 3종: (앱에서 수집한 원문 질문을 넣어 주세요)'}${d.sp && d.sp.on ? `\n\n[협찬 필수]\n${[d.sp.kw ? '지정 키워드: ' + d.sp.kw : '', d.sp.req ? '필수 조건: ' + d.sp.req : ''].filter(Boolean).join('\n') || '(업체 지정 조건을 적어 주세요)'}\n본문에 자연스럽게 다 넣고, 마지막에 체크리스트 O/X로 정리.` : ''}

[구조]
${introLine}
2. 상단 목차 요약 박스 금지. 바로 본문.
3. 소제목 3~5개, 키워드 포함 15자 이내 명사형만 (문장형 '~해요'·'~이유'·'— 설명' 금지).
   권장: ${sections.join(' / ')}
${lineRule}
5. 마무리: 담백한 한 줄 평 + A vs B 댓글 유도 질문.
6. 맨 마지막에 #태그를 붙여 공백으로 구분한 한 줄 (태그 안에는 띄어쓰기 금지).

[분량·밀도]
- 공백 제외 1,500~2,500자 (상위노출 글보다 넉넉히).
- 메인 키워드 4~6회 자연 반복.
- 이미지 안내 문구([사진], [대표이미지], 파일명) 0개. 마크다운 '>' 인용구 0개.
- 공정위 문구는 스폰서 배너로 대체 (본문 텍스트 금지, 배너 없을 때만 맨 위 한 줄).

[말투]
- 기본은 ~요 체 (~했어요, ~더라고요, ~네요, ~죠?!). 임팩트 줄 때만 짧은 ~습니다/~다 변주.
- 괄호 속마음: (칼로리는 우리 보지 말아요..), (이 정도면 가성비죠?!), (체감상..?).
- 설명문(~입니다) 3문장 연속 금지 — 정보 1~2문장 뒤엔 내 반응으로 리듬을 꺾기.
- 금지 표현: ${forbid}.

[사실·개인정보]
- 병원·근무지·실명·연락처·주소·계좌 등 개인정보 금지.
- 가본 적 없는 곳을 다녀온 것처럼 쓰지 말 것. 안 가봤으면 정보형(업소 정보·동선 정리)으로.
${factRule}

[출력]
① 원고 (제목 + 본문 + 태그 한 줄)
② 복붙본 (모바일 1~2문장 줄바꿈 그대로, 이미지 안내 없음, 맨 아래 태그 한 줄)
③ 스레드 홍보 글 2종 (어그로·반전형 / 공감·수다형) + 첫 댓글 링크 문구
④ 11대 체크리스트 O/X와 수치 (제목 글자수, 공백 제외 글자수, 키워드 반복 횟수)`;
  }

  /* 출력 어디에도 미치환 템플릿 문법이 남지 않게 하는 마지막 안전망 */
  const scrub = s => String(s == null ? '' : s).replace(/\{\{\s*([^{}]*?)\s*\}\}/g, '[$1]');

  let genMode = 'skeleton';
  let genCache = null;

  $('#btnGen').addEventListener('click', () => {
    const d = draftInput();
    if (!d.kw) { toast('메인 키워드를 먼저 넣어 주세요'); $('#dKw').focus(); return; }
    /* 소재 제목칸이 비었으면 에디터에 남아 있는 다른 글 제목를 끌어오지 말고 새 제목를 잡습니다 */
    if (!$('#dTitle').value.trim()) {
      const idea = ($('#dTitleIdeas').querySelector('button:not(.copied)') || {}).textContent;
      d.title = (D.keywords.find(k => k.k === d.kw) || {}).titles?.[0] || suggestedTitle(d);
      $('#dTitle').value = d.title; updateTitleCount();
    }
    if (!d.title) d.title = suggestedTitle(d);
    genCache = { d, skel: buildSkeleton(d), prompt: buildPrompt(d), thread: buildThread(d) };
    renderGen();
    const gc = $('#genCard');
    if (gc) {
      gc.classList.remove('hidden');
      gc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    // 자료를 에디터/스레드에도 반영
    if (!$('#eTitle').value.trim() && d.title) $('#eTitle').value = d.title;
    $('#threadOut').value = scrub(genCache.thread.a);
    toast('뼈대·프롬프트·스레드까지 만들었어요');
  });

  function renderGen() {
    if (!genCache) return;
    const v = genMode === 'skeleton' ? genCache.skel : genMode === 'prompt' ? genCache.prompt : Object.values(genCache.thread).slice(0, 2).join('\n\n────────\n\n') + (genCache.thread.c ? '\n\n[첫 댓글]\n' + genCache.thread.c : '');
    $('#genOut').value = scrub(v);
    renderOneLine();
  }

  /* 장문 프롬프트 대신 한 줄로 감자(피클)에게 시키는 문장 */
  /* 제목은 소재 입력의 제목칸 → 키워드 기본 제목 순서로만. 에디터에 남아 있는 다른 글 제목를
     섞으면 키워드와 제목이 어긋나서 피클이 엉뚱한 제목로 받습니다. */
  function titleForLine(d) {
    const own = clean(($('#dTitle') || {}).value || '');
    if (own) return own;
    const row = D.keywords.find(k => k.k === clean(d.kw));
    return row && row.titles && row.titles[0] ? row.titles[0] : '';
  }
  function renderOneLine() {
    const el = $('#oneLineOut');
    if (!el) return;
    const d = draftInput();
    const kw = clean(d.kw);
    el.value = kw ? oneLineAsk(kw, titleForLine(d)) : '';
  }
  ['#dKw', '#dTitle', '#dType', '#dName'].forEach(s => {
    const el = $(s);
    if (el) el.addEventListener('input', renderOneLine);
    if (el) el.addEventListener('change', renderOneLine);
  });
  const oneLineBtn = $('#btnOneLine');
  if (oneLineBtn) oneLineBtn.addEventListener('click', async () => {
    const d = draftInput();
    if (!clean(d.kw)) { toast('키워드를 먼저 넣어 주세요'); $('#dKw').focus(); return; }
    const line = oneLineAsk(d.kw, titleForLine(d));
    if ($('#oneLineOut')) $('#oneLineOut').value = line;
    const ok = await copyText(line);
    if (ok) toast('한 줄 요청을 복사했어요 · 감자에게 그대로 붙여넣기', 2400);
  });

  $('#genTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    genMode = b.dataset.gen;
    $$('#genTabs button').forEach(x => x.classList.toggle('on', x === b));
    renderGen();
  });
  $('#btnCopyGen').addEventListener('click', async () => {
    const ok = await copyText($('#genOut').value);
    if (ok) toast('복사했어요');
  });
  $('#btnToEditor').addEventListener('click', () => {
    if (!genCache) { toast('먼저 소재를 넣고 만들어 주세요'); return; }
    if (!$('#eTitle').value.trim()) $('#eTitle').value = genCache.d.title;
    $('#eBody').value = genCache.skel;
    updateDiag(); saveCurrent(true);
    toast('에디터로 보냈어요');
    $('#eTitle').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  function suggestedTitle(d) {
    const kw = d.kw || '';
    const name = d.name || '';
    const byType = {
      food: `${kw} ${name} 솔직후기, 걸어서 가는 동네 한 끼`.trim(),
      cafe: `${kw} ${name} 솔직후기, 앉아서 쉬기 좋은 자리`.trim(),
      item: `${kw} 추천, ${name} 스펙과 아쉬운 점 정리`.trim(),
      trip: `${kw} ${name} 동선 정리, 하루에 도는 순서`.trim(),
      info: `${kw} 정리, 12월 안에 챙길 것만`.trim(),
      fit: `${kw} 기준 잡기, 기온별로 입는 순서`.trim()
    };
    return byType[d.type] || (kw + ' ' + name).trim();
  }

  function updateTitleCount() {
    const v = $('#dTitle').value;
    $('#dTitleCount').textContent = v.length + '자';
    const c = $('#dTitleCount');
    c.style.color = v.length >= 30 && v.length <= 35 ? 'var(--green)' : v.length ? 'var(--red)' : 'var(--ink-3)';
  }
  function updateTitleIdeas() {
    const k = $('#dKw').value.trim();
    const row = D.keywords.find(x => x.k === k);
    const list = ((row && row.titles) || []).filter(Boolean);
    const box = $('#dTitleIdeas');
    if (!list.length) { box.innerHTML = k ? '제목 후보: ' + esc(suggestedTitle(draftInput())) + ' (' + suggestedTitle(draftInput()).length + '자)' : ''; return; }
    box.innerHTML = '제목 후보: ' + list.map(t => `<button class="chip" data-t="${esc(t)}" style="padding:4px 9px;font-size:11.5px">${esc(t)} · ${t.length}자</button>`).join(' ');
  }
  $('#dTitleIdeas').addEventListener('click', e => {
    const b = e.target.closest('button[data-t]'); if (!b) return;
    $('#dTitle').value = b.dataset.t; updateTitleCount();
  });
  ['#dKw', '#dName', '#dType'].forEach(s => $(s).addEventListener('change', updateTitleIdeas));
  $('#dKw').addEventListener('input', updateTitleIdeas);
  $('#dTitle').addEventListener('input', () => {
    updateTitleCount();
    if ($('#eTitle').value !== $('#dTitle').value) { $('#eTitle').value = $('#dTitle').value; updateDiag(); saveCurrent(); }
  });

  /* ══════════ 에디터 · 진단 ══════════ */

  const BANNED = [
    { re: /결론부터/g, label: '결론부터' },
    { re: /광고 ?문구보다/g, label: '광고 문구보다' },
    { re: /체험단으로 다녀왔지만/g, label: '체험단으로 다녀왔지만' },
    { re: /솔직히 말씀드리면/g, label: '솔직히 말씀드리면' },
    { re: /지금부터 소개/g, label: '지금부터 소개해' },
    { re: /에 대해 알아보겠습니다/g, label: '~에 대해 알아보겠습니다' },
    { re: /많은 분들이 궁금/g, label: '많은 분들이 궁금해하시는' },
    { re: /정리하면/g, label: '정리하면' },
    { re: /크게 \d+가지|크게 [세네두]\s?가지/g, label: '크게 N가지로 나눠' },
    { re: /이번 글에서는/g, label: '이번 글에서는' },
    { re: /마지막으로/g, label: '마지막으로' },
    { re: /이상으로/g, label: '이상으로' },
    { re: /인 셈이죠/g, label: '~인 셈이죠' },
    { re: /라고 보시면 됩니다/g, label: '~라고 보시면 됩니다' },
    { re: /이유는 충분/g, label: '~할 이유는 충분' },
    { re: /한 분께 추천/g, label: '~한 분께 추천합니다' },
    { re: /알고 드시는 게 좋아요/g, label: '~는 알고 드시는 게 좋아요' },
    { re: /눈에 걸리는 건/g, label: '눈에 걸리는 건' },
    { re: /구성이 단순한 대신/g, label: '구성이 단순한 대신' },
    { re: /정말/g, label: '정말' },
    { re: /너무나도/g, label: '너무나도' },
    { re: /압도적/g, label: '압도적' },
    { re: /완벽한|완벽해요|완벽합니다/g, label: '완벽한' },
    { re: /무조건/g, label: '무조건' },
    { re: /필수템/g, label: '필수템' },
    { re: /몸값이/g, label: '몸값이 따로 붙어 있는' },
    { re: /값어치를/g, label: '값어치를 합니다' },
    { re: /매력 포인트/g, label: '~의 매력 포인트' },
    { re: /인쇄된 형태/g, label: '인쇄된 형태였어요' },
    { re: /\[사진|\[대표이미지|\[이미지/g, label: '[사진] 이미지 안내 문구' },
    { re: /^\s*>/m, label: "'>' 인용구 기호" },
    { re: /[A-Z]{2,}\s?[·.]\s?[A-Z]{2,}/g, label: '영문 약어 사이 · 나 . (자동 링크 위험)' }
  ];

  function sentences(text) {
    return (text || '')
      .replace(/([.!?])\s+/g, '$1\n')
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
  }

  function analyze(title, body) {
    const d = draftInput();
    const kw = d.kw || '';
    const text = (title ? title + '\n' : '') + (body || '');
    const bodyNoSpace = noSpace(body).length;
    const issues = [];

    // 제목
    const tl = (title || '').length;
    let titleOk = tl >= 30 && tl <= 35;
    if (title && !titleOk) issues.push({ t: 'warn', m: `제목 ${tl}자 — 30~35자로 맞춰 주세요` });
    if (title && kw) {
      const idx = title.indexOf(kw);
      if (idx > 14) issues.push({ t: 'warn', m: `메인 키워드가 ${idx + 1}번째 글자에서 시작해요 — 첫 15자 안으로` });
      else if (idx < 0) issues.push({ t: 'err', m: '제목에 메인 키워드가 없어요' });
    }
    const hasNum = /(\d[\d,]*\s*원)|유로|(\d+(\.\d+)?\s*(g|kg|ml|mL|l|L|리터|그램))\b/.test(title || '');
    if (hasNum && !['info'].includes(d.type)) {
      issues.push({ t: 'warn', m: '제목에 가격·용량 숫자가 들어갔어요 — 맛집·후기·여행 제목엔 빼는 규칙' });
    }

    // 본문 분량
    if (body) {
      if (bodyNoSpace < 1500) issues.push({ t: 'err', m: `본문 ${num(bodyNoSpace)}자 — 1,500자 이상 필요` });
      else if (bodyNoSpace > 2500) issues.push({ t: 'warn', m: `본문 ${num(bodyNoSpace)}자 — 2,500자 이내로 (분량보다 밀도)` });
    }

    // 키워드 반복
    let kwCount = 0;
    if (kw && body) {
      let i = 0;
      while ((i = body.indexOf(kw, i)) !== -1) { kwCount++; i += kw.length; }
      if (kwCount < 4) issues.push({ t: 'warn', m: `메인 키워드 ${kwCount}회 — 4~6회로` });
      else if (kwCount > 6) issues.push({ t: 'warn', m: `메인 키워드 ${kwCount}회 — 6회 이하로 (과최적화)` });
    }

    // 금지어
    const hits = [];
    BANNED.forEach(b => {
      const m = text.match(b.re);
      if (m) hits.push({ label: b.label, n: m.length });
    });
    if (hits.length) {
      issues.push({ t: 'err', m: 'AI 상투어·금지 표현 ' + hits.reduce((a, h) => a + h.n, 0) + '건: ' + hits.map(h => h.label + (h.n > 1 ? '×' + h.n : '')).join(', ') });
    }

    // ~입니다 3연속
    const sents = sentences(body);
    let run = 0, maxRun = 0;
    sents.forEach(s => { if (/(입니다|이에요|예요)\.?$/.test(s)) { run++; maxRun = Math.max(maxRun, run); } else run = 0; });
    if (maxRun >= 3) issues.push({ t: 'warn', m: `설명문(~입니다) ${maxRun}문장 연속 — 중간에 내 반응을 넣어 주세요` });

    // 문단 뭉침
    const lines = (body || '').split('\n');
    let lumps = 0;
    lines.forEach(l => { if (sentences(l).length >= 3) lumps++; });
    if (lumps) issues.push({ t: 'warn', m: `한 줄에 3문장 이상 뭉친 곳 ${lumps}군데 — 1~2문장마다 줄바꿈` });

    // 소제목
    let heads = [], sentenceHeads = [], longHeads = [];
    lines.forEach((l, i) => {
      const t = l.trim();
      if (!t || t.length > 26) return;
      const next = (lines[i + 1] || '').trim();
      const prevBlank = i === 0 || !(lines[i - 1] || '').trim();
      if (!prevBlank) return;
      if (/[.?!]$/.test(t)) return;
      if (/^[#•\-📍🕒📞💰⭐]/.test(t)) return;
      if (/^\d/.test(t)) return;
      if (sentences(t).length > 1) return;
      heads.push(t);
      if (/(해요|했어요|이에요|예요|니다|이유|습니다)$/.test(t)) sentenceHeads.push(t);
      else if (t.length > 15) longHeads.push(t);
    });
    if (heads.length > 5) issues.push({ t: 'warn', m: `소제목 ${heads.length}개 — 3~5개로 굵게 묶어 주세요` });
    if (sentenceHeads.length) issues.push({ t: 'err', m: '문장형 소제목: ' + sentenceHeads.slice(0, 3).join(' / ') });
    if (longHeads.length) issues.push({ t: 'warn', m: '15자 넘는 소제목: ' + longHeads.slice(0, 3).join(' / ') });
    if (/목차|차례/.test(body || '')) issues.push({ t: 'warn', m: "'목차' 요약 박스 — 상단 목차는 넣지 않아요" });

    // 태그
    const tail = (body || '').trim().split('\n').filter(Boolean).slice(-1)[0] || '';
    const tagOk = /^#/.test(tail) && tail.split(/\s+/).every(t => t.startsWith('#'));
    if (body && !tagOk) issues.push({ t: 'warn', m: '맨 아래 태그 한 줄(#키워드)이 없어요' });
    const tagCount = tagOk ? tail.split(/\s+/).length : 0;

    // 개인정보
    if (/\d{2,3}-\d{3,4}-\d{4}/.test(text) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) issues.push({ t: 'err', m: '연락처·이메일로 보이는 값이 있어요 — 개인정보는 빼 주세요' });
    if (/병원|요양|근무지|행복주택/.test(text)) issues.push({ t: 'warn', m: '병원·근무지·거주지 언급 — 개인정보 노출 위험' });

    // 체크리스트 11
    const manual = LS.get('manual', {});
    const infoOk = d.info.trim().length > 0;
    const qCount = d.q.length;
    const tailText = (body || '').slice(-260);
    const hasQ = /\?/.test(tailText);
    const hasLink = /blog\.naver\.com|m\.blog\.naver\.com|지난 글|이전 글/.test(body || '');
    const cases = LS.get('cardsMade', 0) > 0;
    const list = [
      { id: 'c1', ok: !!kw, label: '① 키워드 실측 표 · 1+1 결합', why: kw ? '키워드 탭에서 수치 확인' : '키워드를 먼저 정해요' },
      { id: 'c2', ok: titleOk && (kw ? title.indexOf(kw) >= 0 && title.indexOf(kw) <= 14 : true) && (hasNum ? d.type === 'info' : true), label: '② 제목 30~35자 · 키워드 앞배치 · 숫자 규칙', why: `${tl}자` },
      { id: 'c3', ok: !!body && heads.length >= 3 && heads.length <= 5 && sentenceHeads.length === 0, label: '③ 서론 3~4줄 · 상단 목차 없음 · 명사형 소제목', why: `소제목 ${heads.length}개` },
      { id: 'c4', ok: bodyNoSpace >= 1500 && bodyNoSpace <= 2500 && !/\[사진|\[대표이미지/.test(body || ''), label: '④ 이미지 안내 0개 · 본문 1,500~2,500자', why: `${num(bodyNoSpace)}자` },
      { id: 'c5', ok: qCount >= 3, label: '⑤ AI 관련질문 3종 해결', why: qCount ? `${qCount}개 입력` : '질문 3개를 넣으면 자동 확인', manual: false },
      { id: 'c6', ok: kwCount >= 4 && kwCount <= 6 && hits.length === 0, label: '⑥ 키워드 4~6회 · 금지어 0건', why: `${kwCount}회 / 금지 ${hits.reduce((a, h) => a + h.n, 0)}건` },
      { id: 'c7', ok: hasQ && hasLink, label: '⑦ 말투 · 내부링크 1건 · A vs B 질문', why: (hasQ ? '질문 O' : '질문 X') + ' / ' + (hasLink ? '링크 O' : '링크 X') },
      { id: 'c8', ok: tagOk, label: "⑧ 맨 아래 '#' 태그 한 줄", why: tagOk ? `태그 ${tagCount}개` : '없음' },
      { id: 'c9', ok: cases || !!manual.c9, label: '⑨ 썸네일 규격 · 카드뉴스 · 이미지 7~10장', why: cases ? '카드뉴스 생성됨' : '카드 스튜디오에서 PNG 저장 후 체크', manual: true },
      { id: 'c10', ok: !/\d{2,3}-\d{3,4}-\d{4}|[\w.+-]+@[\w-]+\.[\w.]+/.test(text) && !/병원|요양|행복주택/.test(text), label: '⑩ 개인정보 0% · 사실 지어내기 금지', why: '직접 확인' },
      { id: 'c11', ok: !!manual.c11, label: '⑪ 이전 글 1위 대비 개선점 반영', why: '확인 후 체크' , manual: true }
    ];
    return { tl, bodyNoSpace, kwCount, heads, issues, list, titleOk };
  }

  let manualState = LS.get('manual', {});
  function toggleManual(id) {
    manualState[id] = !manualState[id];
    LS.set('manual', manualState);
    updateDiag();
  }

  function updateDiag() {
    const title = $('#eTitle').value;
    const body = $('#eBody').value;
    const a = analyze(title, body);
    const passed = a.list.reduce((acc, c) => acc + (c.ok ? 1 : (c.manual ? 0 : 0)), 0);
    const scoreEl = $('#ckScore');
    scoreEl.textContent = passed + ' / 11';

    const charPct = Math.max(0, Math.min(100, a.bodyNoSpace / 2500 * 100));
    const charColor = a.bodyNoSpace < 1500 ? 'var(--red)' : a.bodyNoSpace <= 2500 ? 'var(--green)' : 'var(--amber)';
    const titlePct = Math.max(0, Math.min(100, a.tl / 35 * 100));
    const titleColor = a.titleOk ? 'var(--green)' : (a.tl ? 'var(--amber)' : 'var(--ink-3)');

    const issuesHtml = a.issues.length
      ? a.issues.map(i => `<div class="issue ${i.t}"><span class="dot"></span><span>${esc(i.m)}</span></div>`).join('')
      : `<div class="issue ok"><span class="dot"></span><span>${body ? '막힌 곳 없이 규칙에 맞아요 👌' : '원고를 붙여넣으면 바로 검사해요'}</span></div>`;

    $('#diag').innerHTML = `
      <div>
        <div class="gauge-head"><span>제목 글자 수</span><b>${a.tl}자 <span style="color:var(--ink-3);font-weight:600">/ 30~35</span></b></div>
        <div class="gauge"><i style="width:${titlePct}%;background:${titleColor}"></i></div>
      </div>
      <div class="stat-grid">
        <div class="stat"><div class="k">본문 글자</div><div class="v">${num(a.bodyNoSpace)}</div><div class="u">공백 제외</div></div>
        <div class="stat"><div class="k">키워드</div><div class="v">${a.kwCount}<span class="u">회</span></div><div class="u">4~6회 적정</div></div>
        <div class="stat"><div class="k">소제목</div><div class="v">${a.heads.length}<span class="u">개</span></div><div class="u">3~5개 적정</div></div>
      </div>
      <div>
        <div class="gauge-head"><span>분량 게이지</span><b style="color:${charColor}">${num(a.bodyNoSpace)} <span style="color:var(--ink-3);font-weight:600">/ 1,500~2,500</span></b></div>
        <div class="gauge"><i style="width:${charPct}%;background:${charColor}"></i></div>
      </div>
      <div class="issues">${issuesHtml}</div>
      <div class="sec-label" style="margin:6px 0 2px">11대 체크리스트</div>
      <div class="checklist" id="checklist">
        ${a.list.map(c => `<div class="ck" data-id="${c.id}">
          <span class="mark ${c.ok ? 'o' : (c.manual ? 'm' : 'x')}">${c.ok ? '✓' : (c.manual ? '–' : '✕')}</span>
          <span class="txt"><b>${esc(c.label)}</b><br><span style="color:var(--ink-3);font-size:11.5px">${esc(c.why)}</span></span>
        </div>`).join('')}
      </div>`;
    $$('#checklist .ck').forEach(row => row.addEventListener('click', () => {
      const id = row.dataset.id;
      if (id === 'c9' || id === 'c11') toggleManual(id);
    }));
  }

  /* 자동 저장 */
  let saveTimer = null;
  function saveCurrent(immediate) {
    const data = {
      title: $('#eTitle').value, body: $('#eBody').value,
      kw: $('#dKw').value, name: $('#dName').value, type: $('#dType').value,
      info: $('#dInfo').value, good: $('#dGood').value, bad: $('#dBad').value, updated: Date.now()
    };
    clearTimeout(saveTimer);
    const doIt = () => { LS.set('current', data); $('#saveState').textContent = '저장됨 ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); };
    if (immediate) doIt(); else saveTimer = setTimeout(doIt, 700);
  }
  $('#eTitle').addEventListener('input', () => { updateDiag(); saveCurrent(); });
  $('#eBody').addEventListener('input', () => { updateDiag(); saveCurrent(); });
  ['#dKw', '#dName', '#dInfo', '#dGood', '#dBad', '#dQ1', '#dQ2', '#dQ3', '#dType'].forEach(s => {
    const el = $(s); if (el) el.addEventListener('input', () => saveCurrent());
  });

  function loadCurrent() {
    const c = LS.get('current', null);
    if (!c) return;
    ['title:eTitle', 'body:eBody', 'kw:dKw', 'name:dName', 'info:dInfo', 'good:dGood', 'bad:dBad'].forEach(pair => {
      const [k, id] = pair.split(':');
      if (c[k] != null && !$(('#' + id)).value) $(('#' + id)).value = c[k];
    });
    if (c.type) $('#dType').value = c.type;
    updateTitleCount();
  }

  /* 복사 */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    const body = $('#eBody').value;
    const tail = body.trim().split('\n').filter(Boolean).slice(-1)[0] || '';
    const tagLine = /^#/.test(tail) ? tail : '';
    let text = '';
    if (b.dataset.copy === 'title') text = $('#eTitle').value;
    else if (b.dataset.copy === 'body') text = body.replace(/\n[^\n]*#\S*\s[^\n]*$/, '').trim();
    else if (b.dataset.copy === 'tag') text = tagLine;
    else text = [$('#eTitle').value, '', body].join('\n');
    if (b.dataset.copy === 'tag' && !tagLine) { toast('맨 아래 태그 줄이 아직 없어요'); return; }
    const ok = await copyText(text);
    if (ok) {
      const old = b.textContent; b.textContent = '복사됨'; b.classList.add('copy-ok');
      setTimeout(() => { b.textContent = old; b.classList.remove('copy-ok'); }, 1200);
    }
  });

  /* 임시저장 */
  $('#btnSaveDraft').addEventListener('click', () => {
    const t = $('#eTitle').value.trim() || '(제목 없음)';
    const drafts = LS.get('drafts', []);
    drafts.unshift({
      id: 'd' + Date.now(), t, updated: Date.now(),
      d: { title: $('#eTitle').value, body: $('#eBody').value, kw: $('#dKw').value, name: $('#dName').value, type: $('#dType').value, info: $('#dInfo').value, good: $('#dGood').value, bad: $('#dBad').value }
    });
    LS.set('drafts', drafts.slice(0, 30));
    toast('임시저장했어요');
  });

  function openSheet(title, html) {
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = html;
    $('#sheet').classList.add('on'); $('#scrim').classList.add('on');
  }
  function closeSheet() { $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); }
  $('#sheetClose').addEventListener('click', closeSheet);
  $('#scrim').addEventListener('click', closeSheet);

  function renderDrafts() {
    const drafts = LS.get('drafts', []);
    if (!drafts.length) return '<div class="help" style="padding:10px 0">아직 임시저장이 없어요. 에디터에서 <b>임시저장에 넣기</b>를 눌러 두세요.</div>';
    return drafts.map(d => `<div class="draft-item">
      <div class="t"><b>${esc(d.t)}</b><span>${new Date(d.updated).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>
      <button class="btn xs ghost" data-load="${d.id}">불러오기</button>
      <button class="btn xs ghost" data-deldraft="${d.id}">삭제</button>
    </div>`).join('');
  }
  $('#btnDrafts').addEventListener('click', () => {
    openSheet('임시저장', renderDrafts());
  });
  $('#sheetBody').addEventListener('click', e => {
    const load = e.target.closest('[data-load]');
    const del = e.target.closest('[data-deldraft]');
    if (load) {
      const drafts = LS.get('drafts', []);
      const d = drafts.find(x => x.id === load.dataset.load);
      if (d) {
        const v = d.d;
        $('#eTitle').value = v.title || ''; $('#eBody').value = v.body || '';
        $('#dKw').value = v.kw || ''; $('#dName').value = v.name || ''; $('#dType').value = v.type || 'food';
        $('#dInfo').value = v.info || ''; $('#dGood').value = v.good || ''; $('#dBad').value = v.bad || '';
        updateTitleCount(); updateDiag(); saveCurrent(true); closeSheet(); toast('불러왔어요');
      }
    }
    if (del) {
      const drafts = LS.get('drafts', []).filter(x => x.id !== del.dataset.deldraft);
      LS.set('drafts', drafts); $('#sheetBody').innerHTML = renderDrafts();
    }
  });

  /* ══════════ 비교표 ══════════ */
  function tableHtml() {
    const head = $('#tHead').value.split('|').map(s => s.trim()).filter(Boolean);
    const rows = $('#tRows').value.split('\n').map(l => l.split('|').map(s => s.trim())).filter(r => r.some(Boolean));
    const title = $('#tTitle').value.trim();
    if (!head.length || !rows.length) return null;
    const cell = 'border:1px solid #E6E8EC;padding:10px 12px;font-size:14px;line-height:1.5;';
    let h = '<table style="border-collapse:collapse;width:100%;table-layout:fixed;font-family:inherit;">';
    if (title) h += `<caption style="caption-side:top;text-align:left;font-weight:800;font-size:15px;padding:0 0 8px;">${esc(title)}</caption>`;
    h += '<thead><tr>' + head.map((c, i) => `<th style="${cell}background:#F7F8FA;font-weight:800;text-align:${i ? 'center' : 'left'}">${esc(c)}</th>`).join('') + '</tr></thead><tbody>';
    rows.forEach(r => {
      h += '<tr>' + head.map((_, i) => `<td style="${cell}text-align:${i ? 'center' : 'left'}${i === 0 ? ';font-weight:700;background:#FCFCFD' : ''}">${esc(r[i] == null ? '' : r[i])}</td>`).join('') + '</tr>';
    });
    h += '</tbody></table>';
    return h;
  }
  function textTable() {
    const head = $('#tHead').value.split('|').map(s => s.trim()).filter(Boolean);
    const rows = $('#tRows').value.split('\n').map(l => l.split('|').map(s => s.trim())).filter(r => r.some(Boolean));
    if (!head.length || !rows.length) return '';
    return [head.join(' | ')].concat(rows.map(r => head.map((_, i) => r[i] || '').join(' | '))).join('\n');
  }
  function previewTable() {
    const h = tableHtml();
    $('#tablePreview').innerHTML = h || '<div class="help">머리글과 행을 채워 주세요.</div>';
  }
  $('#btnPreviewTable').addEventListener('click', previewTable);
  $('#btnCopyTable').addEventListener('click', async () => {
    const h = tableHtml(); if (!h) { toast('표 내용을 먼저 채워 주세요'); return; }
    const ok = await copyHtml(h, textTable());
    if (ok) toast('HTML 표로 복사했어요 · 스마트에디터에 붙여넣기');
  });
  $('#btnCopyTableText').addEventListener('click', async () => {
    const t = textTable(); if (!t) { toast('표 내용을 먼저 채워 주세요'); return; }
    if (await copyText(t)) toast('텍스트로 복사했어요');
  });

  /* ══════════ 지수 ══════════ */
  function renderIndex() {
    const b = D.blspi;
    $('#blspiScore').textContent = b.score.toFixed(1);
    $('#blspiDelta').textContent = (b.score - b.prev >= 0 ? '+' : '') + (b.score - b.prev).toFixed(1);
    $('#blspiDelta').className = 'delta ' + (b.score >= b.prev ? 'up' : 'down');
    $('#blspiGrade').innerHTML = `${b.grade} · ${b.level}`;
    $('#blspiPosts').textContent = b.totalPosts;
    $('#blspiFix').textContent = '+' + b.improveScore.toFixed(1) + '점';
    $('#blspiTop').textContent = b.top;
    $('#blspiBar').style.width = b.score + '%';
    $('#blspiHelp').textContent = b.note;

    $('#wbars').innerHTML = b.weights.slice().sort((x, y) => x.s - y.s).map(w => `
      <div class="wbar">
        <div class="top"><span>${esc(w.name)}<span class="w">${w.w}%</span></span><b>${w.s}</b></div>
        <div class="track"><i class="${w.s < 60 ? 'low' : ''}" style="width:${w.s}%"></i></div>
      </div>`).join('');

    $('#weakList').innerHTML = b.weak.map(w => `
      <div class="issue warn"><span class="dot"></span><span><em>${esc(w.name)} ${w.s}점</em> — ${esc(w.fix)}</span></div>`).join('');

    const pct = D.neighbors.current / D.neighbors.goal * 100;
    $('#neighborNow').textContent = D.neighbors.current;
    $('#neighborPct').textContent = pct.toFixed(1) + '%';
    $('#neighborBar').style.width = pct + '%';
    const left = D.neighbors.goal - D.neighbors.current;
    $('#neighborLeft').textContent = `${left}명 남았어요 · 하루 15명씩 서이추하면 ${Math.ceil(left / 15)}일`;

    renderChart();
    renderRank();
  }

  function visitorsData() {
    const override = LS.get('todayVisitors', null);
    const arr = (D.visitors || []).map(v => Object.assign({}, v));
    if (override != null && arr.length) {
      const last = arr[arr.length - 1];
      last.v = Number(override);
      if (!last.live) last.edited = true;
    }
    return arr;
  }

  function renderChart() {
    const data = visitorsData();
    const W = 640, H = 240, L = 38, R = 14, T = 18, B = 32;
    const max = Math.max(D.visitorGoal, Math.max.apply(null, data.map(d => d.v))) * 1.12;
    const x = i => L + (W - L - R) * (i / Math.max(1, data.length - 1));
    const y = v => T + (H - T - B) * (1 - v / max);
    const pts = data.map((d, i) => [x(i), y(d.v)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = line + ` L${x(data.length - 1).toFixed(1)} ${H - B} L${L} ${H - B} Z`;
    const avg = data.slice(-7).reduce((a, d) => a + d.v, 0) / Math.min(7, data.length);
    const gy = y(D.visitorGoal);

    let s = `<defs><linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#6FA3E8" stop-opacity=".28"/><stop offset="100%" stop-color="#6FA3E8" stop-opacity="0"/>
    </linearGradient></defs>`;
    // grid
    [0, 100, 200, 300, 400].forEach(v => {
      if (v > max) return;
      s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E2ECF5" stroke-width="1"/>`;
      s += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#9AA0A8" font-family="GriunMyoeunHeullim,Pretendard,sans-serif">${v}</text>`;
    });
    s += `<line x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}" stroke="#6FA3E8" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    s += `<text x="${W - R}" y="${gy - 6}" text-anchor="end" font-size="10" font-weight="700" fill="#6FA3E8" font-family="GriunMyoeunHeullim,Pretendard,sans-serif">목표 ${D.visitorGoal}</text>`;
    s += `<line x1="${L}" x2="${W - R}" y1="${y(avg)}" y2="${y(avg)}" stroke="#9AA0A8" stroke-width="1" stroke-dasharray="2 3"/>`;
    s += `<path d="${area}" fill="url(#vg)"/>`;
    s += `<path d="${line}" fill="none" stroke="#4B89DC" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    pts.forEach((p, i) => {
      const d = data[i];
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="${d.live ? 4.5 : 3.4}" fill="${d.live ? '#4B89DC' : '#fff'}" stroke="#4B89DC" stroke-width="2"/>`;
      s += `<text x="${p[0]}" y="${p[1] - 11}" text-anchor="middle" font-size="11" font-weight="800" fill="${d.live ? '#4B89DC' : '#2C3E50'}" font-family="GriunMyoeunHeullim,Pretendard,sans-serif">${d.v}</text>`;
      if (i % 3 === 0 || d.live) s += `<text x="${p[0]}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#93A5B6" font-family="GriunMyoeunHeullim,Pretendard,sans-serif">${d.d.slice(5).replace('-', '/')}</text>`;
    });
    $('#visitorChart').innerHTML = s;

    const last = data[data.length - 1];
    const prev = data[data.length - 2];
    const diff = last.v - prev.v;
    $('#visitorSummary').innerHTML = `최근 7일 평균 <b>${avg.toFixed(1)}명</b> · 목표 ${D.visitorGoal}명까지 <b>${Math.max(0, D.visitorGoal - last.v)}명</b> · 어제 대비 <b style="color:${diff >= 0 ? 'var(--green)' : 'var(--red)'}">${diff >= 0 ? '+' : ''}${diff}명</b>${last.live ? ' · 오늘은 집계 중' : ''}`;
    if (LS.get('todayVisitors', null) != null) $('#todayVisitors').value = LS.get('todayVisitors', null);
  }

  $('#btnSaveToday').addEventListener('click', () => {
    const v = parseInt($('#todayVisitors').value, 10);
    if (isNaN(v) || v < 0) { toast('숫자로 넣어 주세요'); return; }
    LS.set('todayVisitors', v); renderChart(); toast('오늘 방문자 저장');
  });

  const customPosts = LS.get('posts', []);
  const rankLog = LS.get('rankLog', []);
  function allPosts() { return customPosts.concat(D.posts); }

  /* 순위 기록: 기본 발행 기록 + 이후 측정 기록(rankLog)으로 변화 계산 */
  function rankSeries(p) {
    const recs = rankLog.filter(r => r.kw === p.kw).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const all = [{ blog: p.blog == null ? null : p.blog, total: p.total == null ? null : p.total, lbl: p.date, base: true }].concat(recs);
    return { cur: all[all.length - 1], prev: all.length > 1 ? all[all.length - 2] : null };
  }
  function rankBadge(p) {
    const s = rankSeries(p), cur = s.cur, prev = s.prev;
    if (cur.blog == null) return p.pending ? { cls: 'new', txt: 'NEW' } : { cls: '', txt: '' };
    if (cur.blog === 1) {
      if (!prev) return { cls: '', txt: '' };
      if (prev.blog === 1) return { cls: 'stay', txt: '유지' };
      return { cls: 'first', txt: '1위' };
    }
    if (!prev) return p.isNew ? { cls: 'new', txt: 'NEW' } : { cls: 'stay', txt: '첫 기록' };
    if (prev.blog == null) return { cls: 'new', txt: 'NEW' };
    const d = prev.blog - cur.blog;
    if (d > 0) return { cls: 'up', txt: '▲' + d };
    if (d < 0) return { cls: 'down', txt: '▼' + (-d) };
    return { cls: 'stay', txt: '유지' };
  }
  function renderRank() {
    const list = allPosts();
    let firsts = 0, ups = 0;
    $('#rankList').innerHTML = list.map(p => {
      const s = rankSeries(p), cur = s.cur, prev = s.prev;
      const b = rankBadge(p);
      if (cur.blog === 1) firsts++;
      if (b.cls === 'up') ups++;
      const rk = cur.blog == null
        ? `<span class="rk none">${p.pending ? '미측정' : '권외'}</span>`
        : `<div class="rk ${cur.blog === 1 ? 'first' : ''}">${cur.blog}위</div>`;
      const url = p.url || (p.id ? ('https://m.blog.naver.com/chan0_0u/' + p.id) : '');
      const totalTxt = cur.total
        ? '통합 ' + cur.total + '위' + (prev && prev.total && prev.total !== cur.total ? ` (${prev.total}→${cur.total})` : '')
        : '';
      const prevTxt = (prev && prev.blog != null && cur.blog != null && prev.blog !== cur.blog) ? `이전 ${prev.blog}위 · ` : '';
      return `<div class="rank">
        ${rk}
        <div class="body">
          <div class="kw2">${esc(p.kw)}${b.txt ? `<span class="mv ${b.cls}">${esc(b.txt)}</span>` : ''}</div>
          <div class="meta">${esc(cur.lbl || p.date)} · ${prevTxt}${totalTxt ? totalTxt + ' · ' : ''}${esc(p.note || '')}</div>
        </div>
        ${url ? `<a class="go" href="${esc(url)}" target="_blank" rel="noopener">글</a>` : '<span class="go" style="color:var(--ink-3)">메모</span>'}
      </div>`;
    }).join('') || '<div class="help">기록이 없어요</div>';
    $('#rankCount').textContent = list.length + '건 · 1위 ' + firsts + (ups ? ' · 상승 ' + ups : '') + ' · 12/15 실측';
    const dl = $('#rankKwList');
    if (dl) dl.innerHTML = list.map(p => `<option value="${esc(p.kw)}">`).join('');
  }
  $('#btnAddPost').addEventListener('click', () => {
    const kw = $('#npKw').value.trim();
    if (!kw) { toast('키워드를 넣어 주세요'); return; }
    const blog = $('#npBlog').value ? parseInt($('#npBlog').value, 10) : null;
    const total = $('#npTotal').value ? parseInt($('#npTotal').value, 10) : null;
    const d = new Date();
    const lbl = $('#npDate').value.trim() || (d.getMonth() + 1) + '/' + d.getDate();
    const key = noSpace(kw);
    const exist = allPosts().find(p => {
      const pk = noSpace(p.kw);
      return pk === key || (key.length >= 4 && pk.indexOf(key) >= 0) || (pk.length >= 4 && key.indexOf(pk) >= 0);
    });
    if (exist) {
      rankLog.push({ kw: exist.kw, ts: Date.now(), lbl, blog, total });
      LS.set('rankLog', rankLog);
      renderRank();
      const bt = rankBadge(exist).txt;
      toast('순위 기록 · ' + exist.kw + ' ' + (bt || '권외'), 2400);
    } else {
      customPosts.unshift({
        kw, date: lbl, blog, total,
        note: $('#npNote').value.trim(), url: $('#npUrl').value.trim() || undefined, isNew: true
      });
      LS.set('posts', customPosts);
      renderRank();
      toast('새 글을 NEW로 추가했어요');
    }
    ['#npKw', '#npDate', '#npBlog', '#npTotal', '#npUrl', '#npNote'].forEach(s => $(s).value = '');
  });

  /* ══════════ 루틴 ══════════ */
  function routineKey() { return 'routine_' + dateKey(); }
  function getRoutine() { return LS.get(routineKey(), [false, false, false, false]); }
  function setRoutine(arr) { LS.set(routineKey(), arr); renderRoutine(); }

  function renderRoutine() {
    const done = getRoutine();
    const steps = [
      { t: '스레드 본문 + 첫 댓글 링크', s: '@chanchive112 · 본문엔 링크 빼고 첫 댓글에', act: 'copy' },
      { t: '네이버 클립 15초 업로드', s: '사진으로 만든 클립 그대로', act: 'clip' },
      { t: '24시간 순위 확인', s: '블로그탭 + 통합, 어제 대비', act: 'index' },
      { t: '서이추 100명 채우기', s: '오늘 몇 명 했는지 아래 카운터에', act: 'counter' }
    ];
    $('#routineSteps').innerHTML = steps.map((s, i) => `
      <button class="step${done[i] ? ' done' : ''}" data-step="${i}">
        <span class="box">✓</span>
        <span class="lb"><b>${esc(s.t)}</b><span>${esc(s.s)}</span></span>
        <span class="go">${s.act === 'copy' ? '복사' : s.act === 'counter' ? '체크' : '이동'}</span>
      </button>`).join('');
    $('#routineScore').textContent = done.filter(Boolean).length + ' / 4';
    $('#routineDate').textContent = dateKey() + (now().getDay() === 0 ? ' · 일요일은 블로그 휴식일' : '') + ' · 자정에 새로 시작해요';
    const seo = LS.get('seo_' + dateKey(), 0);
    $('#seoNum').textContent = seo;
    $('#seoRingText').textContent = seo;
    const dash = 2 * Math.PI * 15.5;
    $('#seoRingBar').setAttribute('stroke-dashoffset', String(dash * (1 - Math.min(seo, 100) / 100)));
    $('#seoHelp').textContent = seo >= 100 ? '오늘 100명 완료! 내일 또 이어서' : `${100 - seo}명 남았어요 · 하루 15명씩이면 7일`;
    renderNextUp();
  }

  function renderNextUp() {
    const published = allPosts().map(p => p.kw);
    const cand = allKeywords()
      .filter(k => !k.custom)
      .filter(k => !published.some(p => p.indexOf(k.k) >= 0 || k.k.indexOf(p) >= 0))
      .filter(k => compOf(k) < 0.6)
      .sort((a, b) => compOf(a) - compOf(b))
      .slice(0, 3);
    const items = cand.map(k => `<div class="issue ok"><span class="dot"></span><span><em>${esc(k.k)}</em> · 경쟁 ${compOf(k).toFixed(2)} · 월 ${num(k.total)}건</span></div>`);
    if (now().getDay() === 0) items.unshift('<div class="issue"><span class="dot"></span><span>오늘은 일요일 — 발행 권유는 하지 않아요. 쉬어 가세요 ☕</span></div>');
    $('#nextUp').innerHTML = items.join('') || '<div class="issue"><span class="dot"></span><span>후보를 다 썼어요. 키워드 탭에서 새로 추가해 주세요</span></div>';
  }

  $('#routineSteps').addEventListener('click', async e => {
    const step = e.target.closest('[data-step]'); if (!step) return;
    const i = parseInt(step.dataset.step, 10);
    if (i === 0) {
      const t = $('#threadOut').value || (genCache ? genCache.thread.a : '');
      if (t) { await copyText(t); toast('스레드 문구를 복사했어요'); } else toast('스레드 문구가 아직 없어요');
      return;
    }
    if (i === 1) { goTab('clip'); return; }
    if (i === 2) { goTab('index'); return; }
    const arr = getRoutine(); arr[i] = !arr[i]; setRoutine(arr);
    if (arr[i]) toast('체크!');
  });

  function setSeo(v) {
    v = Math.max(0, Math.min(100, v));
    LS.set('seo_' + dateKey(), v);
    renderRoutine();
  }
  $('#seoPlus').addEventListener('click', () => setSeo(LS.get('seo_' + dateKey(), 0) + 1));
  $('#seoPlus10').addEventListener('click', () => setSeo(LS.get('seo_' + dateKey(), 0) + 10));
  $('#seoMinus').addEventListener('click', () => setSeo(LS.get('seo_' + dateKey(), 0) - 1));

  /* 스레드 문구 */
  let threadMode = 'a';
  $('#threadTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    threadMode = b.dataset.th;
    $$('#threadTabs button').forEach(x => x.classList.toggle('on', x === b));
    if (genCache) $('#threadOut').value = scrub(genCache.thread[threadMode] || '');
  });
  $('#btnGenThread').addEventListener('click', () => {
    const d = draftInput();
    if (!d.kw) { toast('원고 탭에서 키워드를 먼저 넣어 주세요'); return; }
    if (!genCache || genCache.d.kw !== d.kw || genCache.d.title !== d.title || genCache.d.q.join() !== d.q.join()) {
      genCache = { d, skel: buildSkeleton(d), prompt: buildPrompt(d), thread: buildThread(d) };
    }
    $('#threadOut').value = scrub(genCache.thread[threadMode] || '');
    toast('스레드 문구를 만들었어요');
  });
  $('#btnCopyThread').addEventListener('click', async () => {
    if (await copyText($('#threadOut').value)) toast('복사했어요');
  });

  /* ══════════ 카드 스튜디오(새 도구)로 넘기기 ══════════
  /* 구버전 카드뉴스 탭은 없앴고, 카드는 card-studio에서 만들어요 */
  const CARD_STUDIO_URL = 'https://chan0215u-stack.github.io/Blog-app/card-studio/';
  function openCardStudio() {
    const a = document.createElement('a');
    a.href = CARD_STUDIO_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
    document.body.appendChild(a); a.click(); a.remove();
  }
  /* 새 탭을 열기 전에(제스처 안에서) 바로 복사해 두기 — execCommand는 동기라 확실해요 */
  function copyNow(text) {
    if (!text) return false;
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  $('#btnCardFromDraft').addEventListener('click', () => {
    const body = $('#eBody').value.trim();
    const title = ($('#eTitle').value || $('#dTitle').value || '').trim();
    const text = [title, body].filter(t => t).join('\n\n');
    const copied = text ? copyNow(text) : false;
    openCardStudio();
    if (copied) toast('원고를 복사했어요 · 카드 스튜디오 본문 칸에 붙여넣기', 2800);
    else if (text) toast('카드 스튜디오를 열었어요 · 원고는 전체 복사로 가져가세요', 2800);
    else toast('카드 스튜디오를 열었어요', 2400);
  });

  /* ══════════ 잠금 ══════════ */
  function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }
  let pinBuf = '';
  function renderPin() {
    $$('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < pinBuf.length));
  }
  function buildKeypad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '취소', '0', '⌫'];
    $('#keypad').innerHTML = keys.map(k => `<button data-k="${k}">${k}</button>`).join('');
  }
  buildKeypad();
  $('#keypad').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.k;
    if (k === '취소') { pinBuf = ''; renderPin(); return; }
    if (k === '⌫') { pinBuf = pinBuf.slice(0, -1); renderPin(); return; }
    if (pinBuf.length >= 4) return;
    pinBuf += k; renderPin();
    if (pinBuf.length === 4) {
      const stored = LS.get('lock', null);
      if (hash(pinBuf) === stored) {
        $('#lockScreen').classList.remove('on'); pinBuf = ''; renderPin();
      } else {
        $('#lockMsg').textContent = 'PIN이 맞지 않아요';
        setTimeout(() => { pinBuf = ''; renderPin(); $('#lockMsg').textContent = '4자리 PIN을 입력하세요'; }, 600);
      }
    }
  });
  $('#btnLock').addEventListener('click', () => {
    const has = LS.get('lock', null);
    if (has) {
      if (confirm('잠금을 해제할까요? (PIN 삭제)')) { LS.del('lock'); toast('잠금을 껐어요'); }
      return;
    }
    openSheet('4자리 PIN 잠금', `
      <p class="help" style="margin:0 0 12px">다른 사람이 이 화면을 열 때만 막는 가벼운 잠금이에요. PIN은 이 폰에만 저장되고 어디로도 전송되지 않아요.</p>
      <input class="input" id="pinSet" type="password" inputmode="numeric" maxlength="4" placeholder="PIN 4자리" style="letter-spacing:.5em;text-align:center;font-size:20px">
      <div class="btn-row" style="margin-top:10px"><button class="btn block" id="pinSave">잠금 켜기</button></div>
      <p class="help">잊어버리면 브라우저 데이터를 지워야 하니, 잘 아는 4자리로 해 주세요.</p>`);
    $('#pinSave').onclick = () => {
      const v = $('#pinSet').value.trim();
      if (!/^\d{4}$/.test(v)) { toast('숫자 4자리로 넣어 주세요'); return; }
      LS.set('lock', hash(v)); closeSheet(); toast('잠금을 켰어요');
    };
  });

  /* ══════════ 메뉴 ══════════ */
  $('#btnMenu').addEventListener('click', () => {
    openSheet('더보기', `
      <div class="steps">
        <a class="step" href="${D.blogUrl.replace('blog.naver.com', 'm.blog.naver.com')}" target="_blank" rel="noopener">
          <span class="box" style="border:0;background:var(--surface-3);color:var(--ink)">↗</span>
          <span class="lb"><b>챈카이브 블로그 열기</b><span>chan0_0u</span></span>
        </a>
        <button class="step" id="mDrafts"><span class="box" style="border:0;background:var(--surface-3);color:var(--ink)">✎</span>
          <span class="lb"><b>임시저장 목록</b><span>${LS.get('drafts', []).length}개 저장됨</span></span></button>
        <button class="step" id="mReset"><span class="box" style="border:0;background:var(--red-dim);color:var(--red)">!</span>
          <span class="lb"><b>내 저장 데이터 지우기</b><span>키워드·원고·체크 기록 초기화</span></span></button>
      </div>
      <p class="help" style="margin-top:14px">이 앱은 챈카이브의 <b>공개 지표만</b> 담아요. 이름·연락처·병원·주소 같은 개인정보는 코드에도 저장 데이터에도 넣지 않았어요. 모든 메모는 이 브라우저(localStorage)에만 남습니다.</p>
      <p class="help">데이터 기준 — 블스피 12/7 기록·이웃 12/8 06:30 · 키워드 11/30 · 방문자 11/18~12/7</p>`);
    $('#mDrafts').onclick = () => { $('#sheetTitle').textContent = '임시저장'; $('#sheetBody').innerHTML = renderDrafts(); };
    $('#mReset').onclick = () => {
      if (!confirm('이 브라우저에 저장한 키워드·원고·체크 기록을 모두 지울까요?')) return;
      Object.keys(localStorage).filter(k => k.startsWith('cs_') && k !== 'cs_lock').forEach(k => localStorage.removeItem(k));
      toast('저장 데이터를 지웠어요'); setTimeout(() => location.reload(), 700);
    };
  });


  /* ══════════ 커넥트 · 홈 · 대기열 · 협찬 · 벤치마크 ══════════ */
  function connectHtml(kw) {
    const list = (D.connect && D.connect[kw]) || [];
    if (!list.length) return '';
    return '<div class="conn">' + list.map(c => {
      const cls = c.t === '쇼핑' ? 't-shopping' : c.t === '여행' ? 't-travel' : c.t === '예약' ? 't-reserve' : 't-clip';
      return `<span class="${cls}"><b>${esc(c.t)}</b>${esc(c.n)}</span>`;
    }).join('') + '</div>';
  }

  const dstr = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function publishList() {
    let list = LS.get('publishLog', null);
    if (!Array.isArray(list)) list = (D.publishLog || []).slice();
    if (LS.get('publishSeed', '') !== PUB_SEED) {
      (D.publishLog || []).forEach(k => { if (list.indexOf(k) < 0) list.push(k); });
      LS.set('publishLog', list); LS.set('publishSeed', PUB_SEED);
    }
    return list;
  }
  function publishLog() { return new Set(publishList()); }
  function dayInfo() {
    const dates = uploadDates();
    const today = new Date();
    const tk = dstr(today);
    return { streak: streakDays(), today: tk, published: dates.has(tk), sunday: today.getDay() === 0 };
  }
  function togglePublish() {
    const list = publishList().slice();
    const k = dstr(new Date());
    const i = list.indexOf(k);
    if (i >= 0) list.splice(i, 1); else list.push(k);
    LS.set('publishLog', list);
    renderDayBadge(); renderHome(); renderRoutine();
    toast(i >= 0 ? '오늘 발행 체크를 해제했어요' : '오늘 발행 완료! 일차가 올라갔어요');
  }
  function renderDayBadge() {
    const w = weekGoal(), d = dayInfo();
    const el = $('#dayBadge');
    if (!el) return;
    el.textContent = w.done + '/6일';
    el.title = '이번 주 6일 목표 · 연속 ' + d.streak + '일' + (d.published ? ' · 오늘 완료' : '');
    el.classList.toggle('done', w.done >= w.goal);
  }

  function kwTodayPick() {
    const st = kwPickState();
    const all = allKeywords();
    if (st.key) { const hit = all.find(k => k.k === st.key); if (hit) return hit; }
    const pool = kwCandidates();
    return pool[0] || all[0];
  }

  /* 오늘 고른 키워드 (날이 바뀌면 초기화) */
  function kwPickState() {
    const s = LS.get('kwPick', null);
    return s && s.date === dateKey() ? s : { date: dateKey(), key: null };
  }
  /* 사진·방문 없이 정보로 쓸 수 있는 키워드를 먼저 본다 */
  const VISIT_RE = /맛집|식당|국밥|양꼬치|순대|갈비|파스타|베이커리|빵|카페|디저트|살롱|에스테틱|네일|미용|체험|방문/;
  function needVisit(k) { return k.cat === '동네' || VISIT_RE.test(k.k || ''); }
  function usedKeywords() {
    const used = [];
    queueAll().forEach(q => used.push(q.kw));
    seedDone().forEach(p => { if (p.kw) used.push(p.kw); });
    allPosts().forEach(p => { if (p.kw) used.push(p.kw); });
    return used.filter(Boolean);
  }
  function kwCandidates() {
    const used = usedKeywords();
    const isUsed = k => used.some(u => u === k.k || u.indexOf(k.k) >= 0 || k.k.indexOf(u) >= 0);
    const base = allKeywords().filter(k => !k.custom);
    const ok = x => compOf(x) < 1.5 && (x.total || 0) <= 200000 && (x.posts || 0) <= 9000
      && !/비현실적|겹침|보조/.test(x.note || '');
    let pool = base.filter(ok);
    const fresh = pool.filter(k => !isUsed(k));
    if (fresh.length) pool = fresh;
    if (!pool.length) pool = base.filter(x => compOf(x) < 1.5);
    // 경쟁강도 + 월 발행량(체급) 가중 — 비율만 낮고 발행량 큰 키워드를 걸러낸다
    const score = x => compOf(x) + (x.posts || 0) / 5000;
    // 추천 제목이 있는 후보를 먼저 (카드에서 바로 제목까지 보이게)
    const hasTitle = x => ((x.titles || []).filter(Boolean).length ? 0 : 1);
    const ord = (a, b) => hasTitle(a) - hasTitle(b) || score(a) - score(b);
    const info = pool.filter(k => !needVisit(k)).sort(ord);
    const visit = pool.filter(k => needVisit(k)).sort(ord);
    return info.concat(visit);
  }
  function kwCycle() {
    const pool = kwCandidates();
    if (pool.length < 2) { toast('넘길 후보가 없어요'); return; }
    const cur = kwTodayPick();
    const i = pool.findIndex(k => k.k === cur.k);
    const nk = pool[(i + 1) % pool.length];
    LS.set('kwPick', { date: dateKey(), key: nk.k });
    renderKwToday(); renderHome(); renderKeywords();
    toast('다음 후보 · ' + nk.k, 2000);
  }
  function kwPin(name) {
    const k = allKeywords().find(x => x.k === name);
    if (!k) return;
    LS.set('kwPick', { date: dateKey(), key: k.k });
    renderKwToday(); renderHome(); renderKeywords();
    const top = $('#kwToday');
    if (top) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('오늘 카드에 올렸어요');
  }

  function kwTodayHtml(compact) {
    const k = kwTodayPick(); if (!k) return '';
    const comp = compOf(k), g = gradeOf(comp);
    const t = (k.titles || [])[0];
    const pool = kwCandidates();
    const idx = pool.findIndex(x => x.k === k.k);
    const pos = idx >= 0 ? (idx + 1) + ' / ' + pool.length : '';
    const visit = needVisit(k);
    return `
      <div class="card-h"><h3>오늘의 황금 키워드</h3><span class="hint">경쟁 ${comp.toFixed(2)}${pos ? ' · ' + pos : ''}</span></div>
      <div class="tk-top">
        <div class="tk-name">${esc(k.k)}</div>
        <span class="badge ${g}">${g}</span>
        ${k.cat ? `<span class="badge cat">${esc(k.cat)}</span>` : ''}
      </div>
      <div class="kw-pick">
        <span class="kp-t">${visit ? '📷 다녀온 사진·기록이 필요한 키워드' : '📝 사진 없이 정보로 쓸 수 있는 키워드'}</span>
        ${pos ? `<span class="kp-n">${pos}</span>` : ''}
      </div>
      <div class="kw-meta" style="margin-top:8px">
        <span>월 검색 <b>${num(k.total)}</b></span>
        <span>발행 <b>${num(k.posts)}</b></span>
        ${k.pc ? `<span style="color:var(--ink-3)">PC ${num(k.pc)} · 모바일 ${num(k.mo)}</span>` : ''}
      </div>
      ${k.intent ? `<div class="tk-sub">${esc(k.intent)}</div>` : ''}
      ${connectHtml(k.k)}
      ${t ? `<div class="kw-title" style="margin-top:10px">💡 ${esc(t)} <span style="color:var(--ink-3)">· ${t.length}자</span></div>` : ''}
      <div class="btn-row" style="margin-top:11px">
        <button class="btn point" data-tk="write">이 키워드로 글쓰기</button>
        ${t ? '<button class="btn ghost" data-tk="copy" style="flex:0 0 92px">제목 복사</button>' : ''}
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn soft" data-tk="next">🔄 다른 키워드</button>
      </div>
      ${compact ? '' : `<p class="help">사진 없이 쓸 수 있는 정보·제도·시즌 키워드를 먼저, 다녀와야 하는 맛집·카페는 뒤에 놓았어요. 🔄로 넘기거나 아래 카드를 눌러 이 카드에 올릴 수 있어요.</p>`}`;
  }
  function renderKwToday() { const el = $('#kwToday'); if (el) el.innerHTML = kwTodayHtml(); }

  const DL = window.CS_DAILY;

  function renderHome() {
    const dt = new Date();
    const dow = ['일', '월', '화', '수', '목', '금', '토'];
    const d = dayInfo();
    const wk = weekGoal();
    const ms = DL.monthStats();
    const cms = DL.clipMonth();
    const all = visitorsData();
    const lastV = all[all.length - 1] || { v: 0 };
    $('#homeDate').textContent = (dt.getMonth() + 1) + '월 ' + dt.getDate() + '일 ' + dow[dt.getDay()] + '요일 · ' +
      (d.sunday ? '휴식일이에요 ❄️' : (d.published ? '오늘 업로드 완료' : '오늘 글 하나 올려볼까요?'));

    $('#homeToday').innerHTML = `
      <div class="money-pair">
        <button class="money-hero" type="button" data-money="1" aria-haspopup="dialog" aria-label="이번 달 협찬 받은 금액 내역 보기">
          <div class="mh-head">
            <div class="mh-k">이번 달 협찬</div>
            <span class="mh-more">내역 ›</span>
          </div>
          <div class="mh-num">${num(ms.total)}<i>원</i></div>
          <div class="mh-sub">받은 ${ms.count}건${ms.upcoming ? ' · 방문 전 ' + num(ms.upcoming) + '원' : ''}</div>
        </button>
        <button class="money-hero clip" type="button" data-clipmoney="1" aria-haspopup="dialog" aria-label="이번 달 네이버 클립 수익 내역 보기">
          <div class="mh-head">
            <div class="mh-k">네이버 클립 수익</div>
            <span class="mh-more">내역 ›</span>
          </div>
          <div class="mh-num">${num(cms.total)}<i>원</i></div>
          <div class="mh-sub">이번 달 ${cms.count}건</div>
        </button>
      </div>
      <div class="money-combo">이번 달 협찬 + 클립 <b>${num(ms.total + cms.total)}원</b></div>
      <div class="mini-stats">
        <div class="ms"><b>${wk.done}<i>/${wk.goal}</i></b><em>이번 주 업로드</em></div>
        <div class="ms"><b>${d.streak}<i>일</i></b><em>연속 업로드</em></div>
        <div class="ms"><b>${num(lastV.v)}<i>명</i></b><em>${lastV.live ? '오늘 ' + (lastV.liveAt || '17:00') + ' 방문' : '최근 방문자'}</em></div>
      </div>
      <div class="week-dots">
        ${wk.slots.map(s => `<span class="wd ${s.on ? 'on' : ''}${s.today ? ' today' : ''}${s.future ? ' future' : ''}" title="${mdLabel(s.k)} (${s.label})${s.on ? ' · 업로드' : ''}"><i>${s.on ? '✓' : s.label}</i></span>`).join('')}
      </div>
      <div class="week-note">${wk.left ? `주 1회는 쉬어도 돼요 · 이번 주 <b>${wk.left}일</b> 남았어요` : '이번 주 6일 목표 달성! 하루는 마음껏 쉬어요 ❄️'}</div>
      ${todayVisits().map(v => `<div class="today-visit"><b>🎁 오늘 ${v.time ? v.time + ' ' : ''}${esc(v.n)}</b><span>${esc(v.ch || '')}${v.due ? ' · 리뷰 마감 ' + mdLabel(v.due) : ''}</span></div>`).join('')}`;

    renderUploadBox();
    renderHomeWeek(); renderHomeSponsor(); renderHomeCalendar();

    const order = queueOrder();
    const items = order.slice(0, 2).map(id => queueAll().find(q => q.id === id)).filter(Boolean);
    $('#homeQueue').innerHTML = `
      <div class="card-h"><h3>다음 발행</h3><span class="hint">대기 ${order.length}편</span></div>
      ${items.length ? items.map((q, i) => `
        <div class="qitem">
          <div class="qrank">${i + 1}</div>
          <div class="qmain">
            <div class="qtitle">${esc(q.title)}</div>
            <div class="qmeta"><span>${esc(q.kw)}</span><span><b>${num(q.chars)}</b>자</span>${isSponsorItem(q) ? '<span class="badge sp">🎁 협찬</span>' : ''}</div>
            <div class="qacts"><button class="btn xs" data-q="${q.id}" data-qa="copy">전체 복사</button><button class="btn xs soft" data-q="${q.id}" data-qa="thread" ${q.thread ? '' : 'disabled'}>🧵 스레드</button><button class="btn xs soft" data-q="${q.id}" data-qa="clip" ${q.clip ? '' : 'disabled'}>🎬 대본</button><button class="btn xs ghost" data-q="${q.id}" data-qa="edit">에디터로</button><button class="btn xs done" data-q="${q.id}" data-qa="publish">✅ 발행 완료</button></div>
            ${queueMoreHtml(q)}
          </div>
        </div>`).join('') : '<div class="help">대기 원고가 없어요</div>'}
      <button class="btn ghost block" style="margin-top:10px" data-goto="queue">대기열 전체 보기</button>`;
    setHomePanel(homePanel);
  }

  /* ── 홈 세그먼트: 📊 방문자 · 🎁 협찬 (달력은 히어로 카드 바로 아래에 늘 보여요) ── */
  let homePanel = LS.get('homePanel', 'visitors');
  function setHomePanel(p) {
    if (['visitors', 'money'].indexOf(p) < 0) p = 'visitors';
    homePanel = p; LS.set('homePanel', p);
    $$('#homeSeg button').forEach(b => b.classList.toggle('on', b.dataset.hp === p));
    $$('.home-panel').forEach(el => el.classList.toggle('hidden', el.dataset.hp !== p));
  }
  (function bindHomeSeg() {
    const seg = $('#homeSeg');
    if (!seg) return;
    seg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      setHomePanel(b.dataset.hp);
    });
  })();

  /* ══════════ 업로드 · 협찬 · 달력 (2026-12-02 개편) ══════════ */
  let spMonth = null, calMonth = null, spTab = 'book', calSel = null;

  /* 오늘 방문하는 협찬 (예약 완료 · 방문일이 오늘) */
  function todayVisits() {
    const t = dstr2(new Date());
    return DL.list()
      .map(x => Object.assign({}, x, { st: DL.statusOf(x) }))
      .filter(x => DL.isWon(x.st) && x.st !== '후기완료' && x.visit === t);
  }

  function dstr2(d) { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const w = x.getDay(); x.setDate(x.getDate() - (w === 0 ? 6 : w - 1)); return x; }
  function mdLabel(k) { const p = String(k).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function ddayChip(n) {
    return `<span class="dday ${B ? B.ddayTone(n) : ''}">${B ? B.ddayLabel(n) : 'D-' + n}</span>`;
  }

  /* 이 폰에 기록된 업로드 날짜·글 (발행 완료 + 순위 글 + 직접 입력 + 발행 체크) */
  function uploadEntries() {
    const out = [], seen = new Set();
    /* 같은 글을 여러 출처(직접 입력 · 발행 기록 · 순위 보드)가 각자 들고 있어도 한 줄만 남겨요
       — 날짜+제목이 같거나, 같은 글 링크(네이버 글 번호)면 같은 글로 봅니다 */
    const postId = u => {
      const s = String(u || '').toLowerCase();
      const m = s.match(/blog\.naver\.com\/[^\/?#]+\/(\d{6,})/) || s.match(/[?&]logn(?:o|umber)=(\d{6,})/);
      return m ? m[1] : '';
    };
    const push = e => {
      if (!e.date) return;
      const k = 't|' + e.date + '|' + String(e.title || e.kw || '').trim();
      const pid = postId(e.url);
      const uk = pid ? 'u|' + pid : '';
      if (seen.has(k) || (uk && seen.has(uk))) return;
      seen.add(k); if (uk) seen.add(uk);
      out.push(e);
    };
    /* 앱에서 직접 넣은 글을 먼저 (기본 데이터와 겹치면 직접 넣은 쪽이 남아요) */
    DL.uploads().forEach(u => push({ date: u.date, title: u.title, kw: '', url: u.url || '', mine: true, id: u.id }));
    seedDone().forEach(x => push({ date: x.date, title: x.title, kw: x.kw || '', url: x.url || '' }));
    (D.posts || []).forEach(p => {
      const q = String(p.date || '').split('/');
      if (q.length < 2) return;
      const dk = '2026-' + String(q[0]).padStart(2, '0') + '-' + String(q[1]).padStart(2, '0');
      push({ date: dk, title: p.kw, kw: p.kw, url: p.id ? 'https://m.blog.naver.com/chan0_0u/' + p.id : '', rank: p.blog });
    });
    /* 발행 체크만 있고 글이 없는 날은 '발행 완료' 한 줄로 */
    const have = new Set(out.map(e => e.date));
    publishList().forEach(k => { if (!have.has(k)) push({ date: k, title: '발행 체크', kw: '', url: '' }); });
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  function uploadDates() { return new Set(uploadEntries().map(e => e.date)); }

  /* 이번 주(월~일) 업로드 — 주 6일 목표, 1일 휴식 허용 */
  function weekGoal() {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const mon = weekStart(t);
    const dates = uploadDates();
    const labels = ['월', '화', '수', '목', '금', '토', '일'];
    const slots = [];
    let done = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon); d.setDate(mon.getDate() + i);
      const k = dstr2(d), on = dates.has(k);
      if (on) done++;
      slots.push({ k, on, label: labels[i], future: d > t, today: k === dstr2(t) });
    }
    return { done, goal: 6, slots, left: Math.max(0, 6 - done), range: mdLabel(dstr2(mon)) + '~' + mdLabel(dstr2(new Date(mon.getTime() + 6 * 864e5))) };
  }

  /* 연속 업로드 — 일요일 + 주 1회 휴식 허용 */
  function streakDays() {
    const dates = uploadDates();
    let cur = new Date(); cur.setHours(0, 0, 0, 0);
    if (!dates.has(dstr2(cur))) cur.setDate(cur.getDate() - 1);
    const restWeeks = new Set();
    let n = 0, guard = 0;
    while (guard++ < 400) {
      const k = dstr2(cur);
      if (dates.has(k)) n++;
      else if (cur.getDay() === 0) { /* 일요일은 원래 휴식 */ }
      else {
        const wk = dstr2(weekStart(cur));
        if (restWeeks.has(wk)) break;
        restWeeks.add(wk);
      }
      cur.setDate(cur.getDate() - 1);
    }
    return n;
  }

  /* ── 오늘 올린 글 입력 · 목록 ── */
  function renderUploadBox() {
    const el = $('#upList'); if (!el) return;
    const dateEl = $('#upDate');
    if (dateEl && !dateEl.value) dateEl.value = dateKey();
    const date = (dateEl && dateEl.value) || dateKey();
    const mine = DL.uploads().filter(u => u.date === date);
    const auto = uploadEntries().filter(e => e.date === date && !e.mine);
    if (!mine.length && !auto.length) {
      el.innerHTML = `<div class="empty">${mdLabel(date)}에는 아직 글이 없어요 ❄️</div>`;
      return;
    }
    el.innerHTML = mine.map(u => `
      <div class="up-row">
        <span class="up-i">❄️</span>
        <div class="up-t">
          <b>${esc(u.title)}</b>
          ${u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener">글 열기 ↗</a>` : '<span class="muted">링크 없음</span>'}
        </div>
        <button class="up-del" data-delup="${esc(u.id)}" aria-label="삭제">✕</button>
      </div>`).join('') + auto.map(e => `
      <div class="up-row done">
        <span class="up-i">✓</span>
        <div class="up-t">
          <b>${esc(e.title)}</b>
          ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">글 열기 ↗</a>` : `<span class="muted">${esc(e.kw || '발행 완료')}</span>`}
        </div>
      </div>`).join('');
  }

  /* ── 링크만 넣으면 글 제목이 따라와요 ──
     제목이 비어 있을 때만 링크에서 읽어 채우고, 직접 고친 제목은 건드리지 않아요. */
  let upAutoTitle = '', upFetching = false, upSeq = 0, upPending = null;

  function upStatus(msg, tone) {
    const el = $('#upStatus');
    if (!el || !el.classList) return;
    el.hidden = !msg;
    el.textContent = msg || '';
    el.className = 'up-status' + (tone ? ' ' + tone : '');
  }

  function titleFromLink(force) {
    const p = runTitleFromLink(force);
    upPending = p;
    const done = () => { if (upPending === p) upPending = null; };
    p.then(done, done);
    return p;
  }

  async function runTitleFromLink(force) {
    const urlEl = $('#upUrl'), titleEl = $('#upTitle');
    if (!urlEl || !titleEl) return '';
    const typed = (titleEl.value || '').trim();
    if (typed && typed !== upAutoTitle && !force) return typed;
    if (!urlEl.value || !urlEl.value.trim()) return '';
    const info = window.CS_TITLE ? window.CS_TITLE.parse(urlEl.value) : null;
    if (!info) { upStatus('네이버 블로그 글 링크를 넣어 주세요', 'err'); return ''; }
    const seq = ++upSeq;
    upFetching = true;
    const ph = titleEl.placeholder;
    const btn = $('#btnAddUpload');
    titleEl.placeholder = '제목 불러오는 중…';
    titleEl.classList.add('fetching');
    if (btn && btn.classList) btn.classList.add('fetching');
    upStatus('링크에서 글 제목을 가져오는 중이에요…', 'busy');
    try {
      let got = null;
      try { got = await window.CS_TITLE.fetchTitle(info); } catch (e) { got = null; }
      if (seq !== upSeq) return '';             /* 그사이 링크가 또 바뀌었어요 */
      if (got && got.title) {
        titleEl.value = got.title;
        upAutoTitle = got.title;
        upStatus('제목을 채웠어요 · 다르면 고쳐 주세요', 'ok');
        return got.title;
      }
      upStatus('제목을 못 가져왔어요. 직접 넣어 주세요', 'warn');
      return '';
    } finally {
      if (seq === upSeq) {
        upFetching = false;
        titleEl.placeholder = ph;
        titleEl.classList.remove('fetching');
        if (btn && btn.classList) btn.classList.remove('fetching');
      }
    }
  }

  (function bindLinkTitle() {
    const urlEl = $('#upUrl'), titleEl = $('#upTitle');
    if (!urlEl || !titleEl || !urlEl.addEventListener) return;
    let timer = null;
    const kick = () => { clearTimeout(timer); timer = setTimeout(() => titleFromLink(false), 500); };
    urlEl.addEventListener('input', kick);
    urlEl.addEventListener('change', kick);
    urlEl.addEventListener('paste', () => setTimeout(kick, 30));
    urlEl.addEventListener('blur', () => { clearTimeout(timer); titleFromLink(false); });
    /* 직접 고치면 자동으로 채운 제목으로 덮어쓰지 않아요 */
    titleEl.addEventListener('input', () => { upAutoTitle = ''; });
  })();

  async function addUpload() {
    const date = ($('#upDate') && $('#upDate').value) || dateKey();
    const titleEl = $('#upTitle'), urlEl = $('#upUrl');
    let title = titleEl && titleEl.value ? titleEl.value.trim() : '';
    let url = urlEl && urlEl.value ? urlEl.value.trim() : '';
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
    /* 링크에서 제목을 가져오는 중이면 먼저 끝까지 기다려요 */
    if (upPending) { try { await upPending; } catch (e) {} }
    title = titleEl && titleEl.value ? titleEl.value.trim() : title;
    if (!title && url) title = await titleFromLink(true);
    if (!title) {
      toast(url ? '제목을 못 가져왔어요. 직접 넣어 주세요' : '글 제목이나 글 링크를 넣어 주세요');
      if (titleEl) titleEl.focus();
      return;
    }
    DL.addUpload({ date, title, url });
    upAutoTitle = ''; upStatus('');
    if (titleEl) titleEl.value = '';
    if (urlEl) urlEl.value = '';
    /* 방금 올린 날짜를 달력에서 바로 보여 줘요 */
    calMonth = date.slice(0, 7); calSel = date;
    renderUploadBox(); renderHomeWeek(); renderHomeCalendar(); renderDayBadge();
    /* 달력이 '오늘 올린 글' 위로 올라가서, 방금 올린 날짜가 보이게 달력으로 이동 */
    const cal = $('#homeCalendar');
    if (cal) cal.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('달력에 올렸어요 ❄️ ' + mdLabel(date));
  }

  /* ── 이번 달 협찬 받은 금액 상세 ── */
  function moneyWhen(it, st) {
    const d = it.visit || it.date || '';
    const dateLine = d ? mdLabel(d) + (it.time ? ' ' + it.time : '') : '';
    const state = st === '후기완료' ? '후기 완료'
      : st === '방문완료' ? '방문 완료'
      : (it.visit && it.visit > DL.todayKey()) ? '방문 예정'
      : (!it.visit && st === '당첨') ? '선정 · 예약 전'
      : '예약 완료';
    return [dateLine, state].filter(Boolean).join(' · ');
  }

  function openMoneySheet() {
    const ms = DL.monthStats();
    const mm = Number(ms.mk.slice(5, 7));
    const items = ms.items.slice().sort((a, b) =>
      String(b.visit || b.date || '').localeCompare(String(a.visit || a.date || '')));
    const rows = items.map(it => {
      const st = DL.statusOf(it);
      return `<div class="sheet-row sp won">
        <span class="sr-i">🎁</span>
        <div class="sr-b">
          <b>${esc(it.n)}</b>
          <span class="sr-m">${esc(it.ch || '협찬')} · ${moneyWhen(it, st)}${it.due && st !== '후기완료' ? ' · 리뷰 마감 ' + mdLabel(it.due) : ''}</span>
        </div>
        <b class="sr-amt">${Number(it.amt) ? num(it.amt) + '원' : '금액 미정'}</b>
      </div>`;
    }).join('');
    const preBook = ms.items.filter(x => !x.visit).length;
    const body = items.length
      ? `<div class="money-sum">
          <span>${mm}월 · 체험일 기준 ${ms.count}건</span>
          <b>${num(ms.total)}원</b>
          <em>${ms.upcoming ? '방문 전 ' + num(ms.upcoming) + '원 · 확정 ' + num(ms.confirmed) + '원' : preBook ? '예약 전 ' + preBook + '건 포함 · 확정 ' + num(ms.confirmed) + '원' : '모두 다녀온 금액이에요'}</em>
        </div>
        ${rows}
        <div class="amt-total"><span>합계</span><b>${num(ms.total)}원</b></div>`
      : `<div class="day-empty"><b>${mm}월에 받은 협찬이 아직 없어요</b><span>예약·방문이 잡히면 금액이 여기에 쌓여요</span></div>`;
    openSheet(mm + '월 협찬 받은 내역 ❄️', `${body}
      <p class="help" style="margin-top:10px">체험일(방문일)이 이번 달인 건만 넣었어요. 방문 전 건도 받은 달에 넣습니다.${DL.clipMonth().total ? ' · 네이버 클립 수익 ' + num(DL.clipMonth().total) + '원은 따로 집계해요(합치면 ' + num(ms.total + DL.clipMonth().total) + '원).' : ''}</p>
      <button class="btn soft block" style="margin-top:8px" data-money-sponsor="1">협찬·성장 탭에서 전체 보기</button>`);
  }

  /* ── 방문자 200명 목표 · 최근 7일 ── */
  function renderHomeWeek() {
    const el = $('#homeWeek'); if (!el) return;
    const all = visitorsData();
    const days = all.slice(-7);
    const last = days[days.length - 1], prev = days[days.length - 2];
    const goal = D.visitorGoal || 200;
    const pct = Math.min(100, last.v / goal * 100);
    const left = Math.max(0, goal - last.v);
    const sum = days.reduce((a, x) => a + x.v, 0);
    const avg = Math.round(sum / days.length);
    const max = Math.max(goal, Math.max.apply(null, days.map(x => x.v))) * 1.08;
    const dow = ['일', '월', '화', '수', '목', '금', '토'];
    const prevLeft = prev ? goal - prev.v : 0;
    el.innerHTML = `
      <div class="card-h"><h3>이번 주 방문자</h3><span class="hint">목표 ${goal}명</span></div>
      <div class="goal-hero">
        <div class="gh-num">${num(last.v)}<i>명</i></div>
        <div class="gh-left">${left ? `<b>${num(left)}</b>명 남았어요` : '목표 달성! 🎉'}</div>
      </div>
      <div class="gauge candy"><i style="width:${pct}%"></i></div>
      <div class="goal-sub"><span>${mdLabel(last.d)} ${last.live ? (last.liveAt || '17:00') + ' 집계' : '마감'} · 목표의 ${pct.toFixed(0)}%</span><span>${last.live ? '마감 뒤 한 번 더 볼게요' : ''}</span></div>
      <div class="goal-pair">
        <div><span class="k">어제 마감</span><b>${prev ? num(prev.v) + '명' : '—'}</b><em>${prev ? (prevLeft > 0 ? prevLeft + '명 남았어요' : '목표 달성 🎉') : ''}</em></div>
        <div><span class="k">7일 합계</span><b>${num(sum)}명</b><em>하루 평균 ${num(avg)}명</em></div>
      </div>
      <div class="bars candy">${days.map(x => {
        const d = new Date(x.d + 'T00:00:00');
        const h = Math.max(8, Math.round(x.v / max * 100));
        const t = x.d === dstr2(new Date());
        return `<div class="bar ${x.live ? 'live' : ''}${t ? ' today' : ''}" title="${mdLabel(x.d)} ${x.v}명">
          <b>${x.v}</b><i style="height:${h}%"></i><span>${dow[d.getDay()]}</span></div>`;
      }).join('')}</div>
      <div class="today-row">
        <input class="input" id="homeTodayVisitors" type="number" inputmode="numeric" placeholder="오늘 방문자 넣기">
        <button class="btn sm point" id="homeSaveToday">저장</button>
      </div>
      <div class="mini-note">최근 7일 막대 · 진한 막대가 오늘 ${last.liveAt || '17:00'} 집계예요</div>`;
    if (LS.get('todayVisitors', null) != null && $('#homeTodayVisitors')) $('#homeTodayVisitors').value = LS.get('todayVisitors', null);
  }

  /* ── 협찬 상태 뱃지 ── */
  const ST_LABEL = { '지원': '발표 대기', '당첨': '예약 완료', '방문완료': '방문 완료', '후기완료': '후기 완료', '미선정': '미선정' };
  const stLabel = st => ST_LABEL[st] || st;
  /* 예약(가서야 할 일)은 📅 파란 뱃지, 체험 완료(다녀온 일)는 🎁 초록 뱃지로 나눠요 */
  function spBadge(st, it) {
    if (st === '당첨') return (it && !it.visit)
      ? '<span class="tag book">📅 예약 전</span>'
      : '<span class="tag book">📅 예약 완료</span>';
    if (st === '방문완료') return '<span class="tag got">🎁 방문 완료</span>';
    if (st === '후기완료') return '<span class="tag got">🎁 후기 완료</span>';
    if (st === '지원') return '<span class="tag wait">💌 발표 대기</span>';
    return '<span class="tag miss">미선정</span>';
  }
  function spDateLine(it, st) {
    if (DL.isWon(st)) {
      const parts = [];
      if (it.visit) parts.push('방문 ' + mdLabel(it.visit) + (it.time ? ' ' + it.time : '') + ((it.visits && it.visits.length > 1) ? ' 외 ' + (it.visits.length - 1) + '회' : ''));
      else if (st === '당첨') parts.push((it.date ? mdLabel(it.date) + ' 선정' : '선정') + ' · 방문일 미정');
      if (it.due) parts.push('리뷰 마감 ' + mdLabel(it.due));
      return parts.join(' · ');
    }
    if (st === '지원' && it.announce) return '발표 ' + mdLabel(it.announce) + (it.due ? ' · 마감 ' + mdLabel(it.due) : '');
    if (st === '미선정' && it.announce) return '발표 ' + mdLabel(it.announce) + ' · 연락 없음';
    return it.note || '';
  }

  /* 달마다 협찬 · 클립 · 절약 요약 (무신사 제외) */
  function monthlyBlock() {
    const cur = DL.todayKey().slice(0, 7);
    const rows = (DL.monthly ? DL.monthly(6) : []).filter(x => x.spN || x.clipN || x.giftN || x.m === cur);
    if (!rows.length) return '';
    const tot = rows.reduce((a, x) => ({ sp: a.sp + x.sp, clip: a.clip + (x.clip || 0), gift: a.gift + x.gift }), { sp: 0, clip: 0, gift: 0 });
    const label = m => m.slice(0, 4) === cur.slice(0, 4) ? Number(m.slice(5, 7)) + '월' : m.slice(2, 4) + '.' + Number(m.slice(5, 7));
    return `<div class="sec-label">달마다 협찬 · 클립 · 절약</div>
      <div class="mtable mtable-5">
        <div class="mrow mhead"><span>달</span><span>협찬</span><span>클립</span><span>기프티콘</span><span>합계</span></div>
        ${rows.map(x => `<div class="mrow${x.m === cur ? ' on' : ''}"><b>${label(x.m)}</b><span>${x.sp ? num(x.sp) : '—'}</span><span class="clip">${x.clip ? num(x.clip) : '—'}</span><span>${x.gift ? num(x.gift) : '—'}</span><strong>${num(x.sp + (x.clip || 0) + x.gift)}</strong></div>`).join('')}
        <div class="mrow mtot"><b>합계</b><span>${tot.sp ? num(tot.sp) : '—'}</span><span class="clip">${tot.clip ? num(tot.clip) : '—'}</span><span>${tot.gift ? num(tot.gift) : '—'}</span><strong>${num(tot.sp + tot.clip + tot.gift)}</strong></div>
      </div>
      <div class="mini-note">단위 원 · 클립은 네이버 클립 정산 수익이에요 · 무신사 쇼핑 후기 25,200원은 협찬 합계에서 빼고 봐요 · 예약만 하고 아직 방문 전인 건도 받은 달에 넣었어요</div>`;
  }

  /* ── 네이버 클립 수익 칸 (블로그 협찬과 따로 기록 · 합계에는 함께) ── */
  function clipRowHtml(c) {
    return `<div class="clip-row" data-clipedit="${esc(c.id)}" role="button" tabindex="0">
      <span class="clip-d">${mdLabel(c.date)}</span>
      <div class="clip-b">
        <b>${esc(c.memo || '네이버 클립 수익')}</b>
        <span>${esc(c.date || '')} · 탭해서 수정</span>
      </div>
      <b class="clip-a">${num(c.amt)}원</b>
      <button class="clip-x" data-clipdel="${esc(c.id)}" aria-label="이 기록 삭제">✕</button>
    </div>`;
  }
  function clipBlock() {
    const cur = DL.todayKey().slice(0, 7);
    const mm = Number(cur.slice(5, 7));
    const cs = DL.clipMonth(cur);
    const all = DL.clipList();
    return `<div class="clip-sec">
      <div class="sec-label">네이버 클립 수익</div>
      <div class="clip-head">
        <div class="clip-total"><span>${mm}월</span><b>${num(cs.total)}<i>원</i></b></div>
        <span class="clip-cnt">이번 달 ${cs.count}건 · 전체 ${all.length}건</span>
      </div>
      ${all.length ? `<div class="clip-list">${all.map(clipRowHtml).join('')}</div>` : '<div class="empty">아직 기록한 클립 수익이 없어요 · 아래 ＋ 로 추가해 보세요</div>'}
      <details class="add-box clip-add">
        <summary>＋ 클립 수익 기록</summary>
        <div style="margin-top:12px">
          <div class="row">
            <div class="field"><label>날짜</label><input class="input" data-clipf="date" type="date" value="${DL.todayKey()}"></div>
            <div class="field"><label>금액(원)</label><input class="input" data-clipf="amt" type="number" inputmode="numeric" placeholder="예: 12300"></div>
          </div>
          <div class="field"><label>메모</label><input class="input" data-clipf="memo" maxlength="60" placeholder="예: 11월 클립 정산 · 쇼핑커넥트 수수료"></div>
          <button class="btn point block" data-clipadd="1">네이버 클립 수익 저장</button>
        </div>
      </details>
    </div>`;
  }
  function addClipFrom(btn) {
    const box = btn.closest('.clip-sec') || document;
    const val = k => { const el = box.querySelector('[data-clipf="' + k + '"]'); return el ? el.value : ''; };
    const amt = Math.round(Number(String(val('amt')).replace(/[^0-9.-]/g, '')) || 0);
    if (amt <= 0) { toast('금액을 넣어 주세요'); const el = box.querySelector('[data-clipf="amt"]'); if (el) el.focus(); return; }
    DL.addClip({ date: val('date') || DL.todayKey(), amt, memo: val('memo') });
    refreshMoney();
    toast('네이버 클립 수익을 기록했어요');
  }
  function openClipEdit(id) {
    const it = DL.clipList().find(x => x.id === id); if (!it) return;
    openSheet('네이버 클립 수익 수정', `
      <p class="help" style="margin:0 0 10px">고친 뒤 저장하면 이 기록만 바뀌어요.</p>
      <div class="row">
        <div class="field"><label>날짜</label><input class="input" id="clipEditDate" type="date" value="${esc(it.date || '')}"></div>
        <div class="field"><label>금액(원)</label><input class="input" id="clipEditAmt" type="number" inputmode="numeric" value="${Number(it.amt) || ''}"></div>
      </div>
      <div class="field"><label>메모</label><input class="input" id="clipEditMemo" maxlength="60" value="${esc(it.memo || '')}" placeholder="예: 11월 클립 정산"></div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn point" data-clipsave="${esc(it.id)}">저장</button>
        <button class="btn ghost" data-clipclose="1">닫기</button>
      </div>
      <button class="btn soft block" style="margin-top:8px" data-clipdel="${esc(it.id)}">이 기록 삭제</button>`);
  }
  function saveClipEdit(id) {
    const amt = Math.round(Number(($('#clipEditAmt') || {}).value) || 0);
    if (amt <= 0) { toast('금액을 넣어 주세요'); return; }
    DL.editClip(id, { date: ($('#clipEditDate') || {}).value || DL.todayKey(), amt, memo: ($('#clipEditMemo') || {}).value || '' });
    closeSheet(); refreshMoney(); toast('클립 수익 기록을 고쳤어요');
  }
  function removeClip(id) {
    const it = DL.clipList().find(x => x.id === id); if (!it) return;
    const doDel = () => { DL.delClip(id); closeSheet(); refreshMoney(); toast('클립 수익 기록을 지웠어요'); };
    if (window.confirm('이 클립 수익 기록을 지울까요? (' + num(it.amt) + '원 · ' + mdLabel(it.date) + ')')) doDel();
  }
  function openClipMoneySheet() {
    const cur = DL.todayKey().slice(0, 7);
    const mm = Number(cur.slice(5, 7));
    const cs = DL.clipMonth(cur);
    const ms = DL.monthStats();
    const rows = cs.items.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(c =>
      `<div class="sheet-row clip">
        <span class="sr-i">🎬</span>
        <div class="sr-b"><b>${esc(c.memo || '네이버 클립 수익')}</b><span class="sr-m">${esc(c.date || '')} · 네이버 클립</span></div>
        <b class="sr-amt">${num(c.amt)}원</b>
      </div>`).join('');
    const body = cs.count
      ? `<div class="money-sum clip"><span>${mm}월 · 네이버 클립 수익 ${cs.count}건</span><b>${num(cs.total)}원</b><em>블로그 협찬과 따로 쌓이는 클립 수익이에요</em></div>
        ${rows}
        <div class="amt-total"><span>합계</span><b>${num(cs.total)}원</b></div>`
      : `<div class="day-empty"><b>${mm}월에 기록한 클립 수익이 아직 없어요</b><span>클립 정산이 들어오면 협찬 탭에서 기록해요</span></div>`;
    openSheet(mm + '월 네이버 클립 수익 🎬', `${body}
      <p class="help" style="margin-top:10px">네이버 클립(쇼핑커넥트 수수료·클립 정산)으로 받은 금액이에요. 이번 달 협찬 ${num(ms.total)}원과 합치면 ${num(ms.total + cs.total)}원이에요.</p>
      <button class="btn soft block" style="margin-top:8px" data-clipsponsor="1">협찬·성장 탭에서 클립 수익 기록하기</button>`);
  }
  function refreshMoney() {
    renderHome();
    if (document.getElementById('monthCard')) renderMonthCard();
    if (document.getElementById('sponsorSummary')) renderSponsor();
    if (window.CS_CHII_REFRESH) window.CS_CHII_REFRESH();
  }

  function renderHomeSponsor() {
    const el = $('#homeSponsor'); if (!el) return;
    const ms = DL.monthStats();
    const g = spSplit();
    const card = it => {
      const st = DL.statusOf(it);
      const dueD = it.due ? B.dday(it.due) : null;
      const visitD = (DL.isWon(st) && it.visit) ? B.dday(it.visit) : null;
      return `<div class="sp-card ${st === '당첨' ? 'book' : DL.isWon(st) ? 'won' : st === '지원' ? 'wait' : 'miss'}" data-spid="${esc(it.id)}" role="button" tabindex="0">
        <div class="sp-l">
          <div class="sp-n">${esc(it.n)}</div>
          <div class="sp-m">${esc(it.ch || '')}${spDateLine(it, st) ? ' · ' + esc(spDateLine(it, st)) : ''}</div>
        </div>
        <div class="sp-r">
          <div class="sp-a">${Number(it.amt) ? num(it.amt) + '원' : '금액 미정'}</div>
          <button class="sp-st" data-spst="${esc(it.id)}" aria-label="${esc(it.n)} 상태 바꾸기">${spBadge(st, it)}<i aria-hidden="true">▾</i></button>${visitD != null && visitD >= 0 && visitD <= 7
            ? `<span class="dday">${visitD === 0 ? '오늘 방문' : visitD === 1 ? '내일 방문' : 'D-' + visitD + ' 방문'}</span>`
            : (DL.isWon(st) && st !== '후기완료' && st !== '방문완료' && dueD != null && dueD >= 0 && dueD <= 14 ? ddayChip(dueD) : '')}
        </div>
      </div>`;
    };
    const sec = (title, list) => list.length
      ? `<div class="sp-sub">${title} <b>${list.length}</b></div><div class="sp-list3">${list.map(card).join('')}</div>`
      : '';
    const bookHtml = sec('💌 발표 대기', g.wait) + sec('📅 예약 전', g.before) + sec('📅 예약 완료', g.booked);
    const reviewHtml = sec('🎁 방문 완료', g.visited) + sec('✅ 후기 완료', g.done);
    const body = spTab === 'review' ? (reviewHtml || '<div class="empty">아직 다녀온 협찬이 없어요</div>')
      : spTab === 'all' ? bookHtml + reviewHtml
      : (bookHtml || '<div class="empty">예약 중인 협찬이 없어요</div>');
    el.innerHTML = `
      <div class="card-h"><h3>이번 달 협찬</h3><span class="hint">${Number(ms.mk.slice(5, 7))}월 · 체험일 기준</span></div>
      <div class="money-hero">
        <div class="mh-num">${num(ms.total)}<i>원</i></div>
        <div class="mh-sub">받은 ${ms.count}건 · 확정 ${num(ms.confirmed)}원${ms.upcoming ? ' · 방문 예정 ' + num(ms.upcoming) + '원' : ''}</div>
      </div>
      ${monthlyBlock()}
      ${clipBlock()}
      <div class="chips candy" id="spTabs">
        <button class="chip ${spTab === 'book' ? 'on' : ''}" data-spt="book">📅 예약 관리 ${g.book.length}</button>
        <button class="chip ${spTab === 'review' ? 'on' : ''}" data-spt="review">🎁 후기 관리 ${g.review.length}</button>
        <button class="chip ${spTab === 'all' ? 'on' : ''}" data-spt="all">전체 ${g.all.length}</button>
      </div>
      ${body}
      <div class="mini-note">뱃지를 누르면 상태를 직접 고를 수 있어요 (카드를 눌러도 같은 창이 열려요)</div>
      <details class="add-box">
        <summary>＋ 협찬 직접 추가</summary>
        <div style="margin-top:12px">
          <div class="field"><label>업체명</label><input class="input" id="spName" placeholder="예: 살롱더샹델 (부천 상동)"></div>
          <div class="row">
            <div class="field"><label>채널</label><input class="input" id="spChannel" placeholder="리뷰노트 · 포포몬"></div>
            <div class="field"><label>금액(원)</label><input class="input" id="spAmount" type="number" inputmode="numeric" placeholder="150000"></div>
          </div>
          <div class="row">
            <div class="field"><label>상태</label>
              <select class="select" id="spStatus">
                <option value="지원">발표 대기</option>
                <option value="당첨">예약 완료</option>
                <option value="방문완료">방문 완료</option>
                <option value="후기완료">후기 완료</option>
              </select>
            </div>
            <div class="field"><label>발표일</label><input class="input" id="spAnnounce" type="date"></div>
          </div>
          <div class="row">
            <div class="field"><label>방문일</label><input class="input" id="spVisit" type="date"></div>
            <div class="field"><label>리뷰 마감</label><input class="input" id="spDue" type="date"></div>
          </div>
          <div class="field"><label>업로드 링크</label><input class="input" id="spUrl" inputmode="url" placeholder="https://m.blog.naver.com/chan0_0u/..."></div>
          <div class="field"><label>메모</label><input class="input" id="spNote" placeholder="시술 종류·예약 시간"></div>
          <button class="btn point block" id="btnAddSponsor">협찬 저장</button>
        </div>
      </details>`;
    $$('#spTabs button').forEach(b => b.addEventListener('click', e => {
      e.preventDefault(); spTab = b.dataset.spt; renderHomeSponsor();
    }));
  }

  function addSponsor() {
    const n = ($('#spName') || {}).value ? $('#spName').value.trim() : '';
    if (!n) { toast('업체명을 넣어 주세요'); return; }
    let url = ($('#spUrl') || {}).value ? $('#spUrl').value.trim() : '';
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
    const st = ($('#spStatus') || {}).value || '지원';
    const today = dateKey();
    DL.addSponsor({
      n, ch: ($('#spChannel') || {}).value ? $('#spChannel').value.trim() : '',
      amt: Number(($('#spAmount') || {}).value) || 0, st,
      date: st === '지원' ? today : (($('#spVisit') || {}).value || today),
      announce: ($('#spAnnounce') || {}).value || '',
      visit: ($('#spVisit') || {}).value || '',
      due: ($('#spDue') || {}).value || '',
      url, note: ($('#spNote') || {}).value ? $('#spNote').value.trim() : ''
    });
    renderHomeSponsor(); renderHomeCalendar(); renderHome();
    toast('협찬을 저장했어요');
  }

  /* 협찬 목록을 예약 관리(발표 대기·예약 전·예약 완료)와 후기 관리(방문 완료·후기 완료)로 나눠요 */
  function spSplit() {
    const all = DL.groups().all;
    const st = x => DL.statusOf(x);
    const hasVisit = x => !!(x.visit || (x.visits || []).length);
    const wait = all.filter(x => st(x) === '지원');
    const before = all.filter(x => st(x) === '당첨' && !hasVisit(x));
    const booked = all.filter(x => st(x) === '당첨' && hasVisit(x));
    const visited = all.filter(x => st(x) === '방문완료');
    const done = all.filter(x => st(x) === '후기완료');
    const byVisit = (a, b) => String(a.visit || a.date || '') < String(b.visit || b.date || '') ? 1 : -1;
    return {
      all, wait, before, visited, done,
      booked: booked.sort(byVisit),
      book: wait.concat(before, booked.sort(byVisit)),
      review: visited.concat(done).sort(byVisit)
    };
  }

  /* 상태는 한 단계씩 돌리는 대신, 원하는 상태를 직접 고르게 해요 */
  function openStatusSheet(id) {
    const it = DL.list().find(x => x.id === id); if (!it) return;
    const cur = DL.statusOf(it);
    const visitTx = it.visit ? '방문 ' + mdLabel(it.visit) + (it.time ? ' ' + it.time : '') : '방문일을 넣으면 달력에 예약으로 떠요';
    const opts = [
      ['지원', '💌', '발표 대기', '아직 결과를 기다리는 중'],
      ['당첨', '📅', '예약 완료', visitTx],
      ['방문완료', '🎁', '방문 완료', '다녀왔고 후기를 쓰기 전'],
      ['후기완료', '✅', '후기 완료', '글까지 다 올렸어요']
    ];
    openSheet('상태 바꾸기', `
      <p class="help" style="margin:0 0 10px"><b>${esc(it.n)}</b> · 지금은 <b>${stLabel(cur)}</b>이에요.</p>
      <div class="stpick">${opts.map(o => `<button class="stopt${cur === o[0] ? ' on' : ''}" data-setst="${esc(it.id)}" data-to="${o[0]}">
          <span class="stopt-i" aria-hidden="true">${o[1]}</span>
          <span class="stopt-b"><b>${o[2]}</b><i>${o[3]}</i></span>
          <span class="stopt-ck" aria-hidden="true">${cur === o[0] ? '✓' : ''}</span>
        </button>`).join('')}</div>
      <p class="help" style="margin:10px 0 0">고른 상태는 바로 저장돼요. 잘못 골라도 다시 눌러 되돌리면 돼요.</p>`);
  }

  function setSponsorStatus(id, st) {
    const it = DL.list().find(x => x.id === id); if (!it) return;
    const was = DL.statusOf(it);
    DL.setStatus(id, st);
    closeSheet();
    renderHomeSponsor(); renderHomeCalendar(); renderHome(); renderSponsor();
    toast((it.n || '') + ' · ' + stLabel(st) + (was === st ? ' (그대로)' : ''));
  }

  /* ── 업로드 · 협찬 달력 ── */
  /* ── 업로드 · 협찬 달력 ──
     달력에는 그날 실제로 있었던 일만 펼쳐요.
     · got  = 그날 다녀온(체험한) 협찬 — 🎁 초록
     · book = 그날 가서야 할 예약 — 📅 파랑
     신청일·확정일(`date`)은 어느 날에도 찍지 않아요. */
  const DONE_ST = ['방문완료', '후기완료'];
  function spKindOf(st, d) {
    if (DONE_ST.indexOf(st) >= 0) return 'got';
    return d < DL.todayKey() ? 'got' : 'book';
  }
  function dayMap() {
    const map = {};
    const add = (date, kind, item) => {
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const d = map[date] = map[date] || { up: [], sp: [] };
      if (kind === 'up') d.up.push(item); else d.sp.push(item);
    };
    uploadEntries().forEach(e => add(e.date, 'up', e));
    DL.list().forEach(it => {
      const st = DL.statusOf(it);
      if (DL.isWon(st)) {
        const dates = [];
        if (it.visit) dates.push(it.visit);
        (it.visits || []).forEach(v => { if (dates.indexOf(v) < 0) dates.push(v); });
        dates.forEach((v, i) => add(v, 'sp', { it, st, kind: spKindOf(st, v), round: dates.length > 1 ? (i + 1) + '/' + dates.length : '' }));
        if (it.due) add(it.due, 'sp', { it, st, kind: 'due' });
      } else if (st !== '미선정') {
        if (it.announce) add(it.announce, 'sp', { it, st, kind: 'apply' });
        if (it.due && st === '지원') add(it.due, 'sp', { it, st, kind: 'due' });
      }
    });
    return map;
  }

  /* ── 달력 바로 아래에 붙는 그날 기록 (2026-12-02: 바텀시트 → 인라인) ── */
  function dayPanelHtml(date) {
    const map = dayMap();
    const day = map[date] || { up: [], sp: [] };
    const dd = (B ? B.parse(date) : new Date(date + 'T00:00:00')).getDay();
    const head = mdLabel(date) + ' (' + ['일', '월', '화', '수', '목', '금', '토'][dd] + ')';
    const isToday = date === (B ? B.todayKey() : dateKey());
    const top = `<div class="dp-h"><b>${head} 기록</b>${isToday ? '<span class="dp-today">오늘</span>' : ''}<i class="dp-snow" aria-hidden="true">❄️</i></div>`;
    const upHtml = day.up.map(e => `
      <div class="sheet-row">
        <span class="sr-i">❄️</span>
        <div class="sr-b"><b>${e.title === '발행 체크' ? '발행 완료 · 제목 미기록' : esc(e.title)}</b><span class="sr-m">${esc(e.kw || (e.mine ? '직접 입력' : (e.title === '발행 체크' ? '발행 체크만 기록된 날' : '업로드')))}</span></div>
        ${e.url ? `<a class="sr-go" href="${esc(e.url)}" target="_blank" rel="noopener">열기 ↗</a>` : ''}
      </div>`).join('');

    const seenSp = new Set();
    const spRow = (x) => {
      const it = x.it, st = x.st;
      const key = it.id + '|' + x.kind;
      if (seenSp.has(key)) return '';
      seenSp.add(key);
      const clock = it.time ? it.time + ' ' : '';
      const isGot = x.kind === 'got';
      const isBook = x.kind === 'book';
      const icon = isGot ? '🎁' : isBook ? '📅' : x.kind === 'apply' ? '💌' : '⏰';
      const when = isGot
        ? (st === '후기완료' ? '체험 · 후기 완료' : st === '방문완료' ? '체험 완료' : '다녀온 날')
        : isBook
          ? clock + '예약 완료'
          : x.kind === 'apply' ? '발표 예정' : '리뷰 마감';
      const amt = (isGot || isBook) && Number(it.amt) ? ' · ' + num(it.amt) + '원' : '';
      const round = x.round ? ' · ' + x.round + '회차' : '';
      return `<div class="sheet-row sp ${isGot ? 'got' : isBook ? 'book' : st === '지원' ? 'wait' : 'miss'}">
        <span class="sr-i" aria-hidden="true">${icon}</span>
        <div class="sr-b">
          <b>${esc(it.n)} ${spBadge(st, it)}</b>
          <span class="sr-m">${esc(it.ch || '')} · ${when}${round}${amt}${!isGot && !isBook && it.due ? ' · 리뷰 마감 ' + mdLabel(it.due) : ''}</span>
        </div>
        ${it.url ? `<a class="sr-go" href="${esc(it.url)}" target="_blank" rel="noopener">글 열기 ↗</a>` : ''}
      </div>`;
    };
    const gotRows = day.sp.filter(x => x.kind === 'got').map(spRow).join('');
    const bookRows = day.sp.filter(x => x.kind === 'book').map(spRow).join('');
    const waitRows = day.sp.filter(x => x.kind === 'apply').map(spRow).join('');
    const dueRows = day.sp.filter(x => x.kind === 'due').map(spRow).join('');

    if (!day.up.length && !day.sp.length) {
      return `<div class="day-panel" id="dayPanel" aria-live="polite">${top}
        <div class="dp-empty">이 날은 업로드·협찬 기록이 없어요</div>
      </div>`;
    }

    return `<div class="day-panel" id="dayPanel" aria-live="polite">${top}
      <div class="dp-body">
        ${day.up.length ? '<div class="sec-label">올린 글</div>' + upHtml : ''}
        ${gotRows ? '<div class="sec-label got">🎁 이 날 체험한 협찬</div>' + gotRows : ''}
        ${bookRows ? '<div class="sec-label book">📅 이 날 예약 (방문 예정)</div>' + bookRows : ''}
        ${waitRows ? '<div class="sec-label">발표 대기</div>' + waitRows : ''}
        ${dueRows ? '<div class="sec-label">리뷰 마감</div>' + dueRows : ''}
      </div>
    </div>`;
  }

  /* 날짜를 고르면 카드는 그대로 두고, 선택 표시와 아래 기록만 갈아 끼워요 */
  function selectCalDay(date) {
    if (!date || date === calSel) return;   /* 같은 날을 다시 눌러도 선택은 그대로 */
    calSel = date;
    $$('#homeCalendar .cal-cell[data-day]').forEach(c => {
      const on = c.dataset.day === date;
      c.classList.toggle('sel', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const p = $('#dayPanel');
    if (p) p.outerHTML = dayPanelHtml(date);
  }

  function renderHomeCalendar() {
    const el = $('#homeCalendar'); if (!el) return;
    const tk = B ? B.todayKey() : dateKey();
    const mk = calMonth || tk.slice(0, 7);
    const mo = B.monthDays(mk);
    const map = dayMap();
    /* 선택된 날짜는 늘 1개: 보이는 달에 있으면 유지, 아니면 오늘 → 기록 있는 첫날 → 1일 */
    if (!calSel || calSel.slice(0, 7) !== mk) {
      if (tk.slice(0, 7) === mk) calSel = tk;
      else calSel = mo.days.find(d => map[d] && (map[d].up.length || map[d].sp.length)) || mo.days[0];
    }
    const sel = calSel;
    const cells = [];
    for (let i = 0; i < mo.first.getDay(); i++) cells.push('<div class="cal-cell empty"></div>');
    mo.days.forEach(d => {
      const day = map[d] || { up: [], sp: [] };
      const gotN = day.sp.filter(x => x.kind === 'got').length;
      const bookN = day.sp.filter(x => x.kind === 'book').length;
      const apply = day.sp.some(x => x.kind === 'apply');
      const due = day.sp.some(x => x.kind === 'due');
      const cls = [d === tk ? 'today' : '', d === sel ? 'sel' : '', day.up.length ? 'has' : '', gotN ? 'got' : '', d < tk ? 'past' : ''].filter(Boolean).join(' ');
      cells.push(`<div class="cal-cell ${cls}" data-day="${d}" role="button" tabindex="0" aria-pressed="${d === sel}" aria-label="${mdLabel(d)}">
        <span class="cd">${Number(d.slice(8))}</span>
        <span class="cmarks">
          ${day.up.length ? '<i class="cm up"></i>' : ''}
          ${gotN ? `<i class="cm got">🎁${gotN > 1 ? '<b>' + gotN + '</b>' : ''}</i>` : bookN ? `<i class="cm book">📅${bookN > 1 ? '<b>' + bookN + '</b>' : ''}</i>` : ''}
          ${apply ? '<i class="cm apply"></i>' : ''}
          ${due ? '<i class="cm due">⏰</i>' : ''}
        </span>
      </div>`);
    });
    const dl = DL.upcoming(7);
    el.innerHTML = `
      <div class="card-h"><h3>업로드 · 협찬 달력</h3>
        <div class="cal-nav"><button data-cal="-1" aria-label="지난 달">‹</button><span>${Number(mk.slice(5, 7))}월</span><button data-cal="1" aria-label="다음 달">›</button></div>
      </div>
      <div class="cal-grid">${['일', '월', '화', '수', '목', '금', '토'].map(d => `<div class="cal-dow">${d}</div>`).join('')}${cells.join('')}</div>
      <div class="cal-legend"><span><i class="cm up"></i>업로드</span><span><i class="cm got">🎁</i>체험 완료</span><span><i class="cm book">📅</i>예약</span><span><i class="cm apply"></i>발표 대기</span><span><i class="cm due">⏰</i>마감</span></div>
      ${dayPanelHtml(sel)}
      ${dl.length ? `<div class="sec-label">이번 주 일정</div>${dl.map(x => {
        const gap = B.dday(x.date);
        const isVisit = x.kind === '방문';
        const isClass = x.kind === '수업';
        const when = isVisit
          ? '<b class="tag book" style="margin-right:6px">📅 예약</b> ' + (gap === 0 ? '오늘' : gap === 1 ? '내일' : mdLabel(x.date)) + (x.it.time ? ' ' + x.it.time : '') + ' 방문'
          : isClass
          ? '<b class="tag book" style="margin-right:6px">📅 수업</b> ' + (gap === 0 ? '오늘' : gap === 1 ? '내일' : mdLabel(x.date)) + (x.it.time ? ' ' + x.it.time : '')
          : mdLabel(x.date) + ' · ' + esc(x.kind);
        return `<div class="dl-row${isVisit || isClass ? ' sp-won' : ''}">${ddayChip(gap)}<b>${esc(x.it.n)}</b><span>${when}${!isClass && x.it.amt ? ' · ' + num(x.it.amt) + '원' : ''}</span></div>`;
      }).join('')}` : ''}
      <div class="mini-note">날짜를 누르면 그날 올린 글 링크와 협찬 내역이 달력 아래에 바로 보여요</div>`;
    $$('#homeCalendar .cal-nav button').forEach(b => b.addEventListener('click', e => {
      e.preventDefault();
      const p = mk.split('-').map(Number);
      const nd = new Date(p[0], p[1] - 1 + Number(b.dataset.cal), 1);
      calMonth = nd.getFullYear() + '-' + String(nd.getMonth() + 1).padStart(2, '0');
      renderHomeCalendar();
    }));
    $$('#homeCalendar .cal-cell[data-day]').forEach(c => {
      c.addEventListener('click', () => selectCalDay(c.dataset.day));
      c.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCalDay(c.dataset.day); }
      });
    });
  }

  /* ── 협찬 표시 · 체크리스트 ── */
  function isSponsorItem(q) {
    const manual = LS.get('spQueue', []);
    if (manual.indexOf(q.id) >= 0) return true;
    return !!(B && B.sponsorMatch((q.title || '') + ' ' + (q.kw || '')));
  }
  function toggleSponsorQueue(id) {
    const list = LS.get('spQueue', []).slice();
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    LS.set('spQueue', list);
    renderQueue(); renderHome();
    toast(i >= 0 ? '협찬 표시를 해제했어요' : '🎁 협찬 글로 표시했어요');
  }
  function spCheckState(id) {
    const all = LS.get('spCheck', {});
    return Array.isArray(all[id]) ? all[id] : [];
  }
  function saveSpCheck(id, arr) {
    const all = LS.get('spCheck', {});
    all[id] = arr; LS.set('spCheck', all);
  }
  function checklistHtml(q) {
    if (!B) return '';
    const state = spCheckState(q.id);
    const done = B.checklist.filter((t, i) => state.indexOf(i) >= 0).length;
    return `<details class="qmore"><summary>🎁 협찬 필수 체크리스트 ${done}/${B.checklist.length}</summary>
      <div class="chk-list">${B.checklist.map((t, i) => `<label class="chk"><input type="checkbox" data-chk="${q.id}" value="${i}" ${state.indexOf(i) >= 0 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
    </details>`;
  }
  function queueMoreHtml(q) {
    const sp = isSponsorItem(q);
    return `<details class="qmore"><summary>✍️ 보완 요청 · 🧭 이유 묻기</summary>
      <textarea class="textarea" data-qin="${q.id}" style="min-height:64px;font-size:12.5px" placeholder="수정할 점이나 궁금한 문장을 적어 주세요 (예: 3번 소제목이 어색해요 / 이 가격 어디서 확인했어요?)"></textarea>
      <div class="btn-row" style="margin-top:6px">
        <button class="btn xs soft" data-qa="ask-fix" data-q="${q.id}">보완 요청 복사</button>
        <button class="btn xs soft" data-qa="ask-why" data-q="${q.id}">이유 묻기 복사</button>
      </div>
      <div class="btn-row" style="margin-top:6px">
        <button class="btn xs ghost" data-qa="ask-thread" data-q="${q.id}">🧵 수다글 요청 복사</button>
        <button class="btn xs ghost" data-qa="sponsor" data-q="${q.id}">${sp ? '🎁 협찬 해제' : '🎁 협찬 표시'}</button>
      </div>
    </details>${sp ? checklistHtml(q) : ''}`;
  }

  /* ── 스레드 수다글 초안 ── */
  function chatterDrafts(q) {
    const kw = q.kw || String(q.title || '').split(',')[0] || '이 글';
    const body = q.body || '';
    const facts = body.split('\n').map(t => t.trim())
      .filter(l => l.length >= 10 && l.length <= 58 && l.indexOf('|') < 0)
      .filter(l => !/^[0-9]+[.)]\s/.test(l) && !/^(Q|A)\s*[.)]/.test(l))
      .filter(l => /[0-9]/.test(l) && /(원|명|%|개|일|자|분|초|회|차|위|배|년|월|도|점)/.test(l))
      .slice(0, 2);
    const askBy = {
      info: '올해 챙기실 분 있나요?', fit: '이 조합 어떠세요?', food: '가보신 분 계세요?',
      cafe: '어느 자리가 좋으셨어요?', item: '써보신 분 계세요?', trip: '다녀오실 계획 있나요?'
    };
    const ask = askBy[q.type] || '어떻게 하고 계세요?';
    const hook = q.title ? String(q.title).replace(/^[^,]*,?\s*/, '').slice(0, 40) : kw + ' 정리';  
    const a = [
      '오늘 ' + kw + ' 정리해서 올렸어요.',
      facts[0] || (hook ? hook + ' 쪽을 먼저 봤어요.' : '한 번 정리해 두면 다음에 찾기 편하더라고요.'),
      facts[1] || '한 번 정리해 두면 다음에 찾기 편하더라고요.',
      '궁금한 거 있으면 댓글로 물어봐 주세요.'
    ].filter(Boolean).join('\n');
    const b = [
      kw + ', 저는 이번에 제대로 한 번 정리해 봤어요.',
      facts[0] || '숫자랑 조건부터 확인했어요.',
      ask
    ].join('\n');
    return { a, b };
  }
  function chatterAskPrompt(q) {
    return `"${q.title || q.kw || ''}" 글 발행했어. 스친들한테 올릴 스레드 수다글 써줘.\n` +
      '- 최근 @chanchive112 스레드에서 반응 좋았던 수다형·질문형 레퍼런스를 참고해서\n' +
      '- 4~6줄, 구어체, AI 티 안 나게(정리하면·마지막으로·이번 글에서는 금지)\n' +
      '- 숫자 한두 개는 넣고, 마지막 줄은 답하기 쉬운 질문으로\n' +
      '- 본문에 링크는 빼고 첫 댓글에 블로그 링크 틀만\n' +
      '수다형 / 질문형 2종으로 써줘.';
  }
  function openChatterSheet(q) {
    const d = chatterDrafts(q);
    openSheet('🧵 스친들과 이야기할 스레드 수다글', `
      <div class="done-hero"><div class="dh-t">${esc(q.title || q.kw || '')}</div><div class="dh-m">발행한 글 주제로 만든 수다글 초안이에요. 그대로 쓰거나 감자에게 다듬어 달라고 해요.</div></div>
      <div class="sec-label" style="margin-top:14px">수다형</div>
      <textarea class="textarea" id="chA" style="min-height:118px;font-size:13px" spellcheck="false">${esc(d.a)}</textarea>
      <div class="btn-row" style="margin-top:6px"><button class="btn point" data-chatact="copyA">수다형 복사</button></div>
      <div class="sec-label" style="margin-top:14px">질문형</div>
      <textarea class="textarea" id="chB" style="min-height:92px;font-size:13px" spellcheck="false">${esc(d.b)}</textarea>
      <div class="btn-row" style="margin-top:6px"><button class="btn soft" data-chatact="copyB">질문형 복사</button></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn ghost" data-chatact="ask" data-q="${q.id}">감자에게 최신 레퍼런스 포함 요청 복사</button></div>
      <p class="help">본문에는 링크를 빼고, 첫 댓글에 글 주소를 넣는 방식이에요.</p>`);
  }

  /* ── 보완 · 이유 묻기 · 수다글 요청 문구 ── */
  function queueAskText(q, kind) {
    const note = (document.querySelector('[data-qin="' + q.id + '"]') || {}).value || '';
    const memo = String(note).trim();
    const head = `"${q.title || q.kw || ''}" 원고`;
    if (kind === 'fix') {
      return head + '를 보완해 줄래?\n' + (memo ? '고칠 점: ' + memo + '\n' : '고칠 점: (위에 적은 내용)\n') +
        '지금 문장 호흡과 말투(~요 체 수다체)는 유지하고, 바뀐 부분만 짚어서 다시 써 줘.';
    }
    if (kind === 'why') {
      return head + '에서 ' + (memo ? '"' + memo + '" ' : '이 문장 ') + '부분이 왜 들어갔는지 설명해 줘.\n' +
        '어떤 기준(경험 기록·확인한 자료)으로 쓴 건지, 빼도 되는지, 다른 표현으로 바꾸면 어떤지까지 한 번에. ';
    }
    return head + ' 발행하고 스친들한테 올릴 스레드 수다글 써 줘. 최근 반응 좋았던 수다형·질문형 레퍼런스 참고해서 4~6줄, AI 티 안 나게, 마지막 줄은 답하기 쉬운 질문으로.';
  }

  /* ── 협찬 글 작성: 필수 가이드 + 황금키워드 요청 ── */
  function spDraftState() {
    return {
      on: !!($('#dSponsor') && $('#dSponsor').checked),
      kw: ($('#dSpKw') || {}).value ? $('#dSpKw').value.trim() : '',
      req: ($('#dSpReq') || {}).value ? $('#dSpReq').value.trim() : ''
    };
  }
  function renderSpBox() {
    const on = !!($('#dSponsor') && $('#dSponsor').checked);
    const box = $('#spBox');
    if (box) box.classList.toggle('hidden', !on);
    const chk = $('#dSpChk');
    if (chk && B) {
      const state = LS.get('dSpCheck', []);
      chk.innerHTML = B.checklist.map((t, i) => `<label class="chk"><input type="checkbox" data-dchk="${i}" ${state.indexOf(i) >= 0 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('');
    }
  }
  function goldPrompt() {
    const d = draftInput();
    const t = (D.templates[d.type] || D.templates.item).label;
    const memo = [d.info, d.good, d.bad].filter(Boolean).join('\n') || d.title || d.kw;
    const sp = d.sp;
    const guide = sp && sp.on
      ? [sp.kw ? '지정 키워드: ' + sp.kw : '', sp.req ? '필수 조건: ' + sp.req : ''].filter(Boolean).join('\n')
      : '';
    return `챈카이브(chan0_0u) 블로그 원고를 써 줘. 기록에 없는 사실은 지어내지 말고, 모르면 [확인 필요]로 남겨 줘.

[내용]
${memo || '(내용을 아직 안 적었어요 — 키워드만 보고 정리해 줘)'}
[주제] ${t}
${guide ? '[협찬 글]\n' + guide + '\n' : ''}
1) 이 내용으로 상위노출 되는 황금 키워드를 발굴해 줘 — 후보 3개를 월 검색량·발행량·경쟁강도 숫자로 비교하고 추천 1개와 이유.
2) 추천 키워드를 맨 앞에 넣어 30~35자 제목 3개 → 1개 확정.
3) 네이버 모바일 맞춤 원고: 1~2문장마다 줄바꿈, 소제목 3~5개(키워드 포함 15자 이내 명사형), 상단 목차 요약 없음, 공백 제외 1,500~2,500자.
4) 말투는 ~요 체 수다체 60~70% + 짧은 ~습니다 변주, 괄호 속마음 1~3개. AI 상투어 금지(결론부터 말하면/정리하면/이번 글에서는/마지막으로/많은 분들이 궁금해하시는).
5) 마무리에 담백한 한 줄 평 + A vs B 댓글 유도 질문, 맨 아래 #태그 한 줄.
${guide ? '6) 협찬 필수 조건을 본문에 자연스럽게 다 넣고, 마지막에 체크리스트 O/X로 정리.\n' : ''}
[출력] ① 추천 키워드와 이유 ② 확정 제목 ③ 원고(제목+본문+태그) ④ 복붙본 ⑤ 스레드 수다글 2종`;
  }

  /* ── New: 보완·이유·협찬·수다글 핸들러 ── */
  document.addEventListener('click', async e => {
    const c = e.target.closest('[data-chatact]');
    if (!c) return;
    const act = c.dataset.chatact;
    if (act === 'copyA') {
      const ok = await copyText(($('#chA') || {}).value || '');
      if (ok) toast('수다형을 복사했어요');
    } else if (act === 'copyB') {
      const ok = await copyText(($('#chB') || {}).value || '');
      if (ok) toast('질문형을 복사했어요');
    } else if (act === 'more') {
      const q = postById(c.dataset.q) || queueAll().find(x => x.id === c.dataset.q) || {};
      openChatterSheet(q);
    } else if (act === 'ask') {
      const q = postById(c.dataset.q) || queueAll().find(x => x.id === c.dataset.q) || {};
      const ok = await copyText(chatterAskPrompt(q));
      if (ok) toast('감자에게 요청할 문구를 복사했어요', 2400);
    }
  });
  document.addEventListener('change', e => {
    const chk = e.target.closest('[data-chk]');
    if (chk) {
      const id = chk.dataset.chk, i = Number(chk.value);
      const arr = spCheckState(id).slice();
      const at = arr.indexOf(i);
      if (chk.checked && at < 0) arr.push(i);
      if (!chk.checked && at >= 0) arr.splice(at, 1);
      saveSpCheck(id, arr);
      const sum = chk.closest('details') && chk.closest('details').querySelector('summary');
      if (sum && B) sum.textContent = '🎁 협찬 필수 체크리스트 ' + arr.length + '/' + B.checklist.length;
      return;
    }
    const dchk = e.target.closest('[data-dchk]');
    if (dchk) {
      const i = Number(dchk.dataset.dchk);
      const arr = LS.get('dSpCheck', []).slice();
      const at = arr.indexOf(i);
      if (dchk.checked && at < 0) arr.push(i);
      if (!dchk.checked && at >= 0) arr.splice(at, 1);
      LS.set('dSpCheck', arr);
    }
  });
  (function bindSponsorWrite() {
    const tg = $('#dSponsor');
    if (tg) tg.addEventListener('change', () => { renderSpBox(); });
    const gold = $('#btnAskGold');
    if (gold) gold.addEventListener('click', async () => {
      const d = draftInput();
      if (!d.kw && !d.info && !d.good && !d.bad && !d.title) {
        toast('내용이나 키워드를 먼저 적어 주세요');
        return;
      }
      const ok = await copyText(goldPrompt());
      if (ok) toast('황금키워드 발굴 요청을 복사했어요 · 감자에게 붙여넣기', 2600);
    });
  })();

  /* ── 대기열 ── */
  function queueOrder() {
    const all = queueOpen().map(q => q.id);
    const saved = LS.get('queueOrder', null);
    if (!saved || !saved.length) return all;
    const valid = saved.filter(id => all.indexOf(id) >= 0);
    all.forEach(id => { if (valid.indexOf(id) < 0) valid.push(id); });
    return valid;
  }
  function moveQueue(id, dir) {
    const order = queueOrder();
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    order.splice(i, 1); order.splice(j, 0, id);
    LS.set('queueOrder', order);
    renderQueue(); renderHome();
  }
  function copyQueue(id) {
    const q = queueAll().find(x => x.id === id); if (!q) return;
    const text = q.title + '\n\n' + q.body + (q.tags ? '\n\n' + q.tags : '');
    copyText(text).then(ok => ok && toast('제목·본문·태그 한 번에 복사했어요'));
  }
  function editQueue(id) {
    const q = queueAll().find(x => x.id === id); if (!q) return;
    $('#eTitle').value = q.title;
    $('#eBody').value = q.body + (q.tags ? '\n\n' + q.tags : '');
    $('#dKw').value = q.kw; $('#dType').value = q.type;
    updateTitleCount(); updateDiag(); saveCurrent(true);
    goTab('draft');
    toast('에디터로 불러왔어요');
  }
  function renderQueue() {
    const order = queueOrder();
    const el = $('#queueList'); if (!el) return;
    $('#queueCount').textContent = order.length + '편';
    el.innerHTML = order.map((id, i) => {
      const q = queueAll().find(x => x.id === id); if (!q) return '';
      const tagN = q.tags ? q.tags.split(/\s+/).filter(Boolean).length : 0;
      return `<div class="qitem">
        <div class="qorder">
          <button data-q="${q.id}" data-qa="up" ${i === 0 ? 'disabled' : ''}>▲</button>
          <button data-q="${q.id}" data-qa="down" ${i === order.length - 1 ? 'disabled' : ''}>▼</button>
        </div>
        <div class="qmain">
          <div class="qtitle">${i + 1}. ${esc(q.title)}</div>
          <div class="qmeta"><span>${esc(q.kw)}</span><span><b>${num(q.chars)}</b>자</span>${tagN ? `<span>태그 ${tagN}</span>` : ''}${isSponsorItem(q) ? '<span class="badge sp">🎁 협찬</span>' : ''}</div>
          <div class="qacts">
            <button class="btn xs" data-q="${q.id}" data-qa="copy">전체 복사</button>
            <button class="btn xs soft" data-q="${q.id}" data-qa="thread" ${q.thread ? '' : 'disabled'}>🧵 스레드</button>
            <button class="btn xs soft" data-q="${q.id}" data-qa="clip" ${q.clip ? '' : 'disabled'}>🎬 대본</button>
            <button class="btn xs ghost" data-q="${q.id}" data-qa="edit">에디터로</button>
            <button class="btn xs done" data-q="${q.id}" data-qa="publish">✅ 발행 완료</button>
          </div>
          ${queueMoreHtml(q)}
        </div>
      </div>`;
    }).join('') || '<div class="help">대기 원고가 없어요</div>';
    renderDone();
  }

  /* ── 발행 완료 이력 화면 ── */
  function renderDone() {
    const list = seedDone();
    const cnt = $('#doneCount');
    if (cnt) cnt.textContent = list.length + '편';
    const el = $('#doneList'); if (!el) return;
    el.innerHTML = list.length ? list.map(x => `
      <div class="qitem">
        <div class="qmain">
          <div class="qtitle">✅ ${esc(x.title)}</div>
          <div class="qmeta">
            <span>${esc(x.date || '')}</span><span>${esc(x.kw || '')}</span>${isSponsorItem(x) ? '<span class="badge sp">🎁 협찬</span>' : ''}
            ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener" style="color:var(--blue);font-weight:800">글 열기 ↗</a>` : ''}
          </div>
          <div class="qacts">
            <button class="btn xs soft" data-doneact="thread" data-q="${x.id}" ${x.thread ? '' : 'disabled'}>🧵 스레드</button>
            <button class="btn xs soft" data-doneact="chatter" data-q="${x.id}">🧵 수다글</button>
            <button class="btn xs soft" data-doneact="clip" data-q="${x.id}" ${x.clip ? '' : 'disabled'}>🎬 대본</button>
            <button class="btn xs ghost" data-doneact="restore" data-q="${x.id}">대기열로</button>
          </div>
        </div>
      </div>`).join('') : '<div class="help">아직 없어요. 대기열에서 ✅ 발행 완료를 누르면 여기에 쌓여요.</div>';
  }

  /* ── ✅ 발행 완료 처리 ── */
  let lastDone = null;
  function confirmPublish(q) {
    const d = dayInfo();
    const next = d.published ? d.streak : d.streak + 1;
    openSheet('✅ 발행 완료', `
      <div class="done-hero">
        <div class="dh-t">${esc(q.title)}</div>
        <div class="dh-m">대기열에서 빼고 <b>1일 1블로그 D+${next}</b>${d.published ? ' (오늘은 이미 체크됨)' : ''}로 넘길까요?</div>
      </div>
      <div class="btn-row" style="margin-top:14px">
        <button class="btn point" data-doneact="confirm" data-q="${q.id}">✅ 발행 완료</button>
        <button class="btn ghost" data-doneact="cancel" data-q="${q.id}" style="flex:0 0 88px">취소</button>
      </div>
      <p class="help">누르면 대기열에서 바로 빠지고, 이 브라우저에 발행 이력으로 남아요.</p>`);
  }

  function markPublished(q) {
    const today = dstr(new Date());
    const list = seedDone().slice();
    let added = false;
    if (!list.some(x => x.id === q.id)) {
      list.unshift({
        id: q.id, title: q.title, kw: q.kw, date: today, url: '',
        thread: q.thread || '', comment: q.comment || '', clip: q.clip || null
      });
      LS.set('doneLog', list); added = true;
    }
    const pl = publishList().slice();
    const hadToday = pl.indexOf(today) >= 0;
    if (!hadToday) { pl.push(today); LS.set('publishLog', pl); }
    const order = LS.get('queueOrder', null);
    if (Array.isArray(order)) LS.set('queueOrder', order.filter(id => id !== q.id));
    lastDone = { id: q.id, added: added, hadToday: hadToday };
    renderQueue(); renderHome(); renderRoutine(); renderDayBadge();
    openPublishDoneSheet(q);
  }

  /* 발행 완료 시트용 스레드 글 1개 — 이미 써 둔 본문이 있으면 그걸, 없으면 소재로 바로 생성 */
  function threadOnce(q) {
    if (q && q.thread) return q.thread;
    return chatterDrafts(q || {}).a;
  }

  function openPublishDoneSheet(q) {
    const d = dayInfo();
    openSheet('✅ 발행 완료!', `
      <div class="done-hero">
        <div class="dh-t">${esc(q.title)}</div>
        <div class="dh-m">대기열에서 뺐어요 · 1일 1블로그 <b>D+${d.streak}</b> · 남은 대기 ${queueOpen().length}편</div>
      </div>
      <div class="sec-label" style="margin-top:16px">스레드 글</div>
      <textarea class="textarea" id="chA" style="min-height:170px;font-size:13px" spellcheck="false">${esc(threadOnce(q))}</textarea>
      <div class="btn-row" style="margin-top:6px">
        <button class="btn point" data-doneact="copyThread" data-q="${q.id}">복사</button>
        ${q.clip ? `<button class="btn ghost" data-doneact="clip" data-q="${q.id}" style="flex:0 0 108px">🎬 클립 대본</button>` : ''}
      </div>
      <p class="help">본문에는 링크를 빼고, 첫 댓글에 글 주소를 넣는 방식이에요.</p>
      <div class="field" style="margin-top:14px"><label>발행한 글 주소 (선택)</label>
        <div class="inline">
          <input class="input" id="doneUrl" placeholder="https://m.blog.naver.com/chan0_0u/..." value="${esc(q.url || '')}">
          <button class="btn soft" data-doneact="saveUrl" data-q="${q.id}" style="flex:0 0 62px">저장</button>
        </div>
      </div>
      <button class="btn ghost block" data-doneact="undo" data-q="${q.id}" style="margin-top:10px">되돌리기 (대기열로)</button>`);
  }

  function restoreToQueue(id) {
    LS.set('doneLog', seedDone().filter(x => x.id !== id));
    renderQueue(); renderHome(); renderDayBadge();
    toast('대기열로 되돌렸어요');
  }

  /* ── 스레드 글 · 클립 대본 ── */
  function firstComment(q) {
    const lead = q.comment ? q.comment + '\n' : '';
    return lead + q.title + '\n' + (q.url || D.blogUrl);
  }
  function openThread(q) {
    openSheet('🧵 스레드 · ' + q.kw, `
      <div class="field"><label>본문 <span style="color:var(--ink-3);font-weight:600">${(q.thread || '').split('\n').length}줄</span></label>
        <textarea class="textarea" id="thBody" style="min-height:170px;font-size:13px" spellcheck="false">${esc(q.thread || '')}</textarea>
      </div>
      <div class="field"><label>첫 댓글 틀 <span style="color:var(--ink-3);font-weight:600">발행 후 글 주소로 바꿔 주세요</span></label>
        <textarea class="textarea" id="thComment" style="min-height:92px;font-size:13px" spellcheck="false">${esc(firstComment(q))}</textarea>
      </div>
      <div class="btn-row">
        <button class="btn point" data-thcopy="body" data-q="${q.id}">본문 복사</button>
        <button class="btn ghost" data-thcopy="both" data-q="${q.id}">본문+첫 댓글</button>
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn soft" data-thcopy="comment" data-q="${q.id}">첫 댓글만 복사</button>
      </div>
      <p class="help">본문엔 링크를 빼고, 링크는 첫 댓글에 넣는 방식이에요.</p>`);
  }
  function openClipScript(q) {
    const k = q.clip;
    if (!k) { toast('이 글에는 아직 대본이 없어요'); return; }
    openSheet('🎬 클립 대본 · ' + q.kw, `
      <div class="split-row" style="margin-top:0">
        <span class="pill-note">9:16</span><span class="pill-note">${k.sec}초</span><span class="pill-note">${k.cuts.length}컷</span>
      </div>
      <div class="script" style="margin-top:12px">
        ${k.cuts.map(c => `<div class="cut"><span class="t">${esc(c[0])}초</span><span class="s">${esc(c[1])}</span></div>`).join('')}
      </div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn point" data-clipcopy="1" data-q="${q.id}">대본 복사</button>
        <button class="btn ghost" data-clipto="1" data-q="${q.id}">클립 제작기로 →</button>
      </div>
      <p class="help">클립 제작기로 넘기면 컷 자막이 한 줄씩 들어가요. 사진을 고르고 컷 길이를 3초로 두면 15초, 4초면 20초가 돼요.</p>`);
  }
  function clipScriptText(q) {
    if (!q.clip) return '';
    return q.clip.cuts.map(c => c[0] + '초 · ' + c[1]).join('\n');
  }
  function queueToClip(q) {
    if (!q.clip) { toast('대본이 없어요'); return; }
    const caps = $('#photoCaptions');
    if (caps) caps.value = q.clip.cuts.map(c => c[1]).join('\n');
    closeSheet();
    goTab('clip');
    toast('클립 탭으로 넘겼어요 · 사진 고르고 생성만 누르면 돼요', 2600);
  }

  /* ── 월간 성적표 ── */
  const EARN_DEFAULT = {
    months: [
      { m: '7월', v: 442 }, { m: '8월', v: 2442 }, { m: '9월', v: 3999 },
      { m: '10월', v: 1355 }, { m: '11월', v: 5900 }, { m: '12월', v: 0 }
    ],
    etc: 9700
  };
  function earnState() {
    const s = LS.get('earnings', null);
    if (s && Array.isArray(s.months) && s.months.length) return s;
    return JSON.parse(JSON.stringify(EARN_DEFAULT));
  }
  function renderMonthCard() {
    const el = $('#monthCard'); if (!el) return;
    const st = earnState();
    const months = st.months;
    let latest = months[0], latestIdx = 0;
    months.forEach((x, i) => { if (Number(x.v) > 0) { latest = x; latestIdx = i; } });
    const ads = Number(latest.v) || 0;
    const won = sponsorState().filter(x => DL.isWon(x.st));
    const sp = DL.monthStats().total;
    const cms = DL.clipMonth();
    const clip = cms.total;
    const etc = Number(st.etc) || 0;
    const total = ads + sp + clip + etc;
    const maxV = Math.max.apply(null, months.map(x => Number(x.v) || 0).concat([1]));
    const bars = months.map((x, i) => {
      const v = Number(x.v) || 0;
      const h = v ? Math.max(6, Math.round(v / maxV * 44)) : 2;
      return `<div class="mcol${i === latestIdx ? ' now' : ''}"><span class="vl">${v ? num(v) : '–'}</span><span class="bar" style="height:${h}px"></span><span class="lb">${esc(x.m)}</span></div>`;
    }).join('');
    const dt = new Date();
    const firsts = allPosts().filter(p => rankSeries(p).cur.blog === 1).length;
    const monthInputs = idx => idx.map(i => {
      const x = months[i]; if (!x) return '';
      return `<div class="field" style="margin-bottom:0"><label>${esc(x.m)}</label><input class="input" data-earn="${i}" type="number" inputmode="numeric" value="${Number(x.v) || ''}" placeholder="0"></div>`;
    }).join('');
    el.innerHTML = `
      <div class="card-h"><h3>월간 성적표</h3><span class="hint">${dt.getFullYear()}년 ${dt.getMonth() + 1}월</span></div>
      <div class="sp-total"><div class="num">${num(total)}</div><div class="unit">원 · 이번 달 수익+절약</div></div>
      <div class="earn-grid">
        <div class="earn"><div class="k">애드포스트</div><div class="v">${num(ads)}</div><div class="s">${esc(latest.m)} 정산</div></div>
        <div class="earn"><div class="k">협찬</div><div class="v">${num(sp)}</div><div class="s">이번 달 받은 ${DL.monthStats().count}건</div></div>
        <div class="earn clip"><div class="k">네이버 클립</div><div class="v">${num(clip)}</div><div class="s">이번 달 ${cms.count}건</div></div>
        <div class="earn"><div class="k">설문·기타</div><div class="v">${num(etc)}</div><div class="s">기프티콘 등</div></div>
      </div>
      <div class="mchart">${bars}</div>
      <div class="mini-note">애드포스트는 정산된 달만 넣으면 최근 값으로 잡혀요 · 협찬은 업체 단위 금액(제품·서비스 포함)이라 현금 수입과는 달라요 · 네이버 클립은 클립 수익 칸의 이번 달 합계를 그대로 써요 · 순위 1위 ${firsts}건</div>
      <details class="sub-details">
        <summary>금액 수정 (원)</summary>
        <div class="row-3" style="margin-top:10px">${monthInputs([0, 1, 2])}</div>
        <div class="row-3" style="margin-top:8px">${monthInputs([3, 4, 5])}</div>
        <div class="field" style="margin-top:12px"><label>설문·기타 이번 달</label><input class="input" id="earnEtc" type="number" inputmode="numeric" value="${etc}" placeholder="9700"></div>
        <button class="btn block" id="btnSaveEarn">저장</button>
        <p class="help">협찬 금액은 협찬 탭의 예약 완료·후기 합계를 그대로 써요.</p>
      </details>`;
  }
  function saveEarn() {
    const st = earnState();
    $$('#monthCard [data-earn]').forEach(inp => {
      const i = Number(inp.dataset.earn);
      if (st.months[i]) st.months[i].v = Number(inp.value) || 0;
    });
    const e = $('#earnEtc'); if (e) st.etc = Number(e.value) || 0;
    LS.set('earnings', st);
    renderMonthCard(); renderHome();
    toast('금액을 저장했어요');
  }

  /* ── 감자 프롬프트 빌더 ── */
  function gamzaInput() {
    return {
      kw: ($('#gzKw') || {}).value ? $('#gzKw').value.trim() : '',
      type: ($('#gzType') || {}).value || 'food',
      photos: ($('#gzPhotos') || {}).value ? $('#gzPhotos').value.trim() : '',
      visit: ($('#gzVisit') || {}).value || 'visit',
      memo: ($('#gzMemo') || {}).value ? $('#gzMemo').value.trim() : '',
      table: ($('#gzTable') || {}).value || 'auto'
    };
  }
  function buildGamzaPrompt(g) {
    const tpl = D.templates[g.type] || D.templates.item;
    const kw = g.kw || '[키워드]';
    const photos = g.photos ? g.photos + '장' : '사진 장수는 정해지면 넣어 주세요';
    const tableLine = g.table === 'yes' ? '모바일에서 잘 보이는 3열 비교표를 꼭 넣어 주세요.'
      : g.table === 'no' ? '표 없이 문단으로만 정리해 주세요.'
      : '비교할 항목이 있으면 모바일 3열 비교표로, 없으면 넣지 마세요.';
    const visitLine = g.visit === 'info'
      ? '안 가본 곳이에요. 다녀온 것처럼 쓰지 말고 업소 정보·동선 정리형으로 써 주세요.'
      : '직접 다녀온 곳이에요. 사진과 메모에 있는 것만 사실로 쓰세요.';
    return [
      '챈카이브 블로그 원고를 아래 조건으로 써 주세요.',
      '',
      '[키워드] ' + kw,
      '[주제] ' + tpl.label,
      '[소제목 뼈대] ' + tpl.sections.join(' / '),
      '[사진] ' + photos + ' — 자리마다 [사진1], [사진2]처럼 번호만 표시하고 설명 문구는 넣지 마세요.',
      '[비교표] ' + tableLine,
      '[방문 여부] ' + visitLine,
      '',
      '[내 메모 — 이 내용만 사실로 씁니다]',
      g.memo || '(메모 없음 · 기록에 없는 사실은 쓰지 말고 [확인 필요]로 남겨 주세요)',
      '',
      '[제목]',
      '- 메인 키워드를 맨 앞에, 30~35자. 가격은 제목에서 빼 주세요.',
      '',
      '[말투]',
      '- ~요 체 수다체 60~70%, 나머지는 짧은 ~습니다/~다 변주.',
      '- 괄호 속마음 1~3개. 예: (칼로리는 우리 보지 말아요..)',
      '- 소제목 3~5개, 키워드 포함 15자 이내 명사형. 상단 목차 요약은 넣지 마세요.',
      '',
      '[구성]',
      '- 첫 3~4줄에 계기와 핵심 결론.',
      '- 1~2문장마다 줄바꿈. 주소·영업시간·가격은 📍 / 🕒 / 💰 한 줄씩.',
      '- 마무리에 담백한 한 줄 평 + A vs B 질문.',
      '',
      '[금지]',
      '- AI 상투어: 결론부터 말하면 / 정리하면 / 이번 글에서는 / 마지막으로 / 많은 분들이 궁금해하시는 / ~할 이유는 충분 / 완벽한 / 필수템 / 압도적.',
      '- 사실 지어내기. 모르는 가격·영업시간·스펙은 [확인 필요].',
      '- 병원·근무지·실명·연락처·집 주소·계좌 같은 개인정보.',
      '- 이미지 안내 문구([사진], 대표이미지), 마크다운 인용구.',
      '',
      '[분량] 공백 제외 1,500~2,500자. 메인 키워드 4~6회.',
      '',
      '[출력]',
      '① 제목 + 본문 + 맨 아래 # 태그 한 줄(공백 구분, 태그 안 띄어쓰기 금지)',
      '② 모바일 복붙본 (위 줄바꿈 그대로, 태그는 맨 아래 한 줄)',
      '③ 스레드 글: 5~7줄 구어체 본문 + 첫 댓글에 블로그 링크 틀',
      '④ 15~20초 클립 대본: 5컷, 컷마다 한 줄 자막',
      '⑤ 공백 제외 글자수와 키워드 반복 횟수'
    ].join('\n');
  }

  /* ── 협찬 (자세한 추가·상태 변경은 홈 🎁 협찬에서) ── */
  function sponsorState() {
    return DL.list().map(x => Object.assign({}, x, { st: DL.statusOf(x) }));
  }
  let spFilter = 'book';
  function renderSponsor() {
    const g = spSplit();
    const ms = DL.monthStats();
    $('#sponsorSummary').innerHTML = `
      <div class="card-h"><h3>이번 달 협찬</h3><span class="hint">체험일 기준</span></div>
      <div class="sp-total"><div class="num">${num(ms.total)}</div><div class="unit">원</div></div>
      <div class="mini-note">예약 중 ${g.book.length}건 · 다녀온(후기) ${g.review.length}건 · 금액은 체험일이 이번 달인 건만 합산해요</div>
      ${monthlyBlock()}
      ${clipBlock()}
      <button class="btn soft block" style="margin-top:10px" data-goto-home="money">홈에서 협찬 추가 · 상태 바꾸기</button>`;
    const row = x => {
      const st = x.st;
      return `<div class="sp-row">
        <div class="sp-main">
          <div class="sp-name">${esc(x.n)}</div>
          <div class="sp-meta">${esc(x.ch || '')} · ${esc(spDateLine(x, st) || x.note || '')}</div>
        </div>
        <div class="sp-amt">${Number(x.amt) ? num(x.amt) + '원' : '금액 미정'}</div>
        <button class="sp-st" data-spst="${esc(x.id)}" aria-label="${esc(x.n)} 상태 바꾸기">${spBadge(st, x)}<i aria-hidden="true">▾</i></button>
      </div>`;
    };
    const sec = (t, list) => list.length ? `<div class="sp-sub">${t} <b>${list.length}</b></div>${list.map(row).join('')}` : '';
    const bookHtml = sec('💌 발표 대기', g.wait) + sec('📅 예약 전', g.before) + sec('📅 예약 완료', g.booked);
    const reviewHtml = sec('🎁 방문 완료', g.visited) + sec('✅ 후기 완료', g.done);
    $('#sponsorList').innerHTML = spFilter === 'review'
      ? (reviewHtml || '<div class="help">아직 다녀온 협찬이 없어요</div>')
      : spFilter === 'all' ? (bookHtml + reviewHtml)
      : (bookHtml || '<div class="help">예약 중인 협찬이 없어요</div>');
  }

  /* ── 벤치마크 ── */
  function renderBench() {
    const b = D.benchmark;
    $('#benchVersion').textContent = b.version + ' 기준';
    $('#benchList').innerHTML = b.patterns.map(x => `
      <div class="bench"><h4>${esc(x.h)}</h4><p>${esc(x.d)}</p><em>${esc(x.e)}</em></div>`).join('');
    $('#benchCases').innerHTML = b.cases.map(x => `
      <div class="bench-case">
        <span class="tag ${x.tag === '분석' ? 'an' : ''}">${esc(x.tag)}</span>
        <div><b>${esc(x.h)}</b><span>${esc(x.d)}</span></div>
      </div>`).join('');
  }

  const GZ_FIELDS = ['#gzKw', '#gzType', '#gzPhotos', '#gzVisit', '#gzMemo', '#gzTable'];
  function gzRefresh() {
    const out = $('#gzOut');
    if (out && !out.classList.contains('hidden')) out.value = buildGamzaPrompt(gamzaInput());
    renderGzOneLine();
  }
  function renderGzOneLine() {
    const el = $('#gzOneLine');
    if (!el) return;
    const kw = clean(($('#gzKw') || {}).value || '');
    el.value = kw ? oneLineAsk(kw, '') : '';
  }
  const gzOneLineBtn = $('#btnGzOneLine');
  if (gzOneLineBtn) gzOneLineBtn.addEventListener('click', async () => {
    const g = gamzaInput();
    if (!g.kw) { toast('키워드를 먼저 넣어 주세요'); $('#gzKw').focus(); return; }
    const line = oneLineAsk(g.kw, '');
    if ($('#gzOneLine')) $('#gzOneLine').value = line;
    const ok = await copyText(line);
    if (ok) toast('한 줄 요청을 복사했어요 · 감자에게 그대로 붙여넣기', 2400);
  });
  GZ_FIELDS.forEach(s => { const el = $(s); if (el) el.addEventListener('input', gzRefresh); });
  $('#btnGzPreview').addEventListener('click', () => {
    const out = $('#gzOut'); if (!out) return;
    const open = out.classList.toggle('hidden');
    if (!open) { out.value = buildGamzaPrompt(gamzaInput()); out.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });
  $('#btnGzCopy').addEventListener('click', async () => {
    const g = gamzaInput();
    if (!g.kw) { toast('키워드를 먼저 넣어 주세요'); $('#gzKw').focus(); return; }
    const ok = await copyText(buildGamzaPrompt(g));
    if (ok) toast('프롬프트를 복사했어요 · 감자에게 붙여넣기', 2400);
  });

  /* ══════════ 초기화 ══════════ */
  function init() {
    renderKeywords(); renderRefs(); renderDropped(); buildDatalist();
    loadCurrent(); updateTitleCount(); updateTitleIdeas(); updateDiag(); renderOneLine(); renderGzOneLine();
    renderIndex(); renderRoutine(); renderDayBadge(); renderSpBox();
    renderHome(); renderKwToday(); renderQueue(); renderSponsor(); renderBench(); renderMonthCard();
    setWriteView('draft'); setGrowthView('sponsor');
    if (LS.get('lock', null)) { $('#lockScreen').classList.add('on'); renderPin(); }
    if (window.CS_CLIP) window.CS_CLIP.init();
    const c = LS.get('current', null);
    if (c && c.body) $('#eBody').value = c.body;
    updateDiag();
    bindHomeEvents();
  }

  function bindHomeEvents() {
    document.addEventListener('click', e => {
      const goto = e.target.closest('[data-goto]');
      if (goto) { goTab(goto.dataset.goto); return; }
      if (e.target.closest('#btnPublishToday')) { togglePublish(); return; }
      if (e.target.closest('#btnSaveEarn')) { saveEarn(); return; }
      const tk = e.target.closest('[data-tk]');
      if (tk) {
        const k = kwTodayPick();
        if (tk.dataset.tk === 'copy') { copyText((k.titles || [])[0] || k.k).then(ok => ok && toast('제목을 복사했어요')); }
        else if (tk.dataset.tk === 'next') { kwCycle(); }
        else { $('#dKw').value = k.k; $('#dType').value = pickType(k.k, k.cat); $('#dTitle').value = (k.titles || [])[0] || ''; updateTitleCount(); goTab('draft'); toast('원고 탭으로 키워드를 넘겼어요'); }
        return;
      }
      const thc = e.target.closest('[data-thcopy]');
      if (thc) {
        const mode = thc.dataset.thcopy;
        const body = ($('#thBody') || {}).value || '';
        const cmt = ($('#thComment') || {}).value || '';
        const text = mode === 'body' ? body : mode === 'comment' ? cmt : (body + '\n\n' + cmt);
        copyText(text.trim()).then(ok => ok && toast(mode === 'both' ? '본문+첫 댓글을 복사했어요' : mode === 'comment' ? '첫 댓글을 복사했어요' : '스레드 본문을 복사했어요'));
        return;
      }
      const ccp = e.target.closest('[data-clipcopy]');
      if (ccp) {
        const item = queueAll().find(x => x.id === ccp.dataset.q) || postById(ccp.dataset.q);
        if (item) copyText(clipScriptText(item)).then(ok => ok && toast('클립 대본을 복사했어요'));
        return;
      }
      const cto = e.target.closest('[data-clipto]');
      if (cto) {
        const item = queueAll().find(x => x.id === cto.dataset.q) || postById(cto.dataset.q);
        if (item) queueToClip(item);
        return;
      }
      const da = e.target.closest('[data-doneact]');
      if (da) {
        const act = da.dataset.doneact, id = da.dataset.q;
        if (act === 'cancel') { closeSheet(); return; }
        if (act === 'confirm') { const item = queueAll().find(x => x.id === id); if (item) markPublished(item); return; }
        if (act === 'undo') {
          const hadToday = lastDone && lastDone.id === id ? lastDone.hadToday : null;
          LS.set('doneLog', seedDone().filter(x => x.id !== id));
          if (hadToday === false) LS.set('publishLog', publishList().filter(k => k !== dstr(new Date())));
          closeSheet();
          renderQueue(); renderHome(); renderRoutine(); renderDayBadge();
          toast('대기열로 되돌렸어요');
          return;
        }
        if (act === 'restore') { closeSheet(); restoreToQueue(id); return; }
        if (act === 'saveUrl') {
          const v = ($('#doneUrl') || {}).value ? $('#doneUrl').value.trim() : '';
          LS.set('doneLog', seedDone().map(x => x.id === id ? Object.assign({}, x, { url: v }) : x));
          renderDone();
          toast(v ? '글 주소를 발행 이력에 저장했어요' : '주소를 지웠어요');
          return;
        }
        const p = postById(id);
        if (act === 'copyThread') {
          const ta = $('#chA');
          const text = ta && ta.value ? ta.value : threadOnce(p || queueAll().find(x => x.id === id) || {});
          copyText(text).then(ok => ok && toast('스레드 글을 복사했어요', 2200));
          return;
        }
        if (act === 'thread') {
          if (!p) { toast('스레드 문구를 찾지 못했어요'); return; }
          const text = [p.thread || '', firstComment(p)].filter(Boolean).join('\n\n');
          copyText(text).then(ok => ok && toast('스레드 본문+첫 댓글을 복사했어요', 2400));
          return;
        }
        if (act === 'clip') { if (p && p.clip) openClipScript(p); return; }
        if (act === 'chatter') { openChatterSheet(postById(id) || {}); return; }
        return;
      }
      const q = e.target.closest('[data-q]');
      if (q) {
        const a = q.dataset.qa;
        if (a === 'copy') copyQueue(q.dataset.q);
        else if (a === 'edit') editQueue(q.dataset.q);
        else if (a === 'up') moveQueue(q.dataset.q, -1);
        else if (a === 'down') moveQueue(q.dataset.q, 1);
        else if (a === 'thread') { const item = queueAll().find(x => x.id === q.dataset.q); if (item) openThread(item); }
        else if (a === 'clip') { const item = queueAll().find(x => x.id === q.dataset.q); if (item) openClipScript(item); }
        else if (a === 'publish') { const item = queueAll().find(x => x.id === q.dataset.q); if (item) confirmPublish(item); }
        else if (a === 'sponsor') toggleSponsorQueue(q.dataset.q);
        else if (a === 'ask-fix' || a === 'ask-why' || a === 'ask-thread') {
          const item = queueAll().find(x => x.id === q.dataset.q);
          if (!item) return;
          const kind = a === 'ask-fix' ? 'fix' : a === 'ask-why' ? 'why' : 'thread';
          copyText(queueAskText(item, kind)).then(ok => ok && toast(kind === 'fix' ? '보완 요청 문구를 복사했어요' : kind === 'why' ? '이유 묻는 문구를 복사했어요' : '수다글 요청 문구를 복사했어요', 2400));
        }
        return;
      }
      const spst = e.target.closest('[data-setst]');
      if (spst) { setSponsorStatus(spst.dataset.setst, spst.dataset.to); return; }
      const spb = e.target.closest('[data-spst]');
      if (spb) { openStatusSheet(spb.dataset.spst); return; }
      const spc = e.target.closest('[data-spid]');
      if (spc) { openStatusSheet(spc.dataset.spid); return; }
      const gh = e.target.closest('[data-goto-home]');
      if (gh) { closeSheet(); goTab('home'); setHomePanel(gh.dataset.gotoHome); return; }
      if (e.target.closest('#btnAddUpload')) { addUpload(); return; }
      if (e.target.closest('#homeSaveToday')) {
        const v = parseInt(($('#homeTodayVisitors') || {}).value, 10);
        if (isNaN(v) || v < 0) { toast('숫자로 넣어 주세요'); return; }
        LS.set('todayVisitors', v); renderHomeWeek(); renderHome(); renderChart(); toast('오늘 방문자 저장');
        return;
      }
      const del = e.target.closest('[data-delup]');
      if (del) {
        DL.delUpload(del.dataset.delup);
        renderUploadBox(); renderHomeCalendar(); renderHomeWeek(); renderDayBadge(); renderHome();
        toast('지웠어요');
        return;
      }
      const mon = e.target.closest('[data-money-sponsor]');
      if (mon) { closeSheet(); goTab('sponsor'); return; }
      const cdel = e.target.closest('[data-clipdel]');
      if (cdel) { removeClip(cdel.dataset.clipdel); return; }
      const cadd = e.target.closest('[data-clipadd]');
      if (cadd) { addClipFrom(cadd); return; }
      const cedit = e.target.closest('[data-clipedit]');
      if (cedit) { openClipEdit(cedit.dataset.clipedit); return; }
      const csave = e.target.closest('[data-clipsave]');
      if (csave) { saveClipEdit(csave.dataset.clipsave); return; }
      const cclose = e.target.closest('[data-clipclose]');
      if (cclose) { closeSheet(); return; }
      const cmoney = e.target.closest('[data-clipmoney]');
      if (cmoney) { openClipMoneySheet(); return; }
      const cgo = e.target.closest('[data-clipsponsor]');
      if (cgo) { closeSheet(); goTab('sponsor'); return; }
      const mmoney = e.target.closest('[data-money]');
      if (mmoney) { openMoneySheet(); return; }
      if (e.target.closest('#btnAddSponsor')) { addSponsor(); return; }
    });
    const spFilterEl = $('#spFilter');
    if (spFilterEl) spFilterEl.addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      spFilter = b.dataset.st;
      $$('#spFilter .chip').forEach(c => c.classList.toggle('on', c === b));
      renderSponsor();
    });
    $('#btnCopyAll').addEventListener('click', async () => {
      const title = $('#eTitle').value.trim();
      const body = $('#eBody').value.trim();
      if (!title && !body) { toast('원고가 비어 있어요'); return; }
      const ok = await copyText([title, '', body].filter((x, i) => i > 0 || x).join('\n'));
      if (ok) toast('제목·본문·태그를 한 번에 복사했어요');
    });
  }
  init();
  window.CS_APP = { analyze, draftInput, goTab, setWriteView, setGrowthView, toast, LS, goldPrompt, chatterDrafts, chatterAskPrompt, queueAskText, isSponsorItem, get genCache() { return genCache; } };
})();
