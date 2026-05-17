import { Loader2, Package } from "lucide-react";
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

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((ex) => {
        const isLoading = load.isPending && load.variables === ex.name;
        return (
          <Card key={ex.name}>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <Package className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">{ex.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{ex.description}</p>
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
