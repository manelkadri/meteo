// Copies into public/ the files that Cesium and MapLibre load by themselves in the browser.
// Runs before `dev` and `build`: these files always match the installed packages, and git ignores them.
import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

const FOLDERS = [
  {
    from: 'node_modules/cesium/Build/Cesium',
    to: 'public/cesium',
    // Only what the globe uses: workers, star map, orientation of the Earth, rough heights.
    files: ['Workers', 'Assets/approximateTerrainHeights.json', 'Assets/IAU2006_XYS', 'Assets/Textures/SkyBox'],
  },
  { from: 'node_modules/cesium', to: 'public/cesium', files: ['LICENSE.md'] },
  { from: 'node_modules/maplibre-gl/dist', to: 'public/maplibre', files: ['maplibre-gl-worker.mjs'] },
  { from: 'node_modules/maplibre-gl', to: 'public/maplibre', files: ['LICENSE.txt'] },
]

for (const folder of ['public/cesium', 'public/maplibre']) rmSync(join(root, folder), { recursive: true, force: true })
for (const { from, to, files } of FOLDERS) {
  for (const file of files) cpSync(join(root, from, file), join(root, to, file), { recursive: true })
}
