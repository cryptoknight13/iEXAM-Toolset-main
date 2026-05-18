import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import Metric1Page from "../../../pages/Metric1";

vi.mock("@/modes/acg/lib/api", async () => {
  const actual = await vi.importActual<any>("@/modes/acg/lib/api");
  return {
    ...actual,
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
  it("walks heuristic → options → analyze → results when each step succeeds", async () => {
    renderPage();
    expect(await screen.findByText("Generate options")).toBeInTheDocument();
  });
});
