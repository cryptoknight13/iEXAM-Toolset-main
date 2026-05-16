import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FileSlot } from "./FileSlot";

const mockFetch = vi.fn();
beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

function renderWithClient(ui: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const validNodes = JSON.stringify({
  n0: { name: "A", IP: "1.1.1.1", location: "external", internet: "yes", label: "0" },
});

const invalidNodes = JSON.stringify([{ id: "n0" }]);

function jsonFile(name: string, body: string): File {
  return new File([body], name, { type: "application/json" });
}

describe("FileSlot", () => {
  it("uploads and reports the saved entry count on success", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          slot: "nodes",
          saved_as: "node-data.json",
          stats: { count: 1, saved_as: "node-data.json" },
          dataset: {
            slots: {
              nodes: { filled: true, stats: { count: 1, saved_as: "node-data.json" } },
              edges: { filled: false, stats: null },
              cves: { filled: false, stats: null },
              cve_in_node: { filled: false, stats: null },
            },
            consistency: null,
            pddl_ready: false,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    renderWithClient(
      <FileSlot slot="nodes" state={{ filled: false, stats: null }} />,
    );
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, jsonFile("custom-name.json", validNodes));

    await waitFor(() =>
      expect(screen.getByText(/Uploaded/)).toBeInTheDocument(),
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toBe("/api/acg/upload/nodes");
  });

  it("blocks bad-shape files at the client without hitting the server", async () => {
    renderWithClient(
      <FileSlot slot="nodes" state={{ filled: false, stats: null }} />,
    );
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, jsonFile("wrong.json", invalidNodes));

    await waitFor(() =>
      expect(screen.getByText(/wrong\.json:/)).toBeInTheDocument(),
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("renders the persisted state when state.filled=true and idle", () => {
    renderWithClient(
      <FileSlot
        slot="nodes"
        state={{ filled: true, stats: { count: 14, saved_as: "node-data.json" } }}
      />,
    );
    expect(screen.getByText(/Loaded/)).toBeInTheDocument();
    expect(screen.getByText(/14 entries/)).toBeInTheDocument();
  });
});
