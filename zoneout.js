/**
 * Painterly Scenic Zone-Out Engine ("发呆模式")
 * 5 atmospheric, slow-moving procedural scenes with natural soundscape pairing.
 */
class ZoneOutEngine {
  constructor(canvas, hintEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hintEl = hintEl;
    this.scene = 'ocean'; // ocean | mountains | rainlake | campfire | halo
    this.speed = 0.55;
    this.active = false;
    this.rafId = null;
    this.lastTime = performance.now();
    this.width = 720;
    this.height = 380;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.initSceneState();
    this.bindEvents();
  }

  initSceneState() {
    // Ocean clouds & shimmering wave lines
    this.clouds = Array.from({ length: 8 }, (_, i) => ({
      x: (i / 8) * 1.3 - 0.15,
      y: 0.14 + (i % 4) * 0.085 + Math.random() * 0.03,
      w: 0.24 + Math.random() * 0.24,
      h: 0.035 + Math.random() * 0.03,
      speed: 0.000009 + Math.random() * 0.000012,
      alpha: 0.14 + Math.random() * 0.14
    }));

    this.gulls = [
      { x: 0.18, y: 0.26, vx: 0.000024, phase: 0.2, scale: 1.0 },
      { x: 0.24, y: 0.30, vx: 0.000021, phase: 1.7, scale: 0.78 },
      { x: 0.62, y: 0.22, vx: 0.000018, phase: 2.8, scale: 0.65 }
    ];

    this.glints = Array.from({ length: 42 }, (_, i) => ({
      depth: Math.pow(i / 42, 1.35), // 0 = horizon, 1 = foreground
      offsetX: (Math.random() - 0.5) * 2,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0009 + Math.random() * 0.0012
    }));

    // Misty mountain valleys
    this.mists = Array.from({ length: 9 }, (_, i) => ({
      x: Math.random() * 1.2 - 0.1,
      y: 0.36 + (i % 4) * 0.095,
      w: 0.32 + Math.random() * 0.28,
      h: 0.045 + Math.random() * 0.04,
      speed: 0.00001 + Math.random() * 0.000014,
      alpha: 0.1 + Math.random() * 0.12
    }));

    // Rain lake
    this.ripples = [];
    this.nextAutoRipple = 0;
    this.raindrops = Array.from({ length: 64 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 10 + Math.random() * 16,
      speed: 0.00032 + Math.random() * 0.0003,
      alpha: 0.1 + Math.random() * 0.22
    }));

