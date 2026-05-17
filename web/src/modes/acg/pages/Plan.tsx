export default function PlanPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
        <p className="text-sm text-muted-foreground">
          Planner integration arrives in the next plan. PDDL has been generated
          and is ready in <code>Backend/pddl/</code>.
        </p>
      </header>
      <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">
        Coming soon: optimal plan, top-K plans, and LLM explanation.
      </div>
    </div>
  );
}
