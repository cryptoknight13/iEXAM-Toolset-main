# CLEANUP.md — i-EXAM Phase 0 Findings

All findings are advisory for Phase 1. Do not delete anything during Phase 0.

## Summary (fill in at end of Task 7)

| Category | Count |
|---|---|
| Duplicate routes | _ |
| Dead Python files | _ |
| Dead JS/JSX files | _ |
| Unused pip deps | _ |
| Unused npm deps | _ |
| Stale scripts / misnamed files | _ |

---

## Backend routes (from Task 4)

| Method | Path | Handler | File:Line | Duplicate? | Frontend caller |
|---|---|---|---|---|---|
| <!-- filled in during Task 4 --> | | | | | |

---

## Backend Python files (from Task 5)

### Live files (imported or invoked via `subprocess.run()`)

- <!-- filled in during Task 5 -->

### Dead files (no reference found)

- <!-- filled in during Task 5 -->

---

## Frontend JS/JSX files (from Task 6)

### Reachable files (imported transitively from `Frontend/src/App.js` or `index.js`)

- <!-- filled in during Task 6 -->

### Unreachable files

- <!-- filled in during Task 6 -->

---

## Dependencies (from Task 7)

### Unused `requirements.txt` entries

- <!-- filled in during Task 7 -->

### Unused `package.json` dependencies

- <!-- filled in during Task 7 -->

---

## Config / misc files (from Task 7)

- <!-- filled in during Task 7 — e.g. `dockerignore` (missing dot), `reset_metrics.sh` (all content commented out), `pathcheck.py`, Dockerfile issues, docker-compose.yml issues -->
