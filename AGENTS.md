# Project Agent Instructions

## Workflow

1. Before planning, designing, implementing, fixing, refactoring, or reviewing
   code, run `/ponytail ultra` and keep it on through implementation. Use
   another level only when the user asks for it in that session.
2. If ultra judgement says the requested scope should be cut, say so first in
   one line and wait for the user's decision. Never narrow a request on your own.
3. Before changing product code, read the project memory below, `DESIGN.md`, and
   the PRD and approved documents for the affected path in
   `docs/document-manifest.json`. Implement only approved behavior and keep
   their security, data, accessibility, and verification constraints. If the code
   needs a decision those documents do not cover, update and approve the
   document first.
4. When a task changes both design and behavior, finish the design (markup,
   `*.module.css`, tokens, copy per `DESIGN.md`) before the behavior (state,
   handlers, services, API calls). Do not mix the two in one step.
5. Finish with the minimum completion gate below.

If the `ponytail` or `ponytail-review` skill is unavailable, report that before
changing code.

## Tools and tokens

- **Serena for code files.** Discover with `get_symbols_overview` ->
  `find_symbol` (`include_body` only when needed) -> `find_referencing_symbols`.
  Edit with `replace_symbol_body`, `insert_before_symbol`/`insert_after_symbol`,
  and `replace_in_files`. Never `Read` a code file for discovery, never `Edit` a
  file located through Serena, and never re-read to confirm a Serena edit.
  `Grep`/`Glob` are fine for discovery. Non-code files (`*.md`, `*.json`,
  migrations) use `Read`/`Edit`.
- **Headroom compresses tool output automatically.** Call
  `mcp__headroom__headroom_retrieve` only when a `hash=...` marker hid something
  the task needs. Never call `headroom_compress` by hand.
- **Size the task, then split it across subagents.** Pick each subagent's
  model and reasoning effort by the size of its part:
  - Small (lookup, one-file or mechanical edit, running checks): smallest
    model (e.g. Haiku), low effort, or do it inline.
  - Medium (a few files following an existing pattern): mid model (e.g.
    Sonnet), medium effort.
  - Large (cross-layer change, security/data boundary, unclear root cause,
    final review): strongest model (e.g. Opus), high effort.
  Keep planning and the final judgement in the main agent. Give each subagent a
  self-contained brief and ask for a short result. Launch independent
  subagents together in one message.
- **Batch independent tool calls into one message.** Every round-trip re-sends
  the whole conversation.
- **Keep the prompt prefix stable.** `CLAUDE.md`, `AGENTS.md`, and `DESIGN.md`
  stay cheap only while the provider cache holds them. Edit them when a rule
  changes, never to take notes.

## Project memory

### What this project is

Pin Class is a desktop-first lecture interaction product. A Google-authenticated
instructor organizes uploaded PDF/PPT/PPTX decks, runs a live slide player, and
answers location-anchored student questions. Students enter through a public join
code and use an anonymous Supabase session.

### Runtime and data boundaries

- Stack: Next.js 16 App Router, React 19, TypeScript, plain CSS, Supabase JS.
- Env files: `.env.local` holds the local Supabase + local backend (`npm run dev`);
  `.env.production.local` holds the remote Supabase + remote backend
  (`npm run dev:remote`, or `build`/`start`). Next.js fills keys missing from the
  active file from `.env.local`, so keep both files complete (decided 2026-10-15).
  Both modes run on the same browser origin, so key any stored Supabase session by project: the audience
  (anonymous) session uses `audienceStorageKey` (`app/_infrastructure/supabase/audience-storage.ts`); a
  fixed key sends one project's token to the other (`JwtSignerError`, PGRST301; fixed 2026-12-11).
  The local Supabase stack only replays FE migrations and lacks
  backend-only migrations (`before`/`pending`, lifecycle RPCs); ignore that drift and
  never treat `supabase:reset` as proof of production schema. Load tests and full
  browser flows hit production: run them only in no-lecture hours, with user approval
  and an automatic stop condition.
