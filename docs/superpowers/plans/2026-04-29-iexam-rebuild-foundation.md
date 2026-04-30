# iEXAM Rebuild — Foundation Implementation Plan (Slices 1–3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the new `web/` (Vite + React + TypeScript + Tailwind + shadcn/ui) and `api/` (FastAPI) projects alongside the legacy `Frontend/` and `Server/`, deliver the app shell (Header, Sidebar, ThemeProvider, ModeProvider, Router with `/acg` route), and ship the Mode selector + Data-source picker UI on the Start page. **No upload, graph, or PDDL functionality in this plan** — those live in Plan 2.

**Architecture:** New `web/` and `api/` directories live next to existing `Frontend/`, `Server/`, and `Backend/`. The new `start.sh` boots only the new stack on ports `5173` (frontend) and `8000` (backend). Legacy code remains untouched and can still be invoked manually for reference. The frontend uses a layered shell with mode awareness in the URL (`/acg`, `/rg`, `/sg`) so adding RG/SG later is purely additive.

**Tech Stack:** Vite 5, React 18, TypeScript 5, Tailwind CSS 3, shadcn/ui, React Router 7, TanStack Query 5, Lucide icons. Backend: FastAPI, Pydantic v2, uvicorn. Tests: pytest + FastAPI TestClient (backend), Vitest + React Testing Library (frontend).

**Spec:** `docs/superpowers/specs/2026-04-29-iexam-rebuild-start-page-design.md`

---

## File Structure (created by this plan)

```
iEXAM-Toolset/
├── web/
│   ├── src/
│   │   ├── app/
│   │   │   ├── AppShell.tsx           layout wrapper (Header + Sidebar + main)
│   │   │   ├── Router.tsx             route definitions
│   │   │   ├── ThemeProvider.tsx      dark/light + localStorage persistence
│   │   │   └── ModeProvider.tsx       active mode context (ACG/RG/SG)
│   │   ├── modes/
│   │   │   └── acg/
│   │   │       ├── pages/Start.tsx
│   │   │       └── components/start/
│   │   │           ├── ModeSelector.tsx
│   │   │           └── SourcePicker.tsx
│   │   ├── components/
│   │   │   ├── ui/                    shadcn primitives (button, card, badge)
│   │   │   └── shared/
│   │   │       ├── Header.tsx
│   │   │       ├── Sidebar.tsx
│   │   │       ├── ThemeToggle.tsx
│   │   │       └── ModeBadge.tsx
│   │   ├── lib/
│   │   │   ├── api/client.ts          base fetch wrapper
│   │   │   ├── api/health.ts          /api/health client
│   │   │   ├── types/modes.ts         Mode = "acg" | "rg" | "sg"
│   │   │   └── utils/cn.ts            class merge helper
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css                  Tailwind layers + shadcn CSS vars
│   ├── public/
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── components.json                shadcn config
│   ├── package.json
│   ├── .gitignore
│   └── README.md
│
├── api/
│   ├── main.py                        app factory + router registration
│   ├── routes/
│   │   ├── __init__.py
│   │   └── health.py                  /api/health
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py                  paths, ports, env
│   │   ├── logging.py                 single logger to Logs/log.txt
│   │   └── errors.py                  exception types + handler
│   ├── tests/
│   │   ├── __init__.py
│   │   ├── conftest.py                shared fixtures
│   │   └── test_health.py
│   ├── pyproject.toml                 (lightweight; deps stay in root requirements.txt)
│   └── README.md
│
├── start.sh                           UPDATED: boots new web/ + api/
└── (Frontend/, Server/, Backend/, Logs/, input_data/ — UNTOUCHED)
```

---

## Slice 1 — Scaffold

End state: `./start.sh` boots `api/` on `:8000` and `web/` on `:5173`. Visiting `http://localhost:5173` shows a placeholder page that successfully calls `/api/health` and renders `"backend: ok"`.

### Task 1.1: Verify legacy state and create new top-level dirs

**Files:**
- Create directory: `web/`
- Create directory: `api/`
- Create directory: `api/routes/`
- Create directory: `api/core/`
- Create directory: `api/tests/`

- [ ] **Step 1: Confirm we're at repo root and legacy dirs are present**

```bash
cd /Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset
test -d Frontend && test -d Server && test -d Backend && echo "legacy ok"
```
Expected: `legacy ok`

- [ ] **Step 2: Create new top-level directories**

```bash
mkdir -p web api/routes api/core api/tests
```

- [ ] **Step 3: Commit empty scaffold**

```bash
git add -A
git commit -m "chore(rebuild): create empty web/ and api/ directories"
```

---

### Task 1.2: Initialize Vite + React + TypeScript in `web/`

**Files:**
- Create: `web/package.json`, `web/vite.config.ts`, `web/tsconfig.json`, `web/tsconfig.node.json`, `web/index.html`, `web/src/main.tsx`, `web/src/App.tsx`, `web/.gitignore`, `web/public/.gitkeep`

- [ ] **Step 1: Bootstrap Vite project (non-interactive)**

```bash
cd web
npm create vite@latest . -- --template react-ts
```
If prompted "Current directory is not empty," choose "Ignore files and continue."

- [ ] **Step 2: Install base dependencies (Vite template + react-router-dom)**

```bash
npm install
npm install react-router-dom@^7
```
Expected: dependencies install without error. We install `react-router-dom` now (rather than later) so every slice that imports it can build immediately.

- [ ] **Step 3: Verify dev server boots**

```bash
npm run dev -- --port 5173 --strictPort &
sleep 3
curl -s http://localhost:5173 | head -5
kill %1
```
Expected: HTML response from Vite. Then kill the dev server.

- [ ] **Step 4: Commit**

```bash
cd ..
git add web/
git commit -m "chore(web): bootstrap Vite + React + TypeScript"
```

---

