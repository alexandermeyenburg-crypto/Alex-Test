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
| Rechtsklick | Block setzen |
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
  ui/debug.js        FPS-/Positions-/Chunk-Overlay
  world/blocks.js    Block-Registry (IDs, Farben, solide?)
  world/noise.js     Seeded Simplex-Noise + fBm
  world/terrain.js   Prozedurale Terrain-Generierung (Heightmap)
  world/chunk.js     Chunk-Datenmodell (16×64×16, Uint8Array)
  world/mesher.js    Greedy Meshing (nur sichtbare Außenflächen)
  world/world.js     Chunk-Verwaltung, Laden/Entladen, Block-API
```

## Status: Phase 3 — Bauen & Abbauen ✅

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
- Gesetzter Block ist fest „Erde" — die Blockwahl kommt mit dem Inventar (Phase 4)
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
