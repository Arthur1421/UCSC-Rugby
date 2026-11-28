# UC Santa Cruz Rugby website

The club's public website: fundraising, recruiting, schedule, roster, history, and directions. It is a plain static site (HTML, CSS, and JavaScript) published with GitHub Pages. There is no build step.

Live site, once Pages is turned on: https://arthur1421.github.io/UCSC-Rugby/

## Updating the site without coding

Almost everything that changes during a season lives in the `data/` folder as JSON files. Edit a file on GitHub (open it, select the pencil icon, then **Commit changes**), and the live site updates within a minute or two.

| To change | Edit | Notes |
| --- | --- | --- |
| Games, kickoff times, venues | `data/schedule.json` | The subscribable calendar rebuilds itself automatically |
| Scores | `data/results.json` | Fill in `scoreFor` and `scoreAgainst` |
| Players and coaches | `data/roster.json` | Photos go in `res/roster/` |
| Teams, coaches, practice times | `data/teams.json` | |
| Gallery photos | `data/gallery.json` | Photos go in `res/` |
| Sponsors and sponsorship packages | `data/sponsors.json` | Logos go in `assets/sponsors/` |
| History and titles | `data/history.json` | |
| Fundraising goal, donation links, email, social links | `data/site.json` | |

JSON is strict. Every name and text value needs double quotes, items are separated by commas, and the last item in a list has **no** trailing comma. If a page section goes blank after an edit, paste the file into https://jsonlint.com to find the typo.

### Before launch

