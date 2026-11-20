/* eslint-env node */
// Keep native exports and Metro assets aligned with the approved kit.
const fs = require('node:fs');
const path = require('node:path');
const app = path.resolve(__dirname, '..');
const kit = path.resolve(app, process.argv[2] || '../brand-kit');
const copy = (source, destination) => {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
};
const fonts = [
  'DMSans-Regular',
  'DMSans-Medium',
  'DMSans-SemiBold',
  'DMSans-Bold',
  'Manrope-Regular',
  'Manrope-Medium',
  'Manrope-SemiBold',
  'Manrope-Bold',
  'Manrope-ExtraBold',
];
copy(path.join(kit, 'tokens.json'), path.join(app, 'assets/brand/tokens.json'));
for (const asset of ['zerotham-logo.png', 'zerotham-symbol.png']) {
  copy(path.join(kit, 'assets', asset), path.join(app, 'assets/brand', asset));
  copy(
    path.join(kit, 'assets', asset),
    path.join(
      app,
      'android/app/src/main/res/drawable-nodpi',
      asset.replaceAll('-', '_'),
    ),
  );
}
copy(
  path.join(kit, 'assets/zerotham-logo.png'),
  path.join(
    app,
    'ios/ReadifyIndia/Images.xcassets/ZerothamLogo.imageset/zerotham-logo.png',
  ),
);
fonts.forEach((name, index) => {
  for (const directory of [
    'assets/fonts',
    'android/app/src/main/assets/fonts',
    'ios/ReadifyIndia/Fonts',
  ]) {
    copy(
      path.join(kit, `fonts/font-${index}.ttf`),
      path.join(app, directory, `${name}.ttf`),
    );
  }
});
for (const license of ['dmsans-LICENSE.txt', 'manrope-LICENSE.txt']) {
  copy(
    path.join(kit, 'fonts', license),
    path.join(app, 'assets/fonts', license),
  );
}
require('./generate-brand-icons');
console.log(
  'Synced ZEROTHAM tokens, original artwork, and native fonts. Rebuild the app for native changes.',
);
