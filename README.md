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
| Linksklick | Block abbauen |
| Rechtsklick | Block setzen (gewähltes Hotbar-Item) |
| 1–9 / Mausrad | Hotbar-Slot wählen |
| E | Inventar & Crafting öffnen/schließen |
| ESC | Maus freigeben |

## Projektstruktur

```
src/
  main.js            Einstieg, Render-Loop
  core/scene.js      Renderer, Szene, Kamera, Licht
  player/controls.js Pointer Lock, Maus-Look, Tastenzustand
  player/player.js   Bewegung, Sprung, Spawn/Respawn
  player/physics.js  AABB-Kollision gegen die Voxel-Welt
  player/raycast.js  Voxel-Raycast (Amanatides-Woo DDA)
  player/interaction.js Bauen/Abbauen, Block-Highlight
  items/items.js     Item-Registry (Blöcke + Barren/Pistole/Patronen)
  items/inventory.js Inventar: 36 Slots, Stapeln, Verbrauch
  items/crafting.js  Rezepte + 2×2-Crafting-Grid (shapeless)
  ui/inventory-ui.js Hotbar, Inventar-Panel, Crafting-UI
  ui/debug.js        FPS-/Positions-/Chunk-Overlay
  world/blocks.js    Block-Registry (IDs, Farben, solide?)
  world/noise.js     Seeded Simplex-Noise + fBm
  world/terrain.js   Prozedurale Terrain-Generierung (Heightmap)
  world/chunk.js     Chunk-Datenmodell (16×64×16, Uint8Array)
  world/mesher.js    Greedy Meshing (nur sichtbare Außenflächen)
  world/world.js     Chunk-Verwaltung, Laden/Entladen, Block-API
```

## Status: Phase 4 — Inventar & Crafting ✅

**Was funktioniert:**
- Inventar mit 36 Slots (9 Hotbar + 27 Haupt), Stapelgrößen (64, Pistole 1);
  abgebaute Blöcke landen im Inventar und stapeln korrekt
- Hotbar mit Auswahl per Tasten 1–9 und Mausrad; Rechtsklick setzt das
  gewählte Block-Item und verbraucht genau 1
- Inventar-UI mit Taste `E`: blockiert Kamera/Bewegung, Stapel per Klick
  bewegen (Linksklick ganze Stapel, Rechtsklick einzeln/halb)
- Crafting 2×2 (shapeless): 5 Rezepte inkl. **Pistole** (3 Eisenbarren +
  1 Stein) und **Patronen** (1 Barren → 8) als Vorbereitung für Phase 5
- Neu im Terrain: **Eisenerz-Adern** im Stein (deterministisch aus dem Seed);
  neuer craftbarer Block **Steinziegel**

**Verifiziert (automatisiert):**
- Inventar-Logik: Stapeln bis 64, Overflow, consume über mehrere Slots,
  volles Inventar meldet Rest
- Alle 5 Rezepte erzeugen exakt ihren Output; ungültige Kombinationen nicht;
  Verbrauch genau 1 pro belegtem Slot; Item-Erhaltung über den kompletten
  UI-Fluss (kein Verlust, keine Duplikation)
- Browser-Test: Abbau → Inventar, E öffnet/schließt, Kamera blockiert,
  Crafting per UI-Klicks, Setzen mit Verbrauch, keine Konsolenfehler

**Bekannte Grenzen (Phase 4):**
- Bei vollem Inventar verfallen weitere Drops (keine Item-Entities am Boden)
- Kein Ofen/Schmelzen: Erz → Barren geht direkt im 2×2-Grid (bewusst vereinfacht)

## Phase 3 — Bauen & Abbauen ✅

**Was funktioniert:**
- Voxel-Raycast von der Kameramitte (DDA, Reichweite 5 Blöcke) — trifft exakt
  den anvisierten Block inkl. Flächennormale, kein Off-by-one
- Linksklick baut ab, Rechtsklick setzt an der getroffenen Fläche
- Block-Highlight (Kantenrahmen) auf dem anvisierten Block
- Nach einer Änderung wird **nur der betroffene Chunk** neu gemesht
  (2–3 Chunks nur, wenn der Block an einer Chunk-Grenze/Ecke liegt)
- Setzen in den eigenen Körper wird verweigert; Kollision greift sofort
  (Pillar-Jump funktioniert, in gegrabene Löcher fällt man hinein)

**Verifiziert (automatisiert):**
- Raycast-Präzision (senkrecht, schräg, Reichweitenbegrenzung)
- Remesh-Zählung exakt: 1 im Chunk-Inneren, 2 an Kante, 3 an Ecke
- Mesh-Invarianten nach 40+ Edits (Krater über Chunk-Ecke, Turm, Wand über
  Chunk-Grenze): 0 verwaiste Flächen, 0 Löcher, 0 Duplikate (77 500 Zellen)
- Browser-Test: Abbau/Setzen per Klick, Highlight-Position, Pillar-Jump,
  kein Festklemmen, keine Konsolenfehler

**Bekannte Grenzen (Phase 3):**
- Kein Abbau-Fortschritt/Timer: Blöcke brechen sofort

## Phase 2 — Voxel-Welt & Chunk-System ✅

**Was funktioniert:**
- Deterministische Welt per Seed (`?seed=123` in der URL, Standard 1337)
- Prozedurales Terrain mit Hügeln und Ebenen (Simplex-fBm), 3 Blocktypen (Gras, Erde, Stein)
- Chunks 16×64×16 mit **Greedy Meshing**: nur sichtbare Außenflächen, verdeckte
  Innenflächen werden nie erzeugt; Grenzflächen gehören eindeutig einem Chunk
  (kein Z-Fighting, keine Doppel-Faces)
- Chunk-Streaming um den Spieler (Render-Distanz 6 Chunks, konfigurierbar in
  `world.js`), Meshing mit Frame-Budget gegen Ruckler, Entladen ferner Chunks
- AABB-Kollision: Spieler läuft über Terrain, fällt nicht durch, Wände stoppen

**Verifiziert (automatisiert):**
- Mesh-Invarianten über 4000+ Flächenzellen: jede Fläche grenzt an genau einen
  soliden Block und Luft, 0 doppelte Flächen, 0 fehlende Flächen (keine Löcher
  zwischen Chunks), Determinismus pro Seed
- 131-m-Dauerlauf mit Sprüngen über Chunk-Grenzen: kein Durchfallen, keine
  Konsolenfehler

**Bekannte Grenzen:**
- FPS-Messung im Headless-Test (SwiftShader, Software-Rendering) zeigt 30 FPS bei
  1280×720 / 60 FPS bei 480×270 → rein Fill-Rate-limitiert durch das
  Software-Rendering; auf echter GPU-Hardware ist die Szene unkritisch
- Kein Auto-Jump: An Steilwänden muss man springen (wie im Vorbild)
- Keine Höhlen/Bäume/Wasser — Terrain ist eine Heightmap
