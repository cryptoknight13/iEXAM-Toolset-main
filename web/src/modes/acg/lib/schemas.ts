/**
 * ACG Start-page schemas (frontend mirror of api/schemas/acg/start.py).
 *
 * Used for instant-feedback validation on file drop; the backend re-validates
 * on `POST /api/acg/upload/{slot}` (defense in depth). Keep these in lock-step
 * with the Pydantic models — a future codegen step (pydantic2ts) is tracked
 * but not yet wired up.
 */
import { z } from "zod";

export const SLOT_NAMES = ["nodes", "edges", "cves", "cve_in_node"] as const;
export type SlotName = (typeof SLOT_NAMES)[number];

export const SLOT_LABEL: Record<SlotName, string> = {
  nodes: "Network Nodes",
  edges: "Connectivity Edges",
  cves: "CVE Data",
  cve_in_node: "CVE-in-Node Mapping",
};

export const CANONICAL_FILENAME: Record<SlotName, string> = {
  nodes: "node-data.json",
  edges: "connectivity-edge.json",
  cves: "cve-data.json",
  cve_in_node: "cve-in-node.json",
};

const nodeRecord = z
  .object({
    name: z.string(),
    IP: z.string(),
    location: z.string(),
    internet: z.string(),
    label: z.string(),
    port: z.string().optional(),
    protocol: z.string().optional(),
  })
  .passthrough();

const cveRecord = z
  .object({
    "cve-id": z.string(),
    cvss_score: z.number(),
  })
  .passthrough();

const edgeTuple = z.tuple([z.string(), z.string()]);

const nodesFile = z.record(z.string(), nodeRecord);
const edgesFile = z.record(z.string(), edgeTuple);
const cvesFile = z.record(z.string(), cveRecord);
const cveInNodeFile = z.record(z.string(), z.array(z.string()));

export const SLOT_SCHEMA: Record<SlotName, z.ZodType<unknown>> = {
  nodes: nodesFile,
  edges: edgesFile,
  cves: cvesFile,
  cve_in_node: cveInNodeFile,
};

export interface SlotStats {
  count: number;
  saved_as: string;
}

export interface SlotState {
  filled: boolean;
  stats: SlotStats | null;
}

export interface ConsistencyIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ConsistencyResult {
  ok: boolean;
  issues: ConsistencyIssue[];
}

export interface DatasetStatus {
  slots: Record<SlotName, SlotState>;
  consistency: ConsistencyResult | null;
  pddl_ready: boolean;
}

export interface UploadResponse {
  ok: boolean;
  slot: SlotName;
  saved_as: string;
  stats: SlotStats;
  dataset: DatasetStatus;
}

export interface ValidationOutcome {
  ok: boolean;
  /** Human-friendly summary; empty when ok=true. */
  message?: string;
  /** Element count if validation succeeded. */
  count?: number;
}

export interface ExampleManifest {
  name: string;
  label: string;
  description: string;
}

export interface ExamplesList {
  items: ExampleManifest[];
}

export type PddlKind = "domain" | "problem";

export interface PddlFile {
  kind: PddlKind;
  filename: string;
  content: string;
}

export interface PddlGenerateResponse {
  ok: boolean;
  domain_chars: number;
  problem_chars: number;
  dataset: DatasetStatus;
}

export interface GraphNode {
  id: string;
  label: string;
  is_attacker: boolean;
  cve_count: number;
  attrs: Record<string, unknown>;
  cve_ids: string[];
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
}

export interface GraphAttackEdge {
  id: string;
  source: string;
  target: string;
  cve_id: string;
}

export interface GraphPayload {
  nodes: GraphNode[];
  edges: GraphEdge[];
  attack_edges: GraphAttackEdge[];
  cves: Record<string, Record<string, unknown>>;
}

export interface GoalsList {
  items: string[];
  current: string | null;
}

export interface PlanHighlights {
  node_ids: string[];
  edge_ids: string[];
  cve_ids: string[];
  goal_node_id: string | null;
}

export interface PlanResult {
  goal: string | null;
  goal_node_id: string | null;
  steps: string[];
  step_count: number;
  cost: number | null;
  domain: string | null;
  problem: string | null;
  highlights: PlanHighlights;
}

export interface PlanExplanation {
  text: string;
  model: string | null;
  cached: boolean;
}

export interface TopKPlan {
  index: number;
  steps: string[];
  step_count: number;
  cost: number | null;
  highlights: PlanHighlights;
}

export interface TopKResult {
  goal: string | null;
  goal_node_id: string | null;
  k_requested: number;
  k_returned: number;
  domain: string | null;
  problem: string | null;
  plans: TopKPlan[];
}

export interface RunTopKRequest {
  k: number;
}

