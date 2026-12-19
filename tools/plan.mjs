// Buat matriks segmen render: node tools/plan.mjs <project> <segments> <fps>
// Membaca projects/<project>/project.json (duration detik), mencetak JSON
// {"include":[{index,start,end},...]} untuk strategy.matrix GitHub Actions.
import fs from 'fs';
const [project, segArg, fpsArg] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(`projects/${project}/project.json`, 'utf8'));
const fps = +(fpsArg || cfg.fps || 60);
const segments = Math.max(1, Math.min(64, +(segArg || cfg.segments || 8)));
const total = Math.round(cfg.duration * fps);
const per = Math.ceil(total / segments);
const include = [];
for (let i = 0; i * per < total; i++) include.push({ index: i, start: i * per, end: Math.min(total, (i + 1) * per) });
console.log(JSON.stringify({ include }));
console.error(`proyek=${project} durasi=${cfg.duration}s fps=${fps} totalFrame=${total} segmen=${include.length}`);
