# ZEROTHAM mobile branding

The approved source is `../brand-kit`. Run `node scripts/sync-brand-kit.js` after a kit update (or pass its directory as the first argument). This copies the exact color tokens, unmodified logo artwork, licensed fonts, and native platform assets. Commit the exports so the mobile repository builds independently of the kit directory.

- `constants/colors.ts` maps kit tokens to existing UI roles. Dark mode and semantic error/warning colors are application extensions because the kit does not supply them.
- `components/BrandText.tsx` uses DM Sans for body text and Manrope for headings (bold text at least 20pt, or an explicit header accessibility role). It selects bundled native font faces by weight and preserves text scaling. Use `Fonts.body` for native text inputs.
- `components/BrandMark.tsx` preserves the artwork's proportions on a light panel, including in dark mode. The wordmark is always supplied artwork.
- `components/SplashScreen.tsx` displays while authentication and onboarding preferences initialize. There is no artificial startup delay or animated splash, so reduced-motion users receive the same static identity.
- Android shows a full-logo launch window before Android 12; Android 12+ shows the complete symbol inside the system splash frame. iOS uses the full logo in its launch storyboard. React Native then shows the full-logo loading view until startup is ready.

Rebuild Android/iOS after changing native launch assets or fonts; Metro reload alone cannot apply those changes. Internal bundle identifiers, native registration names, API contracts and persisted user preferences retain their existing values. Launcher icons on Android and iOS use the supplied ZEROTHAM symbol. `scripts/generate-brand-icons.js` creates deterministic native sizes and Android mask-safe exports with ImageMagick; committed exports build without that tool. The native and React Native splash views use a matching light surface.

Primary action buttons use `colors.primary` (lime) with `colors.onPrimary` (ink). Use `colors.primaryText` for readable links, amounts and icons on neutral surfaces: forest in light mode, lime in dark mode. Selected Explore cards use the same lime/ink pairing. `AppIcon` owns icon-font line height and padding; keep tab glyphs inside the navigation slot rather than sizing the slot around padded text. Authentication forms scroll on short screens and when the keyboard opens.
