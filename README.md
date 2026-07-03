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
| Leertaste | Springen (Kreativmodus: steigen) |
| Shift | Kreativmodus: sinken |
| Linksklick | Block abbauen / Gegner schlagen (halten = wiederholen) |
| Rechtsklick | Block setzen — Geist-Vorschau zeigt die Zielzelle (halten = wiederholen) |
| 1–9 / Mausrad | Hotbar-Slot wählen |
| E | Inventar & Crafting öffnen/schließen |
| C | Kreativmodus an/aus |
| Linksklick (Pistole gewählt) | Schießen |
| R | Nachladen |
| ESC | Maus freigeben / Pause |

Wenn die Umgebung Pointer Lock blockiert (z. B. manche eingebetteten iframes),
schaltet das Spiel automatisch in einen **Fallback-Modus**: Maus-Look über
Mausbewegung ohne Fangen des Cursors, ESC pausiert. Am Bildschirmrand stoppt
die Drehung systembedingt — mit Pointer Lock (lokal) spielt es sich besser.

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
  combat/damageable.js Trefferziel-Registry + Ray-AABB (für Gegner)
  combat/weapon.js   Pistole: Hitscan, Magazin, Nachladen, Effekte
  enemies/enemy.js   Gegner: Modell, HP, Zustandsmaschine, Bewegung
  enemies/spawner.js Spawning, Despawn, Kill-Zähler
  ui/debug.js        FPS-/Positions-/Chunk-Overlay
  world/blocks.js    Block-Registry (IDs, Farben, solide?)
  world/noise.js     Seeded Simplex-Noise + fBm
  world/terrain.js   Prozedurale Terrain-Generierung (Heightmap)
  world/chunk.js     Chunk-Datenmodell (16×64×16, Uint8Array)
  world/mesher.js    Greedy Meshing (nur sichtbare Außenflächen)
  world/world.js     Chunk-Verwaltung, Laden/Entladen, Block-API
