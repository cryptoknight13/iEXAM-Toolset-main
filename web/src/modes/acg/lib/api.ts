/**
 * TanStack Query hooks for the ACG dataset endpoints.
 *
 * Why one place: every component that reads the dataset shares the same
 * cache key, so a successful upload anywhere invalidates everywhere.
 */
import { useEffect, useRef, useState } from "react";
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

export interface M1ResultsData {
  explanation: string;
  cves: string[];
  failures: { action: string; predicate: string }[];
}

export function useM1Results(enabled: boolean) {
  return useQuery<M1ResultsData, ApiError>({
    queryKey: METRIC1_RESULTS_KEY,
    queryFn: () => apiFetch<M1ResultsData>("/api/acg/metric1/results"),
    enabled,
    retry: false,
  });
}

export interface M1StepState {
  status: "pending" | "started" | "completed" | "error";
  returncode?: number;
  stderr_tail?: string;
  error?: string;
}

const M1_STEP_ORDER: Array<"solutions" | "validation" | "explanations" | "cves"> = [
  "solutions",
  "validation",
  "explanations",
  "cves",
];

export interface UseM1AnalysisStream {
  steps: Record<(typeof M1_STEP_ORDER)[number], M1StepState>;
  done: boolean;
  active: boolean;
  start: () => void;
}

export function useM1AnalysisStream(): UseM1AnalysisStream {
  const [steps, setSteps] = useState(() =>
    Object.fromEntries(
      M1_STEP_ORDER.map((s) => [s, { status: "pending" } as M1StepState]),
    ) as Record<(typeof M1_STEP_ORDER)[number], M1StepState>,
  );
  const [done, setDone] = useState(false);
  const [active, setActive] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  const start = () => {
    esRef.current?.close();
    setSteps(
      Object.fromEntries(
        M1_STEP_ORDER.map((s) => [s, { status: "pending" } as M1StepState]),
      ) as Record<(typeof M1_STEP_ORDER)[number], M1StepState>,
    );
    setDone(false);
    setActive(true);

    void streamAnalyze(({ event, data }) => {
      if (event === "step") {
        setSteps((prev) => ({
          ...prev,
          [data.step]: {
            status: data.status,
            returncode: data.returncode ?? undefined,
            stderr_tail: data.stderr_tail,
            error: data.error ?? undefined,
          },
        }));
        if (data.status === "error") setActive(false);
      } else if (event === "done") {
        setDone(true);
        setActive(false);
      }
    });
  };

  useEffect(() => () => esRef.current?.close(), []);

  return { steps, done, active, start };
}

async function streamAnalyze(
  onEvent: (e: { event: string; data: any }) => void,
): Promise<void> {
  return streamSse("/api/acg/metric1/analyze", "solutions", onEvent);
}

async function streamSse(
  url: string,
  errorStep: string,
  onEvent: (e: { event: string; data: any }) => void,
): Promise<void> {
  const res = await fetch(url, { method: "POST" });
  if (!res.ok || !res.body) {
    onEvent({
      event: "step",
      data: { step: errorStep, status: "error", error: `HTTP ${res.status}` },
    });
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const event = /^event:\s*(.+)$/m.exec(chunk)?.[1]?.trim();
      const data = /^data:\s*(.+)$/m.exec(chunk)?.[1]?.trim();
      if (event && data) {
        try {
          onEvent({ event, data: JSON.parse(data) });
        } catch {
          // ignore malformed chunk
        }
      }
    }
  }
}

const METRIC2_CANDIDATES_KEY = ["acg", "metric2", "candidates"] as const;
const METRIC2_OPTIONS_KEY = ["acg", "metric2", "options"] as const;
const METRIC2_RESULTS_KEY = ["acg", "metric2", "results"] as const;
const METRIC2_GRAPH_KEY = ["acg", "metric2", "graph"] as const;

export function useM2Graph(enabled: boolean) {
  return useQuery<GraphPayload, ApiError>({
    queryKey: METRIC2_GRAPH_KEY,
    queryFn: () => apiFetch<GraphPayload>("/api/acg/metric2/graph"),
    enabled,
    retry: false,
  });
}

export interface M2Candidates {
  nodes: string[];
  goal: string | null;
}

export function useM2Candidates(enabled: boolean) {
  return useQuery<M2Candidates, ApiError>({
    queryKey: METRIC2_CANDIDATES_KEY,
    queryFn: () => apiFetch<M2Candidates>("/api/acg/metric2/candidates"),
    enabled,
    retry: false,
  });
}

export function useSetM2InitialState() {
  const qc = useQueryClient();
  return useMutation<{ saved: boolean }, ApiError, string[]>({
    mutationFn: (nodes) =>
      apiFetch<{ saved: boolean }>("/api/acg/metric2/initial-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodes }),
      }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: METRIC2_OPTIONS_KEY });
      qc.removeQueries({ queryKey: METRIC2_RESULTS_KEY });
      qc.invalidateQueries({ queryKey: METRIC2_GRAPH_KEY });
      qc.removeQueries({ queryKey: ["acg", "metric2", "initial-plan"] });
    },
  });
}