1. Search the `data/` files and the HTML pages for `[CONFIRM` and replace each placeholder with real information.
2. Replace the sample sponsors in `data/sponsors.json`, the sample women's players in `data/roster.json`, and the player names (currently "A-side player 01" and so on).
3. Set real donation links in `data/site.json` (see [Donations](#donations)).
4. Set `"email"` in `data/site.json` to the club's real address.
5. Set `"sampleContent": false` in `data/site.json`. This removes the yellow "Preview site" bar.

## Data formats

### `data/schedule.json`

```json
{
  "season": "2026–27",
  "venues": {
    "home": { "name": "UC Santa Cruz (home pitch)", "address": "…", "lat": 36.9947, "lng": -122.0541 },
    "cal-poly": { "name": "Cal Poly", "address": "San Luis Obispo, CA 93407" }
  },
  "games": [
    {
      "id": "2027-02-06-mens-cal-poly",
      "date": "2027-02-06",
      "program": "mens",
      "type": "match",
      "opponent": "Cal Poly",
      "homeAway": "home",
      "venue": "home",
      "league": true,
      "kickoffs": [{ "side": "A", "time": "13:00" }, { "side": "B", "time": "14:45" }],
      "notes": "Optional extra line"
    }
  ]
}
```

- `id`: unique; date plus a short name works well. Calendar apps use it to update events, so don't change it once published.
- `program`: `mens`, `womens`, or `club` (both programs, for example the spring tour).
- `type`: `match`, `tournament`, `camp`, `tour`, `playoffs`, or `alumni`. Anything other than `match` uses `title` instead of `opponent`.
- `homeAway`: `home`, `away`, `neutral`, or `tbd`.
- Times use 24-hour `"HH:MM"`. The site shows them in UC Santa Cruz style ("1 p.m.", "2:45 p.m.", "noon").
- Leave out `kickoffs` if times aren't known yet. For an all-day event, use `"time"` and `"endTime"`. For a multi-day event, add `"endDate"`.
- `venue` must match a key in `venues`. Venues with `lat` and `lng` show on the map; others get directions by address.

### `data/results.json`

```json
{ "date": "2026-11-21", "season": "2026–27", "team": "mens-a-side", "opponent": "Sacramento State",
  "homeAway": "home", "scoreFor": 10, "scoreAgainst": 51, "competition": "D1A California Conference", "report": "" }
```

`team` is a team `id` from `teams.json`. Use `null` for both scores until the match is played; the site shows "Score to come". `report` can be a link to a match report.

### `data/roster.json`

```json
{
  "coaches": [{ "id": "coach-hall", "name": "…", "role": "Assistant coach", "gender": "men",
                "teams": ["mens-a-side"], "photo": "res/optimized/coach-hall.webp", "quote": "…", "bio": "…" }],
  "players": [{ "id": "jane-doe", "name": "Jane Doe", "number": 10, "position": "Fly-half",
                "year": "Third-year", "major": "Economics", "hometown": "Fresno, Calif.",
                "gender": "women", "teams": ["womens-a-side"], "photo": "", "quote": "…", "bio": "…" }]
}
```

- Photos: set `photo` to a file path, or leave it empty and save the photo as `res/players/<id>.jpg`. People without a photo get a silhouette. Square photos of at least 360 by 360 pixels work best.
- `quote` shows on the card (up to 200 characters); `bio` shows when someone selects the card. `major`, `hometown`, and `number` are optional.
- Use "Calif." and other AP state abbreviations in hometowns, as in the UC Santa Cruz style guide.

### `data/gallery.json`

```json
{ "src": "res/DSC09009.jpg", "optimized": "dsc09009", "width": 2048, "height": 1638,
  "alt": "What the photo shows, for people using screen readers", "caption": "Shown under the photo.",
  "team": "mens", "season": "2025–26", "event": "Match day", "featured": true }
```

`width` and `height` are the original pixel size; they stop the page from jumping as photos load. `featured: true` puts the photo in the home page strip (the first four are used). `team` can be a team id, `mens`, `womens`, or `club`. `optimized` is optional; see [Photos](#photos).

### Other files

- `data/teams.json`: one entry per squad (`id`, `name`, `program`, `level`, `season`, `coach`, `captains`, `practice`, `venue`, `blurb`, `photo`). Records on the Teams page are calculated from `results.json`.
- `data/sponsors.json`: `sponsors` (name, tier, url, optional logo path) and `packages` (name, amount, perks).
- `data/history.json`: `titles`, `timeline`, and `sources`. `toConfirm` lists claims that weren't confirmed by a source and is not shown on the site.
- `data/site.json`: fundraising figures, budget split (`allocation`; set `percent` to `null` to hide percentages), home-page stats, donation settings, social links, and contact email.

## Donations

The site never processes payments. Every donate button links out to a secure processor, configured in `data/site.json` under `donate`:

- `primary.url`: main online giving link, for example a UC Santa Cruz Foundation fund page, Zeffy form, or Stripe Payment Link. If the processor accepts an amount in the link (for example `?amount=100`), set `primary.amountParam` to that parameter name and the chosen tier is passed along.
- `options`: Venmo and PayPal links. When a `url` is set, the page shows a button and a QR code generated from it.
- `tiers`: suggested amounts with an impact line each. Check the costs with the treasurer before launch.
- `taxNote`: confirm with the treasurer whether gifts are tax-deductible.

While a link is empty, its button shows as "coming soon" instead of linking to nothing.

## Photos

- Put new photos in `res/`. Don't rename or edit the originals.
- Optional, for faster pages: run `python3 tools/optimize_images.py` (needs `pip install pillow`). It writes WebP copies to `res/optimized/` and prints the `optimized`, `width`, and `height` values to paste into `gallery.json`.
- Only use UC Santa Cruz logos from `assets/`, and never stretch, recolor, or crop them. The header and footer use the club crest. `assets/optimized/` holds copies of the crest with the black background removed; the crest itself is unchanged.

## Calendar

- Each game has an **Add to calendar** button that downloads a single event.
- **Subscribe to the calendar** links to `calendar.ics` at the site root. It is rebuilt from `data/schedule.json` by `tools/build_calendar.py`. A GitHub Action (`.github/workflows/calendar.yml`) runs it automatically on every push that changes the schedule. To run it by hand: `python3 tools/build_calendar.py`.

## Previewing locally

The pages load JSON with `fetch`, which browsers block for files opened directly from disk. Start a small local server from the repository folder instead:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploying with GitHub Pages

1. On GitHub, open the repository's **Settings**, then **Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Every push to `main` republishes the site.

All links are relative (`roster.html`, not `/roster.html`) so the site works under `/UCSC-Rugby/`. `404.html` handles missing pages at any depth. `.nojekyll` tells Pages to serve the files as they are. If the site moves to its own domain, update `siteUrl` in `data/site.json`, the URLs in `sitemap.xml` and `robots.txt`, and the canonical links in each page's `<head>`.

## How the code is organized

```
index.html, about.html, history.html, teams.html, roster.html,
schedule.html, gallery.html, donate.html, visit.html, 404.html
styles/UCSCstyle.css     Brand stylesheet: colors, type, base components (source of truth)
styles/site-extras.css   Site-specific components; extends UCSCstyle.css
js/main.js               Every page: mobile menu, preview notice, footer details
js/lib.js                Shared helpers: data loading, AP-style dates and times
js/components.js         Shared pieces: match cards, progress bar, sponsors, social links
js/ics.js                Calendar file builder
js/<page>.js             One module per page
data/                    Editable content (see above)
res/                     Photos (originals untouched); res/optimized/ and res/roster/
assets/                  Logos and the placeholder portrait
tools/                   Optional helper scripts
```

The header and footer are repeated in each HTML page so the site works without JavaScript. When you change a navigation link or footer text, change it in every page.

External code is loaded from cdnjs, pinned to exact versions with integrity hashes: Leaflet 1.9.4 (map on the Visit page) and qrcodejs 1.0.0 (QR codes on the Donate page). Map tiles come from OpenStreetMap. Fonts load from Google Fonts, as set in `UCSCstyle.css`.

## Accessibility

The site targets WCAG 2.1 AA. It has a skip link, landmarks, logical heading order, alt text on every image, visible focus outlines, keyboard-operable menus, dialogs, gallery, and map, live announcements when filters change, and reduced motion for people who ask for it. When adding content, write descriptive `alt` text for every photo and keep headings in order.
