import api from "../../lib/api";

/**
 * Thin API client for the Jobs module. Components never call `api.*` directly —
 * they go through these functions so the request shape is centralized and
 * easy to refactor / mock.
 */

export const STATUS_FILTER_ALL = "All";

/** @returns {Promise<{data: any[], meta: object}>} */
export async function fetchJobs(params = {}) {
    const res = await api.get("/jobs", { params });
    return res.data;
}

/** @returns {Promise<{statuses: Array<{value:string,label:string,color:string,bg:string}>}>} */
export async function fetchJobsMeta() {
    const res = await api.get("/jobs/meta");
    return res.data;
}

export async function createJob(payload) {
    const res = await api.post("/jobs", payload);
    return res.data.data ?? res.data;
}

export async function updateJob(id, payload) {
    const res = await api.put(`/jobs/${id}`, payload);
    return res.data.data ?? res.data;
}

export async function deleteJob(id) {
    await api.delete(`/jobs/${id}`);
}

export async function archiveJob(id) {
    const res = await api.post(`/jobs/${id}/archive`);
    return res.data.data ?? res.data;
}

export async function restoreJob(id) {
    const res = await api.post(`/jobs/${id}/restore`);
    return res.data.data ?? res.data;
}

export async function bulkDeleteJobs(ids) {
    const res = await api.post("/jobs/bulk-delete", { ids });
    return res.data;
}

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