### Task 1.3: Add Tailwind CSS

**Files:**
- Create: `web/tailwind.config.ts`, `web/postcss.config.js`
- Modify: `web/src/index.css`, `web/package.json`

- [ ] **Step 1: Install Tailwind**

```bash
cd web
npm install -D tailwindcss@^3 postcss autoprefixer
npx tailwindcss init -p
```
Expected: `tailwind.config.js` and `postcss.config.js` created.

- [ ] **Step 2: Rename Tailwind config to TypeScript**

```bash
mv tailwind.config.js tailwind.config.ts
```

- [ ] **Step 3: Replace `web/tailwind.config.ts` with this content**

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1rem" },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
```

- [ ] **Step 4: Install `tailwindcss-animate`**

```bash
npm install -D tailwindcss-animate
```

- [ ] **Step 5: Replace `web/src/index.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222 47% 11%;
    --card: 0 0% 100%;
    --card-foreground: 222 47% 11%;
    --popover: 0 0% 100%;
    --popover-foreground: 222 47% 11%;
    --primary: 188 86% 38%;            /* cyan-600 — ACG accent */
    --primary-foreground: 0 0% 100%;
    --secondary: 210 40% 96%;
    --secondary-foreground: 222 47% 11%;
    --muted: 210 40% 96%;
    --muted-foreground: 215 16% 47%;
    --accent: 210 40% 96%;
    --accent-foreground: 222 47% 11%;
    --destructive: 0 84% 60%;
    --destructive-foreground: 0 0% 100%;
    --border: 214 32% 91%;
    --input: 214 32% 91%;
    --ring: 188 86% 38%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 222 47% 8%;
    --foreground: 210 40% 98%;
    --card: 222 47% 11%;
    --card-foreground: 210 40% 98%;
    --popover: 222 47% 11%;
    --popover-foreground: 210 40% 98%;
    --primary: 188 86% 53%;            /* cyan-400 — ACG accent (dark) */
    --primary-foreground: 222 47% 11%;
    --secondary: 217 33% 17%;
    --secondary-foreground: 210 40% 98%;
    --muted: 217 33% 17%;
    --muted-foreground: 215 20% 65%;
    --accent: 217 33% 17%;
    --accent-foreground: 210 40% 98%;
    --destructive: 0 63% 50%;
    --destructive-foreground: 210 40% 98%;
    --border: 217 33% 17%;
    --input: 217 33% 17%;
    --ring: 188 86% 53%;
  }
}

@layer base {
  * { @apply border-border; }
  body {
    @apply bg-background text-foreground font-sans antialiased;
  }
}
```

- [ ] **Step 6: Load Inter + JetBrains Mono in `web/index.html`**

The Tailwind config references `Inter` (sans) and `JetBrains Mono` (mono) — those families need to be loaded or the browser falls back to system fonts.

Replace the `<head>` block of `web/index.html` with:

```html
<head>
  <meta charset="UTF-8" />
  <link rel="icon" type="image/svg+xml" href="/vite.svg" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>iEXAM</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
  />
