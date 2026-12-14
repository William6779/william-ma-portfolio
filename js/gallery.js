import { initLight, initPigment } from "./atmosphere.js";
import { initMenu } from "./menu.js";
import { initGrain } from "./ocean.js";

// Shared by html/art.html and html/photo.html. The root's data-gallery ("art" or
// "photo") chooses the background and the motion. Without this script, every piece
// is visible and links straight to its original file.
const root = document.documentElement;
const kind = root.dataset.gallery;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const ocean = document.querySelector(".ocean");

const pieces = [...document.querySelectorAll(".piece")].map((figure) => {
  const link = figure.querySelector(".piece-link");
  const image = link.querySelector("img");
  // The photo rows size every frame from its shape, so none are cropped.
  const ratio = image.getAttribute("width") / image.getAttribute("height");
  figure.style.setProperty("--r", ratio.toFixed(4));
  return {
    figure,
    link,
    image,
    number: figure.querySelector(".piece-no")?.textContent.trim(),
    title: figure.querySelector(".piece-title").textContent.trim(),
  };
});

// Reveal pieces as they arrive. Pieces that arrive together follow one another,
// and none starts until its image can be drawn.
function loaded(image) {
  if (!image || image.complete) return Promise.resolve();
  return new Promise((resolve) => {
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", resolve, { once: true });
  });
}
const revealer = new IntersectionObserver(
  (entries) => {
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach(({ target }, order) => {
        revealer.unobserve(target);
        target.style.setProperty("--delay", `${order * 0.12}s`);
        loaded(target.querySelector("img")).then(() => target.classList.add("seen"));
      });
  },
  { rootMargin: "0px 0px -6% 0px", threshold: 0.08 },
);
for (const element of document.querySelectorAll(".piece, .roll, .hero-piece")) {
  revealer.observe(element);
}
// Once a wash has finished, drop its mask so the browser stops compositing it.
document.addEventListener("animationend", (event) => {
  if (event.animationName === "wash") event.target.closest(".piece, .hero-piece")?.classList.add("done");
});

// Artwork: a framed piece tips slightly toward the pointer, and light follows it.
if (kind === "art") {
  for (const { link } of pieces) {
    link.addEventListener("pointermove", (event) => {
      if (!finePointer.matches || reduced.matches) return;
      const box = link.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      link.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      link.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      link.style.setProperty("--tilt-x", `${((0.5 - y) * 3).toFixed(2)}deg`);
      link.style.setProperty("--tilt-y", `${((x - 0.5) * 3).toFixed(2)}deg`);
    });
    link.addEventListener("pointerleave", () => {
      link.style.removeProperty("--tilt-x");
      link.style.removeProperty("--tilt-y");
    });
  }
}

// Photography: each photograph drifts inside its frame as the page moves past it.
const onScreen = new Set();
if (kind === "photo") {
  const watcher = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) onScreen.add(target);
      else onScreen.delete(target);
    }
    requestRender();
  });
  pieces.forEach(({ link }) => watcher.observe(link));
}

let pending = false;
function render() {
  pending = false;
  const depth = scrollY / Math.max(1, root.scrollHeight - innerHeight);
  ocean.style.setProperty("--depth", (depth * 0.85).toFixed(3));
  root.classList.toggle("submerged", scrollY > 28);
  if (reduced.matches) return;
  for (const link of onScreen) {
    const { top, height } = link.getBoundingClientRect();
    const offset = Math.max(-0.6, Math.min(0.6, (top + height / 2) / innerHeight - 0.5));
    link.style.setProperty("--shift", `${(offset * -7).toFixed(2)}%`);
  }
}
function requestRender() {
  if (!pending) requestAnimationFrame(render);
  pending = true;
}
window.addEventListener("scroll", requestRender, { passive: true });
window.addEventListener("resize", requestRender);

