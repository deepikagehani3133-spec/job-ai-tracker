import api from "../../lib/api";

/** @typedef {import("../../types/api").User} User */
/** @typedef {import("../../types/api").Role} Role */

/**
 * @param {Record<string, unknown>} [params]
 * @returns {Promise<import("../../types/api").PaginatedResponse<User>>}
 */
export async function fetchUsers(params = {}) {
  const res = await api.get("/admin/users", { params });
  return res.data;
}

/**
 * @returns {Promise<Role[]>}
 */
export async function fetchRoles() {
  const res = await api.get("/admin/user-roles");
  return res.data.data ?? [];
}

/**
 * @param {number} id
 * @param {Record<string, unknown>} payload
 * @returns {Promise<User>}
 */
export async function updateUser(id, payload) {
  const res = await api.put(`/admin/users/${id}`, payload);
  return res.data.data ?? res.data;
}

/**
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteUser(id) {
  await api.delete(`/admin/users/${id}`);
}

/**
 * @param {number} id
 * @returns {Promise<User>}
 */
export async function restoreUser(id) {
  const res = await api.post(`/admin/users/${id}/restore`);
  return res.data.data ?? res.data;
}
