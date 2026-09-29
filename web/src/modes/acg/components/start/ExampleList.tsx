import { CheckCircle2, Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useExamples, useLoadExample } from "@/modes/acg/lib/api";

interface Props {
  onLoaded?: () => void;
}

export function ExampleList({ onLoaded }: Props = {}) {
  const examples = useExamples();
  const load = useLoadExample();

  if (examples.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading examples...
      </div>
    );
  }
  if (examples.error) {
    return (
      <div className="rounded-lg border border-destructive bg-card p-4 text-sm text-destructive">
        Failed to load examples: {examples.error.message}
      </div>
    );
  }

  const items = examples.data?.items ?? [];
  if (items.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
        No bundled examples available.
      </div>
    );
  }

  // After a successful load, collapse the list to just the loaded example so
  // the user isn't tempted to switch mid-flow. Use the "Change source" button
  // above to pick a different one.
  const loadedName =
    load.isSuccess && typeof load.variables === "string" ? load.variables : null;
  const visible = loadedName
    ? items.filter((ex) => ex.name === loadedName)
    : items;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {visible.map((ex) => {
        const isLoading = load.isPending && load.variables === ex.name;
        const isLoaded = loadedName === ex.name;
        return (
          <Card
            key={ex.name}
            className={isLoaded ? "border-primary/60 bg-primary/5" : undefined}
          >
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <Package className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">{ex.label}</CardTitle>
              {isLoaded && (
                <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary">
                  <CheckCircle2 className="h-3 w-3" /> Loaded
                </span>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{ex.description}</p>
              {isLoaded ? (
                <p className="text-xs text-muted-foreground">
                  Use “Change source” above to pick a different example.
                </p>
              ) : (
                <Button
                  onClick={() =>
                    load.mutate(ex.name, { onSuccess: () => onLoaded?.() })
                  }
                  disabled={isLoading || load.isPending}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Loading...
                    </>
                  ) : (
                    "Load"
                  )}
                </Button>
              )}
              {load.error && load.variables === ex.name && (
                <p className="text-xs text-destructive">
                  Failed to load: {load.error.message}
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