```

## Update: Komfort & Kreativmodus ✅

Nach dem Phasenplan ergänzt (alles automatisiert verifiziert):

- **Setz-Vorschau:** Halbtransparenter Geist-Block zeigt exakt, wo der Block
  landet — grün = gültig, rot = ungültig (Zelle belegt / im Spieler / im Gegner)
- **Halten = Wiederholen:** Links-/Rechtsklick gedrückt halten baut ab bzw.
  setzt im Takt weiter; Blöcke können nicht mehr in Gegner gesetzt werden
- **Nahkampf:** Linksklick schlägt Gegner (15 Schaden, Rückstoß), wenn einer
  näher ist als der Zielblock — Gegner sind jetzt auch ohne Pistole besiegbar
- **Kreativmodus (Taste C):** Hotbar mit allen 5 Blocktypen + Pistole/Munition,
  Setzen ohne Verbrauch, Abbauen ohne Drops, Fliegen (Leertaste/Shift),
  unverwundbar, Gegner ignorieren dich; das Überlebens-Inventar wird beim
  Zurückschalten exakt wiederhergestellt
- **Neue Sterbeanzeige:** Überlebenszeit, besiegte Gegner, abgebaute und
  gebaute Blöcke, animierter Auftritt, Respawn setzt die Statistik zurück

## Status: Alle 6 Phasen fertig — Integrations-Check bestanden ✅

Der vollständige Spielablauf wurde am Stück automatisiert durchgespielt
(Produktions-Build, headless Chromium): Schacht graben (Stein sammeln) →
per Pillar-Jump hochbauen → Crafting-Kette Eisenerz → Barren → **Pistole** +
**Patronen** → Nachladen → 2 Gegner mit der selbst gecrafteten Waffe besiegen
→ mit 80 HP überleben. Anschließend 5-Minuten-Dauertest mit Bewegung, Kampf,
Tod + Respawn und Chunk-Streaming (fast 300 Chunks): **0 Konsolenfehler**,
FPS über die ganze Session stabil.

Dabei gefunden und behoben: Der Waffen-Render-Pass übermalte die Welt mit dem
Himmel (rein visueller Bug seit Phase 5) — die Zwei-Pass-Technik lässt den
Hintergrund jetzt nur noch im Welt-Pass zeichnen.

### Ehrliche Gesamteinschätzung

Das Spiel ist ein **stabiler, spielbarer Prototyp** — nicht „vollständig
bugfrei" (das ist bei dieser Systemkomplexität nicht erreichbar). Die pro
Phase dokumentierten „Bekannten Grenzen" unten gelten weiterhin; die
wichtigsten: kein echtes Pathfinding der Gegner (Luftlinie + Auto-Sprung über
1-Block-Stufen), kein Sound, kein Speichern der Welt (Reload = frische Welt
aus dem Seed), Item-Verlust bei vollem Inventar, FPS-Zahlen aus den Tests
sind Software-Rendering (echte GPUs liegen deutlich darüber).

## Phase 6 — Gegner & KI ✅

**Was funktioniert:**
- Blockige Monster mit 100 HP und Zustandsmaschine **Idle → Verfolgen →
  Angreifen** (Sichtweite 22 m, Angriff ab 1,8 m, 10 Schaden pro Schlag)
- Bewegung mit derselben AABB-Voxel-Kollision wie der Spieler; 1-Block-Stufen
  werden per Auto-Sprung überwunden, durch Wände/Boden geht nichts
- Spawner: bis zu 8 Gegner, spawnen 20–38 m entfernt auf der Oberfläche,
  Despawn jenseits 80 m; Treffer wecken auch Gegner außer Sichtweite
- Kampf geschlossen: Pistolen-Treffer (Phase 5) reduzieren Gegner-HP
  (3 Treffer = Kill), Treffer-Blitz als Feedback, Kill-Zähler
- Spieler-HP mit Lebensbalken, roter Schadens-Vignette, **Game-Over-Screen**
  mit Respawn (voller Reset, Gegner werden entfernt)
- Gegner pausieren, wenn das Spiel nicht aktiv ist (Menü/Inventar offen)

**Verifiziert (automatisiert):**
- Spawn exakt auf der Oberfläche; Verfolgung nähert sich 9 m → <3 m; über
  alle Samples nie in soliden Blöcken, kein Durchfallen
- ATTACK-Zustand erreicht, Spieler-HP sinkt, Lebensbalken folgt
- 3-Block-Wand stoppt Gegner zuverlässig (kein Durchlaufen)
- Tod → Game-Over-Screen, Respawn setzt HP/Position zurück
- 8 Gegner gleichzeitig: stabil, keine Konsolenfehler, FPS unverändert

**Bekannte Grenzen (Phase 6):**
- Kein echtes Pathfinding: Gegner laufen die Luftlinie und können an
  Steilwänden (≥2 Blöcke) hängenbleiben — wie Zombies im Vorbild
- Kein Tag/Nacht-Zyklus: Gegner spawnen kontinuierlich
- Gegner kollidieren nicht untereinander (können sich überlappen)

## Phase 5 — Waffen & Schuss-Kampf ✅

**Was funktioniert:**
- Pistole aus der Hotbar ausrüsten: sichtbares Waffenmodell (eigener
  Render-Pass mit geleertem Tiefenpuffer → kein Clipping in Wände)
- Hitscan-Schuss exakt entlang des Fadenkreuzes (Ray gegen Ziel-AABBs und
  Voxel-Welt, das nähere gewinnt), 34 Schaden an `Damageable`-Ziele
- Magazin (8 Schuss), Nachladen mit `R` (1,2 s), Patronen aus dem Inventar;
  Klick mit leerem Magazin startet automatisch den Nachladeversuch
- Feuerrate 0,35 s — Klick-Spam erzeugt keine Extra-Schüsse
- Trefferfeedback: Mündungsfeuer, Tracer, Einschlag-Marker, Rückstoß-Animation
- Munitionsanzeige (Magazin / Reserve); mit Waffe in der Hand ist die
  Block-Interaktion deaktiviert (Linksklick = Schuss, kein Abbau)

**Verifiziert (automatisiert):**
- Präzision: Trefferpunkt liegt auf der Fadenkreuz-Sichtlinie, Schaden 34
- Magazin/Reserve-Buchhaltung exakt (10 − 6 = 4 nach Reload), HUD korrekt
- Genau 3 Treffer mit 3 Patronen, kein Schuss/Reload bei 0 Munition
- 6 schnelle Klicks → 1 Schuss (Cooldown), Terrain bleibt bei Beschuss intakt

**Bekannte Grenzen (Phase 5):**
- Magazin-Zustand gehört dem Controller, nicht der einzelnen Pistole
  (mehrere Pistolen teilen sich das Magazin — bewusste Vereinfachung)
- Kein Sound (nur visuelles Feedback)

## Phase 4 — Inventar & Crafting ✅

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
