import { describe, expect, it, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, useTheme } from "./ThemeProvider";

function ProbeButton() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} data-testid="probe">
      {theme}
    </button>
  );
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("defaults to dark and adds the dark class to <html>", () => {
    render(
      <ThemeProvider>
        <ProbeButton />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("dark");
    expect(document.documentElement).toHaveClass("dark");
  });

  it("toggles to light, removes the dark class, persists to localStorage", async () => {
    render(
      <ThemeProvider>
        <ProbeButton />
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByTestId("probe"));
    expect(screen.getByTestId("probe")).toHaveTextContent("light");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(window.localStorage.getItem("iexam.theme")).toBe("light");
  });

  it("reads the persisted theme on mount", () => {
    window.localStorage.setItem("iexam.theme", "light");
    render(
      <ThemeProvider>
        <ProbeButton />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("light");
  });
});
