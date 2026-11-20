/* eslint-env node */
// Deterministic native exports from approved artwork. Requires ImageMagick.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const app = path.resolve(__dirname, '..');
const symbol = path.join(app, 'assets/brand/zerotham-symbol.png');
const background = '#FFFDF8';
function exportSquare(destination, size, artworkRatio) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const artwork = Math.round(size * artworkRatio);
  execFileSync('magick', [
    symbol,
    '-resize',
    `${artwork}x${artwork}`,
    '-background',
    background,
    '-gravity',
    'center',
    '-extent',
    `${size}x${size}`,
    '-alpha',
    'off',
    '-strip',
    '-define',
    'png:exclude-chunks=date,time',
    destination,
  ]);
}
for (const [density, size] of Object.entries({
  mdpi: 48,
  hdpi: 72,
  xhdpi: 96,
  xxhdpi: 144,
  xxxhdpi: 192,
})) {
  for (const name of ['ic_launcher', 'ic_launcher_round'])
    exportSquare(
      path.join(app, `android/app/src/main/res/mipmap-${density}/${name}.png`),
      size,
      0.78,
    );
}
// 108dp adaptive foreground with artwork contained in the mask-safe center.
exportSquare(
  path.join(
    app,
    'android/app/src/main/res/drawable-nodpi/zerotham_launcher_foreground.png',
  ),
  432,
  0.5,
);
// No icon background on Android 12: 288dp canvas, artwork inside its 192dp circle.
exportSquare(
  path.join(
    app,
    'android/app/src/main/res/drawable-nodpi/zerotham_splash_icon.png',
  ),
  1152,
  0.55,
);
for (const name of ['ic_launcher', 'ic_launcher_round']) {
  const directory = path.join(
    app,
    'android/app/src/main/res/mipmap-anydpi-v26',
  );
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(
    path.join(directory, `${name}.xml`),
    `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/zerotham_splash" />\n    <foreground android:drawable="@drawable/zerotham_launcher_foreground" />\n</adaptive-icon>\n`,
  );
}
const iconSet = path.join(
  app,
  'ios/ReadifyIndia/Images.xcassets/AppIcon.appiconset',
);
const contents = JSON.parse(
  fs.readFileSync(path.join(iconSet, 'Contents.json'), 'utf8'),
);
// The Xcode target supports iPhone and iPad; supply both icon families.
for (const [size, scales] of Object.entries({
  '20x20': ['1x', '2x'],
  '29x29': ['1x', '2x'],
  '40x40': ['1x', '2x'],
  '76x76': ['1x', '2x'],
  '83.5x83.5': ['2x'],
})) {
  for (const scale of scales) {
    if (
      !contents.images.some(
        icon =>
          icon.idiom === 'ipad' && icon.size === size && icon.scale === scale,
      )
    )
      contents.images.push({ idiom: 'ipad', size, scale });
  }
}
for (const icon of contents.images) {
  const size = Math.round(parseFloat(icon.size) * parseFloat(icon.scale));
  icon.filename = `zerotham-${icon.idiom}-${icon.size.replace('x', '-')}-${
    icon.scale
  }.png`;
  exportSquare(path.join(iconSet, icon.filename), size, 0.78);
}
fs.writeFileSync(
  path.join(iconSet, 'Contents.json'),
  JSON.stringify(contents, null, 2) + '\n',
);
console.log(
  'Generated ZEROTHAM Android/iOS app icons and mask-safe splash artwork.',
);
