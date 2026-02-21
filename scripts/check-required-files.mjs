import fs from 'node:fs';

const required = [
  'index.html',
  'src/main.js',
  'src/game/simulation.js',
  'src/game/gesture.js',
  'public/manifest.webmanifest',
  'public/sw.js',
  'tools/convert_fbx_to_glb.py',
  'tools/convert-animations.sh'
];

const missing = required.filter((path) => !fs.existsSync(path));
if (missing.length > 0) {
  console.error('Missing required files:');
  for (const path of missing) {
    console.error(`- ${path}`);
  }
  process.exit(1);
}

console.log('All required files exist.');
