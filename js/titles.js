// Section titles are typed out when the visitor reaches them: letter by letter at
// an uneven, human pace, behind a caret that blinks out at the end. Each title
// plays once. Reduced motion shows titles at once. Every [data-title] heading
// takes part, plus the photography roll headings.
const TITLES = "[data-title], .roll-head h2";
// A title starts once it has been in view this long while the page is still.
// Titles passed during a jump wait until the visitor comes back to them.
const SETTLE = 200;
// Viewport heights per second. The home and project pages always come to rest on
// a chapter, so their titles wait for the page to stop. The artwork and
// photography pages scroll freely, so their titles also start at reading speed.
const STILL = 0.15;
const READING = 1.5;

export function initTitles() {
  const headings = [...document.querySelectorAll(TITLES)];
  if (!headings.length) return;
  headings.forEach(splitTitle);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  headings.forEach((heading) => heading.classList.add("t-ready"));

  const pending = new Map(headings.map((heading) => [heading, null]));
  let lastY = scrollY;
  let lastTime = performance.now();
  let frame = 0;
  let trailing;
  let later;
  // A link to a section scrolls past others on the way, and a page opened at a
  // section (index.html#work) scrolls there only once it has loaded. Hold every
  // title until the destination reaches the top of the window or the page can
  // scroll no further, even if the page stalls mid-jump.
  let jumping = false;
  let target;
  let deadline = 0;
  let landed;
  function jump(hash) {
    target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    jumping = true;
    deadline = performance.now() + 2500;
    clearTimeout(landed);
    landed = setTimeout(land, 150);
  }
  function land() {
    const offset = target.getBoundingClientRect().top - parseFloat(getComputedStyle(target).scrollMarginTop);
    // A short last section can't reach the top: the page stops below it.
    const stuck = offset > 4 && scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    if (Math.abs(offset) > 4 && !stuck && performance.now() < deadline) {
      landed = setTimeout(land, 150);
      return;
    }
    jumping = false;
    lastY = scrollY;
    lastTime = performance.now();
    check();
  }
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    if (link && link.hash.length > 1) jump(link.hash);
  });

  function check() {
    frame = 0;
    if (jumping) return;
    const now = performance.now();
    const speed = (Math.abs(scrollY - lastY) / Math.max(16, now - lastTime)) * 1000;
    lastY = scrollY;
    lastTime = now;
    let waiting = false;
    for (const [heading, since] of pending) {
      const limit = heading.closest(".chapter") ? STILL : READING;
      if (!arrived(heading)) {
        pending.set(heading, null);
      } else if (speed > innerHeight * limit) {
        // Look again shortly: the page may already have come to rest.
        pending.set(heading, null);
        waiting = true;
      } else if (since === null) {
        pending.set(heading, now);
        waiting = true;
      } else if (now - since >= SETTLE) {
        pending.delete(heading);
        typeOut(heading);
      } else {
        waiting = true;
      }
    }
    clearTimeout(later);
    if (waiting) later = setTimeout(check, 80);
    if (!pending.size) {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    }
  }
  // Check on every frame of a scroll, and once more after it ends, when the
  // home and project pages have settled on a chapter.
  function onScroll() {
    if (jumping) return;
    if (!frame) frame = requestAnimationFrame(check);
    clearTimeout(trailing);
    trailing = setTimeout(check, 150);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  if (location.hash.length > 1) jump(location.hash);
  onScroll();
}

// In the reading area of the window and, on the home and project pages, in the
// chapter that js/chapters.js has made active: a chapter can sit on screen while
// still faded out.
function arrived(heading) {
  const chapter = heading.closest(".chapter");
  if (chapter && !chapter.classList.contains("active")) return false;
  const { top, bottom } = heading.getBoundingClientRect();
  return bottom > innerHeight * 0.05 && top < innerHeight * 0.8;
}

// Wrap every character in a span, inside the heading's existing spans so their
// styles and scroll motion still apply. Screen readers get one plain copy.
function splitTitle(heading) {
  const text = heading.textContent.replace(/\s+/g, " ").trim();
  for (const node of [...heading.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
      const span = document.createElement("span");
      node.replaceWith(span);
      span.append(node);
    }
  }
  for (const part of heading.children) {
    part.setAttribute("aria-hidden", "true");
    const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const pieces = document.createDocumentFragment();
      for (const piece of node.textContent.split(/(\s+)/)) {
        if (!piece) continue;
        if (!piece.trim()) {
          pieces.append(" ");
          continue;
        }
        const word = document.createElement("span");
        word.className = "t-word";
        for (const character of piece) {
          const span = document.createElement("span");
          span.className = "t-char";
          span.textContent = character;
          word.append(span);
        }
        pieces.append(word);
      }
      node.replaceWith(pieces);
    }
  }
  const label = document.createElement("span");
  label.className = "visually-hidden";
  label.textContent = text;
  heading.prepend(label);
  heading.classList.add("t-split");
}

// A person typing: quick runs of letters, slight hesitations, a beat between words.
// Each letter gets the time it lands (--t) and how long the caret rests on it (--hold).
function typeOut(heading) {
  const chars = [...heading.querySelectorAll(".t-char")];
  let time = 0.05;
  const times = chars.map((char) => {
    const at = time;
    time += 0.045 + Math.random() * 0.06;
    if (!char.nextElementSibling && char !== chars.at(-1)) time += 0.08 + Math.random() * 0.08;
    return at;
  });
  chars.forEach((char, i) => {
    char.style.setProperty("--t", `${times[i].toFixed(3)}s`);
    char.style.setProperty("--hold", `${((times[i + 1] ?? time) - times[i]).toFixed(3)}s`);
  });
  chars.at(-1)?.classList.add("t-last");
  heading.classList.add("t-play");
}
