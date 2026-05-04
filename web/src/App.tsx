import { ThemeProvider } from "@/app/ThemeProvider";
import { Router } from "@/app/Router";

export default function App() {
  return (
    <ThemeProvider>
      <Router />
    </ThemeProvider>
  );
}
