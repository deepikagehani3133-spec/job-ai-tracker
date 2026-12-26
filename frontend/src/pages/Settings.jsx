import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import MainLayout from "../layouts/MainLayout";
import api from "../lib/api";
import { queryKeys } from "../lib/queryClient";
import toast from "react-hot-toast";
import { Card, Button } from "../components/ui";
import { FaCog, FaBell, FaPalette, FaSave } from "react-icons/fa";

const DEFAULT_SETTINGS = {
  theme: "system",
  email_notifications: true,
  interview_reminders: true,
  weekly_digest: true,
};

function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
      <div>
        <p className="font-medium text-white">{label}</p>
        <p className="text-sm text-zinc-400 mt-0.5">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 accent-violet-600 rounded"
      />
    </label>
  );
}

export default function Settings() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(null);

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings(),
    queryFn: async () => {
      const res = await api.get("/settings");
      return { ...DEFAULT_SETTINGS, ...(res.data.data ?? {}) };
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put("/settings", payload);
      return { ...DEFAULT_SETTINGS, ...(res.data.data ?? {}) };
    },
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.settings(), updated);
      setDraft(null);
      toast.success("Settings saved");
    },
    onError: (err) => {
      toast.error(err?.message || "Failed to save settings");
    },
  });

  const settings = draft ?? settingsQuery.data ?? DEFAULT_SETTINGS;
  const setField = (key, value) => setDraft({ ...settings, [key]: value });

  const handleSave = (e) => {
    e.preventDefault();
    saveMutation.mutate(settings);
  };

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
            <FaCog className="text-violet-400" /> Settings
          </h1>
          <p className="text-zinc-400 mt-2">
            Manage your appearance and notification preferences.
          </p>
        </div>

        {settingsQuery.isLoading ? (
          <div className="text-zinc-500 py-12 text-center">Loading settings...</div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <Card>
              <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                <FaPalette className="text-violet-400" /> Appearance
              </h2>
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-2">
                  Theme Preference
                </label>
                <select
                  value={settings.theme}
                  onChange={(e) => setField("theme", e.target.value)}
                  className="w-full md:w-64 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-violet-500 outline-none"
                >
                  <option value="system">System default</option>
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>
            </Card>

            <Card>
              <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                <FaBell className="text-violet-400" /> Notifications
              </h2>
              <div className="space-y-3">
                <Toggle
                  label="Email notifications"
                  description="Receive updates when job application statuses change or reminders trigger."
                  checked={settings.email_notifications}
                  onChange={(v) => setField("email_notifications", v)}
                />
                <Toggle
                  label="Interview reminders"
                  description="Get notified 24 hours before any scheduled interview."
                  checked={settings.interview_reminders}
                  onChange={(v) => setField("interview_reminders", v)}
                />
                <Toggle
                  label="Weekly digest"
                  description="Summary of applications sent, responses, and upcoming interviews."
                  checked={settings.weekly_digest}
                  onChange={(v) => setField("weekly_digest", v)}
                />
              </div>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" loading={saveMutation.isPending}>
                <FaSave /> Save Settings
              </Button>
            </div>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
