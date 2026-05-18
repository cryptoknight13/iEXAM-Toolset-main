import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import Metric1Page from "../../../pages/Metric1";

vi.mock("@/modes/acg/components/start/GraphPreview", () => ({
  GraphPreview: () => <div data-testid="graph-preview" />,
}));

vi.mock("@/modes/acg/lib/api", async () => {
  const actual = await vi.importActual<any>("@/modes/acg/lib/api");
  return {
    ...actual,
    useDataset: () => ({ data: { pddl_ready: true, slots: {} } }),
    useGoals: () => ({ data: { current: "Web Server A", items: ["Web Server A"] } }),
    useGraph: () => ({
      data: {
        nodes: [{ id: "n1", label: "Web Server A" }],
        edges: [],
        cves: [],
        attack_edges: [],
      },
    }),
    useOptimalPlan: () => ({
      data: {
        goal: "Web Server A",
        goal_node_id: "n1",
        steps: ["(step-one)", "(step-two)"],
        step_count: 2,
        cost: 5,
        domain: null,
        problem: null,
        highlights: { node_ids: ["n1"], edge_ids: [], cve_ids: [], goal_node_id: "n1" },
      },
      isError: false,
    }),
    useCachedExplanation: () => ({ data: { text: "Cached explanation.", model: "x", cached: true } }),
    usePrepareM1: () => ({ mutate: vi.fn((_v, opts) => opts?.onSuccess?.()), isPending: false, isSuccess: true, error: null }),
    useSetHeuristicM1: () => ({ mutate: vi.fn((_c, opts) => opts?.onSuccess?.()), isPending: false, error: null }),
    useGenerateM1Options: () => ({
      mutate: vi.fn((_v, opts) => opts?.onSuccess?.({ options: [{ label: "Option 1: A", raw: "{'a'}" }] })),
      data: { options: [{ label: "Option 1: A", raw: "{'a'}" }] },
      isPending: false,
      error: null,
    }),
    useSetM1Option: () => ({ mutate: vi.fn((_r, opts) => opts?.onSuccess?.()), isPending: false, error: null }),
    useM1Results: () => ({ data: { explanation: "done", cves: ["CVE-1"] }, isLoading: false, error: null }),
    useM1AnalysisStream: () => ({
      steps: {
        solutions: { status: "completed" },
        validation: { status: "completed" },
        explanations: { status: "completed" },
        cves: { status: "completed" },
      },
      done: true,
      active: false,
      start: vi.fn(),
    }),
  };
});

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Metric1Page />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Metric1 page", () => {
  it("lands on review with plan, explanation, and what-if prompt", async () => {
    renderPage();
    expect(await screen.findByText("PDDL plan")).toBeInTheDocument();
    expect(screen.getByText("(step-one)")).toBeInTheDocument();
    expect(screen.getByText("Cached explanation.")).toBeInTheDocument();
    expect(
      screen.getByText(/Perform what-if analysis using the Impenetrability Metric/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Continue/i })).toBeInTheDocument();
  });

  it("advances to heuristic picker after Continue", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Continue/i }));
    expect(await screen.findByText("Generate options")).toBeInTheDocument();
  });
});
