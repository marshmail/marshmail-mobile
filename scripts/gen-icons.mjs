// Rasterises the brand icon assets/icon.svg (a copy of marshmail-web/public/icons/icon.svg, the
// source of truth: keep the two identical; the original artwork is marshmail/docs/brand-icon.svg) into the Expo icon PNGs referenced by app.config.js
// and the Google Play graphics of the store listing (fastlane/metadata/android/en-US/images).
// Uses @resvg/resvg-js (devDependency, prebuilt renderer) and writes PNGs with node:zlib, so
// icon.png can be saved without an alpha channel (App Store rule). Run `npm run gen:icons`
// after changing icon.svg; the output is committed.
//   icon.png                     1024, opaque white background, icon at 84 %
//   android-icon-foreground.png  1024, transparent, icon at 62 %: its farthest point stays in the 66 dp safe circle
//   android-icon-monochrome.png  1024, transparent, the same shapes in plain white
//   favicon.png                  48, transparent (web)
//   splash-icon.png              1024, transparent, icon at full size
//   images/icon.png              512, Play store icon: 32-bit, opaque white, icon at 80 % (Play rounds the corners)
//   images/featureGraphic.png    1024 x 500, 24-bit (no alpha): icon, the wordmark and a tagline
// The adaptive icon background is the plain colour adaptiveIcon.backgroundColor (#FFFFFF).
// The feature graphic's text uses the first installed font of FONT (the brand font Nunito, as in
// marshmail-web's wordmark, where installed); the script stops if no font renders the text.
import { Buffer } from "node:buffer";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { Resvg } from "@resvg/resvg-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dir = resolve(root, "assets");
const storeDir = resolve(root, "fastlane/metadata/android/en-US/images");
const icon = readFileSync(resolve(dir, "icon.svg"), "utf8");
const mono = icon.replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#FFFFFF"');
const href = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const image = (svg, x, y, s) =>
  `<image href="${href(svg)}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;

/** RGBA pixels of `svg` centred on a `size` px square at `scale` of it, on `background` or none. */
function render(svg, size, scale, background) {
  const s = size * scale;
  const o = (size - s) / 2;
  const bg = background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : "";
  return draw(size, size, bg + image(svg, o, o, s));
}

/** RGBA pixels of an SVG page of `width` x `height` with `body` (premultiplied where alpha < 255). */
function draw(width, height, body) {
  const page = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;
  return new Resvg(page).render().pixels;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** PNG of RGBA `pixels`; `alpha: false` drops the alpha channel (colour type 2). */
function png(width, height, pixels, alpha = true) {
  const ch = alpha ? 4 : 3;
  const row = width * ch + 1;
  const raw = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = pixels[i + 3];
      const j = y * row + 1 + x * ch;
      // resvg returns premultiplied RGBA; PNG wants straight alpha.
      for (let c = 0; c < 3; c++)
        raw[j + c] = a ? Math.min(255, Math.round((pixels[i + c] * 255) / a)) : 0;
      if (alpha) raw[j + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, alpha ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const write = (name, size, ...args) => {
  const [svg, scale, bg, alpha] = args;
  writeFileSync(resolve(dir, name), png(size, size, render(svg, size, scale, bg), alpha));
};
write("icon.png", 1024, icon, 0.84, "#ffffff", false);
write("android-icon-foreground.png", 1024, icon, 0.62);
write("android-icon-monochrome.png", 1024, mono, 0.62);
write("favicon.png", 48, icon, 1);
write("splash-icon.png", 1024, icon, 1);
console.log(`icons written to ${dir}`);

// Google Play listing graphics. Colours: marshmail-web's ink and ink-muted (styles/theme.css).
const FONT = "Nunito, 'Segoe UI', Roboto, 'Noto Sans', 'DejaVu Sans', Arial, sans-serif";
const INK = "#1f1f1f";
const INK_MUTED = "#444746";
const TAGLINE = "Your mail, on your own server";

const text = (x, y, size, weight, fill, value) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" ` +
  `fill="${fill}">${value}</text>`;

/** Ink box of a text with its baseline origin at (0, 0); stops when no font renders it. */
function measure(size, weight, value) {
  const o = 1000;
  const page = `<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="2000">${text(o, o, size, weight, "#000", value)}</svg>`;
  const box = new Resvg(page).getBBox();
  if (!box || box.width < size) throw new Error(`no installed font renders "${value}" (${FONT})`);
  return { x: box.x - o, y: box.y - o, width: box.width, height: box.height };
}

/** 1024 x 500: the icon left of the wordmark and the tagline, centred, with room to the edges. */
function featureGraphic() {
  const [width, height, margin] = [1024, 500, 80];
  let k = 1;
  for (;;) {
    const iconSize = 210 * k;
    const gap = 48 * k;
    const word = measure(132 * k, 800, "Marshmail");
    const tag = measure(40 * k, 400, TAGLINE);
    const lines = 30 * k;
    const textWidth = Math.max(word.width, tag.width);
    const groupWidth = iconSize + gap + textWidth;
    if (groupWidth > width - 2 * margin) {
      k *= 0.97;
      continue;
    }
    const left = (width - groupWidth) / 2;
    const textLeft = left + iconSize + gap;
    const blockHeight = word.height + lines + tag.height;
    const top = (height - blockHeight) / 2;
    // Baselines from the ink boxes, so the visible text (not the font's line box) is centred.
    const wordBaseline = top - word.y;
    const tagBaseline = top + word.height + lines - tag.y;
    const body =
      `<rect width="${width}" height="${height}" fill="#ffffff"/>` +
      image(icon, left, (height - iconSize) / 2, iconSize) +
      text(textLeft - word.x, wordBaseline, 132 * k, 800, INK, "Marshmail") +
      text(textLeft - tag.x, tagBaseline, 40 * k, 400, INK_MUTED, TAGLINE);
    return png(width, height, draw(width, height, body), false);
  }
}

mkdirSync(storeDir, { recursive: true });
writeFileSync(resolve(storeDir, "icon.png"), png(512, 512, render(icon, 512, 0.8, "#ffffff")));
writeFileSync(resolve(storeDir, "featureGraphic.png"), featureGraphic());
console.log(`store graphics written to ${storeDir}`);
