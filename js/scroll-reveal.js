export function initSectionSnap(chapters, reduced) {
  // Keep native wheel, keyboard and touch scrolling. Only settle after the gesture ends.
  // A slow render during a long anchor jump is not the end of the gesture.
  const nativeEnd = "onscrollend" in document;
  let timer;
  let touch = false;
  let previous = scrollY;
  let direction = 1;
  function settle() {
    if (touch || reduced.matches || document.querySelector(".lightbox-open, dialog:modal")) return;
    const height = window.innerHeight;
    for (const section of chapters.slice(1)) {
      const { top } = section.getBoundingClientRect();
      if (top <= 1 || top >= height - 1) continue;
      // Small nudges return to the starting chapter. A deliberate scroll crosses the boundary.
      const advance = direction > 0 ? top < height * 0.78 : top < height * 0.22;
      window.scrollBy({ top: advance ? top : top - height, behavior: "smooth" });
      break;
    }
  }
  window.addEventListener(
    "scroll",
    () => {
      clearTimeout(timer);
      if (scrollY !== previous) direction = Math.sign(scrollY - previous);
      previous = scrollY;
      if (!nativeEnd) schedule();
    },
    { passive: true },
  );
  window.addEventListener(
    "touchstart",
    () => {
      clearTimeout(timer);
      touch = true;
    },
    { passive: true },
  );
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(settle, 180);
  }
  if (nativeEnd) document.addEventListener("scrollend", schedule);
  function release() {
    touch = false;
    if (!nativeEnd) schedule();
  }
  window.addEventListener("touchend", release);
  window.addEventListener("touchcancel", release);
}
