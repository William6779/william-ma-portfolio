// The masthead's compact menu below 800px. Shared by every page that uses `.masthead`.
export function initMenu() {
  const menu = document.querySelector("#main-nav");
  const toggle = document.querySelector(".menu-toggle");
  if (!menu || !toggle) return;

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
}
