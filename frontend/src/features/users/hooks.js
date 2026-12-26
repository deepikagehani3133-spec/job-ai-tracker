import { useCallback, useEffect, useState } from "react";
import {
    fetchUsers,
    fetchRoles,
    updateUser,
    deleteUser,
    restoreUser,
} from "./api";

export function useUsers(filters = {}) {
    const { q, role_id, is_active, per_page, page } = filters;
    const [state, setState] = useState({
        users: [],
        meta: { current_page: 1, last_page: 1, total: 0 },
        loading: false,
        error: null,
    });

    const load = useCallback(async () => {
        setState((s) => ({ ...s, loading: true, error: null }));
        try {
            const params = {};
            if (q) params.q = q;
            if (role_id) params.role_id = role_id;
            if (is_active !== "" && is_active !== undefined) params.is_active = is_active;
            if (per_page) params.per_page = per_page;
            if (page) params.page = page;

            const res = await fetchUsers(params);
            setState({
                users: res.data ?? [],
                meta: {
                    current_page: res.meta?.current_page ?? res.current_page ?? 1,
                    last_page: res.meta?.last_page ?? res.last_page ?? 1,
                    total: res.meta?.total ?? res.total ?? 0,
                },
                loading: false,
                error: null,
            });
        } catch (err) {
            setState((s) => ({ ...s, loading: false, error: err }));
        }
    }, [q, role_id, is_active, per_page, page]);

    useEffect(() => {
        const t = setTimeout(load, 200);
        return () => clearTimeout(t);
    }, [load]);

    return { ...state, reload: load };
}

export function useUserRoles() {
    const [roles, setRoles] = useState([]);
    useEffect(() => {
        let alive = true;
        fetchRoles()
            .then((r) => alive && setRoles(r))
            .catch(() => alive && setRoles([]));
        return () => {
            alive = false;
        };
    }, []);
    return roles;
}

export function useUserMutations() {
    const [loading, setLoading] = useState(false);
    const wrap = async (fn) => {
        setLoading(true);
        try {
            return await fn();
        } finally {
            setLoading(false);
        }
    };
    return {
        loading,
        update: (id, payload) => wrap(() => updateUser(id, payload)),
        remove: (id) => wrap(() => deleteUser(id)),
        restore: (id) => wrap(() => restoreUser(id)),
    };
}
