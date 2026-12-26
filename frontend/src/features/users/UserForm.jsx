import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal, Button, Input, Select } from "../../components/ui";
import { userUpdateSchema } from "../../lib/schemas";
import { useUserMutations } from "./hooks";
import toast from "react-hot-toast";

/**
 * UserForm — edit modal for a user (admin), powered by React Hook Form + Zod.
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
  const { update, loading } = useUserMutations();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(userUpdateSchema),
    defaultValues: {
      name: user.name ?? "",
      email: user.email ?? "",
      role_id: user.role?.id ? String(user.role.id) : "",
      phone: user.phone ?? "",
      is_active: user.is_active ?? true,
    },
  });

  const submit = async (values) => {
    try {
      const payload = {
        ...values,
        role_id: values.role_id ? Number(values.role_id) : null,
      };
      await update(user.id, payload);
      toast.success("User updated 🎉");
      onSaved?.();
      onClose();
    } catch (err) {
      if (err?.fieldErrors) {
        Object.entries(err.fieldErrors).forEach(([field, messages]) => {
          const message = Array.isArray(messages) ? messages[0] : String(messages);
          setError(field, { type: "server", message });
        });
      } else {
        toast.error(err?.message || "Failed to update user");
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
      <Input
        label="Full name"
        {...register("name")}
        error={errors.name?.message}
        required
      />
      <Input
        label="Email"
        type="email"
        {...register("email")}
        error={errors.email?.message}
        required
      />
      <Select
        label="Role"
        {...register("role_id")}
        error={errors.role_id?.message}
        options={[
          { value: "", label: "No role" },
          ...roles.map((r) => ({ value: String(r.id), label: r.name })),
        ]}
      />
      <Input
        label="Phone"
        {...register("phone")}
        error={errors.phone?.message}
      />
      <label className="flex items-center gap-3 text-zinc-300 cursor-pointer">
        <input
          type="checkbox"
          {...register("is_active")}
          className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 text-violet-600 focus:ring-violet-500"
        />
        <span>Active</span>
      </label>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
