/* card-studio — app.js
   카드 상태, 편집 UI, PNG 내보내기(공유 시트 → 길게 눌러 저장 뷰어). */
(function () {
  'use strict';

  var R = window.CardStudioRender;
  var STORE = 'cardStudio.v1';
  var W = R.W, H = R.H;

  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function pad(n) { return ('0' + n).slice(-2); }
  function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  }

  var preview = $('#preview');
  var pctx = preview.getContext('2d');

  /* ───────── 초기 카드 ───────── */

  function blankCard(tpl) {
    return {
      id: uid(), template: tpl || 'note', eyebrow: '', title: '', body: '',
      num: '', unit: '', table: [], doodle: 'house', photo: null,
      font: 'auto', colorTitle: null, colorBody: null, colorPoint: null, bg: 'auto', bgColor: '#F6F1E6'
    };
  }

  function seedState() {
    return {
      brand: '99년생 부부의 내집일지',
      date: todayStr(),
      bulk: false,
      cards: [
        {
          id: uid(), template: 'note', doodle: 'house',
          eyebrow: '내집일지 · 고정비',
          title: '매달 새는 돈은\n작은 구독에서 나온다',
          body: '안 쓰는 구독 하나만 정리해도 1년에 이만큼이 남는다.',
          num: '36만', unit: '원 / 1년',
          table: [],
          photo: null
        },
        {
          id: uid(), template: 'magazine', doodle: 'none',
          eyebrow: 'COLUMN',
          title: '적금보다 먼저\n정리해야 할 것',
          body: '저축은 남은 돈으로 하는 게 아니다.\n고정비를 먼저 손보면 같은 월급에서\n남는 금액이 달라진다.',
          num: '', unit: '',
          table: [{ k: '월 저축', v: '80만 원' }, { k: '월 고정비', v: '54만 원' }],
          photo: null
        },
        {
          id: uid(), template: 'fintech', doodle: 'none',
          eyebrow: '12월 고정지출',
          title: '지난달보다 3만 원 줄었다',
          body: '구독 두 개를 정리하고 요금제를 바꾼 결과.\n다음 달 목표는 50만 원.',
          num: '54', unit: '만 원',
          table: [{ k: '주거 · 관리비', v: '18만' }, { k: '통신 · 구독', v: '7만' }, { k: '보험 · 교통', v: '29만' }],
          photo: null
        },
        {
          id: uid(), template: 'photo', doodle: 'none',
          eyebrow: 'WEEKEND',
          title: '온수역 골목,\n겨울 저녁 산책',
          body: '붕어빵 집 앞에서 잠깐 멈추는 시간.',
          num: '', unit: '', table: [], photo: null
        }
      ]
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.cards || !s.cards.length) return null;
      return s;
    } catch (e) { return null; }
  }

  var state = loadState() || seedState();
  var idx = 0;
  var imgs = {};
  var tab = 'content';
  var busy = false;

  /* ───────── 저장 ───────── */

  var saveTimer = null;
  var quotaWarned = false;
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(STORE, JSON.stringify(state)); }
      catch (e) {
        if (!quotaWarned) {
          quotaWarned = true;
          toast('사진이 커서 자동 저장이 안 됐어요. 사진을 빼거나 줄여 주세요.');
        }
      }
    }, 380);
  }

  /* ───────── 폰트 ───────── */

  function textOf(card) {
    var t = state.brand + '0123456789.,%/·— ' + state.date;
    if (card) {
      t += ' ' + (card.eyebrow || '') + ' ' + (card.title || '') + ' ' + (card.body || '') + ' ' + (card.num || '') + ' ' + (card.unit || '');
      (card.table || []).forEach(function (r) { t += ' ' + (r.k || '') + ' ' + (r.v || ''); });
    }
    return t;
  }

  /* 카드에 쓰인 폰트를 실제로 받아 온 뒤에 그린다(바꾼 글씨체가 캔버스에 바로 반영되도록) */
  function ensureFonts(card) {
    var target = card || state.cards[idx];
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var text = textOf(target);
    var jobs = R.fontSpecs(target).map(function (s) {
      try { return document.fonts.load(s.spec, text); } catch (e) { return Promise.resolve(); }
    });
    return Promise.all(jobs).catch(function () { });
  }

  /* ───────── 이미지 ───────── */

  function loadImg(card) {
    if (!card || !card.photo) return Promise.resolve(null);
    if (imgs[card.id]) return Promise.resolve(imgs[card.id]);
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { imgs[card.id] = im; res(im); };
      im.onerror = function () { res(null); };
      im.src = card.photo;
    });
  }

  function compressImage(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var max = 1400;
          var k = Math.min(1, max / Math.max(im.width, im.height));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * k));
          c.height = Math.max(1, Math.round(im.height * k));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.85));
        };
        im.onerror = function () { rej(new Error('사진을 읽지 못했어요')); };
        im.src = fr.result;
      };
      fr.onerror = function () { rej(new Error('사진을 읽지 못했어요')); };
      fr.readAsDataURL(file);
    });
  }

  /* ───────── 그리기 ───────── */

  var paintTimer = null;
  function schedule() {
    clearTimeout(paintTimer);
    paintTimer = setTimeout(function () { ensureFonts().then(paint); }, 55);
  }

  /* 폰트·색·배경을 바꾼 직후: 폰트 로드를 기다렸다가 곧바로 다시 그린다 */
  function paintNow() {
    clearTimeout(paintTimer);
    var card = state.cards[idx];
    return ensureFonts(card).then(function () { paint(); });
  }

  function meta(i) {
    return { index: i + 1, total: state.cards.length, brand: state.brand, date: state.date };
  }

  function paint() {
    var card = state.cards[idx];
    if (!card) return;
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    R.renderCard(pctx, card, meta(idx), { img: imgs[card.id] || null });
    $('#idxNow').textContent = pad(idx + 1);
    $('#idxTotal').textContent = pad(state.cards.length);
    var tpl = R.TEMPLATES.filter(function (t) { return t.id === card.template; })[0];
    $('#tplName').textContent = tpl ? tpl.name : '';
    $('#saveAllLabel').textContent = '전체 ' + state.cards.length + '장 저장';
    warm();
  }

  function paintThumbs() {
    var card = state.cards[idx];
    if (!card) return;
    $$('.tpl').forEach(function (row) {
      var cv = $('.tpl-canvas', row);
      var ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.scale(cv.width / W, cv.height / W);
      var card2 = {};
      for (var k in card) card2[k] = card[k];
      card2.template = row.dataset.tpl;
      R.renderCard(ctx, card2, meta(idx), { img: imgs[card.id] || null });
      row.classList.toggle('on', card.template === row.dataset.tpl);
    });
  }

  function paintDoodleThumbs() {
    $$('.doodle-btn').forEach(function (btn) {
      var cv = $('canvas', btn);
      var ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(0, 0, cv.width, cv.height);
      var name = btn.dataset.doodle;
      if (name === 'none') {
        ctx.strokeStyle = 'rgba(35,32,25,.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cv.width * 0.3, cv.height * 0.5);
        ctx.lineTo(cv.width * 0.7, cv.height * 0.5);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.scale(cv.width / 100, cv.height / 100);
        R.drawDoodle(ctx, name, 8, 8, 84, 3);
        ctx.restore();
      }
      var card = state.cards[idx];
      btn.classList.toggle('on', (card.doodle || 'none') === name);
    });
  }

  /* ───────── 편집 UI ───────── */

  var composing = false;

  function bindField(el, key) {
    function apply(v) {
      var card = state.cards[idx];
      if (!card) return;
      card[key] = v;
      updateCounts();
      saveSoon();
    }
    el.addEventListener('compositionstart', function () { composing = true; });
    el.addEventListener('compositionend', function () { composing = false; apply(el.value); schedule(); });
    el.addEventListener('input', function (e) {
      if (composing || e.isComposing) return;
      apply(el.value);
      schedule();
    });
  }

  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.max(el.scrollHeight, 40) + 'px';
  }

  function updateCounts() {
    var card = state.cards[idx];
    if (!card) return;
    var n = (card.title || '').replace(/\n/g, ' ').length;
    $('#titleCount').textContent = n ? n + '자' : '';
  }

  function syncFields() {
    var card = state.cards[idx];
    if (!card) return;
    $('#fBrand').value = state.brand || '';
    $('#fEyebrow').value = card.eyebrow || '';
    $('#fTitle').value = card.title || '';
    $('#fBody').value = card.body || '';
    $('#fNum').value = card.num || '';
    $('#fUnit').value = card.unit || '';
    $$('.preset').forEach(function (b) { b.classList.toggle('on', b.dataset.brand === state.brand); });
    autoGrow($('#fTitle'));
    autoGrow($('#fBody'));
    updateCounts();
    renderTableEditor();
    paintDoodleThumbs();
    updateFieldVisibility();
  }

  function updateFieldVisibility() {
    var card = state.cards[idx];
    if (!card) return;
    $('#fieldDoodle').hidden = card.template !== 'note';
    $('#fieldPhoto').hidden = card.template !== 'photo';
    $('#clearPhoto').hidden = !card.photo;
  }

  /* 표 편집 */
  function renderTableEditor() {
    var card = state.cards[idx];
    var wrap = $('#tableRows');
    wrap.innerHTML = '';
    (card.table || []).forEach(function (row, i) {
      var line = document.createElement('div');
      line.className = 'trow';

      var ik = document.createElement('input');
      ik.className = 'in';
      ik.type = 'text';
      ik.placeholder = '항목';
      ik.value = row.k || '';
      ik.setAttribute('aria-label', '표 항목 ' + (i + 1));

      var iv = document.createElement('input');
      iv.className = 'in';
      iv.type = 'text';
      iv.placeholder = '값';
      iv.value = row.v || '';
      iv.setAttribute('aria-label', '표 값 ' + (i + 1));

      var del = document.createElement('button');
      del.className = 'x';
      del.type = 'button';
      del.textContent = '×';
      del.setAttribute('aria-label', '행 삭제');
      del.addEventListener('click', function () {
        card.table.splice(i, 1);
        renderTableEditor();
        saveSoon();
        schedule();
      });

      [ik, iv].forEach(function (el, col) {
        var key = col ? 'v' : 'k';
        var localCompose = false;
        el.addEventListener('compositionstart', function () { localCompose = true; });
        el.addEventListener('compositionend', function () {
          localCompose = false;
          row[key] = el.value; saveSoon(); schedule();
        });
        el.addEventListener('input', function (e) {
          if (localCompose || e.isComposing) return;
          row[key] = el.value; saveSoon(); schedule();
        });
      });

      line.appendChild(ik);
      line.appendChild(iv);
      line.appendChild(del);
      wrap.appendChild(line);
    });
    if (!(card.table || []).length) {
      var empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = '표가 필요 없으면 비워 두세요.';
      wrap.appendChild(empty);
    }
  }

  /* 낙서 선택 */
  var DOODLE_LABEL = {
    none: '낙서 없음', house: '집', key: '열쇠', star: '별', check: '체크',
    arrow: '화살표', heart: '하트', pin: '핀', book: '책', coin: '동전', bulb: '전구'
  };

  function buildDoodles() {
    var row = $('#doodleRow');
    row.innerHTML = '';
    R.DOODLE_KEYS.forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'doodle-btn';
      b.dataset.doodle = name;
      b.setAttribute('aria-label', '낙서: ' + (DOODLE_LABEL[name] || name));
      b.title = DOODLE_LABEL[name] || name;
      var cv = document.createElement('canvas');
      cv.width = 44; cv.height = 44;
      b.appendChild(cv);
      b.addEventListener('click', function () {
        state.cards[idx].doodle = name;
        paintDoodleThumbs();
        saveSoon();
        schedule();
      });
      row.appendChild(b);
    });
  }

  /* 템플릿 목록 */
  function buildTemplates() {
    var list = $('#tplList');
    list.innerHTML = '';
    R.TEMPLATES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tpl';
      b.dataset.tpl = t.id;

      var cv = document.createElement('canvas');
      cv.width = 168; cv.height = 168;
      cv.className = 'tpl-canvas';

      var info = document.createElement('div');
      info.className = 'tpl-info';
      var nm = document.createElement('b');
      nm.textContent = t.name;
      var ds = document.createElement('span');
      ds.textContent = t.desc;
      info.appendChild(nm);
      info.appendChild(ds);

      b.appendChild(cv);
      b.appendChild(info);
      b.addEventListener('click', function () {
        if (state.bulk) {
          state.cards.forEach(function (c) { c.template = t.id; });
        } else {
          state.cards[idx].template = t.id;
        }
        updateFieldVisibility();
        paintThumbs();
        saveSoon();
        schedule();
      });
      list.appendChild(b);
    });
  }

  /* 장 목록 */
  function renderCardList() {
    var list = $('#cardList');
    list.innerHTML = '';
    state.cards.forEach(function (card, i) {
      var row = document.createElement('div');
      row.className = 'crow' + (i === idx ? ' on' : '');

      var num = document.createElement('button');
      num.className = 'cnum';
      num.type = 'button';
      num.textContent = pad(i + 1);
      num.addEventListener('click', function () { select(i); });

      var title = document.createElement('button');
      title.className = 'ctitle';
      title.type = 'button';
      var t = (card.title || '').replace(/\n/g, ' ').trim();
      title.textContent = t || '(제목 없음)';
      title.addEventListener('click', function () { select(i); });

      var up = document.createElement('button');
      up.className = 'cbtn';
      up.type = 'button';
      up.textContent = '↑';
      up.setAttribute('aria-label', '위로');
      up.disabled = i === 0;
      up.addEventListener('click', function () { move(i, -1); });

      var down = document.createElement('button');
      down.className = 'cbtn';
      down.type = 'button';
      down.textContent = '↓';
      down.setAttribute('aria-label', '아래로');
      down.disabled = i === state.cards.length - 1;
      down.addEventListener('click', function () { move(i, 1); });

      var del = document.createElement('button');
      del.className = 'cbtn del';
      del.type = 'button';
      del.textContent = '×';
      del.setAttribute('aria-label', '이 장 삭제');
      del.addEventListener('click', function () {
        if (state.cards.length === 1) { toast('마지막 한 장은 지울 수 없어요'); return; }
        state.cards.splice(i, 1);
        if (idx >= state.cards.length) idx = state.cards.length - 1;
        renderCardList();
        syncFields();
        saveSoon();
        schedule();
      });

      row.appendChild(num);
      row.appendChild(title);
      row.appendChild(up);
      row.appendChild(down);
      row.appendChild(del);
      list.appendChild(row);
    });
    $('#saveAllLabel').textContent = '전체 ' + state.cards.length + '장 저장';
  }

  function move(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= state.cards.length) return;
    var tmp = state.cards[i];
    state.cards[i] = state.cards[j];
    state.cards[j] = tmp;
    if (idx === i) idx = j; else if (idx === j) idx = i;
    renderCardList();
    saveSoon();
    schedule();
  }

  function select(i) {
    if (i < 0 || i >= state.cards.length) return;
    idx = i;
    renderCardList();
    syncFields();
    schedule();
    if (state.cards[idx].photo) loadImg(state.cards[idx]).then(schedule);
  }

  /* ───────── 내보내기 ───────── */

  function makePNG(card, i, img) {
    return new Promise(function (res, rej) {
      ensureFonts(card).then(function () {
        var c = document.createElement('canvas');
        c.width = W; c.height = H;
        var ctx = c.getContext('2d');
        R.renderCard(ctx, card, meta(i), { img: img });
        if (c.toBlob) {
          c.toBlob(function (b) { b ? res(b) : rej(new Error('PNG를 만들지 못했어요')); }, 'image/png');
        } else {
          var url = c.toDataURL('image/png');
          res(dataURLtoBlob(url));
        }
      });
    });
  }

  function dataURLtoBlob(url) {
    var parts = url.split(',');
    var mime = parts[0].match(/:(.*?);/)[1];
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function showViewer(files) {
    var body = $('#viewerBody');
    body.innerHTML = '';
    viewerUrls = [];
    files.forEach(function (f, i) {
      var url = URL.createObjectURL(f);
      viewerUrls.push(url);
      var block = document.createElement('div');
      block.className = 'vblock';
      var im = document.createElement('img');
      im.alt = '카드 ' + (i + 1);
      /* 아이폰에서 길게 눌러 '사진에 저장'이 되도록 blob 대신 data URL을 쓴다 */
      var fr = new FileReader();
      fr.onload = function () { im.src = fr.result; };
      fr.readAsDataURL(f);
      var a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.textContent = f.name + ' · 내려받기';
      block.appendChild(im);
      block.appendChild(a);
      body.appendChild(block);
    });
    $('#viewer').hidden = false;
    document.body.classList.add('viewing');
  }

  var viewerUrls = [];
  function closeViewer() {
    $('#viewer').hidden = true;
    document.body.classList.remove('viewing');
    viewerUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    viewerUrls = [];
    $('#viewerBody').innerHTML = '';
  }

  /* 만든 PNG를 미리 만들어 둔다. 아이폰은 탭 순간(제스처 안)에만 공유 시트를 열 수 있어서,
     누를 때 곧바로 share()를 부를 수 있어야 공유 시트가 뜬다. */
  var pngCache = {};
  var warmTimer = null;

  function sig(card) {
    return [card.id, card.template, card.eyebrow, card.title, card.body, card.num, card.unit,
      (card.table || []).map(function (r) { return r.k + '\u0001' + r.v; }).join('\u0002'),
      card.doodle, (card.photo || '').length, state.brand, state.cards.length,
      card.font || 'auto', card.colorTitle || '', card.colorBody || '', card.colorPoint || '',
      card.bg || 'auto', card.bgColor || ''].join('\u0003');
  }

  function warm() {
    clearTimeout(warmTimer);
    warmTimer = setTimeout(function () {
      var card = state.cards[idx];
      if (!card) return;
      var s = sig(card);
      if (pngCache[idx] && pngCache[idx].sig === s) return;
      loadImg(card).then(function (img) {
        return makePNG(card, idx, img);
      }).then(function (blob) {
        pngCache[idx] = { sig: s, blob: blob };
      }).catch(function () { });
    }, 850);
  }

  function readyFiles(list) {
    var files = [];
    for (var k = 0; k < list.length; k++) {
      var i = list[k];
      var card = state.cards[i];
      if (!card || !pngCache[i] || pngCache[i].sig !== sig(card)) return null;
      files.push(new File([pngCache[i].blob], 'card-' + pad(i + 1) + '.png', { type: 'image/png' }));
    }
    return files.length ? files : null;
  }

  function canShareFiles(files) {
    try { return !!(navigator.canShare && navigator.canShare({ files: files })); }
    catch (e) { return false; }
  }

  function generateAll(list) {
    var files = [];
    var chain = Promise.resolve();
    list.forEach(function (i) {
      chain = chain.then(function () {
        var card = state.cards[i];
        var s = sig(card);
        return loadImg(card).then(function (img) {
          return makePNG(card, i, img).then(function (blob) {
            pngCache[i] = { sig: s, blob: blob };
            files.push(new File([blob], 'card-' + pad(i + 1) + '.png', { type: 'image/png' }));
          });
        });
      });
    });
    return chain.then(function () { return files; });
  }

  function saveCards(list) {
    if (busy) return;

    /* 1) 이미 만들어 둔 PNG가 있으면 탭한 그 자리에서 공유 시트를 연다 */
    var ready = readyFiles(list);
    var calledShare = false;
    if (ready && navigator.share && canShareFiles(ready)) {
      busy = true;
      try {
        var p = navigator.share({ files: ready, title: '카드뉴스' });
        calledShare = true;
        if (p && p.then) {
          p.then(function () { busy = false; toast(ready.length + '장 저장했어요'); })
            .catch(function (err) {
              busy = false;
              if (err && err.name === 'AbortError') return;
              showViewer(ready);
            });
        } else { busy = false; toast(ready.length + '장 저장했어요'); }
      } catch (e) {
        busy = false;
        calledShare = false;
      }
      if (calledShare) return;
    }

    /* 2) 아니면 만들어서 크게 보기(길게 눌러 저장)로 */
    busy = true;
    var label = $('#saveAllLabel').textContent;
    $('#saveOne').disabled = true;
    $('#saveAll').disabled = true;
    $('#saveAllLabel').textContent = '만드는 중…';

    generateAll(list).then(function (files) {
      showViewer(files);
    }).catch(function (e) {
      toast('저장하지 못했어요. ' + ((e && e.message) || ''));
    }).then(function () {
      busy = false;
      $('#saveOne').disabled = false;
      $('#saveAll').disabled = false;
      $('#saveAllLabel').textContent = label;
    });
  }

  /* ───────── 토스트 ───────── */

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  /* ───────── 이벤트 연결 ───────── */

  function bind() {
    bindField($('#fEyebrow'), 'eyebrow');
    bindField($('#fTitle'), 'title');
    bindField($('#fBody'), 'body');
    bindField($('#fNum'), 'num');
    bindField($('#fUnit'), 'unit');

    ['#fTitle', '#fBody'].forEach(function (sel) {
      var el = $(sel);
      el.addEventListener('input', function () { autoGrow(el); });
    });

    $('#fBrand').addEventListener('input', function (e) {
      state.brand = e.target.value;
      $$('.preset').forEach(function (b) { b.classList.toggle('on', b.dataset.brand === state.brand); });
      saveSoon();
      schedule();
    });

    $$('.preset').forEach(function (b) {
      b.addEventListener('click', function () {
        state.brand = b.dataset.brand;
        $('#fBrand').value = state.brand;
        $$('.preset').forEach(function (x) { x.classList.toggle('on', x === b); });
        saveSoon();
        schedule();
      });
    });

    $('#addRow').addEventListener('click', function () {
      var card = state.cards[idx];
      card.table = card.table || [];
      card.table.push({ k: '', v: '' });
      renderTableEditor();
      saveSoon();
      schedule();
    });

    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        tab = t.dataset.tab;
        $$('.tab').forEach(function (x) { x.classList.toggle('on', x === t); });
        $$('.panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === tab); });
        if (tab === 'style') paintThumbs();
        if (tab === 'cards') renderCardList();
      });
    });

    $$('.switch button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.bulk = b.dataset.bulk === '1';
        $$('.switch button').forEach(function (x) { x.classList.toggle('on', x === b); });
        saveSoon();
      });
    });

    $('#prevCard').addEventListener('click', function () {
      select(idx === 0 ? state.cards.length - 1 : idx - 1);
    });
    $('#nextCard').addEventListener('click', function () {
      select(idx === state.cards.length - 1 ? 0 : idx + 1);
    });

    $('#addCard').addEventListener('click', function () {
      var tpl = state.cards[idx].template;
      state.cards.splice(idx + 1, 0, blankCard(tpl));
      idx = idx + 1;
      renderCardList();
      syncFields();
      saveSoon();
      schedule();
      $$('.tab').forEach(function (x) { x.classList.toggle('on', x.dataset.tab === 'content'); });
      $$('.panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === 'content'); });
      tab = 'content';
      $('#fTitle').focus();
    });

    $('#pickPhoto').addEventListener('click', function () { $('#filePhoto').click(); });
    $('#filePhoto').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      compressImage(f).then(function (data) {
        var card = state.cards[idx];
        card.photo = data;
        delete imgs[card.id];
        updateFieldVisibility();
        loadImg(card).then(function () { saveSoon(); schedule(); });
      }).catch(function (err) { toast((err && err.message) || '사진을 넣지 못했어요'); });
      e.target.value = '';
    });
    $('#clearPhoto').addEventListener('click', function () {
      var card = state.cards[idx];
      card.photo = null;
      delete imgs[card.id];
      updateFieldVisibility();
      saveSoon();
      schedule();
    });

    /* 미리보기를 누르면 크게 보기(길게 눌러 저장) */
    preview.addEventListener('click', function () {
      if (busy) return;
      var card = state.cards[idx];
      var cached = pngCache[idx];
      if (cached && cached.sig === sig(card)) {
        showViewer([new File([cached.blob], 'card-' + pad(idx + 1) + '.png', { type: 'image/png' })]);
        return;
      }
      busy = true;
      loadImg(card).then(function (img) { return makePNG(card, idx, img); }).then(function (blob) {
        showViewer([new File([blob], 'card-' + pad(idx + 1) + '.png', { type: 'image/png' })]);
      }).catch(function (e) {
        toast('크게 보기를 열지 못했어요. ' + ((e && e.message) || ''));
      }).then(function () { busy = false; });
    });

    $('#saveOne').addEventListener('click', function () { saveCards([idx]); });    $('#saveAll').addEventListener('click', function () {
      var all = state.cards.map(function (_, i) { return i; });
      saveCards(all);
    });

    $('#viewerClose').addEventListener('click', closeViewer);

    $('#btnReset').addEventListener('click', function () {
      if (!window.confirm('지금 만든 카드를 모두 지우고 처음 상태로 돌아갈까요?')) return;
      state = seedState();
      idx = 0;
      imgs = {};
      try { localStorage.removeItem(STORE); } catch (e) { }
      renderCardList();
      syncFields();
      saveSoon();
      schedule();
      toast('새로 시작했어요');
    });
  }

  /* ───────── 시작 ───────── */

  function init() {
    buildTemplates();
    buildDoodles();
    bind();
    $$('.switch button').forEach(function (b) {
      b.classList.toggle('on', (b.dataset.bulk === '1') === !!state.bulk);
    });
    renderCardList();
    syncFields();
    paint();
    paintDoodleThumbs();
    ensureFonts().then(paint);
    if (state.cards[0] && state.cards[0].photo) loadImg(state.cards[0]).then(paint);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
