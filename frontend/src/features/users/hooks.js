import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryClient";
import {
  fetchUsers,
  fetchRoles,
  updateUser,
  deleteUser,
  restoreUser,
} from "./api";

/**
 * @typedef {Object} UserFilters
 * @property {string} [q]
 * @property {string | number} [role_id]
 * @property {string | boolean} [is_active]
 * @property {number} [per_page]
 * @property {number} [page]
 */

/**
 * useUsers — cached admin users list powered by TanStack Query.
 * @param {UserFilters} [filters]
 */
export function useUsers(filters = {}) {
  /** @type {Record<string, unknown>} */
  const params = {};
  if (filters.q) params.q = filters.q;
  if (filters.role_id) params.role_id = filters.role_id;
  if (filters.is_active !== "" && filters.is_active !== undefined) {
    params.is_active = filters.is_active;
  }
  if (filters.per_page) params.per_page = filters.per_page;
  if (filters.page) params.page = filters.page;

  const query = useQuery({
    queryKey: queryKeys.users.list(params),
    queryFn: () => fetchUsers(params),
    placeholderData: keepPreviousData,
  });

  const res = query.data;

  return {
    users: res?.data ?? [],
    meta: {
      current_page: res?.meta?.current_page ?? res?.current_page ?? 1,
      last_page: res?.meta?.last_page ?? res?.last_page ?? 1,
      total: res?.meta?.total ?? res?.total ?? 0,
    },
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    reload: query.refetch,
  };
}

/**
 * @returns {import("../../types/api").Role[]}
 */
export function useUserRoles() {
  const query = useQuery({
    queryKey: queryKeys.users.roles(),
    queryFn: fetchRoles,
    staleTime: 10 * 60_000,
  });

  return query.data ?? [];
}

/**
 * useUserMutations — TanStack Query mutations with cache invalidation.
 */
export function useUserMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.users.all });

  const updateMutation = useMutation({
    mutationFn: (/** @type {{ id: number, payload: Record<string, unknown> }} */ { id, payload }) =>
      updateUser(id, payload),
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: invalidate,
  });

  const restoreMutation = useMutation({
    mutationFn: restoreUser,
    onSuccess: invalidate,
  });

  return {
    loading:
      updateMutation.isPending ||
      removeMutation.isPending ||
      restoreMutation.isPending,
    /**
     * @param {number} id
     * @param {Record<string, unknown>} payload
     */
    update: (id, payload) => updateMutation.mutateAsync({ id, payload }),
    /** @param {number} id */
    remove: (id) => removeMutation.mutateAsync(id),
    /** @param {number} id */
    restore: (id) => restoreMutation.mutateAsync(id),
  };
}
