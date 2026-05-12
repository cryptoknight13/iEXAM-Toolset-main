import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ConsistencyResult as Result } from "@/modes/acg/lib/schemas";

interface Props {
  result: Result | null;
}

export function ConsistencyResult({ result }: Props) {
  if (result === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            Cross-file consistency
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Will run automatically once all 4 slots are filled.
          </p>
        </CardContent>
      </Card>
    );
  }

  const errors = result.issues.filter((i) => i.severity === "error");
  const warnings = result.issues.filter((i) => i.severity === "warning");

  return (
    <Card className={result.ok ? "border-primary" : "border-destructive"}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          {result.ok ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Cross-file consistency: passed
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4 text-destructive" />
              Cross-file consistency: {errors.length} error
              {errors.length === 1 ? "" : "s"}
            </>
          )}
        </CardTitle>
      </CardHeader>
      {(errors.length > 0 || warnings.length > 0) && (
        <CardContent className="space-y-3">
          {errors.length > 0 && (
            <ul className="space-y-1 text-sm">
              {errors.map((issue, idx) => (
                <li
                  key={`err-${idx}`}
                  className="flex items-start gap-2 text-destructive"
                >
                  <XCircle className="h-3 w-3 mt-1 shrink-0" />
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          )}
          {warnings.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
                Warnings
              </p>
              <ul className="space-y-1 text-sm">
                {warnings.map((issue, idx) => (
                  <li
                    key={`warn-${idx}`}
                    className="flex items-start gap-2 text-muted-foreground"
                  >
                    <AlertTriangle className="h-3 w-3 mt-1 shrink-0" />
                    <span>{issue.message}</span>
                    <Badge variant="secondary" className="ml-auto text-xs">
                      info
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
