# API_CONTRACT.md — i-EXAM v2 Draft API

**Status:** Draft. Locked at the end of Phase 0. Phase 1 (backend) and Phase 3 (frontend) both build against this.

**Base URL:** `/api/v2`

**Error envelope (applies to every non-2xx response):**

```json
{
  "error": {
    "code": "string — machine-readable identifier, e.g. MISSING_GOAL",
    "message": "string — human-readable explanation",
    "details": { "optional": "object with per-field info" }
  }
}
```

**Success envelope:** endpoints return their payload directly in the body. No `{"success": true, ...}` wrapper.

---

## Endpoints (filled in during Task 13)

<!-- One ### section per endpoint. Template: -->

### `POST /api/v2/uploads` — example (delete when replaced)

Replaces legacy `/api/upload`.

- **Purpose:** Upload the 4 network JSON files in a single multipart request.
- **Request:** `multipart/form-data` with fields `node_data_file`, `connectivity_data_file`, `cve_data_file`, `node_cve_data_file`, each `application/json`.
- **Response 200:**
  ```json
  {
    "analysis_id": "uuid",
    "uploaded": [
      { "name": "node-data.json", "bytes": 1234 }
    ]
  }
  ```
- **Response 400:** `VALIDATION_FAILED` if any file is not valid JSON or missing required keys.
- **Used by flow(s):** Flow 1.
- **Legacy equivalent:** `POST /api/upload` in `Server/main.py:89`.