    // Campfire & starry night
    this.stars = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.68,
      r: 0.6 + Math.random() * 1.45,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0009 + Math.random() * 0.0016,
      tint: Math.random() > 0.75 ? '#ffe7c2' : '#dbeafe'
    }));
    this.embers = Array.from({ length: 44 }, () => this.makeEmber(true));
    this.shootingStar = null;
    this.nextShootingStar = performance.now() + 6000;

    // Breathing nebula
    this.nebulaDots = Array.from({ length: 84 }, (_, i) => ({
      angle: (i / 84) * Math.PI * 2,
      ring: i % 3,
      offset: Math.random() * Math.PI * 2,
      size: 1.4 + (i % 3) * 0.85
    }));
  }

  makeEmber(randomY = false) {
    return {
      x: 0.5 + (Math.random() - 0.5) * 0.24,
      y: randomY ? 0.35 + Math.random() * 0.65 : 1.02 + Math.random() * 0.05,
      vx: (Math.random() - 0.5) * 0.000025,
      vy: -0.000055 - Math.random() * 0.00009,
      r: 1.1 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      life: randomY ? Math.random() : 1
    };
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);

      if (this.scene === 'rainlake') {
        this.spawnRipple(nx * this.width, Math.max(this.height * 0.55, ny * this.height), 58);
      } else if (this.scene === 'campfire') {
        this.shootingStar = {
          x: nx * this.width,
          y: Math.min(this.height * 0.42, ny * this.height),
          vx: 0.15,
          vy: 0.05,
          life: 1
        };
      } else if (this.scene === 'ocean') {
        this.gulls.push({ x: nx, y: Math.min(0.45, ny), vx: 0.000022, phase: 0, scale: 0.85 });
        if (this.gulls.length > 7) this.gulls.shift();
      }
    });
  }

  getRecommendedSound(scene) {
    const map = {
      ocean: 'ocean',
      mountains: 'brown',
      rainlake: 'rain',
      campfire: 'fire',
      halo: 'binaural'
    };
    return map[scene] || 'none';
  }

  setScene(scene) {
    this.scene = scene;
    const hints = {
      ocean: '落日洒在慢海面上 · 放空视线，不追赶时间',
      mountains: '远山雾霭缓流 · 让过度兴奋的大脑慢慢降频',
      rainlake: '雨夜湖畔小屋 · 点击水面可以轻触一圈涟漪',
      campfire: '星空与慢升火星 · 点击夜空可划过一颗流星',
      halo: '跟着星尘光环呼吸 · 吸气 4 秒 · 停住 2 秒 · 呼气 6 秒'
    };
    if (this.hintEl && hints[scene]) {
      this.hintEl.textContent = hints[scene];
    }
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    this.width = Math.floor(rect.width);
    this.height = Math.floor(rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.resize();
    this.lastTime = performance.now();
    const tick = (now) => {
      if (!this.active) return;
      this.draw(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  spawnRipple(x, y, maxR) {
    this.ripples.push({
      x,
      y,
      r: 2,
      maxR: maxR || 34 + Math.random() * 32,
      alpha: 0.52
    });
    if (this.ripples.length > 26) this.ripples.shift();
  }

  drawRidge(baseY, amp, freq, phase, color, bottomY = this.height) {
    const { ctx, width } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, bottomY);
    for (let x = 0; x <= width; x += 6) {
      const nx = x / width;
      const y =
        baseY +
        Math.sin(nx * freq + phase) * amp +
        Math.sin(nx * freq * 2.15 + phase * 1.4) * (amp * 0.38) +
        Math.cos(nx * freq * 0.65 - phase * 0.8) * (amp * 0.28);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, bottomY);
    ctx.closePath();
    ctx.fill();
  }

  drawPineTree(x, baseY, h, color) {
    const { ctx } = this;
    ctx.fillStyle = color;
    for (let tier = 0; tier < 3; tier++) {
      const ty = baseY - h * (0.28 + tier * 0.24);
      const tw = h * (0.34 - tier * 0.08);
      const th = h * (0.38 - tier * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, ty - th);
      ctx.lineTo(x - tw, ty);
      ctx.lineTo(x + tw, ty);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawOcean(now, dt) {
    const { ctx, width, height } = this;
    const horizon = height * 0.54;

    // Rich sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#182238');
    sky.addColorStop(0.38, '#4d4160');
    sky.addColorStop(0.72, '#b96f62');
    sky.addColorStop(1, '#f0b684');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon + 1);

    // Sun + soft atmospheric bloom
    const sunX = width * 0.5;
    const sunY = horizon - 14 + Math.sin(now * 0.00025 * this.speed) * 4;
    const bloom = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 170);
    bloom.addColorStop(0, 'rgba(255, 245, 215, 0.95)');
    bloom.addColorStop(0.18, 'rgba(255, 210, 145, 0.55)');
    bloom.addColorStop(0.5, 'rgba(235, 130, 95, 0.18)');
    bloom.addColorStop(1, 'rgba(235, 130, 95, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds
    this.clouds.forEach((c) => {
      c.x += c.speed * dt;
      if (c.x > 1.25) c.x = -c.w - 0.1;
      const cx = c.x * width;
      const cy = c.y * height;
      const cw = c.w * width;
      const ch = c.h * height;
      const cg = ctx.createRadialGradient(cx, cy, cw * 0.08, cx, cy, cw * 0.55);
      cg.addColorStop(0, `rgba(255, 214, 182, ${c.alpha})`);
      cg.addColorStop(1, 'rgba(255, 180, 150, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.55, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Distant horizon mist headland
    this.drawRidge(horizon + 2, 10, 3.1, 0.8, 'rgba(58, 42, 62, 0.45)', horizon + 4);

    // Ocean gradient
    const sea = ctx.createLinearGradient(0, horizon, 0, height);
    sea.addColorStop(0, '#463852');
    sea.addColorStop(0.32, '#282d44');
    sea.addColorStop(1, '#111928');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, width, height - horizon);

    // Subtle horizontal wave bands
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      const wy = horizon + Math.pow(t, 1.45) * (height - horizon);
      const sway = Math.sin(now * 0.0007 * this.speed + i * 0.9) * 14;
      ctx.strokeStyle = `rgba(255, 198, 150, ${0.06 + (1 - t) * 0.08})`;
      ctx.lineWidth = 1 + t * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, wy);
      ctx.quadraticCurveTo(width * 0.5 + sway, wy + Math.sin(now * 0.0009 + i) * 3, width, wy);
      ctx.stroke();
    }

    // Shimmering sun reflection path on the water
    this.glints.forEach((g) => {
      const y = horizon + 5 + g.depth * (height - horizon - 12);
      const spread = 16 + g.depth * (width * 0.14);
      const drift = Math.sin(now * g.speed * this.speed + g.phase) * (8 + g.depth * 18);
      const gx = sunX + g.offsetX * spread + drift;
      const gw = 12 + g.depth * 36;
      const gh = 1.4 + g.depth * 2.2;
      const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.0018 * this.speed + g.phase));
      ctx.fillStyle = `rgba(255, 224, 168, ${pulse * (0.9 - g.depth * 0.35)})`;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(gx - gw / 2, y, gw, gh, 2) : ctx.fillRect(gx - gw / 2, y, gw, gh);
      ctx.fill();
    });

    // Distant slow gulls
    ctx.strokeStyle = 'rgba(42, 30, 44, 0.55)';
    ctx.lineWidth = 1.3;
    this.gulls.forEach((b) => {
      b.x += b.vx * dt;
      b.phase += 0.0035 * dt;
      if (b.x > 1.08) b.x = -0.06;
      const bx = b.x * width;
      const by = b.y * height + Math.sin(b.x * 10) * 4;
      const flap = Math.sin(b.phase) * 3 * b.scale;
      const w = 7 * b.scale;
      ctx.beginPath();
      ctx.moveTo(bx - w, by + flap);
      ctx.quadraticCurveTo(bx - w * 0.35, by - 3 * b.scale, bx, by);
      ctx.quadraticCurveTo(bx + w * 0.35, by - 3 * b.scale, bx + w, by + flap);
      ctx.stroke();
    });
  }

  drawMountains(now, dt) {
    const { ctx, width, height } = this;
    const lakeY = height * 0.76;

    // Celadon ink-wash dawn sky
    const sky = ctx.createLinearGradient(0, 0, 0, lakeY);
    sky.addColorStop(0, '#13202c');
    sky.addColorStop(0.45, '#253c4c');
    sky.addColorStop(1, '#587480');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, lakeY);

    // Pale moon / mist sun
    const mx = width * 0.72;
    const my = height * 0.24 + Math.sin(now * 0.0002 * this.speed) * 4;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 110);
    mg.addColorStop(0, 'rgba(242, 246, 236, 0.9)');
    mg.addColorStop(0.22, 'rgba(220, 236, 232, 0.28)');
    mg.addColorStop(1, 'rgba(220, 236, 232, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 110, 0, Math.PI * 2);
    ctx.fill();

    // Layered mountains + volumetric mist ribbons
    this.drawRidge(height * 0.44, 34, 4.1, 0.5, '#3b5665', lakeY);
    this.drawMistBand(now, dt, 0, 3);
    this.drawRidge(height * 0.54, 36, 3.4, 2.3, '#29404e', lakeY);
    this.drawMistBand(now, dt, 3, 6);
    this.drawRidge(height * 0.65, 28, 4.6, 4.0, '#1b2d38', lakeY);
    this.drawMistBand(now, dt, 6, 9);

    // Calm mirror lake at bottom
    const lake = ctx.createLinearGradient(0, lakeY, 0, height);
    lake.addColorStop(0, '#233642');
    lake.addColorStop(1, '#0e171f');
    ctx.fillStyle = lake;
    ctx.fillRect(0, lakeY, width, height - lakeY);

    // Subtle moon shimmer in lake
    for (let i = 0; i < 8; i++) {
      const ry = lakeY + 8 + i * 9;
      const rx = mx + Math.sin(now * 0.0012 * this.speed + i) * 6;
      const rw = 24 - i * 1.8;
      ctx.fillStyle = `rgba(225, 240, 238, ${0.22 - i * 0.022})`;
      ctx.fillRect(rx - rw / 2, ry, Math.max(4, rw), 1.6);
    }

    // Soft foreground pine silhouette left corner
    this.drawPineTree(width * 0.06, height + 4, 58, '#0c141b');
    this.drawPineTree(width * 0.11, height + 6, 44, '#101a22');
    this.drawPineTree(width * 0.93, height + 4, 50, '#0c141b');
  }

  drawMistBand(now, dt, start, end) {
    const { ctx, width, height } = this;
    for (let i = start; i < end && i < this.mists.length; i++) {
      const m = this.mists[i];
      m.x += m.speed * dt;
      if (m.x > 1.25) m.x = -m.w - 0.15;
      const cx = m.x * width;
      const cy = m.y * height;
      const cw = m.w * width;
      const ch = m.h * height;
      const g = ctx.createRadialGradient(cx, cy, cw * 0.06, cx, cy, cw * 0.55);
      g.addColorStop(0, `rgba(222, 238, 242, ${m.alpha})`);
      g.addColorStop(1, 'rgba(222, 238, 242, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.55, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRainLake(now, dt) {
    const { ctx, width, height } = this;
    const horizon = height * 0.54;

    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#0a111b');
    sky.addColorStop(1, '#19293a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon);

    const water = ctx.createLinearGradient(0, horizon, 0, height);
    water.addColorStop(0, '#142332');
    water.addColorStop(1, '#091018');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizon, width, height - horizon);

    // Far dark wooded bank
    this.drawRidge(horizon - 6, 16, 4.2, 1.3, '#0e1822', horizon + 2);

    // Cozy lakeside cabin silhouette on right third
    const cabX = width * 0.72;
    const cabY = horizon - 2;
    ctx.fillStyle = '#0a1118';
    ctx.fillRect(cabX - 18, cabY - 16, 36, 17);
    ctx.beginPath();
    ctx.moveTo(cabX - 24, cabY - 15);
    ctx.lineTo(cabX, cabY - 29);
    ctx.lineTo(cabX + 24, cabY - 15);
    ctx.closePath();
    ctx.fill();

    // Pine trees around cabin
    this.drawPineTree(cabX - 32, cabY + 2, 34, '#0b131b');
    this.drawPineTree(cabX + 34, cabY + 2, 40, '#0b131b');
    this.drawPineTree(cabX + 50, cabY + 2, 26, '#0d1620');

    // Warm cabin window + reflection
    const pulse = 0.82 + 0.18 * Math.sin(now * 0.0022);
    const winGlow = ctx.createRadialGradient(cabX, cabY - 8, 2, cabX, cabY - 8, 44);
    winGlow.addColorStop(0, `rgba(255, 205, 120, ${0.78 * pulse})`);
    winGlow.addColorStop(0.35, `rgba(255, 170, 80, ${0.22 * pulse})`);
    winGlow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = winGlow;
    ctx.beginPath();
    ctx.arc(cabX, cabY - 8, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 224, 152, ${0.95 * pulse})`;
    ctx.fillRect(cabX - 6, cabY - 11, 5, 6);
    ctx.fillRect(cabX + 1, cabY - 11, 5, 6);

    // Shimmering reflection of cabin light in rainy water
    for (let s = 0; s < 10; s++) {
      const ry = horizon + 7 + s * 10;
      const rx = cabX + Math.sin(now * 0.002 + s * 1.1) * (3 + s * 0.4);
      const rw = Math.max(4, 14 - s * 0.7);
      ctx.fillStyle = `rgba(255, 198, 112, ${(0.32 - s * 0.028) * pulse})`;
      ctx.fillRect(rx - rw / 2, ry, rw, 2.2);
    }

    // Concentric rain ripples
    if (now > this.nextAutoRipple) {
      this.spawnRipple(
        width * (0.06 + Math.random() * 0.88),
        horizon + 14 + Math.random() * (height - horizon - 26)
      );
      this.nextAutoRipple = now + (360 / this.speed) + Math.random() * 440;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 0.03;
      const prog = rp.r / rp.maxR;
      const alpha = Math.max(0, (1 - prog) * rp.alpha);
      ctx.strokeStyle = `rgba(170, 210, 240, ${alpha})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (rp.r >= rp.maxR) this.ripples.splice(i, 1);
    }

    // Soft rain streaks
    ctx.lineWidth = 1;
    this.raindrops.forEach((d) => {
      d.y += d.speed * dt;
      d.x -= d.speed * 0.16 * dt;
      if (d.y > 1.06) { d.y = -0.06; d.x = Math.random() * 1.15; }
      const rx = d.x * width;
      const ry = d.y * height;
      ctx.strokeStyle = `rgba(188, 214, 236, ${d.alpha})`;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 2.6, ry + d.len);
      ctx.stroke();
    });
  }

  drawCampfire(now, dt) {
    const { ctx, width, height } = this;

    // Deep starry sky
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#060a14');
    sky.addColorStop(0.62, '#101a2c');
    sky.addColorStop(1, '#261816');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Faint aurora/nebula ribbon
    const aur = ctx.createRadialGradient(width * 0.35, height * 0.28, 20, width * 0.45, height * 0.32, width * 0.55);
    aur.addColorStop(0, 'rgba(64, 156, 178, 0.11)');
    aur.addColorStop(0.5, 'rgba(92, 110, 198, 0.06)');
    aur.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aur;
    ctx.fillRect(0, 0, width, height * 0.72);

    // Twinkling stars
    this.stars.forEach((s) => {
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(now * s.speed * this.speed + s.phase));
      ctx.fillStyle = s.tint;
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Occasional slow shooting star
    if (!this.shootingStar && now > this.nextShootingStar) {
      this.shootingStar = {
        x: width * (0.15 + Math.random() * 0.5),
        y: height * (0.08 + Math.random() * 0.22),
        vx: 0.14,
        vy: 0.048,
        life: 1
      };
      this.nextShootingStar = now + 11000 + Math.random() * 8000;
    }
    if (this.shootingStar) {
      const st = this.shootingStar;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.life -= 0.001 * dt;
      if (st.life <= 0) {
        this.shootingStar = null;
      } else {
        const g = ctx.createLinearGradient(st.x, st.y, st.x - 46, st.y - 16);
        g.addColorStop(0, `rgba(245, 250, 255, ${st.life})`);
        g.addColorStop(1, 'rgba(245, 250, 255, 0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - 46, st.y - 16);
        ctx.stroke();
      }
    }

    // Distant pine ridge
    this.drawRidge(height * 0.76, 18, 3.8, 1.8, '#0b111b', height);

    // Warm campfire ambient glow at bottom center
    const flicker = 0.88 + 0.12 * Math.sin(now * 0.006) + 0.06 * Math.sin(now * 0.015);
    const fireGlow = ctx.createRadialGradient(width * 0.5, height * 1.02, 10, width * 0.5, height * 0.96, height * 0.56);
    fireGlow.addColorStop(0, `rgba(255, 145, 58, ${0.46 * flicker})`);
    fireGlow.addColorStop(0.45, `rgba(220, 88, 36, ${0.18 * flicker})`);
    fireGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fireGlow;
    ctx.fillRect(0, 0, width, height);

    // Slow drifting glowing embers
    this.embers.forEach((e, idx) => {
      e.y += e.vy * dt;
      e.x += (e.vx + Math.sin(now * 0.0014 + e.phase) * 0.000045) * dt;
      e.life -= 0.00022 * dt;
      if (e.y < 0.05 || e.life <= 0) {
        this.embers[idx] = this.makeEmber(false);
        return;
      }
      const ex = e.x * width;
      const ey = e.y * height;
      const alpha = Math.min(1, e.life * 1.4) * (0.65 + 0.35 * Math.sin(now * 0.005 + e.phase));
      const eg = ctx.createRadialGradient(ex, ey, 0.4, ex, ey, e.r * 3.2);
      eg.addColorStop(0, `rgba(255, 228, 150, ${alpha})`);
      eg.addColorStop(0.45, `rgba(255, 130, 52, ${alpha * 0.65})`);
      eg.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, e.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawHalo(now) {
    const { ctx, width, height } = this;
    ctx.fillStyle = '#0c121a';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const cycleSec = ((now * 0.001) * (this.speed < 0.8 ? 0.85 : 1.0)) % 12;
    let norm = 0;
    let label = '';
    if (cycleSec < 4) {
      norm = 0.5 - 0.5 * Math.cos((cycleSec / 4) * Math.PI);
      label = '缓慢吸气 (4秒)...';
    } else if (cycleSec < 6) {
      norm = 1;
      label = '轻轻停住 (2秒)...';
    } else {
      norm = 0.5 + 0.5 * Math.cos(((cycleSec - 6) / 6) * Math.PI);
      label = '慢慢吐气，肩膀沉下来 (6秒)...';
    }
    if (this.hintEl) this.hintEl.textContent = label;

    const minDim = Math.min(width, height);
    const baseR = minDim * 0.14 + norm * minDim * 0.17;

    const glow = ctx.createRadialGradient(cx, cy, baseR * 0.15, cx, cy, baseR * 1.65);
    glow.addColorStop(0, 'rgba(86, 196, 158, 0.24)');
    glow.addColorStop(0.55, 'rgba(88, 166, 255, 0.12)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Soft nested rings
    [0.78, 1.0, 1.18].forEach((mult, idx) => {
      ctx.strokeStyle = idx === 1 ? `rgba(110, 210, 185, ${0.35 + norm * 0.3})` : `rgba(88, 166, 255, ${0.15 + norm * 0.15})`;
      ctx.lineWidth = idx === 1 ? 1.6 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * mult, 0, Math.PI * 2);
      ctx.stroke();
    });

    this.nebulaDots.forEach((p) => {
      const wobble = Math.sin(now * 0.0012 + p.offset) * (5 + p.ring * 4);
      const r = baseR * (0.86 + p.ring * 0.15) + wobble;
      const px = cx + Math.cos(p.angle + now * 0.00014 * this.speed * (p.ring === 1 ? -1 : 1)) * r;
      const py = cy + Math.sin(p.angle + now * 0.00014 * this.speed * (p.ring === 1 ? -1 : 1)) * r;
      ctx.fillStyle = p.ring === 1 ? `rgba(110, 226, 182, ${0.32 + norm * 0.5})` : `rgba(130, 186, 255, ${0.25 + norm * 0.45})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  draw(now) {
    const dt = Math.min(48, now - this.lastTime) * this.speed;
    this.lastTime = now;

    if (this.scene === 'ocean') this.drawOcean(now, dt);
    else if (this.scene === 'mountains') this.drawMountains(now, dt);
    else if (this.scene === 'rainlake') this.drawRainLake(now, dt);
    else if (this.scene === 'campfire') this.drawCampfire(now, dt);
    else this.drawHalo(now);
  }
}

window.ZoneOutEngine = ZoneOutEngine;