- Business data goes through the OhPin Spring backend (`Team-Newdawn/ClassPin-BE`)
  via the same-origin proxy `/api/rest/[...path]` (`REST_API_URL`, default
  `https://ohpinbe.newdawn.co.kr`; production `NEXT_PUBLIC_DATA_MODE=rest`). The
  backend repository is read-only for this project: hand backend changes over as a
  guide, never edit it. Check API drift against the deployed spec
  (`https://ohpinbe.newdawn.co.kr/v3/api-docs`) and the backend source; its Swagger
  omits `status` on `PATCH /instructor/lectures/{id}` although the backend accepts it.
  A proxy `502 REST API unavailable` means the Next server's fetch never reached the
  backend (network/DNS/socket), not a backend error; backend errors pass through
  with their own status.
- Participant lecture state: 404 means missing, 204 (before start) and 410 (ended)
  both mean closed (`LectureClosedError`).
- Providers are composed in `app/layout.tsx`: language, auth, then session store.
- Instructor path: `/login` -> Google OAuth -> `/auth/callback` -> `/admin/dashboard`.
- Public participant path: `/join/[code]`; never place it behind the admin guard.
- Folder join code (spec `docs/lecture-roles-and-remote.md` §3, 2026-12-11): files in a folder share
  `session_folders.join_code`; unfiled files keep the lecture code. `/join/[code]` first asks the FE-owned RPC
  `ohpin_join_target` which lecture the code leads to now (the folder's shown lecture; without one, the folder's LIVE
  lecture, latest start), waits when that is not live, and asks again on a `moved` signal. Old lecture codes keep working.
- Admin guard lives in `app/(view)/admin/layout.tsx` and must fail closed when Supabase is
  configured. Local demo mode may remain available when credentials are absent.
- `app/_controller/provider/session-store.tsx` is the UI boundary. In Supabase mode Postgres is
  authoritative and localStorage is only an account-scoped failure cache. In demo
  mode localStorage + BroadcastChannel are authoritative.
- `app/_service/lecture/class-session-service.ts` owns REST and Supabase reads/writes, while
  `app/_infrastructure/supabase` owns client construction. Every new owner-visible
  table or column needs a forward-only migration and RLS-compatible access.
- Core model: Folder -> many ClassSession records; ClassSession maps to Course ->
  Lecture -> Material -> MaterialVersion -> Slides -> Questions/Answers.
- Never expose `Slide.speakerNote` to participant queries; the repository currently
  omits notes on audience reads and that trust boundary must remain intact.
- Load contract for live lectures (ported from `dev`): one coalesced session refresh
  in flight; participants never subscribe to `questions` postgres_changes, they get a
  `questions-changed` broadcast and refetch questions only after 0-10 s jitter;
  participant status polling is 30 s and pauses while the tab is hidden, falling back
  on `CHANNEL_ERROR`/`TIMED_OUT` to a per-tab random 15-20 s poll (instructor windows
  5 s); join lookup retries with backoff and jitter (max 5); `publishRealtimeReaction`
  reuses an already-subscribed channel; each participant sends at most one emoji
  reaction per second.
- Live audience count uses a heartbeat broadcast (participant tab -> instructor-only
  topic `lecture-audience:{id}`, every 60 s, 150 s window), never Realtime Presence:
  Presence fans every join/leave out to all participants (N^2 messages). The count is
  an approximate per-tab display value, not attendance.
- Deployment: pushing `dev` runs `.github/workflows/deploy-ec2.yml` to EC2. Repository
  secrets are `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`, `EC2_KNOWN_HOSTS`, and `ENV_FILE`
  (one dotenv blob validated by `scripts/prepare-ec2-env.mjs`). Add server-only
  variables such as `GROQ_API_KEY` as a line inside `ENV_FILE` (re-upload the whole
  file); a new `NEXT_PUBLIC_*` also needs the script allowlist and a `Dockerfile` ARG
  and must never hold a secret. Never echo secret values in logs or chat.

### Current product contract

- `/` is an entry route, not an upload/marketing surface: signed-out users go to
  `/login`, signed-in instructors go to `/admin/dashboard`.
- The main admin dashboard is folder-first, supports folder-name search, and has
  no persistent sidebar.
