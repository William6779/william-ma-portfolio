import { initTour } from "../tour.js";

// Each shot uses the same world coordinates. Focus follows the position of the
// section boundary, including on a reverse scroll or a direct chapter link.
initTour({
  model: new URL("../../assets/Models/tour/robot-tour.bin", import.meta.url),
  viewer: "robot-tour",
  shots: [
    { name: "Complete Robot Tour assembly", angle: 0.65, tilt: 0.57, zoom: 1.02, center: [0, 0, 0] },
    {
      name: "Driven wheels, belts, pulleys and motors",
      angle: 1.05,
      tilt: 0.51,
      zoom: 1.08,
      center: [0, 0, 0],
      focus: [1],
    },
    {
      name: "Structural plates and chassis",
      angle: -0.56,
      tilt: 0.71,
      zoom: 1.02,
      center: [0, 0, 0],
      focus: [2],
    },
    {
      name: "Raspberry Pi 4B controller",
      angle: -2.47,
      tilt: 0.84,
      zoom: 2.18,
      center: [-19, 28, -44],
      focus: [3],
    },
  ],
});
