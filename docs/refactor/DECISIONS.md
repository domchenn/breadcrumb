# Architecture decision log

These are proposed decisions from the planning conversation, not evidence of cofounder approval. npm preference is explicitly stated by the active developer. Record date, status, rationale, alternatives, consequences and PR when accepting or changing each decision.

| ID | Decision | Status | Rationale / alternative |
|---|---|---|---|
| D01 | Keep npm | Developer preference | Existing lockfile; pnpm optional, npm workspaces sufficient |
| D02 | Incremental refactor in same repo | Proposed | Preserve history and working behavior; avoid clean-slate rewrite |
| D03 | Staging before structural changes | Proposed | Separate data, credentials and approval gate |
| D04 | TypeScript modular monolith, NestJS/Fastify | Proposed | Shared types and conventions; standalone Fastify or Python viable |
| D05 | Keep Supabase PostgreSQL/Auth/Storage and SQL migrations | Proposed | Existing RLS, RPCs, tests and data; no forced provider migration |
| D06 | Use user-scoped Supabase access first; Drizzle selectively | Proposed | Prevent privilege escalation and preserve authorization |
| D07 | Expo mobile; Next.js web incrementally | Superseded 2026-11-28 | Mobile only; the website becomes a landing page (see "Mobile only" below) |
| D08 | Docker backend/local services, Vercel/Railway | Proposed | Reproducibility and low operational overhead |
| D09 | AI provider-independent; no Gemini requirement | Proposed | Compare models on real tasks; no verified cost/quality winner yet |
| D10 | Defer Redis/BullMQ/R2 and advanced infrastructure | Proposed | Small team and demand-driven scaling |
| D11 | Task dependencies rather than permanent ownership | Proposed | One active developer now, second can resume later |

For future changes, append a decision with context, alternatives, tradeoffs and acceptance evidence. Never silently overwrite historical rationale.

## 2026-11-24 — M00 baseline evidence boundary

Status: recorded audit scope; no target architecture decisions accepted. See [BASELINE.md](BASELINE.md) and the M00 PR for evidence. The existing root Vite/Supabase implementation remains the baseline. Alternative considered: install target tooling or reconcile the existing local database immediately. Deferred because M00 is an audit and the local ledger diverges from repository files; resetting it would risk existing data. Consequence: preserve the stack, record passing transactional tests separately from main CI's clean replay, and require environment/recovery verification in M01 before schema work. Baseline documentation PRs may target verified main before develop exists; this does not authorize merges or deployments. Solo task execution follows dependencies without permanent ownership lanes.

## 2026-11-24 — M01 recovery acceptance boundary

Status: preparation proposed for review; no backup provider, paid tier or recovery objective accepted. See [RECOVERY.md](RECOVERY.md). Source project identity is human-confirmed; hosted metadata reports PITR disabled with no returned backup records/window. The alternative of treating WAL-G enabled, default schema dumps or passing pgTAP tests as proof of recovery is rejected as insufficient evidence. Recovery acceptance requires database/Auth/history/security, separate media/configuration coverage and an approved isolated restore report. Consequence: retain M01 as incomplete and keep M03 gated; M02 remains independent after M00. Production-data exports, remote restores, new paid services and changes to credentials or production configuration need their own verified scope and authorization. No schema or application architecture changes were made.

M01 evidence update (2026-11-24): the developer supplied the production backup dashboard screenshot confirming Free plan without scheduled project backups. Manual database/media backups remain unverified. No upgrade or export workflow has been selected or executed; the acceptance boundary above is unchanged.

M01 execution update (2026-11-24): the developer explicitly approved the named production data/media export into the prepared AES-256 local disk image. Export and byte/media checks completed, with unlock custody in the local login Keychain; no paid backup option was adopted. One local copy is not off-site protection, and verified export bytes do not establish full restore acceptance. M01 remains incomplete pending those recovery requirements.

## 2026-11-24 — M02 integration bootstrap proposal

Status: repository implementation in review; hosted policy/activation not accepted. See [INTEGRATION.md](INTEGRATION.md). Proposed develop uses mandatory PRs/checks with zero approving reviews while solo and no bypass actors. Keep main as default because its existing protection targets ~DEFAULT_BRANCH. Preserve main's current rule pending separate review. Alternative of creating develop immediately is deferred: Supabase deployment effects remain unverified; Vercel read-only inspection is now complete. Consequence: CI/develop-rule preparation can be reviewed independently of M01 PR #91, but develop creation, remote protection changes and staging activation require verified targets and explicit human approval. No live integration is claimed.

M02 clarification: the developer explicitly requires Vercel manual deployment. Preserve git.deploymentEnabled=false; no automatic staging or production deployments are authorized. Signed-in inspection confirms production tracks main and no deploy hooks are configured. Documentation PR acceptance is separate from completion of the full migration task: #91 may be reviewed/merged while M01 remains unchecked.

## M02 — approved integration activation

Status: implemented with live evidence; follow-up evidence PR in review. After merging #92, the developer authorized creating develop at 640051a, installing the reviewed protection policy and turning off Supabase automatic production deployment. Applied ruleset 28048159 without bypass actors; kept main/default and its rules unchanged. The alternative of leaving Supabase deploy-to-production enabled was rejected because merges to main could apply database changes independently of Vercel's manual web deployment. Both deployment paths now require manual action. Supabase automatic preview branching stays disabled; no paid resource was created. See [INTEGRATION.md](INTEGRATION.md) for push CI, effective rules and persisted UI verification. No production SQL or release occurred.

## 2026-11-25 — M01 local-only backups and restore drill

Status: accepted by the owner 2026-11-25 (local-only storage and the remaining limits). The first archive can no longer be opened, so a replacement was exported and restored in an isolated container. Paid Supabase backups were declined because of cost. Storing the image in the checkout under gitignore was considered and rejected: the repository is public, a forced add would publish it and `git clean -fdx` would delete it. Consequence: losing this computer loses the backup. M01 is accepted with the limits in [RECOVERY.md](RECOVERY.md). M02 was accepted through merged PR #93.

## 2026-11-25 — M03 staging setup

Status: implemented by the owner. Staging is a separate free Supabase project in its own organization and a separate Vercel project, because Vercel custom environments need a paid plan. GitHub stays unconnected to the staging database so migrations remain a deliberate manual step. Alternatives considered: staging inside the existing organization, or Vercel previews in the production project (rejected because its keys are shared with previews). Production was later moved into the same organization with both developers' agreement (recorded in STAGING.md); GitHub stays disconnected. See [STAGING.md](STAGING.md).

## 2026-11-25 — M04 accepted, M05 deferred

M04 merged in PR #98: the web app is in `apps/web`, and both Vercel projects need Root Directory `apps/web` (staging done; production at the next release). A root `vercel.json` keeps Git deploys off for any project still pointed at the repo root. M05 (Turborepo) is **deferred**: with one app, npm workspace scripts already run lint, typecheck and build, so Turborepo would add configuration without saving time. Revisit when `apps/api` or `apps/mobile` exists. Staging is tested on its stable domain, because the restricted Maps key rejects Vercel's per-deployment addresses by design.

## 2026-11-26 — API hosting: Google Cloud Run (replaces Railway in D08)

