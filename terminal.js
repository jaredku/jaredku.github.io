(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function measureCharWidth(el) {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:inherit;font-size:inherit;';
    probe.textContent = '0000000000';
    el.appendChild(probe);
    const chW = probe.getBoundingClientRect().width / 10 || 8.4;
    el.removeChild(probe);
    return chW;
  }

  function measureCols(el, maxCols = 124) {
    const chW = measureCharWidth(el);
    const avail = (el && el.clientWidth) || Math.min(window.innerWidth - 32, 960);
    return Math.max(24, Math.min(maxCols, Math.floor(avail / chW)));
  }

  /* ── 1. BIGGER 60FPS INTERACTIVE ASCII ANIMATION PANE (. : - = + * #) ── */
  function initAsciiWave() {
    const canvases = document.querySelectorAll('pre.ascii-wave-canvas');
    if (!canvases.length) return;

    const RAMP = ' .:-=+*#';

    // Octahedron + cube composite wireframe vertices & edges for mode 1
    const cubeVerts = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1,  1], [1, -1,  1], [1, 1,  1], [-1, 1,  1],
      [ 0,  0,  1.55], [0,  0, -1.55], [1.55, 0, 0], [-1.55, 0, 0], [0, 1.55, 0], [0, -1.55, 0]
    ];
    const cubeEdges = [
      [0,1],[1,2],[2,3],[3,0], [4,5],[5,6],[6,7],[7,4], [0,4],[1,5],[2,6],[3,7],
      [8,4],[8,5],[8,6],[8,7], [9,0],[9,1],[9,2],[9,3],
      [10,1],[10,2],[10,5],[10,6], [11,0],[11,3],[11,4],[11,7],
      [12,2],[12,3],[12,6],[12,7], [13,0],[13,1],[13,4],[13,5]
    ];

    canvases.forEach((pre) => {
      const targetCols = parseInt(pre.dataset.cols || '86', 10);
      const rows = parseInt(pre.dataset.rows || '20', 10);
      let cols = targetCols;
      let mode = 0;
      let pointer = { x: 0.5, y: 0.5, active: false };
      let t = 0;

      function updateSize() {
        const chW = measureCharWidth(pre);
        const avail = (pre.parentElement && pre.parentElement.clientWidth) || Math.min(window.innerWidth - 32, 760);
        // Reserve 2 columns for left/right ASCII box walls
        cols = Math.max(32, Math.min(targetCols, Math.floor(avail / chW) - 2));
      }

      updateSize();
      window.addEventListener('resize', updateSize);

      pre.addEventListener('pointermove', (e) => {
        const r = pre.getBoundingClientRect();
        pointer.x = (e.clientX - r.left) / Math.max(1, r.width);
        pointer.y = (e.clientY - r.top) / Math.max(1, r.height);
        pointer.active = true;
      });
      pre.addEventListener('pointerleave', () => { pointer.active = false; });
      pre.addEventListener('click', () => { mode = (mode + 1) % 3; });

      function plotPoint(zBuf, charBuf, x, y, ooz, ch) {
        if (x >= 0 && x < cols && y >= 0 && y < rows) {
          const pos = y * cols + x;
          if (ooz > zBuf[pos]) {
            zBuf[pos] = ooz;
            charBuf[pos] = ch;
          }
        }
      }

      function renderFrame() {
        const zBuf = new Float32Array(cols * rows);
        const charBuf = new Array(cols * rows).fill(' ');

        const breath = 0.88 + 0.16 * Math.sin(t * 0.85);
        const tiltX = pointer.active ? (pointer.y - 0.5) * 1.4 : 0;
        const tiltY = pointer.active ? (pointer.x - 0.5) * 1.8 : 0;

        // Background subtle harmonic wave interference field
        for (let y = 0; y < rows; y++) {
          const ny = (y / (rows - 1)) * 2 - 1;
          for (let x = 0; x < cols; x++) {
            const nx = (x / (cols - 1)) * 2 - 1;
            const px = pointer.active ? (nx - (pointer.x * 2 - 1)) : nx;
            const py = pointer.active ? (ny - (pointer.y * 2 - 1)) : ny;
            const d = Math.hypot(px * 1.6, py);
            const wave =
              Math.sin(d * (mode === 2 ? 7.5 : 4.2) * breath - t * 2.0) * 0.55 +
              Math.cos(nx * 3.1 + ny * 2.6 + t * 1.2) * 0.45;
            const norm = (wave + 1) * 0.5;
            const thresh = mode === 2 ? 0.25 : 0.48;
            if (norm > thresh) {
              const scale = (norm - thresh) / (1 - thresh);
              const maxIdx = mode === 2 ? RAMP.length - 1 : 4;
              const idx = Math.max(1, Math.min(maxIdx, Math.floor(scale * maxIdx)));
              charBuf[y * cols + x] = RAMP[idx];
              zBuf[y * cols + x] = norm * 0.25;
            }
          }
        }

        const A = t * 0.72 + tiltX;
        const B = t * 0.48 + tiltY;
        const cosA = Math.cos(A), sinA = Math.sin(A);
        const cosB = Math.cos(B), sinB = Math.sin(B);

        if (mode === 0) {
          // Mode 0: Large 3D Breathing Torus + Secondary Orbit Ring
          const R1 = 0.48 * breath;
          const R2 = 1.15;
          const K2 = 3.1;
          const scaleX = cols * 0.48;
          const scaleY = rows * 0.85;

          for (let theta = 0; theta < Math.PI * 2; theta += 0.14) {
            const cosT = Math.cos(theta), sinT = Math.sin(theta);
            for (let phi = 0; phi < Math.PI * 2; phi += 0.08) {
              const cosP = Math.cos(phi), sinP = Math.sin(phi);
              const cx = R2 + R1 * cosT;
              const cy = R1 * sinT;

              const x = cx * (cosB * cosP + sinA * sinB * sinP) - cy * cosA * sinB;
              const y = cx * (sinB * cosP - sinA * cosB * sinP) + cy * cosA * cosB;
              const z = K2 + cosA * cx * sinP + cy * sinA;
              const ooz = 1 / z;

              const xp = Math.floor(cols * 0.5 + scaleX * ooz * x);
              const yp = Math.floor(rows * 0.5 - scaleY * ooz * y);

              const lum =
                cosP * cosT * sinB -
                cosA * cosT * sinP -
                sinA * sinT +
                cosB * (cosA * sinT - cosT * sinA * sinP);
              const lIdx = Math.max(1, Math.min(RAMP.length - 1, Math.floor(((lum + 1.4) / 2.8) * (RAMP.length - 1))));
              plotPoint(zBuf, charBuf, xp, yp, ooz, RAMP[lIdx]);
            }
          }
        } else if (mode === 1) {
          // Mode 1: Rotating 3D Stellate Polyhedron Wireframe
          const K2 = 3.8;
          const scaleX = cols * 0.42;
          const scaleY = rows * 0.78;
          const proj = cubeVerts.map(([vx, vy, vz]) => {
            const x1 = vx * cosB - vz * sinB;
            const z1 = vx * sinB + vz * cosB;
            const y2 = vy * cosA - z1 * sinA;
            const z2 = vy * sinA + z1 * cosA;
            const ooz = 1 / (K2 - z2 * breath);
            return [
              cols * 0.5 + scaleX * ooz * x1 * breath,
              rows * 0.5 - scaleY * ooz * y2 * breath,
              ooz
            ];
          });

          for (const [a, b] of cubeEdges) {
            const p1 = proj[a], p2 = proj[b];
            const steps = 28;
            for (let s = 0; s <= steps; s++) {
              const u = s / steps;
              const x = Math.round(p1[0] + (p2[0] - p1[0]) * u);
              const y = Math.round(p1[1] + (p2[1] - p1[1]) * u);
              const ooz = p1[2] + (p2[2] - p1[2]) * u;
              const ch = s === 0 || s === steps ? '#' : ooz > 0.28 ? '*' : ooz > 0.24 ? '+' : '=';
              plotPoint(zBuf, charBuf, x, y, ooz, ch);
            }
          }
        }

        // Frame the ASCII pane cleanly with Unicode box-drawing borders
        const topRule = `┌${'─'.repeat(cols)}┐\n`;
        const botRule = `└${'─'.repeat(cols)}┘`;
        let body = '';
        for (let y = 0; y < rows; y++) {
          let line = '';
          for (let x = 0; x < cols; x++) {
            const ch = charBuf[y * cols + x];
            if (ch === '#' || ch === '*') {
              line += `<span class="ascii-green">${ch}</span>`;
            } else if (ch === '.' || ch === ':') {
              line += `<span class="ascii-dim">${ch}</span>`;
            } else {
              line += ch;
            }
          }
          body += `│${line}│\n`;
        }
        pre.innerHTML = `<span class="ascii-dim">${topRule}</span>${body}<span class="ascii-dim">${botRule}</span>`;

        t += 0.022;
        if (!reducedMotion) requestAnimationFrame(renderFrame);
      }

      renderFrame();
    });
  }

  /* ── 2. PURE ASCII / UNICODE BOX-DRAWING RULES & SECTION HEADERS ── */
  function initBoxRules() {
    const page = document.querySelector('main.page') || document.body;

    const nav = document.querySelector('nav');
    if (nav && !nav.dataset.boxed) {
      nav.dataset.boxed = '1';
      const topRule = document.createElement('div');
      topRule.className = 'ascii-rule ascii-nav-top';
      topRule.setAttribute('aria-hidden', 'true');
      const botRule = document.createElement('div');
      botRule.className = 'ascii-rule ascii-nav-bot';
      botRule.setAttribute('aria-hidden', 'true');
      nav.insertBefore(topRule, nav.firstChild);
      nav.appendChild(botRule);
    }

    let secIdx = 1;
    const headings = document.querySelectorAll('.resume-section-title, .home-section-title, .about-gallery-label');
    headings.forEach((h) => {
      if (h.dataset.boxed) return;
      h.dataset.boxed = '1';
      const num = String(secIdx++).padStart(2, '0');
      const prefix = document.createElement('span');
      prefix.className = 'ascii-sec-prefix';
      prefix.setAttribute('aria-hidden', 'true');
      prefix.textContent = `┌──[ ${num} // `;

      const suffix = document.createElement('span');
      suffix.className = 'ascii-sec-suffix';
      suffix.setAttribute('aria-hidden', 'true');

      h.insertBefore(prefix, h.firstChild);
      h.appendChild(suffix);
    });

    document.querySelectorAll('hr.proj-divider').forEach((hr) => {
      const rule = document.createElement('div');
      rule.className = 'ascii-rule ascii-hr-rule';
      rule.setAttribute('aria-hidden', 'true');
      hr.parentNode.insertBefore(rule, hr);
      hr.style.display = 'none';
    });

    document.querySelectorAll('.callout, .thought-block').forEach((box) => {
      if (box.dataset.boxed) return;
      box.dataset.boxed = '1';
      const top = document.createElement('div');
      top.className = 'ascii-rule ascii-box-top';
      top.setAttribute('aria-hidden', 'true');
      const bot = document.createElement('div');
      bot.className = 'ascii-rule ascii-box-bot';
      bot.setAttribute('aria-hidden', 'true');
      box.insertBefore(top, box.firstChild);
      box.appendChild(bot);
    });

    document.querySelectorAll('.projects-grid .project-card').forEach((card, i) => {
      if (card.dataset.boxed) return;
      card.dataset.boxed = '1';
      const idxBar = document.createElement('div');
      idxBar.className = 'ascii-rule ascii-proj-rule';
      idxBar.setAttribute('aria-hidden', 'true');
      idxBar.dataset.index = String(i + 1).padStart(2, '0');
      card.insertBefore(idxBar, card.firstChild);
    });

    const footer = document.querySelector('footer');
    if (footer && !footer.dataset.boxed) {
      footer.dataset.boxed = '1';
      const fRule = document.createElement('div');
      fRule.className = 'ascii-rule ascii-footer-rule';
      fRule.setAttribute('aria-hidden', 'true');
      footer.insertBefore(fRule, footer.firstChild);
    }

    function layoutRules() {
      const cols = measureCols(page, 124);
      const hLine = '─'.repeat(Math.max(4, cols - 2));

      document.querySelectorAll('.ascii-nav-top').forEach((el) => {
        el.textContent = `┌${hLine}┐`;
      });
      document.querySelectorAll('.ascii-nav-bot').forEach((el) => {
        el.textContent = `├${hLine}┤`;
      });
      document.querySelectorAll('.ascii-hr-rule').forEach((el) => {
        el.textContent = `├${hLine}┤`;
      });
      document.querySelectorAll('.ascii-box-top').forEach((el) => {
        const lbl = '──[ NOTE ]';
        const fill = '─'.repeat(Math.max(2, cols - lbl.length - 2));
        el.textContent = `┌${lbl}${fill}┐`;
      });
      document.querySelectorAll('.ascii-box-bot').forEach((el) => {
        el.textContent = `└${hLine}┘`;
      });
      document.querySelectorAll('.ascii-footer-rule').forEach((el) => {
        el.textContent = `├${hLine}┤`;
      });
      document.querySelectorAll('.ascii-proj-rule').forEach((el) => {
        const cardCols = measureCols(el.parentElement || page, 48);
        const lbl = `──[ PRJ_${el.dataset.index} ]`;
        const fill = '─'.repeat(Math.max(2, cardCols - lbl.length - 2));
        el.textContent = `┌${lbl}${fill}┐`;
      });

      document.querySelectorAll('.resume-section-title, .home-section-title, .about-gallery-label').forEach((h) => {
        const suffix = h.querySelector('.ascii-sec-suffix');
        if (!suffix) return;
        const prefix = h.querySelector('.ascii-sec-prefix');
        const pLen = prefix ? prefix.textContent.length : 0;
        const tLen = h.textContent.length - pLen - suffix.textContent.length;
        const rem = Math.max(2, cols - pLen - tLen - 3);
        suffix.textContent = ` ]${'─'.repeat(rem)}┐`;
      });
    }

    layoutRules();
    window.addEventListener('resize', layoutRules);
  }

  /* ── 3. PINNED BOTTOM TERMINAL STATUS BAR ── */
  function initStatusBar() {
    const bar = document.createElement('div');
    bar.className = 'terminal-status-bar';
    bar.setAttribute('aria-hidden', 'true');

    const rule = document.createElement('div');
    rule.className = 'ascii-rule ascii-status-rule';
    const text = document.createElement('div');
    text.className = 'terminal-status-line';

    bar.appendChild(rule);
    bar.appendChild(text);
    document.body.appendChild(bar);

    let cx = 0;
    let cy = 0;

    function updateRule() {
      const cols = measureCols(bar, 124);
      rule.textContent = `├${'─'.repeat(Math.max(4, cols - 2))}┤`;
    }

    function updateStatus() {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = String(Math.round(Math.max(0, Math.min(1, scrollTop / maxScroll)) * 100)).padStart(3, '0');
      const xStr = String(cx).padStart(4, '0');
      const yStr = String(cy).padStart(4, '0');
      text.innerHTML =
        `<span class="ascii-green">STATUS: ONLINE</span> | CURSOR: ${xStr},${yStr} | SCROLL: ${pct}%`;
    }

    window.addEventListener('pointermove', (e) => {
      cx = Math.round(e.clientX);
      cy = Math.round(e.clientY);
      updateStatus();
    }, { passive: true });

    window.addEventListener('scroll', updateStatus, { passive: true });
    window.addEventListener('resize', () => {
      updateRule();
      updateStatus();
    });

    updateRule();
    updateStatus();
  }

  /* ── 4. TEXT-SCRAMBLE HOVER ON NAV LINKS & PROJECT TITLES ── */
  function initTextScramble() {
    if (reducedMotion) return;
    const CHARS = '.:-=+*#/_[]';
    document.querySelectorAll('.nav-links a, .project-body h3, .proj-header h1').forEach((el) => {
      const original = el.textContent;
      let rafId = null;

      function runScramble() {
        if (rafId) cancelAnimationFrame(rafId);
        const len = original.length;
        const start = performance.now();
        const dur = Math.min(340, Math.max(190, len * 18));

        function step(now) {
          const p = Math.min(1, (now - start) / dur);
          const locked = Math.floor(p * len);
          let out = '';
          for (let i = 0; i < len; i++) {
            const ch = original[i];
            if (ch === ' ' || ch === '\n' || i < locked) {
              out += ch;
            } else if (i < locked + 3) {
              out += CHARS[Math.floor(Math.random() * CHARS.length)];
            } else {
              out += ch;
            }
          }
          el.textContent = out;
          if (p < 1) {
            rafId = requestAnimationFrame(step);
          } else {
            el.textContent = original;
            rafId = null;
          }
        }
        rafId = requestAnimationFrame(step);
      }

      const host = el.closest('.project-card') || el;
      host.addEventListener('mouseenter', runScramble);
      el.addEventListener('focus', runScramble);
      host.addEventListener('mouseleave', () => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        el.textContent = original;
      });
    });
  }

  function boot() {
    initAsciiWave();
    initBoxRules();
    initStatusBar();
    initTextScramble();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