// The loupe: one piece at a time, full screen. It grows out of the piece that was
// chosen and shrinks back into it, and steps through the rest in order.
function initLoupe() {
  if (!pieces.length) return;
  const loupe = document.createElement("dialog");
  loupe.className = "loupe";
  loupe.setAttribute("aria-label", kind === "art" ? "Artwork viewer" : "Photograph viewer");
  loupe.innerHTML = `
    <button class="loupe-close" type="button" aria-label="Close viewer">
      <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5" /></svg>
    </button>
    <button class="loupe-step" type="button" data-step="-1" aria-label="Previous">
      <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8" /></svg>
    </button>
    <div class="loupe-stage"><img class="loupe-image" alt="" /></div>
    <button class="loupe-step" type="button" data-step="1" aria-label="Next">
      <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8" /></svg>
    </button>
    <p class="loupe-caption" aria-live="polite">
      <span class="piece-no"></span>
      <span class="loupe-title"></span>
      <a class="loupe-original" target="_blank" rel="noopener">Full resolution
        <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14" /></svg></a>
    </p>`;
  document.body.append(loupe);
  const image = loupe.querySelector(".loupe-image");
  const number = loupe.querySelector(".piece-no");
  const title = loupe.querySelector(".loupe-title");
  const original = loupe.querySelector(".loupe-original");
  let current = 0;

  function transition(update) {
    if (reduced.matches || !document.startViewTransition) {
      update();
      return Promise.resolve();
    }
    return document.startViewTransition(update).finished.catch(() => {});
  }
  // Show the preview at once (it is already loaded), then swap in the original.
  function show(index) {
    current = (index + pieces.length) % pieces.length;
    const piece = pieces[current];
    image.src = piece.image.currentSrc || piece.image.src;
    image.alt = piece.image.alt;
    number.textContent = `${piece.number} / ${String(pieces.length).padStart(2, "0")}`;
    title.textContent = piece.title;
    original.href = piece.link.href;
    const full = new Image();
    full.src = piece.link.href;
    full
      .decode()
      .then(() => {
        if (pieces[current] === piece) image.src = full.src;
      })
      .catch(() => {});
    return image.decode().catch(() => {});
  }

  function open(index) {
    const from = pieces[index].link;
    from.style.viewTransitionName = "piece";
    transition(async () => {
      from.style.viewTransitionName = "";
      image.style.viewTransitionName = "piece";
      await show(index);
      loupe.showModal();
    }).then(() => (image.style.viewTransitionName = ""));
  }
  function step(direction) {
    root.classList.add("stepping");
    root.style.setProperty("--dir", direction);
    image.style.viewTransitionName = "piece";
    transition(() => show(current + direction)).then(() => {
      root.classList.remove("stepping");
      image.style.viewTransitionName = "";
    });
  }
  let closing = false;
  function close() {
    if (closing || !loupe.open) return;
    closing = true;
    const to = pieces[current].link;
    image.style.viewTransitionName = "piece";
    transition(() => {
      image.style.viewTransitionName = "";
      loupe.close();
      // Land on the piece last viewed, which may be further down the page.
      const box = to.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) to.scrollIntoView({ block: "center", behavior: "instant" });
      to.style.viewTransitionName = "piece";
    }).then(() => {
      to.style.viewTransitionName = "";
      closing = false;
    });
  }

  pieces.forEach(({ link }, index) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      // Keep the browser's own behaviour for opening the original in a new tab.
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(index);
    });
  });
  loupe.querySelector(".loupe-close").addEventListener("click", close);
  for (const button of loupe.querySelectorAll(".loupe-step")) {
    button.addEventListener("click", () => step(Number(button.dataset.step)));
  }
  loupe.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  loupe.addEventListener("close", () => {
    pieces[current].link.focus({ preventScroll: true });
  });
  // A swipe steps through the pieces; a tap outside the image closes the loupe.
  let startX = null;
  let swiped = false;
  const stage = loupe.querySelector(".loupe-stage");
  image.draggable = false;
  stage.addEventListener("pointerdown", (event) => {
    startX = event.clientX;
    swiped = false;
  });
  stage.addEventListener("pointerup", (event) => {
    if (startX === null) return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) > 50) {
      swiped = true;
      step(distance < 0 ? 1 : -1);
    }
  });
  loupe.addEventListener("click", (event) => {
    if (swiped) return;
    if (event.target === loupe || event.target === stage) close();
  });
  loupe.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });
}

initMenu();
initLoupe();
initGrain(document.querySelector(".grain"));
const canvas = ocean.querySelector("canvas");
if (kind === "art") initPigment(canvas, reduced);
else initLight(canvas, reduced);
root.classList.add("enhanced");
render();
