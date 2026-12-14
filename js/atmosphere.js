// Painted backgrounds for the artwork and photography pages. Like the home page's
// water, each redraws at most 30 times a second, pauses in hidden tabs, and draws
// one still frame when reduced motion is requested.
function paint(canvas, reduced, resolution, draw) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let width, height, frame;
  let last = 0;

  function loop(now) {
    if (now - last >= 1000 / 30) {
      draw(ctx, width, height, now / 1000);
      last = now;
    }
    frame = requestAnimationFrame(loop);
  }
  function resize() {
    cancelAnimationFrame(frame);
    const scale = resolution();
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(ctx, width, height, reduced.matches ? 0 : performance.now() / 1000);
    if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(loop);
  }
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", resize);
  reduced.addEventListener("change", resize);
  resize();
}

const scrolled = () =>
  scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;

// Artwork: washes of pigment spreading in water. Each bloom is an uneven blob with
// a brighter tide line at its edge, where watercolour collects as it dries.
const PIGMENTS = [
  // x, y, radius (share of the longer side), colour, strength
  [0.84, 0.16, 0.3, [166, 225, 218], 0.1],
  [0.1, 0.34, 0.28, [128, 156, 214], 0.11],
  [0.64, 0.64, 0.24, [208, 150, 170], 0.06],
  [0.26, 0.88, 0.32, [112, 190, 196], 0.08],
  [0.96, 0.84, 0.22, [226, 196, 150], 0.055],
  [0.46, 0.06, 0.2, [150, 140, 214], 0.075],
];

function bloom(ctx, x, y, radius, colour, strength, t, seed) {
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const edge =
      1 +
      0.07 * Math.sin(angle * 3 + t * 0.09 + seed) +
      0.04 * Math.sin(angle * 5 - t * 0.13 + seed * 2) +
      0.025 * Math.sin(angle * 9 + seed * 3);
    const px = x + Math.cos(angle) * radius * edge;
    const py = y + Math.sin(angle) * radius * edge;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  const wash = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.1);
  wash.addColorStop(0, rgba(colour, strength * 0.35));
  wash.addColorStop(0.75, rgba(colour, strength * 0.6));
  wash.addColorStop(1, rgba(colour, strength * 0.85));
  ctx.fillStyle = wash;
  ctx.fill();
  ctx.lineWidth = radius * 0.07;
  ctx.strokeStyle = rgba(colour, strength * 0.3);
  ctx.stroke();
}

export function initPigment(canvas, reduced) {
  // A faint wash trails the pointer, as if a brush were moving through the water.
  const brush = { x: 0.5, y: 0.5, toX: 0.5, toY: 0.5, ink: 0 };
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    window.addEventListener(
      "pointermove",
      (event) => {
        brush.toX = event.clientX / innerWidth;
        brush.toY = event.clientY / innerHeight;
        brush.ink = Math.min(1, brush.ink + 0.04);
      },
      { passive: true },
    );
  }
  // Drawn small and scaled up by the browser, which softens every edge.
  paint(canvas, reduced, () => 0.12, (ctx, width, height, t) => {
    ctx.clearRect(0, 0, width, height);
    const size = Math.max(width, height);
    const depth = scrolled();
    PIGMENTS.forEach(([x, y, radius, colour, strength], i) => {
      const seed = i * 1.7 + 0.4;
      bloom(
        ctx,
        (x + 0.06 * Math.sin(t * 0.05 + seed) + 0.03 * Math.sin(t * 0.11 + seed * 2.3)) * width,
        (y + 0.05 * Math.cos(t * 0.04 + seed * 1.3) - depth * (0.12 + 0.05 * i)) * height,
        radius * size * (1 + 0.08 * Math.sin(t * 0.07 + seed)),
        colour,
        strength,
        t,
        seed,
      );
    });
    brush.x += (brush.toX - brush.x) * 0.035;
    brush.y += (brush.toY - brush.y) * 0.035;
    brush.ink *= 0.985;
    if (brush.ink > 0.01) {
      bloom(ctx, brush.x * width, brush.y * height, 0.12 * size, [190, 236, 228], 0.1 * brush.ink, t, 9);
    }
  });
}

// Photography: out-of-focus highlights drifting through a slow focus pull. A disc
// spreads its light as it grows, so defocused discs are larger and fainter, and
// real bokeh's brighter rim is kept. Fast scrolling throws the scene out of focus.
const GLOWS = [
  [255, 196, 132],
  [255, 168, 150],
  [166, 225, 218],
  [240, 236, 220],
  [255, 214, 160],
];

export function initLight(canvas, reduced) {
  const discs = Array.from({ length: 26 }, (_, i) => ({
    u: Math.random(),
    v: Math.random(),
    size: 9 + Math.random() ** 2 * 34,
    depth: Math.random(),
    colour: GLOWS[i % GLOWS.length],
    phase: Math.random() * Math.PI * 2,
  }));
  let shake = 0;
  let previous = scrollY;
  window.addEventListener(
    "scroll",
    () => {
      shake = Math.min(1, shake + Math.abs(scrollY - previous) / 700);
      previous = scrollY;
    },
    { passive: true },
  );

  paint(canvas, reduced, () => Math.min(1.5, devicePixelRatio), (ctx, width, height, t) => {
    ctx.clearRect(0, 0, width, height);
    const glow = 0.12 + 0.04 * Math.sin(t * 0.21);
    const leak = ctx.createRadialGradient(
      width * 0.94,
      height * 0.02,
      0,
      width * 0.94,
      height * 0.02,
      Math.max(width, height) * 0.8,
    );
    leak.addColorStop(0, `rgba(255, 180, 120, ${glow})`);
    leak.addColorStop(0.45, `rgba(226, 128, 132, ${glow * 0.3})`);
    leak.addColorStop(1, "rgba(226, 128, 132, 0)");
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = "lighter";
    const plane = 0.5 + 0.45 * Math.sin(t * 0.16);
    shake *= 0.93;
    for (const disc of discs) {
      const defocus = Math.abs(disc.depth - plane) + shake * 0.9;
      const radius = disc.size * (0.6 + 1.6 * defocus);
      const flicker = 0.75 + 0.25 * Math.sin(t * 0.5 + disc.phase);
      const alpha = Math.min(0.26, 0.09 * (disc.size / radius) ** 2) * flicker;
      const drift = (((disc.v - t * 0.005 * (0.4 + disc.depth)) % 1) + 1) % 1;
      const x = (disc.u + 0.025 * Math.sin(t * 0.1 + disc.phase)) * width;
      const y = (drift * 1.2 - 0.1) * height;
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, rgba(disc.colour, alpha * 0.55));
      light.addColorStop(0.8, rgba(disc.colour, alpha * 0.8));
      light.addColorStop(0.94, rgba(disc.colour, alpha));
      light.addColorStop(1, rgba(disc.colour, 0));
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  });
}
