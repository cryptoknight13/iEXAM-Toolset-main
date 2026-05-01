import { useEffect, useState } from "react";
import { getHealth } from "@/lib/api/health";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Temporary landing page used during scaffold to prove the stack works end-to-end. */
export default function App() {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [detail, setDetail] = useState<string>("");

  useEffect(() => {
    getHealth()
      .then((r) => {
        setStatus("ok");
        setDetail(`backend: ${r.status} (${r.service})`);
      })
      .catch((e) => {
        setStatus("error");
        setDetail(String(e));
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>iEXAM — Foundation Scaffold</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {status === "loading" && "Checking backend..."}
            {status === "ok" && detail}
            {status === "error" && `Error: ${detail}`}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