export function useSetHeuristicM2() {
  return useMutation<{ saved: boolean }, ApiError, "with" | "without">({
    mutationFn: (choice) =>
      apiFetch<{ saved: boolean }>("/api/acg/metric2/heuristic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      }),
  });
}

export interface M2OptionsData {
  options: { label: string; raw: string }[];
}

export function useM2Options(enabled: boolean) {
  return useQuery<M2OptionsData, ApiError>({
    queryKey: METRIC2_OPTIONS_KEY,
    queryFn: () => apiFetch<M2OptionsData>("/api/acg/metric2/options"),
    enabled,
    retry: false,
  });
}

export function useSetM2Option() {
  return useMutation<{ saved: boolean }, ApiError, string>({
    mutationFn: (raw) =>
      apiFetch<{ saved: boolean }>("/api/acg/metric2/option", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw }),
      }),
  });
}

export interface M2PlanStep {
  index: number;
  action: string;
}

export interface M2PlanHighlights {
  node_ids: string[];
  edge_ids: string[];
  cve_ids: string[];
}

export interface M2ResultsData {
  explanation: string;
  initial_plan: M2PlanStep[];
  final_plan: M2PlanStep[];
  initial_cost: number | null;
  final_cost: number | null;
  initial_highlights: M2PlanHighlights;
  final_highlights: M2PlanHighlights;
}

export function useM2Results(enabled: boolean) {
  return useQuery<M2ResultsData, ApiError>({
    queryKey: METRIC2_RESULTS_KEY,
    queryFn: () => apiFetch<M2ResultsData>("/api/acg/metric2/results"),
    enabled,
    retry: false,
  });
}

const METRIC2_INITIAL_PLAN_KEY = ["acg", "metric2", "initial-plan"] as const;
const METRIC2_INITIAL_PLAN_EXPLAIN_KEY = [
  "acg",
  "metric2",
  "initial-plan",
  "explain",
] as const;

export interface M2InitialPlanData {
  steps: M2PlanStep[];
  cost: number | null;
  highlights: M2PlanHighlights;
}

export function useM2InitialPlan(enabled: boolean) {
  return useQuery<M2InitialPlanData, ApiError>({
    queryKey: METRIC2_INITIAL_PLAN_KEY,
    queryFn: () => apiFetch<M2InitialPlanData>("/api/acg/metric2/initial-plan"),
    enabled,
    retry: false,
  });
}

export function useExplainM2InitialPlan() {
  const qc = useQueryClient();
  return useMutation<{ explanation: string }, ApiError, void>({
    mutationFn: () =>
      apiFetch<{ explanation: string }>(
        "/api/acg/metric2/initial-plan/explain",
        { method: "POST" },
      ),
    onSuccess: (data) => {
      qc.setQueryData(METRIC2_INITIAL_PLAN_EXPLAIN_KEY, data);
    },
  });
}

export function useCachedM2InitialPlanExplanation() {
  return useQuery<{ explanation: string } | null, ApiError>({
    queryKey: METRIC2_INITIAL_PLAN_EXPLAIN_KEY,
    queryFn: async () => null,
    enabled: false,
    initialData: null,
  });
}

export interface M2StepState {
  status: "pending" | "started" | "completed" | "error";
  returncode?: number;
  stderr_tail?: string;
  error?: string;
}

const M2_ANALYZE_STEPS = ["options_main", "options_normalize"] as const;
const M2_CONTINUE_STEPS = ["solutions", "validation", "explanations"] as const;

export interface UseM2Stream<S extends string> {
  steps: Record<S, M2StepState>;
  done: boolean;
  active: boolean;
  start: () => void;
}

function makeStreamHook<S extends string>(
  url: string,
  stepOrder: readonly S[],
): () => UseM2Stream<S> {
  return function useStream(): UseM2Stream<S> {
    const initial = () =>
      Object.fromEntries(
        stepOrder.map((s) => [s, { status: "pending" } as M2StepState]),
      ) as Record<S, M2StepState>;
    const [steps, setSteps] = useState(initial);
    const [done, setDone] = useState(false);
    const [active, setActive] = useState(false);

    const start = () => {
      setSteps(initial());
      setDone(false);
      setActive(true);
      void streamSse(url, stepOrder[0], ({ event, data }) => {
        if (event === "step") {
          setSteps((prev) => ({
            ...prev,
            [data.step]: {
              status: data.status,
              returncode: data.returncode ?? undefined,
              stderr_tail: data.stderr_tail,
              error: data.error ?? undefined,
            },
          }));
          if (data.status === "error") setActive(false);
        } else if (event === "done") {
          setDone(true);
          setActive(false);
        }
      });
    };

    return { steps, done, active, start };
  };
}

export const useM2AnalyzeStream = makeStreamHook(
  "/api/acg/metric2/analyze",
  M2_ANALYZE_STEPS,
);
export const useM2ContinueStream = makeStreamHook(
  "/api/acg/metric2/continue",
  M2_CONTINUE_STEPS,
);
