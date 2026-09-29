import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppShell } from "./AppShell";
import StartPage from "@/modes/acg/pages/Start";
import PlanPage from "@/modes/acg/pages/Plan";
import Metric1Page from "@/modes/acg/pages/Metric1";
import Metric2Page from "@/modes/acg/pages/Metric2";

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/acg" replace /> },
  {
    path: "/:mode",
    element: <AppShell />,
    children: [
      { index: true, element: <StartPage /> },
      { path: "plan", element: <PlanPage /> },
      { path: "metric1", element: <Metric1Page /> },
      { path: "metric2", element: <Metric2Page /> },
      // Logs added in later plans
    ],
  },
  {
    path: "*",
    element: (
      <div className="min-h-screen flex items-center justify-center">
        <p>Page not found.</p>
      </div>
    ),
  },
]);

export function Router() {
  return <RouterProvider router={router} />;
}