</head>
```

- [ ] **Step 7: Verify Tailwind compiles**

```bash
npm run build
```
Expected: build succeeds. Inspect `dist/assets/*.css` exists.

- [ ] **Step 8: Commit**

```bash
cd ..
git add web/
git commit -m "chore(web): add Tailwind with shadcn CSS vars, ACG cyan accent, and Inter/JetBrains Mono fonts"
```

---

### Task 1.4: Initialize shadcn/ui and add base primitives

**Files:**
- Create: `web/components.json`, `web/src/lib/utils/cn.ts`
- Create: `web/src/components/ui/button.tsx`, `web/src/components/ui/card.tsx`, `web/src/components/ui/badge.tsx`
- Modify: `web/tsconfig.json`, `web/vite.config.ts`

- [ ] **Step 1: Add path alias for `@/*`**

Replace `web/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "baseUrl": ".",
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

Replace `web/vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: true },
    },
  },
});
```

- [ ] **Step 2: Install shadcn dependencies**

```bash
cd web
npm install class-variance-authority clsx tailwind-merge lucide-react
```

- [ ] **Step 3: Create `web/components.json` (shadcn config)**

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "default",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "tailwind.config.ts",
    "css": "src/index.css",
    "baseColor": "slate",
    "cssVariables": true,
    "prefix": ""
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils/cn"
  }
}
```

- [ ] **Step 4: Create `web/src/lib/utils/cn.ts`**

```ts
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names, deduplicating conflicting utilities. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 5: Add primitives via shadcn CLI**

```bash
npx shadcn@latest add button card badge --yes
```
Expected: files created at `web/src/components/ui/{button,card,badge}.tsx`.

- [ ] **Step 6: Verify build still succeeds**

```bash
npm run build
```

- [ ] **Step 7: Commit**

```bash
cd ..
git add web/
git commit -m "chore(web): wire shadcn/ui (button, card, badge) and @/ path alias"
```

---

### Task 1.5: Replace `App.tsx` with health-check landing page

**Files:**
- Create: `web/src/lib/api/client.ts`, `web/src/lib/api/health.ts`
- Modify: `web/src/App.tsx`, `web/src/main.tsx`

- [ ] **Step 1: Create `web/src/lib/api/client.ts`**

```ts
/** Base fetch wrapper. Throws on non-2xx responses with a structured error. */
export class ApiError extends Error {
  constructor(public status: number, public body: unknown, message?: string) {
    super(message ?? `API error ${status}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}
```

- [ ] **Step 2: Create `web/src/lib/api/health.ts`**

```ts
import { apiFetch } from "./client";

export interface HealthResponse {
  status: "ok";
  service: string;
}

/** Fetch /api/health. Used to verify backend connectivity at boot. */
export function getHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/api/health");
}
```

- [ ] **Step 3: Replace `web/src/App.tsx`**

```tsx
import { useEffect, useState } from "react";
import { getHealth } from "@/lib/api/health";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Temporary landing page used during scaffold to prove the stack works end-to-end. */
export default function App() {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [detail, setDetail] = useState<string>("");

  useEffect(() => {
    getHealth()
      .then((r) => {
        setStatus("ok");
        setDetail(`backend: ${r.status} (${r.service})`);
      })
      .catch((e) => {
        setStatus("error");
        setDetail(String(e));
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>iEXAM — Foundation Scaffold</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {status === "loading" && "Checking backend..."}
            {status === "ok" && detail}
            {status === "error" && `Error: ${detail}`}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Update `web/src/main.tsx`** (only if it doesn't already import `./index.css`)

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 5: Commit**

```bash
git add web/
git commit -m "feat(web): scaffold landing page calling /api/health"
```

---

### Task 1.6: Initialize FastAPI `api/` skeleton

**Files:**
- Create: `api/__init__.py`, `api/main.py`, `api/routes/__init__.py`, `api/routes/health.py`, `api/core/__init__.py`, `api/core/config.py`, `api/core/logging.py`, `api/core/errors.py`

- [ ] **Step 1: Create `api/__init__.py`** (empty file)

```python
```

- [ ] **Step 2: Create `api/core/__init__.py`** (empty)

```python
```

- [ ] **Step 3: Create `api/core/config.py`**

```python
"""Centralized configuration for the api/ application.

Paths are resolved relative to the repository root (parent of api/).
"""
from __future__ import annotations

from pathlib import Path

REPO_ROOT: Path = Path(__file__).resolve().parents[2]
LOGS_DIR: Path = REPO_ROOT / "Logs"
LOG_FILE: Path = LOGS_DIR / "log.txt"
DATA_DIR: Path = REPO_ROOT / "Backend" / "pages" / "data"
PDDL_DIR: Path = REPO_ROOT / "Backend" / "pddl"
INPUT_DATA_DIR: Path = REPO_ROOT / "input_data"

API_HOST: str = "127.0.0.1"
API_PORT: int = 8000
SERVICE_NAME: str = "iexam-api"
```

- [ ] **Step 4: Create `api/core/logging.py`**

```python
"""Single logger writing to Logs/log.txt with stdout mirror."""
from __future__ import annotations

import logging
import sys

from api.core.config import LOG_FILE, LOGS_DIR, SERVICE_NAME


def setup_logging() -> logging.Logger:
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger(SERVICE_NAME)
    if logger.handlers:
        return logger
    logger.setLevel(logging.INFO)
    fmt = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        "%Y-%m-%d %H:%M:%S",
    )
    fh = logging.FileHandler(LOG_FILE, encoding="utf-8")
    fh.setFormatter(fmt)
    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(fmt)
    logger.addHandler(fh)
    logger.addHandler(sh)
    logger.propagate = False
    return logger
```

- [ ] **Step 5: Create `api/core/errors.py`**

```python
"""Typed exceptions and a global FastAPI exception handler.

All error responses share the shape: {"error": {"code", "message", "details"}}
and use non-2xx HTTP statuses (closes Phase 0 BUG-API-004).
"""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class ApiException(Exception):
    """Base class for application errors. Subclass to specialize."""

    status_code: int = 500
    code: str = "internal_error"

    def __init__(self, message: str, details: Any | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details


class ValidationError(ApiException):
    status_code = 422
    code = "validation_error"


class NotFoundError(ApiException):
    status_code = 404
    code = "not_found"


def install_exception_handlers(app: FastAPI) -> None:
    """Register the global handler so every error response uses one shape."""

    @app.exception_handler(ApiException)
    async def handle_api_exc(_: Request, exc: ApiException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
        )
```

- [ ] **Step 6: Create `api/routes/__init__.py`** (empty)

```python
```

- [ ] **Step 7: Create `api/routes/health.py`**

```python
"""Health endpoint — liveness check used by the frontend at boot."""
from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

from api.core.config import SERVICE_NAME

router = APIRouter()


class HealthResponse(BaseModel):
    status: str
    service: str


@router.get("/api/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """Return liveness status. Used by `web/` at startup to verify backend is reachable."""
    return HealthResponse(status="ok", service=SERVICE_NAME)
```

- [ ] **Step 8: Create `api/main.py`**

```python
"""FastAPI application factory.

Mounts route modules and installs cross-cutting handlers. Page-specific
routers (acg/start, acg/plan, ...) are added in subsequent slices.
"""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.core.errors import install_exception_handlers
from api.core.logging import setup_logging
from api.routes import health


def create_app() -> FastAPI:
    setup_logging()
    app = FastAPI(title="iEXAM API", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    install_exception_handlers(app)
    app.include_router(health.router)
    return app


app = create_app()
```

- [ ] **Step 9: Smoke-test the API locally**

```bash
cd /Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset
source .iEXAM/bin/activate
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 &
sleep 2
curl -s http://127.0.0.1:8000/api/health
kill %1
```
Expected: `{"status":"ok","service":"iexam-api"}`

- [ ] **Step 10: Commit**

```bash
git add api/
git commit -m "feat(api): scaffold FastAPI with health route, logging, and error handler"
```

---

### Task 1.7: Backend test for `/api/health`

**Files:**
- Create: `api/tests/__init__.py`, `api/tests/conftest.py`, `api/tests/test_health.py`

- [ ] **Step 1: Create `api/tests/__init__.py`** (empty)

```python
```

- [ ] **Step 2: Create `api/tests/conftest.py`**

```python
"""Shared pytest fixtures for the api/ test suite."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from api.main import create_app


@pytest.fixture()
def client() -> TestClient:
    """Fresh app + TestClient per test (isolation by default)."""
    return TestClient(create_app())
```

- [ ] **Step 3: Create `api/tests/test_health.py`**

```python
"""Health endpoint tests."""
from fastapi.testclient import TestClient


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "iexam-api"
```

- [ ] **Step 4: Run tests**

```bash
cd /Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset
source .iEXAM/bin/activate
pip install pytest httpx
python -m pytest api/tests -v
```
Expected: 1 passed.

- [ ] **Step 5: Commit**

```bash
git add api/
git commit -m "test(api): add health route test + pytest fixtures"
```

---

### Task 1.8: Update `start.sh` to boot new stack

**Files:**
- Modify: `start.sh`

- [ ] **Step 1: Read the current `start.sh`** to preserve any environment setup the team relies on

```bash
cat start.sh
```

- [ ] **Step 2: Replace `start.sh`** with the new dual-process boot

```bash
#!/usr/bin/env bash
# Boots the new web/ (Vite, port 5173) and api/ (FastAPI, port 8000).
# Legacy Frontend/ and Server/ are no longer started here — they remain in
# the repo for reference and can be invoked manually if needed.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT"

# --- venv ---
if [ ! -d ".iEXAM" ]; then
  echo "ERROR: virtualenv .iEXAM not found. Run: python3 -m venv .iEXAM && source .iEXAM/bin/activate && pip install -r requirements.txt" >&2
  exit 1
fi
# shellcheck disable=SC1091
source .iEXAM/bin/activate

# --- log file ---
mkdir -p Logs
: > Logs/log.txt

# --- free ports ---
for port in 8000 5173; do
  pid="$(lsof -ti :$port || true)"
  if [ -n "$pid" ]; then
    echo "killing process on port $port (pid=$pid)"
    kill -9 "$pid" || true
  fi
done

# --- web deps (only if missing) ---
if [ ! -d "web/node_modules" ]; then
  echo "installing web/ dependencies..."
  (cd web && npm install)
fi

# --- start api ---
echo "starting api/ on http://127.0.0.1:8000"
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload \
  >> Logs/uvicorn.stdout.log 2>&1 &
API_PID=$!

# --- start web ---
echo "starting web/ on http://127.0.0.1:5173"
(cd web && npm run dev) &
WEB_PID=$!

trap 'kill $API_PID $WEB_PID 2>/dev/null || true' EXIT INT TERM
wait
```

- [ ] **Step 3: Make it executable**

```bash
chmod +x start.sh
```

- [ ] **Step 4: Smoke-test end-to-end**

```bash
./start.sh &
sleep 8
curl -s http://127.0.0.1:8000/api/health
curl -s http://127.0.0.1:5173 | head -3
kill %1 || true
sleep 1
```
Expected: health JSON from API; HTML response from Vite.

- [ ] **Step 5: Commit**

```bash
git add start.sh
git commit -m "chore: rewrite start.sh to boot new web/ and api/ together"
```

---

### Task 1.9: Update `.gitignore` and add `web/README.md`, `api/README.md`

**Files:**
- Modify: `.gitignore`
- Create: `web/README.md`, `api/README.md`

- [ ] **Step 1: Append to `.gitignore`**

Add (only if not already present):

```
# new stack
web/node_modules/
web/dist/
web/.vite/
__pycache__/
.pytest_cache/
```

- [ ] **Step 2: Create `web/README.md`**

```markdown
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
```

- [ ] **Step 3: Create `api/README.md`**

```markdown
# api/

New iEXAM backend. FastAPI + Pydantic v2.

## Layout

- `main.py` — application factory; mounts route modules.
- `routes/` — HTTP route handlers, grouped by mode (`acg/`, future `rg/`, `sg/`) plus cross-mode routes (`health.py`).
- `services/` — business logic. Routes call services; services never import routes.
- `schemas/` — Pydantic request/response models.
- `core/` — cross-cutting: `config.py`, `logging.py`, `errors.py`.
- `tests/` — pytest tests, mirroring the package layout.

## Run locally

From the repo root, with `.iEXAM` venv active:

```bash
python -m uvicorn api.main:app --reload --host 127.0.0.1 --port 8000
```

## Tests

```bash
python -m pytest api/tests -v
```

## Conventions

- Routes are thin: parse input, call a service, return a model. No business logic in `routes/`.
- Errors raise `ApiException` subclasses (see `core/errors.py`); the global handler renders them as `{error: {code, message, details}}` with non-2xx status.
- Logging goes through `core/logging.py` (file at `Logs/log.txt`).
```

- [ ] **Step 4: Commit**

```bash
git add .gitignore web/README.md api/README.md
git commit -m "docs: add web/README and api/README; update .gitignore for new stack"
```

---

## Slice 2 — App Shell

End state: Visiting `http://localhost:5173/` redirects to `/acg`. The page renders a Header (with iEXAM logo, mode badge, theme toggle), a Sidebar (with disabled placeholders for Start/Plan/Metric1/Metric2), and a placeholder main area showing "Start page (placeholder — Slice 3 wires the picker)." Theme toggle works and persists across reloads.

### Task 2.1: Mode types and ModeProvider

**Files:**
- Create: `web/src/lib/types/modes.ts`, `web/src/app/ModeProvider.tsx`

- [ ] **Step 1: Create `web/src/lib/types/modes.ts`**

```ts
/** Top-level operating modes. Only ACG is functionally implemented. */
export const MODES = ["acg", "rg", "sg"] as const;
export type Mode = (typeof MODES)[number];

export const MODE_LABELS: Record<Mode, string> = {
  acg: "Attack-Connectivity Graph",
  rg: "Resiliency Graph",
  sg: "Safety Graph",
};

export const MODE_SHORT: Record<Mode, string> = {
  acg: "ACG",
  rg: "RG",
  sg: "SG",
};

export const ENABLED_MODES: readonly Mode[] = ["acg"];

export function isMode(value: string): value is Mode {
  return (MODES as readonly string[]).includes(value);
}
```

- [ ] **Step 2: Create `web/src/app/ModeProvider.tsx`**

```tsx
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { type Mode, isMode } from "@/lib/types/modes";

interface ModeContextValue {
  mode: Mode;
}

const ModeContext = createContext<ModeContextValue | undefined>(undefined);

/** Reads the active mode from the URL params (`/:mode/...`). */
export function ModeProvider({ children }: { children: ReactNode }) {
  const params = useParams<{ mode?: string }>();
  const value = useMemo<ModeContextValue>(() => {
    const raw = params.mode ?? "acg";
    return { mode: isMode(raw) ? raw : "acg" };
  }, [params.mode]);
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}

export function useMode(): Mode {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used within <ModeProvider>");
  return ctx.mode;
}
```

- [ ] **Step 3: Commit**

```bash
git add web/src/
git commit -m "feat(web): mode types and ModeProvider (URL-driven)"
```

---

### Task 2.2: ThemeProvider with localStorage persistence

**Files:**
- Create: `web/src/app/ThemeProvider.tsx`, `web/src/components/shared/ThemeToggle.tsx`

- [ ] **Step 1: Create `web/src/app/ThemeProvider.tsx`**

```tsx
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "iexam.theme";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function readInitialTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return "dark";
}

/** Applies the `dark` class on <html> and persists choice to localStorage. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const value: ThemeContextValue = {
    theme,
    setTheme: setThemeState,
    toggle: () => setThemeState((t) => (t === "dark" ? "light" : "dark")),
  };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>");
  return ctx;
}
```

- [ ] **Step 2: Create `web/src/components/shared/ThemeToggle.tsx`**

```tsx
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/app/ThemeProvider";

/** Icon button that toggles dark/light theme. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      onClick={toggle}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add web/src/
git commit -m "feat(web): ThemeProvider with localStorage and ThemeToggle"
```

---

### Task 2.3: ModeBadge (header) component

**Files:**
- Create: `web/src/components/shared/ModeBadge.tsx`

- [ ] **Step 1: Create `web/src/components/shared/ModeBadge.tsx`**

```tsx
import { Badge } from "@/components/ui/badge";
import { useMode } from "@/app/ModeProvider";
import { MODE_LABELS, MODE_SHORT } from "@/lib/types/modes";

/** Header badge showing the active mode (later: opens a switcher dropdown). */
export function ModeBadge() {
  const mode = useMode();
  return (
    <Badge
      variant="secondary"
      title={MODE_LABELS[mode]}
      className="font-mono uppercase tracking-wider"
    >
      {MODE_SHORT[mode]} mode
    </Badge>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/
git commit -m "feat(web): ModeBadge for header"
```

---

### Task 2.4: Header component

**Files:**
- Create: `web/src/components/shared/Header.tsx`

- [ ] **Step 1: Create `web/src/components/shared/Header.tsx`**

```tsx
import { FileText, HelpCircle, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeBadge } from "./ModeBadge";
import { ThemeToggle } from "./ThemeToggle";

/** Top app header. Brand on the left, global actions on the right. */
export function Header() {
  return (
    <header className="h-14 border-b bg-card flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold tracking-tight">
          i<span className="text-primary">EXAM</span>
        </span>
        <ModeBadge />
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          aria-label="View logs"
          title="View logs"
        >
          <FileText className="h-4 w-4" />
          <span className="hidden sm:inline">Logs</span>
        </Button>
        <ThemeToggle />
        <Button variant="ghost" size="icon" aria-label="Help">
          <HelpCircle className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Settings">
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/
git commit -m "feat(web): Header component"
```

---

### Task 2.5: Sidebar component (with disabled-state logic)

**Files:**
- Create: `web/src/components/shared/Sidebar.tsx`

- [ ] **Step 1: Create `web/src/components/shared/Sidebar.tsx`**

```tsx
import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  GaugeCircle,
  PlayCircle,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useMode } from "@/app/ModeProvider";
import { MODE_LABELS } from "@/lib/types/modes";

interface NavItem {
  to: string;
  label: string;
  icon: typeof Upload;
  /** When defined and false, the item is rendered disabled with this tooltip. */
  disabledReason?: string;
}

/** Left navigation. Items adapt to the active mode; disabled items show a tooltip. */
export function Sidebar() {
  const mode = useMode();
  const items: NavItem[] = [
    { to: `/${mode}`, label: "Start", icon: Upload },
    {
      to: `/${mode}/plan`,
      label: "Plan",
      icon: PlayCircle,
      disabledReason: "Available after PDDL is generated on Start",
    },
    {
      to: `/${mode}/metric1`,
      label: "Metric 1",
      icon: GaugeCircle,
      disabledReason: "Available after a plan exists",
    },
    {
      to: `/${mode}/metric2`,
      label: "Metric 2",
      icon: BarChart3,
      disabledReason: "Available after a plan exists",
    },
  ];

  return (
    <aside className="w-56 shrink-0 border-r bg-card flex flex-col">
      <div className="px-4 py-3 border-b">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Mode
        </p>
        <p className="text-sm font-medium">{MODE_LABELS[mode]}</p>
      </div>

      <nav className="flex-1 p-2 space-y-1">
        {items.map((item) =>
          item.disabledReason ? (
            <DisabledNavItem key={item.to} item={item} />
          ) : (
            <ActiveNavItem key={item.to} item={item} />
          ),
        )}
      </nav>

      <div className="px-3 py-3 border-t text-xs text-muted-foreground">
        <p className="uppercase tracking-wider mb-1">Dataset</p>
        <p>No dataset loaded</p>
      </div>
    </aside>
  );
}

function ActiveNavItem({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors",
          isActive
            ? "bg-primary/10 text-primary"
            : "text-foreground hover:bg-muted",
        )
      }
    >
      <Icon className="h-4 w-4" />
      <span>{item.label}</span>
    </NavLink>
  );
}

function DisabledNavItem({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <div
      role="link"
      aria-disabled="true"
      title={item.disabledReason}
      className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground cursor-not-allowed opacity-60"
    >
      <Icon className="h-4 w-4" />
      <span>{item.label}</span>
      <Activity className="h-3 w-3 ml-auto" aria-hidden="true" />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/
git commit -m "feat(web): Sidebar with mode-aware nav and disabled-state tooltips"
```

---

### Task 2.6: AppShell wrapper

**Files:**
- Create: `web/src/app/AppShell.tsx`

- [ ] **Step 1: Create `web/src/app/AppShell.tsx`**

```tsx
import { Outlet } from "react-router-dom";
import { Header } from "@/components/shared/Header";
import { Sidebar } from "@/components/shared/Sidebar";
import { ModeProvider } from "./ModeProvider";

/** Mode-scoped layout: applied to /:mode/* routes via React Router. */
export function AppShell() {
  return (
    <ModeProvider>
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <div className="flex-1 flex overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-auto p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </ModeProvider>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/
git commit -m "feat(web): AppShell layout wrapper"
```

---

### Task 2.7: Router with `/acg` redirect and Start placeholder

**Files:**
- Create: `web/src/app/Router.tsx`, `web/src/modes/acg/pages/Start.tsx`
- Modify: `web/src/App.tsx`, `web/src/main.tsx`

(`react-router-dom` was installed in Task 1.2 — no install needed here.)

- [ ] **Step 1: Create `web/src/modes/acg/pages/Start.tsx`** (placeholder for now; Slice 3 fills it in)

```tsx
/** ACG Start page — placeholder. Slice 3 adds Mode + Source picker UI. */
export default function StartPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Start</h1>
      <p className="text-sm text-muted-foreground">
        Upload network data or load an example to get started. (Picker UI lands in Slice 3.)
      </p>
    </div>
  );
}
```

- [ ] **Step 2: Create `web/src/app/Router.tsx`**

```tsx
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppShell } from "./AppShell";
import StartPage from "@/modes/acg/pages/Start";

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/acg" replace /> },
  {
    path: "/:mode",
    element: <AppShell />,
    children: [
      { index: true, element: <StartPage /> },
      // Plan, Metric1, Metric2, Logs added in later plans
    ],
  },
  {
    path: "*",
    element: (
      <div className="min-h-screen flex items-center justify-center">
        <p>Page not found.</p>
      </div>
    ),
  },
]);

export function Router() {
  return <RouterProvider router={router} />;
}
```

- [ ] **Step 3: Replace `web/src/App.tsx`**

```tsx
import { ThemeProvider } from "@/app/ThemeProvider";
import { Router } from "@/app/Router";

export default function App() {
  return (
    <ThemeProvider>
      <Router />
    </ThemeProvider>
  );
}
```

- [ ] **Step 4: Verify in browser**

```bash
cd ..
./start.sh &
sleep 8
```
Open `http://localhost:5173/` — expect a redirect to `/acg`, with header (iEXAM logo + ACG mode badge + theme toggle), sidebar (Start active, Plan/M1/M2 disabled with tooltip), and Start placeholder text. Click theme toggle and confirm dark/light flips. Reload — theme persists.

```bash
kill %1 || true
```

- [ ] **Step 5: Commit**

```bash
git add web/
git commit -m "feat(web): router with /acg redirect, AppShell wired, Start placeholder"
```

---

### Task 2.8: Frontend test for ThemeProvider

**Files:**
- Create: `web/vitest.config.ts`, `web/src/test/setup.ts`, `web/src/app/ThemeProvider.test.tsx`
- Modify: `web/package.json`

- [ ] **Step 1: Install Vitest + RTL**

```bash
cd web
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

- [ ] **Step 2: Create `web/vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
```

- [ ] **Step 3: Create `web/src/test/setup.ts`**

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 4: Add `test` script to `web/package.json`**

In `"scripts"` add: `"test": "vitest run"` and `"test:watch": "vitest"`.

- [ ] **Step 5: Create `web/src/app/ThemeProvider.test.tsx`**

```tsx
import { describe, expect, it, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, useTheme } from "./ThemeProvider";

function ProbeButton() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} data-testid="probe">
      {theme}
    </button>
  );
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("defaults to dark and adds the dark class to <html>", () => {
    render(
      <ThemeProvider>
        <ProbeButton />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("dark");
    expect(document.documentElement).toHaveClass("dark");
  });

  it("toggles to light, removes the dark class, persists to localStorage", async () => {
    render(
      <ThemeProvider>
        <ProbeButton />
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByTestId("probe"));
    expect(screen.getByTestId("probe")).toHaveTextContent("light");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(window.localStorage.getItem("iexam.theme")).toBe("light");
  });

  it("reads the persisted theme on mount", () => {
    window.localStorage.setItem("iexam.theme", "light");
    render(
      <ThemeProvider>
        <ProbeButton />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("light");
  });
});
```

- [ ] **Step 6: Run the test**

```bash
npm test
```
Expected: 3 tests pass.

- [ ] **Step 7: Commit**

```bash
cd ..
git add web/
git commit -m "test(web): ThemeProvider — default, toggle persistence, restore from storage"
```

---

## Slice 3 — Mode Selector + Source Picker UI

End state: Visiting `/acg` shows the Mode selector (3 cards, ACG selected, RG/SG disabled with "Coming soon" badge) and the Data-source picker (2 cards: "New Network Data" and "Use Example Data"). Clicking a source card reveals a placeholder telling the user the next slice will add the actual upload/example UI; "← Change source" returns to the picker. No backend interaction.

### Task 3.1: ModeSelector component

**Files:**
- Create: `web/src/modes/acg/components/start/ModeSelector.tsx`

- [ ] **Step 1: Create `web/src/modes/acg/components/start/ModeSelector.tsx`**

```tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { ENABLED_MODES, MODE_LABELS, MODE_SHORT, MODES, type Mode } from "@/lib/types/modes";

interface Props {
  selected: Mode;
}

/**
 * Mode selector with three cards. Only modes in `ENABLED_MODES` are clickable.
 * For now ACG is the only enabled mode; the control exists to establish the
 * visual pattern for when RG/SG come online.
 */
export function ModeSelector({ selected }: Props) {
  return (
    <section aria-labelledby="mode-selector-title">
      <h2 id="mode-selector-title" className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
        Mode
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {MODES.map((mode) => (
          <ModeCard
            key={mode}
            mode={mode}
            selected={mode === selected}
            enabled={ENABLED_MODES.includes(mode)}
          />
        ))}
      </div>
    </section>
  );
}

function ModeCard({
  mode,
  selected,
  enabled,
}: {
  mode: Mode;
  selected: boolean;
  enabled: boolean;
}) {
  return (
    <Card
      aria-disabled={!enabled}
      aria-pressed={selected}
      className={cn(
        "transition-colors",
        enabled
          ? selected
            ? "border-primary ring-1 ring-primary"
            : "hover:border-primary/50 cursor-pointer"
          : "opacity-60 cursor-not-allowed",
      )}
    >
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono uppercase tracking-wider">
          {MODE_SHORT[mode]}
        </CardTitle>
        {!enabled && <Badge variant="secondary">Coming soon</Badge>}
        {selected && enabled && <Badge>Active</Badge>}
      </CardHeader>
      <CardContent>
        <p className="text-sm text-foreground">{MODE_LABELS[mode]}</p>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/
git commit -m "feat(web): ModeSelector (ACG enabled, RG/SG disabled placeholders)"
```

---

### Task 3.2: SourcePicker component

**Files:**
- Create: `web/src/modes/acg/components/start/SourcePicker.tsx`

- [ ] **Step 1: Create the component**

```tsx
import { FilePlus2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type DataSource = "new" | "example";

interface Props {
  selected: DataSource | null;
  onSelect: (source: DataSource) => void;
}

/** Two-card picker: upload custom data or load a bundled example. */
export function SourcePicker({ selected, onSelect }: Props) {
  return (
    <section aria-labelledby="source-picker-title">
      <h2
        id="source-picker-title"
        className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3"
      >
        Data source
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <SourceCard
          icon={<FilePlus2 className="h-5 w-5 text-primary" />}
          title="New Network Data"
          description="Upload your own 4 JSON files (nodes, edges, CVEs, CVE-in-node)."
          ctaLabel="Choose"
          isSelected={selected === "new"}
          onClick={() => onSelect("new")}
        />
        <SourceCard
          icon={<Package className="h-5 w-5 text-primary" />}
          title="Use Example Data"
          description="Load a bundled sample network — perfect for testing and demos."
          ctaLabel="Choose"
          isSelected={selected === "example"}
          onClick={() => onSelect("example")}
        />
      </div>
    </section>
  );
}

function SourceCard({
  icon,
  title,
  description,
  ctaLabel,
  isSelected,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  ctaLabel: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <Card
      className={`transition-colors ${
        isSelected ? "border-primary ring-1 ring-primary" : "hover:border-primary/50"
      }`}
    >
      <CardHeader className="flex-row items-center gap-3 space-y-0">
        {icon}
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{description}</p>
        <Button onClick={onClick} variant={isSelected ? "default" : "outline"}>
          {ctaLabel}
        </Button>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/
git commit -m "feat(web): SourcePicker (New Network Data / Use Example Data)"
```

---

### Task 3.3: Wire Start page to use the new components

**Files:**
- Modify: `web/src/modes/acg/pages/Start.tsx`

- [ ] **Step 1: Replace `web/src/modes/acg/pages/Start.tsx`**

```tsx
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeSelector } from "@/modes/acg/components/start/ModeSelector";
import { SourcePicker, type DataSource } from "@/modes/acg/components/start/SourcePicker";

/**
 * ACG Start page.
 *
 * Slice 3 scope: Mode selector + Source picker UI only. Selecting a source
 * shows a placeholder explaining that the next slice (Plan 2) wires up the
 * actual upload / example loaders.
 */
export default function StartPage() {
  const [source, setSource] = useState<DataSource | null>(null);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Start</h1>
        <p className="text-sm text-muted-foreground">
          Pick a mode and a data source to begin a new analysis.
        </p>
      </header>

      <ModeSelector selected="acg" />

      {source === null ? (
        <SourcePicker selected={source} onSelect={setSource} />
      ) : (
        <NextStepPlaceholder source={source} onChangeSource={() => setSource(null)} />
      )}
    </div>
  );
}

function NextStepPlaceholder({
  source,
  onChangeSource,
}: {
  source: DataSource;
  onChangeSource: () => void;
}) {
  const label = source === "new" ? "New Network Data" : "Use Example Data";
  return (
    <section className="rounded-lg border bg-card p-6 space-y-3">
      <button
        type="button"
        onClick={onChangeSource}
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3 w-3" />
        Change source
      </button>
      <h3 className="text-base font-medium">Selected: {label}</h3>
      <p className="text-sm text-muted-foreground">
        The upload and example-loader UI lands in the next plan (functional
        Start page). The picker on this page is hooked up; everything
        downstream is intentionally a placeholder for now.
      </p>
      <Button disabled variant="outline">
        Continue (disabled — coming in Plan 2)
      </Button>
    </section>
  );
}
```

- [ ] **Step 2: Smoke-test in browser**

```bash
cd ..
./start.sh &
sleep 8
```
Visit `http://localhost:5173/`. Confirm: redirect to `/acg`; mode selector shows ACG active and RG/SG disabled; source picker shows two cards; click "Choose" on either — placeholder appears with "← Change source"; clicking that returns to the picker. Theme toggle still works.

```bash
kill %1 || true
```

- [ ] **Step 3: Commit**

```bash
git add web/
git commit -m "feat(web): Start page wires ModeSelector + SourcePicker with change-source flow"
```

---

### Task 3.4: Frontend test for SourcePicker

**Files:**
- Create: `web/src/modes/acg/components/start/SourcePicker.test.tsx`

- [ ] **Step 1: Create the test**

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SourcePicker } from "./SourcePicker";

describe("SourcePicker", () => {
  it("renders both source options", () => {
    render(<SourcePicker selected={null} onSelect={() => {}} />);
    expect(screen.getByText("New Network Data")).toBeInTheDocument();
    expect(screen.getByText("Use Example Data")).toBeInTheDocument();
  });

  it("calls onSelect with 'new' when the upload card is chosen", async () => {
    const onSelect = vi.fn();
    render(<SourcePicker selected={null} onSelect={onSelect} />);
    const buttons = screen.getAllByRole("button", { name: /choose/i });
    await userEvent.click(buttons[0]);
    expect(onSelect).toHaveBeenCalledWith("new");
  });

  it("calls onSelect with 'example' when the example card is chosen", async () => {
    const onSelect = vi.fn();
    render(<SourcePicker selected={null} onSelect={onSelect} />);
    const buttons = screen.getAllByRole("button", { name: /choose/i });
    await userEvent.click(buttons[1]);
    expect(onSelect).toHaveBeenCalledWith("example");
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd web
npm test
```
Expected: ThemeProvider tests + 3 SourcePicker tests pass.

- [ ] **Step 3: Commit**

```bash
cd ..
git add web/
git commit -m "test(web): SourcePicker — renders both options, fires onSelect"
```

---

### Task 3.5: Slice 3 wrap — quick docs note

**Files:**
- Create: `docs/pages/start.md`

- [ ] **Step 1: Create `docs/pages/start.md`** (initial pass; expanded in Plan 2)

```markdown
# Start Page

URL: `/acg` (also `/rg`, `/sg` once implemented)

## Purpose

Entry point for an iEXAM session. The user picks an operating mode and chooses how to provide network data, then proceeds through the rest of the ACG pipeline (Plan → Metric 1 → Metric 2).

## State (Plan 1 scope)

| State | Description | Trigger |
|---|---|---|
| `picking-source` | Mode selector visible, source picker visible | Initial load |
| `source-chosen` | Mode selector visible, "next-step placeholder" visible | User clicked "Choose" on a source card |

The "Change source" link returns to `picking-source`. No persistence to backend in Plan 1.

## Components (Plan 1)

- `ModeSelector` — three cards (ACG enabled, RG/SG disabled with "Coming soon").
- `SourcePicker` — two cards ("New Network Data", "Use Example Data").

## API calls (Plan 1)

None on Start page (other than `/api/health` at app boot, owned by `App.tsx`).

## Next plan

The functional Start page (Plan 2) introduces:
- 4-slot uploader with schema validation and canonical-filename normalization.
- Example loader (`input_data/`).
- Cytoscape graph preview.
- Explicit "Generate PDDL" with download / view actions.
- Continue-to-Plan CTA and sidebar unlock.
```

- [ ] **Step 2: Commit**

```bash
git add docs/pages/start.md
git commit -m "docs(start): initial start.md (Plan 1 scope)"
```

---

## Final Verification (run before declaring done)

- [ ] **Backend tests pass**

```bash
source .iEXAM/bin/activate
python -m pytest api/tests -v
```
Expected: all green.

- [ ] **Frontend tests pass**

```bash
cd web && npm test && cd ..
```
Expected: all green.

- [ ] **End-to-end smoke**

```bash
./start.sh &
sleep 10
```

Manually verify in browser at `http://localhost:5173`:
1. Redirects to `/acg`.
2. Header shows "iEXAM" + "ACG MODE" badge + theme toggle + Logs/Help/Settings buttons.
3. Sidebar shows: Mode label, Start (active, highlighted), Plan / Metric 1 / Metric 2 (disabled, tooltip on hover), "Dataset: No dataset loaded" footer.
4. Main area shows Mode selector (ACG active, RG/SG disabled "Coming soon") and Source picker (2 cards).
5. Click "Choose" on either card — placeholder appears with "← Change source".
6. Click "← Change source" — returns to picker.
7. Toggle theme — flips dark/light.
8. Reload — theme persists.
9. `curl http://127.0.0.1:8000/api/health` returns `{"status":"ok","service":"iexam-api"}`.

```bash
kill %1 || true
```

- [ ] **Mark Plan 1 complete and queue Plan 2**

The next plan covers Slices 4–9: upload backend + frontend, example loader, graph preview, PDDL generate/download, Continue CTA, full docs and tests.

---

## Notes for the Implementer

- **Don't touch `Frontend/`, `Server/`, or `Backend/`.** They are reference-only during the rebuild. The legacy app keeps working if booted manually.
- **Commits are deliberate and small.** Don't bundle multiple tasks into one commit — the granularity above is intentional so a bad change can be reverted cleanly.
- **If a `shadcn add` command fails** because of a network or Node version issue, fall back to copying the relevant component from <https://ui.shadcn.com/docs/components/{name}>. shadcn components are MIT-licensed, your code.
- **Don't add ESLint / Prettier configs** in this plan — Vite ships sensible defaults and the project doesn't have a lint convention yet. Add it as its own slice later if desired.
- **`pydantic2ts` and TanStack Query** are mentioned in the spec but are not used yet (no schemas to share, no cached server data on this page). They land in Plan 2.
