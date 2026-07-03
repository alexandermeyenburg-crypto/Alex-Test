# VoxelCraft

Ein browserbasiertes Voxel-Sandbox-Spiel (Minecraft-inspiriert) mit Three.js — Bauen, Abbauen, Crafting, Schusswaffen-Kampf und Gegner-KI. Läuft komplett clientseitig, kein Backend.

## Starten

```bash
npm install
npm run dev     # Dev-Server auf http://localhost:5173
npm run build   # Produktions-Build nach dist/
```

## Steuerung

| Eingabe | Aktion |
| --- | --- |
| Klick | Maus fangen (Pointer Lock) |
| WASD | Bewegen |
| Maus | Umsehen |
| Leertaste | Springen |
| ESC | Maus freigeben |

## Projektstruktur

```
src/
  main.js            Einstieg, Render-Loop
  core/scene.js      Renderer, Szene, Kamera, Licht
  player/controls.js Pointer Lock, Maus-Look, Tastenzustand
  player/player.js   Bewegung, Sprung, Physik
  ui/debug.js        FPS-/Positions-Overlay
```

## Status: Phase 1 — Fundament & Rendering-Loop ✅

**Was funktioniert:**
- Vite + Three.js Setup, Render-Loop mit `requestAnimationFrame`
- First-Person-Steuerung: WASD, Maus-Look (Pointer Lock), Springen mit Gravitation
- Grundszene mit Himmel, Ambient- + Directional-Licht, Test-Würfel
- FPS- und Positions-Anzeige (Debug-Overlay)

**Bekannte Grenzen:**
- Boden ist eine flache Platzhalter-Ebene — wird in Phase 2 durch die Voxel-Welt ersetzt
- Kollision nur gegen den flachen Boden (y = 0)
