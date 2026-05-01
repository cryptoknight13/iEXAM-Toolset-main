import { apiFetch } from "./client";

export interface HealthResponse {
  status: "ok";
  service: string;
}

/** Fetch /api/health. Used to verify backend connectivity at boot. */
export function getHealth(): Promise<HealthResponse> {
  return apiFetch<HealthResponse>("/api/health");
}
