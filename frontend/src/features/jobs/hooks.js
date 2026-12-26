import { useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryClient";
import {
  fetchJobs,
  fetchJobsMeta,
  createJob as apiCreate,
  updateJob as apiUpdate,
  deleteJob as apiDelete,
  archiveJob as apiArchive,
  restoreJob as apiRestore,
  bulkDeleteJobs as apiBulkDelete,
} from "./api";

/**
 * @typedef {Object} JobFilters
 * @property {string} q
 * @property {string} status
 * @property {boolean} only_archived
 * @property {number} per_page
 * @property {number} page
 */

/**
 * useJobs — cached, paginated jobs list powered by TanStack Query.
 * @param {Partial<JobFilters>} [initialFilters]
 */
export function useJobs(initialFilters = {}) {
  const [filters, setFilters] = useState(
    /** @type {JobFilters} */ ({
      q: "",
      status: "All",
      only_archived: false,
      per_page: 15,
      page: 1,
      ...initialFilters,
    })
  );

  /** @type {Record<string, unknown>} */
  const params = {
    page: filters.page,
    per_page: filters.per_page,
  };
  if (filters.q?.trim()) params.q = filters.q.trim();
  if (filters.status && filters.status !== "All") params.status = filters.status;
  if (filters.only_archived) params.only_archived = 1;

  const query = useQuery({
    queryKey: queryKeys.jobs.list(params),
    queryFn: () => fetchJobs(params),
    placeholderData: keepPreviousData,
  });

  const res = query.data;
  const jobs = res?.data ?? [];
  const meta = {
    current_page: res?.meta?.current_page ?? res?.current_page ?? 1,
    last_page: res?.meta?.last_page ?? res?.last_page ?? 1,
    total: res?.meta?.total ?? res?.total ?? 0,
  };

  return {
    jobs,
    meta,
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    filters,
    setFilters,
    reload: query.refetch,
  };
}

/**
 * useJobsMeta — cached job status metadata from `/api/jobs/meta`.
 * @returns {import("../../types/api").JobMetaStatus[]}
 */
export function useJobsMeta() {
  const query = useQuery({
    queryKey: queryKeys.jobs.meta(),
    queryFn: fetchJobsMeta,
    staleTime: 10 * 60_000,
  });

  return query.data?.statuses ?? [];
}

/**
 * useJobMutations — TanStack Query mutations with automatic cache invalidation.
 */
export function useJobMutations() {
  const qc = useQueryClient();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.jobs.all });
    qc.invalidateQueries({ queryKey: queryKeys.analytics() });
    qc.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount() });
  };

  const createMutation = useMutation({
    mutationFn: apiCreate,
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: (/** @type {{ id: number, payload: Partial<import("../../types/api").TrackedJob> }} */ { id, payload }) =>
      apiUpdate(id, payload),
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: apiDelete,
    onSuccess: invalidate,
  });

  const archiveMutation = useMutation({
    mutationFn: apiArchive,
    onSuccess: invalidate,
  });

  const restoreMutation = useMutation({
    mutationFn: apiRestore,
    onSuccess: invalidate,
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: apiBulkDelete,
    onSuccess: invalidate,
  });

  const loading =
    createMutation.isPending ||
    updateMutation.isPending ||
    removeMutation.isPending ||
    archiveMutation.isPending ||
    restoreMutation.isPending ||
    bulkDeleteMutation.isPending;

  return {
    loading,
    error:
      createMutation.error ||
      updateMutation.error ||
      removeMutation.error ||
      archiveMutation.error ||
      restoreMutation.error ||
      bulkDeleteMutation.error,
    /** @param {Partial<import("../../types/api").TrackedJob>} payload */
    create: (payload) => createMutation.mutateAsync(payload),
    /**
     * @param {number} id
     * @param {Partial<import("../../types/api").TrackedJob>} payload
     */
    update: (id, payload) => updateMutation.mutateAsync({ id, payload }),
    /** @param {number} id */
    remove: (id) => removeMutation.mutateAsync(id),
    /** @param {number} id */
    archive: (id) => archiveMutation.mutateAsync(id),
    /** @param {number} id */
    restore: (id) => restoreMutation.mutateAsync(id),
    /** @param {number[]} ids */
    bulkDelete: (ids) => bulkDeleteMutation.mutateAsync(ids),
  };
}
