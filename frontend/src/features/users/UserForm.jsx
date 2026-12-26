import { useState } from "react";
import { Modal, Button, Input, Select } from "../../components/ui";
import { updateUser } from "./api";
import toast from "react-hot-toast";

/**
 * UserForm — edit modal for a user (admin).
 */
export default function UserForm({ isOpen, user, roles, onClose, onSaved }) {
    if (!isOpen || !user) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Edit ${user.name}`} maxWidth="max-w-lg">
            <UserFormFields
                key={user.id}
                user={user}
                roles={roles}
                onClose={onClose}
                onSaved={onSaved}
            />
        </Modal>
    );
}

function UserFormFields({ user, roles, onClose, onSaved }) {
    const [form, setForm] = useState({
        name: user.name ?? "",
        email: user.email ?? "",
        role_id: user.role?.id ?? "",
        is_active: user.is_active ?? true,
        phone: user.phone ?? "",
    });
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    const set = (k) => (e) => {
        const v = e?.target ? e.target.value : e;
        setForm((f) => ({ ...f, [k]: v }));
        if (errors[k]) setErrors((er) => ({ ...er, [k]: null }));
    };

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = { ...form, role_id: form.role_id ? Number(form.role_id) : null };
            await updateUser(user.id, payload);
            toast.success("User updated 🎉");
            onSaved?.();
            onClose();
        } catch (err) {
            if (err.fieldErrors) setErrors(err.fieldErrors);
            else toast.error(err.message || "Failed to update user");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-5" noValidate>
            <Input
                label="Full name"
                value={form.name}
                onChange={set("name")}
                error={errors.name?.[0]}
                required
            />
            <Input
                label="Email"
                type="email"
                value={form.email}
                onChange={set("email")}
                error={errors.email?.[0]}
                required
            />
            <Select
                label="Role"
                value={form.role_id}
                onChange={set("role_id")}
                error={errors.role_id?.[0]}
                options={[
                    { value: "", label: "No role" },
                    ...roles.map((r) => ({ value: String(r.id), label: r.name })),
                ]}
            />
            <Input
                label="Phone"
                value={form.phone}
                onChange={set("phone")}
                error={errors.phone?.[0]}
            />
            <label className="flex items-center gap-3 text-zinc-300 cursor-pointer">
                <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) =>
                        setForm((f) => ({ ...f, is_active: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 text-violet-600 focus:ring-violet-500"
                />
                <span>Active</span>
            </label>
            <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
                    Cancel
                </Button>
                <Button type="submit" loading={saving}>
                    Save changes
                </Button>
            </div>
        </form>
    );
}
