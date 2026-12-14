import { initMenu } from "./menu.js";
import { initGrain } from "./ocean.js";

// html/project-bridge.html: a drawing set on blueprint paper. Line drawings plot in
// stroke by stroke, photographs print in cyanotype and scan to colour, drawings wipe
// in like a plotter pass, and test results get stamped. The sheet border reports the
// sheet being read and the zone under the pointer. Without this script, or with
// reduced motion, everything is simply shown.
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

initMenu();
initGrain(document.querySelector(".grain"));
root.classList.add("enhanced");

// Plotting: every stroke in a drawing's .ink group gets its own length, start and
// duration, in document order, with a little overlap so the pen never stops dead.
// The .late group (dimensions, hatching, notes) fades in once the pen is done.
const PLOT_TIME = 3.2;
function preparePlot(svg) {
  const after = parseFloat(svg.dataset.after || 0);
  const strokes = [
    ...svg.querySelectorAll(".ink :is(path, line, polyline, polygon, rect, circle, ellipse)"),
  ].filter((element) => !element.closest("clipPath"));
  let time = 0;
  const timing = strokes.map((element) => {
    const length = element.getTotalLength();
    const duration = Math.min(1.1, Math.max(0.2, length / 140));
    const start = time;
    time += duration * 0.42;
    return { element, length, start, duration };
  });
  const last = timing.at(-1);
  const total = last ? last.start + last.duration : 0;
  const scale = total > PLOT_TIME ? PLOT_TIME / total : 1;
  for (const { element, length, start, duration } of timing) {
    element.style.setProperty("--len", (length + 0.5).toFixed(2));
    element.style.setProperty("--d", `${(after + start * scale).toFixed(3)}s`);
    element.style.setProperty("--dur", `${(duration * scale).toFixed(3)}s`);
  }
  svg.style.setProperty("--end", `${(after + total * scale * 0.85).toFixed(2)}s`);
  [...svg.querySelectorAll(".late > *")].forEach((element, i) => element.style.setProperty("--i", i));
}
for (const svg of document.querySelectorAll("svg.plot")) preparePlot(svg);

// Numbers count up from zero with their own number of decimal places.
function countUp(element) {
  const text = element.dataset.count;
  const target = parseFloat(text);
  const places = (text.split(".")[1] || "").length;
  const delay = parseFloat(element.dataset.after || element.closest("[data-after]")?.dataset.after || 0) * 1000;
  const duration = 1100;
  let start;
  function step(now) {
    start ??= now;
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    element.textContent = (target * eased).toFixed(places);
    if (t < 1) requestAnimationFrame(step);
  }
  element.textContent = (0).toFixed(places);
  setTimeout(() => requestAnimationFrame(step), delay);
}

// Photographs: a scan head crosses each print once.
for (const frame of document.querySelectorAll(".scan-frame")) {
  const head = document.createElement("span");
  head.className = "scan-head";
  head.setAttribute("aria-hidden", "true");
  frame.append(head);
}
function measureScans() {
  for (const frame of document.querySelectorAll(".scan-frame")) {
    frame.style.setProperty("--scan-width", `${frame.clientWidth - 22}px`);
  }
}
measureScans();
window.addEventListener("resize", measureScans);

// Stagger values used by the CSS.
document.querySelectorAll(".weight-bar span").forEach((span, i) => span.style.setProperty("--n", i));
document.querySelectorAll(".criteria li").forEach((item, i) => item.style.setProperty("--n", i));
document.querySelectorAll(".gauge").forEach((gauge, i) => gauge.style.setProperty("--n", i));
document
  .querySelectorAll(".pugh.screening tbody tr")
  .forEach((row, r) => row.querySelectorAll("td").forEach((cell, c) => cell.style.setProperty("--n", r * 4 + c)));

// Reveal once, when an element is well into view. Elements arriving together follow
// one another.
const revealer = new IntersectionObserver(
  (entries) => {
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach(({ target }, order) => {
        revealer.unobserve(target);
        if (target.matches(".plate, .tests tbody tr")) {
          target.style.setProperty("--delay", `${order * (target.matches("tr") ? 0.16 : 0.18)}s`);
        }
        target.classList.add("seen");
        for (const counter of target.querySelectorAll("[data-count]")) countUp(counter);
      });
  },
  { rootMargin: "0px 0px -12% 0px", threshold: 0.2 },
);

