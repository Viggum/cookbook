# Reseptikirja

A shared recipe book for two people, built as a Progressive Web App for the iPhone home screen. Both users add, edit and search the same recipes, and a recipe saved by one appears for the other straight away. It is a static front end on GitHub Pages with Supabase for sign-in, the database and photo storage, and it costs nothing to run.

> **A personal project.** Reseptikirja was built for my own household's daily use, and the live instance at <https://viggum.github.io/cookbook/> only admits its own members. The source is public, so you can run your own copy against your own free Supabase project: see [Running your own instance](#running-your-own-instance). The user interface is in Finnish.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/home.png" width="240" alt="Home view: favourites, recently viewed and newest recipes" /></td>
    <td align="center"><img src="docs/screenshots/recipes.png" width="240" alt="Recipe grid with search field and category chips" /></td>
    <td align="center"><img src="docs/screenshots/recipe-scaled.png" width="240" alt="Recipe scaled from 8 to 12 servings" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Home: favourites, recently viewed, newest</sub></td>
    <td align="center"><sub>All recipes with search and categories</sub></td>
    <td align="center"><sub>Scaled from 8 to 12 servings</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/filter.png" width="240" alt="Filter sheet: sort order and tag counts that follow the search" /></td>
    <td align="center"><img src="docs/screenshots/edit.png" width="240" alt="Edit form with the parsed amount shown on each ingredient line" /></td>
    <td align="center"><img src="docs/screenshots/recipes-dark.png" width="240" alt="Recipe grid in dark mode" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Tag filter whose counts follow the search</sub></td>
    <td align="center"><sub>Editing, with the parsed amount on each line</sub></td>
    <td align="center"><sub>Dark mode</sub></td>
  </tr>
</table>

<sub>The screenshots show the real app with made-up demo recipes. The repository holds no real recipes or personal data.</sub>

## Features

- **Recipes** with title, servings, total time, category, grouped ingredients, numbered steps, tags, source and a photo.
- **Ingredient parsing.** Each line is typed as plain text ("1 1/2 dl sokeria"), and the app recognises the amount, unit and ingredient. The original line is always stored unchanged.
- **Serving scaling.** Amounts are recalculated for any number of servings and rounded to values that make sense in a kitchen (¾ tl, 1½ dl, 190 g).
- **Search and filtering.** Search as you type across titles, ingredients, instructions, tags and sources. Recipes can be narrowed by category and tag, with tag counts that follow the current search, and sorted newest first or A–Ö. A tag can be removed from every recipe at once.
- **Safe shared editing.** If the other person saved the same recipe in the meantime, the app asks before overwriting their changes. An unfinished form survives iOS closing the app.
- **Photos** from the camera or the photo library, compressed on the phone into two sizes and cached on the device.
- **Personal favourites**, recently viewed recipes and the newest additions on the home view. Favourites are per user and private.
- **Made for the kitchen.** The screen stays on while a recipe is open, text and touch targets are large, and the theme can be light, dark or follow the system.
- **Backup and restore.** All recipes and photos go into one ZIP file (JSON and JPEG), and the whole collection can be restored from it.

## Architecture

```text
 iPhone home screen (PWA)                       Supabase (free tier, EU)
 ┌────────────────────────────┐    HTTPS     ┌──────────────────────────────┐
 │ TypeScript, no framework   │ ───────────▶ │ Auth: email + password       │
 │ all recipes held in memory │              │ Postgres with row-level      │
 │ search, filter, scale here │              │   security on every table    │
 │ service worker, photo cache│              │ private storage for photos   │
 └────────────────────────────┘              └──────────────────────────────┘
          ▲ static files
 GitHub Pages ◀── GitHub Actions: test → build → deploy
```

- **No backend code of its own.** The app talks to Supabase directly through `@supabase/supabase-js`, and the database rules decide what each request may do.
- **No UI framework.** The app uses TypeScript and Vite with hash-based routing. Recipe text is always written to the page as text (`textContent`), never as HTML.
- **Local-first interaction.** All recipe text is loaded into memory when the app opens, so search, filtering and scaling run on the phone with no round trips.
- **Pure, well-tested core.** Ingredient parsing and scaling are pure functions covered by unit tests and property-based tests (Vitest, fast-check).
- **No half-saved state.** A new photo is uploaded first and the recipe row is written after it. The old photo is deleted only after the save succeeds. Photo files are never overwritten: a replaced photo gets a new file name.

## Security and privacy

- **Access is enforced in the database, not in the app.** Row-level security on every table and on the storage bucket admits only users listed in the `members` table, even when the API is called outside the app. Favourites are further limited to each user's own rows.
- **Closed sign-up.** Self-registration is disabled, and accounts are created by the administrator. Passwords must be at least 12 characters long.
- **Only public configuration ships with the app:** the Supabase project URL and its publishable key. The build and the tests reject a secret key.
- **Strict Content Security Policy.** At build time, network access is limited to the app itself and its own Supabase project.
- **Nothing personal in the repository:** no keys, email addresses, user IDs, recipes, photos or backups.

## Tech stack

| Area | Choice |
| --- | --- |
| Language and build | TypeScript, Vite, Node.js 24 LTS |
| Tests | Vitest, fast-check (property-based) |
| Backend | Supabase: Auth, Postgres with RLS, Storage |
| Backups | fflate (ZIP) |
| Hosting and CI | GitHub Pages, GitHub Actions |

## Running your own instance

All you need is a GitHub account, a free Supabase account and Node.js 24. No paid plan is needed at any step.

1. **Fork or copy the repository.** If you name it something other than `cookbook`, change the base path `/cookbook/` in `vite.config.ts`, `public/manifest.webmanifest` and `public/sw.js`, along with the tests that check it.
2. **Create a Supabase project** on the free tier. Under Authentication, turn off *Allow new users to sign up*, set the minimum password length to 12, and add your users with *Add user → Create new user* (with *Auto Confirm User* on).
3. **Create the database.** Run the files in [supabase/migrations/](supabase/migrations/) in order (`001` to `006`) in the Supabase SQL editor. `003_members.sql` is a template: fill in the display names and email addresses in the editor only, and never commit them.
4. **Connect the app.** Put the project URL and the publishable key (`sb_publishable_…`) in [src/config.ts](src/config.ts). Never put the secret key there.
5. **Try it locally:**

   ```sh
   npm ci
   npm test
   npm run dev    # http://localhost:5173/cookbook/
   ```

6. **Deploy.** In your repository, go to Settings → Pages and set the source to **GitHub Actions**. Every push to `main` then runs the tests, builds the app and publishes it.
7. **Install it on the phone.** Open the site in Safari, then choose Share → *Add to Home Screen*.

The ingredient parser understands Finnish units (`tl`, `rkl`, `dl`, `kpl`, `g`, `kg`, `l` and others), which are listed in [src/core/units.json](src/core/units.json). Supabase pauses a free project after a week without use. You can resume it from the dashboard, and the data is kept.

## Documentation

The detailed project documentation is in Finnish.

| Document | Contents |
| --- | --- |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Development, testing, deployment, Supabase setup, backups |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Requirements, including the parsing and scaling rules |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Implementation plan and phases |
| [docs/decisions/](docs/decisions/) | Architecture decision records |
| [PROGRESS.md](PROGRESS.md) | Project status |

## License

[MIT](LICENSE). You are free to use, modify and run your own copy. The software is provided as is, without warranty.
