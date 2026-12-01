/* card-studio — autocards.js
   블로그 글 한 편을 카드 4장 초안으로 나눈다.
   · 결과는 카드 객체(제목·본문·표)뿐이고, 그리는 일은 render.js 의 poster 템플릿이 한다.
   · 캔버스·DOM 에 기대지 않는 순수 함수만 두어 node 로도 시험할 수 있다.
   · 없는 사실을 만들지 않는다. 글에 있는 문장·숫자만 잘라 쓰고, 문구를 새로 짓지 않는다. */
(function (global) {
  'use strict';

  /* 1~4장에 차례로 배정하는 감성 배경 (포레스트 → 버터 → 슬레이트 → 린넨 별밤) */
  var BG_SEQ = ['forest', 'butter', 'slate', 'linen'];

  /* 제목·본문 글씨체 조합. 자동 만들기를 누를 때마다 다음 조합으로 넘어간다. */
  var FONT_SETS = [
    { id: 'wild-chosun', name: '와일드각 · 조선굴림', title: 'wildgag', body: 'chosungu' },
    { id: 'kkubulim-gowun', name: '꾸불림 · 고운돋움', title: 'kkubulim', body: 'gowundodum' },
    { id: 'maruburi-chosun', name: '마루부리 · 조선굴림', title: 'maruburi', body: 'chosungu' },
    { id: 'gmkt-gowun', name: '지마켓 산스 · 고운돋움', title: 'gmkt', body: 'gowundodum' },
    { id: 'black-chosun', name: '블랙 한산스 · 조선굴림', title: 'blackhan', body: 'chosungu' },
    { id: 'pen-gowun', name: '나눔손글씨 펜 · 고운돋움', title: 'nanumpen', body: 'gowundodum' },
    { id: 'batang-gowun', name: '고운바탕 · 고운돋움', title: 'gowunbatang', body: 'gowundodum' },
    { id: 'jua-chosun', name: '주아 · 조선굴림', title: 'jua', body: 'chosungu' }
  ];

  /* ─────────── 문자열 ─────────── */

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/\r\n?/g, '\n')
      .replace(/[\u200b\u200c\ufeff]/g, '')
      .replace(/\u00a0/g, ' ');
  }

  /* 블로그 화면에서 딸려 들어오는 버튼 글자 */
  var NOISE_RE = /^(공감|댓글|답글|공유|스크랩|이웃추가|이웃\s*추가|url\s*복사|url복사|신고|본문\s*기타\s*기능|블로그\s*홈|카테고리|카테고리\s*이동|이전\s*글|다음\s*글|관련\s*글|더보기|목록|닫기|top|복사|링크\s*복사|프로필|구독|팔로우|좋아요|저장|번역|원문\s*보기|전체\s*보기|비밀댓글|댓글\s*쓰기|스크랩하기|퍼가기|고정댓글|작성자\s*글|블로그\s*앱)$/i;

  var DECOR_RE = /^[\s\-–—•·*+>~_=■□▣▪▫●○◎◆◇▶►▷◁★☆✔✅☑☐📍📌🔹🔸🔷🔶✨🔥💡📎🗓📅🎯❗❕❓💰🏠→⇒]+/;
  var KEYCAP_RE = /^[0-9#*]\uFE0F?\u20E3\s*/;

  function stripDecor(s) {
    var t = String(s || '');
    t = t.replace(KEYCAP_RE, '');
    t = t.replace(DECOR_RE, '');
    t = t.replace(/^(\d{1,2})\s*[.)]\s+/, '');
    t = t.replace(/\*\*|__/g, '');
    return t.trim();
  }

  function isTagLine(t) {
    var s = String(t || '').trim();
    if (s.indexOf('#') < 0) return false;
    var bare = s.replace(/#[^\s#]+/g, '').trim();
    return bare.length <= 8 && (s.match(/#[^\s#]+/g) || []).length >= 1;
  }

  function shorten(s, max) {
    s = String(s || '').trim();
    if (s.length <= max) return s;
    var cut = s.slice(0, max);
    var sp = cut.lastIndexOf(' ');
    if (sp > max * 0.5) cut = cut.slice(0, sp);
    return cut.replace(/[\s,·、]+$/, '');
  }

  /* 같은 글인지 (공백·기호 차이만 있을 때) */
  function sameText(a, b) {
    function k(s) { return String(s || '').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase(); }
    var x = k(a), y = k(b);
    if (!x || !y) return false;
    if (x === y) return true;
    return (x.length >= 8 && y.indexOf(x) === 0) || (y.length >= 8 && x.indexOf(y) === 0);
  }

  function shortenClause(s, max) {
    s = String(s || '').trim();
    if (s.length <= max) return s;
    var best = -1, re = /[,，·\s]/g, m;
    while ((m = re.exec(s)) && m.index <= max) best = m.index;
    var out = best > max * 0.55 ? s.slice(0, best) : shorten(s, max);
    /* 끊긴 자리에 홀로 붙은 말(그/돼 …)은 떼어 낸다 */
    out = out.replace(/[\s,]+$/, '');
    var words = out.split(' ');
    if (words.length > 1 && words[words.length - 1].length <= 1) {
      words.pop();
      out = words.join(' ');
    }
    return out.replace(/[\s,·]+$/, '');
  }

  function sentences(line) {
    var out = [], buf = '';
    var s = String(line || '');
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      buf += ch;
      if (ch === '.' || ch === '?' || ch === '!') {
        var next = s.charAt(i + 1);
        if (next === '' || next === ' ') { if (buf.trim()) out.push(buf.trim()); buf = ''; }
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  /* ─────────── 줄·블록 ─────────── */

  function blocksOf(text) {
    var out = [], cur = [];
    norm(text).split('\n').forEach(function (line) {
      var t = line.replace(/[ \t]+$/, '');
      if (!t.trim()) { if (cur.length) { out.push(cur); cur = []; } return; }
      if (NOISE_RE.test(t.trim())) return;
      if (/^사진\s*[:：■]/.test(t.trim())) return;   /* 본문에 딸려온 사진 설명 */
      cur.push(t);
    });
    if (cur.length) out.push(cur);
    return out;
  }

  function isHeading(raw, text, blk, li) {
    var t = String(raw || '').trim();
    if (/^#{1,6}\s+\S/.test(t)) return true;
    if (/^\d{1,2}\s*[.)]\s+\S/.test(t)) return true;
    if (/^[①-⑳]\s*\S/.test(t)) return true;
    if (/^[\[【][^\]】]{1,24}[\]】]\s*$/.test(t)) return true;
    if (blk.length === 1 && text.length >= 2 && text.length <= 26 && !/[.?!。？！]$/.test(text) && !/[:：]$/.test(text)) return true;
    if (li === 0 && blk.length <= 2 && text.length <= 22 && !/[.?!。？！]$/.test(text) &&
      /^(요약|정리|핵심|point|tip|체크|주의|마무리|참고)/i.test(text)) return true;
    return false;
  }

  function linesOf(blocks) {
    var out = [];
    blocks.forEach(function (blk, bi) {
      blk.forEach(function (raw, li) {
        var text = stripDecor(raw);
        if (!text) return;
        out.push({
          raw: raw, text: text, block: bi, first: li === 0, solo: blk.length === 1,
          bullet: DECOR_RE.test(raw.trim()) || /^[-*•·]\s/.test(raw.trim()) || KEYCAP_RE.test(raw.trim()),
          heading: isHeading(raw, text, blk, li)
        });
      });
    });
    return out;
  }

  function sectionsOf(lines) {
    var secs = [{ heading: '', lines: [] }], cur = secs[0];
    lines.forEach(function (l) {
      if (l.heading) { cur = { heading: l.text, lines: [] }; secs.push(cur); }
      else cur.lines.push(l);
    });
    return secs;
  }

  /* ─────────── 숫자·사실 ─────────── */

  var UNIT = '(만\\s*원|억\\s*원|만원|원|퍼센트|%|일|개|명|번|회|시간|분|초|년|개월|가지|박|점|위|배|세|살)';

  function numRe() { return new RegExp('(\\d[\\d,]*(?:\\.\\d+)?)\\s*' + UNIT, 'g'); }

  /* 날짜·연도로 쓰인 숫자는 '사실'에서 뺀다 */
  function dateGuard(text, start, end, num, unit) {
    var before = text.slice(Math.max(0, start - 6), start);
    var after = text.slice(end, end + 8);
    if (unit === '년' && /^(19|20)\d{2}$/.test(num.replace(/,/g, ''))) return 'year';
    if (unit === '일') {
      if (/^\s*제/.test(after)) return 'word';                       /* 주 5일제 */
      if (/^\s*요일/.test(after)) return 'date';
      if (/^\s*[이은는가]?\s*[일월화수목금토]\s*요일/.test(after)) return 'date';
      if (/월\s*$/.test(before)) return 'date';
      if (/\d{1,2}\s*\/\s*\d{1,2}/.test(before)) return 'range';
      /* 같은 문장 앞에 '5월' 처럼 달이 나오면 1~31일은 날짜다 */
      var sent = text.slice(Math.max(text.lastIndexOf('. ', start), 0), start);
      if (/\d{1,2}\s*월/.test(sent) && Number(num.replace(/,/g, '')) <= 31) return 'date';
    }
    if (unit === '월' && (/년\s*$/.test(before) || /^\s*\d{1,2}\s*일/.test(after))) return 'date';
    return null;
  }

  function unitScore(unit) {
    if (/^(일|개|%|퍼센트|번|가지|회)$/.test(unit)) return 3;
    if (/^(명|시간|분|원|만원|억원|점|위|박|세|살)$/.test(unit)) return 2;
    return 1;
  }

  /* 숫자 바로 앞의 말을 짧은 라벨로 다듬는다
     예: '…공휴일은 관공서 기준 총 | 72일' → '관공서 기준'
         '…주 5일제라면 | 119일' → '주 5일제' */
  var LABEL_FILLER = /^(그리고|하지만|그런데|또|다만|즉|여기서|그중|이때|그러면|그럼|참고로|올해|내년)$/;
  var LABEL_MOD = /^(총|약|무려|딱|거의|모두|꼭|정도|합계|전체)$/;
  var LABEL_VERB = /(면|고|서|며|지만|는데|라면|하면|해도|해요|합니다|입니다|인데|이고|이라|라고)$/;

  function cleanLabel(before) {
    var s = String(before || '').replace(/\s+$/, '');
    s = s.split(/[.?!。？！]/).pop();
    var segs = s.split(/\s*[,，·]\s*/);
    s = segs[segs.length - 1];
    s = s.replace(/^\d{4}\s*년\s*/, '').replace(/^[\s:：\-–—]+/, '');
    var words = s.split(/\s+/).filter(Boolean);

    function tidy(w) {
      return w.replace(/(은|는|이|가|을|를|의|에|과|와|도|만|께|에서|에는|으로|로)$/, '');
    }
    while (words.length > 1 && LABEL_MOD.test(words[words.length - 1])) words.pop();
    while (words.length > 1 && LABEL_VERB.test(words[words.length - 1])) words.pop();
    while (words.length > 1 && LABEL_FILLER.test(words[0])) words.shift();
    if (words.length > 1 && /(은|는)$/.test(words[0])) words.shift();
    if (!words.length) return '';
    words[words.length - 1] = tidy(words[words.length - 1]);

    var out = words.join(' ');
    /* 길면 숫자에 가까운 꼬리를 남긴다 */
    while (out.length > 14 && words.length > 1) { words.shift(); out = words.join(' '); }
    if (out.length > 14) out = out.slice(out.length - 14).replace(/^\S*\s/, '');
    if (out.replace(/\s/g, '').length < 2) {
      /* '주 5일제라면' 처럼 꼬리를 떼면 너무 짧아질 때: 마지막 두 말만 */
      out = s.split(/\s+/).filter(Boolean).slice(-2).join(' ')
        .replace(LABEL_VERB, '').replace(/(은|는|이|가|을|를|의|에)$/, '');
    }
    return out.replace(/[\s,·]+$/, '');
  }

  var CALC_RE = /(더하면|빼서|빼면|되지만|계산해|합치면|합하면|계$)/;

  function factsOf(lines, introCount) {
    var byKey = {}, list = [];
    lines.forEach(function (l, li) {
      var text = l.text, re = numRe(), m;
      var calc = CALC_RE.test(text) && !/총|합계/.test(text);
      while ((m = re.exec(text))) {
        var num = m[1], unit = m[2].replace(/\s+/g, '');
        var start = m.index, end = m.index + m[0].length;
        if (dateGuard(text, start, end, num, unit)) continue;
        if (calc) continue;
        var key = num + '|' + unit;
        var f = byKey[key];
        if (!f) {
          f = {
            num: num, unit: unit, value: num + unit, label: cleanLabel(text.slice(0, start)),
            line: li, text: text, count: 1, score: 0
          };
          f.score = unitScore(unit) + (li < introCount ? 4 : 0) +
            (l.heading ? 3 : 0) + (num.replace(/,/g, '').length >= 2 ? 1 : 0);
          byKey[key] = f;
          list.push(f);
        } else {
          f.count++;
          f.score += 2;
          if (!f.label) f.label = cleanLabel(text.slice(0, start));
        }
      }
    });
    return list;
  }

  function topFacts(facts, n) {
    var picks = facts.slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.line - b.line;
    }).slice(0, n);
    picks.sort(function (a, b) { return a.line - b.line; });
    return picks;
  }

  /* ─────────── 강조 표시 [ ] ─────────── */

  function debracket(s) { return String(s == null ? '' : s).replace(/[[\]]/g, ''); }

  function markNumbers(text, limit) {
    var s = debracket(text), out = '', last = 0, re = numRe(), m, n = 0;
    while ((m = re.exec(s))) {
      if (limit && n >= limit) break;
      if (m[2].replace(/\s+/g, '') === '년' && /^(19|20)\d{2}$/.test(m[1])) continue;
      if (/^\s*제/.test(s.slice(m.index + m[0].length))) continue;   /* 주 5일제 */
      out += s.slice(last, m.index) + '[' + m[0] + ']';
      last = m.index + m[0].length;
      n++;
    }
    if (!n) return null;
    return out + s.slice(last);
  }

  function markTail(text) {
    var t = debracket(text).trim();
    if (!t) return '';
    var words = t.split(' ');
    if (words.length < 2) return '[' + t + ']';
    return words.slice(0, -1).join(' ') + ' [' + words[words.length - 1] + ']';
  }

  /* 제목용: 숫자가 있으면 숫자에, 없으면 마지막 말에 포인트 색 */
  function accent(text) {
    var t = debracket(text).trim();
    var m = markNumbers(t, 9);
    if (m && m.indexOf('[') > 0) {
      /* 대괄호가 여럿이면 마지막 하나만 남긴다 */
      var parts = m.split(/(\[[^\]]*\])/);
      var idx = -1;
      parts.forEach(function (p, i) { if (/^\[/.test(p)) idx = i; });
      return parts.map(function (p, i) { return i === idx ? p : p.replace(/[\[\]]/g, ''); }).join('');
    }
    return markTail(t);
  }

  function accentEvery(text, limit) {
    var m = markNumbers(text, limit || 3);
    return m || debracket(text);
  }

  /* ─────────── 카드 1 · 표지 ─────────── */

  function coverCard(a) {
    var raw = a.title || '';
    var year = (raw.match(/(19|20)\d{2}/) || [''])[0];
    var parts = raw.split(/\s*[,，·|]\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
    var main = parts[0] || raw;
    var sub = parts.slice(1).join(' · ');

    main = main.replace(new RegExp('^' + (year || '\\d{4}') + '\\s*년?\\s*'), '');
    main = main.replace(/\s*(총정리|완전\s*정리|한눈에\s*보기|한번에\s*보기|정리|모음|알아보기|살펴보기|후기|총집합)\s*$/, '').trim();
    if (!main) main = parts[0] || raw;

    sub = sub.replace(/\s*(총정리|완전\s*정리|한눈에\s*보기|정리|모음|알아보기)\s*$/, '').trim();
    if (!sub) {
      var key = firstNumericSentence(a);
      sub = key ? shortenClause(key, 30) : '';
    }

    return {
      eyebrow: a.kicker || '',
      num: year || '',
      unit: '',
      title: accent(shorten(main, 34)),
      body: sub ? accentEvery(sub, 2) : '',
      table: []
    };
  }

  function firstNumericSentence(a) {
    for (var i = 0; i < a.sections.length; i++) {
      var ls = a.sections[i].lines;
      for (var j = 0; j < ls.length; j++) {
        var s = sentences(ls[j].text);
        for (var k = 0; k < s.length; k++) {
          if (numRe().test(s[k]) && s[k].length >= 8) return s[k];
        }
      }
    }
    return '';
  }

  /* ─────────── 카드 2 · 요약(숫자 그리드) ─────────── */

  function summaryCard(a) {
    var secIdx = a.sections[1] ? 1 : 0;
    var sec = a.sections[secIdx];
    var title = sec.heading ? accent(shorten(sec.heading, 34)) : accent(shorten(a.title, 34));
    /* 앞머리(도입 + 첫 소제목)의 숫자만 요약으로 */
    var cutoff = (a.sections[0] ? a.sections[0].lines.length : 0) + (sec ? sec.lines.length : 0);
    var early = a.facts.filter(function (f) { return f.line < cutoff; });
    var facts = topFacts(early.length >= 3 ? early : a.facts, 4).filter(function (f) { return f.label; });
    var rows = facts.map(function (f) { return { k: f.value, v: shorten(f.label, 18) }; });

    var body = '';
    if (rows.length < 3) {
      rows = [];
      body = bulletsFrom(sec, 3);
    }
    return { eyebrow: '', title: title, body: body, num: '', unit: '', table: rows, _sec: secIdx };
  }

  function bulletsFrom(sec, n) {
    if (!sec) return '';
    var out = [];
    sec.lines.forEach(function (l) {
      if (out.length >= n) return;
      var s = sentences(l.text);
      s.forEach(function (one) {
        if (out.length >= n) return;
        if (one.length < 10) return;
        if (/^(안녕하세요|여러분|자,|참고로)/.test(one)) return;
        out.push('— ' + accentEvery(shortenClause(one, 42), 2));
      });
    });
    return out.join('\n');
  }

  /* ─────────── 카드 3 · 숫자/목록 ─────────── */

  function bulletPairsOf(lines) {
    var out = [];
    lines.forEach(function (l) {
      /* 목록으로 보이는 줄에서만: 컴표 뒤가 짧은 라벨이어야 한다 */
      if (!l.bullet && l.text.length > 34) return;
      var m = l.text.match(/^(.{2,26}?)\s*[:：]\s*(.+)$/);
      if (!m) return;
      var label = m[1].trim(), detail = m[2].trim();
      if (/[.?!。？！]$/.test(label)) return;
      var range = detail.match(/\(([^()]*\d[^()]*)\)\s*$/);
      var core = range ? detail.slice(0, range.index).trim() : detail;

      /* '연차 1일'처럼 뜻이 있는 숫자를 먼저 고른다(날짜 숫자는 뒤로) */
      var re = new RegExp('(\\d[\\d,]*)\\s*' + UNIT, 'g'), nm, pick = null;
      while ((nm = re.exec(core))) {
        var after = core.slice(nm.index + nm[0].length, nm.index + nm[0].length + 2);
        var beforeTxt = core.slice(Math.max(0, nm.index - 4), nm.index);
        var score = 0;
        if (/연차\s*$/.test(beforeTxt)) score += 3;
        if (!dateGuard(core, nm.index, nm.index + nm[0].length, nm[1], nm[2].replace(/\s+/g, ''))) score += 1;
        if (/^\s*(사용|필요|쓰면)/.test(after)) score += 1;
        if (!pick || score > pick.score) pick = { m: nm, score: score };
      }
      if (!pick) return;

      out.push({
        value: pick.m[1] + pick.m[2].replace(/\s+/g, ''),
        label: label,
        range: range ? range[1] : '',
        detail: core
      });
    });
    return out;
  }

  function numberCard(a, used, skipIdx) {
    used = used || {};
    var bestIdx = -1, bestPairs = [];
    a.sections.forEach(function (sec, i) {
      var pairs = bulletPairsOf(sec.lines);
      if (pairs.length > bestPairs.length) { bestIdx = i; bestPairs = pairs; }
    });

    if (bestPairs.length >= 2) {
      var rows = bestPairs.slice(0, 4).map(function (p) {
        return { k: p.value, v: p.label + (p.range ? ' · ' + p.range : '') };
      });
      var h = a.sections[bestIdx] && a.sections[bestIdx].heading;
      return {
        eyebrow: '', title: h ? accent(shorten(h, 34)) : accent(shorten(a.title, 34)),
        body: '', num: '', unit: '', table: rows, _sec: bestIdx
      };
    }

    /* 2장이 이미 쓴 숫자는 피해서 고른다 */
    var rest = a.facts.filter(function (f) { return !used[f.value]; });
    if (rest.length >= 2) {
      var facts = topFacts(rest, 4);
      var rows2 = facts.map(function (f) {
        return { k: f.value, v: shorten(f.label || f.text, 22) };
      });
      var idx = sectionIndexOfLine(a, facts[0].line);
      var h2 = a.sections[idx] && a.sections[idx].heading;
      return {
        eyebrow: '', title: h2 ? accent(shorten(h2, 34)) : accent(shorten(a.title, 34)),
        body: '', num: '', unit: '', table: rows2, _sec: idx
      };
    }

    /* 숫자가 모자라면 2장과 다른 구역의 문장으로 */
    var alt = pickSection(a, [skipIdx], false);
    if (alt) {
      return {
        eyebrow: '', title: alt.sec.heading ? accent(shorten(alt.sec.heading, 34)) : accent(shorten(a.title, 34)),
        body: bulletsFrom(alt.sec, 3), num: '', unit: '', table: [], _sec: alt.i
      };
    }
    return {
      eyebrow: '', title: accent(shorten(a.title, 34)), body: '', num: '', unit: '', table: [], _sec: -1
    };
  }

  function pickSection(a, skip, fromEnd) {
    skip = skip || [];
    var idxs = [];
    a.sections.forEach(function (s, i) {
      if (!i || skip.indexOf(i) >= 0 || !s.lines.length) return;
      idxs.push(i);
    });
    if (!idxs.length) {
      a.sections.forEach(function (s, i) { if (i && s.lines.length) idxs.push(i); });
    }
    if (!idxs.length) return null;
    var pick = fromEnd ? idxs[idxs.length - 1] : idxs[0];
    return { sec: a.sections[pick], i: pick };
  }

  function sectionIndexOfLine(a, li) {
    var acc = 0;
    for (var i = 0; i < a.sections.length; i++) {
      var n = a.sections[i].lines.length;
      if (li < acc + n) return i;
      acc += n;
    }
    return a.sections.length - 1;
  }

  /* ─────────── 카드 4 · 체크/마무리 ─────────── */

  var CARE_RE = /(주의|확인|조심|안전|다를 수|임시\s*공휴일|미리|체크|참고|유의)/;
  var FILLER_RE = /(점이 있어요|점이에요|살펴볼게요|알아볼게요|시작할게요|마무리해요|말씀드릴게요)$/;

  function closingCard(a, skip) {
    skip = skip || [];
    var idxs = [];
    a.sections.forEach(function (s, i) {
      if (!i || !s.lines.length || skip.indexOf(i) >= 0) return;
      idxs.push(i);
    });
    if (!idxs.length) a.sections.forEach(function (s, i) { if (i && s.lines.length) idxs.push(i); });
    if (!idxs.length) idxs = [0];

    var secIdx = idxs[idxs.length - 1], picked = [];
    for (var k = idxs.length - 1; k >= 0; k--) {
      var cand = [];
      a.sections[idxs[k]].lines.forEach(function (l) {
        sentences(l.text).forEach(function (one) {
          if (one.length >= 10 && CARE_RE.test(one) && !FILLER_RE.test(one)) cand.push(one);
        });
      });
      if (cand.length) { secIdx = idxs[k]; picked = cand; break; }
    }
    var sec = a.sections[secIdx];

    picked = (picked.length ? picked : (sec ? sec.lines.map(function (l) { return l.text; }) : []))
      .map(function (s) {
        return s.replace(/^(또 한 가지는|또 하나는|그리고|하지만|다만|참고로)\s+/, '');
      })
      .filter(function (s) { return s.length >= 8; });

    /* 한 줄에 다 들어가는 문장을 먼저 고르고, 부족할 때만 긴 문장을 줄인다 */
    var fits = picked.filter(function (s) { return s.length <= 56; });
    var out = fits.slice(0, 3);
    if (out.length < 2) {
      out = picked.slice(0, 3).map(function (s) { return shortenClause(s, 56); });
    }
    var lines = out.map(function (s) { return '— ' + accentEvery(s, 2); });
    return {
      eyebrow: '',
      title: sec && sec.heading ? accent(shorten(sec.heading, 34)) : accent(a.title),
      body: lines.join('\n'), num: '', unit: '', table: []
    };
  }

  /* ─────────── 분석 ─────────── */

  function analyze(body, titleInput) {    var blocks = blocksOf(body);
    var lines = linesOf(blocks).filter(function (l) { return !isTagLine(l.raw); });

    var title = norm(titleInput || '').trim();
    var fromBody = false;
    if (!title) {
      var first = blocks[0] && blocks[0][0] ? stripDecor(blocks[0][0]) : '';
      if (first) { title = first.replace(/\s*#\S+.*$/, '').trim(); fromBody = true; }
    }
    if (fromBody && title) {
      /* 제목으로 쓴 첫 줄은 본문에서 뺀다 */
      lines = lines.slice(1);
      if (lines.length && lines[0].block === 0 && blocks[0] && blocks[0].length > 1) lines[0].first = true;
    } else if (title && lines.length && sameText(lines[0].text, title)) {
      /* 제목을 따로 적었는데 본문 첫 줄이 같은 경우(블로그 복사)도 한 번만 센다 */
      lines = lines.slice(1);
    }

    var sections = sectionsOf(lines);
    var introCount = sections[0] ? Math.min(sections[0].lines.length, 6) : 0;
    var facts = factsOf(lines, introCount);

    /* 머리글: 글에 있는 '~ 기준' 구절을 그대로 쓴다 */
    var kicker = '';
    for (var i = 0; i < lines.length && !kicker; i++) {
      var m = lines[i].text.match(/([가-힣A-Za-z0-9]{2,10}(?:\s+[가-힣A-Za-z0-9]{2,10}){0,2}\s*기준)/);
      if (m && m[1].length <= 22) {
        /* '2027년 공휴일은 관공서 기준' → '관공서 기준' */
        var k = m[1].replace(/^(19|20)\d{2}\s*년?\s*/, '');
        var kw = k.split(/\s+/);
        while (kw.length > 1 && /(은|는|이|가|도|만)$/.test(kw[0])) kw.shift();
        k = kw.join(' ').trim();
        if (k.length >= 2 && k.length <= 22) kicker = k;
      }
    }
    if (!kicker) {
      var year = (title.match(/(19|20)\d{2}/) || [''])[0];
      var kw = topWord(facts, title, lines);
      if (kw && GENERIC.test(kw)) kw = '';
      kicker = [year, kw].filter(Boolean).join(' · ');
    }

    return {
      title: title || '블로그 글',
      fromBody: fromBody,
      kicker: kicker,
      sections: sections,
      facts: facts,
      lines: lines
    };
  }

  /* 제목·본문에서 가장 자주 나온 낱말 (머리글 보조) */
  var STOP = /^(그리고|하지만|그런데|이런|저런|그런|있어요|있습니다|합니다|했어요|이에요|예요|거든요|때문에|그래서|정말|너무|무려|다들|여러분|이번|오늘|요즘|바로)$/;
  var GENERIC = /^(기준|정리|방법|후기|추천|정보|차이|비교|총정리|꿀팁|사용|구매|솔직|리뷰|내용|이야기|생각|부분|경우)$/;
  function topWord(facts, title, lines) {
    var count = {};
    function feed(s) {
      String(s || '').split(/[^가-힣]+/).forEach(function (w) {
        if (w.length < 2 || w.length > 5 || STOP.test(w)) return;
        var base = w.replace(/(은|는|이|가|을|를|에|의|도|과|와|로|으로|에서|부터|까지|만|보다)$/, '');
        if (base.length < 1) base = w;
        count[base] = (count[base] || 0) + 1;
      });
    }
    feed(title);
    lines.slice(0, 24).forEach(function (l) { feed(l.text); });
    var best = '', bestN = 0;
    Object.keys(count).forEach(function (w) {
      if (count[w] > bestN || (count[w] === bestN && w.length > best.length)) { best = w; bestN = count[w]; }
    });
    return bestN >= 2 ? best : '';
  }

  /* ─────────── 조립 ─────────── */

  function build(opt) {
    opt = opt || {};
    var a = analyze(opt.body, opt.title);
    var styleOn = opt.styleOn !== false;
    var set = opt.fontSet || FONT_SETS[0];

    var c2 = summaryCard(a);
    var used = {};
    (c2.table || []).forEach(function (r) { used[r.k] = 1; });

    var c3 = numberCard(a, used, c2._sec);
    var c4 = closingCard(a, [c2._sec, c3._sec]);
    var cards = [coverCard(a), c2, c3, c4];

    cards.forEach(function (c) { delete c._sec; });

    cards.forEach(function (c, i) {
      c.template = 'poster';
      c.doodle = 'none';
      c.bg = styleOn ? BG_SEQ[i % BG_SEQ.length] : 'auto';
      c.font = null;
      c.fontTitle = styleOn ? set.title : null;
      c.fontBody = styleOn ? set.body : null;
      c.photo = null;
      c.colorTitle = null;
      c.colorBody = null;
      c.colorPoint = null;
    });

    return { cards: cards, analysis: a, fontSet: set };
  }

  var API = {
    build: build,
    analyze: analyze,
    FONT_SETS: FONT_SETS,
    BG_SEQ: BG_SEQ,
    _u: {
      norm: norm, stripDecor: stripDecor, blocksOf: blocksOf, linesOf: linesOf,
      sectionsOf: sectionsOf, sentences: sentences, factsOf: factsOf, cleanLabel: cleanLabel,
      accent: accent, shorten: shorten, shortenClause: shortenClause, markNumbers: markNumbers
    }
  };

  global.CardStudioAuto = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
