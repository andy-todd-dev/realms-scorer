// Makes every app icon and splash file: run with `npm run icons`.
//
// Two sources, each square artwork on one solid background colour:
// - design/icon/source.jpg         the app icon, on ICON_BACKGROUND in app.config.ts
// - design/icon/splash-source.jpg  the launch splash image, on SPLASH_BACKGROUND
//
// The script finds the artwork in each, centres it, and scales it so the masks Android
// applies can't crop it, then writes:
// - assets/images/adaptive-icon.png  Android adaptive icon foreground
// - assets/images/icon.png           plain square icon
// - assets/images/splash-icon.png    Android 12+ launch splash image
// - design/store/play-store-icon.png 512×512 icon to upload in Play Console
// - design/icon/preview.png          launcher masks, large and at 48px, then the splash circle
//
// It also scales design/store/feature-graphic-source.jpg to cover 1024×500, trimming any
// excess equally from both sides, as design/store/feature-graphic.png: the Play Store
// feature graphic, a 24-bit PNG without alpha.

import { Buffer } from "node:buffer";
import { readFileSync, statSync } from "node:fs";
import sharp from "sharp";

const ICON_SOURCE = "design/icon/source.jpg";
const SPLASH_SOURCE = "design/icon/splash-source.jpg";
const FEATURE_SOURCE = "design/store/feature-graphic-source.jpg";
const FEATURE_GRAPHIC = "design/store/feature-graphic.png";
const SIZE = 1024;

// Adaptive icons are a 108dp canvas, and every launcher mask keeps a centred circle of
// 66dp, about 313px here. Keep the artwork's furthest pixel a little inside that.
const ADAPTIVE_RADIUS = 295;
// The Android 12+ splash shows the icon on a 288dp canvas (imageWidth 288 in app.config.ts)
// cut to a centred 192dp circle: a third of the canvas, about 341px here, as the radius.
const SPLASH_RADIUS = 341;
// For the plain square icon, the artwork's larger half-extent, leaving even margins.
const SQUARE_HALF_EXTENT = 310;
// How far a pixel must be from the background colour to count as artwork.
const ARTWORK_THRESHOLD = 24;
// How far edge pixels may vary and still count as one solid background colour.
const BACKGROUND_TOLERANCE = 6;
const PLAY_ICON_MAX_BYTES = 1024 * 1024;
const FEATURE_GRAPHIC_MAX_BYTES = 15 * 1024 * 1024;

const hex = ({ r, g, b }) =>
  "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

// A source image: its pixels, its solid background colour, and where its artwork is.
async function load(path) {
  const { data, info } = await sharp(path)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== info.height) {
    throw new Error(
      `${path} is ${info.width}×${info.height}; it must be square.`,
    );
  }
  const size = info.width;
  const at = (x, y) => {
    const i = (y * size + x) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const background = findBackground(path, size, at);
  const artwork = findArtwork(path, size, at, background);
  return { path, size, background, artwork };
}

// The background is the mean of pixels along all four edges, and those must all be
// close to it: a painted transparency checkerboard fails here.
function findBackground(path, size, at) {
  const edge = [];
  for (let i = 0; i < size; i += 8) {
    edge.push(at(i, 2), at(i, size - 3), at(2, i), at(size - 3, i));
  }
  const mean = [0, 1, 2].map((k) =>
    Math.round(edge.reduce((sum, p) => sum + p[k], 0) / edge.length),
  );
  const spread = Math.max(
    ...edge.map((p) => Math.max(...p.map((v, k) => Math.abs(v - mean[k])))),
  );
  if (spread > BACKGROUND_TOLERANCE) {
    throw new Error(
      `${path} has no solid background: edge pixels vary by up to ${spread}. ` +
        "Use artwork on a single flat colour.",
    );
  }
  return { r: mean[0], g: mean[1], b: mean[2] };
}

// The artwork's bounding box, and the furthest artwork pixel from the box's centre.
function findArtwork(path, size, at, background) {
  const bg = [background.r, background.g, background.b];
  const isArtwork = (x, y) =>
    Math.max(...at(x, y).map((v, k) => Math.abs(v - bg[k]))) >
    ARTWORK_THRESHOLD;
  let minX = size,
    minY = size,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (isArtwork(x, y)) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < minX) throw new Error(`${path} has no artwork on its background.`);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  let radius = 0;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (isArtwork(x, y))
        radius = Math.max(radius, Math.hypot(x - cx, y - cy));
    }
  }
  return { cx, cy, radius, halfExtent: Math.max(maxX - minX, maxY - minY) / 2 };
}

// The source scaled by `scale`, placed so its artwork's centre is the canvas centre, on
// a canvas of its own background colour. Scaled up, only the part on the canvas is kept.
async function frame({ path, size, background, artwork }, scale) {
  const scaled = Math.round(size * scale);
  const left = Math.round(SIZE / 2 - artwork.cx * scale);
  const top = Math.round(SIZE / 2 - artwork.cy * scale);
  const crop = {
    left: Math.max(0, -left),
    top: Math.max(0, -top),
    width: Math.min(scaled, SIZE - left) - Math.max(0, -left),
    height: Math.min(scaled, SIZE - top) - Math.max(0, -top),
  };
  const art = await sharp(path)
    .removeAlpha()
    .resize(scaled, scaled)
    .extract(crop)
    .toBuffer();
  return sharp({
    create: { width: SIZE, height: SIZE, channels: 3, background },
  })
    .composite([{ input: art, left: Math.max(0, left), top: Math.max(0, top) }])
    .png()
    .toBuffer();
}

