import { initTour } from "../tour.js";

// Groups from scripts/tour_geometry.py: 1 mecanum drivetrain, 2 intake,
// 3 sorter and pusher, 4 turret. Centers are millimetres in the baked assembly.
initTour({
  model: new URL("../../assets/Models/tour/ftc.bin", import.meta.url),
  viewer: "ftc",
  shots: [
    { name: "Complete FTC Decode robot", angle: 0.65, tilt: 0.45, zoom: 1.05, center: [0, 0, 0] },
    {
      name: "Mecanum wheels, drive motors and chassis",
      angle: 1.0,
      tilt: 0.55,
      zoom: 1.15,
      center: [-27, -100, 0],
      focus: [1],
    },
    {
      name: "Belt-driven intake wheels",
      angle: 1.9,
      tilt: 0.45,
      zoom: 1.5,
      center: [139, -86, 7],
      focus: [2],
    },
    {
      name: "Rotating sorter and telescoping pusher",
      angle: 2.6,
      tilt: 0.6,
      zoom: 1.35,
      center: [-75, -36, 0],
      focus: [3],
    },
    {
      name: "Flywheel turret and Limelight camera",
      angle: -0.6,
      tilt: 0.5,
      zoom: 1.5,
      center: [-18, 128, 3],
      focus: [4],
    },
  ],
});