if (!reduced.matches) {
  root.classList.add("bp-ready");
  const watched = [
    "svg.plot",
    ".scan",
    ".plate",
    ".weights",
    ".criteria",
    ".gauges",
    ".tests tbody tr",
    ".pugh.screening",
    ".title-block",
    ".figures",
  ];
  for (const element of document.querySelectorAll(watched.join(", "))) revealer.observe(element);
  // Counters outside those blocks still count when they arrive.
  for (const counter of document.querySelectorAll("[data-count]")) {
    if (!counter.closest(watched.join(", "))) revealer.observe(counter);
  }
}

// Section A–A: the legend and the drawing's callouts point at each other.
const callouts = [...document.querySelectorAll(".section-view .callout")];
document.querySelectorAll(".legend li").forEach((item, i) => {
  const callout = callouts[i];
  if (!callout) return;
  const light = (on) => {
    item.classList.toggle("lit", on);
    callout.classList.toggle("lit", on);
  };
  item.addEventListener("pointerenter", () => light(true));
  item.addEventListener("pointerleave", () => light(false));
  callout.addEventListener("pointerenter", () => light(true));
  callout.addEventListener("pointerleave", () => light(false));
  callout.style.pointerEvents = "all";
});

// The sheet being read: its number in the title strip, its link in the masthead.
const sheets = [...document.querySelectorAll(".sheet[data-sheet]")];
const navLinks = [...document.querySelectorAll(".masthead nav a")];
const sheetNo = document.querySelector(".ts-sheet");
const sheetTitle = document.querySelector(".ts-title");
let current;
function trackSheet() {
  const line = innerHeight * 0.4;
  let active = sheets[0];
  for (const sheet of sheets) if (sheet.getBoundingClientRect().top <= line) active = sheet;
  if (active === current) return;
  current = active;
  sheetNo.textContent = active.dataset.sheet;
  sheetTitle.textContent = active.dataset.label;
  const id = active.dataset.nav || active.id;
  for (const link of navLinks) {
    if (link.hash === `#${id}`) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

// The drawings printed faintly behind each sheet drift a little slower than the page.
const ghosts = [...document.querySelectorAll(".ghost")];
function drift() {
  if (reduced.matches) return;
  const middle = innerHeight / 2;
  for (const ghost of ghosts) {
    const box = ghost.parentElement.getBoundingClientRect();
    if (box.bottom < -200 || box.top > innerHeight + 200) continue;
    const offset = box.top + box.height / 2 - middle;
    ghost.style.setProperty("--shift", `${(offset * -0.12).toFixed(1)}px`);
  }
}

let frame = 0;
function onScroll() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    trackSheet();
    drift();
    root.classList.toggle("submerged", scrollY > 28);
  });
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
onScroll();

// The pointer's position as a drawing zone (C4), with faint crosshair guides.
const crosshair = document.querySelector(".crosshair");
const zoneOut = document.querySelector(".ts-zone");
const columns = [...document.querySelectorAll(".zones-x li")];
const rows = [...document.querySelectorAll(".zones-y li")];
let zone = "";
window.addEventListener(
  "pointermove",
  (event) => {
    if (!finePointer.matches || event.pointerType !== "mouse") return;
    crosshair.style.setProperty("--cx", `${event.clientX}px`);
    crosshair.style.setProperty("--cy", `${event.clientY}px`);
    crosshair.classList.add("on");
    const col = Math.min(columns.length - 1, Math.max(0, Math.floor((event.clientX / innerWidth) * columns.length)));
    const row = Math.min(rows.length - 1, Math.max(0, Math.floor((event.clientY / innerHeight) * rows.length)));
    const next = rows[row].textContent + columns[col].textContent;
    if (next === zone) return;
    zone = next;
    zoneOut.textContent = zone;
    columns.forEach((li, i) => li.classList.toggle("on", i === col));
    rows.forEach((li, i) => li.classList.toggle("on", i === row));
  },
  { passive: true },
);
document.documentElement.addEventListener("pointerleave", () => {
  crosshair.classList.remove("on");
  columns.forEach((li) => li.classList.remove("on"));
  rows.forEach((li) => li.classList.remove("on"));
  zone = "";
  zoneOut.textContent = "—";
});