// The central two-thirds of an image cut to a shape. Launchers show the inner 72dp of the
// 108dp adaptive canvas, and the splash the inner 192dp of its 288dp canvas: both two-thirds.
async function visiblePart(image, shape) {
  const inner = Math.round((SIZE * 2) / 3);
  const offset = Math.round((SIZE - inner) / 2);
  const svg = `<svg width="${inner}" height="${inner}">${shape(inner)}</svg>`;
  const cropped = await sharp(image)
    .extract({ left: offset, top: offset, width: inner, height: inner })
    .toBuffer();
  return sharp(cropped)
    .composite([{ input: Buffer.from(svg), blend: "dest-in" }])
    .png()
    .toBuffer();
}

const circle = (size) =>
  `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/>`;
const squircle = (size) =>
  `<rect width="${size}" height="${size}" rx="${size * 0.3}"/>`;

// Launcher icons under a circle and a squircle mask, large and at 48px, then the splash.
// Shown on mid grey, so neither a light nor a dark icon blends into the page.
async function preview(adaptive, splash) {
  const tiles = [];
  for (const [i, shape] of [circle, squircle].entries()) {
    const masked = await visiblePart(adaptive, shape);
    const left = 20 + i * 380;
    tiles.push(
      { input: await sharp(masked).resize(300, 300).toBuffer(), left, top: 20 },
      {
        input: await sharp(masked).resize(48, 48).toBuffer(),
        left: left + 310,
        top: 146,
      },
    );
  }
  const splashCircle = await visiblePart(splash, circle);
  tiles.push({
    input: await sharp(splashCircle).resize(300, 300).toBuffer(),
    left: 780,
    top: 20,
  });
  await sharp({
    create: { width: 1100, height: 340, channels: 3, background: "#808080" },
  })
    .composite(tiles)
    .png()
    .toFile("design/icon/preview.png");
}

const config = readFileSync("app.config.ts", "utf8");
function warnUnlessConfigured(name, { path, background }) {
  const configured = config
    .match(new RegExp(`${name}\\s*=\\s*"(#[0-9a-fA-F]{6})"`))?.[1]
    .toLowerCase();
  if (configured !== hex(background)) {
    console.warn(
      `Warning: ${name} in app.config.ts is ${configured ?? "missing"}, ` +
        `but ${path} has background ${hex(background)}. Set it to match.`,
    );
  }
}

const icon = await load(ICON_SOURCE);
const splashSource = await load(SPLASH_SOURCE);

const adaptiveScale = ADAPTIVE_RADIUS / icon.artwork.radius;
const adaptive = await frame(icon, adaptiveScale);
const square = await frame(icon, SQUARE_HALF_EXTENT / icon.artwork.halfExtent);
const splashScale = SPLASH_RADIUS / splashSource.artwork.radius;
const splash = await frame(splashSource, splashScale);

await sharp(adaptive).toFile("assets/images/adaptive-icon.png");
await sharp(square).toFile("assets/images/icon.png");
await sharp(splash).toFile("assets/images/splash-icon.png");
await sharp(square)
  .resize(512, 512)
  .png()
  .toFile("design/store/play-store-icon.png");
await preview(adaptive, splash);
await sharp(FEATURE_SOURCE)
  .resize(1024, 500, { fit: "cover", position: "centre" })
  .removeAlpha()
  .png({ compressionLevel: 9 })
  .toFile(FEATURE_GRAPHIC);

const playIconBytes = statSync("design/store/play-store-icon.png").size;
if (playIconBytes > PLAY_ICON_MAX_BYTES) {
  throw new Error(
    `The Play Store icon is ${playIconBytes} bytes; Play allows 1 MB.`,
  );
}
const featureBytes = statSync(FEATURE_GRAPHIC).size;
if (featureBytes > FEATURE_GRAPHIC_MAX_BYTES) {
  throw new Error(
    `The feature graphic is ${featureBytes} bytes; Play allows 15 MB.`,
  );
}

console.log(
  `Icon: background ${hex(icon.background)}; adaptive artwork at ` +
    `${Math.round(adaptiveScale * 100)}%, reaching ` +
    `${Math.round(icon.artwork.radius * adaptiveScale)}px from the centre (safe: ~313px).`,
);
console.log(
  `Splash: background ${hex(splashSource.background)}; artwork at ` +
    `${Math.round(splashScale * 100)}%, reaching ` +
    `${Math.round(splashSource.artwork.radius * splashScale)}px from the centre (visible: ~341px).`,
);
console.log(`Play Store icon: ${Math.round(playIconBytes / 1024)} KB.`);
console.log(`Feature graphic: ${Math.round(featureBytes / 1024)} KB.`);
console.log(
  "Check design/icon/preview.png for clipping and how it reads at 48px.",
);

warnUnlessConfigured("ICON_BACKGROUND", icon);
warnUnlessConfigured("SPLASH_BACKGROUND", splashSource);
