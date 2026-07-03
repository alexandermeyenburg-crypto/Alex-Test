// Eingabe: Pointer Lock, Maus-Look (Yaw/Pitch) und Tastenzustand.
// Physische Tastencodes (e.code), damit WASD auch auf QWERTZ funktioniert.

const MOUSE_SENSITIVITY = 0.0022;
const MAX_PITCH = Math.PI / 2 - 0.001;

export class Controls {
  constructor(domElement, lockOverlay) {
    this.domElement = domElement;
    this.lockOverlay = lockOverlay;

    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.isLocked = false;
    // true, solange ein UI (Inventar) offen ist → „Klicken zum Spielen" unterdrücken
    this.overlaySuppressed = false;

    // Einmalige Tastendrücke (z. B. Springen), die pro Frame abgefragt werden
    this.pressedThisFrame = new Set();

    lockOverlay.addEventListener('click', () => {
      this.domElement.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.domElement;
      this.refreshOverlay();
      if (!this.isLocked) this.keys.clear();
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;
      this.yaw -= e.movementX * MOUSE_SENSITIVITY;
      this.pitch -= e.movementY * MOUSE_SENSITIVITY;
      this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
    });

    document.addEventListener('keydown', (e) => {
      if (!this.isLocked) return;
      if (!e.repeat) this.pressedThisFrame.add(e.code);
      this.keys.add(e.code);
    });

    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  refreshOverlay() {
    this.lockOverlay.classList.toggle(
      'hidden',
      this.isLocked || this.overlaySuppressed
    );
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressedThisFrame.has(code);
  }

  // Am Ende jedes Frames aufrufen
  endFrame() {
    this.pressedThisFrame.clear();
  }
}