/** Run client-side validation. Returns a UI-friendly outcome (no exceptions). */
export function validateSlotPayload(slot: SlotName, payload: unknown): ValidationOutcome {
  const result = SLOT_SCHEMA[slot].safeParse(payload);
  if (result.success) {
    const value = result.data as Record<string, unknown>;
    return { ok: true, count: Object.keys(value).length };
  }
  const first = result.error.issues[0];
  const path = first.path.length > 0 ? ` at ${first.path.join(".")}` : "";
  return {
    ok: false,
    message: `${first.message}${path}`,
  };
}

export const Metric1OptionSchema = z.object({
  label: z.string(),
  raw: z.string(),
});
export type Metric1Option = z.infer<typeof Metric1OptionSchema>;

export const Metric1OptionsResponseSchema = z.object({
  options: z.array(Metric1OptionSchema),
});
export type Metric1OptionsResponse = z.infer<typeof Metric1OptionsResponseSchema>;

export const Metric1ValidationFailureSchema = z.object({
  action: z.string(),
  predicate: z.string(),
});
export type Metric1ValidationFailure = z.infer<typeof Metric1ValidationFailureSchema>;

export const Metric1ResultsSchema = z.object({
  explanation: z.string(),
  cves: z.array(z.string()),
  failures: z.array(Metric1ValidationFailureSchema).default([]),
});
export type Metric1Results = z.infer<typeof Metric1ResultsSchema>;

export const Metric1PrepareResponseSchema = z.object({ ready: z.boolean() });
export type Metric1PrepareResponse = z.infer<typeof Metric1PrepareResponseSchema>;

export const Metric1SavedResponseSchema = z.object({ saved: z.boolean() });
export type Metric1SavedResponse = z.infer<typeof Metric1SavedResponseSchema>;

export type Metric1Step = "solutions" | "validation" | "explanations" | "cves";
export type Metric1StepStatus = "started" | "completed" | "error";

export interface Metric1StepEvent {
  step: Metric1Step;
  status: Metric1StepStatus;
  returncode?: number | null;
  stderr_tail?: string;
  error?: string | null;
}

export const Metric2CandidatesSchema = z.object({
  nodes: z.array(z.string()),
  goal: z.string().nullable(),
});
export type Metric2Candidates = z.infer<typeof Metric2CandidatesSchema>;

export const Metric2OptionSchema = z.object({
  label: z.string(),
  raw: z.string(),
});
export type Metric2Option = z.infer<typeof Metric2OptionSchema>;

export const Metric2OptionsResponseSchema = z.object({
  options: z.array(Metric2OptionSchema),
});
export type Metric2OptionsResponse = z.infer<typeof Metric2OptionsResponseSchema>;

export const Metric2PlanStepSchema = z.object({
  index: z.number(),
  action: z.string(),
});
export type Metric2PlanStep = z.infer<typeof Metric2PlanStepSchema>;

export const Metric2PlanHighlightsSchema = z.object({
  node_ids: z.array(z.string()).default([]),
  edge_ids: z.array(z.string()).default([]),
  cve_ids: z.array(z.string()).default([]),
});
export type Metric2PlanHighlights = z.infer<typeof Metric2PlanHighlightsSchema>;

export const Metric2InitialPlanResponseSchema = z.object({
  steps: z.array(Metric2PlanStepSchema).default([]),
  cost: z.number().nullable().optional(),
  highlights: Metric2PlanHighlightsSchema.default({
    node_ids: [],
    edge_ids: [],
    cve_ids: [],
  }),
});
export type Metric2InitialPlanResponse = z.infer<typeof Metric2InitialPlanResponseSchema>;

export const Metric2ExplainResponseSchema = z.object({
  explanation: z.string(),
});
export type Metric2ExplainResponse = z.infer<typeof Metric2ExplainResponseSchema>;

export const Metric2ResultsSchema = z.object({
  explanation: z.string(),
  initial_plan: z.array(Metric2PlanStepSchema).default([]),
  final_plan: z.array(Metric2PlanStepSchema).default([]),
  initial_cost: z.number().nullable().optional(),
  final_cost: z.number().nullable().optional(),
  initial_highlights: Metric2PlanHighlightsSchema.default({
    node_ids: [],
    edge_ids: [],
    cve_ids: [],
  }),
  final_highlights: Metric2PlanHighlightsSchema.default({
    node_ids: [],
    edge_ids: [],
    cve_ids: [],
  }),
});
export type Metric2Results = z.infer<typeof Metric2ResultsSchema>;

export const Metric2SavedResponseSchema = z.object({ saved: z.boolean() });
export type Metric2SavedResponse = z.infer<typeof Metric2SavedResponseSchema>;

export type Metric2AnalyzeStep = "options_main" | "options_normalize" | "initial_plan";
export type Metric2ContinueStep =
  | "solutions"
  | "validation"
  | "explanations"
  | "final_plan"
  | "prereq";

export interface Metric2StepEvent {
  step: Metric2AnalyzeStep | Metric2ContinueStep;
  status: "started" | "completed" | "error";
  returncode?: number | null;
  stderr_tail?: string;
  error?: string | null;
}
