/* 챈카이브 — '오늘 올린 글' 링크로 글 제목 가져오기
   네이버 블로그 글 링크를 넣으면 실제 글 제목(og:title)을 읽어 옵니다.
   · 미니앱: 백엔드(app.py)의 api/title — 페이지에서는 CORS로 직접 못 읽어서 서버가 대신 읽어요.
   · 깃허브 페이지 같은 정적 호스팅: api/title이 없으니 공개 프록시(CORS 허용)로 읽어요.
   둘 다 안 되면 null을 돌려주고, 화면은 '직접 넣어 주세요'로 안내합니다. */
window.CS_TITLE = (function () {
  'use strict';

  const POST = /(?:m\.)?blog\.naver\.com\/([A-Za-z0-9_.-]+)\/(\d{6,})/i;

  /* 링크 → { blog, no, mobile, desktop }. 네이버 블로그 글이 아니면 null */
  function parse(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
    let blog = '', no = '';
    const m = s.match(POST);
    if (m) { blog = m[1]; no = m[2]; }
    else {
      const b = s.match(/[?&]blogId=([A-Za-z0-9_.-]+)/i);
      const n = s.match(/[?&]logNo=(\d+)/i);
      if (b && n) { blog = b[1]; no = n[1]; }
    }
    blog = String(blog || '').toLowerCase();
    if (!blog || !/^\d{6,}$/.test(String(no))) return null;
    return {
      blog: blog, no: String(no),
      mobile: 'https://m.blog.naver.com/' + blog + '/' + no,
      desktop: 'https://blog.naver.com/' + blog + '/' + no
    };
  }

  /* 제목 다듬기 — HTML 엔티티, 끝에 붙는 ' : 네이버 블로그' 제거 */
  function clean(s) {
    let t = String(s || '')
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .replace(/&#(\d+);/g, (a, d) => String.fromCharCode(Number(d)))
      .replace(/&#x([0-9a-f]+);/gi, (a, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/\s*[:|]\s*네이버\s*(블로그|포스트|VIEW)?\s*$/i, '')
      .replace(/\s+/g, ' ').trim();
    if (t.length > 80) t = t.slice(0, 80).trim();
    return t;
  }
  const EMPTY = ['', '네이버 블로그', '네이버', '블로그', 'NAVER', '네이버 포스트'];

  function titleFromHtml(html) {
    const s = String(html || '');
    try {
      const doc = new DOMParser().parseFromString(s, 'text/html');
      const og = doc.querySelector('meta[property="og:title"], meta[name="og:title"]');
      const v = og && (og.getAttribute('content') || og.getAttribute('value'));
      const t = clean(v);
      if (t && EMPTY.indexOf(t) < 0) return t;
      const ti = doc.querySelector('title');
      const t2 = clean(ti && ti.textContent);
      if (t2 && EMPTY.indexOf(t2) < 0) return t2;
    } catch (e) {}
    const m = s.match(/<meta[^>]+og:title[^>]*>/i);
    const c = m && m[0].match(/content=["']([^"']*)/i);
    const t = clean(c && c[1]);
    if (t && EMPTY.indexOf(t) < 0) return t;
    const ti = s.match(/<title[^>]*>([^<]*)<\/title>/i);
    const t2 = clean(ti && ti[1]);
    return t2 && EMPTY.indexOf(t2) < 0 ? t2 : '';
  }

  function limit(p, ms) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout')), ms);
      p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
    });
  }

  /* 미니앱 백엔드 — JSON으로 답하면 그걸 믿고, JSON이 아니면(정적 호스팅) 없는 것으로 봐요 */
  function noBackend() { const e = new Error('no-backend'); e.noBackend = true; return e; }

  async function askBackend(path) {
    const r = await limit(fetch(path, {
      headers: { Accept: 'application/json' }, cache: 'no-store'
    }), 9000);
    const ct = String((r.headers && r.headers.get('content-type')) || '');
    if (!r.ok || ct.indexOf('json') < 0) throw noBackend();
    return r.json();
  }

  async function viaBackend(info) {
    let j = null;
    try {
      j = await askBackend('api/title?url=' + encodeURIComponent(info.mobile));
    } catch (e) {
      if (e && e.noBackend) throw e;                 /* 이 화면엔 백엔드가 없어요 */
      /* 쿼리 주소가 막힌 경우를 위해 경로 주소로 한 번 더 */
      j = await askBackend('api/title/' + encodeURIComponent(info.blog) + '/' + encodeURIComponent(info.no));
    }
    const t = clean(j && j.title);
    if (j && j.ok && t && EMPTY.indexOf(t) < 0) return { title: t, url: j.url || info.desktop, via: 'backend' };
    const err = new Error('backend-empty'); err.spoke = true; throw err;
  }

  /* 정적 호스팅용 — 네이버가 CORS를 열어주지 않아서 한 단계 거쳐요.
     microlink는 og:title을 JSON으로 주고 CORS를 열어 둬서 이걸 먼저 씁니다. */
  async function viaMicrolink(info) {
    const r = await limit(fetch('https://api.microlink.io/?url=' + encodeURIComponent(info.mobile) + '&meta=true', { cache: 'no-store' }), 9000);
    if (!r.ok) return null;
    const j = await r.json();
    const d = (j && j.data) || {};
    const raw = d.title || (d.meta && (d.meta.title || d.meta.ogTitle)) || '';
    const t = clean(raw);
    return t && EMPTY.indexOf(t) < 0 ? { title: t, url: info.desktop, via: 'microlink' } : null;
  }

  const PROXIES = [
    u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
    u => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)
  ];
  async function viaProxy(info) {
    try { const m = await viaMicrolink(info); if (m) return m; } catch (e) {}
    for (let i = 0; i < PROXIES.length; i++) {
      try {
        const r = await limit(fetch(PROXIES[i](info.mobile), { cache: 'no-store' }), 9000);
        if (!r.ok) continue;
        const t = titleFromHtml(await r.text());
        if (t) return { title: t, url: info.desktop, via: 'proxy' };
      } catch (e) {}
    }
    return null;
  }

  async function fetchTitle(info) {
    if (!info) return null;
    try {
      const b = await viaBackend(info);
      if (b) return b;
    } catch (e) {
      if (e && e.spoke) return null;   /* 백엔드가 '그 글엔 제목이 없다'고 답한 경우 */
    }
    return viaProxy(info);
  }

  return { parse: parse, clean: clean, fetchTitle: fetchTitle, titleFromHtml: titleFromHtml };
})();
