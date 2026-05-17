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
  GraphPayload,
  PddlFile,
  PddlGenerateResponse,
  PddlKind,
  SlotName,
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
