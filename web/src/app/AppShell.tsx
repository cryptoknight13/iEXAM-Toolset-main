import { Outlet } from "react-router-dom";
import { Header } from "@/components/shared/Header";
import { Sidebar } from "@/components/shared/Sidebar";
import { ModeProvider } from "./ModeProvider";

/** Mode-scoped layout: applied to /:mode/* routes via React Router. */
export function AppShell() {
  return (
    <ModeProvider>
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <div className="flex-1 flex overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-auto px-12 py-6">
            <Outlet />
          </main>
        </div>
      </div>
    </ModeProvider>
  );
}
