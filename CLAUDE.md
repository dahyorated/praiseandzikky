# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A wedding website for Praise & Ezekiel built with React 19, TypeScript, and Vite. Deployed as a static site on Vercel at praizandzikky.info.

## Development Commands

```bash
npm install          # Install dependencies
npm run dev          # Start dev server (http://0.0.0.0:3000)
npm run build        # Production build (outputs to dist/)
npm run preview      # Preview production build
```

## Architecture

### Component Structure
- **App.tsx**: Main layout with hero section, countdown timer, event sections, gallery, RSVP, registry, and footer
- **components/EventSection.tsx**: Individual event display with collapsible image gallery
- **components/Gallery.tsx**: Photos are not ready yet, so this shows a "not quite yet" dialog. The masonry grid and lightbox were removed and the GALLERY data is still in constants.tsx for when they land
- **components/Rsvp.tsx**: Four steps, find your name, confirm it, details, done. Extra guests are capped by the invitation. Each attending person can ask to be contacted for Aso Ebi. Thank you overlay with a countdown, then scrolls to the top
- **components/CountryCodeSelect.tsx**: Dial code listbox, defaults to +234, keyboard navigable with typeahead
- **components/Registry.tsx**: Bank details with copy-to-clipboard functionality
- **components/Navbar.tsx**: Fixed navigation with glass morphism effect on scroll

### Data Layer
- **constants.tsx**: All wedding event data, gallery images, and bank details
- **types.ts**: TypeScript interfaces (WeddingEvent, GalleryImage, MatchResponse, RsvpRequest, RsvpResponse)
- **services/rsvpService.ts**: Thin client for the two serverless endpoints. The browser never touches the database

#### Guest list and RSVP API
The guest list must never reach a browser, so matching runs server-side.

- **lib/names.mjs**: Normalisation, key generation and fuzzy matching. Imported by both the API and the upload script so keys can never drift. Changing normalisation invalidates every stored key and forces a re-import. A candidate needs three things, coverage, a strong anchor word, and every input word clearing WORST_MIN on its own. That last one is what stops a shared surname carrying a mismatched first name
- **lib/firebaseRest.mjs**: Service account JWT flow, then RTDB over REST. Bypasses database rules, which is why the rules can deny every client read and write. Caches the guest list for 5 minutes, so a freshly imported name can take that long to go live
- **lib/rsvpToken.mjs**: HMAC token issued by /api/match, required by /api/rsvp. Stops anyone posting an RSVP for a name they only guessed
- **lib/rateLimit.mjs**: Per instance sliding window. A speed bump, not a guarantee
- **api/match.js**: POST { name }, returns exact, suggest, single or none. At most one suggestion, never a count
- **api/rsvp.js**: POST with token, writes one record per person keyed on the guest key, so a second attempt returns `already` instead of duplicating
- **scripts/build-guests.mjs**: guests.txt to guests.json, dry run by default. A line is `Name +N #CODE`, both suffixes optional and order independent. Any guest without a code gets one generated and written back into guests.txt, so it is pinned and never moves afterwards. Refuses duplicate codes
- **lib/resend.mjs**: Confirmation email over the Resend API, no SDK. Never throws, so a send failure cannot fail an RSVP
- **lib/emailTemplate.mjs**: HTML and plain text bodies. Deliberately links to the site rather than restating event details, which change
- **scripts/upload-guests.mjs**: writes guests.json to /guests only. Use this rather than the console Import JSON, which replaces whichever node you are viewing and wipes /rsvps if run at the root
- **test/names.test.mjs**: The regression baseline. Run before tuning COVERAGE_MIN or ANCHOR_MIN

Additional guests are vouched for by the named invitee and are not checked
against the list themselves, but the number of them is capped by that guest's
plusOnes. The form only offers the option when the allowance is above zero, and
api/rsvp.js re-reads the stored record and rejects an oversized party, so hiding
the button is a convenience rather than the control.

`npm run dev` does not serve /api. Use `npm run dev:api` for that.

