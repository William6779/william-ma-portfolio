import { initSectionSnap } from "./scroll-reveal.js";
import { initGrain, initOcean } from "./ocean.js";

export function initChapters(onScroll = () => {}) {
  const root = document.documentElement;
  const chapters = [...document.querySelectorAll(".chapter")];
  const links = document.querySelectorAll(".masthead nav a, .depth-index a, .drawing-bar a");
  const ocean = document.querySelector(".ocean");
  const grain = document.querySelector(".grain");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const menu = document.querySelector("#main-nav");
  const toggle = document.querySelector(".menu-toggle");

  function setMenu(open) {
    menu.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  document.addEventListener("focusin", (event) => {
    if (!menu.contains(event.target) && event.target !== toggle) setMenu(false);
  });
  document.addEventListener("click", (event) => {
    if (!toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.classList.contains("open")) {
      setMenu(false);
      toggle.focus();
    }
  });

  const clamp = (n) => Math.max(0, Math.min(1, n));
  let current;
  let pending = false;
  function render() {
    pending = false;
    const height = window.innerHeight;
    const bounds = chapters.map((section) => section.getBoundingClientRect());
    let best = -1;
    let active;
    bounds.forEach(({ top, bottom }, i) => {
      // A chapter taller than the window stays sharp throughout its reading range.
      const offset = (Math.max(top, 0) + Math.min(0, bottom - height)) / height;
      const distance = clamp(Math.abs(offset));
      const focus = 1 - distance ** 2 * (3 - 2 * distance);
      const chapter = chapters[i];
      if (focus > best) {
        best = focus;
        active = chapter;
      }
      chapter.style.setProperty("--offset", Math.max(-1, Math.min(1, offset)).toFixed(3));
      chapter.style.setProperty("--focus", reduced.matches ? 1 : (focus * focus).toFixed(3));
    });
    if (active !== current) {
      current?.classList.remove("active");
      current = active;
      current.classList.add("active");
      for (const link of links) {
        const sectionId = link.closest(".masthead")
          ? current.dataset.nav || current.id
          : current.id;
        if (link.hash === "#" + sectionId) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
    onScroll(bounds, height);
    const depth = clamp(scrollY / Math.max(1, root.scrollHeight - height));
    ocean.style.setProperty("--depth", depth);
    ocean.style.setProperty("--waves", 1 - 0.74 * clamp(depth * 3));
    grain.style.setProperty("--haze", reduced.matches ? 0 : (1 - best) * 2);
    root.classList.toggle("submerged", scrollY > 28);
  }
  function requestRender() {
    if (!pending) requestAnimationFrame(render);
    pending = true;
  }

  initSectionSnap(chapters, reduced);
  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", requestRender);
  reduced.addEventListener("change", requestRender);
  document.addEventListener("focusin", (event) => {
    const section = event.target.closest(".chapter");
    // Reposition only for keyboard navigation. Moving a button on pointer-down
    // can shift it away from the pointer before the click is delivered.
    if (!section || !event.target.matches(":focus-visible") || event.target.closest("dialog"))
      return;
    if (section.offsetHeight <= innerHeight + 1) {
      if (section !== current) section.scrollIntoView({ behavior: "instant" });
      return;
    }
    // On short screens, centering the last control can expose the next chapter
    // and trigger a snap away from the focused control. Stay inside this chapter.
    if (event.target.matches(".skill-trigger")) {
      const { top, bottom } = section.getBoundingClientRect();
      const target = event.target.getBoundingClientRect();
      const header = document.querySelector(".masthead").offsetHeight;
      const delta =
        Math.min(target.top - header - 8, 0) + Math.max(target.bottom - innerHeight + 8, 0);
      const shift = Math.max(top, Math.min(bottom - innerHeight, delta));
      if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
    }
  });
  root.classList.add("enhanced");
  render();
  initGrain(grain);
  initOcean(ocean.querySelector("canvas"), reduced);
}
