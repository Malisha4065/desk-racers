import { CAR_TUNING } from '../physics/car.js';

// The four cars. The numbers multiply the values in CAR_TUNING, mass decides
// who gets pushed, and shape stretches the body [wide, tall, long].
export const CARS = [
  { id: 'windup', name: 'Windup', about: 'Good at everything', color: '#e4362e', shape: [1, 1, 1], wheel: 1, mass: 1, tune: {} },
  { id: 'pepper', name: 'Pepper', about: 'Sticks to corners, light', color: '#f39a1f', shape: [0.96, 1.05, 0.88], wheel: 0.96, mass: 0.7, tune: { topSpeed: 0.965, acceleration: 1.15, grip: 1.25, steering: 1.07 } },
  { id: 'dart', name: 'Dart', about: 'Very fast, slides a lot', color: '#2f8fe0', shape: [1, 0.86, 1.08], wheel: 1, mass: 0.95, tune: { topSpeed: 1.055, acceleration: 0.95, grip: 0.84, steering: 0.98 } },
  { id: 'boulder', name: 'Boulder', about: 'Heavy, shoves others away', color: '#4aa35a', shape: [1.08, 1.14, 1.05], wheel: 1.03, mass: 1.9, tune: { topSpeed: 1.015, acceleration: 0.9, grip: 1.05, steering: 0.95 } },
];

export const carById = (id) => CARS.find((c) => c.id === id) ?? CARS[0];

// The car's own values. They follow CAR_TUNING, so the F2 sliders still work.
export function tuningFor(car) {
  const own = Object.create(CAR_TUNING);
  for (const [key, k] of Object.entries(car.tune)) Object.defineProperty(own, key, { get: () => CAR_TUNING[key] * k, enumerable: true });
  return own;
}

// Bars in the menu, from 0 to 1.
export function statsFor({ tune, mass }) {
  const bar = (v, low, high) => Math.max(0.12, Math.min(1, (v - low) / (high - low)));
  return { Speed: bar(tune.topSpeed ?? 1, 0.92, 1.065), Grip: bar(tune.grip ?? 1, 0.7, 1.28), Weight: bar(mass, 0.3, 2) };
}
