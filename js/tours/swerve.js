import { initTour } from "../tour.js";

// Groups from scripts/tour_geometry.py: 1 featured module, 2 other modules,
// 3 arm and claw, 4 controllers. Centers are millimetres in the baked assembly.
initTour({
  model: new URL("../../assets/Models/tour/swerve.bin", import.meta.url),
  viewer: "swerve",
  shots: [
    { name: "Complete swerve drivetrain", angle: 0.65, tilt: 0.5, zoom: 1, center: [0, 0, 0] },
    {
      name: "The three swerve modules",
      angle: 1.0,
      tilt: 0.62,
      zoom: 1.05,
      center: [0, -40, -60],
      focus: [1, 2],
    },
    {
      name: "One coaxial swerve module",
      angle: 0.4,
      tilt: 0.35,
      zoom: 2.1,
      center: [106, -48, -155],
      focus: [1],
    },
    { name: "Arm and claw", angle: -0.6, tilt: 0.45, zoom: 1.05, center: [40, 30, 0], focus: [3] },
    {
      name: "Raspberry Pi and controllers",
      angle: -2.3,
      tilt: 0.95,
      zoom: 2.2,
      center: [23, -20, -86],
      focus: [4],
    },
  ],
});
