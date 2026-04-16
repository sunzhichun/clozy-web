import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const iconsDir = path.join(root, "public", "icons");

await fs.mkdir(iconsDir, { recursive: true });

const bg = "#B2E7D3";

function svgForSize(size) {
  const fontSize = Math.floor(size * 0.45);
  return `
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${bg}"/>
  <text
    x="50%"
    y="54%"
    dominant-baseline="middle"
    text-anchor="middle"
    font-family="system-ui, Segoe UI, Arial"
    font-weight="700"
    font-size="${fontSize}"
    fill="#111827"
  >C</text>
</svg>`;
}

for (const size of [192, 512]) {
  const svg = Buffer.from(svgForSize(size));
  await sharp(svg).png().toFile(path.join(iconsDir, `icon-${size}.png`));
}

const appleSize = 180;
await sharp(Buffer.from(svgForSize(appleSize)))
  .png()
  .toFile(path.join(root, "public", "apple-touch-icon.png"));

console.log("Generated PWA icons in public/icons and public/apple-touch-icon.png");
