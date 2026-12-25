import { Euler, Vector3 } from 'three';

// F4: fly around the room. Enter drops the car at the camera for free driving.
export function createFreeCam(camera, canvas, input) {
  const el = document.createElement('div');
  el.id = 'freecam';
  el.className = 'debug';
  el.hidden = true;
  el.textContent = 'FREE CAMERA  WASD move, Q/E down/up, Shift fast, drag to look, Enter drops the car here, F4 back';
  document.body.append(el);
  const look = new Euler(0, 0, 0, 'YXZ'), move = new Vector3();
  let dragging = false;
  canvas.addEventListener('pointerdown', () => { dragging = true; });
  addEventListener('pointerup', () => { dragging = false; });
  addEventListener('pointermove', (e) => {
    if (!api.active || !dragging) return;
    look.y -= e.movementX * 0.004;
    look.x = Math.max(-1.55, Math.min(1.55, look.x - e.movementY * 0.004));
  });
  const api = {
    active: false,
    toggle() {
      api.active = !api.active;
      el.hidden = !api.active;
      look.setFromQuaternion(camera.quaternion);
      look.z = 0;
    },
    update(dt) {
      const k = (a, b) => (input.codes.has(a) ? 1 : 0) - (input.codes.has(b) ? 1 : 0);
      camera.quaternion.setFromEuler(look);
      move.set(k('KeyD', 'KeyA'), 0, k('KeyS', 'KeyW')).applyQuaternion(camera.quaternion);
      move.y += k('KeyE', 'KeyQ');
      camera.position.addScaledVector(move, dt * (input.codes.has('ShiftLeft') ? 60 : 18));
    },
  };
  return api;
}