- New-instructor onboarding survey (Figma `329:62523`-`329:62646`, 2026-12-12; spec `docs/ohpin-figma-ui-redesign.md`
  §3.1.1): the admin guard reads `GET /api/me/onboarding` and shows the 4-question survey in place of the admin screen
  only on `required`; the backend decides the target (every instructor without an answer, existing accounts included). It saves once with `PUT /api/me/onboarding`. Only a finished account is
  marked in `localStorage` (`ohpin-onboarding-finished:{userId}`) and not asked again; `not_required` is asked on every load,
  because the backend launch time can move. A failed status read passes through:
  the survey is not an access check.
- Instructor tutorial (Figma `329:63221`-`329:63405`, 2026-12-12; spec §3.1.2 of the same document): a 4-step intro modal
  on `/admin/dashboard` only, after the survey, once per account. FE only: closing it in any way writes
  `ohpin_tutorial_seen` to the Supabase user metadata. Its previews are muted looping MP4 clips recorded from made-up
  lecture data only; never put real lecture material or real user data in them.
- Opening a folder shows its material cards with a grid/list view switch. The
  folder page has no Insights tab (removed 2026-10-05).
- PDF/PPT/PPTX source uploads accept up to 1 GiB. In Supabase mode the browser
  uses resumable Storage upload and `/api/convert` receives only the owner-scoped
  source path; do not send large source bytes through Cloud Run request bodies.
- The upload dialog (Figma 329:62990, 2026-12-11) takes at most 3 files at a time. A chosen file uploads and converts at
  once, but becomes a material only when "올리기" saves it to the chosen folder; removing a row or stopping the dialog
  deletes that file's uploaded source and page images.
- Source PDFs are read through `GET /api/pdf?path=…` with the requester's JWT, never
  through per-participant signed URLs. Slides show server-rendered page images from
  `GET /api/pdf/page?path=…&page=…&w=640|1920`: the owner's browser renders each page
  once with pdf.js into `{source folder}/pages/{n}.jpg`, the route serves that and renders
  with pdftoppm only when it is missing (decided 2026-11-07, after server rendering stalled
  the 2 GB EC2 host; never add server-side warm-up or memory-heavy renderers there). Other
  pdf.js use stays limited to local blob PDFs and export previews. Both routes keep the live-only RLS gate on every request; do not add a
  service-role bypass or long browser cache.
- Opening a material shows the live player (Figma 329:64779, 2026-12-10): a header with a
  file switcher for the folder's materials (no left folder rail), the slide with a filmstrip
  below, and a resizable right sidebar with tabs for live questions and speaker notes.
- New materials start not live. In the folder, "강의실 입장" opens lecture management
  (`?mode=prepare`); the ▶ button asks to start, and "예" sets LIVE then opens the player
  (decided 2026-12-10); on a file that is already LIVE it opens the player at once, without asking (2026-12-11). The player's own start/end button also changes LIVE state.
- Leaving a LIVE player inside the app ends the lecture after 60 minutes unless
  that tab returns or another tab still holds its `player:{id}` or
  `presentation:{id}` Web Lock (browser timer, temporary; closing the tab keeps
  LIVE until a server-side expiry exists).
- The right question panel starts with an AI summary of the current slide's
  questions, shown only when that slide has questions. `POST /api/question-summary`
  calls Groq with the server-only `GROQ_API_KEY` and returns 503 without it.
- Instructor reports (`/admin/reports/[id]`, made on `/admin/reports`, spec `docs/instructor-report-authoring.md`): one detailed
  format per report (the instructor selects the included sections in the creation dialog and can add a prompt; existing reports include all four sections; several reports
  per material), drafted from the material's shared AI analysis, which the analysis dashboard reads too (spec §4.1; run on first use, not at lecture end). Reports are read-only (decided 2026-11-04): no canvas editing, and the
  AI chat only answers questions (5 per report; file attachment; with or without slide/question data). PDF/DOCX
  export the document as written (A4), PPTX/MD re-lay it out by code without AI. The analysis
  runs one AI provider per server (`INSIGHT_AI_PROVIDER` claude|openai|gemini, default claude;
  `INSIGHT_AI_MODEL`, default `claude-haiku-5-5`; server-only `CLAUDE_API_KEY`/`OPENAI_API_KEY`/`GEMINI_API_KEY`)
  inside Next `after()`; flow in `app/_service/insight/insight-ai.ts`, one adapter per provider in
  `app/_service/insight/providers/`. Old `ai_insight_reports` rows stay untouched and hidden.
