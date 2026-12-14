import { initChapters } from "./chapters.js";

// Preview links leave the three-line frame and the visitor's preferences unchanged.
const frame = new URLSearchParams(location.search).get("portrait");
if (["tide", "sweep", "gyro"].includes(frame)) {
  document.querySelector(".portrait").dataset.frame = frame;
}

for (const trigger of document.querySelectorAll(".skill-trigger")) {
  const panel = document.getElementById(trigger.getAttribute("aria-controls"));
  trigger.addEventListener("click", () => panel.showModal());
  // The sheet fills the dialog, so only a backdrop click targets the dialog itself.
  panel.addEventListener("click", (event) => {
    if (event.target === panel) panel.close();
  });
}

initChapters();
