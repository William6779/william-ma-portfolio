// Rasterize one small repeating tile so scrolling only changes its opacity.
export function initGrain(layer) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const ctx = tile.getContext("2d");
  if (!ctx) return;
  const pixels = ctx.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = Math.random() * 255;
    pixels.data.set([shade, shade, shade, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  layer.style.backgroundImage = "url(" + tile.toDataURL() + ")";
}

// Project a moving grid onto a wave. Reuse its vertices for both sets of lines.
export function initOcean(canvas, reduced) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const columns = 112;
  const rows = 32;
  const stride = columns + 1;
  const x = new Float32Array(stride * (rows + 1));
  const y = new Float32Array(x.length);
  const dust = Array.from({ length: 145 }, () => ({
    u: Math.random(),
    v: Math.random(),
    size: 0.35 + Math.random() ** 3 * 1.3,
  }));
  let width, height, frame;
  let last = 0;

  function draw(t) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#dcfcf6";
    for (const { u, v, size } of dust) {
      const drift = (v - t * size * 0.002) % 1;
      ctx.globalAlpha = 0.26 + 0.19 * Math.sin(u * 83 + t);
      ctx.beginPath();
      ctx.arc(
        u * width + 6 * Math.sin(v * 20 + t),
        ((drift + 1) % 1) * height,
        size,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    const amplitude = Math.min(height, width * 0.85);
    ctx.strokeStyle = "#a5e3ee";
    ctx.lineWidth = 0.75;
    for (let j = 0; j <= rows; j++) {
      const z = j / rows;
      ctx.beginPath();
      for (let i = 0; i <= columns; i++) {
        const k = j * stride + i;
        const u = 0.5 + (i / columns - 0.5) * (1 + z * 0.62);
        const swell = Math.sin(u * 8 - 1.3 + z * 3.8 + 0.35 * Math.sin(t));
        const ripple = Math.cos(u * 13 + z * 5.3 - 0.55 * Math.cos(t * 0.8));
        x[k] = u * width;
        y[k] = height * 0.85 + amplitude * (-0.115 + 0.29 * z + 0.097 * swell - 0.046 * ripple);
        ctx.lineTo(x[k], y[k]);
      }
      ctx.globalAlpha = 0.12 + 0.32 * Math.sin(Math.PI * z);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    for (let i = 0; i <= columns; i++) {
      ctx.moveTo(x[i], y[i]);
      for (let k = i + stride; k < x.length; k += stride) ctx.lineTo(x[k], y[k]);
    }
    ctx.stroke();
  }

  function animate(now) {
    if (now - last >= 1000 / 30) {
      draw(now * 0.0004);
      last = now;
    }
    frame = requestAnimationFrame(animate);
  }
  function resize() {
    cancelAnimationFrame(frame);
    const scale = Math.min(2, window.devicePixelRatio);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(reduced.matches ? 0 : performance.now() * 0.0004);
    if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(animate);
  }
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", resize);
  reduced.addEventListener("change", resize);
  resize();
}
