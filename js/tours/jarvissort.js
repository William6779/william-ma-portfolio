import { initTour } from "../tour.js";

// No 3D export yet: spots are percentages of the CAD render (JarvisCAD.png).
initTour({
  shots: [
    { name: "CAD drawing of the JarvisSort system", spot: [50, 50, 150], zoom: 1 },
    { name: "Gantry rails and carriages", spot: [52, 50, 58], zoom: 1 },
    { name: "Servo-driven gripper", spot: [46, 70, 22], zoom: 1.35 },
  ],
});