Status: accepted by the owner. Alternatives compared: Railway (simplest, no meaningful free tier), Render (free tier sleeps after 15 minutes and takes about a minute to wake), Fly.io (no ongoing free tier for new accounts), Cloudflare Workers (cannot run NestJS/Fastify without a rewrite). Cloud Run runs the same Docker image, scales to zero with an always-free monthly allowance and supports startup credits, at the cost of more setup. One Google Cloud project per environment: `breadcrumb-staging-515905` (new) and the existing `breadcrumb` project (which already holds the Maps keys) for production. Both have alert-only budgets ($5 staging, $10 production) that ignore credits, so they report real usage during the free trial. Spend-cap enforcement was rejected because it could pause Maps on the live site. The billing account is on the free trial and must be upgraded before the trial ends or the live site loses Maps. The image stays host-neutral, so moving later needs no code change.

## 2026-11-26 — M16a photo uploads go through the API

Status: accepted by the owner.

**Problem:** the web shrank photos in the browser, which removed their metadata, but small JPEGs and HEIC files it couldn't decode were uploaded as taken, GPS included. The app also stored whatever photo URL the browser sent.

**Decision:** photos are uploaded to the API as the request body (image/*, at most 5 MB; no new upload library).
- The API decodes the photo with `sharp`, applies the camera rotation, shrinks it to 1600 px and re-encodes it as JPEG with no metadata.
- It then stores the file and records the row as the caller, so the storage folder rule and RLS still apply and no service-role key is involved. The URL is built by the API.
- HEIC is refused (prebuilt `sharp` has no HEVC decoder); browsers usually convert it to JPEG first.

**Rejected:** direct-to-Storage uploads with a later clean-up step, which would need the background workers that are deferred.

**Existing photos:** a read-only check found all 6 production photos already free of GPS data (browser-re-encoded), so no clean-up is needed.

**Open finding for the "private photos" decision:** the `trail-photos` bucket is public and anonymous callers can list it, so file names (user-id folders) and photos from friends-only trails can be found without seeing the trail.

## 2026-11-26 — Photo privacy follows standard practice

Status: accepted by the owner. For privacy, Breadcrumb adopts what well-run photo apps do by default. Any alternative gets raised with the owner first, with reasons.

The practices, applied in steps:
- metadata removed from uploads (M16a);
- nobody can list stored photos (step 1: migration `stop_public_photo_listing`);
- non-public photos only through short-lived links, with unguessable file names;
- deleting a photo, trail or account deletes the files;
- self-serve account deletion.

None of these needs a service-role key: each runs as the caller under storage and table policies.

**Step 2 (implemented):** the private `photos` bucket with one-hour signed links and random file names (`<trail id>/<random>.jpg`). Deleting a photo, a moderator-hidden photo or a trail removes the files.
- **Older photos** stay in the public bucket with their links. All 6 on production are on public trails, so none is private content exposed.
- **Not covered:** an older photo on a trail that later becomes friends-only would still open by its link. Moving older photos needs the uploaders' or a moderator's action, so that's left for later.

**Step 3 (implemented): self-serve account deletion.** Settings → Delete account (`DELETE /v1/me`).
- **What's removed:** the account and everything linked to it, including photo files on the person's trails and their photos elsewhere.
- **One thing kept, without the person's name:** reports they filed (`reports.reporter_id` is set to null instead of deleting the report). That's standard practice, so open safety reports about others aren't lost.
- **Available with the API only.** Until the production API release, the production privacy page keeps saying "contact the team".

**Older photos (owner decision 2026-11-26):** move into private storage during the production API release, so every photo is private. A moderator runs `POST /v1/admin/photos/move-older` (no service-role key). It cleans each file again, points the row at the private copy, makes the original uploader the owner and deletes the public file.

**Also fixed:** uploaders can always see their own photo rows, which is standard (you can always delete your own content). Before, a photo on a trail you could no longer see was invisible to you, and account deletion missed its file.

## 2026-11-27 — Mobile app setup (M18a)

Status: accepted by the owner ("app first, M24 before the beta").

- **The app** is `apps/mobile`: Expo SDK 58 with Expo Router and TypeScript strict, in the same npm workspace and lockfile. No Metro config is needed; Expo handles monorepos itself.
- **One shared API client:** it talks only to the API, through `@breadcrumb/contracts`, like the website.
- **React is pinned to exactly 19.3.0 in both apps.** React Native refuses to run with any other version, and npm `overrides` didn't stop it pulling in a second copy (19.3.1) for packages that accept any React. So the website moved from ^19.3.1 to 19.3.0 (a patch step down; all checks pass).
- **Design tokens** are copied into TypeScript, since React Native can't read CSS variables. `npm run lint` checks them against docs/styles/tokens.css.
- **Lint:** `eslint-config-expo` with ESLint 10. Because two of its plugins use APIs ESLint 10 removed, the React version is set explicitly and the import-resolution rules are off. TypeScript checks imports instead.
- **Sign-in plan:**
  - email and password first (M18b), with the session in the phone's secure storage (standard practice);
  - Google next, plus Sign in with Apple, which the App Store requires when Google sign-in is offered. Both need console setup.
- **Native projects aren't committed:** EAS generates them.

## 2026-11-27 — Apple's own tab bar in the app

Status: accepted by the owner for now ("keep it for now"); whether Make a trail stays in the tab bar is decided later.

- **The tab bar is Apple's** (UITabBarController through `expo-router/native-tabs`), replacing the hand-drawn one from M18b. It gets Liquid Glass on iOS 26, system animations and SF Symbols icons, and stays up to date with iOS.
- **Cost:** the style guide's raised orange + circle can't be drawn in Apple's bar. The + is a plain tab icon; the tab is blocked from being selected and its press opens Make a trail as a modal.
- **Each tab has its own stack** (`TabStack`) for its large title and any screens that belong to that tab. A trail's page opens full screen above the tabs, as in the mockups.

## 2026-11-27 — Mobile app follows the mobile mockups (design pass)

Status: accepted by the owner ("this is the design we're going to use").

- **The mobile mockups (breadcrumb-mobile.pdf) set the app's look** where they differ from the style guide's web components:
  - buttons are rounded rectangles (`--radius-md`), not pills;
  - lists are rows with a square tile and hairlines, not cards;
  - Explore and Saved draw their own headers (the logo row, "Your trails") instead of iOS large titles.
- **Colours, type and spacing still come from tokens.css.** Two tokens were added to the app: `--radius-md` / `--radius-sheet`, and `--shadow-float` for round buttons.
- **Left out until real data exists**, so nothing is invented:
  - map thumbnails and route maps (a category icon stands in);
  - "Similar to…" reasons;
  - By day;
  - walking times.
- **Haptics** (expo-haptics): a light tap for crumbs, chips and tabs; a success buzz for finishing a trail.

## 2026-11-27 — Maps in the app: Apple Maps, stops without fake routes

Status: proposed in the PR; the owner asked for the map.

- **Apple Maps on iOS** through `react-native-maps`: free, no API key, native look. Android (later) will need a Google Maps key.
- **Same rules as the website:**
  - pins mark stops and where trails start;
  - **no lines are drawn between stops** until we have real routes (PRD §5.5: never straight lines as routes);
  - Directions opens Apple Maps with the real route.
- **Real route lines (owner decision 2026-11-27: option A, Apple's directions).** A local Expo module (`apps/mobile/modules/apple-directions`, MKDirections) returns walking routes between stops. It's free and needs no key, but works on iPhone only.
  - **Walking legs** get Apple's line and time ("4 min walk").
  - **T, bus and bike legs** get no line. Apple's public API has no transit or cycling route shapes, so they keep "Take the T here" and Directions.
  - **Privacy:** only stop coordinates are sent to Apple, never the user's location.
  - **Later:** Google Routes through the API if we need transit lines or Android.
- **Trail thumbnails (2026-11-27):** the mockups' list thumbnails are drawn zigzag routes. The app instead shows a real Apple Maps snapshot of the trail's area with a dot per stop (MKMapSnapshotter in the same module, cached on the phone). Since the feed now says how you get to each stop (#164), walked legs get Apple's real walking line; T, bus and bike legs stay dots only.
- **Your location:** the blue dot shows on the Map tab and the active trail after iOS's "while using" permission prompt. It's read on the phone only and never stored or sent, which matches the existing privacy rule (live location is not stored).

## 2026-11-28 — Blocking people

Status: owner go-ahead ("next" after the proposal); standard practice.

- **Why:** App Store guideline 1.2 requires apps with user content to let people block abusive users, alongside reporting (done) and in-app account deletion (done).
- **How it works:** one row per (blocker, blocked) in `public.blocks`, private to the blocker; the blocked person is never told. A block works **both ways**:
  - neither person sees the other's profile, trails (with stops and crumbs), reviews or photos (including reviews and photos on other people's trails);
  - "who's going" lists leave them out;
  - neither can follow the other.
- **Blocking removes** follows and close-friend entries both ways.
- **Enforced in the database:** the read rules (`private.is_blocked_between`, used by `can_see_trail_audience` and the ratings, photos, profiles and follows policies) enforce it. The website, app and API behave the same.
- **Unchanged:** moderators still see every trail; curated trails are unaffected.
- **Settings → Blocked people** uses `public.my_blocked_people()`, since blocked people's profiles are otherwise hidden.

## 2026-11-28 — Finding places in the app: Apple's place search

Status: follows the 2026-11-27 Apple Maps decision; features-first.

- **What:** the app's Make a trail finds stops with Apple's place search (MKLocalSearch, `searchPlaces` in `apps/mobile/modules/apple-directions`), centred on Boston. It gives names, addresses, coordinates and the area (used as the neighborhood).
- **Why not Google:** the website's Google Places key is browser-only; Apple's search is free and needs no key.
- **Privacy:** only the typed text and the search area go to Apple.
- **Same as the website:** you can add a place by name with no pin, and the draft rules, save format and publish checklist are the website's (`features/make/draft.ts` in both apps).
- **Editing from the app** keeps one crumb per stop (the form's shape). If a trail has more (extra crumbs, crumbs between stops, stop notes), the app warns before saving instead of dropping them silently.

## 2026-11-28 — Mobile only; the website becomes a landing page

Status: owner decision ("we're just going to be focusing on the mobile app going forward so the landing page will just lead you to the app store").

- **What:** Breadcrumb is an iOS app (Expo). New features go into the app and the API only. The website stops getting features.
- **The website keeps:**
  - the landing page, with Download on the App Store buttons in place of sign-up and log-in (M22);
  - `/privacy` and `/terms`, which the app's Settings and the App Store listing link to;
  - a support page, because App Store Connect needs a support URL;
  - the page that email confirmation and password-reset links open;
  - `/admin/reports` for moderators, until moderation has another home;
  - `/trails/:id` share links, as a preview with a link preview image and Open in the app / Get Breadcrumb.
- **Timing:** the website's app screens keep working until the app is on the App Store, because production users rely on them. Then they are retired with redirects (M23).
- **Dropped:** the Next.js migration (old M22–M23) and "web parity" as a goal. The app's remaining features (M21d) are built because the app needs them, not to match the website.
- **Unchanged:** the API, contracts, database and its rules. The web's API adapters stay until M23 removes those screens.
- **Superseded:** D07 (Next.js web), REFACTOR.md step 6's Next.js plan, and the "Web" row in TECH_STACK.md.

## 2026-11-28 — Drive / rideshare and ferry as travel modes

Status: owner decision ("it should have all transportation methods"; chose "Add drive + ferry" over ferry only or no change).

- **What:** a stop can be reached by `drive` (car or rideshare) or `ferry`, as well as `walk`, `bike`, `bus` and `train` (the T or Commuter Rail). Migration `20261129023605_add_drive_and_ferry_travel_modes` widens the check on `sidequest_stops.travel_mode_to_stop`. save_trail() passes the value through unchanged.
- **Reverses** the PRD rule "the app never suggests driving or rideshare". The PRD and README now list every mode. The car-free modes stay first in the editor, so the "explore without a car" idea still leads.
- **Maps:** Apple's real routes are drawn for walking, cycling and driving legs (MKDirections supports all three). Bus, T and ferry legs get no line, because Apple gives no transit route shapes, and we never draw straight lines as routes.
- **Rollout order:** database first, then the API and clients with the new contract values. Until the new API is live, nothing can save the new values, so older clients never see them.

## 2026-12-01 — The app follows the designer's mockups

Status: owner request ("Implement this design"), with one change.

- **Source:** the "Mobile View" page of the design canvas, the four "Prototype Functional" boards: Explore, Map, My Trails (which replaces Saved) and You. Built one tab per PR, with the app's own components and theme tokens, starting with Explore.
- **Owner's change:** Explore uses one off-white background (`paper`) from the top. There is no white header bar and no divider between the logo row and the rest.
- **Honesty rules still apply:**
  - Things the API doesn't record are left out rather than invented: "Dom, Maya and 14 others did this", and the friends feed's saved / rated / started / followed-you rows.
  - The design's drawn route sketch on cards with no photos becomes the real Apple map of the stops.
  - The design's categories (Cafés, Parks, Nightlife) become the app's real categories.
- **Supersedes** the 2026-11-28 "features before UI polish" stance for the tabs being redesigned.

## 2026-12-01 — The + gets its own round button beside the tab bar

Status: owner request (like Oura's separate + button).

- **What:** the + (Make a trail) moves to the end of Apple's tab bar and gets its own round surface. It uses `role="search"` (the system's separate placement on iOS 26.1+) and `prominent` (Apple's prominent tab on iOS 27+, which also stays visible when the bar shrinks on scroll). On older iOS it's simply the last tab.
- **Still the same:** it never opens as a tab (disabled), pressing it opens Make a trail, and VoiceOver reads "Make a trail". There's no search behind it.
- **Why not a custom floating button:** Apple's bar already offers this placement, so it keeps the Liquid Glass look, the minimize behaviour and accessibility for free.

## 2026-12-01 — Fun, intuitive, low-friction

Status: owner decisions. The owner said the app "isn't making me yearn to use it": making a trail and following one take too many taps, and the UI "looks vibecoded". The app "should be fun and intuitive to use".

- **Tabs:** Explore · My Trails · You, plus the round +. The map becomes a List / Map switch inside Explore, because finding things to do is the main job.
- **Make a trail:** places first. You pick places on a map; the app suggests the name, category and travel mode (from Apple's real travel times); one sheet confirms the name and who can see it. The + stays because this makes creating quick.
- **Active trail:** stops are a swipeable deck, and crumbs are optional ideas that never block moving on.
  - It moves to the next stop when you arrive, using foreground-only location while the trail is open.
  - Positions stay on the phone, in memory only. They're never stored or sent, the same rule as the map's blue dot. This is the owner's explicit privacy decision.
  - Saying no to location still works: you swipe instead.
- **Look and feel:**
  - One primary action per screen.
  - Soft fills instead of outlined pills; cards with shadows instead of borders.
  - A spring press on everything tappable; short animations (160–240 ms) that respect Reduce Motion; haptics on toggles.
  - The app never points out missing content ("No photos yet").
- **Libraries:** `react-native-reanimated`, `react-native-worklets` and `react-native-gesture-handler` at the versions Expo SDK 58 expects.
  - expo-router lists them as optional `*` peers, so npm had installed newer copies next to ours.
  - Root `package.json` `overrides` pin one copy of each. A native module must exist exactly once (expo-doctor checks this).
  - Remove the overrides once expo-router's peer ranges match the SDK.

## 2026-12-02 — The trail page runs the trail (live in place)

Status: owner request (implement the prototypes page's "Trail page" board).

- **What:** the trail page and the active trail are one screen. Start trail turns the page live instead of opening `/trail/:id/go`, which is removed. My Trails' In progress rows open the trail page.
- **Kept on the phone only (AsyncStorage, never sent):** which stops you checked off or skipped, when you checked them off, and the timer, including pauses. This follows the earlier rule that the current stop lives on the phone. The older "current stop" entry is still written, so My Trails' ring keeps working, and it's carried over when a run started before this change is reopened.
- **Unchanged on the server:** start, finish and crumb ticks use the same endpoints. Finishing with stops left is allowed after a confirmation, and those stops show as skipped.
- **Not adopted yet:** the design's "counts at 2 stops / saved as partly done". It would need a new progress state and rules in the database, which is a product decision. The design's single overall star also isn't used: ratings need the four scores, so the four questions stay.

## 2026-12-02 — The app matches the prototype boards

Status: owner request ("i want everything to be as like the boards").

- **What:** screens follow the design canvas's prototypes page (Onboarding, Explore, Trail page, Make, My Trails, You) as exactly as the data allows. Where the board and earlier choices differ, the board wins. That covers Explore's background (white, not the 2026-12-01 off-white), its header and underlined tabs, and choice pills (outlined, not the 2026-12-01 sand fill).
- **Still true:** nothing is invented. Things the API doesn't record ("N others did this", extra activity kinds) are left out until the API has them. Real maps replace drawn route sketches.
- **Location:** Explore's Closest sort reads your position once, on the phone only, never stored or sent (same rule as the map's blue dot). Near the T uses the public MBTA station list, as the website does.

## 2026-12-02 — Make a trail starts from the map

Status: owner request (implement the prototypes page's "Make" board; boards win, see "The app matches the prototype boards").

- **What:** Make is a full-screen map. You add places by tapping Apple's points of interest near the middle of the map or by searching, then name and publish in one finish sheet. The old long form is gone; its fields (description, crumbs, travel modes, cost) live under "Add details".
- **Where places come from:** Apple MapKit on the phone (search, and a new points-of-interest request in modules/apple-directions). Only the map's centre or the typed text goes to Apple, never the user's location. Nothing new is stored: a stop's kind ("Café") is used for guesses on the phone and not saved.
- **Guesses, not rules:** the name, category and time are suggested from the stops and real walking routes and can be changed. The time is the walking plus about 25 minutes a stop when Apple has routed every leg as a walk, else the existing per-stop estimate.
- **Not adopted:** the board's "Only you" visibility (the database has public, friends and close friends; a draft already is only yours) and place photos (Apple's search returns none). Adding either needs a product decision.

## 2026-12-02 — A welcome quiz before the account

Status: owner request (implement the prototypes page's "Onboarding" board; parity first, iterate after).

- **What:** a phone that isn't signed in sees a welcome and a four-question quiz, then real trails picked for it, before being asked to make an account. "Not now" keeps the app usable without one.
- **Privacy:** quiz answers stay on the phone (AsyncStorage) and only rank the first picks; nothing new is sent or stored on the server. "Use my location" reads the position once on the phone and matches it to the nearest trail's neighborhood; it is never stored or sent.
- **Not adopted yet:** Sign in with Apple / Google (needs provider and native setup by a human), a profile photo, and the birthday field (collecting age is a product and privacy decision). Cities other than Boston are left out.

## 2026-12-02 — An account is required; Google sign-in; white pages

Status: owner decision after trying the app in the simulator.

- **Account required:** signed out, the app shows only the welcome (with its quiz and picks) and Log in. Logging out or deleting your account goes back there. The root layout does this with expo-router's `Stack.Protected`. This replaces "works signed out, like the website" and the welcome's "Not now". Shared trail links open the app's welcome until you sign in; the website's share preview is unchanged.
- **Sign-in methods:** email and password, and Google (Supabase's Google provider in a secure in-app browser; tokens return to `breadcrumb://auth-callback`). No phone-number sign-in. Sign in with Apple waits for the Apple Developer account. App Store review requires it once Google is offered, so it must be added before submission (M27).
- **Setup:** staging and production already have Supabase's Google provider on (each with its own Google client, set up for the website), so the app reuses them. The only addition is `breadcrumb://auth-callback` under Authentication → URL Configuration → Redirect URLs in each project (owner adding it, 2026-12-02).
- **White pages:** screen and header backgrounds are white, like the boards. Paper and sand stay for pills, chips and quiet fills.

## 2026-12-02 — Make: search only, no + pins on the map

Status: owner decision after trying it ("an excessive amount of plus").

- Make's map shows only the stops you've added (numbered). Places are added by searching; before you type, the search list suggests Apple's places near the middle of the map. This replaces the board's + pins (see "Make a trail starts from the map").

## 2026-12-02 — No bouncing; Apple Maps-style search; creators add photos to their trails

Status: owner requests after trying Make in the simulator.

- **Motion:** no springs anywhere. Presses, switches, list moves and sheets use short eased timings (`motion.settle`, the board's `cubic-bezier(0.2, 0.8, 0.2, 1)`), so nothing overshoots.
- **Search:** Make's place search uses Apple's autocomplete (MKLocalSearchCompleter in modules/apple-directions) for many suggestions as you type, then looks up the tapped one. Only the typed text and the map area go to Apple. Older builds fall back to one-shot search.
- **Creator photos:** a trail's creator can add photos to their own trail at its stops, even a draft they haven't saved or started. New migration `let_creators_add_photos_to_their_trails` widens the two insert policies (storage `photos` bucket and `quest_photos`) by "or you made this trail", with pgTAP coverage; the API's pre-check matches. In Make, each stop has up to 4 photos (shrunk to clean JPEGs on the phone), uploaded right after saving. The migration has to be applied to staging, then production, by the database owner through the usual review.

## 2026-12-03 — Find friends from your contacts

Status: owner request ("ask to access contacts to see other friends on Breadcrumb"); built to standard practice (owner's privacy rule).

- **How:** Find your friends explains itself, then asks iOS for contacts access. The app reads only email addresses, hashes each one on the phone (SHA-256 of the trimmed, lower-case address) and sends only the hashes (POST /v1/me/contact-matches, at most 1000 a call). `public.match_contacts` returns members whose email matches. Names, phone numbers and addresses never leave the phone, and nothing from the contacts is stored on the server.
- **Matching by email, not phone:** sign-in doesn't collect phone numbers (owner, 2026-12-02), so email is what members and contacts share.
- **Findable by default, with an opt-out:** `profiles.findable_by_contacts` (on by default), switched in Settings → "Let friends find me from their contacts". Blocked people never find each other; you never find yourself.
- **Known limits:** a hash of a guessable email can confirm that address is a member (true of every contact-matching feature); the call needs sign-in and is capped at 1000 hashes. Rate limits come with M24. The privacy policy should mention contact matching before launch.

## 2026-12-04 — Trail thumbnails, photo order, and stop photos that survive edits

Status: owner requests after trying Make; one bug found on the way.

- **Thumbnail:** a trail's creator picks its thumbnail (`sidequests.cover_photo_id`, a photo of that trail; deleting the photo clears it). The photo list (GET /v1/trails/:id/photos) returns it first, so every screen that shows "the first photo" (feed cards, trail page, map pins) shows it without other changes. PUT /v1/trails/:id/cover.
- **Order:** uploaders order their own photos (`quest_photos.position`; PUT /v1/trails/:id/photo-order). The list is: thumbnail, then chosen positions, then newest. Signed-in users' table-wide update rights on quest_photos (from the default grants) are narrowed to `position`, so the new own-photo update policy can't change anything else.
- **Bug fixed:** save_trail() replaces a trail's stops, and photos' stop link is "on delete set null", so editing a trail detached every stop photo (everyone's). Instead of changing save_trail(), two triggers remember a photo's place (name and position) when its stop is deleted and re-link it when the same place is inserted on that trail. Kept stops keep their photos, even when reordered.
- **Make:** editing loads your photos at each stop; add several at once from the library; Remove, First at this stop, Use as thumbnail. Saving deletes removed photos, uploads new ones, saves the order and sets the thumbnail.

## 2026-12-04 — Explore becomes a home of sections (Explore K3 design)

Status: owner request ("implement this design layout"; generic icons for now).

- **What:** Explore's Discover / Following tabs and card feed are replaced by a sideways row of icon tiles and sections. For you: Popular around you (2×2), From people you follow, "Can't decide? Let us pick", Quick ones under 2 hours. Other tiles show every trail that fits, two across; Following shows the friends feed. Search and filters show matching trails, two across. The header and map pill stay.
- **Real data only, so a few substitutions:** the design's Date, Visitors and Solo tiles need a "good for" tag on trails that doesn't exist, so the tiles are Tonight (a stop open late), Quick (≤ 2 hr), Cheap (≤ $15), Outdoors, Food, Arts and Following. "12 min away" is shown as real distance ("0.8 mi away") only when location is already allowed (Explore never asks); otherwise the neighborhood. The avatar stack is the creator (who did a trail isn't public). "Maya's #1" is "Maya's trail" (we don't know anyone's #1). "Popular" means most rated, then best rated.
- **Follow-up if wanted:** a "good for" choice in Make (date, visitors, solo…) would bring back those tiles.

## 2026-12-23 — The landing page is the owner's breadcrumb-site.html, used as it is

Status: owner decision ("we've consolidated a lot, so just stick with the breadcrumb-site.html and we'll update the app after").

- **What:** the website's landing page is the owner's single-file breadcrumb-site.html (v15), served unchanged as `/landing.html` from apps/web/public. Signed-out visitors at `/` are sent there; signed-in web users keep Explore at `/` until M23. The React landing (features/landing, from docs/mockups/breadcrumb-landing) is removed.
- **Why a static file:** it is a finished, self-contained page (embedded fonts and photos, its own script and styles); rebuilding it in React would only add drift from the design.
- **Known gaps, on purpose:** the page uses its own colours rather than theme tokens, says "posts" where the app says "trails", and shows things the app doesn't have yet (lists, building a day around a place, describing a plan). The app is updated to match afterwards. Its people and itineraries are labelled sample content made from real Boston places. Link previews for `/` still come from /api/og (bots are rewritten there in vercel.json).

## 2026-12-23 — The App boards: Home first, real data only

Status: owner request ("implement this design", the canvas's App page). One board per PR, Home first.

- **Type:** the boards set headlines in Familjen Grotesk (SIL Open Font License, `@expo-google-fonts/familjen-grotesk`, the same face as the landing page) and body text in the system font. They are `display` and `system` in theme/tokens.ts. Screens move over as their board is built; the others keep Inter until then.
- **Home has no map or filters,** as on the board. The map and filter sheet code stays for the boards that use them (Search, Itinerary with map).
- **What Home shows without data we don't have yet:**
  - **"Would do it again":** the board's "Sam and Gio did this. Both would do it again." becomes "Sam and Gio did this." (people you follow who finished it). The verdict, and the grey crumb that means "Good", need the board's new one-question rating, which replaces today's four scores and is a schema change for the Rate board.
  - **Lists:** "on your Boston list" becomes "on your saved trail …", since lists don't exist.
  - **Locals' ratings:** "18 of 21 would do it again" is left out for the same reason.
  - **Context:** "with her mom" has no field, so the day line is only the day.
  - **Cities:** the city picker is left out (Boston only), so "Boston" has no chevron.
  - **Search:** Search opens a box under the header that narrows the feed until the Search board is built.
- **The trail page (board "Itinerary and ratings") has no Start trail.**
  - **Getting there:** you go with Open in Maps, which gives Apple or Google walking directions through every stop in order.
  - **Finishing:** "I did this" marks the trail finished (starting it first if needed) and opens Rate, because ratings still need a finished trail.
  - **Removed:** the live run (timer, check-offs, LiveBar, TrailFinished) and the old ratings block are gone.
  - **Kept, though not on the board:**
    - a More button to report the trail, and a long press to report a review (App Store guideline 1.2);
    - Edit on your own trail.
  - **Stop notes:** a stop shows its creator note (`notes`, else its description or planned activity).
  - **"6 of 7 would do it again":** shown as "7 people did this" (people who rated it, which needs a finish).

## 2026-12-24 — Search: plans are filters on real data

Status: owner request ("do search"), App board "Search".

- **Plans are filters, not guesses.** The board's plans are matched to hand-written reasons, so each plan here is a filter on what trails record, and its "why" line is built from the same fields:
  - "Rainy day, mostly indoors": arts and culture, food and drink, or shopping.
  - "Only have a couple of hours": 2 hours or less.
  - "Just need to get outside": outdoors.
  - "Something cheap": $15 or less.
- **Two of the board's plans are left out.** "Parents in town" and "A date by the water" need tags or locations we don't record.
- **"People posting in Boston"** are people you don't follow, by how many days they posted. Their line is the neighborhood they post in most.
- **Typing** matches stops, the trail name, its neighborhood and the person's name.

## 2026-12-24 — Rate a trail by "would you do it again"

Status: owner decision ("it should be would do it again not rate out of 5"), App board "Rate". Migration `20261224010000_rate_trails_would_do_it_again.sql`, applied by the database owner.

- **One question, three answers:** "I'd do it again" (three orange crumbs), "Good" (two) and "Not for me" (one), stored as `sidequest_ratings.verdict` (`again`, `good`, `not_for_me`). The four 1–5 scores stop in the app.
- **Additive, so nothing breaks in between:**
  - The scores become nullable. A rating has an answer, all four scores, or both; it never has a partial set of scores.
  - The website keeps its star form until it's retired. The API's rating body takes an answer (the app) or the four scores (the website). Rating again replaces whichever the old rating had, so old stars don't linger in the averages.
  - The website shows only reviews that have scores, and treats an app rating as none.
- **Older ratings keep their scores and get no answer.** We don't guess one from the stars. A trail rated only the old way still shows "★ 4.5" until someone answers.
- **What trails show:**
  - "6 of 7 would do it again", "Both would do it again", "All 4 would do it again" or "1 person would do it again", from everyone who answered (`sidequest_rating_stats.verdict_count`, `again_count`).
  - Nothing extra when nobody said they'd do it again; "N people did this" carries it.
  - Home posts keep "Sam and Gio did this." (the people you follow) and add the trail's line. Answers aren't broken down per person you follow.
  - The crumb mark beside it is three orange crumbs when most would do it again, two when some would, one when none would.
  - Reviews on the trail page show each person's answer.
- **The board's confirmation says "It's in Saved, under Done."**, not "on your profile, under Done", because Done is a tab of Saved in the app. Its button is "See it in Saved".
- **Left out for now:** the board's "Where you went" (mark stops skipped) and "Your photos". Skipped stops need a new table; rating photos need a decision on who may add photos to someone else's trail. Delete my rating stays (not on the board) so you can take a rating back.
- **Order on staging and production:** apply the migration, then deploy the API, then ship the app. The API must not go first: it selects `sidequest_ratings.verdict` for trail pages and ratings, which fails until the column exists.

## 2026-12-24 — Home: the earlier Explore sections, with picture-first cards; say "itinerary"

Status: owner decisions. The owner compared the board's Home list with the earlier Explore and preferred the earlier sections: you scroll down the page, and sideways along a row to see more itineraries. The owner also dislikes titles, wants the pictures to be what you see, and wants to see when a place you're interested in is part of an itinerary.

- **Sections:**
  - the tiles row (For you, Tonight, Quick, Cheap, Outdoors, Food, Arts, Following);
  - Popular around you (two to a row);
  - From people you follow (a sideways row, See all past 10);
  - Can't decide? Let us pick;
  - Quick ones, under 2 hours (a sideways row).
  - Other tiles show everything that fits, two to a row. Following shows what people you follow posted.
- **Cards** are picture-first, with the stops instead of a title:
  - the picture is the cover, else the creator's photo, else anyone's, else the route map;
  - then who · day (followed posts) or time · distance;
  - then "Tatte → Public Garden +2 more";
  - a stop on an itinerary you saved is orange and always shown, with "On your saved itinerary …" under it;
  - then "did this" or "would do it again".
- **Dropped from the board's Home:** "You're caught up" and "From locals you might like". Popular covers the second.
- **Header:** just the "breadcrumb" wordmark (Inter extrabold, as before), and Search. As soon as the page scrolls (16 pt), the wordmark gives way to where you are (orange arrow and your city, or Boston) and the tiles come back as a row of tabs under it, in one quick 140 ms swap. The owner found waiting until the tiles were gone too slow. Picking a tab there brings its section up just below. The city and the tabs always appear together, so the bar is never just "Boston".
- **Location:** tapping the city opens a picker with Current location or Boston (where every itinerary is for now). Current location asks for location while the app is open, and the city name comes from the phone's own geocoder. As before, the position stays on the phone and is never stored or sent to our API. It changes what "Popular around you" ranks by. Home starts from your location only if it's already allowed; it never asks on its own.
- **Map:** the dark Map pill is back, 8 pt above the tab bar. It slides up the map (ExploreMap), which you drag down to close. Filters apply to the map only, because the Home header has no Filters button.
- **Removed:** the board's "Boston · N new from people you follow this week" line.
- **Vocabulary:** user-facing copy says "itinerary", not "trail". Code, routes (/trail/:id) and database names stay as they are (AGENTS.md: no renames for aesthetics). New copy follows this now; the rest of the app's copy is fixed in its own pass.

## 2026-12-24 — The trail page keeps its route layout; Open in Maps replaces Start trail

Status: owner decision, after comparing the Itinerary board page (#204) with the earlier trail page: "the screenshots are more intuitive; the only things we don't need are the title and Start trail, when we can just open it in Maps."

- **Back from the earlier page:**
  - the creator with Follow, and the cost · time · stops · walk row;
  - The route: a map with stops numbered 1…N, then each stop with its crumbs, photos and the leg to the next stop with its mode (walk, bike, bus, T, ferry, drive);
  - Ratings.
- **Same layout on every trail (owner, same day):** there's no photo or map header. The creator's photos are a row right after the creator, and the route map always sits in The route.
- **Gone:**
  - the photo or map header;
  - the title, both on the page and in the top bar;
  - Start trail and the live run (timer, check-offs), which stay removed as in #204.
- **Open in Maps** respects how the creator said to get to each stop instead of assuming walking (lib/mapsLinks.ts). Apple Maps or Google Maps, then:
  - "The whole trail, in order" as one route, only when every leg uses the same mode and it isn't transit: neither app takes several stops for transit directions;
  - each stop on its own, from the stop before it with that leg's mode (the first from where you are).
- **Ratings** use "would do it again": "6 of 7", with a bar per answer counted from the reviews. Each review shows its answer, and older ratings keep their stars. "I did this" (finish, then Rate) lives in Ratings.
- **The top line** is "6 of 7 would do it again · Category · Neighborhood". When you came from Home or Search, a line under it says which stop is also on a trail you saved.
- **ItineraryPage (the board version) is removed.** This supersedes the "Itinerary and ratings" notes in 2026-12-23.

## 2026-12-28 — Itinerary page follows the canvas board "Itinerary with map", with photos

Status: owner decision, after trying a plainer map-and-list version the same day: "lets just do it like the right, but incorporate pictures." Replaces the 2026-12-24 layout ("The trail page keeps its route layout"); its Open in Maps rules stay.

- **Map to the top of the screen**, muted Apple Maps: each stop is a numbered dot with its name, and Apple's real routes (never straight lines). It's still, so dragging scrolls the page; tapping opens a full-screen map you can move. Back, Share and More (Edit on your own) float over it, with no divider line; past the map they get a plain white backing.
- **Header:** the creator's photo, username and Follow in one row (owner), then a generated sentence, "Maya spent half a day around Back Bay" (`outingSentence`). The board lists every stop there; the owner doesn't want the stops as the title, and nobody should have to name an itinerary. Then "2 of 3 would do it again".
- **Three facts, always the same, in one small grey line** at the right, across from the day at the left (owner: useful, not the main thing): total time, cost per person, and getting around (the distance when every leg is routed, else the ways you travel). A dash when the creator didn't say.
- **Stops:** name, street, how you get there from the last stop (kept from the earlier page: not everyone walks), and any note. Each has one small square photo at the right, the creator's first, with a count (owner: a row underneath made stops too tall). Tapping opens them large, to swipe through, delete or report. Add photo is on the square for the creator and anyone who saved, started or finished it (the API's rule).
- **"3 people did this":** each person's answer, crumbs, note and the photos they took, then I did this. The bar per answer is gone.
- **Bottom bar:** Open in Maps (orange) and Save.
- **Make asks for less (owner, same day: titles, descriptions and things to do or see add friction).** Making an itinerary is places, photos, category (guessed) and who can see it:
  - no name field: the generated heading is saved as its name, so Saved, You, the map and Search match the page, and it updates when the stops change;
  - no description or to-do fields. Itineraries that already have a typed name, a description or to-dos keep them, on the page and when edited, and their old description and to-do fields still show so they can be cleared;
  - "Add details" is now "More options": cost, how you get to each stop, photos.

## 2026-12-28 — Remixing in the app

Status: owner request: "we need to add remixing itineraries in the app". The database, API and website already had it (`sidequests.remixed_from`, task G8), so this only adds the app's side: no migration, no API change.

- **Remix it** is a row under the stops of someone else's published itinerary. It opens Make with their stops, in order. Signed out, it opens Log in.
- **Copied:** the places, how you get between them, the first note at each stop, and the category. **Not copied:** their photos, description, older extra to-dos, name, cost, community or who can see it: a remix starts with your default audience from Settings, like any new itinerary. The heading and cost follow the stops you keep.
- **Credit:** Make says "Remixing @jules's itinerary. They'll be credited." The posted itinerary shows "Remixed from @jules's itinerary" under its heading and opens the original. If you can't see the original, the API leaves the credit out.
- The credit can't be changed later (the database refuses). A remix can be saved as a draft.

## 2026-12-28 — Make is a list with a map (canvas board "Add an itinerary")

Status: owner decision: "maybe it can look more like this with a map somewhere to see how the whole thing looks and to see if things are in the best order or far away from each other." Replaces the full-screen map with a search bar and sheet, and the separate finish step.

- **From the board:** Cancel and an orange Post, the heading, numbered stops with Add note, "After Public Garden" with places to add, and Search places.
- **The heading is still generated**; nobody types it. Notes are back, but only as an optional line per stop, as on the board. They use the existing `crumb` field.
- **Added, the map:** it stays above the list while you scroll, with numbered stops and Apple's real routes, and redraws when stops are added, removed or reordered. Numbers only, since the list names the stops; tap for a full screen with names.
- **Added, distances:** each stop says how far it is from the one before. A walk of 25 minutes or more is orange.
- **Added, a shorter order:** offered when straight-line distances say it saves at least a fifth and a quarter mile, keeping the first stop first. Only when every leg is walked or biked and every stop has a pin. Those distances are never shown; Undo puts the order back.
- **Why a place is suggested is always true:** "Maya went here next" (the next stop on a real itinerary with your last stop), "On an itinerary you saved", or its kind and distance from Apple. Suggestions use the last stop's position, never the person's.
- **Roomier (owner, same day: "a little cramped").** Each row is the name, one line (distance, then the note or Add note), the first photo if there is one, and the drag handle; adding photos moved into the stop's sheet. Suggestions scroll after the last stop, so only Search places stays at the bottom. The version before this is the git tag `explore-v1`.
- **Post publishes directly.** Who can see it, category (guessed) and cost are behind the visibility label; Post opens them only when no category could be guessed. Leaving offers Save draft.

## 2026-12-28 — Saved has itineraries and single places

Status: owner request: "update the saved section with saved itineraries, and individual places as well as tabs."

- **Follows the canvas board "Saved"** (owner, same day: "more uniform with the rest of the app"): the title, Itineraries · Places tabs, and itineraries written like Home's days, "Jules went to Rowes Wharf, the Harborwalk, then the ICA", with the day you saved it. Stops that are in your Places are orange.
- **Done and Made moved to You**, in its Itineraries tab (was Trails): Drafts, Made, Done. The board leaves them out and nothing else listed drafts or what you did. Make and Rate now say "See it on your profile" and open that tab.
- **Gone from Saved:** search, the Continue section (one you've started is in the list, marked Started, without a bookmark because unsaving would end it), thumbnails, ratings and titles.
- **API:** GET /v1/me/saved-trails also sends every stop, the creator's id, name and photo, and whether it's the team's own (additive). With an older API the stops between the first and last are counted, not named.
- **Saving a place:** the bookmark beside a stop's name on an itinerary, or Add a place in the Places tab (Apple's search, or your own place without a pin). The itinerary's own Save is unchanged.
- **A saved place** opens to a map, its address, Apple Maps / Google Maps, and real itineraries that go there.
- **Places is a list only** (owner, same day): a map of just your saved places was tried and taken out for now.
- **Which itineraries go to a saved place** shows under its name ("On Jules’s itinerary", "On 3 itineraries") and is listed when you open it. Matched on the phone against the feed by name and distance, so it only covers published itineraries you're allowed to see.
- **Each saved itinerary** also says its neighborhood and length, and the team's own show the Breadcrumb logo.
- **Make** suggests your saved places first when nothing is added yet, then those within a mile and a half of your last stop, as "You saved this".
- **Data:** new table `saved_places` (additive), private to its owner by RLS, removed with the account. It copies the place's details because stops are replaced whenever their itinerary is saved. It never stores where you are. The same name at the same spot can't be saved twice.
- **Not included:** named lists ("Date ideas", "Boston list"), and Home or Search highlighting itineraries that include a place you saved.

## 2026-12-28 — You: Photos, Made, Done and Badges

Status: owner request: the icon row takes too much space, crumbs should be photos, and made and done should be apart. The owner agreed to four tabs.

- **Tabs:** Photos · Made · Done · Badges, with how many there are beside the first three. They replace the icon tiles below and the shared Itineraries tab.
- **Drafts** stay at the top of Made and aren't in its number. **Neighborhoods** moved to the top of Badges, with their names.
- **Share** is only the Share profile button; the bar keeps Settings.
- **Words:** your photos are "photos", not "crumbs", and badges say "itinerary". The three-crumb "would do it again" answer keeps its crumbs.
- **Later:** Made and Done rows still show generated titles, because the API sends no stops for them.

## 2026-12-28 — Settings follows the board

Status: owner request: the board's style, close friends moved here from You, "add whatever settings apps like this need".

- **Rows:** Your itineraries (who can see new ones, open stops in), Friends (close friends, find friends from contacts), Privacy (private account, let friends find me, blocked people, the phone's permissions), Account (edit profile, email, change password, Google), About (privacy policy, terms, version), Log out, Delete account.
- **Who can see new ones** is what Make starts with; it doesn't change itineraries already posted. It offers Everyone, Friends and Close friends. The board's "Followers" isn't an audience the database has.
- **Kept on the phone:** that choice and the maps app, per account (lib/preferences). They don't follow you to another phone.
- **Change password** asks for the current one first, and only shows for accounts that log in with email.
- **Left out:** "Tell me when", because the app has no notifications to turn on or off; and Help, until there's a support address.

## 2026-12-28 — One typeface: Inter

Status: owner decision: "the font needs to be uniform throughout the app so use this font" (a screenshot of Inter on You). Supersedes the type in 2026-12-23 (Familjen Grotesk headlines over the system font).

- **Everything the app draws is Inter**, as the style guide says. Headings are Inter bold, slightly tightened and about 8% smaller than before because Inter runs wider; `display` in theme/tokens.ts is the one place to change them. The wordmark and the welcome keep extrabold. Text Apple draws, such as map labels and system alerts, keeps Apple's font.
- The `system` token is gone and Familjen Grotesk is no longer loaded. Its package stays installed until the owner is settled on this; the website is unchanged.
- **You:** followers and following sit under your name; made, done, neighborhoods and crumbs are icons like Home's tiles, each opening its tab. They replace the inline counts and the separate strip of numbers. (The icons were replaced the same day by numbers in the tabs, above.)

## 2026-12-28 — The landing page gets its own look (landing v2)

Status: owner request after research on why it still looked generic. Changes the look, order and copy of the entry below; the version before it is git tag `landing-v1` (commit c90bc08).

- **Signature:** the logo's three crumbs. They hold the photos in the hero, on the sideways post and in the last section, and mark the current step. Stops on the map use the app's numbered circles instead (owner, 2026-12-29).
- **Font:** headlines in Nunito ExtraBold (OFL, cut down to Latin), on the website only; the app and all other text stay in Inter. The owner picked it from 34 options after dropping Bagel Fat One ("i really dislike this font").
- **People:** the owner chose stock photos for now. Three are from Burst (free for commercial use) and one from StockSnap (CC0). The footer says they aren't Breadcrumb users. Never caption them as customers or put them at a real place; replace them with real photos when there are some.
- **Photo cards** (owner, same day: "cards that overlap like the onboarding one"): nine real Boston places before the map, fanned like the app's welcome screen with the middle card in front. An ordinary sideways scroller (trackpad, touch, keyboard, arrows, mouse drag) that never takes over the page scroll. Photos are from Wikimedia Commons, credited in the footer; whose itinerary they are on is sample content, like the rest of the page.
- **From one place to a day** (owner: "build around your saved places"): the cards are now saved places ("Start with one place"), and the map after them ("End up with a whole day") opens on four saved pins, shows that Jamaica Pond is on your roommate's itinerary, then connects and rides that itinerary. This is what Saved → Places does in the app ("On your roommate's itinerary"). The page doesn't claim the app builds a new day from your pins, because it can't. A question about saving places in Maps replaces the one about which maps app opens.
- **Email list** (owner: "so i can get emails and people can share"): replaces the "where did you go" writer. The form posts to /api/waitlist (Vercel edge function), which calls `join_waitlist()`; addresses are in `private.app_waitlist`, readable only in the Supabase dashboard. The page and /privacy promise one email when the app is out, then deletion. New and repeat sign-ups get the same answer. Nothing sends that email yet.
- **Sharing:** type a friend's name and send a link whose headline reads "Go where Sam went." The name is after the # in the link, so it never reaches our servers; only letters, spaces and a few marks are shown, 16 at most.
- **Section headings** are Nunito Black (owner: "should be bolder"); the hero headline stays ExtraBold.
- **Shorter:** about 16 screens instead of 22 on a laptop. All four scroll animations stay on larger screens. On phones the sideways post is stacked, because NN/g's testing found scroll takeovers and sideways scrolling worse there.
- **Order:** How it works now comes straight after the hero and starts on the Home screen.
- **Copy:** more like a person talking ("Steal their Saturday", "Fair questions"). Claims about the app are unchanged.

## 2026-12-29 — More test people, with days Bostonians recommend (staging only)

Status: owner request: "inject more people and itineraries in breadcrumb … research about what people say to do around boston".

- **What:** the staging seed goes from 7 to 39 people and from 7 to 78 days: food, sports, families, outdoors, art and history, nights out, dates, and shops and books, across 43 areas.
- **Real places, made-up people:** days follow what residents say they do (Boston.com's "Perfect Day" series, WBUR field guides, BU Today, local listings). The people, ratings and reviews are invented. No real person's name or words are used.
- **Open in 2026:** businesses were checked against 2026 sources and closed ones left out. A few could not be fully confirmed; places close, so check again before using this list for anything public.
- **Pins:** OpenStreetMap (ODbL); mismatches between name and address were settled by hand. **Photos:** Wikimedia Commons, credited in the caption. A stop with no real photo of the place has none.
- **Never in production:** invented people and reviews would mislead users. Alternative for launch, not decided: the same days posted by a labelled Breadcrumb team account, without invented reviews.

## 2026-12-28 — Landing page: the saved cards become the map, then a remix

Status: owner request: "add remixing itineraries in the app and also the landing page … there's kind of a disconnect between the saved places and itinerary (end up with a whole day)". Changes "Start with one place" and "End up with a whole day" in the entry below.

- **One story:** scrolling on from the cards, the four that are on the map shrink onto their pins with the same photos, and the others fade. Jamaica Pond's photo stays on its pin while your roommate's itinerary appears around it.
- **Remix:** after the whole day, the heading becomes "Then make it yours" and the last stop is swapped for the Boston Public Library, one of the places you saved. The ride ends at Copley, on the same OpenStreetMap track, so no line is made up. No new time or cost is claimed.
- **Release order:** the page now describes remixing, which the app gets in feat/remix-itineraries. Merge that first, or together with this.
- **Reduced motion:** nothing flies or pins; the finished day is on the map and the remix is written beside it.

## 2026-12-28 — The landing page shows the real app

Status: owner request: "update the landing page with actual visuals of the app … this shouldnt be a walking first app. i dont want specific names". Supersedes 2026-12-23 "The landing page is the owner's breadcrumb-site.html, used as it is".

- **What:** apps/web/public/landing.html is rewritten (v16). Still one static page at `/landing.html`, same redirect from `/`, same `window.BREADCRUMB_APP_STORE_URL` setting. Its images and fonts are now files in apps/web/public/landing/ instead of being embedded.
- **Headline:** "Go where your friends went.", with the word after "your" rotating (roommate, sister, best friend, coworkers, cousin, neighbor). With reduced motion it stays "friends", which is also what screen readers get.
- **Real screens:** every phone is a screenshot of the iOS app with sample itineraries from made-up accounts named by relationship ("Your roommate"), not by name. Retake a screenshot when its screen changes.
- **Scroll animations kept** (owner, same day: "i really like all 4 scrolling animations from the original"): one post read sideways; the pinned phone, where the itinerary now really scrolls and the Open in Maps sheet slides up; the post drawn on a map; and friends' posts clearing to the one that matches.
- **Any way of getting around:** the map follows a bike ride, then the Green Line, instead of a walk. Streets, parks, water, bike route and track are OpenStreetMap data (ODbL, credited on the map) in landing/map.json.
- **The clearing wall is a search for a place**, which the app has, instead of describing a plan, which it doesn't.
- **Removed because the app can't do them:** building a day around a place, and a list that reorders posts.
- **Look** (owner, same day: "it still looks very vibecoded"): white throughout, Inter at one heading size and weight, words in the left column, plain screenshots without a drawn phone around them. Orange is only for places people went, the main button and the last section. Headings say what the section is instead of being slogans. The photo tiles, saved-places section, question accordion, tinted bands and flying crumbs are gone. The nav fills the top of the page, then shrinks to a fully rounded pill on scroll.
- **Photos:** Wikimedia Commons, credited with their licences in the footer. Food photos weren't taken at the places shown, and the footer says so.
