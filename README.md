This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.

## Query efficiency and deployment

The mobile app now uses the custom backend for authentication as well as data and RPC calls. Set `API_BASE_URL`; the app no longer reads Supabase keys or depends on its SDK. The historical `lib/supabase.ts` export only preserves existing screen/query imports. Deploy the backend's customer-auth migration, account import, SMTP configuration and scheduled `/api/jobs/auth` mail delivery before releasing this app. See the backend README for the complete migration and shutdown sequence. Customers must log in again after upgrading; old Supabase sessions are not converted.

Run `npm ci` and `cd ios && bundle exec pod install` before rebuilding for iOS because `react-native-keychain` adds native secure storage. Android uses native autolinking and needs a rebuild too. Sessions are persisted in Keychain/Keystore, not AsyncStorage. Reads/foreground resume refresh expiring tokens, concurrent refreshes are serialized, and definitive session rejection clears secure storage. A temporary network failure retains credentials for retry. Password recovery verifies the emailed code and changes the password in a single backend request, then signs in. Signup requires opening the email confirmation link and entering the account password in its confirmation form before login. SMTP delivery and native persistence must be checked on real devices before cutover.

The data endpoint must also accept `offset` and `search`, and membership cards must accept `limit` and `offset`. These pagination API changes themselves need no SQL migration.

- Availability waits 200 ms after selection changes, runs at most two per-date calculations concurrently, and aborts the superseded batch on a change or screen blur. All fourteen dates are still checked to preserve the calendar's bookable-date rules; availability results are not cached.
- Successful reads use a bounded in-memory cache (100 entries), with concurrent identical requests sharing one promise. Catalog data lasts 60 seconds, plans 30 seconds, and most other reads 15 seconds. Booking-profile checks last 30 seconds. Private cache keys include the session token; nothing is persisted to device storage. Auth identity changes and mutations clear the cache, and reads started before invalidation cannot repopulate it. Pull-to-refresh for passes explicitly clears it.
- Polls run only on a focused screen while the app is active, wait for completion before scheduling another request, and pause on blur/background. Payment checks stop for captured, expired, cancelled and refunded orders; failures back off up to 60 seconds. Order status and availability remain uncached. Payment verification uses the same bounded network timeout as other API calls.
- Directory pages contain 30 cards and search directory data on the server after a 250 ms debounce. Nearby search continues filtering the loaded distance-ordered pages on-device, with Load more available. Category/map initial discovery waits for the saved location instead of querying both the default directory/center and saved location.
- Reviews load 20 rows at a time, notifications 30, and membership cards 50. Load more retains access to older rows. Notifications refresh the newest page and retain previously loaded history. Tied timestamps/names use IDs for stable ordering.
- Banner eligibility waits for Home's location lookup. Push registration shares in-flight writes and skips an unchanged token for six hours, while token changes/sign-out still register/unregister immediately.

`npm test -- --runInBand` covers cancellation, concurrency, foreground polling, terminal payments, pagination and cache isolation. Run `npx tsc --noEmit` for the TypeScript check. Backend tests cover search/pagination before limits and customer isolation. Native device testing and live Supabase timing/memory comparisons are still needed to measure production impact.
