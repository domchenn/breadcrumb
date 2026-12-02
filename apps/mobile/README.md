# Breadcrumb mobile app (Expo)

Breadcrumb itself: the iOS app (Android later), built with Expo (SDK 58) and Expo Router. It talks only to the Breadcrumb API, through the same typed client as the website (`@breadcrumb/contracts`).

## Run it (the short version)

Once: in this folder, `cp .env.example .env` (it points the app at the **staging** API), then `npm install` at the repo root.

Then, from the repo root or from this folder:

```sh
npm run ios          # simulator, Debug: the Breadcrumb app, reloading as you edit (needs this terminal open)
npm run ios:app      # simulator, Release: the Breadcrumb app on its own, no dev server or Expo menu
npm run ios:device   # your plugged-in iPhone, Release (see "Install it as a real app")
```

None of these use the Expo Go app: each builds and installs Breadcrumb itself, with its own icon. Debug loads its code from the dev server in your terminal; Release has it built in, so changes show only after running it again.

The first build takes about 5–10 minutes; later ones are quick. After pulling changes to native code (`modules/` or `app.json`), run `rm -rf ios` in this folder first. Expo Go can't run this app, because of its own native module.

## Install it as a real app (your own iPhone, free)

This builds the app on your Mac and installs it over the cable, signed with your Apple ID. It gets its own icon and runs without the Mac. With a free Apple ID, it stops opening after **7 days**; run the command again to reinstall. (TestFlight, which needs the $99 Apple Developer Program, comes with M27.)

**Once:**
- Xcode → Settings → Accounts: add your Apple ID. Then select it → **Manage Certificates** → **+** → **Apple Development**.
- Plug the iPhone in and tap **Trust**.
- On the iPhone, turn on **Developer Mode** (Settings → Privacy & Security → Developer Mode); the phone restarts.

**Each install:**
```sh
cd apps/mobile
npx expo run:ios --device --configuration Release
```
Pick your iPhone and your Apple ID's team if asked. The first build takes about 10 minutes.

The first time the app opens, iOS says "Untrusted Developer". Fix it in Settings → General → VPN & Device Management → your Apple ID → **Trust**.

The app uses the API address from `.env`, which is staging. It's built into the app, so changing it means building again.

The app's permanent ID is **`boston.breadcrumb.app`** (`ios.bundleIdentifier` / `android.package` in `app.json`). It can't change once the app is on the App Store.

## Checks

From the repo root, the usual commands include the app:
- `npm run lint`: ESLint, plus `scripts/check-tokens.mjs`, which fails if the app's colours drift from `docs/styles/tokens.css`.
- `npm run typecheck`
- `npm run build`: bundles the iOS app (`expo export`), proving it builds inside the monorepo.

`npx expo-doctor` (in this folder) checks Expo's dependencies and settings.

## What's in the app so far

- **Tabs:** **Explore · Map · My Trails · You** in Apple's tab bar, with the **+** (Make a trail) on its own round button at the end (iOS 26.1+).
- **Explore** (the redesign):
  - **Discover:** a trail card per trail, with its photos (or the real map and "No photos yet"), the creator, the stats and its stops opening to show the crumbs, plus a bookmark.
  - Search (the magnifier) and a Filters sheet: sort by Newest or Trending; category, neighborhood, cost, length and Late night.
  - **Friends:** Find friends, Active friends and Recent from friends.
- **Trail page:** stops on an Apple map with real walking routes, Save, Start, reviews and photos. The active trail has crumbs, photos and Directions; after it, Rate.
- **Map tab** (the redesign): photo pins and a floating search bar with Filters. A sheet has three positions: "N trails in view" with quick filters; swipeable cards that move the map; and the full list. The selected trail shows its real route. Center on me.
- **My Trails** (the redesign, replacing Saved): search your trails, plus In progress · Saved · Finished · Created with counts. In progress shows a ring with your stop and resumes the trail; Saved has a bookmark to unsave; Finished has a ✓; Created shows Public / Friends / Close friends / Draft and starts with Make a new trail.
- **Make a trail:** stops come from Apple's place search. Save draft, Publish, Edit, Unpublish and Delete.
- **People:**
  - profiles, follow and unfollow, follower and following lists, Find people;
  - Private account and Close friends;
  - Report and Block, and Blocked people.
- **You** (the redesign): your photo, name, @username and bio; crumbs · followers · following; Edit profile (now with a bio) and Share profile. Tabs: Crumbs (your trail photos, with a viewer), Trails (what you published) and Badges. Settings has privacy, legal links, Log out and Delete account.
- **Log in / Create account** with email and password. New accounts pick a username next.
- **The login session is stored encrypted on the phone,** as Supabase's Expo guide recommends: the key is in the iPhone Keychain (expo-secure-store), and the encrypted session is in AsyncStorage. Everything else goes through the API, which gets the signed-in user's access token.
- **Shared building blocks** in `src/components`: `AppText` (the type scale), `Button`, `TextField`, `StateView` (loading, empty and error states), `TrailRow`, `TrailThumb`, `PersonRow`, `Chip`, `IconButton`, `PhotoStrip`, `TrailMap` and `TabStack` (the stack inside each tab). The tab bar is Apple's own (`expo-router/native-tabs`). Use them instead of styling screens directly, so restyling later stays a small change.
- **Native code of our own** lives in `modules/` (Expo local modules, linked automatically): `apple-directions` asks Apple Maps for walking, cycling and driving routes between stops, searches places and makes map thumbnails. Changing it needs a new native build (`rm -rf ios`, then `npx expo run:ios`).

## Notes

- **Settings** are `EXPO_PUBLIC_` variables, built into the app and readable by anyone who has it. Only public values belong there: the API address and the Supabase URL and publishable key, which the website ships too.
- **React is pinned to exactly 19.3.0** in both apps, because React Native requires the exact React version it was built with. Change the two together, using the version Expo's SDK expects.
- **Native folders** (`ios/`, `android/`) aren't committed. EAS builds generate them (M27).
