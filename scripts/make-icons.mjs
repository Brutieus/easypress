import sharp from "sharp";
import { writeFileSync } from "fs";

function svg(size) {
  const r = Math.round(size * 0.22);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="#f97316"/>
  <circle cx="${size * 0.5}" cy="${size * 0.58}" r="${size * 0.16}" fill="#fff7ed"/>
  <path d="M${size * 0.5} ${size * 0.22} C${size * 0.42} ${size * 0.34} ${size * 0.34} ${size * 0.42} ${size * 0.38} ${size * 0.52} C${size * 0.44} ${size * 0.62} ${size * 0.56} ${size * 0.6} ${size * 0.58} ${size * 0.5} C${size * 0.6} ${size * 0.4} ${size * 0.54} ${size * 0.3} ${size * 0.5} ${size * 0.22} Z" fill="#fff"/>
</svg>`;
}

for (const size of [192, 512]) {
  await sharp(Buffer.from(svg(size))).png().toFile(`public/icon-${size}.png`);
}
console.log("icons ok");
