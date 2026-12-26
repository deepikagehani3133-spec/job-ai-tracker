import api from "../../lib/api";

/** @typedef {import("../../types/api").TrackedJob} TrackedJob */
/** @typedef {import("../../types/api").JobMetaStatus} JobMetaStatus */

export const STATUS_FILTER_ALL = "All";

/**
 * @param {Record<string, unknown>} [params]
 * @returns {Promise<import("../../types/api").PaginatedResponse<TrackedJob>>}
 */
export async function fetchJobs(params = {}) {
  const res = await api.get("/jobs", { params });
  return res.data;
}

/**
 * @returns {Promise<{ statuses: JobMetaStatus[] }>}
 */
export async function fetchJobsMeta() {
  const res = await api.get("/jobs/meta");
  return res.data;
}

/**
 * @param {Partial<TrackedJob>} payload
 * @returns {Promise<TrackedJob>}
 */
export async function createJob(payload) {
  const res = await api.post("/jobs", payload);
  return res.data.data ?? res.data;
}

/**
 * @param {number} id
 * @param {Partial<TrackedJob>} payload
 * @returns {Promise<TrackedJob>}
 */
export async function updateJob(id, payload) {
  const res = await api.put(`/jobs/${id}`, payload);
  return res.data.data ?? res.data;
}

/**
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteJob(id) {
  await api.delete(`/jobs/${id}`);
}

/**
 * @param {number} id
 * @returns {Promise<TrackedJob>}
 */
export async function archiveJob(id) {
  const res = await api.post(`/jobs/${id}/archive`);
  return res.data.data ?? res.data;
}

/**
 * @param {number} id
 * @returns {Promise<TrackedJob>}
 */
export async function restoreJob(id) {
  const res = await api.post(`/jobs/${id}/restore`);
  return res.data.data ?? res.data;
}

/**
 * @param {number[]} ids
 * @returns {Promise<{ message: string, count: number }>}
 */
export async function bulkDeleteJobs(ids) {
  const res = await api.post("/jobs/bulk-delete", { ids });
  return res.data;
}

/**
 * Downloads the authenticated user's jobs as CSV.
 * @returns {Promise<void>}
 */
export async function exportJobsCsv() {
  const res = await api.get("/jobs/export", { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tracked-jobs-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

/**
 * Downloads an RFC 5545 .ics calendar invite for a job's interview.
 * @param {number} jobId
 * @param {string} [filename]
 * @returns {Promise<void>}
 */
export async function downloadJobIcs(jobId, filename = "interview.ics") {
  const res = await api.get(`/jobs/${jobId}/ics`, { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
