// Build one copy for double-click play, besides the cacheable static web build.
import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'

function data(file, mime) {
  const payload = readFileSync('public/' + file).toString('base64')
  return 'data:' + mime + ';base64,' + payload
}
const files = {
  'silk-rush.svg': data('silk-rush.svg', 'image/svg+xml'),
  'models/spider.glb': data('models/spider.glb', 'model/gltf-binary'),
  'models/crowns.glb': data('models/crowns.glb', 'model/gltf-binary'),
  'models/city.glb': data('models/city.glb', 'model/gltf-binary'),
  'models/rides.glb': data('models/rides.glb', 'model/gltf-binary'),
  'models/harbor.glb': data('models/harbor.glb', 'model/gltf-binary'),
}

const { output } = await build({
  configFile: false,
  base: './',
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const js = output.find((o) => o.type === 'chunk').code.replaceAll('</script', '<\\/script')
const css = output
  .find((o) => o.fileName.endsWith('.css'))
  .source.replaceAll('../sunset.png', data('sunset.png', 'image/png'))
if (!css.includes('data:image/png')) throw Error('Missing portable title art')
const legal = readFileSync('public/THIRD-PARTY.txt', 'utf8')
const html = readFileSync('index.html', 'utf8')
  .replace('./mark.svg', data('mark.svg', 'image/svg+xml'))
  .replace(/<link rel="preload"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () =>
      `<script type="text/plain" id="licenses">${legal}</script>
    <script type="module">globalThis.silkRushFiles=${JSON.stringify(files)};\n${js}</script>`,
  )
writeFileSync('dist/Silk Rush.html', html)
console.log('Portable game → dist/Silk Rush.html')
