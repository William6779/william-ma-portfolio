import { initChapters } from "./chapters.js";
import { initRobotModel } from "./robot-model.js";
import { createRenderer } from "./tour-renderer.js";

const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (t) => t * t * (3 - 2 * t);

/**
 * Guided project page: a sticky drawing beside the opening chapters (.step),
 * followed by ordinary chapters and an optional full GLB viewer (#model).
 *
 * model:  baked assembly from scripts/tour_geometry.py. Pages without one use a
 *         .sketch: a line drawing and shaded render from scripts/tour_stills.py.
 *         If WebGL 2 fails, the page crossfades the images in .drawing-fallback.
 * viewer: id prefix of the page's <model-viewer>, as robot-model.js expects.
 * shots:  one view per .step, in order. Shot 0 is the overview.
 *         3D: angle and tilt are radians, zoom is relative to the whole
 *         assembly, center is the mm point to frame, and `focus` lists the
 *         groups to highlight. Shot 0 rotates slowly.
 *         Sketch: spot is [x, y, radius] in percent of the drawing, the area
 *         where the shaded render shows through; zoom scales about that point.
 */
export function initTour({ model, viewer: viewerName, shots }) {
  const drawing = document.querySelector(".drawing");
  const fallback = drawing.querySelectorAll(".drawing-fallback img");
  const steps = document.querySelectorAll(".step");
  const canvas = drawing.querySelector(".assembly");
  const sketch = drawing.querySelector(".sketch");
  const toggle = drawing.querySelector(".orbit-toggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = document.querySelector(".model-window");
  const last = steps.length - 1;
  const groups = Math.max(1, ...shots.flatMap((shot) => shot.focus || [])) + 1;

  let render = sketch && paintSketch;
  // Without WebGL 2, crossfade the matching still images.
  let stills = !render && !(model && canvas);
  let progress = 0;
  let target = 0;
  let visible = true;
  let paused = false;
  let frame = 0;
  let previous = 0;
  let orbit = shots[0].angle;
  const spinLimit = (shots[1] || shots[0]).angle + Math.PI;

  function requestDraw() {
    if (!frame && render && visible && !document.hidden && !dialog?.matches(":modal")) {
      frame = requestAnimationFrame(draw);
    }
  }
  function draw(now) {
    frame = 0;
    const dt = previous ? Math.min(0.06, (now - previous) / 1000) : 0;
    previous = now;
    // Frame-rate independent damping absorbs large wheel deltas without delaying
    // native page scrolling. Stop drawing once a component is at rest.
    progress += (target - progress) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - progress) < 0.001 || reduced.matches) progress = target;
    const spinning = !paused && !reduced.matches && progress === 0;
    if (spinning) {
      orbit += dt * 0.145;
      if (orbit > spinLimit) orbit -= 2 * Math.PI;
    }
    const weights = shots.map((_, i) => ease(clamp(1 - Math.abs(progress - i))));
    function mix(value) {
      return shots.reduce((sum, shot, i) => sum + weights[i] * value(shot, i), 0);
    }
    if (sketch) {
      render(mix, weights[0]);
      if (progress !== target) requestDraw();
      return;
    }
    const focus = Array(groups).fill(0);
    shots.forEach((shot, i) => {
      for (const group of shot.focus || []) focus[group] += weights[i];
    });
    render(
      mix((shot, i) => (i === 0 ? orbit : shot.angle)),
      mix((shot) => shot.tilt),
      mix((shot) => shot.zoom),
      [0, 1, 2].map((axis) => mix((shot) => shot.center[axis])),
      weights[0],
      focus,
    );
    if (spinning || progress !== target) requestDraw();
  }
  function paintSketch(mix, idle) {
    const values = {
      "--spot-x": mix((shot) => shot.spot[0]) + "%",
      "--spot-y": mix((shot) => shot.spot[1]) + "%",
      "--spot-r": mix((shot) => shot.spot[2]) + "%",
      "--zoom": mix((shot) => shot.zoom),
      "--idle": idle,
    };
    for (const [name, value] of Object.entries(values)) sketch.style.setProperty(name, value);
  }
  function showFallback() {
    fallback.forEach((img, i) => (img.style.opacity = Number(i === Math.round(target))));
  }
  function update(bounds, height) {
    steps.forEach((step, i) => {
      step.style.setProperty("--chapter-top", bounds[i].top + "px");
    });
    const exit = clamp(1 - bounds[last].bottom / height);
    drawing.style.opacity = 1 - ease(exit);
    visible = exit < 1;
    drawing.inert = exit > 0.45;
    // Only count the overlap between chapters. A long chapter may scroll freely.
    target = bounds.slice(1, last + 1).reduce((sum, box) => sum + clamp(1 - box.top / height), 0);
    if (reduced.matches) target = Math.round(target);
    if (stills) showFallback();
    (canvas || sketch).setAttribute("aria-label", shots[Math.round(target)].name);
    if (toggle) toggle.hidden = !render || target > 0.5 || reduced.matches;
    requestDraw();
  }
  initChapters(update);

  if (model && canvas) {
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.querySelector("span").textContent = paused ? "Play rotation" : "Pause rotation";
      toggle
        .querySelector("path")
        .setAttribute("d", paused ? "M7 5l11 7-11 7Z" : "M8 5v14M16 5v14");
      requestDraw();
    });
    const resize = () => {
      const scale = Math.min(2, Math.max(1.5, devicePixelRatio), 1650 / canvas.clientWidth);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      requestDraw();
    };
    document.addEventListener("visibilitychange", requestDraw);
    canvas.addEventListener("redraw", requestDraw);
    createRenderer(canvas, model)
      .then((drawAssembly) => {
        render = drawAssembly;
        progress = target;
        new ResizeObserver(resize).observe(canvas);
        resize();
        drawing.classList.add("ready");
        toggle.hidden = target > 0.5 || reduced.matches;
      })
      .catch((error) => {
        stills = true;
        drawing.classList.add("failed");
        showFallback();
        console.warn("Using the static CAD previews.", error);
      });
  }

  if (dialog && viewerName) initViewer(dialog, viewerName, requestDraw);
}

