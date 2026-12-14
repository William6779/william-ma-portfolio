import { initTour } from "../tour.js";

// No 3D export yet: spots are percentages of the CAD render (MachinesCAD.png).
initTour({
  shots: [
    { name: "CAD drawing of the lever mechanism", spot: [50, 50, 150], zoom: 1 },
    { name: "Pivot supports at the top of the uprights", spot: [27, 50, 24], zoom: 1.2 },
    { name: "Lever arms on their pivots", spot: [60, 28, 42], zoom: 1.05 },
  ],
});
