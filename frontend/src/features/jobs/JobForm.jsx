import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useJobsMeta } from "./hooks";
import { jobSchema } from "../../lib/schemas";
import { Input, Select, Textarea } from "../../components/ui";

const DEFAULT_VALUES = {
  company: "",
  role: "",
  status: "Applied",
  notes: "",
  salary_min: "",
  salary_max: "",
  location: "",
  source_url: "",
  contact_name: "",
  contact_email: "",
  applied_at: "",
  interview_at: "",
};

function buildDefaults(job) {
  if (!job) return { ...DEFAULT_VALUES };

  return {
    company: job.company ?? "",
    role: job.role ?? "",
    status: job.status ?? "Applied",
    notes: job.notes ?? "",
    salary_min: job.salary_min ?? "",
    salary_max: job.salary_max ?? "",
    location: job.location ?? "",
    source_url: job.source_url ?? "",
    contact_name: job.contact_name ?? "",
    contact_email: job.contact_email ?? "",
    applied_at: job.applied_at ?? "",
    interview_at: job.interview_at ? job.interview_at.slice(0, 16) : "",
  };
}

/**
 * JobForm — powered by React Hook Form + Zod schema validation.
 * Maps Laravel 422 `fieldErrors` straight into form fields on server rejection.
 */
export default function JobForm({ initial = null, onSubmit, submitting, onCancel }) {
  const statuses = useJobsMeta();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(jobSchema),
    defaultValues: buildDefaults(initial),
  });

  const handleValidSubmit = async (values) => {
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== "" && value !== undefined && value !== null)
    );

    try {
      await onSubmit(payload);
    } catch (err) {
      if (err?.fieldErrors) {
        Object.entries(err.fieldErrors).forEach(([field, messages]) => {
          const message = Array.isArray(messages) ? messages[0] : String(messages);
          setError(field, { type: "server", message });
        });
      }
    }
  };

  const statusOptions = statuses.length
    ? statuses.map((s) => ({ value: s.value, label: s.label }))
    : [
        { value: "Applied", label: "Applied" },
        { value: "Interview", label: "Interview" },
        { value: "Offer", label: "Offer" },
        { value: "Rejected", label: "Rejected" },
        { value: "Withdrawn", label: "Withdrawn" },
      ];

  return (
    <form onSubmit={handleSubmit(handleValidSubmit)} className="space-y-5" noValidate>
      <div className="grid md:grid-cols-2 gap-5">
        <Input
          label="Company"
          {...register("company")}
          error={errors.company?.message}
          required
          placeholder="Acme Corp"
        />
        <Input
          label="Role"
          {...register("role")}
          error={errors.role?.message}
          required
          placeholder="Senior Laravel Developer"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Select
          label="Status"
          {...register("status")}
          error={errors.status?.message}
          options={statusOptions}
        />
        <Input
          label="Location"
          {...register("location")}
          error={errors.location?.message}
          placeholder="Remote / Bangalore / NYC"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Input
          type="number"
          label="Salary min"
          {...register("salary_min")}
          error={errors.salary_min?.message}
          placeholder="80000"
        />
        <Input
          type="number"
          label="Salary max"
          {...register("salary_max")}
          error={errors.salary_max?.message}
          placeholder="120000"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Input
          label="Source URL"
          type="url"
          {...register("source_url")}
          error={errors.source_url?.message}
          placeholder="https://..."
        />
        <Input
          type="date"
          label="Applied on"
          {...register("applied_at")}
          error={errors.applied_at?.message}
        />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Input
          label="Contact name"
          {...register("contact_name")}
          error={errors.contact_name?.message}
        />
        <Input
          label="Contact email"
          type="email"
          {...register("contact_email")}
          error={errors.contact_email?.message}
        />
      </div>

      <Input
        type="datetime-local"
        label="Interview at"
        {...register("interview_at")}
        error={errors.interview_at?.message}
      />

      <Textarea
        label="Notes"
        {...register("notes")}
        error={errors.notes?.message}
        rows={4}
        placeholder="Anything worth remembering about this application..."
      />

      <div className="flex justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 transition disabled:opacity-50 font-semibold"
        >
          {submitting ? "Saving..." : initial ? "Save changes" : "Add job"}
        </button>
      </div>
    </form>
  );
}
