/**
 * Gemini-inspired ambient canvas — mesh glow + interactive particle dots.
 */
(function initAmbientBackground() {
  "use strict";

  const canvas = document.getElementById("ambient-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /* Deep blues, purples, teals — softened for light UI */
  const MESH_PALETTE = [
    { r: 55, g: 110, b: 245, a: 0.38 },
    { r: 95, g: 65, b: 210, a: 0.34 },
    { r: 35, g: 165, b: 185, a: 0.32 },
    { r: 70, g: 90, b: 230, a: 0.3 },
    { r: 130, g: 75, b: 220, a: 0.31 },
    { r: 45, g: 145, b: 200, a: 0.28 },
  ];

  const BLOB_COUNT = 6;
  const MOUSE_RADIUS = 140;
  const MOUSE_FORCE = 48;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let blobs = [];
  let particles = [];
  let animationId = null;
  let startTime = 0;
  let resizeTimer = null;
  let initialized = false;

  const mouse = { x: -9999, y: -9999, active: false };

  class Blob {
    constructor(index, w, h) {
      this.index = index;
      this.color = MESH_PALETTE[index % MESH_PALETTE.length];
      this.spawn(w, h, true);
    }

    spawn(w, h, randomPhase) {
      const minDim = Math.min(w, h);
      this.baseRadius = minDim * (0.24 + Math.random() * 0.16);
      this.radius = this.baseRadius;
      this.x = Math.random() * w;
      this.y = Math.random() * h;
      this.vx = (Math.random() - 0.5) * 0.14;
      this.vy = (Math.random() - 0.5) * 0.14;
      this.phaseX = randomPhase ? Math.random() * Math.PI * 2 : 0;
      this.phaseY = randomPhase ? Math.random() * Math.PI * 2 : 0;
      this.phaseR = randomPhase ? Math.random() * Math.PI * 2 : 0;
      this.driftSpeed = 0.00006 + Math.random() * 0.00005;
      this.morphSpeed = 0.00035 + Math.random() * 0.00025;
    }

    scale(sx, sy) {
      const s = Math.min(sx, sy);
      this.x *= sx;
      this.y *= sy;
      this.baseRadius *= s;
    }

    update(t, w, h) {
      const drift = t * this.driftSpeed;
      this.x += this.vx + Math.sin(drift + this.phaseX) * 0.28;
      this.y += this.vy + Math.cos(drift * 0.9 + this.phaseY) * 0.28;
      this.radius =
        this.baseRadius +
        Math.sin(t * this.morphSpeed + this.phaseR) * this.baseRadius * 0.1;

      const pad = this.radius * 0.45;
      if (this.x < -pad) this.x = w + pad;
      if (this.x > w + pad) this.x = -pad;
      if (this.y < -pad) this.y = h + pad;
      if (this.y > h + pad) this.y = -pad;
    }

    draw(context) {
      const { r, g, b, a } = this.color;
      const gradient = context.createRadialGradient(
        this.x,
        this.y,
        0,
        this.x,
        this.y,
        this.radius
      );
      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${a})`);
      gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${a * 0.35})`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      context.fillStyle = gradient;
      context.beginPath();
      context.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  class Particle {
    constructor(w, h) {
      this.baseX = Math.random() * w;
      this.baseY = Math.random() * h;
      this.x = this.baseX;
      this.y = this.baseY;
      this.vx = (Math.random() - 0.5) * 0.22;
      this.vy = (Math.random() - 0.5) * 0.22;
      this.radius = 0.8 + Math.random() * 1.4;
      this.alpha = 0.12 + Math.random() * 0.22;
      this.phase = Math.random() * Math.PI * 2;
    }

    scale(sx, sy) {
      this.baseX *= sx;
      this.baseY *= sy;
      this.x *= sx;
      this.y *= sy;
    }

    update(t, w, h) {
      this.baseX += this.vx + Math.sin(t * 0.0003 + this.phase) * 0.08;
      this.baseY += this.vy + Math.cos(t * 0.00035 + this.phase) * 0.08;

      const pad = 20;
      if (this.baseX < -pad) this.baseX = w + pad;
      if (this.baseX > w + pad) this.baseX = -pad;
      if (this.baseY < -pad) this.baseY = h + pad;
      if (this.baseY > h + pad) this.baseY = -pad;

      let targetX = this.baseX;
      let targetY = this.baseY;

      if (mouse.active) {
        const dx = this.baseX - mouse.x;
        const dy = this.baseY - mouse.y;
        const dist = Math.hypot(dx, dy);

        if (dist < MOUSE_RADIUS && dist > 0.001) {
          const strength = (1 - dist / MOUSE_RADIUS) * MOUSE_FORCE;
          targetX = this.baseX + (dx / dist) * strength;
          targetY = this.baseY + (dy / dist) * strength;
        }
      }

      this.x += (targetX - this.x) * 0.08;
      this.y += (targetY - this.y) * 0.08;
    }

    draw(context) {
      context.fillStyle = `rgba(18, 18, 22, ${this.alpha})`;
      context.beginPath();
      context.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  function particleCount(w, h) {
    return Math.min(100, Math.max(45, Math.floor((w * h) / 14000)));
  }

  function initScene(w, h) {
    blobs = Array.from({ length: BLOB_COUNT }, (_, i) => new Blob(i, w, h));
    particles = Array.from({ length: particleCount(w, h) }, () => new Particle(w, h));
    initialized = true;
  }

  function applyCanvasSize() {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resize() {
    const newWidth = window.innerWidth;
    const newHeight = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (!initialized) {
      width = newWidth;
      height = newHeight;
      initScene(width, height);
      applyCanvasSize();
      return;
    }

    const sx = newWidth / width;
    const sy = newHeight / height;

    blobs.forEach((blob) => blob.scale(sx, sy));
    particles.forEach((particle) => particle.scale(sx, sy));

    width = newWidth;
    height = newHeight;
    applyCanvasSize();

    const target = particleCount(width, height);
    while (particles.length < target) {
      particles.push(new Particle(width, height));
    }
    if (particles.length > target) {
      particles.length = target;
    }
  }

  function drawBaseGradient() {
    const bg = ctx.createLinearGradient(0, 0, width, height * 0.9);
    bg.addColorStop(0, "#eef2fc");
    bg.addColorStop(0.35, "#e6ecf8");
    bg.addColorStop(0.7, "#dee8f6");
    bg.addColorStop(1, "#d8e4f4");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  function drawFrame(time) {
    ctx.clearRect(0, 0, width, height);
    drawBaseGradient();

    ctx.globalCompositeOperation = "lighter";
    blobs.forEach((blob) => {
      blob.update(time, width, height);
      blob.draw(ctx);
    });
    ctx.globalCompositeOperation = "source-over";

    particles.forEach((particle) => {
      particle.update(time, width, height);
      particle.draw(ctx);
    });

    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      height * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, "rgba(255, 255, 255, 0)");
    vignette.addColorStop(1, "rgba(240, 244, 252, 0.18)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  function animate(timestamp) {
    if (!startTime) startTime = timestamp;
    drawFrame(timestamp - startTime);
    animationId = requestAnimationFrame(animate);
  }

  function start() {
    if (animationId) return;
    animationId = requestAnimationFrame(animate);
  }

  function stop() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (prefersReducedMotion) drawFrame(0);
    }, 150);
  }

  function onPointerMove(x, y) {
    mouse.x = x;
    mouse.y = y;
    mouse.active = true;
  }

  function onVisibilityChange() {
    if (document.hidden) stop();
    else if (!prefersReducedMotion) start();
  }

  window.addEventListener("mousemove", (e) => onPointerMove(e.clientX, e.clientY));
  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches[0]) onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  window.addEventListener("mouseleave", () => {
    mouse.active = false;
  });

  resize();

  if (prefersReducedMotion) {
    drawFrame(0);
  } else {
    start();
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  window.addEventListener("resize", onResize);

  window.AmbientBackground = { start, stop, resize };
})();
