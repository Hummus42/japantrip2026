# Our Winter Escape

A private travel journal and planner for two: daily itinerary, bookings, shopping, budget, maps and checklists. It works offline and syncs between phones.

**This repository contains no trip data.** The code is public. The itinerary, hotels and booking references live in a database that only listed travelers can read.

## How it fits together

| Part | What it does | Who can see it |
| --- | --- | --- |
| This repository and GitHub Pages | App code, photos and a sign-in page | Anyone |
| Supabase (database and sign-in) | The trip itself | Signed-in travelers on the list |
| `private/` on your computer | The original trip file | Only you. Git ignores it |

GitHub Pages cannot restrict visitors on a personal account, so a visitor can load the sign-in page. They cannot load the trip: the database checks every request with row-level security (`supabase/schema.sql`), not the browser. The photo files are public too, so a determined visitor could guess which sights are on the list, but not dates, hotels or bookings.

The stack is React, TypeScript, Tailwind CSS and Vite, with Leaflet and MapLibre for the map. The map comes from OpenFreeMap, which needs no key, with labels set to English in `src/lib/english-map.ts`.

## Run it

```bash
npm install
npm run dev
```

With no `.env` file the app runs in **device-only mode**: it asks for a trip file and saves changes in that browser only. Try it with `src/data/sample-trip.json`. For shared mode, copy `.env.example` to `.env` and fill it in.

## Set up private access (about 15 minutes, free)

1. Create a project at [supabase.com](https://supabase.com). The free plan is enough. Free projects pause after about a week with no use; you can resume one from the dashboard.
2. In **SQL Editor**, run all of `supabase/schema.sql`, then `supabase/photos.sql`.
3. In **Authentication**, turn off new user sign-ups.
4. In **Authentication > Users**, add one user per traveler with a long, unique password, and mark the email as confirmed.
5. In **SQL Editor**, paste `supabase/add-travelers.sql`, change the two addresses there, and run it. Do not commit the changed file.
6. In the project's API settings, copy the project URL and the **publishable** (or `anon`) key. Never use the `service_role` or secret key in this app.

## Deploy to GitHub Pages

Pages is free for public repositories. The workflow never runs by itself.

1. The project URL and publishable key are at the top of `.github/workflows/deploy.yml`. Change them if you use another Supabase project.
2. **Settings > Pages**: set the source to **GitHub Actions**.
3. **Actions > Deploy to GitHub Pages > Run workflow**. It stops if sign-in is not configured.
4. Open the site, sign in, and choose your trip file. That loads it for everyone.
5. On each iPhone, open the site in Safari, then **Share > Add to Home Screen**. Open it once with a connection so the offline copy is saved.

Check it yourself: open the site in a private window. You should see only the sign-in form.

## Change the trip

Use the app. Every stop, booking, item, cost, checklist and note can be edited there, and removals can be undone. **More > Backup and settings** exports or imports everything as one JSON file.

To edit in bulk, change the JSON file and import it again. Importing replaces the whole trip for everyone. The file has one list per collection (`days`, `activities`, `reservations`, `shopping`, `expenses`, `places`, `checks`, `food`, `notes`, `settings`), and `src/lib/types.ts` describes each field. `src/data/sample-trip.json` is a small example.

- Times are 24-hour and local. `tz` is `JST` or `ET`.
- An activity's `resId` links it to a reservation, so its booking status is stored once.
- Lunches and dinners suggest saved restaurants within about 1.6 km (`src/lib/nearby.ts`). A restaurant needs `lat` and `lng` for this.
- An unknown price is `null`, never a guess.
- `ET` is fixed at UTC-5, which is right for winter dates only.

## Trip photos

Run `supabase/photos.sql` once. It creates a private storage bucket that only listed travelers can open. Photos are shrunk on the phone to at most 2048 px, which also removes their location data, and uploaded with a small preview. Anything added without a connection waits on the phone and uploads later. The JSON backup holds captions but not the pictures. Supabase's free plan includes 1 GB of storage, roughly 1,500 photos.

## Sync, and its limits

Each item is saved separately, so two people can edit different things at once. If both edit the *same* item, the last save wins. Edits made offline wait on the phone and are sent when it reconnects. Signing out deletes the offline copy.

Map tiles need a connection. Without one, pins still show over an outline of Japan.

## Tests

```bash
npm test
npm run e2e
npm run privacy-check
```

`npm test` includes the database rules, run on a real Postgres engine. `npm run e2e` drives the app at iPhone and desktop sizes. Run `npm run privacy-check` after a build and before each push: it compares your private file with everything git would publish.

## One-file copy

`npm run build:standalone` writes `dist-standalone/index.html`, a single file **with the private trip inside it**. It is for your own devices. Never upload it anywhere public.

## Hidden extra

Forty Pokémon are hidden around the app. Who hides where is in `src/lib/hidden.ts`. Sprites load from PokéAPI and are not stored here. Pokémon is © Nintendo, Creatures and GAME FREAK.

### Pokémon battle

Every Pokémon from generations 1 to 4, on two phones or by passing one back and forth. Battles run on Pokémon Showdown's simulator (`@pkmn/sim`, MIT) with generation 4 rules at level 100. Finding a hidden Pokémon unlocks its shiny.

- `src/lib/battle.ts` runs a match. Each phone saves only its own choices, and both work out the same match from them, so a move made without signal can arrive later. Raise `BATTLE_VERSION` in `src/lib/games.ts` whenever the rules or the simulator change.
- The gym challenge is in `src/components/Gyms.tsx`: rosters in `src/lib/leagues.ts`, the computer's choices in `src/lib/rival.ts`, and progress in `src/lib/quest.ts`, where every win is its own row so offline wins always add up. Trainer art loads from Smogon's sprite collection and badges from PokéAPI.
- Smogon's sets are copyrighted by Smogon and its contributors, so they are not stored here. `src/data/battle-index.json` only points to them, and phones read them from the public [pkmn/smogon](https://github.com/pkmn/smogon) collection at a fixed version. `node scripts/make-battle-index.mjs <commit>` rebuilds it, along with the few sets made for this game.

## Credits

Photos are from Wikimedia Commons under their own licenses. Authors, licenses and links are in `src/data/photos.json` and in the app under **Backup and settings**. Map: OpenFreeMap, © OpenMapTiles, data from OpenStreetMap. The Japan outline is from Natural Earth (public domain).
