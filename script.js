import { initLocalTime } from "./js/clock.js";
import { initLightbox } from "./js/lightbox.js";
import { initTitles } from "./js/titles.js";

// Each initializer skips pages that do not contain its feature.
initLocalTime();
initLightbox();
initTitles();
