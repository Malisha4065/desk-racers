// How each kind of surface changes driving.
// grip and speed multiply the car's own values. drag slows the car (per second).
// bounce is how much landing speed is returned (0 = none).
export const SURFACES = {
  wood: { grip: 1, speed: 1, drag: 0, bounce: 0 },
  paper: { grip: 1, speed: 1, drag: 0, bounce: 0 },
  plastic: { grip: 0.9, speed: 1, drag: 0, bounce: 0 },
  boards: { grip: 0.95, speed: 1.08, drag: 0, bounce: 0 },
  rug: { grip: 1.1, speed: 0.62, drag: 0.9, bounce: 0 },
  fabric: { grip: 0.9, speed: 0.85, drag: 0.2, bounce: 0.45 },
  mattress: { grip: 0.85, speed: 0.85, drag: 0.2, bounce: 0.78 },
  dust: { grip: 0.6, speed: 0.95, drag: 0, bounce: 0 },
  juice: { grip: 0.8, speed: 0.42, drag: 2.2, bounce: 0 },
};
