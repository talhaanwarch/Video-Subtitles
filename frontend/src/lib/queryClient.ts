import { QueryClient } from '@tanstack/react-query';

interface QueryError {
  response?: {
    status: number;
  };
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0, // Always consider data stale to ensure fresh data on mount
      gcTime: 1000 * 60 * 10, // Keep in cache for 10 minutes (formerly cacheTime)
      retry: (failureCount, error: QueryError) => {
        // Don't retry on 4xx errors
        if (error?.response?.status >= 400 && error?.response?.status < 500) {
          return false;
        }
        return failureCount < 3;
      },
      refetchOnWindowFocus: true, // Refetch when window regains focus
      refetchOnReconnect: true, // Refetch when network reconnects
      refetchOnMount: true, // Always refetch on mount
    },
    mutations: {
      retry: false,
    },
  },
});