// Keep a single full-detail viewer mounted. Opening the dialog promotes it to
// the top layer without discarding the chosen camera or reloading the GLB.
function initViewer(dialog, name, requestDraw) {
  const viewer = dialog.querySelector("model-viewer");
  const initialOrbit = viewer.getAttribute("camera-orbit");
  const initialFov = viewer.getAttribute("field-of-view");
  const section = document.querySelector("#model");
  let loading = false;
  let loadTimer;
  function loadViewer() {
    if (loading) return;
    loading = true;
    window.removeEventListener("scroll", scheduleViewer);
    const module = document.createElement("script");
    module.type = "module";
    module.src = "https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";
    document.head.append(module);
    initRobotModel(name);
  }
  // Keep the full viewer's initialization out of the scroll animation.
  function scheduleViewer() {
    clearTimeout(loadTimer);
    if (!loading && scrollY + innerHeight * 2.1 > section.offsetTop) {
      loadTimer = setTimeout(loadViewer, 300);
    }
  }
  window.addEventListener("scroll", scheduleViewer, { passive: true });
  scheduleViewer();

  for (const button of document.querySelectorAll(".open-viewer")) {
    button.addEventListener("click", () => {
      loadViewer();
      // Keep the in-page footprint unchanged while the viewer is in the top layer.
      dialog.parentElement.style.height = dialog.getBoundingClientRect().height + "px";
      dialog.removeAttribute("open");
      dialog.showModal();
    });
  }
  dialog.querySelector(".close-viewer").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    dialog.setAttribute("open", "");
    dialog.parentElement.style.height = "";
    requestDraw();
  });
  dialog.querySelector(".reset-view").addEventListener("click", () => {
    viewer.cameraOrbit = initialOrbit;
    viewer.cameraTarget = "auto auto auto";
    viewer.fieldOfView = initialFov;
  });
}
