/* 챈카이브 블로그 스튜디오 — 클립(9:16 영상) 렌더러
   구버전 카드뉴스 탭은 새 카드 스튜디오(card-studio)로 옮겼고, 여기엔 사진으로 만드는 클립만 남겼어요. */
window.CS_CLIP = (function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);

  const state = {
    font: 'auto',
    photos: [], videoUrl: null, videoExt: 'webm', recording: false
  };

  function stripEmoji(s) {
    let out = String(s || '');
    try { out = out.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ''); }
    catch (e) { out = out.replace(/[\uD800-\uDFFF\u2600-\u27BF]/g, ''); }
    return out.replace(/\s+/g, ' ').trim();
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  const SERIF = '"Noto Serif KR", "Nanum Myeongjo", Georgia, serif';
  const SANS = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif';
  const FONTS = {
    pretendard: SANS,
    serif: SERIF,
    black: '"Black Han Sans", ' + SANS,
    jua: 'Jua, ' + SANS,
    gowun: '"Gowun Dodum", ' + SANS,
    pen: '"Nanum Pen Script", ' + SANS
  };
  function font(weight, size, serif, family) {
    let fam = family;
    if (!fam) fam = (state.font && state.font !== 'auto' && FONTS[state.font]) ? FONTS[state.font] : (serif ? SERIF : SANS);
    return weight + ' ' + size + 'px ' + fam;
  }
  function lines(ctx, text, maxW) {
    const out = [];
    String(text || '').split('\n').forEach(par => {
      par = par.trim();
      if (!par) return;
      let cur = '';
      for (const ch of par) {
        const test = cur + ch;
        if (ctx.measureText(test).width > maxW && cur) {
          if (',.;:!?、。·)]}」』…~%'.indexOf(ch) >= 0 && out.length) {
            out[out.length - 1] = out[out.length - 1] + ch;
            continue;
          }
          if (ch === ' ') { out.push(cur.trim()); cur = ''; continue; }
          out.push(cur.trim());
          cur = ch;
        } else cur = test;
      }
      if (cur.trim()) out.push(cur.trim());
    });
    return out;
  }
  function tracked(ctx, text, x, y, sp) {
    try { ctx.letterSpacing = sp + 'px'; ctx.fillText(text, x, y); ctx.letterSpacing = '0px'; }
    catch (e) { ctx.fillText(text, x, y); }
  }
  /* ── 영상 ── */
  let lastBlob = null;

  const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent || '');
  function pickMime(audio) {
    if (typeof MediaRecorder === 'undefined') return '';
    const fmt = ($('#vidFmt') && $('#vidFmt').value) || 'auto';
    const mp4 = audio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
    const webm = audio
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const cands = fmt === 'mp4' ? mp4.concat(webm)
      : fmt === 'webm' ? webm.concat(mp4)
      : (isSafari ? mp4.concat(webm) : webm.concat(mp4));
    for (const c of cands) { try { if (MediaRecorder.isTypeSupported(c)) return c; } catch (e) {} }
    return '';
  }

  /* ── 효과음 · 읽어주기 ── */
  function startAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      const master = ctx.createGain(); master.gain.value = 1;
      const dest = ctx.createMediaStreamDestination();
      master.connect(dest);
      return { ctx, master, dest, track: dest.stream.getAudioTracks()[0] };
    } catch (e) { return null; }
  }
  function sfxPop(a, at) {
    const { ctx, master } = a;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(620, at);
    o.frequency.exponentialRampToValueAtTime(980, at + 0.09);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.32, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + 0.24);
  }
  function sfxTok(a, at) {
    const { ctx, master } = a;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1180, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.28, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + 0.09);
  }
  function sfxPpyak(a, at) {
    const { ctx, master } = a;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1500, at);
    o.frequency.exponentialRampToValueAtTime(760, at + 0.1);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.3, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.115);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + 0.14);
  }
  function sfxSweep(a, at) {
    const { ctx, master } = a;
    const len = Math.floor(ctx.sampleRate * 0.34);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(900, at); bp.frequency.exponentialRampToValueAtTime(2600, at + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.22, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.33);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(at); src.stop(at + 0.35);
  }
  let ttsTimer = null;
  function stopTTS() {
    clearTimeout(ttsTimer);
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
  }
  function speak(text) {
    try {
      if (!window.speechSynthesis || !text) return;
      const u = new SpeechSynthesisUtterance(text.slice(0, 90));
      u.lang = 'ko-KR'; u.rate = 1.02; u.pitch = 1;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  async function collectFrames() {
    const out = [];
    for (const ph of state.photos) out.push({ img: ph.img, caption: ph.caption, bg: '#0B0C0E' });
    return out;
  }

  function drawCover(c, img, x, y, w, h, zoom) {
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    const scale = Math.max(w / iw, h / ih) * zoom;
    const dw = iw * scale, dh = ih * scale;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /* 한 컷을 9:16 캔버스 한 장으로 미리 합성 (매 프레임 재계산 방지) */
  function composeFrame(frame, W, H) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = frame.bg || '#0B0C0E'; c.fillRect(0, 0, W, H);
    drawCover(c, frame.img, 0, 0, W, H, 1.06);
    const g = c.createLinearGradient(0, H * 0.55, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.72)');
    c.fillStyle = g; c.fillRect(0, H * 0.55, W, H * 0.45);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = font(800, W * 0.028, false); c.textAlign = 'left';
    tracked(c, 'CHAN ARCHIVE', W * 0.07, H * 0.09, 3);
    return cv;
  }

  function captionSegments(text) {
    const t = stripEmoji(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    const raw = t.replace(/([.?!,])\s+/g, '$1|').split('|').map(x => x.trim()).filter(Boolean);
    let out = [];
    raw.forEach(p => {
      if (p.length <= 18) { out.push(p); return; }
      let cur = '';
      p.split(' ').forEach(w => {
        if ((cur + ' ' + w).trim().length > 18 && cur) { out.push(cur.trim()); cur = w; }
        else cur = (cur + ' ' + w).trim();
      });
      if (cur) out.push(cur.trim());
    });
    const fin = [];
    out.forEach(p => {
      let rest = p;
      while (rest.length > 22) {
        const cut = rest.lastIndexOf(' ', 20);
        const at = cut > 8 ? cut : 20;
        fin.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      if (rest) fin.push(rest);
    });
    return fin.slice(0, 8);
  }
  /* 릴스 감성: 작은 흰색 고딕 + 얇은 검정 테두리, 배경 박스 없이 하단 중앙 */
  function drawCaption(c, text, W, H, mode) {
    if (!text) return;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (mode === 'label') {
      /* 감성 라벨 박스형: 파스텔/화이트 둥근 박스 + 진한 글씨 */
      let fs = Math.round(W * 0.048);
      c.font = font(800, fs, false);
      let l = lines(c, text, W * 0.74).slice(0, 2);
      while (l.join('').length > 60 && fs > 20) { fs -= 2; c.font = font(800, fs, false); l = lines(c, text, W * 0.74).slice(0, 2); }
      let mw = 0; l.forEach(x => { mw = Math.max(mw, c.measureText(x).width); });
      const bw = Math.min(W * 0.9, mw + W * 0.09);
      const bh = l.length * fs * 1.34 + W * 0.05;
      const by = H * 0.13;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.22)'; c.shadowBlur = W * 0.02; c.shadowOffsetY = W * 0.006;
      c.fillStyle = 'rgba(255,255,255,0.94)';
      rr(c, (W - bw) / 2, by, bw, bh, W * 0.028); c.fill();
      c.restore();
      c.fillStyle = '#2B2327';
      const mm2 = /^(.*?)\s*(\([^)]*\))\s*$/.exec(text);
      l.forEach((t, i) => c.fillText(t, W / 2, by + W * 0.025 + fs * 0.7 + i * fs * 1.34));
      if (mm2 && mm2[2] && l.length === 1) {
        c.font = font(600, Math.round(fs * 0.72), false);
        c.fillStyle = 'rgba(43,35,39,.62)';
        c.fillText(mm2[2], W / 2, by + bh - W * 0.012);
      }
      return;
    }
    if (mode === 'box') {
      let fs = Math.round(W * 0.05);
      c.font = font(800, fs, false);
      while (c.measureText(text).width > W * 0.84 && fs > 16) { fs -= 2; c.font = font(800, fs, false); }
      const tw = c.measureText(text).width;
      const bh = fs * 1.9, by = H * 0.83 - bh / 2;
      c.fillStyle = 'rgba(10,11,13,0.62)';
      rr(c, W / 2 - tw / 2 - W * 0.035, by, tw + W * 0.07, bh, bh / 2); c.fill();
      c.fillStyle = '#fff';
      c.fillText(text, W / 2, H * 0.83);
      return;
    }
    /* 메인 자막 + (괄호 속마음) 서브줄 */
    const mm = /^(.*?)\s*(\([^)]*\))\s*$/.exec(text);
    const main = mm && mm[1] ? mm[1].trim() : (mm ? '' : text);
    const sub = mm ? mm[2] : '';
    let fs = Math.round(W * 0.042);
    c.font = font(600, fs, false);
    const fitOne = (t, size) => { while (c.measureText(t).width > W * 0.86 && size > 14) { size -= 1; c.font = font(600, size, false); } return size; };
    if (main) fs = fitOne(main, fs);
    const y = H * 0.795;
    c.save();
    c.lineJoin = 'round';
    c.lineWidth = Math.max(2.5, W * 0.0075);
    c.strokeStyle = 'rgba(0,0,0,0.52)';
    c.shadowColor = 'rgba(0,0,0,0.4)';
    c.shadowBlur = W * 0.012;
    c.shadowOffsetY = W * 0.004;
    if (main) c.strokeText(main, W / 2, y);
    c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.fillStyle = '#FFFFFF';
    if (main) c.fillText(main, W / 2, y);
    if (sub) {
      const sfs = Math.round(fs * 0.82);
      c.font = font(500, sfs, false);
      const sy = main ? y + fs * 1.32 : y;
      c.lineWidth = Math.max(2, W * 0.006);
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.strokeText(sub, W / 2, sy);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillText(sub, W / 2, sy);
    }
    c.restore();
  }

  function drawZoom(c, img, W, H, zoom) {
    const dw = W * zoom, dh = H * zoom;
    c.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function paintFrame(c, composed, W, H, local, next, caption, subMode) {
    const zoom = 1 + 0.06 * local;
    c.fillStyle = '#0B0C0E'; c.fillRect(0, 0, W, H);
    drawZoom(c, composed, W, H, zoom);
    if (next && local > 0.8) {
      c.save(); c.globalAlpha = (local - 0.8) / 0.2;
      drawZoom(c, next, W, H, 1);
      c.restore();
    }
    if (subMode !== '0' && caption) drawCaption(c, caption, W, H, subMode === '2' ? 'label' : 'reel');
  }

  async function record() {
    if (state.recording) return;
    const bar = $('#recBar'), status = $('#recStatus');
    const frames = await collectFrames();
    if (!frames.length) { window.CS_APP.toast('사진을 먼저 넣어 주세요'); return; }
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      status.textContent = '이 브라우저는 영상 녹화를 지원하지 않아요. 아이폰 사파리는 화면 녹화로 저장해 주세요.';
      return;
    }
    const res = parseInt($('#vidRes').value, 10) || 720;
    const W = res, H = Math.round(res * 16 / 9);
    const per = (parseFloat($('#vidSec').value) || 2.5) * 1000;
    const subMode = ($('#vidSub') && $('#vidSub').value) || '1';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const canvasStream = cv.captureStream(30);
    const sfx = ($('#vidSfx') && $('#vidSfx').value) || 'none';
    const ttsOn = ($('#vidTts') && $('#vidTts').value) === '1';
    let audio = null;
    if (sfx !== 'none' || ttsOn) {
      audio = startAudio();
      if (!audio) window.CS_APP.toast('이 브라우저에서 오디오를 만들 수 없어 무음으로 진행해요');
    }
    const stream = new MediaStream();
    canvasStream.getVideoTracks().forEach(t => stream.addTrack(t));
    if (audio && sfx !== 'none' && audio.track) stream.addTrack(audio.track);
    const mime = pickMime(!!(audio && sfx !== 'none'));
    let rec;
    try {
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: Math.round(W * H * 4.5) } : { videoBitsPerSecond: Math.round(W * H * 4.5) });
    } catch (e) {
      status.textContent = '녹화를 시작할 수 없어요: ' + e.message;
      return;
    }
    state.recording = true;
    $('#btnRecord').disabled = true; $('#btnStop').disabled = false;
    status.textContent = '녹화 중… ' + frames.length + '컷 · 약 ' + Math.round(frames.length * per / 1000) + '초';
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      state.recording = false;
      $('#btnRecord').disabled = false; $('#btnStop').disabled = true;
      const type = rec.mimeType || mime || 'video/webm';
      const blob = new Blob(chunks, { type });
      lastBlob = blob;
      if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
      state.videoUrl = URL.createObjectURL(blob);
      state.videoExt = type.includes('mp4') ? 'mp4' : 'webm';
      const stage = $('#videoStage');
      stage.innerHTML = '<video controls autoplay loop muted playsinline src="' + state.videoUrl + '"></video>';
      const a = $('#btnDownloadVideo');
      a.href = state.videoUrl;
      a.download = 'chan-clip-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.' + state.videoExt;
      a.style.pointerEvents = 'auto'; a.style.opacity = '1';
      a.textContent = '영상 저장 (' + (blob.size / 1024 / 1024).toFixed(1) + 'MB)';
      $('#btnShareVideo').disabled = false;
      bar.style.width = '100%';
      stopTTS();
      try { if (audio && audio.ctx) audio.ctx.close(); } catch (e) {}
      const elapsed = (performance.now() - (state.startedAt || performance.now())) / 1000;
      state.lastElapsed = elapsed;
      status.textContent = '완성! ' + state.videoExt.toUpperCase() + ' · ' + Math.round(blob.size / 1024) + 'KB · 녹화 ' + elapsed.toFixed(1) + '초 · 미리보기에서 확인하세요';
      // 저장된 파일 길이 검증
      try {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.src = state.videoUrl;
        probe.onloadedmetadata = () => {
          const d = probe.duration;
          state.lastDuration = d;
          if (isFinite(d) && d > 0 && d < elapsed * 0.8) {
            status.innerHTML = '완성! ' + state.videoExt.toUpperCase() + ' · ' + Math.round(blob.size / 1024) + 'KB · <b style="color:var(--red)">파일이 ' + d.toFixed(1) + '초로 짧게 저장됐어요 — 형식을 WebM으로 바꿔 한 번 더 만들어 주세요</b>';
          }
        };
      } catch (e) {}
    };
    rec.start(120);
    state.rec = rec;
    state.startedAt = performance.now();
    // 효과음 예약 (컷 전환마다)
    if (audio && sfx !== 'none') {
      const t0 = audio.ctx.currentTime + 0.08;
      frames.forEach((f, i) => {
        if (i === 0) return;
        const at = t0 + (i * per) / 1000;
        try {
          if (sfx === 'pop') sfxPop(audio, at);
          else if (sfx === 'tok') sfxTok(audio, at);
          else if (sfx === 'ppyak') sfxPpyak(audio, at);
          else if (sfx === 'sweep') sfxSweep(audio, at);
        } catch (e) {}
      });
    }
    // 읽어주기: 컷마다 자막을 소리로 (파일에는 담기지 않는 미리보기)
    if (ttsOn) {
      frames.forEach((f, i) => {
        if (!f.caption) return;
        setTimeout(() => { if (state.recording) speak(f.caption); }, i * per);
      });
    }
    const composed = frames.map(f => composeFrame(f, W, H));
    const segs = frames.map(f => captionSegments(f.caption));
    const t0 = performance.now();
    const total = frames.length * per;
    function step() {
      if (!state.recording) return;
      const t = performance.now() - t0;
      if (t >= total) {
        const li = composed.length - 1;
        const ls = segs[li] || [];
        paintFrame(c, composed[li], W, H, 1, null, ls[ls.length - 1] || '', subMode);
        try { rec.stop(); } catch (e) {}
        stream.getTracks().forEach(tr => { try { tr.stop(); } catch (e) {} });
        return;
      }
      const idx = Math.min(frames.length - 1, Math.floor(t / per));
      const local = (t - idx * per) / per;
      const seg = segs[idx] || [];
      const cur = seg.length ? seg[Math.min(seg.length - 1, Math.floor(local * seg.length))] : '';
      paintFrame(c, composed[idx], W, H, local, idx + 1 < composed.length ? composed[idx + 1] : null, cur, subMode);
      bar.style.width = Math.min(99, t / total * 100) + '%';
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  /* ── 사진 업로드 ── */
  function handlePhotos(files) {
    state.photos = [];
    const list = Array.from(files || []).slice(0, 10);
    let left = list.length;
    const caps = $('#photoCaptions').value.split('\n');
    list.forEach((f, i) => {
      const img = new Image();
      const url = URL.createObjectURL(f);
      img.onload = () => {
        state.photos[i] = { img, caption: (caps[i] || '').trim() };
        left--;
        if (left === 0) {
          state.photos = state.photos.filter(Boolean);
          const th = $('#photoThumbs');
          th.innerHTML = state.photos.map(p => `<img src="${p.img.src}" alt="">`).join('');
          $('#videoStage').innerHTML = '<div class="ph">사진 ' + state.photos.length + '장 준비됨<br>클립 생성을 눌러 주세요</div>';
          window.CS_APP.toast('사진 ' + state.photos.length + '장을 불러왔어요');
        }
      };
      img.onerror = () => { left--; };
      img.src = url;
    });
    if (!list.length) $('#photoThumbs').innerHTML = '';
  }

  /* ── 초기화 ── */
  function init() {
    const input = $('#photoInput');
    if (input) input.addEventListener('change', e => handlePhotos(e.target.files));
    const caps = $('#photoCaptions');
    if (caps) caps.addEventListener('input', () => {
      const list = caps.value.split('\n');
      state.photos.forEach((p, i) => { p.caption = (list[i] || '').trim(); });
    });
    const rec = $('#btnRecord');
    if (rec) rec.addEventListener('click', record);
    const stop = $('#btnStop');
    if (stop) stop.addEventListener('click', () => {
      state.recording = false;
      stopTTS();
      try { if (state.rec && state.rec.state !== 'inactive') state.rec.stop(); } catch (e) {}
      $('#recStatus').textContent = '녹화를 멈췄어요. 만든 데까지 저장됩니다.';
    });
    const share = $('#btnShareVideo');
    if (share) share.addEventListener('click', async () => {
      if (!lastBlob) return;
      const file = new File([lastBlob], 'chan-clip.' + state.videoExt, { type: lastBlob.type });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: '챈카이브 클립' });
        else window.CS_APP.toast('이 브라우저는 공유를 지원하지 않아요. 영상 저장을 눌러 주세요');
      } catch (e) { /* 취소 */ }
    });
  }

  return { init, _record: record, state };
})();
