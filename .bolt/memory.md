# Project memory

## Product intent & audience

- Real-estate marketplace app with roles: buyer, renter, owner, agent/agency, plus admins. Includes public seller ratings, property listings, favorites, viewing requests, in-app messaging, admin suite (users, roles, audit logs, settings, notification logs).
- Frontend: Vite + React (React 19, Tailwind v4, MUI). Backend: Supabase (auth, DB, RLS, triggers/functions). Targets web, Capacitor mobile (Phase 2–3), Electron desktop (Phase 3).

## Brand personality & voice

- Professional, trustworthy marketplace tone; deep-blue/amber identity chosen by assistant (user delegated: "use any suitable").

## Visual design & UX direction

- Tokens: primary Blue 600 `#2563eb` (buttons, links, active nav, focus); secondary Teal 600 (rent/secondary accents); Emerald/Amber/Rose for success/warning/error; Tailwind neutral ramp for text/backgrounds/borders.
- Font: Inter (400–800), registered as Tailwind `--font-sans` and MUI font so both systems share one source. Headings 120% / body 150% line-height.
- Shape: 12px base radius; 10px buttons/inputs; 16px cards.
- `src/theme.js` (full `createTheme`, dark-mode aware) wired via `ThemeContext`; light/dark/system toggle themes all MUI surfaces. Frosted-glass sticky AppBar; button labels `textTransform: none`.
- MUI/Tailwind coexistence rule: **MUI for chrome, Tailwind for content cards**; no `important: '#root'` or class prefix (would break MUI hover/selected states).
- Agreed component plan: Explore → filter `Drawer` on mobile, `Slider`, `Pagination`, skeletons, `aria-live` result count; Property detail → `ImageList` carousel with thumbnails, `Tabs`, `Dialog` with focus trap, sticky contact card (desktop) / bottom sheet (mobile); Owner listing → `Stepper` wizard with autosave; Messages → unread `Badge`, typing indicator, `aria-live` chat; Admin → `DataGrid` (community edition), detail `Drawer` instead of modal, cmdk command palette; Profile → per-card saves, `Snackbar`, avatar cropper; Auth → split-panel layout.
- 21st.dev-style copy-paste components (Tailwind + framer-motion) planned for: animated hero, stat cards, empty states, chat bubbles, drag-drop uploader (feeds existing Supabase Storage ImageUploader). They inherit tokens since Tailwind palette mirrors MUI theme.
- Admin dashboard charts (implemented): new sign-ups 14-day trend, accounts-by-role bar chart, listings-health donut (verified/unverified/available). Fed from data the overview already loads, using brand theme colors; complement (not replace) existing stat cards.
- Accessibility: dialog focus traps, `prefers-reduced-motion` guards, `aria-live` regions, keyboard row navigation in admin tables.

## Decisions, constraints & rationale

- **Architecture: feature-based single app (modular monolith) — user-mandated.** One `package.json`, one build command, one deployed site; admin screens live in `src/features/admin/` as a self-contained module alongside user pages and shared `features/` code, all sharing dependencies directly. Admin routing loads from that module; user-facing pages untouched. User explicitly wants charts included in admin.
- Implemented so far: security fixes, theme foundation, admin restructure into `src/features/admin/`, admin dashboard charts. Verified via build, type-check, and 62 passing tests.
- Security posture: role assignment server-enforced; signup trigger whitelists buyer/renter/owner/agent (no self-registered admins). Users cannot change own role/email via profile. Admin routes enforce server-side.
- `seller_ratings` view tightened to respect RLS (unused by client, safe). Signup/account-sync RPCs restricted to signup flow; timestamp trigger function locked down.
- `is_active_admin` left callable by signed-in users — RLS policies depend on it; only answers "am I admin?". Last accepted linter warning. Admin screen access derives from DB state; demoted admins lose access at next session refresh.
- Auth required for app use; keep all secrets (auth, service keys, Stripe) in secure storage — never in code, `VITE_` vars, or memory. Anon key exposure is by design.
- Remaining MVP upgrades: dialog focus traps, Explore filter drawer; then command palette; notifications (email/SMS/WhatsApp/push), saved searches, realtime presence, listing wizard, offline outbox = Phase 2; Stripe featured listings, push/camera, Electron auto-update = Phase 3.
- Platform constraints: Supabase Data API caps at 1,000 rows/request (use `.range()` pagination); Realtime must be enabled on `messages` for presence; Capacitor push needs `@capacitor/push-notifications` + APNs/FCM config; Electron desktop-only features via `main.cjs` IPC, renderer web-identical; verify MUI component APIs against installed version (unusual version pairing with React 19).

## Open questions & assumptions

- `seller_ratings` view unused — remove or wire to future ratings feature?
- User has not confirmed the chosen blue/amber brand direction; implicit acceptance assumed since it codified existing screen colors.
- Next proposed upgrades (awaiting go-ahead): Explore filter drawer (mobile) and admin command palette.
- Assumed Supabase linter warnings outside the fixed set are acceptable; revisit when new objects are added.