- The player header shows the LIVE elapsed time from the backend `started_at` (reset
  on every LIVE start) and the live audience count. The end-lecture dialog summarizes
  duration, participants, and questions; elapsed time freezes when that dialog opens
  and the values stay visible while the end is saving.
- Lecture preparation toggles `allow_question_reactions` (empathy button) and
  `allow_emoji_reactions` (emoji tools and reactions); the join page hides each
  control when it is off.
- On the join page (Figma 329:70240, 2026-12-10) the slide shows the current slide's PINs:
  the participant's own always, other participants' only while `showQuestionPins` is on.
  A bottom sheet titled "PIN 리스트" fills the space under the slide and its controls and drags up to 80%.
  Selecting a question card or a PIN moves to its slide, enlarges that PIN, dims the
  others, and the sheet becomes "선택한 PIN" with only that question; a PIN cluster
  lists its questions there. A round button opens the "PIN 남기기" sheet (Figma
  329:70886): an optional nickname (max 20 characters; blank means anonymous) and the
  question text. A one-second toast at the top confirms a submitted PIN. The nickname
  is sent as `authorName` (only when not blank) and read back as `author_name`; the
  backend and DB store it since 2026-12-11 (`questions.author_name`), so there is no
  anonymous fallback: a backend build older than that rejects a nickname submit with 400.
- A right-panel question item only selects its slide, dims the slide, and highlights
  and enlarges its PIN in blue with its bubble; a PIN inside a cluster is taken out and shown the same way
  (player and presentation, 2026-12-12). Only clicking a PIN opens the detail dialog; a PIN cluster opens
  a popover (AI summary + questions); a popover item enlarges and raises its PIN,
  and clicking that PIN opens the dialog. Answer and
  resolve actions live in that dialog, never inline in the right panel.
- While live questions are enabled, the presentation starts PIN reveal afresh on
  every slide visit and advances one second after every PIN is visible. PIN-free
  slides retain the three-second fallback. New positioned questions highlight on the current slide only and never navigate the presentation. PIN reveal and automatic movement
  pause while a question detail dialog is open; changing slides closes that dialog.
- Only the first presentation window opened in a browser (Web Locks) writes the live
  slide. Later windows behave like the participant page: they follow the live slide,
  local navigation changes only that window and shows a "back to presenter" button,
  and meeting the live slide again resumes following. They never affect the first
  window or participants. Closing the first window hands control to the next one.
- The live/stop state must be visually and textually explicit. The filmstrip has a
  visible horizontal scrollbar, marks the active slide with a blue border, offers
  slide deletion from a per-thumbnail menu, and ArrowLeft/ArrowRight navigate
  slides except while the user is editing text or another form control. A presentation
  clicker is a keyboard that sends PageDown/PageUp (LRR-029): both screens accept them, and
  on the presentation they also work while a list or PIN cluster is open.
- Keep the player header at a stable minimum height while the question panel is
  resized; above the stacked breakpoint preserve at least 400px for the stage, and
  truncate the file title before allowing it to overlap the header actions.
- Question types are hidden everywhere (temporary): participants submit the
  lecture's first enabled category; BE/DB still require `category`.
- The presentation remote (`/remote#token`, public, no login; spec
  `docs/lecture-roles-and-remote.md`) is issued only by the owner from the lecture
  management page. The first anonymous browser to open it holds it and others see
  "in use"; it moves `current_page` one step via `ohpin_remote_control` only while
  LIVE. A remote issued from a file in a folder belongs to the folder (LRR-028, 2026-12-11):
  it controls the folder's shown lecture, a folder has one remote, and it is released when
  no file of the folder is LIVE. It never switches files. Reissuing revokes it. Never show
  its link on the projected presentation. A question tapped in its sheet is stored as
  `presentation_options.focusedQuestionId` (LRR-040, 2026-12-12); presentation windows follow that value only when it
  changes, so the latest action wins, and the player neither follows nor sends it.
