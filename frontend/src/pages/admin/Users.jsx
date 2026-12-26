import { useState, useEffect } from "react";
import MainLayout from "../../layouts/MainLayout";
import {
    Card,
    Input,
    Select,
    Badge,
    Pagination,
    ConfirmDialog,
    EmptyState,
} from "../../components/ui";
import UserForm from "../../features/users/UserForm";
import { useUsers, useUserRoles, useUserMutations } from "../../features/users/hooks";
import { DATETIME_FORMAT } from "../../lib/theme";
import { FaSearch, FaUserCog, FaTrash, FaUndo, FaEdit, FaCheck, FaTimes } from "react-icons/fa";
import toast from "react-hot-toast";

export default function Users() {
    const [filters, setFilters] = useState({ q: "", role_id: "", is_active: "", page: 1 });
    const [search, setSearch] = useState("");
    const { users, meta, loading, reload } = useUsers(filters);
    const roles = useUserRoles();
    const mutations = useUserMutations();

    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);

    useEffect(() => {
        const t = setTimeout(() => {
            setFilters((f) => ({ ...f, q: search, page: 1 }));
        }, 300);
        return () => clearTimeout(t);
    }, [search]);

    const handleDelete = async () => {
        if (!deleting) return;
        try {
            await mutations.remove(deleting.id);
            toast.success("User deleted");
            setDeleting(null);
            reload();
        } catch (e) {
            toast.error(e.message || "Delete failed");
        }
    };

    const handleRestore = async (u) => {
        try {
            await mutations.restore(u.id);
            toast.success("User restored");
            reload();
        } catch (e) {
            toast.error(e.message || "Restore failed");
        }
    };

    return (
        <MainLayout>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
                        <FaUserCog className="text-violet-400" /> User Management
                    </h1>
                    <p className="text-zinc-400 mt-1">
                        {meta.total} {meta.total === 1 ? "user" : "users"} in the system
                    </p>
                </div>
            </div>

            <Card>
                <div className="flex flex-col md:flex-row gap-3 mb-5">
                    <div className="relative flex-1">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" />
                        <Input
                            placeholder="Search by name or email..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-11"
                        />
                    </div>
                    <div className="w-full md:w-48">
                        <Select
                            value={filters.role_id}
                            onChange={(e) => setFilters((f) => ({ ...f, role_id: e.target.value, page: 1 }))}
                            options={[
                                { value: "", label: "All roles" },
                                ...roles.map((r) => ({ value: String(r.id), label: r.name })),
                            ]}
                        />
                    </div>
                    <div className="w-full md:w-40">
                        <Select
                            value={String(filters.is_active)}
                            onChange={(e) => setFilters((f) => ({ ...f, is_active: e.target.value, page: 1 }))}
                            options={[
                                { value: "", label: "Any status" },
                                { value: "true", label: "Active" },
                                { value: "false", label: "Inactive" },
                            ]}
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="text-center text-zinc-500 py-10">Loading...</div>
                ) : users.length === 0 ? (
                    <EmptyState
                        icon={<FaUserCog />}
                        title="No users found"
                        description="Try adjusting your search or filters."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="text-left text-zinc-400 text-sm border-b border-zinc-800">
                                    <th className="py-3 pr-3">Name</th>
                                    <th className="py-3 pr-3">Email</th>
                                    <th className="py-3 pr-3">Role</th>
                                    <th className="py-3 pr-3">Status</th>
                                    <th className="py-3 pr-3">Last login</th>
                                    <th className="py-3 pr-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((u) => (
                                    <tr
                                        key={u.id}
                                        className="border-b border-zinc-800/60 hover:bg-zinc-800/30 transition"
                                    >
                                        <td className="py-3 pr-3 font-medium">
                                            {u.name}
                                            {u.deleted_at && (
                                                <span className="ml-2 text-xs text-red-400">(deleted)</span>
                                            )}
                                        </td>
                                        <td className="py-3 pr-3 text-zinc-300">{u.email}</td>
                                        <td className="py-3 pr-3">
                                            <Badge className="bg-violet-500/20 text-violet-300">
                                                {u.role?.name ?? "—"}
                                            </Badge>
                                        </td>
                                        <td className="py-3 pr-3">
                                            {u.is_active ? (
                                                <Badge className="bg-emerald-500/20 text-emerald-300">
                                                    <FaCheck className="mr-1" /> Active
                                                </Badge>
                                            ) : (
                                                <Badge className="bg-zinc-500/20 text-zinc-400">
                                                    <FaTimes className="mr-1" /> Inactive
                                                </Badge>
                                            )}
                                        </td>
                                        <td className="py-3 pr-3 text-zinc-400 text-sm">
                                            {DATETIME_FORMAT(u.last_login_at)}
                                        </td>
                                        <td className="py-3 pr-3">
                                            <div className="flex justify-end gap-2">
                                                {u.deleted_at ? (
                                                    <button
                                                        onClick={() => handleRestore(u)}
                                                        className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition"
                                                        title="Restore"
                                                    >
                                                        <FaUndo />
                                                    </button>
                                                ) : (
                                                    <>
                                                        <button
                                                            onClick={() => setEditing(u)}
                                                            className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition"
                                                            title="Edit"
                                                        >
                                                            <FaEdit />
                                                        </button>
                                                        <button
                                                            onClick={() => setDeleting(u)}
                                                            className="p-2 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 transition"
                                                            title="Delete"
                                                        >
                                                            <FaTrash />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination
                    currentPage={meta.current_page}
                    lastPage={meta.last_page}
                    total={meta.total}
                    onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
                />
            </Card>

            <UserForm
                isOpen={!!editing}
                user={editing}
                roles={roles}
                onClose={() => setEditing(null)}
                onSaved={reload}
            />

            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                title="Delete user?"
                message={`This will soft-delete ${deleting?.name}. You can restore later.`}
                confirmText="Delete"
            />
        </MainLayout>
    );
}
