# web/

New iEXAM frontend. Vite + React 18 + TypeScript + Tailwind CSS + shadcn/ui.

## Layout

- `src/app/` — layout shell, theme + mode providers, router.
- `src/modes/` — per-mode pages and components (`acg/`, future `rg/`, `sg/`).
- `src/components/ui/` — shadcn primitives (editable; copied into the repo, not imported from a library).
- `src/components/shared/` — cross-mode components (Header, Sidebar, ThemeToggle, ModeBadge).
- `src/lib/api/` — typed API client.
- `src/lib/types/` — shared types (mode names, etc.; auto-generated types arrive in a later slice).
- `src/lib/utils/` — small utilities (`cn` for class merging, etc.).

## Scripts

- `npm run dev` — dev server on `:5173` with `/api/*` proxied to `:8000`.
- `npm run build` — production build to `dist/`.
- `npm test` — Vitest suite (added in a later slice).

## Adding a shadcn primitive

```bash
npx shadcn@latest add <component>
```

Output goes to `src/components/ui/`. The file is **yours** — edit freely.
