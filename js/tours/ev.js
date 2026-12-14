import { initTour } from "../tour.js";

// Groups from scripts/tour_geometry.py: 1 rear drive, 2 steering, 3 Arduino,
// 4 odometry pod. The vehicle runs along x, front wheel at negative x.
initTour({
  model: new URL("../../assets/Models/tour/ev.bin", import.meta.url),
  viewer: "ev",
  shots: [
    { name: "Complete electric vehicle", angle: 0.5, tilt: 0.5, zoom: 0.98, center: [0, 0, 0] },
    {
      name: "Rear wheels, axle and drive gears",
      angle: 1.15,
      tilt: 0.55,
      zoom: 2.2,
      center: [232, 5, 0],
      focus: [1],
    },
    {
      name: "Front wheel, servo and four-bar steering linkage",
      angle: -0.75,
      tilt: 0.7,
      zoom: 1.9,
      center: [-169, -10, 3],
      focus: [2],
    },
    {
      name: "Spring-loaded odometry pod",
      angle: 2.4,
      tilt: 0.45,
      zoom: 3.6,
      center: [269, -27, 2],
      focus: [4],
    },
    {
      name: "Arduino Uno controller",
      angle: -2.2,
      tilt: 0.95,
      zoom: 3.4,
      center: [-29, -9, -5],
      focus: [3],
    },
  ],
});
