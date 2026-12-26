import api from "../../lib/api";

export async function fetchUsers(params = {}) {
    const res = await api.get("/admin/users", { params });
    return res.data;
}

export async function fetchRoles() {
    const res = await api.get("/admin/user-roles");
    return res.data.data ?? [];
}

export async function updateUser(id, payload) {
    const res = await api.put(`/admin/users/${id}`, payload);
    return res.data.data ?? res.data;
}

export async function deleteUser(id) {
    await api.delete(`/admin/users/${id}`);
}

export async function restoreUser(id) {
    const res = await api.post(`/admin/users/${id}/restore`);
    return res.data.data ?? res.data;
}
