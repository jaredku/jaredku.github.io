(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  function measureCols(el, maxCols = 124) {
    const { chW } = measureCharMetrics(el);
    const avail = (el && el.clientWidth) || Math.min(window.innerWidth - 32, 960);
    return Math.max(24, Math.min(maxCols, Math.floor(avail / chW)));
  }

  /* ── 1. HIGH-DENSITY MICRO-GRID 60FPS GARGANTUA SIMULATION ── */
  function initGargantua() {
    const canvases = document.querySelectorAll('canvas.gargantua-canvas');
    if (!canvases.length) return;

    const RAMP = " .:-=+*#%@";

    // Rows 0..15: Molten fiery orange (#FF5500 / #FF7B00) -> amber-gold (#FFB300 / #FFD966) -> pure white core (#FFFFFF)
    // Rows 16..23: Stellar & infalling debris cooling/heating palette (#A8D8FF -> #FFFFFF -> #FF9E2C -> #B83B00 -> #2A0800)
    const DISK_STOPS = [
      { pos: 0.00, rgb: [28, 6, 0] },
      { pos: 0.16, rgb: [185, 42, 0] },
      { pos: 0.36, rgb: [255, 85, 0] },   // #FF5500 rich molten orange
      { pos: 0.58, rgb: [255, 123, 0] },  // #FF7B00 vivid burning orange
      { pos: 0.78, rgb: [255, 179, 0] },  // #FFB300 bright amber-gold
      { pos: 0.93, rgb: [255, 217, 102] },// #FFD966 glowing solar gold
      { pos: 1.00, rgb: [255, 255, 255] } // #FFFFFF pure white (photon ring & Doppler core only)
    ];
    const STELLAR_STOPS = [
      [110, 182, 255], // 16: cool distant blue starlight
      [168, 216, 255], // 17: cool captured star (#A8D8FF)
      [224, 242, 255], // 18: crisp blue-white (#E0F2FF)
      [255, 255, 255], // 19: blazing white compressed star (#FFFFFF)
      [255, 214, 126], // 20: superheated tidal gold
      [255, 158, 44],  // 21: molten orange-gold joining accretion stream (#FF9E2C)
      [184, 59, 0],    // 22: gravitationally redshifted ember (#B83B00)
      [48, 11, 1]      // 23: fading into event horizon shadow
    ];

    const DISK_TIERS = 16;
    const TOTAL_TIERS = DISK_TIERS + STELLAR_STOPS.length; // 24 total sprite rows
    const TIER_COLORS = [];
    const TIER_GLOWS = [];

    for (let tIdx = 0; tIdx < DISK_TIERS; tIdx++) {
      const p = tIdx / (DISK_TIERS - 1);
      let s0 = DISK_STOPS[0];
      let s1 = DISK_STOPS[DISK_STOPS.length - 1];
      for (let s = 0; s < DISK_STOPS.length - 1; s++) {
        if (p >= DISK_STOPS[s].pos && p <= DISK_STOPS[s + 1].pos) {
          s0 = DISK_STOPS[s];
          s1 = DISK_STOPS[s + 1];
          break;
        }
      }
      const span = Math.max(1e-6, s1.pos - s0.pos);
      const u = (p - s0.pos) / span;
      const r = Math.round(s0.rgb[0] + (s1.rgb[0] - s0.rgb[0]) * u);
      const g = Math.round(s0.rgb[1] + (s1.rgb[1] - s0.rgb[1]) * u);
      const b = Math.round(s0.rgb[2] + (s1.rgb[2] - s0.rgb[2]) * u);
      TIER_COLORS.push(`rgb(${r},${g},${b})`);
      TIER_GLOWS.push(`rgba(${r},${g},${b},${(0.42 + 0.56 * p).toFixed(2)})`);
    }

    for (let sIdx = 0; sIdx < STELLAR_STOPS.length; sIdx++) {
      const [r, g, b] = STELLAR_STOPS[sIdx];
      TIER_COLORS.push(`rgb(${r},${g},${b})`);
      TIER_GLOWS.push(`rgba(${r},${g},${b},0.62)`);
    }

    function clamp(v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    }

    function smoothStep(edge0, edge1, x) {
      const u = clamp((x - edge0) / (edge1 - edge0), 0, 1);
      return u * u * (3 - 2 * u);
    }

    canvases.forEach((canvas) => {
      const ctx = canvas.getContext('2d', { alpha: true });
      const DPR = Math.min(window.devicePixelRatio || 1, 2);

      let cssW = 1200;
      let coreH = 480;
      let transitionH = 148;
      let cssH = coreH + transitionH;
      let cellW = 4.2;
      let cellH = 6.2;
      let cols = 285;
      let coreRows = 77;
      let rows = 101;
      let pxPerWorld = 200;

      // Offscreen sprite sheet + quarter-res dynamic phosphor heat-bloom canvas
      const atlasCanvas = document.createElement('canvas');
      const atlasCtx = atlasCanvas.getContext('2d');
      const bloomCanvas = document.createElement('canvas');
      const bloomCtx = bloomCanvas.getContext('2d');

      // Offscreen Bayer-style ASCII dither transition layers
      const voidMaskCanvas = document.createElement('canvas');
      const voidMaskCtx = voidMaskCanvas.getContext('2d');
      const ditherStaticCanvas = document.createElement('canvas');
      const ditherStaticCtx = ditherStaticCanvas.getContext('2d');

      const BAYER_8 = [
        [ 0, 32,  8, 40,  2, 34, 10, 42],
        [48, 16, 56, 24, 50, 18, 58, 26],
        [12, 44,  4, 36, 14, 46,  6, 38],
        [60, 28, 52, 20, 62, 30, 54, 22],
        [ 3, 35, 11, 43,  1, 33,  9, 41],
        [51, 19, 59, 27, 49, 17, 57, 25],
        [15, 47,  7, 39, 13, 45,  5, 37],
        [63, 31, 55, 23, 61, 29, 53, 21]
      ];

      let dCellW = 6.6;
      let dCellH = 10.0;
      let dCols = 182;
      let dRows = 63;

      function hash1(n) {
        let x = (n ^ 0x9e3779b9) >>> 0;
        x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
        x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
        return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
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

      function hash2(ix, iy) {
        return hash1(((ix * 73856093) ^ (iy * 19349663)) >>> 0);
      }
      let bloomW = 300;
      let bloomH = 120;
      let tileW = 9;
      let tileH = 13;
      let padPx = 4;
      let slotW = 17;
      let slotH = 21;
      let padCssX = 2;
      let padCssY = 2;

      // Relativistic Schwarzschild physics parameters (Rs = 1.0)
      const Rs = 1.0;
      const bCrit = 1.5 * Math.sqrt(3) * Rs; // ~2.598076 critical impact parameter
      const RInner = 2.02 * Rs;
      const dCam = 18.0;
      const inc = 0.165;
      const sinInc = Math.sin(inc);
      const cosInc = Math.cos(inc);
      const fovScale = 5.45;

      // Pre-traced 3-layer polar streamline buffers for active screen cells
      let activeCount = 0;
      let activeX = new Uint16Array(0);
      let activeY = new Uint16Array(0);
      let h1Env = new Float32Array(0);
      let h1Phi = new Float32Array(0);
      let h1S1 = new Float32Array(0), h1W1 = new Float32Array(0);
      let h1S2 = new Float32Array(0), h1W2 = new Float32Array(0);
      let h1S3 = new Float32Array(0), h1W3 = new Float32Array(0);
      let h1InnerWeight = new Float32Array(0);
      let h1Lapse = new Float32Array(0);

      let h2Env = new Float32Array(0);
      let h2Phi = new Float32Array(0);
      let h2S1 = new Float32Array(0), h2W1 = new Float32Array(0);
      let h2S2 = new Float32Array(0), h2W2 = new Float32Array(0);
      let h2S3 = new Float32Array(0), h2W3 = new Float32Array(0);
      let h2InnerWeight = new Float32Array(0);
      let h2Lapse = new Float32Array(0);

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

      // ── 280+ PARTICLE SYSTEM: 165 background stars + 140 orbiting/infalling stars, clusters & dust motes ──
      const BG_STAR_COUNT = 165;
      const bgStars = [];
      for (let i = 0; i < BG_STAR_COUNT; i++) {
        const rx = (rand() * 2 - 1) * 2.45;
        const ry = (rand() * 2 - 1) * 1.12;
        bgStars.push({
          x: rx,
          y: ry,
          phase: rand() * Math.PI * 2,
          bright: 0.30 + rand() * 0.70,
          isBlue: rand() < 0.62
        });
      }

      // Dynamic captured bodies: 9 wandering star clusters (3 stars each = 27) + 18 lone captured stars + 95 dust/debris motes = 140
      const DYNAMIC_COUNT = 140;
      const capturedPool = [];

      function spawnCapturedBody(m, initialSeedProgress) {
        const isCluster = m.clusterId >= 0;
        m.rSemi = initialSeedProgress ? (1.14 + rand() * 13.0) : (12.0 + rand() * 3.2);
        if (isCluster && m.clusterMember > 0) {
          const leader = capturedPool[m.clusterId * 3];
          m.rSemi = Math.max(1.16, leader.rSemi + (rand() - 0.5) * 0.9);
          m.phi = leader.phi + (rand() - 0.5) * 0.22;
          m.peri = leader.peri + (rand() - 0.5) * 0.15;
          m.ecc0 = clamp(leader.ecc0 + (rand() - 0.5) * 0.08, 0.18, 0.56);
          m.tiltY = clamp(leader.tiltY + (rand() - 0.5) * 0.08, -0.45, 0.45);
          m.tiltPhase = leader.tiltPhase + (rand() - 0.5) * 0.20;
        } else {
          m.phi = rand() * Math.PI * 2;
          m.peri = rand() * Math.PI * 2;
          m.ecc0 = m.isStar ? (0.24 + rand() * 0.32) : (0.16 + rand() * 0.28);
          m.tiltY = m.isStar ? (rand() * 2 - 1) * 0.38 : (rand() * 2 - 1) * 0.10;
          m.tiltPhase = rand() * Math.PI * 2;
        }
        m.infallRate = m.isStar ? (0.85 + rand() * 0.45) : (0.95 + rand() * 0.60);
        m.lum = m.isStar ? (0.82 + rand() * 0.35) : (0.55 + rand() * 0.45);
        m.spawnR = initialSeedProgress ? 14.8 : m.rSemi;
        m.horizonTimer = 0;
      }

      for (let i = 0; i < DYNAMIC_COUNT; i++) {
        const isClusterMember = i < 27;
        const isStar = i < 45;
        const body = {
          id: i,
          clusterId: isClusterMember ? Math.floor(i / 3) : -1,
          clusterMember: isClusterMember ? (i % 3) : 0,
          isStar,
          rSemi: 8.0,
          phi: 0,
          peri: 0,
          ecc0: 0.3,
          tiltY: 0,
          tiltPhase: 0,
          infallRate: 1.0,
          lum: 1.0,
          spawnR: 12.0,
          horizonTimer: 0
        };
        capturedPool.push(body);
        spawnCapturedBody(body, true);
      }

      function buildAtlas() {
        tileW = Math.ceil(cellW * DPR);
        tileH = Math.ceil(cellH * DPR);
        padPx = Math.ceil(3.0 * DPR);
        slotW = tileW + padPx * 2;
        slotH = tileH + padPx * 2;
        padCssX = padPx / DPR;
        padCssY = padPx / DPR;

        bloomW = Math.max(80, Math.floor(cssW * 0.25));
        bloomH = Math.max(40, Math.floor(coreH * 0.25));
        bloomCanvas.width = bloomW;
        bloomCanvas.height = bloomH;

        atlasCanvas.width = RAMP.length * slotW;
        atlasCanvas.height = TOTAL_TIERS * slotH;
        atlasCtx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);

        const fontSize = Math.max(8, Math.round(cellH * 0.96 * DPR));
        atlasCtx.font = `600 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
        atlasCtx.textAlign = 'center';
        atlasCtx.textBaseline = 'middle';

        for (let tier = 0; tier < TOTAL_TIERS; tier++) {
          atlasCtx.fillStyle = TIER_COLORS[tier];
          if (tier < DISK_TIERS && tier >= 2) {
            atlasCtx.shadowColor = tier >= 12 ? TIER_GLOWS[tier] : 'rgba(255, 110, 0, 0.6)';
            atlasCtx.shadowBlur = (1.2 + ((tier - 2) / 13) * 3.8) * DPR;
          } else if (tier >= DISK_TIERS + 1 && tier <= DISK_TIERS + 5) {
            atlasCtx.shadowColor = TIER_GLOWS[tier];
            atlasCtx.shadowBlur = 2.2 * DPR;
          } else {
            atlasCtx.shadowBlur = 0;
          }

          const cy = tier * slotH + slotH * 0.52;
          for (let c = 1; c < RAMP.length; c++) {
            atlasCtx.fillText(RAMP[c], c * slotW + slotW * 0.5, cy);
          }
        }
      }

      // Trace a single 3D Schwarzschild null geodesic (d2P/dlambda2 = -1.5 * Rs * h^2 * P / r^5)
      // Computes continuous exponential-Gaussian falloff (NO hard radial cutoff clamps!)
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

        for (let step = 0; step < 115; step++) {
          const vMag = Math.hypot(vx, vy, vz) || 1;
          const ds = clamp((r - 0.90 * Rs) * 0.135, 0.055, 0.78);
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

            // Inner horizon lip only; outer envelope dissolves naturally with exponential-Gaussian decay
            if (rEq >= RInner) {
              const u = rEq - RInner;
              const innerEase = smoothStep(0.0, 0.55, u);
              const expGaussian = Math.exp(-u * 0.34 - u * u * 0.022);
              const pileDist = rEq - (RInner + 0.34);
              const pileUp = 1.0 + 0.58 * Math.exp(-(pileDist * pileDist) / 0.26);
              const envBase = innerEase * expGaussian * pileUp;

              if (envBase > 0.010) {
                const phiEq = Math.atan2(iz, ix);

                if (hits === 0) {
                  out.r1 = rEq;
                  out.p1 = phiEq;
                  out.e1 = envBase * 1.18;
                  if (iz > 0 && Math.abs(ix) < bCrit * 0.96) {
                    frontBlocking = true;
                  }
                  const cosApp = -ix / Math.max(rEq, 1.4);
                  out.doppler = Math.pow(clamp(1.04 + 0.44 * cosApp, 0.44, 1.62), 1.32);
                  hits = 1;
                } else if (hits === 1) {
                  out.r2 = rEq;
                  out.p2 = phiEq;
                  out.e2 = envBase * 1.04;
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

          if (r > 26.0 && (px * vx + py * vy + pz * vz) > 0) {
            break;
          }
        }

        // Seamless exponential-Gaussian photon ring + outer gravitational lensing glow
        if (!captured) {
          const dCrit = hMag - bCrit;
          if (dCrit >= -0.025) {
            const innerAA = smoothStep(-0.025, 0.032, dCrit);
            const pCore = Math.exp(-((dCrit - 0.022) * (dCrit - 0.022)) / 0.0052) * 1.48;
            const pEcho = Math.exp(-((dCrit - 0.17) * (dCrit - 0.17)) / 0.016) * 0.44;
            const pGlowOuter = Math.exp(-Math.max(0, dCrit) * 2.6 - Math.max(0, dCrit) * Math.max(0, dCrit) * 0.55) * 0.22;
            let ring = (pCore + pEcho + pGlowOuter) * innerAA;
            if (frontBlocking && Math.abs(ny) < 0.095) {
              ring *= 0.24;
            }
            out.photon = ring;
            if (hits === 0) {
              const cosAppRim = -nx / Math.max(Math.hypot(nx, ny), 0.18);
              out.doppler = Math.pow(clamp(1.04 + 0.36 * cosAppRim, 0.55, 1.48), 1.28);
            }
          }
        }

        return hits > 0 || out.photon > 0.015;
      }

      // Precompute 3 distinct streamline speeds & logarithmic spiral windings directly in tilted polar (r, phi)
      function computeStreamlineKinematics(rDisk, phiDisk) {
        if (rDisk <= 0) {
          return { phi: 0, s1: 0, w1: 0, s2: 0, w2: 0, s3: 0, w3: 0, innerW: 0, lapse: 1 };
        }
        const u = Math.max(0.08, rDisk - RInner);
        const logR = Math.log(Math.max(1.2, rDisk) / 1.85);
        const invR14 = 1.0 / Math.pow(Math.max(1.3, rDisk), 1.38);
        const invR2 = 1.0 / Math.max(1.5, rDisk * rDisk);

        // Layer 1 (fastest): inner relativistic filaments + frame dragging
        const s1 = phiDisk + 5.1 * logR + 2.45 / (u + 0.36);
        const w1 = 4.40 * invR14 + 2.35 * invR2;

        // Layer 2 (medium): mid-disk Keplerian ribbons shearing smoothly under Layer 1
        const s2 = phiDisk + 3.3 * logR + 1.35 / (u + 0.44);
        const w2 = 2.45 * invR14 + 0.78 * invR2;

        // Layer 3 (slowest): broad outer trailing spiral arms
        const s3 = phiDisk + 1.95 * logR;
        const w3 = 1.35 * invR14;

        const innerW = Math.exp(-u * 0.28);
        const lapse = clamp(1.0 - Rs / Math.max(Rs + 0.05, rDisk), 0.04, 1.0);
        return { phi: phiDisk, s1, w1, s2, w2, s3, w3, innerW, lapse };
      }

      function buildGeometry() {
        const axList = [], ayList = [];
        const e1L = [], p1L = [], s1aL = [], w1aL = [], s2aL = [], w2aL = [], s3aL = [], w3aL = [], iwaL = [], lpaL = [];
        const e2L = [], p2L = [], s1bL = [], w1bL = [], s2bL = [], w2bL = [], s3bL = [], w3bL = [], iwbL = [], lpbL = [];
        const phL = [], dpL = [], thL = [], rdL = [];

        const cxGrid = (cols - 1) * 0.5;
        const cyGrid = (coreRows - 1) * 0.5;
        const res = { r1: 0, p1: 0, e1: 0, r2: 0, p2: 0, e2: 0, photon: 0, doppler: 1.0 };

        for (let y = 0; y < coreRows; y++) {
          const ny = ((cyGrid - y) * cellH) / pxPerWorld;
          // Only feather very top/bottom 5% of core banner vertically if extreme halo wisps reach ceiling
          const yEdgeRatio = Math.abs(y - cyGrid) / (coreRows * 0.5);
          const edgeV = smoothStep(1.0, 0.90, yEdgeRatio);
          if (edgeV <= 0.004) continue;

          for (let x = 0; x < cols; x++) {
            const nx = ((x - cxGrid) * cellW) / pxPerWorld;

            // Trace across ALL widths so the outer disk dissolves smoothly over the entire 100vw span
            if (tracePixelGeodesic(nx, ny, res)) {
              const k1 = computeStreamlineKinematics(res.r1, res.p1);
              const k2 = computeStreamlineKinematics(res.r2, res.p2);
              axList.push(x); ayList.push(y);
              e1L.push(res.e1 * edgeV); p1L.push(k1.phi);
              s1aL.push(k1.s1); w1aL.push(k1.w1);
              s2aL.push(k1.s2); w2aL.push(k1.w2);
              s3aL.push(k1.s3); w3aL.push(k1.w3);
              iwaL.push(k1.innerW); lpaL.push(k1.lapse);

              e2L.push(res.e2 * edgeV); p2L.push(k2.phi);
              s1bL.push(k2.s1); w1bL.push(k2.w1);
              s2bL.push(k2.s2); w2bL.push(k2.w2);
              s3bL.push(k2.s3); w3bL.push(k2.w3);
              iwbL.push(k2.innerW); lpbL.push(k2.lapse);

              phL.push(res.photon * edgeV);
              dpL.push(res.doppler);
              thL.push(Math.atan2(ny, nx));
              rdL.push(Math.hypot(nx, ny));
            }
          }
        }

        activeCount = axList.length;
        activeX = new Uint16Array(axList);
        activeY = new Uint16Array(ayList);
        h1Env = new Float32Array(e1L); h1Phi = new Float32Array(p1L);
        h1S1 = new Float32Array(s1aL); h1W1 = new Float32Array(w1aL);
        h1S2 = new Float32Array(s2aL); h1W2 = new Float32Array(w2aL);
        h1S3 = new Float32Array(s3aL); h1W3 = new Float32Array(w3aL);
        h1InnerWeight = new Float32Array(iwaL); h1Lapse = new Float32Array(lpaL);

        h2Env = new Float32Array(e2L); h2Phi = new Float32Array(p2L);
        h2S1 = new Float32Array(s1bL); h2W1 = new Float32Array(w1bL);
        h2S2 = new Float32Array(s2bL); h2W2 = new Float32Array(w2bL);
        h2S3 = new Float32Array(s3bL); h2W3 = new Float32Array(w3bL);
        h2InnerWeight = new Float32Array(iwbL); h2Lapse = new Float32Array(lpbL);

        photonArr = new Float32Array(phL);
        dopplerArr = new Float32Array(dpL);
        thetaArr = new Float32Array(thL);
        ringDistArr = new Float32Array(rdL);
      }

      function evalHorizonY(xPx) {
        const ampScale = cssW < 640 ? 0.68 : 1.0;
        const dxNorm = (xPx - cssW * 0.5) / Math.max(180, cssW * 0.30);
        const centerCradle = 24 * ampScale * Math.exp(-dxNorm * dxNorm);
        const wingLift = -22 * ampScale * (1.0 - Math.exp(-dxNorm * dxNorm * 0.55));
        const ridge =
          noise1D(xPx, 240, 11) * 24 * ampScale +
          noise1D(xPx, 92, 29) * 16 * ampScale +
          noise1D(xPx, 34, 47) * 9 * ampScale +
          noise1D(xPx, 13, 83) * 4.5 * ampScale;
        const baseY = coreH - 28 * ampScale;
        return clamp(
          baseY + centerCradle + wingLift + ridge,
          coreH - 68 * ampScale,
          coreH + 26 * ampScale
        );
      }

      function evalBandDepth(xPx) {
        const swell =
          noise1D(xPx, 175, 61) * (transitionH * 0.17) +
          noise1D(xPx, 52, 97) * (transitionH * 0.10);
        return clamp(transitionH * 0.58 + swell, transitionH * 0.38, transitionH * 0.84);
      }

      function buildTransitionLayers() {
        dCellW = cssW < 640 ? 5.8 : 6.6;
        dCellH = cssW < 640 ? 8.8 : 10.0;
        dCols = Math.ceil(cssW / dCellW);
        dRows = Math.ceil(cssH / dCellH);

        voidMaskCanvas.width = Math.floor(cssW * DPR);
        voidMaskCanvas.height = Math.floor(cssH * DPR);
        voidMaskCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
        voidMaskCtx.clearRect(0, 0, cssW, cssH);

        ditherStaticCanvas.width = Math.floor(cssW * DPR);
        ditherStaticCanvas.height = Math.floor(cssH * DPR);
        ditherStaticCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ditherStaticCtx.clearRect(0, 0, cssW, cssH);

        const horizonByCol = new Float32Array(dCols);
        let minHorizon = cssH;
        for (let gx = 0; gx < dCols; gx++) {
          const cx = (gx + 0.5) * dCellW;
          const hy = evalHorizonY(cx);
          horizonByCol[gx] = hy;
          if (hy < minHorizon) minHorizon = hy;
        }

        const solidEndRow = Math.max(0, Math.floor((minHorizon - 30) / dCellH));
        voidMaskCtx.fillStyle = '#000000';
        if (solidEndRow > 0) {
          const solidEndY = Math.round(solidEndRow * dCellH);
          voidMaskCtx.fillRect(0, 0, cssW, solidEndY);
        }

        const fontSize = Math.max(7, Math.round(dCellH * 0.96));
        ditherStaticCtx.font = `600 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
        ditherStaticCtx.textAlign = 'center';
        ditherStaticCtx.textBaseline = 'middle';

        for (let gy = solidEndRow; gy < dRows; gy++) {
          const y0 = Math.round(gy * dCellH);
          const y1 = Math.round((gy + 1) * dCellH);
          const ch = Math.max(1, y1 - y0);
          const cy = (y0 + y1) * 0.5;

          for (let gx = 0; gx < dCols; gx++) {
            const x0 = Math.round(gx * dCellW);
            const x1 = Math.round((gx + 1) * dCellW);
            const cw = Math.max(1, x1 - x0);
            const cx = (x0 + x1) * 0.5;

            const hy = horizonByCol[gx];
            const bd = evalBandDepth(cx);
            const u = (cy - hy) / bd;

            if (u <= -0.18) {
              voidMaskCtx.fillRect(x0, y0, cw, ch);
              continue;
            }
            if (u > 1.06) continue;

            const d = Math.pow(clamp(1.0 - smoothStep(-0.18, 1.02, u), 0, 1), 1.08);
            const bayer = (BAYER_8[gy & 7][gx & 7] + 0.5) / 64.0;
            const jitter = (hash2(gx, gy) - 0.5) * 0.06;
            const eff = d + (bayer - 0.5) * 0.20 + jitter;

            if (eff >= 0.88) {
              voidMaskCtx.fillRect(x0, y0, cw, ch);
            } else if (eff >= 0.68) {
              // Negative-space perforation inside black void edge for seamless luminance continuity
              voidMaskCtx.fillRect(x0, y0, cw, ch);
              let invGlyph = '.';
              let invAlpha = 0.68;
              if (eff < 0.72) {
                invGlyph = '*'; invAlpha = 0.88;
              } else if (eff < 0.77) {
                invGlyph = '+'; invAlpha = 0.82;
              } else if (eff < 0.82) {
                invGlyph = ':'; invAlpha = 0.76;
              }
              ditherStaticCtx.fillStyle = `rgba(245,244,240,${invAlpha})`;
              ditherStaticCtx.fillText(invGlyph, cx, cy);
            } else {
              // Positive-space Bayer ASCII dithering (@ % # * + : . ) revealing #F5F4F0 paper underneath
              const tEff = clamp(eff / 0.68, 0, 1);
              let glyph = '';
              let color = '#1A1A1A';
              if (tEff > 0.84) {
                glyph = '@'; color = '#0A0A0A';
              } else if (tEff > 0.70) {
                glyph = '%'; color = '#141414';
              } else if (tEff > 0.56) {
                glyph = '#'; color = '#1A1A1A';
              } else if (tEff > 0.42) {
                glyph = '*'; color = '#262624';
              } else if (tEff > 0.28) {
                glyph = '+'; color = '#383835';
              } else if (tEff > 0.16) {
                glyph = ':'; color = '#545450';
              } else if (tEff > 0.05) {
                glyph = '.'; color = '#787873';
              }
              if (glyph) {
                ditherStaticCtx.fillStyle = color;
                ditherStaticCtx.fillText(glyph, cx, cy);
              }
            }
          }
        }
      }

      function updateSize() {
        const rect = canvas.getBoundingClientRect();
        cssW = Math.max(300, Math.floor(rect.width || window.innerWidth || 1200));
        coreH = cssW < 640 ? 300 : cssW < 1024 ? 400 : 480;
        transitionH = cssW < 640 ? 104 : cssW < 1024 ? 128 : 148;
        cssH = coreH + transitionH;

        canvas.style.height = cssH + 'px';
        canvas.width = Math.floor(cssW * DPR);
        canvas.height = Math.floor(cssH * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

        cellW = cssW < 640 ? 3.8 : 4.2;
        cellH = cssW < 640 ? 5.6 : 6.2;
        cols = Math.floor(cssW / cellW);
        coreRows = Math.floor(coreH / cellH);
        rows = Math.floor(cssH / cellH);

        pxPerWorld = Math.min((cols * cellW) / 4.35, (coreRows * cellH) / 2.25);

        buildAtlas();
        buildGeometry();
        buildTransitionLayers();
      }

      updateSize();
      window.addEventListener('resize', updateSize);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(updateSize);
      }

      // True 3-layer polar streamline advection (zero Cartesian jitter, silky shearing orbital arms)
      function evalStreamlines(s1, w1, s2, w2, s3, w3, innerW, lapse, time) {
        const a1 = s1 - time * w1;
        const a2 = s2 - time * w2;
        const a3 = s3 - time * w3;

        // Layer 1: fast tight 3-arm relativistic inner spiral ribbons
        const c1 = Math.cos(3.0 * a1 + 0.62 * Math.sin(2.0 * a1));
        const b1 = 0.5 + 0.5 * c1;
        const ridge1 = b1 * b1 * (0.35 + 0.65 * b1);

        // Layer 2: mid-speed 2-arm + harmonic Keplerian streams shearing smoothly against Layer 1
        const c2 = Math.cos(2.0 * a2 + 0.65 * Math.sin(3.0 * a2 + 0.55 * c1));
        const b2 = 0.5 + 0.5 * c2;
        const band2 = b2 * (0.48 + 0.52 * b2);

        // Layer 3: broad outer billowing trailing spiral plume
        const c3 = Math.cos(a3 + 0.55 * Math.sin(2.0 * a3));
        const band3 = 0.5 + 0.5 * c3;

        // Traveling high-frequency plasma ripples orbiting fast near the photon sphere
        const ripple = Math.pow(0.5 + 0.5 * Math.cos(4.0 * a1 - time * 1.45), 2.0);

        // Differential overtaking highlight where inner fast ribbon crosses mid Keplerian stream
        const shearCrest = ridge1 * band2 * 0.48;

        const val =
          0.05 +
          ridge1 * (0.28 + 0.44 * innerW) +
          band2 * 0.40 +
          band3 * (0.14 + 0.16 * (1.0 - innerW)) +
          ripple * (0.12 + 0.16 * innerW) +
          shearCrest * (0.45 + 0.55 * lapse);

        return val > 1.52 ? 1.52 : val;
      }

      // Compute instantaneous radius on a circularizing decaying ellipse
      function evalBodyRadius(m, rSemi, phi) {
        const ecc = m.ecc0 * smoothStep(1.18, 6.2, rSemi);
        return clamp(
          (rSemi * (1.0 - ecc * ecc)) / (1.0 + ecc * Math.cos(phi - m.peri)),
          1.015 * Rs,
          17.5
        );
      }

      // Project a 3D orbital point (r, phi, tilt) through camera inclination + behind-shadow lensing
      function projectBodyCoords(m, r, phi, cxGrid, cyGrid, starRh) {
        const px3 = r * Math.cos(phi);
        const pz3 = r * Math.sin(phi);
        const py3 = m.tiltY * r * Math.sin(phi + m.tiltPhase) * smoothStep(1.15, 4.2, r);

        const sx3 = px3 / fovScale;
        const sy3 = (py3 * cosInc - pz3 * sinInc) / fovScale;

        const b = Math.hypot(sx3, sy3);
        const behindW = smoothStep(0.55, -2.8, pz3);
        const rLensed = b + behindW * (0.5 * (b + Math.sqrt(b * b + 4.0 * starRh * starRh * 1.08)) - b);
        const lScale = b > 1e-4 ? rLensed / b : 1.0;

        const nx = sx3 * lScale;
        const ny = sy3 * lScale;
        return {
          nx,
          ny,
          px3,
          pz3,
          b,
          col: Math.round((nx * pxPerWorld) / cellW + cxGrid),
          row: Math.round(cyGrid - (ny * pxPerWorld) / cellH)
        };
      }

      let t = 0;

      function renderFrame() {
        ctx.clearRect(0, 0, cssW, cssH);
        const voidFillH = Math.min(cssH, coreH + 46);
        ctx.fillStyle = '#040404';
        ctx.fillRect(0, 0, cssW, voidFillH);

        const cxPx = cssW * 0.5;
        const cyPx = coreH * 0.5;
        const RhPx = (bCrit / fovScale) * pxPerWorld;
        // Ambient fiery orange-gold halo & disk phosphor glow base with subtle orbital drift
        const bloomR = Math.min(coreH * 0.48, RhPx * 2.48);
        const swirlX = Math.cos(t * 0.85) * RhPx * 0.055;
        const swirlY = Math.sin(t * 0.85) * RhPx * 0.032;
        const haloBloom = ctx.createRadialGradient(
          cxPx - RhPx * 0.34 + swirlX, cyPx + RhPx * 0.03 + swirlY, RhPx * 0.84,
          cxPx, cyPx, bloomR
        );
        haloBloom.addColorStop(0.0, 'rgba(255, 195, 50, 0.0)');
        haloBloom.addColorStop(0.14, 'rgba(255, 123, 0, 0.32)');
        haloBloom.addColorStop(0.42, 'rgba(255, 85, 0, 0.16)');
        haloBloom.addColorStop(0.75, 'rgba(165, 42, 0, 0.05)');
        haloBloom.addColorStop(1.0, 'rgba(4, 4, 4, 0.0)');
        ctx.fillStyle = haloBloom;
        ctx.fillRect(0, 0, cssW, coreH);

        const flareR = Math.min(coreH * 0.44, RhPx * 1.55);
        const dopplerFlare = ctx.createRadialGradient(
          cxPx - RhPx * 0.92, cyPx + RhPx * 0.04, RhPx * 0.08,
          cxPx - RhPx * 0.72, cyPx + RhPx * 0.04, flareR
        );
        dopplerFlare.addColorStop(0.0, 'rgba(255, 196, 68, 0.25)');
        dopplerFlare.addColorStop(0.45, 'rgba(255, 110, 0, 0.11)');
        dopplerFlare.addColorStop(1.0, 'rgba(4, 4, 4, 0.0)');
        ctx.fillStyle = dopplerFlare;
        ctx.fillRect(0, 0, cssW, coreH);

        ctx.save();
        ctx.translate(cxPx - RhPx * 0.18, cyPx + RhPx * 0.08);
        ctx.scale(2.18, 0.56);
        const diskGlow = ctx.createRadialGradient(0, 0, RhPx * 0.50, 0, 0, RhPx * 1.88);
        diskGlow.addColorStop(0.0, 'rgba(255, 145, 16, 0.20)');
        diskGlow.addColorStop(0.48, 'rgba(255, 85, 0, 0.11)');
        diskGlow.addColorStop(1.0, 'rgba(4, 4, 4, 0.0)');
        ctx.fillStyle = diskGlow;
        ctx.fillRect(-RhPx * 2.0, -RhPx * 2.0, RhPx * 4.0, RhPx * 4.0);
        ctx.restore();

        bloomCtx.clearRect(0, 0, bloomW, bloomH);
        const bwScale = bloomW / cssW;
        const bhScale = bloomH / coreH;
        const bwCell = Math.max(1.5, cellW * bwScale * 1.35);
        const bhCell = Math.max(1.5, cellH * bhScale * 1.35);

        const offsetX = (cssW - cols * cellW) * 0.5;
        const offsetY = (coreH - coreRows * cellH) * 0.5;
        const cxGrid = (cols - 1) * 0.5;
        const cyGrid = (coreRows - 1) * 0.5;
        const starRh = bCrit / fovScale;

        // 1. 165 distant background stars (lensed cleanly outside shadow, soft blue/white tones)
        for (let s = 0; s < BG_STAR_COUNT; s++) {
          const st = bgStars[s];
          const sr = Math.hypot(st.x, st.y);
          if (sr < starRh * 1.12) continue;
          const deflect = 1.0 + 0.068 / (sr * sr + 0.04);
          const xNorm = st.x * deflect;
          const yNorm = st.y * deflect;
          const sx = Math.round((xNorm * pxPerWorld) / cellW + cxGrid);
          const sy = Math.round(cyGrid - (yNorm * pxPerWorld) / cellH);
          if (sx >= 1 && sx < cols - 1 && sy >= 1 && sy < coreRows - 1) {
            const yEdge = smoothStep(1.0, 0.88, Math.abs(sy - cyGrid) / (coreRows * 0.5));
            const tw = (0.78 + 0.22 * Math.sin(t * 0.75 + st.phase)) * st.bright * yEdge;
            if (tw > 0.18) {
              const cIdx = tw > 0.74 ? 6 : tw > 0.48 ? 2 : 1; // '*', ':', '.'
              const stTier = st.isBlue
                ? (tw > 0.68 ? DISK_TIERS + 2 : tw > 0.42 ? DISK_TIERS + 1 : DISK_TIERS)
                : (tw > 0.70 ? DISK_TIERS + 3 : DISK_TIERS + 1);
              ctx.drawImage(
                atlasCanvas,
                cIdx * slotW, stTier * slotH, slotW, slotH,
                offsetX + sx * cellW - padCssX, offsetY + sy * cellH - padCssY, cellW + padCssX * 2, cellH + padCssY * 2
              );
            }
          }
        }

        // 2. Non-Euclidean Schwarzschild lensed accretion disk & 3-layer shearing streamlines
        for (let i = 0; i < activeCount; i++) {
          let intensity = 0;

          const e1 = h1Env[i];
          if (e1 > 0.004) {
            intensity = e1 * evalStreamlines(h1S1[i], h1W1[i], h1S2[i], h1W2[i], h1S3[i], h1W3[i], h1InnerWeight[i], h1Lapse[i], t);
          }

          const e2 = h2Env[i];
          if (e2 > 0.004) {
            const val2 = e2 * evalStreamlines(h2S1[i], h2W1[i], h2S2[i], h2W2[i], h2S3[i], h2W3[i], h2InnerWeight[i], h2Lapse[i], t);
            intensity = val2 > intensity ? val2 + intensity * 0.18 : intensity + val2 * 0.34;
          }

          const pGlow = photonArr[i];
          if (pGlow > 0.006) {
            const th = thetaArr[i];
            const rDist = ringDistArr[i];
            const waveA = 0.5 + 0.5 * Math.cos(3.0 * th - t * 3.1 + rDist * 8.5);
            const waveB = 0.5 + 0.5 * Math.cos(5.0 * th - t * 4.6 - Math.sin(2.0 * th - t * 1.8) * 1.1);
            const flowMix = waveA * 0.58 + waveB * 0.42;
            const ringScale = pGlow >= 0.65 ? (0.85 + 0.22 * flowMix) : (0.58 + 0.56 * flowMix);
            const pDyn = pGlow * ringScale;
            intensity = pDyn > intensity ? pDyn + intensity * 0.28 : intensity + pDyn * 0.46;
          }

          if (intensity <= 0.022) continue;

          const dp = dopplerArr[i];
          const finalI = Math.min(1.85, intensity * dp * 1.48);
          const linI = clamp(finalI / 1.38, 0, 1);
          const lumCurve = Math.pow(linI, 0.55);

          // Shift mid/outer disk & lensed arches cleanly up density ramp (=+*#%@)
          const cIdx = linI < 0.035 ? 1 : lumCurve >= 0.99 ? 9 : Math.max(1, Math.min(9, Math.floor(lumCurve * 9.8)));

          // Reserve pure #FFFFFF (tier 15) strictly for photon ring core & peak Doppler left limb
          const isWhiteCore = (pGlow > 0.65 && lumCurve > 0.86) || (finalI > 1.52 && dp > 1.24);
          const tier = isWhiteCore ? DISK_TIERS - 1 : Math.min(DISK_TIERS - 2, Math.floor(lumCurve * (DISK_TIERS - 1)));

          const drawX = offsetX + activeX[i] * cellW;
          const drawY = offsetY + activeY[i] * cellH;

          // Deposit bright fiery plasma cells into quarter-res buffer for live additive phosphor bloom
          if (tier >= 4) {
            bloomCtx.fillStyle = tier >= 11 ? 'rgba(255, 195, 45, 0.36)' : 'rgba(255, 102, 0, 0.30)';
            bloomCtx.fillRect(drawX * bwScale, drawY * bhScale, bwCell, bhCell);
          }

          ctx.drawImage(
            atlasCanvas,
            cIdx * slotW, tier * slotH, slotW, slotH,
            drawX - padCssX, drawY - padCssY, cellW + padCssX * 2, cellH + padCssY * 2
          );
        }

        // Additive HTML5 Canvas phosphor glow pass behind bright orange & gold plasma ribbons
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = 'rgba(255, 110, 0, 0.6)';
        ctx.shadowBlur = 18;
        ctx.globalAlpha = 0.48;
        ctx.drawImage(bloomCanvas, 0, 0, cssW, coreH);
        ctx.restore();

        // 3. Spaghettified stars, star clusters & cosmic debris under gravitational time dilation
        const dtSim = 0.018;
        for (let i = 0; i < DYNAMIC_COUNT; i++) {
          const m = capturedPool[i];
          const rCur = evalBodyRadius(m, m.rSemi, m.phi);
          const lapse = clamp(1.0 - Rs / Math.max(Rs + 0.02, rCur), 0.015, 1.0);

          // Exponential inward slowing: v_r ~ (1 - Rs/r)^2 while frame-dragging wraps orbits around photon sphere
          const dRdt = -m.infallRate * (lapse * lapse) * (1.0 + 2.1 / (m.rSemi + 0.35));
          const omegaOrb =
            (2.15 / Math.pow(Math.max(1.08, rCur), 1.36) + 1.90 / Math.max(1.15, rCur * rCur)) *
            smoothStep(1.02, 1.18, rCur);

          if (!reducedMotion) {
            m.rSemi = Math.max(1.03 * Rs, m.rSemi + dRdt * dtSim);
            m.phi += omegaOrb * dtSim;
            if (m.rSemi <= 1.24 * Rs) {
              m.horizonTimer += dtSim;
            }
            if (m.horizonTimer > 1.45 || m.rSemi <= 1.045 * Rs) {
              spawnCapturedBody(m, false);
              continue;
            }
          }

          const headPt = projectBodyCoords(m, rCur, m.phi, cxGrid, cyGrid, starRh);
          const fadeIn = smoothStep(m.spawnR, m.spawnR - 1.4, m.rSemi);
          const horizonFade = smoothStep(1.04 * Rs, 1.42 * Rs, m.rSemi) * smoothStep(1.45, 0.0, m.horizonTimer);
          const lifeAlpha = fadeIn * horizonFade;
          if (lifeAlpha < 0.03) continue;

          // Measure screen velocity tangent for curved pixel-spaced spaghettification trail
          const probeDt = 0.04;
          const rBackProbe = clamp(m.rSemi - dRdt * probeDt, 1.02 * Rs, 17.5);
          const phiBackProbe = m.phi - omegaOrb * probeDt;
          const backPt = projectBodyCoords(m, evalBodyRadius(m, rBackProbe, phiBackProbe), phiBackProbe, cxGrid, cyGrid, starRh);
          const vPx = Math.hypot((headPt.nx - backPt.nx) * pxPerWorld, (headPt.ny - backPt.ny) * pxPerWorld) / probeDt;
          const cellStepDt = clamp(4.8 / Math.max(22.0, vPx), 0.014, 0.14);

          // Tidal spaghettification stretches trail from 2 cells out far up to 9 cells hugging the photon sphere
          const trailCells = Math.round(
            m.isStar
              ? clamp(2.0 + 18.0 / (rCur * rCur), 2, 9)
              : clamp(1.5 + 11.0 / (rCur * rCur), 1, 6)
          );

          // Transition particle color: cool blue/white (#A8D8FF/#FFFFFF) -> hot orange/gold (#FF9E2C) -> redshifted ember
          const heatProgress = smoothStep(10.8, 2.2, rCur);
          let colorOffset;
          if (rCur < 1.55 * Rs) {
            colorOffset = 6 + (horizonFade < 0.45 ? 1 : 0); // redshifted deep ember dissolving into shadow
          } else {
            colorOffset = m.isStar
              ? Math.round(1 + heatProgress * 4) // 17 (#A8D8FF) -> 19 (#FFFFFF) -> 21 (#FF9E2C)
              : Math.round(2 + heatProgress * 3); // 18 (#E0F2FF) -> 21 (#FF9E2C)
          }

          for (let k = trailCells - 1; k >= 0; k--) {
            const backT = k * cellStepDt;
            const rS = clamp(m.rSemi - dRdt * backT, 1.02 * Rs, 17.5);
            const phiS = m.phi - omegaOrb * backT;
            const rInstS = evalBodyRadius(m, rS, phiS);
            const pt = k === 0 ? headPt : projectBodyCoords(m, rInstS, phiS, cxGrid, cyGrid, starRh);

            // Conceal segments submerged behind the shadow capture cone
            if (pt.pz3 < 0.15 && pt.b < starRh * 0.94 && rInstS < 1.72 * Rs) continue;
            if (pt.col < 1 || pt.col >= cols - 1 || pt.row < 1 || pt.row >= coreRows - 1) continue;

            const yEdge = smoothStep(1.0, 0.88, Math.abs(pt.row - cyGrid) / (coreRows * 0.5));
            const tailFalloff = (trailCells - k) / trailCells;
            const lum = m.lum * lifeAlpha * tailFalloff * yEdge;
            if (lum < 0.05) continue;

            let cIdx;
            if (k === 0) {
              cIdx = m.isStar ? (lum > 0.72 ? 6 : 5) : (lum > 0.68 ? 7 : 5); // '*'/'#' head
            } else {
              cIdx = clamp(Math.floor(tailFalloff * 4.8), 1, 4); // '.', ':', '-', '=' spaghettified streak
            }

            const segTierOffset = Math.min(STELLAR_STOPS.length - 1, colorOffset + (k > 2 ? 1 : 0));
            const tier = DISK_TIERS + segTierOffset;

            ctx.drawImage(
              atlasCanvas,
              cIdx * slotW, tier * slotH, slotW, slotH,
              offsetX + pt.col * cellW - padCssX, offsetY + pt.row * cellH - padCssY, cellW + padCssX * 2, cellH + padCssY * 2
            );
          }
        }

        // 4. Carve organic jagged Bayer-dithered void horizon & lay down ASCII dithering (@ % # * + : . )
        ctx.save();
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(voidMaskCanvas, 0, 0, cssW, cssH);
        ctx.restore();
        ctx.drawImage(ditherStaticCanvas, 0, 0, cssW, cssH);

        t += dtSim;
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

      document.querySelectorAll('.ascii-horizon-divider').forEach((el) => {
        const divCols = measureCols(el, 124);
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
    initGargantua();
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
