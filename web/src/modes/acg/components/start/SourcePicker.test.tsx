import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SourcePicker } from "./SourcePicker";

describe("SourcePicker", () => {
  it("renders both source options", () => {
    render(<SourcePicker selected={null} onSelect={() => {}} />);
    expect(screen.getByText("New Network Data")).toBeInTheDocument();
    expect(screen.getByText("Use Example Data")).toBeInTheDocument();
  });

  it("calls onSelect with 'new' when the upload card is chosen", async () => {
    const onSelect = vi.fn();
    render(<SourcePicker selected={null} onSelect={onSelect} />);
    const buttons = screen.getAllByRole("button", { name: /choose/i });
    await userEvent.click(buttons[0]);
    expect(onSelect).toHaveBeenCalledWith("new");
  });

  it("calls onSelect with 'example' when the example card is chosen", async () => {
    const onSelect = vi.fn();
    render(<SourcePicker selected={null} onSelect={onSelect} />);
    const buttons = screen.getAllByRole("button", { name: /choose/i });
    await userEvent.click(buttons[1]);
    expect(onSelect).toHaveBeenCalledWith("example");
  });
});
