(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT_MONO = '"IBM Plex Mono", ui-monospace, "Cascadia Mono", Consolas, monospace';

  /* ── SHARED MATH & FRACTAL NOISE HELPERS ── */
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothStep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash1(n) {
    let x = (n ^ 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return x / 4294967296;
  }

  function hash2(ix, iy) {
    return hash1(((ix * 73856093) ^ (iy * 19349663)) >>> 0);
  }

  function noise1D(x, period, seed) {
    const pos = x / period;
    const i0 = Math.floor(pos);
    const f = pos - i0;
    const u = f * f * (3 - 2 * f);
    const a = hash1(((i0 + seed * 131) ^ 0x517cc1b7) >>> 0) * 2 - 1;
    const b = hash1(((i0 + 1 + seed * 131) ^ 0x517cc1b7) >>> 0) * 2 - 1;
    return a + (b - a) * u;
  }

  function fbm1D(x, seed, scale = 1.0) {
    return (
      noise1D(x, 195 * scale, seed) * 0.52 +
      noise1D(x, 68 * scale, seed + 17) * 0.30 +
      noise1D(x, 22 * scale, seed + 43) * 0.18
    );
  }

  function lerpStops(stops, t) {
    const tc = clamp(t, 0, 1);
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (tc >= a.t && tc <= b.t) {
        const u = (tc - a.t) / Math.max(1e-6, b.t - a.t);
        return [
          Math.round(a.r + (b.r - a.r) * u),
          Math.round(a.g + (b.g - a.g) * u),
          Math.round(a.b + (b.b - a.b) * u)
        ];
      }
    }
    const last = stops[stops.length - 1];
    return [last.r, last.g, last.b];
  }

  function measureCharMetrics(el) {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:inherit;font-size:inherit;line-height:inherit;';
    probe.textContent = '0000000000\n0000000000';
    el.appendChild(probe);
    const rect = probe.getBoundingClientRect();
    const chW = rect.width / 10 || 7.5;
    const chH = rect.height / 2 || 14.8;
    el.removeChild(probe);
    return { chW, chH, aspect: chH / chW };
  }

  function measureCols(el, maxCols = 120) {
    const { chW } = measureCharMetrics(el);
    const avail = (el && el.clientWidth) || Math.min(window.innerWidth - 32, 920);
    return Math.max(24, Math.min(maxCols, Math.floor(avail / chW)));
  }

  /* ── 1. FULL-FIELD RELATIVISTIC BLACK HOLE HERO + WARPED SPACETIME PERIMETER ── */
  function initGargantua() {
    const canvas = document.querySelector('canvas.gargantua-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gridCanvas = document.createElement('canvas');
    const gridCtx = gridCanvas.getContext('2d');
    const bloomCanvas = document.createElement('canvas');
    const bloomCtx = bloomCanvas.getContext('2d');
    const glowCanvas = document.createElement('canvas');
    const glowCtx = glowCanvas.getContext('2d');
    const voidBaseCanvas = document.createElement('canvas');
    const voidBaseCtx = voidBaseCanvas.getContext('2d');
    const stippleEdgeCanvas = document.createElement('canvas');
    const stippleEdgeCtx = stippleEdgeCanvas.getContext('2d');

    // Dense glyph ramp featuring @, #, %, W for white-hot approaching plasma & burnt crimson receding side
    const RAMP = ' .:-=+*#%W@'; // 0..10 (11 glyphs)
    const EXTRA_GLYPHS = '·~';       // 11..12: pinpoint starlight dots & Einstein crescent arcs
    const ALL_GLYPHS = RAMP + EXTRA_GLYPHS;
    const RAMP_LEN = RAMP.length;

    const GLYPH_PERI = 1;  // '.'
    const GLYPH_COL  = 2;  // ':'
    const GLYPH_DASH = 3;  // '-'
    const GLYPH_PLUS = 5;  // '+'
    const GLYPH_STAR = 6;  // '*'
    const GLYPH_DOT  = 11; // '·'
    const GLYPH_TILDE = 12; // '~'

    // Palette emphasizing redshifted receding burnt orange/crimson (#7C2D12 -> #C2410C)
    // through bright amber/gold up to incandescent white-hot Doppler peak (#FFFBEB -> #FFFFFF)
    const DISK_STOPS = [
      { t: 0.00, r: 58,  g: 16,  b: 5   }, // faint deep ember
      { t: 0.14, r: 124, g: 45,  b: 18  }, // #7C2D12 deep redshifted crimson
      { t: 0.30, r: 194, g: 65,  b: 12  }, // #C2410C burnt orange-crimson
      { t: 0.48, r: 245, g: 120, b: 11  }, // molten orange
      { t: 0.66, r: 245, g: 158, b: 11  }, // #F59E0B luminous amber
      { t: 0.82, r: 253, g: 224, b: 71  }, // #FDE047 hot solar gold
      { t: 0.93, r: 255, g: 251, b: 235 }, // #FFFBEB white-hot cream
      { t: 1.00, r: 255, g: 255, b: 255 }  // #FFFFFF peak photon core
    ];
    const DISK_TIERS = 20;
    const LUM_LUT = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      LUM_LUT[i] = Math.pow(i / 255, 0.46);
    }

    const STELLAR_STOPS = [
      { r: 148, g: 163, b: 184 }, // 0: faint cool slate starlight (#94A3B8)
      { r: 176, g: 200, b: 230 }, // 1: ice-blue starlight
      { r: 206, g: 220, b: 236 }, // 2: crisp starlight white-blue
      { r: 238, g: 244, b: 252 }, // 3: bright blue-white star / arc
      { r: 255, g: 252, b: 242 }  // 4: intense crisp starlight / Einstein arc peak
    ];

    const diskR = new Uint8Array(DISK_TIERS);
    const diskG = new Uint8Array(DISK_TIERS);
    const diskB = new Uint8Array(DISK_TIERS);
    for (let i = 0; i < DISK_TIERS; i++) {
      const rgb = lerpStops(DISK_STOPS, i / (DISK_TIERS - 1));
      diskR[i] = rgb[0];
      diskG[i] = rgb[1];
      diskB[i] = rgb[2];
    }

    const isLE = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
    function packRGBA(r, g, b, a) {
      return isLE
        ? (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
        : (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
    }

    // Schwarzschild metric parameters (Rs = 1.0)
    const Rs = 1.0;
    const bCrit = 1.5 * Math.sqrt(3) * Rs; // ~2.598076
    const RInner = 2.02 * Rs;
    const dCam = 18.0;
    const inc = 0.168;
    const sinInc = Math.sin(inc);
    const cosInc = Math.cos(inc);
    const fovScale = 5.45;
    const rEinstein = (bCrit / fovScale) * 1.48; // Einstein radius cleanly enveloping outer accretion halo
    const rShadowWorld = bCrit / fovScale;

    let cssW = 1200;
    let coreH = 480;
    let transitionH = 148;
    let cssH = 628;
    let DPR = 1;
    let cols = 524;
    let coreRows = 123;
    let cellW = 2.75;
    let cellH = 3.9;
    let cellPxW = 5;
    let cellPxH = 6;
    let bufW = 2620;
    let bufH = 738;
    let pxPerWorld = 240;
    let cxGrid = 262;
    let cyGrid = 61;
    let centerPx = 720;
    let centerPy = 240;
    let bloomW = 320;
    let bloomH = 140;
    let glowW = 120;
    let glowH = 50;

    let imgData = null;
    let imgBuf32 = null;
    let baseBgBuf32 = null;
    let glyphAlphaMasks = [];
    let diskSprites32 = new Uint32Array(0);

    // Pre-traced Schwarzschild buffers
    let activeCount = 0;
    let activeDst0 = new Uint32Array(0);
    let activeVis = new Float32Array(0);
    let h1Env = new Float32Array(0), h1S1 = new Float32Array(0), h1W1 = new Float32Array(0);
    let h1S2 = new Float32Array(0), h1W2 = new Float32Array(0), h1S3 = new Float32Array(0), h1W3 = new Float32Array(0);
    let h1InnerW = new Float32Array(0), h1Lapse = new Float32Array(0);

    let h2Env = new Float32Array(0), h2S1 = new Float32Array(0), h2W1 = new Float32Array(0);
    let h2S2 = new Float32Array(0), h2W2 = new Float32Array(0), h2S3 = new Float32Array(0), h2W3 = new Float32Array(0);
    let h2InnerW = new Float32Array(0), h2Lapse = new Float32Array(0);

    let photonArr = new Float32Array(0);
    let dopplerArr = new Float32Array(0);
    let thetaArr = new Float32Array(0);
    let ringDistArr = new Float32Array(0);

    // Deterministic PRNG
    let sSeed = 4219;
    function rand() {
      sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
      return sSeed / 4294967296;
    }

    // 340 deep-space pinpoint stars slowly drifting behind the gravitational lens -> Einstein arcs
    const BG_STAR_COUNT = 340;
    const bgStars = [];
    for (let i = 0; i < BG_STAR_COUNT; i++) {
      const centralPass = i < 120;
      const bx0 = centralPass ? (rand() * 2 - 1) * 2.15 : (rand() * 2 - 1) * 2.85;
      const by0 = centralPass ? (rand() * 2 - 1) * 0.92 : (rand() * 2 - 1) * 1.32;
      bgStars.push({
        bx0,
        by0,
        vx: -(0.014 + rand() * 0.022), // gentle background drift exposing dynamic Einstein arcs
        vy: (rand() - 0.5) * 0.005,
        phase: rand() * Math.PI * 2,
        bright: 0.24 + rand() * 0.76,
        tierCol: rand() > 0.60 ? 3 : rand() > 0.35 ? 2 : rand() > 0.18 ? 1 : 0
      });
    }

    /* Organic warped signed distance separating deep cosmic space (>0) from #F5F4F0 background (<0).
       Full-bleed 100vw horizontally (zero mobile white side-bars) with smooth gravitational curvature
       along the bottom funnel horizon and subtle top gravitational bow beneath <nav>. */
    function evalOrganicPerimeterSDF(xPx, yPx) {
      const isMobile = cssW < 640;
      const amp = isMobile ? 0.65 : 1.0;
      const dxNorm = (xPx - cssW * 0.5) / Math.max(190, cssW * 0.34);

      // Bottom curved gravity basin dipping beneath center singularity + subtle multi-scale wave
      const gravityDip = 30 * amp * Math.exp(-dxNorm * dxNorm);
      const wingLift = -20 * amp * (1.0 - Math.exp(-dxNorm * dxNorm * 0.55));
      const botNoise =
        fbm1D(xPx, 71, isMobile ? 0.65 : 1.0) * 20 * amp +
        noise1D(xPx, 28, 29) * 7 * amp;
      const botRim = clamp(coreH - 12 * amp + gravityDip + wingLift + botNoise, coreH - 46 * amp, coreH + 34 * amp);

      // Subtle upper gravitational bow dipping softly above center crown under <nav>
      const topBow = 10 * amp * Math.exp(-dxNorm * dxNorm * 1.45);
      const topNoise = fbm1D(xPx, 193, isMobile ? 0.65 : 1.0) * 4.5 * amp;
      const topRim = clamp(2.0 + topBow + topNoise, 0, 18 * amp);

      return Math.min(yPx - topRim, botRim - yPx);
    }

    function buildPerimeterLayers() {
      voidBaseCanvas.width = Math.floor(cssW * DPR);
      voidBaseCanvas.height = Math.floor(cssH * DPR);
      voidBaseCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
      voidBaseCtx.clearRect(0, 0, cssW, cssH);

      stippleEdgeCanvas.width = Math.floor(cssW * DPR);
      stippleEdgeCanvas.height = Math.floor(cssH * DPR);
      stippleEdgeCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
      stippleEdgeCtx.clearRect(0, 0, cssW, cssH);

      // 1) Continuous per-pixel analytical curvature scrim (zero vertical seams or 4x5 block steps!)
      voidBaseCtx.setTransform(1, 0, 0, 1, 0, 0);
      voidBaseCtx.clearRect(0, 0, voidBaseCanvas.width, voidBaseCanvas.height);

      const mW = Math.max(1, cssW);
      const mH = Math.max(1, cssH);
      const maskC = document.createElement('canvas');
      maskC.width = mW;
      maskC.height = mH;
      const maskCtx = maskC.getContext('2d');
      const vImg = maskCtx.createImageData(mW, mH);
      const vBuf = new Uint32Array(vImg.data.buffer);
      const sImg = maskCtx.createImageData(mW, mH);
      const sBuf = new Uint32Array(sImg.data.buffer);

      const isMobile = cssW < 640;
      const amp = isMobile ? 0.65 : 1.0;

      for (let x = 0; x < mW; x++) {
        const dxNorm = (x - cssW * 0.5) / Math.max(190, cssW * 0.34);
        const topBow = 10 * amp * Math.exp(-dxNorm * dxNorm * 1.45);
        const topNoise = fbm1D(x, 193, isMobile ? 0.65 : 1.0) * 4.5 * amp;
        const topRim = clamp(2.0 + topBow + topNoise, 0, 18 * amp);

        const gravityDip = 30 * amp * Math.exp(-dxNorm * dxNorm);
        const wingLift = -20 * amp * (1.0 - Math.exp(-dxNorm * dxNorm * 0.55));
        const botNoise = fbm1D(x, 71, isMobile ? 0.65 : 1.0) * 20 * amp + noise1D(x, 28, 29) * 7 * amp;
        const botRim = clamp(coreH - 12 * amp + gravityDip + wingLift + botNoise, coreH - 46 * amp, coreH + 34 * amp);

        const tStart = Math.floor(Math.max(0, topRim - 8));
        const tEnd = Math.ceil(Math.min(mH, topRim + 9));
        const bStart = Math.floor(Math.max(0, botRim - 24));
        const bEnd = Math.ceil(Math.min(mH, botRim + 26));

        for (let y = 0; y < mH; y++) {
          const idx = y * mW + x;
          if (y >= tStart && y <= bEnd) {
            vBuf[idx] = packRGBA(4, 4, 6, 255); // deep clean #040406 void
          }
          let whiteAlpha = 0;
          if (y < tEnd) {
            whiteAlpha = Math.round(smoothStep(topRim + 8.5, Math.max(-1, topRim - 8.5), y) * 255);
          } else if (y >= bStart) {
            whiteAlpha = y >= bEnd ? 255 : Math.round(smoothStep(botRim - 24, botRim + 26, y) * 255);
          }
          if (whiteAlpha > 0) {
            sBuf[idx] = packRGBA(245, 244, 240, whiteAlpha);
          }
        }
      }

      maskCtx.putImageData(vImg, 0, 0);
      voidBaseCtx.drawImage(maskC, 0, 0, voidBaseCanvas.width, voidBaseCanvas.height);

      stippleEdgeCtx.setTransform(1, 0, 0, 1, 0, 0);
      maskCtx.putImageData(sImg, 0, 0);
      stippleEdgeCtx.drawImage(maskC, 0, 0, stippleEdgeCanvas.width, stippleEdgeCanvas.height);
      stippleEdgeCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

      // 2) Fine multi-scale ASCII stipple dithering (# * + : · .) across the curved horizons
      const dCellW = 4;
      const dCellH = 5;
      const dCols = Math.ceil(cssW / dCellW);
      const dRows = Math.ceil(cssH / dCellH);
      stippleEdgeCtx.font = `500 6.5px ${FONT_MONO}`;
      stippleEdgeCtx.textAlign = 'center';
      stippleEdgeCtx.textBaseline = 'middle';

      for (let gy = 0; gy < dRows; gy++) {
        const cy = gy * dCellH + dCellH * 0.5;
        const fadeHalf = cy > coreH * 0.5 ? 28.0 : 9.0;

        for (let gx = 0; gx < dCols; gx++) {
          const cx = gx * dCellW + dCellW * 0.5;
          const sd = evalOrganicPerimeterSDF(cx, cy);
          const bandPos = Math.abs(sd) / fadeHalf;
          if (bandPos >= 1.35) continue;

          const j = hash2(gx + 67, gy + 113);
          const density = Math.max(0, 1.0 - bandPos * 0.72);
          if (j < density * 0.52) {
            const j2 = hash2(gx * 3 + 7, gy * 5 + 19);
            const glyph = sd > 4
              ? (j2 > 0.65 ? '+' : ':')
              : sd > -6
                ? (j2 > 0.72 ? '#' : j2 > 0.38 ? '*' : '+')
                : (j2 > 0.60 ? '·' : '.');
            const alpha = clamp(density * (0.45 + j2 * 0.45), 0.14, 0.88);
            stippleEdgeCtx.fillStyle = sd > 0
              ? `rgba(210, 210, 204, ${(alpha * 0.40).toFixed(3)})`
              : `rgba(24, 24, 22, ${alpha.toFixed(3)})`;
            stippleEdgeCtx.fillText(glyph, cx, cy);
          }
        }
      }
    }

    function buildAtlas() {
      cellPxW = 5;
      cellPxH = 6;

      bufW = cols * cellPxW;
      bufH = coreRows * cellPxH;
      gridCanvas.width = bufW;
      gridCanvas.height = bufH;
      imgData = gridCtx.createImageData(bufW, bufH);
      imgBuf32 = new Uint32Array(imgData.data.buffer);
      baseBgBuf32 = new Uint32Array(bufW * bufH);

      bloomW = Math.max(96, Math.floor(cssW * 0.28));
      bloomH = Math.max(48, Math.floor(coreH * 0.28));
      bloomCanvas.width = bloomW;
      bloomCanvas.height = bloomH;

      glowW = Math.max(40, Math.floor(cssW * 0.11));
      glowH = Math.max(20, Math.floor(coreH * 0.11));
      glowCanvas.width = glowW;
      glowCanvas.height = glowH;

      const tmpC = document.createElement('canvas');
      tmpC.width = cellPxW;
      tmpC.height = cellPxH;
      const tmpCtx = tmpC.getContext('2d');
      glyphAlphaMasks = [];

      for (let i = 0; i < ALL_GLYPHS.length; i++) {
        const ch = ALL_GLYPHS[i];
        const mask = new Uint8Array(cellPxW * cellPxH);
        if (ch !== ' ') {
          tmpCtx.clearRect(0, 0, cellPxW, cellPxH);
          tmpCtx.fillStyle = '#FFFFFF';
          tmpCtx.font = `700 6.5px ${FONT_MONO}`;
          tmpCtx.textAlign = 'center';
          tmpCtx.textBaseline = 'middle';
          tmpCtx.fillText(ch, cellPxW * 0.5, cellPxH * 0.52);
          const d = tmpCtx.getImageData(0, 0, cellPxW, cellPxH).data;
          for (let p = 0; p < mask.length; p++) {
            mask[p] = d[p * 4 + 3];
          }
        }
        glyphAlphaMasks.push(mask);
      }

      // Bake L1-cache-resident sprite table (20 tiers x 11 RAMP glyphs x 30 px = 26 KB)
      const cellPix = cellPxW * cellPxH;
      diskSprites32 = new Uint32Array(DISK_TIERS * RAMP_LEN * cellPix);
      for (let tier = 0; tier < DISK_TIERS; tier++) {
        const fr = diskR[tier];
        const fg = diskG[tier];
        const fb = diskB[tier];
        const uAlpha = tier < 4 ? 0 : Math.round(smoothStep(3, 18, tier) * 124);
        const ur = Math.round(fr * 0.64);
        const ug = Math.round(fg * 0.44);
        const ub = Math.round(fb * 0.28);
        const baseGlowPx = uAlpha > 0 ? packRGBA(ur, ug, ub, uAlpha) : 0;

        for (let g = 0; g < RAMP_LEN; g++) {
          const mask = glyphAlphaMasks[g];
          const off = (tier * RAMP_LEN + g) * cellPix;
          for (let p = 0; p < cellPix; p++) {
            const mA = mask[p];
            if (mA <= 10) {
              diskSprites32[off + p] = baseGlowPx;
            } else {
              const tM = mA / 255;
              const pr = Math.round(ur + (fr - ur) * tM);
              const pg = Math.round(ug + (fg - ug) * tM);
              const pb = Math.round(ub + (fb - ub) * tM);
              const pa = Math.max(uAlpha, mA);
              diskSprites32[off + p] = packRGBA(pr, pg, pb, pa);
            }
          }
        }
      }
    }

    // 3D Schwarzschild null-geodesic raytracer (Rs = 1.0)
    function tracePixelGeodesic(nx, ny, out) {
      const pxTgt = nx * fovScale;
      const pyTgt = ny * fovScale;

      let px = 0;
      let py = dCam * sinInc;
      let pz = dCam * cosInc;

      const tx = pxTgt;
      const ty = pyTgt * cosInc;
      const tz = -pyTgt * sinInc;

      let vx = tx - px;
      let vy = ty - py;
      let vz = tz - pz;
      const vInv = 1.0 / (Math.hypot(vx, vy, vz) || 1);
      vx *= vInv;
      vy *= vInv;
      vz *= vInv;

      const hx = py * vz - pz * vy;
      const hy = pz * vx - px * vz;
      const hz = px * vy - py * vx;
      const h2 = hx * hx + hy * hy + hz * hz;
      const hMag = Math.sqrt(h2);

      let hits = 0;
      let frontBlocking = false;
      let captured = false;

      out.r1 = 0; out.p1 = 0; out.e1 = 0;
      out.r2 = 0; out.p2 = 0; out.e2 = 0;
      out.photon = 0;
      out.doppler = 1.0;

      let r2 = px * px + py * py + pz * pz;
      let r = Math.sqrt(r2);
      let r5Inv = 1.0 / (r2 * r2 * r);
      let ax = -1.5 * Rs * h2 * px * r5Inv;
      let ay = -1.5 * Rs * h2 * py * r5Inv;
      let az = -1.5 * Rs * h2 * pz * r5Inv;

      for (let step = 0; step < 120; step++) {
        const vMag = Math.hypot(vx, vy, vz) || 1;
        const ds = clamp((r - 0.90 * Rs) * 0.13, 0.05, 0.74);
        const dt = ds / vMag;
        const halfDt = 0.5 * dt;

        const vhx = vx + ax * halfDt;
        const vhy = vy + ay * halfDt;
        const vhz = vz + az * halfDt;

        const nxP = px + vhx * dt;
        const nyP = py + vhy * dt;
        const nzP = pz + vhz * dt;

        if ((py > 0 && nyP <= 0) || (py < 0 && nyP >= 0) || py === 0) {
          const denom = Math.abs(py) + Math.abs(nyP) + 1e-12;
          const frac = Math.abs(py) / denom;
          const ix = px + (nxP - px) * frac;
          const iz = pz + (nzP - pz) * frac;
          const rEq = Math.hypot(ix, iz);

          if (rEq >= RInner) {
            const u = rEq - RInner;
            const innerEase = smoothStep(0.0, 0.52, u);
            const expGaussian = Math.exp(-u * 0.31 - u * u * 0.024);
            const pileDist = rEq - (RInner + 0.34);
            const pileUp = 1.0 + 0.62 * Math.exp(-(pileDist * pileDist) / 0.25);
            const envBase = innerEase * expGaussian * pileUp * smoothStep(0.005, 0.045, expGaussian);

            if (envBase > 0.006) {
              const phiEq = Math.atan2(iz, ix);
              if (hits === 0) {
                out.r1 = rEq;
                out.p1 = phiEq;
                out.e1 = envBase * 1.22;
                if (iz > 0 && Math.abs(ix) < bCrit * 0.96) frontBlocking = true;
                // Emphasized relativistic Doppler asymmetry: approaching left blazes, receding right redshifts
                const cosApp = -ix / Math.max(rEq, 1.32);
                out.doppler = Math.pow(clamp(1.06 + 0.62 * cosApp, 0.34, 1.78), 1.38);
                hits = 1;
              } else if (hits === 1) {
                out.r2 = rEq;
                out.p2 = phiEq;
                out.e2 = envBase * 1.12;
                hits = 2;
              }
            }
          }
        }

        px = nxP;
        py = nyP;
        pz = nzP;
        r2 = px * px + py * py + pz * pz;
        r = Math.sqrt(r2);

        if (r <= 1.015 * Rs) {
          captured = true;
          break;
        }

        r5Inv = 1.0 / (r2 * r2 * r);
        const axNew = -1.5 * Rs * h2 * px * r5Inv;
        const ayNew = -1.5 * Rs * h2 * py * r5Inv;
        const azNew = -1.5 * Rs * h2 * pz * r5Inv;

        vx = vhx + axNew * halfDt;
        vy = vhy + ayNew * halfDt;
        vz = vhz + azNew * halfDt;
        ax = axNew;
        ay = ayNew;
        az = azNew;

        if (r > 26.0 && (px * vx + py * vy + pz * vz) > 0) break;
      }

      if (!captured) {
        const dCrit = hMag - bCrit;
        if (dCrit >= -0.024) {
          // Razor-sharp inner photon ring bordering the #000000 shadow + soft secondary halo
          const innerAA = smoothStep(-0.024, 0.022, dCrit);
          const pCore = Math.exp(-((dCrit - 0.015) * (dCrit - 0.015)) / 0.0024) * 1.74;
          const pSubRing = Math.exp(-((dCrit - 0.12) * (dCrit - 0.12)) / 0.012) * 0.56;
          const pGlowOuter = Math.exp(-Math.max(0, dCrit) * 1.95 - Math.max(0, dCrit) * Math.max(0, dCrit) * 0.45) * 0.30;
          let ring = (pCore + pSubRing + pGlowOuter) * innerAA;
          if (frontBlocking && Math.abs(ny) < 0.095) ring *= 0.24;
          out.photon = ring;
          if (hits === 0) {
            const cosAppRim = -nx / Math.max(Math.hypot(nx, ny), 0.18);
            out.doppler = Math.pow(clamp(1.06 + 0.48 * cosAppRim, 0.42, 1.62), 1.32);
          }
        }
      }

      out.captured = captured;
      return hits > 0 || out.photon > 0.015;
    }

    function computeStreamlineKinematics(rDisk, phiDisk) {
      if (rDisk <= 0) {
        return { s1: 0, w1: 0, s2: 0, w2: 0, s3: 0, w3: 0, innerW: 0, lapse: 1 };
      }
      const u = Math.max(0.08, rDisk - RInner);
      const logR = Math.log(Math.max(1.2, rDisk) / 1.85);
      const invR14 = 1.0 / Math.pow(Math.max(1.3, rDisk), 1.38);
      const invR2 = 1.0 / Math.max(1.5, rDisk * rDisk);

      return {
        s1: phiDisk + 5.1 * logR + 2.45 / (u + 0.36),
        w1: 4.40 * invR14 + 2.35 * invR2,
        s2: phiDisk + 3.3 * logR + 1.35 / (u + 0.44),
        w2: 2.45 * invR14 + 0.78 * invR2,
        s3: phiDisk + 1.95 * logR,
        w3: 1.35 * invR14,
        innerW: Math.exp(-u * 0.28),
        lapse: clamp(1.0 - Rs / Math.max(Rs + 0.05, rDisk), 0.04, 1.0)
      };
    }

    // Smooth 4-layer relativistic shearing filaments
    function evalStreamlines(s1, w1, s2, w2, s3, w3, innerW, lapse, time) {
      const a1 = s1 - time * w1;
      const a2 = s2 - time * w2;
      const a3 = s3 - time * w3;

      const c1 = Math.cos(3.0 * a1 + 0.62 * Math.sin(2.0 * a1));
      const b1 = 0.5 + 0.5 * c1;
      const ridge1 = b1 * b1 * (0.35 + 0.65 * b1);

      const c2 = Math.cos(2.0 * a2 + 0.65 * Math.sin(3.0 * a2 + 0.55 * c1));
      const b2 = 0.5 + 0.5 * c2;
      const band2 = b2 * (0.48 + 0.52 * b2);

      const c3 = Math.cos(a3 + 0.55 * Math.sin(2.0 * a3));
      const band3 = 0.5 + 0.5 * c3;

      const fine = 0.5 + 0.5 * Math.cos(6.0 * a1 + 0.75 * Math.sin(3.0 * a2) - time * 0.55);
      const ripple = Math.pow(0.5 + 0.5 * Math.cos(4.0 * a1 - time * 0.68), 2.0);
      const shearCrest = ridge1 * band2 * 0.50;

      const val =
        0.06 +
        ridge1 * (0.28 + 0.44 * innerW) +
        band2 * 0.38 +
        band3 * (0.14 + 0.16 * (1.0 - innerW)) +
        fine * 0.14 * innerW +
        ripple * (0.10 + 0.14 * innerW) +
        shearCrest * (0.45 + 0.55 * lapse);

      return val > 1.56 ? 1.56 : val;
    }

    const SHADOW_RGBA = packRGBA(0, 0, 0, 255); // Pure #000000 event horizon core

    function blitIntoBuf(buf, gx, gy, charIdx, r, g, b, alphaMul = 1.0) {
      if (gx < 0 || gx >= cols || gy < 0 || gy >= coreRows || charIdx <= 0) return;
      const mask = glyphAlphaMasks[charIdx];
      const baseX = gx * cellPxW;
      const baseY = gy * cellPxH;
      for (let py = 0; py < cellPxH; py++) {
        const rowOff = (baseY + py) * bufW + baseX;
        const mOff = py * cellPxW;
        for (let px = 0; px < cellPxW; px++) {
          const a = Math.round(mask[mOff + px] * alphaMul);
          if (a > 12) {
            buf[rowOff + px] = packRGBA(r, g, b, a);
          }
        }
      }
    }

    function buildGeometry() {
      const axList = [], ayList = [], visL = [];
      const e1L = [], s1aL = [], w1aL = [], s2aL = [], w2aL = [], s3aL = [], w3aL = [], iwaL = [], lpaL = [];
      const e2L = [], s1bL = [], w1bL = [], s2bL = [], w2bL = [], s3bL = [], w3bL = [], iwbL = [], lpbL = [];
      const phL = [], dpL = [], thL = [], rdL = [];

      const res = { r1: 0, p1: 0, e1: 0, r2: 0, p2: 0, e2: 0, photon: 0, doppler: 1.0, captured: false };

      baseBgBuf32.fill(0);

      // Step 2: Raytrace Schwarzschild geodesic disk cells + overwrite interior shadow with pure #000000
      for (let y = 0; y < coreRows; y++) {
        const cyPx = (y + 0.5) * cellH;
        const ny = ((cyGrid - y) * cellH) / pxPerWorld;
        const yEdge = smoothStep(coreH - 6, coreH - 30, cyPx) * smoothStep(0, 8, cyPx);
        if (yEdge <= 0.005) continue;

        for (let x = 0; x < cols; x++) {
          const cxPx = (x + 0.5) * cellW;
          const sd = evalOrganicPerimeterSDF(cxPx, cyPx);
          const edgeFade = smoothStep(-4, 18, sd);
          if (edgeFade <= 0.005) continue;

          const nx = ((x - cxGrid) * cellW) / pxPerWorld;
          if (tracePixelGeodesic(nx, ny, res)) {
            const k1 = computeStreamlineKinematics(res.r1, res.p1);
            const k2 = computeStreamlineKinematics(res.r2, res.p2);
            const vis = yEdge * edgeFade;
            axList.push(x);
            ayList.push(y);
            visL.push(vis);

            e1L.push(res.e1 * vis);
            s1aL.push(k1.s1); w1aL.push(k1.w1);
            s2aL.push(k1.s2); w2aL.push(k1.w2);
            s3aL.push(k1.s3); w3aL.push(k1.w3);
            iwaL.push(k1.innerW); lpaL.push(k1.lapse);

            e2L.push(res.e2 * vis);
            s1bL.push(k2.s1); w1bL.push(k2.w1);
            s2bL.push(k2.s2); w2bL.push(k2.w2);
            s3bL.push(k2.s3); w3bL.push(k2.w3);
            iwbL.push(k2.innerW); lpbL.push(k2.lapse);

            phL.push(res.photon * vis);
            dpL.push(res.doppler);
            thL.push(Math.atan2(ny, nx));
            rdL.push(Math.hypot(nx, ny));
          } else if (res.captured) {
            const bx = x * cellPxW;
            const by = y * cellPxH;
            for (let py = 0; py < cellPxH; py++) {
              const rOff = (by + py) * bufW + bx;
              for (let px = 0; px < cellPxW; px++) {
                baseBgBuf32[rOff + px] = SHADOW_RGBA;
              }
            }
          }
        }
      }

      activeCount = axList.length;
      activeDst0 = new Uint32Array(activeCount);
      for (let i = 0; i < activeCount; i++) {
        activeDst0[i] = axList[i] * cellPxW + ayList[i] * cellPxH * bufW;
      }
      activeVis = new Float32Array(visL);

      h1Env = new Float32Array(e1L); h1S1 = new Float32Array(s1aL); h1W1 = new Float32Array(w1aL);
      h1S2 = new Float32Array(s2aL); h1W2 = new Float32Array(w2aL);
      h1S3 = new Float32Array(s3aL); h1W3 = new Float32Array(w3aL);
      h1InnerW = new Float32Array(iwaL); h1Lapse = new Float32Array(lpaL);

      h2Env = new Float32Array(e2L); h2S1 = new Float32Array(s1bL); h2W1 = new Float32Array(w1bL);
      h2S2 = new Float32Array(s2bL); h2W2 = new Float32Array(w2bL);
      h2S3 = new Float32Array(s3bL); h2W3 = new Float32Array(w3bL);
      h2InnerW = new Float32Array(iwbL); h2Lapse = new Float32Array(lpbL);

      photonArr = new Float32Array(phL);
      dopplerArr = new Float32Array(dpL);
      thetaArr = new Float32Array(thL);
      ringDistArr = new Float32Array(rdL);
    }

    function updateSize() {
      const rect = canvas.getBoundingClientRect();
      DPR = Math.min(window.devicePixelRatio || 1, 2);

      cssW = Math.max(300, Math.floor(rect.width || window.innerWidth || 1200));
      coreH = cssW < 640 ? 300 : cssW < 1024 ? 400 : 480;
      transitionH = cssW < 640 ? 104 : cssW < 1024 ? 128 : 148;
      cssH = coreH + transitionH;

      canvas.style.height = `${cssH}px`;
      canvas.width = Math.floor(cssW * DPR);
      canvas.height = Math.floor(cssH * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      cols = Math.max(115, Math.round(cssW / (cssW < 640 ? 2.75 : 2.8)));
      coreRows = Math.max(76, Math.round(coreH / (cssW < 640 ? 3.85 : 3.95)));
      cellW = cssW / cols;
      cellH = coreH / coreRows;

      pxPerWorld = Math.min(cssW / 4.18, coreH / 2.18);
      cxGrid = (cols - 1) * 0.5;
      cyGrid = (coreRows - 1) * 0.49;
      centerPx = (cxGrid + 0.5) * cellW;
      centerPy = (cyGrid + 0.5) * cellH;

      buildAtlas();
      buildPerimeterLayers();
      buildGeometry();
    }

    let simTime = 0;

    function renderFrame(dtSim) {
      if (!reducedMotion) {
        simTime += dtSim;
      }

      const cRect = canvas.getBoundingClientRect();
      if (cRect.bottom < -120 && simTime > 0.2) {
        return;
      }

      ctx.clearRect(0, 0, cssW, cssH);

      // 1) Draw deep clean cosmic space (#040406) interior
      ctx.drawImage(voidBaseCanvas, 0, 0, cssW, cssH);

      // Subtle spacetime glow halo confined around the black hole
      const RhPx = (bCrit / fovScale) * pxPerWorld;
      const bloomR = Math.min(coreH * 0.48, RhPx * 2.45);
      const swirlX = Math.cos(simTime * 0.55) * RhPx * 0.04;
      const swirlY = Math.sin(simTime * 0.55) * RhPx * 0.025;

      const haloBloom = ctx.createRadialGradient(
        centerPx - RhPx * 0.34 + swirlX, centerPy + RhPx * 0.03 + swirlY, RhPx * 0.78,
        centerPx, centerPy, bloomR
      );
      haloBloom.addColorStop(0.0, 'rgba(255, 224, 130, 0.0)');
      haloBloom.addColorStop(0.16, 'rgba(245, 158, 11, 0.26)');
      haloBloom.addColorStop(0.46, 'rgba(194, 65, 12, 0.14)');
      haloBloom.addColorStop(0.80, 'rgba(124, 45, 18, 0.04)');
      haloBloom.addColorStop(1.0, 'rgba(4, 4, 6, 0.0)');
      ctx.fillStyle = haloBloom;
      ctx.fillRect(0, 0, cssW, coreH - 4);

      // 2) Reset pixel buffer to clean shadow #000000 + transparent void
      imgBuf32.set(baseBgBuf32);

      // Helper to stamp a curved concentric Einstein crescent arc around (rArc, baseTheta)
      function drawEinsteinArc(rArc, baseTheta, halfSpan, starBr, sc, dimFactor) {
        if (rArc <= rShadowWorld * 1.03) return;
        const arcPxLen = rArc * pxPerWorld * (halfSpan * 2.0);
        const steps = Math.max(1, Math.min(28, Math.ceil(arcPxLen / Math.min(cellW, cellH))));
        let prevGx = -999;
        let prevGy = -999;

        for (let k = 0; k < steps; k++) {
          const u = steps === 1 ? 0 : (k / (steps - 1)) * 2 - 1; // [-1 .. +1]
          const th = baseTheta + u * halfSpan;
          const ax = rArc * Math.cos(th);
          const ay = rArc * Math.sin(th);
          const gx = Math.round((ax * pxPerWorld) / cellW + cxGrid);
          const gy = Math.round(cyGrid - (ay * pxPerWorld) / cellH);
          if (gx === prevGx && gy === prevGy) continue;
          prevGx = gx;
          prevGy = gy;
          if (gx < 1 || gx >= cols - 1 || gy < 1 || gy >= coreRows - 1) continue;
          if (evalOrganicPerimeterSDF((gx + 0.5) * cellW, (gy + 0.5) * cellH) < 4) continue;

          // Taper brightness & glyph weights smoothly toward crescent tips (· : - ~)
          const falloff = steps === 1 ? 1.0 : Math.pow(Math.max(0.05, Math.cos(u * Math.PI * 0.48)), 1.35);
          const aOut = clamp(starBr * dimFactor * falloff, 0.14, 1.0);
          let cIdx;
          if (steps === 1) {
            cIdx = starBr > 0.84 ? GLYPH_STAR : starBr > 0.60 ? GLYPH_PLUS : starBr > 0.36 ? GLYPH_DOT : GLYPH_PERI;
          } else {
            const absU = Math.abs(u);
            cIdx = absU < 0.30 ? GLYPH_TILDE : absU < 0.60 ? GLYPH_DASH : absU < 0.84 ? GLYPH_COL : GLYPH_DOT;
          }
          blitIntoBuf(imgBuf32, gx, gy, cIdx, sc.r, sc.g, sc.b, aOut);
        }
      }

      // 2a) True Relativistic Einstein Lensing of 340 Background Stars (primary + secondary inner images!)
      const wrapX = 5.7;
      const wrapY = 2.64;
      for (let s = 0; s < BG_STAR_COUNT; s++) {
        const st = bgStars[s];
        const bx = ((((st.bx0 + st.vx * simTime + wrapX * 0.5) % wrapX) + wrapX) % wrapX) - wrapX * 0.5;
        const by = ((((st.by0 + st.vy * simTime + wrapY * 0.5) % wrapY) + wrapY) % wrapY) - wrapY * 0.5;

        const tw = (0.76 + 0.24 * Math.sin(simTime * 0.65 + st.phase)) * st.bright;
        if (tw < 0.18) continue;

        const b = Math.hypot(bx, by);
        const root = Math.sqrt(b * b + 4.0 * rEinstein * rEinstein);
        const rApparent = 0.5 * (b + root);
        const baseTheta = Math.atan2(by, bx);

        // Tangential stretch factor M_tan = r_apparent / b; snaps cleanly back into pinpoint when far from R_E
        const mTan = rApparent / Math.max(b, 0.05);
        const proxToRE = mTan > 1.32 ? smoothStep(1.32, 3.8, mTan) : 0;
        const primarySpan = proxToRE > 0 ? clamp(proxToRE * 0.44, 0.04, 0.56) : 0;
        const sc = STELLAR_STOPS[proxToRE > 0.25 ? Math.min(4, st.tierCol + 1) : st.tierCol];
        const magBright = proxToRE > 0 ? Math.min(1.0, tw * (1.0 + proxToRE * 0.45)) : tw;

        drawEinsteinArc(rApparent, baseTheta, primarySpan, magBright, sc, 1.0);

        // Secondary Inner Lensed Image for stars passing behind core well (b < 0.8 * R_E)
        if (b < 0.8 * rEinstein) {
          const rInnerMag = Math.abs(0.5 * (b - root)); // 0.5 * (sqrt(b^2 + 4*R_E^2) - b)
          const innerSpan = clamp(0.10 + (1.0 - b / (0.8 * rEinstein)) * 0.28, 0.06, 0.40);
          drawEinsteinArc(rInnerMag, baseTheta + Math.PI, innerSpan, magBright, STELLAR_STOPS[Math.max(1, st.tierCol)], 0.68);
        }
      }

      // 2c) Dense 524x123 Raytraced Accretion Disk + Razor Photon Ring + Strong Doppler Beaming (@, #, %, W)
      const diskFlowT = simTime * 0.42;
      const bwStride = bufW;
      const sprites = diskSprites32;
      for (let i = 0; i < activeCount; i++) {
        let intensity = 0;
        const e1 = h1Env[i];
        if (e1 > 0.004) {
          intensity = e1 * evalStreamlines(h1S1[i], h1W1[i], h1S2[i], h1W2[i], h1S3[i], h1W3[i], h1InnerW[i], h1Lapse[i], diskFlowT);
        }
        const e2 = h2Env[i];
        if (e2 > 0.004) {
          const v2 = e2 * evalStreamlines(h2S1[i], h2W1[i], h2S2[i], h2W2[i], h2S3[i], h2W3[i], h2InnerW[i], h2Lapse[i], diskFlowT);
          intensity = v2 > intensity ? v2 + intensity * 0.18 : intensity + v2 * 0.34;
        }
        const pGlow = photonArr[i];
        if (pGlow > 0.006) {
          const th = thetaArr[i];
          const rDist = ringDistArr[i];
          const wA = 0.5 + 0.5 * Math.cos(2.0 * th - simTime * 1.10 + rDist * 5.2);
          const wB = 0.5 + 0.5 * Math.cos(4.0 * th - simTime * 1.75 - Math.sin(2.0 * th - simTime * 0.65) * 0.85);
          const wC = 0.5 + 0.5 * Math.cos(7.0 * th - simTime * 2.40 + rDist * 9.0);
          const flowMix = wA * 0.42 + wB * 0.36 + wC * 0.22;
          const ringScale = pGlow >= 0.72 ? (0.76 + 0.36 * flowMix) : (0.38 + 0.88 * flowMix);
          const pDyn = pGlow * ringScale;
          intensity = pDyn > intensity ? pDyn + intensity * 0.26 : intensity + pDyn * 0.46;
        }

        if (intensity <= 0.016) continue;
        const finalI = Math.min(2.05, intensity * dopplerArr[i] * 1.56 * activeVis[i]);
        const linI = finalI >= 1.24 ? 1.0 : finalI / 1.24;
        const lumCurve = LUM_LUT[(linI * 255) | 0];
        const cIdx = linI < 0.03 ? 1 : lumCurve >= 0.985 ? 10 : Math.max(1, Math.min(10, Math.floor(lumCurve * 10.9)));
        const isWhiteCore = (pGlow > 0.78 && lumCurve > 0.86) || (finalI > 1.72 && dopplerArr[i] > 1.38);
        const tier = isWhiteCore ? DISK_TIERS - 1 : Math.min(DISK_TIERS - 2, Math.floor(lumCurve * (DISK_TIERS - 1)));

        let d = activeDst0[i];
        let s = (tier * RAMP_LEN + cIdx) * 30;
        imgBuf32[d] = sprites[s];     imgBuf32[d + 1] = sprites[s + 1]; imgBuf32[d + 2] = sprites[s + 2]; imgBuf32[d + 3] = sprites[s + 3]; imgBuf32[d + 4] = sprites[s + 4];
        d += bwStride; s += 5;
        imgBuf32[d] = sprites[s];     imgBuf32[d + 1] = sprites[s + 1]; imgBuf32[d + 2] = sprites[s + 2]; imgBuf32[d + 3] = sprites[s + 3]; imgBuf32[d + 4] = sprites[s + 4];
        d += bwStride; s += 5;
        imgBuf32[d] = sprites[s];     imgBuf32[d + 1] = sprites[s + 1]; imgBuf32[d + 2] = sprites[s + 2]; imgBuf32[d + 3] = sprites[s + 3]; imgBuf32[d + 4] = sprites[s + 4];
        d += bwStride; s += 5;
        imgBuf32[d] = sprites[s];     imgBuf32[d + 1] = sprites[s + 1]; imgBuf32[d + 2] = sprites[s + 2]; imgBuf32[d + 3] = sprites[s + 3]; imgBuf32[d + 4] = sprites[s + 4];
        d += bwStride; s += 5;
        imgBuf32[d] = sprites[s];     imgBuf32[d + 1] = sprites[s + 1]; imgBuf32[d + 2] = sprites[s + 2]; imgBuf32[d + 3] = sprites[s + 3]; imgBuf32[d + 4] = sprites[s + 4];
        d += bwStride; s += 5;
        imgBuf32[d] = sprites[s];     imgBuf32[d + 1] = sprites[s + 1]; imgBuf32[d + 2] = sprites[s + 2]; imgBuf32[d + 3] = sprites[s + 3]; imgBuf32[d + 4] = sprites[s + 4];
      }

      // Upload grid in ONE putImageData + 2 bilinear bloom passes (zero shadowBlur!)
      gridCtx.putImageData(imgData, 0, 0);
      bloomCtx.clearRect(0, 0, bloomW, bloomH);
      bloomCtx.drawImage(gridCanvas, 0, 0, bloomW, bloomH);
      glowCtx.clearRect(0, 0, glowW, glowH);
      glowCtx.drawImage(bloomCanvas, 0, 0, glowW, glowH);

      ctx.drawImage(gridCanvas, 0, 0, cssW, coreH);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.42;
      ctx.drawImage(bloomCanvas, 0, 0, cssW, coreH);
      ctx.globalAlpha = 0.28;
      ctx.drawImage(glowCanvas, 0, 0, cssW, coreH);
      ctx.restore();

      // 3) Organic curved perimeter mask + multi-scale stipple dithering (# * + : · .) into #F5F4F0
      ctx.drawImage(stippleEdgeCanvas, 0, 0, cssW, cssH);
    }

    updateSize();
    return {
      updateSize,
      renderFrame
    };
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

    document.querySelectorAll('canvas.gargantua-canvas').forEach((c) => {
      if (c.dataset.horizonDivided) return;
      c.dataset.horizonDivided = '1';
      const divider = document.createElement('div');
      divider.className = 'ascii-rule ascii-horizon-divider';
      divider.setAttribute('aria-hidden', 'true');
      c.parentNode.insertBefore(divider, c.nextSibling);
    });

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
      const cols = measureCols(page, 120);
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

      document.querySelectorAll('.ascii-horizon-divider').forEach((el) => {
        const divCols = measureCols(el, 120);
        const lblText = '[ EVENT_HORIZON_EXIT // 0x00 ]';
        const lead = divCols >= lblText.length + 8 ? '└──' : '──';
        const trailChar = divCols >= lblText.length + 8 ? '┘' : '';
        const rem = Math.max(2, divCols - lead.length - lblText.length - trailChar.length);
        el.innerHTML =
          `<span class="ascii-dim">${lead}</span>` +
          `<span class="ascii-horizon-tag">[ EVENT_HORIZON_EXIT // <span class="ascii-horizon-addr">0x00</span> ]</span>` +
          `<span class="ascii-dim">${'─'.repeat(rem)}${trailChar}</span>`;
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

  /* ── 3. TEXT-SCRAMBLE HOVER ON NAV LINKS & PROJECT TITLES ── */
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

  /* ── 4. BOOT & 60FPS RENDER SCHEDULER ── */
  function boot() {
    const gargantua = initGargantua();
    initBoxRules();
    initTextScramble();

    if (!gargantua) return;

    function handleResize() {
      gargantua.updateSize();
      if (reducedMotion) {
        gargantua.renderFrame(0);
      }
    }

    window.addEventListener('resize', handleResize);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(handleResize);
    }

    if (reducedMotion) {
      gargantua.renderFrame(0);
      return;
    }

    let lastTs = performance.now();
    function tick(now) {
      const dt = clamp((now - lastTs) * 0.001, 0.001, 0.05);
      lastTs = now;
      gargantua.renderFrame(dt);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
