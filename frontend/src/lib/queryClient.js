import { QueryClient } from "@tanstack/react-query";

/**
 * Shared TanStack Query client for server-state caching across the SPA.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

/**
 * Centralized query keys so invalidations stay consistent and typo-free.
 */
export const queryKeys = {
  jobs: {
    all: ["jobs"],
    list: (filters) => ["jobs", "list", filters],
    meta: () => ["jobs", "meta"],
  },
  users: {
    all: ["users"],
    list: (filters) => ["users", "list", filters],
    roles: () => ["users", "roles"],
  },
  analytics: () => ["analytics"],
  adminDashboard: () => ["admin", "dashboard"],
  notifications: {
    all: ["notifications"],
    unreadCount: () => ["notifications", "unread-count"],
  },
  settings: () => ["settings"],
};
