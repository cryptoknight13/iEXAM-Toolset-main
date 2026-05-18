import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AnalysisProgress } from "../AnalysisProgress";

describe("AnalysisProgress", () => {
  it("renders checkmarks for completed steps and spinner for the active step", () => {
    render(
      <AnalysisProgress
        steps={{
          solutions: { status: "completed" },
          validation: { status: "started" },
          explanations: { status: "pending" },
          cves: { status: "pending" },
        }}
      />,
    );
    expect(screen.getByText("solutions").previousSibling).toHaveTextContent("✓");
    expect(screen.getByText("validation").previousSibling).toHaveTextContent("…");
  });

  it("renders error step with stderr tail", () => {
    render(
      <AnalysisProgress
        steps={{
          solutions: { status: "completed" },
          validation: { status: "error", returncode: 1, stderr_tail: "boom" },
          explanations: { status: "pending" },
          cves: { status: "pending" },
        }}
      />,
    );
    expect(screen.getByText("validation").previousSibling).toHaveTextContent("✗");
    expect(screen.getByText(/boom/)).toBeInTheDocument();
  });
});
