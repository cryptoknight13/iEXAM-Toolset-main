import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppShell } from "./AppShell";
import StartPage from "@/modes/acg/pages/Start";
import PlanPage from "@/modes/acg/pages/Plan";

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/acg" replace /> },
  {
    path: "/:mode",
    element: <AppShell />,
    children: [
      { index: true, element: <StartPage /> },
      { path: "plan", element: <PlanPage /> },
      // Metric1, Metric2, Logs added in later plans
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
