import { QueryClient } from "@tanstack/react-query";

/**
 * Application-wide TanStack Query client.
 *
 * Defaults are tuned for an admin tool that should reflect server changes
 * quickly: short staleTime so data refetches on focus/mount, no automatic
 * retries on 4xx errors.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount: number, error: unknown) => {
        const status = (error as { status?: number } | null)?.status;
        if (status !== undefined && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});
