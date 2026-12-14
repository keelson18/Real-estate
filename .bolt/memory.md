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
- Implemented `src/theme.js` (full `createTheme`, dark-mode aware) wired via `ThemeContext`; existing light/dark/system toggle now themes all MUI surfaces. AppBar styled as frosted-glass sticky header; button labels `textTransform: none`.
- MUI/Tailwind coexistence rule: **MUI for chrome, Tailwind for content cards**; deliberately no `important: '#root'` or class prefix (would break MUI hover/selected state styles). No visual regression to existing Tailwind cards.
- Audited screens and agreed component plan: Explore → filter `Drawer` on mobile, `Slider`, `Pagination`, skeletons, `aria-live` result count; Property detail → `ImageList` carousel with thumbnails, `Tabs`, `Dialog` with focus trap, sticky contact card (desktop) / bottom sheet (mobile); Owner listing → `Stepper` wizard with autosave; Messages → unread `Badge`, typing indicator, `aria-live` chat; Admin → `DataGrid` (community edition), detail `Drawer` instead of modal, cmdk command palette; Profile → per-card saves, `Snackbar`, avatar cropper; Auth → split-panel layout.
- 21st.dev-style copy-paste components (Tailwind + framer-motion) planned for: animated hero, stat cards, empty states, chat bubbles, drag-drop uploader (feeds existing Supabase Storage ImageUploader). They inherit tokens since Tailwind palette mirrors MUI theme.
- Accessibility: dialog focus traps, `prefers-reduced-motion` guards, `aria-live` regions, keyboard row navigation in admin tables.

## Decisions, constraints & rationale

- Security posture: role assignment server-enforced; signup trigger whitelists buyer/renter/owner/agent (no self-registered admins). Users cannot change own role/email via profile. Admin routes enforce server-side.
- `seller_ratings` view tightened to respect RLS (unused by client, safe). Signup/account-sync RPCs restricted to signup flow; timestamp trigger function locked down.
- `is_active_admin` left callable by signed-in users — RLS policies depend on it; only answers "am I admin?". Last accepted linter warning. Admin screen access derives from DB state; demoted admins lose access at next session refresh.
- Auth required for app use; keep all secrets (auth, service keys, Stripe) in secure storage — never in code, `VITE_` vars, or memory. Anon key exposure is by design.
- Theme rollout, dialog focus traps, Explore filter drawer, admin DataGrid + command palette = MVP priority; notifications (email/SMS/WhatsApp/push), saved searches, realtime presence, listing wizard, offline outbox = Phase 2; Stripe featured listings, push/camera, Electron auto-update = Phase 3.
- Platform constraints: Supabase Data API caps at 1,000 rows/request (use `.range()` pagination); Realtime must be enabled on `messages` for presence; Capacitor push needs `@capacitor/push-notifications` + APNs/FCM config; Electron desktop-only features via `main.cjs` IPC, renderer web-identical; verify MUI component APIs against installed version (unusual version pairing with React 19).

## Open questions & assumptions

- `seller_ratings` view unused — remove or wire to future ratings feature?
- User has not confirmed the chosen blue/amber brand direction; implicit acceptance assumed since it codified existing screen colors.
- Screen-level upgrades not yet applied (only theme); proposed starting points: Explore filter drawer + admin DataGrid — awaiting go-ahead.
- Assumed Supabase linter warnings outside the fixed set are acceptable; revisit when new objects are added.