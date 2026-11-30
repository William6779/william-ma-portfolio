import { initLocalTime } from "./js/clock.js";
import { initScrollReveal } from "./js/scroll-reveal.js";
import { initLightbox } from "./js/lightbox.js";

// Each initializer skips pages that do not contain its feature.
initLocalTime();
initScrollReveal();
initLightbox();