#### /memories (photo wall)
A separate single-page route under the same Vite build, served at
/memories. Guests scan a QR code printed at the venue, land here, and can
either snap a photo (uploaded directly to Azure Blob storage from the browser)
or enter a code to view the album. There are three screens: landing, capture
and view.

- **components/MemoriesPage.tsx**: the whole page. `index.tsx` picks it over
  `App` when the pathname starts with `/memories`, and `vercel.json` rewrites
  that path to `index.html` so the SPA fallback works
- **lib/azureBlob.mjs**: hand-rolled service SAS (v2020-12-06) and container
  listing. Writes get a 5 minute SAS, reads an hour, both bound to a single
  blob name generated server-side. Container is private; nothing is ever
  anonymous
- **lib/memoriesAllowlist.mjs**: fetches `codes.txt` from the container and
  parses it. One code per line, case-insensitive, `#` lines are comments.
  Cached for 60 seconds, so adding a code and re-uploading the file takes up
  to a minute to go live
- **lib/memoriesToken.mjs**: HMAC token signed with its own secret so it
  cannot be mistaken for an RSVP token
- **api/memories/upload-url.js**: POST → short-lived SAS write URL + a UUID
  blob name. Content-type and size are checked server-side (max 50 MB,
  images or videos). The client resizes photos to a 2048 px long edge and
  re-encodes to JPEG at 0.85 quality via canvas before upload, which cuts
  typical phone pics from several MB to a few hundred KB. Videos are kept
  as-recorded but capped at 15 s by a client-side duration check, since real
  browser video compression needs ffmpeg.wasm (~25 MB) and the duration
  cap is what actually bounds storage
- **api/memories/view-token.js**: POST { code } → HMAC token if the code is
  on the allowlist. No name needed
- **api/memories/list.js**: GET with token → every blob in the container,
  newest first, each with a 1 hour read SAS attached
- **services/memoriesService.ts**: thin client. XHR for the Azure PUT so
  upload progress is reported
- **scripts/qr-memories.mjs**: regenerates `public/qr-memories.png` whenever
  the URL changes (`npm run qr`)

Uploads are intentionally open behind the QR, since any guest at the venue
can hold it up to a phone. Viewing is gated. The allowlist is a plain text
blob at `pandememories/codes.txt` in the storage account, so the couple can
add codes in the Azure portal without touching Firebase or redeploying.

For `pyrecreststorage`, set CORS at the storage account level: allow
`GET, PUT, OPTIONS` from `https://www.praizandzikky.info`,
`https://praizandzikky.info` and `http://localhost:3000`, allowed headers `*`,
exposed headers `*`, max age 3600.

## Styling
- Tailwind CSS via CDN
- Google Fonts: Playfair Display (headings), Montserrat (body), Dancing Script (accents)
- Amber/gold color scheme (#d4af37, #f9f295)
- Custom classes in index.html: `.font-serif`, `.font-cursive`, `.gold-gradient`, `.glass-nav`

## Key Patterns

- Path alias: `@/*` maps to project root
- Images hosted on Azure Blob Storage (sgaiservices.blob.core.windows.net)
- Countdown timer updates daily at midnight using setTimeout
- Escape key closes modal dialogs, which also lock body scroll and return focus to their trigger
- Scroll events trigger navbar styling changes
- Animations live in the `index.html` style block, prefixed `rsvp-`, and are all disabled under `prefers-reduced-motion`

## Environment

Five variables, set in the Vercel dashboard and in .env.local for local API
work. See .env.example. Never commit real values, this repo is public.

Database rules deny all client access to both /guests and /rsvps. Only the
service account and the Firebase console can read or write them.

Access codes are only released after a successful RSVP. /api/match must never
return one, since it will confirm a name to anyone who guesses it.

## Deployment

Vercel, building from `main` on push. There is no workflow file in this repo. The old Azure Static Web Apps workflow was deleted because it had been failing on every push since June, and the site has not been hosted there.
