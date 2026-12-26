import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import api from "../lib/api";
import toast from "react-hot-toast";
import {
  FaEnvelopeOpenText,
  FaMagic,
  FaCopy,
  FaHistory,
  FaTrash,
} from "react-icons/fa";

const TYPE_OPTIONS = [
  { value: "cover_letter", label: "Cover Letter" },
  { value: "cold_email", label: "Cold Email" },
  { value: "linkedin_dm", label: "LinkedIn DM" },
];

const TONE_OPTIONS = [
  { value: "professional", label: "Professional" },
  { value: "enthusiastic", label: "Enthusiastic" },
  { value: "concise", label: "Concise" },
];

export default function CoverLetterGenerator() {
  const [searchParams] = useSearchParams();

  const [company, setCompany] = useState(searchParams.get("company") || "");
  const [role, setRole] = useState(searchParams.get("role") || "");
  const [trackedJobId, setTrackedJobId] = useState(searchParams.get("job_id") || "");
  const [type, setType] = useState("cover_letter");
  const [tone, setTone] = useState("professional");
  const [resumeHighlights, setResumeHighlights] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [jobs, setJobs] = useState([]);
  const [history, setHistory] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/cover-letters").catch(() => ({ data: { data: [] } })),
      api.get("/jobs", { params: { per_page: 100 } }).catch(() => ({ data: { data: [] } })),
    ]).then(([histRes, jobsRes]) => {
      if (!active) return;
      setHistory(histRes.data.data ?? []);
      setJobs(jobsRes.data.data ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleJobSelect = (value) => {
    setTrackedJobId(value);
    const job = jobs.find((j) => String(j.id) === String(value));
    if (job) {
      setCompany(job.company || "");
      setRole(job.role || "");
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) {
      toast.error("Company and role are required.");
      return;
    }

    setGenerating(true);
    try {
      const res = await api.post("/cover-letters", {
        company: company.trim(),
        role: role.trim(),
        type,
        tone,
        tracked_job_id: trackedJobId ? Number(trackedJobId) : null,
        resume_highlights: resumeHighlights.trim() || null,
        extra_notes: extraNotes.trim() || null,
      });
      const created = res.data.data || res.data;
      setResult(created);
      setHistory((prev) => [created, ...prev]);
      toast.success("Generated successfully!");
    } catch (err) {
      toast.error(err.message || "Generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Could not copy text");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/cover-letters/${id}`);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (result?.id === id) setResult(null);
      toast.success("Deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete");
    }
  };

  return (
    <MainLayout>
      <div className="min-h-screen bg-zinc-950 text-white p-4 md:p-8">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <FaEnvelopeOpenText className="text-violet-400" />
              Cover Letter &amp; Outreach
            </h1>
            <p className="text-zinc-400 mt-2">
              Generate tailored cover letters, cold emails, or LinkedIn DMs for any tracked job.
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 mb-8">
            <form onSubmit={handleGenerate} className="space-y-5">
              <div>
                <label className="block mb-2 text-sm font-medium text-zinc-400">
                  Prefill from Tracked Job (Optional)
                </label>
                <select
                  value={trackedJobId}
                  onChange={(e) => handleJobSelect(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-violet-500 outline-none"
                >
                  <option value="">Select a job...</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.company} — {job.role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Company
                  </label>
                  <input
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g., Stripe"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Role
                  </label>
                  <input
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g., Senior Full Stack Engineer"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Format
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-violet-500 outline-none"
                  >
                    {TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Tone
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-violet-500 outline-none"
                  >
                    {TONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block mb-2 text-sm font-medium text-zinc-400">
                  Your Key Achievements / Skills (Optional)
                </label>
                <textarea
                  value={resumeHighlights}
                  onChange={(e) => setResumeHighlights(e.target.value)}
                  rows={4}
                  placeholder="Bullet points from your resume, metrics, tech stack..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                />
              </div>

              <div>
                <label className="block mb-2 text-sm font-medium text-zinc-400">
                  Extra Context / Job Description (Optional)
                </label>
                <textarea
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  rows={3}
                  placeholder="Paste job requirements or mention a referral..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={generating}
                  className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 transition disabled:opacity-50 font-semibold flex items-center gap-2"
                >
                  {generating ? (
                    <>
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                      Generating...
                    </>
                  ) : (
                    <>
                      <FaMagic /> Generate
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {result && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 mb-10">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xl font-semibold">
                    {result.company} — {result.role}
                  </h2>
                  <p className="text-xs text-zinc-400 capitalize mt-0.5">
                    {result.type?.replace("_", " ")} • {result.tone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(result.content)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm flex items-center gap-2 transition"
                >
                  <FaCopy /> Copy Text
                </button>
              </div>
              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 whitespace-pre-wrap text-zinc-200 leading-relaxed">
                {result.content}
              </div>
            </div>
          )}

          {/* History */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
            <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
              <FaHistory className="text-violet-400" /> Saved Drafts
            </h2>
            {history.length === 0 ? (
              <p className="text-zinc-500 text-sm">No drafts generated yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 bg-zinc-950 border border-zinc-800 rounded-xl p-4"
                  >
                    <button
                      type="button"
                      onClick={() => setResult(item)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="font-medium text-white truncate">
                        {item.company} — {item.role}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5 capitalize">
                        {item.type?.replace("_", " ")} • {item.tone} •{" "}
                        {item.created_at ? new Date(item.created_at).toLocaleString() : ""}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition"
                      title="Delete draft"
                    >
                      <FaTrash />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
