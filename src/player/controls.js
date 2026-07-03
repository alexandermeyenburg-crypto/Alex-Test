// Eingabe: Maus-Look (Yaw/Pitch) und Tastenzustand.
// Physische Tastencodes (e.code), damit WASD auch auf QWERTZ funktioniert.
//
// Zwei Modi:
// 1. Pointer Lock (Standard): Maus wird gefangen, ESC gibt sie frei.
// 2. Fallback ohne Pointer Lock (z. B. eingebettete iframes, die die
//    Berechtigung nicht gewähren): Maus-Look über movementX/Y normaler
//    mousemove-Events, ESC pausiert. Wird automatisch aktiviert, wenn
//    Pointer Lock nicht verfügbar ist oder abgelehnt wird.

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
    this.everLocked = false; // Pointer Lock hat schon einmal funktioniert
    this.fallback = false; // Pointer Lock dauerhaft nicht verfügbar
    this.fallbackActive = false; // Fallback-Modus gerade „im Spiel"
    // true, solange ein UI (Inventar) offen ist → „Klicken zum Spielen" unterdrücken
    this.overlaySuppressed = false;

    // Einmalige Tastendrücke (z. B. Springen), die pro Frame abgefragt werden
    this.pressedThisFrame = new Set();

    lockOverlay.addEventListener('click', () => this.activate());

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.domElement;
      if (this.isLocked) this.everLocked = true;
      this.refreshOverlay();
      if (!this.isLocked) this.keys.clear();
    });

    document.addEventListener('pointerlockerror', () => {
      // Nie erfolgreich gelockt → Umgebung blockiert Pointer Lock generell
      if (!this.everLocked) {
        this.fallback = true;
        this.enterFallback();
      } else {
        this.refreshOverlay();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isActive()) return;
      this.yaw -= e.movementX * MOUSE_SENSITIVITY;
      this.pitch -= e.movementY * MOUSE_SENSITIVITY;
      this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
    });

    document.addEventListener('keydown', (e) => {
      if (this.fallbackActive && e.code === 'Escape') {
        this.deactivate();
        return;
      }
      if (!this.isActive()) return;
      if (!e.repeat) this.pressedThisFrame.add(e.code);
      this.keys.add(e.code);
    });

    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  // „Spiel läuft und nimmt Eingaben an" — egal in welchem Modus
  isActive() {
    return this.isLocked || this.fallbackActive;
  }

  // Ins Spiel einsteigen (Overlay-Klick, Inventar zu, Respawn)
  activate() {
    if (this.fallback || !this.domElement.requestPointerLock) {
      this.fallback = true;
      this.enterFallback();
      return;
    }
    const p = this.domElement.requestPointerLock();
    if (p && p.catch) {
      p.catch(() => {
        if (!this.everLocked) {
          this.fallback = true;
          this.enterFallback();
        } else {
          this.refreshOverlay();
        }
      });
    }
  }

  // Spiel pausieren / Maus freigeben (Inventar auf, Tod)
  deactivate() {
    if (this.isLocked) document.exitPointerLock();
    if (this.fallbackActive) {
      this.fallbackActive = false;
      document.body.classList.remove('nocursor');
      this.keys.clear();
      this.refreshOverlay();
    }
  }

  enterFallback() {
    this.fallbackActive = true;
    document.body.classList.add('nocursor');
    this.refreshOverlay();
  }

  refreshOverlay() {
    this.lockOverlay.classList.toggle(
      'hidden',
      this.isActive() || this.overlaySuppressed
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
