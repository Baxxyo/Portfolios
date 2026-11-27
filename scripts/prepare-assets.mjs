// One-off asset preparation. Run: node scripts/prepare-assets.mjs <path-to-three-globe-example-img>
// - Converts NASA Blue Marble / Black Marble textures (public domain, shipped in the three-globe npm package) to WebP.
// - Extracts Saudi Arabia and neighbouring country outlines from Natural Earth (world-atlas, public domain).
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { feature } from "topojson-client";

const imgDir = process.argv[2];
if (imgDir) {
  const jobs = [
    ["earth-blue-marble.jpg", "earth-day.webp", 2048, 78],
    ["earth-night.jpg", "earth-night.webp", 2048, 70],
    ["earth-topology.png", "earth-bump.webp", 1024, 70],
  ];
  for (const [src, out, w, q] of jobs) {
    await sharp(path.join(imgDir, src)).resize({ width: w }).webp({ quality: q }).toFile(path.join("public/textures", out));
    console.log("wrote", out);
  }
}

const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
const all = feature(topo, topo.objects.countries);
const round = (c) => (Array.isArray(c[0]) ? c.map(round) : [Math.round(c[0] * 1000) / 1000, Math.round(c[1] * 1000) / 1000]);
const pick = (ids) =>
  all.features
    .filter((f) => ids.includes(String(f.id)))
    .map((f) => ({ type: "Feature", id: String(f.id), properties: { name: f.properties.name }, geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) } }));
// 682 Saudi Arabia; neighbours: Jordan 400, Iraq 368, Kuwait 414, Qatar 634, UAE 784, Oman 512, Yemen 887, Bahrain 048, Egypt 818, Israel 376, Sudan 729, Eritrea 232, Iran 364
const saudi = pick(["682"]);
const neighbours = pick(["400", "368", "414", "634", "784", "512", "887", "048", "818", "376", "275", "729", "232", "364", "760"]);
fs.writeFileSync("src/data/geo/saudi.json", JSON.stringify({ type: "FeatureCollection", features: saudi }));
fs.writeFileSync("src/data/geo/neighbours.json", JSON.stringify({ type: "FeatureCollection", features: neighbours }));
console.log("saudi features", saudi.length, "neighbours", neighbours.length);
