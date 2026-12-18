# Chronicles of Civilization — 3D Assets, Simulation & Data Attribution

## 1. Three.js 3D War Zone Engine & Procedural Historical Models

| Component / Model | Creator / Origin | License | Notes & Modifications |
| :--- | :--- | :--- | :--- |
| **Three.js Core & OrbitControls** | Three.js Contributors (`three@0.170.0`) | MIT License | Core WebGL renderer, lighting, shadows, raycasting, OrbitControls, BufferGeometry. |
| **Articulated 3D Military Unit Models** | Chronicles of Civilization Engineering | Project License (Original) | Original procedural Three.js hierarchical geometry rigs (`unitModels3d.ts`) built for Heavy Infantry, Spearmen/Phalanx, Archers, Musketeers, Mounted Cavalry, Knights, Horse Archers, War Elephants, Chariots, Field & Siege Cannons, Trebuchets, Naval Ships, Tanks, and Aircraft. |
| **3D Sculpted Battlefield Terrain** | Chronicles of Civilization Engineering | Project License (Original) | Multi-elevation procedural heightmap, vertex-colored snow peaks/hills/forests, InstancedMesh tree canopies, bridges, rivers, and fortified city walls (`terrain3d.ts`). |

## 2. Reference Repositories Evaluated (Architecture Study Only / Compatible MIT & ISC)

| Repository | URL | License | Usage Decision |
| :--- | :--- | :--- | :--- |
| **Low-Poly Command** | https://github.com/yuletan/Low-Poly-Game | MIT | Architectural reference for baked A* grid pathfinding (`BattlefieldPathfinder`), spatial clearance around mountain boundaries, quality tiers, and zero-rerender `requestAnimationFrame` update loop. |
| **Heroes 3 RTS** | https://github.com/ElementTech/heroes-3-rts | ISC | Evaluated Three.js terrain, BVH intersection, and lighting setup. |
| **Voidstrike** | https://github.com/braedonsaunders/voidstrike | MIT | Evaluated formation steering and WebGPU concepts; kept stable WebGL compatibility for React 18/desktop browsers. |
| **Under Fire** | https://github.com/tksa/underfire | Non-Commercial / Restricted | Evaluated architecturally only. Zero code, models, or assets copied. |
| **React Three Examples** | https://github.com/pmndrs/react-three-examples | MIT | Inspected for R3F v10 / WebGPU patterns; direct Three.js selected to preserve existing React 18 + Vite 5 compatibility. |

## 3. Historical & Geographic Datasets

- **Cliopatria**: Bennett, J. S., et al. (2025), UC Merced Library GIS Center (`CC BY 4.0`).
- **Pleiades Gazetteer (v4.1)**: ISAW NYU (`CC BY 3.0`).
- **Natural Earth 1:50m Basemap**: Public Domain.
- **War Atlas Open Dataset**: `CC BY 4.0`.
- **Ancient World Mapping Center (AWMC)**: `ODbL`.
- **Itiner-e Roman Roads**: `CC BY 4.0`.
- **CShapes 2.0**: `CC BY-NC-SA 4.0` (kept isolated in dedicated layer).