- Lecture state is per file (LRR-038, 2026-12-11): files in a folder share only the join code and the folder's shown
  lecture. Switching files never starts or ends a lecture, and each LIVE elapsed time counts from that lecture's own
  `started_at`; a folder may hold several LIVE files. The folder page shows a `LIVE` badge on every live file; its ▶
  opens a live file at once and asks before starting any other file.
- The folder's shown lecture (`session_folders.shown_lecture_id`, LRR-033/034) is what the player, the presentation and
  `/join` all follow. Only the store's `showLecture` writes it: opening a file's player (not lecture preparation), the
  presenter window's file list, and every LIVE start. It then sends the payload-free `moved` event on the old and new
  `lecture-reactions:{id}` topics; receivers never trust the signal and re-read the DB (instructor windows read the
  column, participants re-ask the RPC after 0-5 s jitter). Add no new channel for this.
- Realtime channels: `client.channel(topic)` returns an existing channel object for the same topic. Never create a
  throwaway channel to send (send by REST when not subscribed), and keep signal handlers stable so a topic is not
  re-subscribed while its old channel is still leaving.
- Do not restore the text-slide creator. Existing image slide append/delete behavior
  remains supported.
- Preserve accessible names, focus-visible behavior, semantic tabs/switches, and
  keyboard reachability for every new control.

### Change map

- Entry/auth: `app/(view)/page.tsx`, `app/(view)/login/page.tsx`,
  `app/(view)/auth/callback/page.tsx`, `app/_controller/provider/auth-context.tsx`,
  `app/(view)/admin/layout.tsx`.
- Folder dashboard/detail: `app/(view)/admin/dashboard/page.tsx`,
  `app/(view)/admin/folders/[id]/page.tsx`, `app/_controller/provider/session-store.tsx`.
- Live material workspace: `app/(view)/admin/session/[id]/page.tsx`.
- Persistence: `app/_model/core/types.ts`, `app/_service/lecture/class-session-service.ts`,
  `app/_infrastructure/supabase/client.ts`, `supabase/migrations/*`.
- Visual rules and responsive behavior: route and component `*.module.css` files;
  `app/globals.css` owns only tokens and shared primitives. Reuse tokens from
  `DESIGN.md`, and do not introduce direct hex colors when a semantic token exists.
- Desktop scale: Figma desktop numbers assume a 1920px-wide screen. `app/_design-system/tokens.css` zooms
  `html` for `[data-desktop-ui]` pages (admin layout, login) to 110% of window width / 1920 (never under 80%; 100% from 1746px
  and at 1024px or less; decided 2026-12-10); audience and remote pages are not zoomed. In CSS for those pages and shared components write
  `calc(100 * var(--dvh))` (also `--vw`, `--vh`), never raw `100dvh`; divide pointer, `getBoundingClientRect`, and
  `innerWidth` values by `uiZoom()` (`app/component/layout/ui-zoom.ts`) before writing them to `style` px.
- Shared statistics: `app/_model/material/stats.ts`. Keep aggregation functions pure and testable.
- The retired `/pin` feedback runtime must not be restored. Its historical
  database and Storage contracts remain migration history unless a task explicitly
  authorizes destructive data retirement.

### Minimum completion gate

1. Trace the affected route from UI through store/repository/migration and back.
2. Run `npm run lint` and `npm run build`. Replay migrations with
   `npm run supabase:reset` only when the change adds an FE migration.
3. Run the smallest targeted Node test for any new non-trivial pure logic.
4. Exercise login redirect, folder open, grid/list switch, material
   open, panel resize, note save, scrollbar, and keyboard slide navigation
   in the child workspace browser.
5. Run `ponytail-review` on the final diff, apply safe in-scope simplifications, then repeat
   the relevant checks before claiming completion.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
