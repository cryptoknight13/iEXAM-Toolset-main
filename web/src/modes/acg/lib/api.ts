/**
 * TanStack Query hooks for the ACG dataset endpoints.
 *
 * Why one place: every component that reads the dataset shares the same
 * cache key, so a successful upload anywhere invalidates everywhere.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api/client";
import type {
  DatasetStatus,
  ExamplesList,
  GoalsList,
  GraphPayload,
  PddlFile,
  PddlGenerateResponse,
  PddlKind,
  PlanExplanation,
  PlanResult,
  SlotName,
  TopKResult,
  UploadResponse,
} from "./schemas";

const DATASET_KEY = ["acg", "dataset"] as const;

async function uploadFileToSlot(slot: SlotName, file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/acg/upload/${slot}`, { method: "POST", body: form });
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      throw new ApiError(res.status, text, `Non-JSON response (${res.status})`);
    }
  }
  if (!res.ok) throw new ApiError(res.status, body);
  return body as UploadResponse;
}

export function useDataset() {
  return useQuery<DatasetStatus, ApiError>({
    queryKey: DATASET_KEY,
    queryFn: () => apiFetch<DatasetStatus>("/api/acg/dataset"),
  });
}

export function useUploadSlot() {
  const qc = useQueryClient();
  return useMutation<
    UploadResponse,
    ApiError,
    { slot: SlotName; file: File }
  >({
    mutationFn: ({ slot, file }) => uploadFileToSlot(slot, file),
    onSuccess: (response) => {
      qc.setQueryData<DatasetStatus>(DATASET_KEY, response.dataset);
      qc.invalidateQueries({ queryKey: ["acg", "graph"] });
      qc.invalidateQueries({ queryKey: ["acg", "pddl"] });
    },
  });
}

export function useResetDataset() {
  const qc = useQueryClient();
  return useMutation<DatasetStatus, ApiError, void>({
    mutationFn: () =>
      apiFetch<DatasetStatus>("/api/acg/dataset/reset", { method: "POST" }),
    onSuccess: (status) => {
      qc.setQueryData<DatasetStatus>(DATASET_KEY, status);
      qc.invalidateQueries({ queryKey: ["acg", "graph"] });
      qc.invalidateQueries({ queryKey: ["acg", "pddl"] });
    },
  });
}

export function useExamples() {
  return useQuery<ExamplesList, ApiError>({
    queryKey: ["acg", "examples"],
    queryFn: () => apiFetch<ExamplesList>("/api/acg/examples"),
  });
}

export function useLoadExample() {
  const qc = useQueryClient();
  return useMutation<DatasetStatus, ApiError, string>({
    mutationFn: (name) =>
      apiFetch<DatasetStatus>(`/api/acg/upload/example/${name}`, { method: "POST" }),
    onSuccess: (status) => {
      qc.setQueryData<DatasetStatus>(DATASET_KEY, status);
      qc.invalidateQueries({ queryKey: ["acg", "graph"] });
      qc.invalidateQueries({ queryKey: ["acg", "pddl"] });
    },
  });
}

export function useGeneratePddl() {
  const qc = useQueryClient();
  return useMutation<PddlGenerateResponse, ApiError, void>({
    mutationFn: () =>
      apiFetch<PddlGenerateResponse>("/api/acg/pddl/generate", { method: "POST" }),
    onSuccess: (res) => {
      qc.setQueryData<DatasetStatus>(DATASET_KEY, res.dataset);
      qc.invalidateQueries({ queryKey: ["acg", "pddl"] });
      qc.removeQueries({ queryKey: OPTIMAL_PLAN_KEY });
      qc.removeQueries({ queryKey: TOPK_KEY });
      qc.removeQueries({ queryKey: TOPK_EXPLANATION_KEY });
    },
  });
}

export function usePddlFile(kind: PddlKind, enabled: boolean) {
  return useQuery<PddlFile, ApiError>({
    queryKey: ["acg", "pddl", kind],
    queryFn: () => apiFetch<PddlFile>(`/api/acg/pddl/${kind}`),
    enabled,
  });
}

export function pddlDownloadUrl(kind: PddlKind): string {
  return `/api/acg/pddl/${kind}/download`;
}

export function useGraph(enabled: boolean) {
  return useQuery<GraphPayload, ApiError>({
    queryKey: ["acg", "graph"],
    queryFn: () => apiFetch<GraphPayload>("/api/acg/graph"),
    enabled,
  });
}

const GOALS_KEY = ["acg", "plan", "goals"] as const;
const OPTIMAL_PLAN_KEY = ["acg", "plan", "optimal"] as const;
const TOPK_KEY = ["acg", "plan", "topk"] as const;
const TOPK_EXPLANATION_KEY = ["acg", "plan", "topk", "explanation"] as const;

export function useGoals(enabled: boolean) {
  return useQuery<GoalsList, ApiError>({
    queryKey: GOALS_KEY,
    queryFn: () => apiFetch<GoalsList>("/api/acg/plan/goals"),
    enabled,
  });
}

export function useSetGoal() {
  const qc = useQueryClient();
  return useMutation<GoalsList, ApiError, string>({
    mutationFn: (goal) =>
      apiFetch<GoalsList>("/api/acg/plan/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      }),
    onSuccess: (data) => {
      qc.setQueryData<GoalsList>(GOALS_KEY, data);
      qc.removeQueries({ queryKey: OPTIMAL_PLAN_KEY });
      qc.removeQueries({ queryKey: TOPK_KEY });
      qc.removeQueries({ queryKey: TOPK_EXPLANATION_KEY });
      qc.removeQueries({ queryKey: ["acg", "metric1"] });
    },
  });
}

export function useOptimalPlan(enabled: boolean) {
  return useQuery<PlanResult, ApiError>({
    queryKey: OPTIMAL_PLAN_KEY,
    queryFn: () => apiFetch<PlanResult>("/api/acg/plan/optimal"),
    enabled,
    retry: false,
  });
}

export function useRunOptimalPlan() {
  const qc = useQueryClient();
  return useMutation<PlanResult, ApiError, void>({
    mutationFn: () =>
      apiFetch<PlanResult>("/api/acg/plan/optimal", { method: "POST" }),
    onSuccess: (plan) => {
      qc.setQueryData<PlanResult>(OPTIMAL_PLAN_KEY, plan);
      qc.removeQueries({ queryKey: ["acg", "plan", "explanation"] });
    },
  });
}

const EXPLANATION_KEY = ["acg", "plan", "explanation"] as const;

export function useCachedExplanation(enabled: boolean) {
  return useQuery<PlanExplanation, ApiError>({
    queryKey: EXPLANATION_KEY,
    queryFn: () => apiFetch<PlanExplanation>("/api/acg/plan/optimal/explain"),
    enabled,
    retry: false,
  });
}

export function useGenerateExplanation() {
  const qc = useQueryClient();
  return useMutation<PlanExplanation, ApiError, void>({
    mutationFn: () =>
      apiFetch<PlanExplanation>("/api/acg/plan/optimal/explain", {
        method: "POST",
      }),
    onSuccess: (exp) => {
      qc.setQueryData<PlanExplanation>(EXPLANATION_KEY, exp);
    },
  });
}

export function useTopK(enabled: boolean) {
  return useQuery<TopKResult, ApiError>({
    queryKey: TOPK_KEY,
    queryFn: () => apiFetch<TopKResult>("/api/acg/plan/topk"),
    enabled,
    retry: false,
  });
}

export function useRunTopK() {
  const qc = useQueryClient();
  return useMutation<TopKResult, ApiError, number>({
    mutationFn: (k) =>
      apiFetch<TopKResult>("/api/acg/plan/topk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ k }),
      }),
    onSuccess: (result) => {
      qc.setQueryData<TopKResult>(TOPK_KEY, result);
      qc.removeQueries({ queryKey: TOPK_EXPLANATION_KEY });
    },
  });
}

export function useTopKExplanation(index: number, enabled: boolean) {
  return useQuery<PlanExplanation, ApiError>({
    queryKey: [...TOPK_EXPLANATION_KEY, index],
    queryFn: () =>
      apiFetch<PlanExplanation>(`/api/acg/plan/topk/${index}/explain`),
    enabled,
    retry: false,
  });
}

export function useGenerateTopKExplanation() {
  const qc = useQueryClient();
  return useMutation<PlanExplanation, ApiError, number>({
    mutationFn: (index) =>
      apiFetch<PlanExplanation>(`/api/acg/plan/topk/${index}/explain`, {
        method: "POST",
      }),
    onSuccess: (exp, index) => {
      qc.setQueryData<PlanExplanation>([...TOPK_EXPLANATION_KEY, index], exp);
    },
  });
}

const METRIC1_OPTIONS_KEY = ["acg", "metric1", "options"] as const;
const METRIC1_RESULTS_KEY = ["acg", "metric1", "results"] as const;

export function usePrepareM1() {
  const qc = useQueryClient();
  return useMutation<{ ready: boolean }, ApiError, void>({
    mutationFn: () =>
      apiFetch<{ ready: boolean }>("/api/acg/metric1/prepare", { method: "POST" }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: METRIC1_OPTIONS_KEY });
      qc.removeQueries({ queryKey: METRIC1_RESULTS_KEY });
    },
  });
}

export function useSetHeuristicM1() {
  const qc = useQueryClient();
  return useMutation<{ saved: boolean }, ApiError, "with" | "without">({
    mutationFn: (choice) =>
      apiFetch<{ saved: boolean }>("/api/acg/metric1/heuristic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: METRIC1_OPTIONS_KEY });
      qc.removeQueries({ queryKey: METRIC1_RESULTS_KEY });
    },
  });
}

export function useGenerateM1Options() {
  const qc = useQueryClient();
  return useMutation<{ options: { label: string; raw: string }[] }, ApiError, void>({
    mutationFn: () =>
      apiFetch<{ options: { label: string; raw: string }[] }>(
        "/api/acg/metric1/options",
        { method: "POST" },
      ),
    onSuccess: (data) => {
      qc.setQueryData(METRIC1_OPTIONS_KEY, data);
    },
  });
}

export function useM1Options() {
  return useQuery<{ options: { label: string; raw: string }[] }, ApiError>({
    queryKey: METRIC1_OPTIONS_KEY,
    queryFn: () =>
      apiFetch<{ options: { label: string; raw: string }[] }>(
        "/api/acg/metric1/options",
        { method: "POST" },
      ),
    enabled: false,
  });
}

export function useSetM1Option() {
  return useMutation<{ saved: boolean }, ApiError, string>({
    mutationFn: (raw) =>
      apiFetch<{ saved: boolean }>("/api/acg/metric1/option", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw }),
      }),
  });
}

export function useM1Results(enabled: boolean) {
  return useQuery<{ explanation: string; cves: string[] }, ApiError>({
    queryKey: METRIC1_RESULTS_KEY,
    queryFn: () =>
      apiFetch<{ explanation: string; cves: string[] }>(
        "/api/acg/metric1/results",
      ),
    enabled,
    retry: false,
  });
}
