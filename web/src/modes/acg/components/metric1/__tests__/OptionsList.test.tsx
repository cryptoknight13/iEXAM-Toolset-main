import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { OptionsList } from "../OptionsList";

describe("OptionsList", () => {
  it("renders each option's label and invokes onSelect with raw", () => {
    const onSelect = vi.fn();
    render(
      <OptionsList
        options={[
          { label: "Option 1: A", raw: "{'a'}" },
          { label: "Option 2: B", raw: "{'b'}" },
        ]}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText("Option 1: A")).toBeInTheDocument();
    expect(screen.getByText("Option 2: B")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Option 2: B"));
    expect(onSelect).toHaveBeenCalledWith("{'b'}");
  });

  it("toggles raw display on row expand", () => {
    render(
      <OptionsList
        options={[{ label: "Option 1: A", raw: "{'a-raw'}" }]}
        onSelect={() => {}}
      />,
    );
    const row = screen.getByText("Option 1: A");
    fireEvent.click(within(row.closest("li")!).getByLabelText("Show raw"));
    expect(screen.getByText("{'a-raw'}")).toBeInTheDocument();
  });
});
