import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import toast from "react-hot-toast";
import MainLayout from "../layouts/MainLayout";
import {
  FaFileAlt,
  FaChartBar,
  FaLightbulb,
  FaCheckCircle,
  FaTimesCircle,
  FaUpload,
  FaHistory,
  FaTrash,
  FaTags,
} from "react-icons/fa";

function ResumeAnalyzer() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [resumeText, setResumeText] = useState("");
  const [targetRole, setTargetRole] = useState(searchParams.get("role") || "");
  const [trackedJobId, setTrackedJobId] = useState(searchParams.get("job_id") || "");
  const [jobDescription, setJobDescription] = useState("");
  const [jobs, setJobs] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analysisError, setAnalysisError] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/ai/resume-analyses").catch(() => ({ data: { data: [] } })),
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

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/ai/resume-analyses/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResumeText(res.data.text || "");
      toast.success(`Extracted text from ${res.data.filename}`);
    } catch (err) {
      toast.error(err.message || "Could not read resume file.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAnalyze = async () => {
    if (!resumeText.trim()) {
      toast.error("Please enter or upload your resume text");
      return;
    }

    if (resumeText.length < 80) {
      toast.error("Resume text is too short (minimum 80 characters)");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const response = await api.post("/ai/resume-analyses", {
        resume_text: resumeText,
        target_role: targetRole || null,
        tracked_job_id: trackedJobId ? Number(trackedJobId) : null,
        job_description: jobDescription.trim() || null,
      });

      const created = response.data.data || response.data;
      setAnalysisResult(created);
      setHistory((prev) => [created, ...prev]);
      toast.success("Resume analysis complete!");
    } catch (error) {
      setAnalysisError(error.message || "Analysis failed");
      toast.error(error.message || "Failed to analyze resume");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    try {
      await api.delete(`/ai/resume-analyses/${id}`);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (analysisResult?.id === id) setAnalysisResult(null);
      toast.success("Analysis deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete analysis");
    }
  };

  const handleJobSelect = (value) => {
    setTrackedJobId(value);
    const job = jobs.find((j) => String(j.id) === String(value));
    if (job && !targetRole) {
      setTargetRole(job.role);
    }
  };

  if (!user) return null;

  return (
    <MainLayout>
      <div className="min-h-screen bg-zinc-950 text-white p-4 md:p-8">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <FaFileAlt className="text-violet-400" />
              Resume Analyzer
            </h1>
            <p className="text-zinc-400 mt-2">
              Upload or paste your resume and match it against a target role or job description.
            </p>
          </div>

          {/* Form */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 mb-8">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAnalyze();
              }}
              className="space-y-6"
            >
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Link to Tracked Job (Optional)
                  </label>
                  <select
                    value={trackedJobId}
                    onChange={(e) => handleJobSelect(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-violet-500 outline-none"
                  >
                    <option value="">None</option>
                    {jobs.map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.company} — {job.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Target Job Role (Optional)
                  </label>
                  <input
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g., Senior Software Engineer"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-sm font-medium text-zinc-400">
                    Resume Text
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.md,.docx,.pdf"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium flex items-center gap-2 transition disabled:opacity-50"
                    >
                      <FaUpload />
                      {uploading ? "Reading file..." : "Upload .docx / .pdf / .txt"}
                    </button>
                  </div>
                </div>
                <textarea
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your resume content here or upload a file above..."
                  rows={10}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                  minLength={80}
                  required
                />
                <div className="flex justify-between mt-2 text-xs text-zinc-500">
                  <span>{resumeText.length} characters</span>
                  <span>Minimum: 80 characters</span>
                </div>
              </div>

              <div>
                <label className="block mb-2 text-sm font-medium text-zinc-400">
                  Job Description (Optional — enables JD match scoring)
                </label>
                <textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job posting description to compare keywords and gaps..."
                  rows={5}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 transition disabled:opacity-50 font-semibold flex items-center gap-2"
                >
                  {isAnalyzing ? (
                    <>
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <FaChartBar />
                      Analyze Resume
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Errors */}
          {analysisError && (
            <div className="bg-red-900/20 border border-red-800/30 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-4">
                <FaTimesCircle className="text-red-400 mt-1 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-red-400 mb-2">Analysis Failed</h3>
                  <p className="text-zinc-300">{analysisError}</p>
                </div>
              </div>
            </div>
          )}

          {/* Results */}
          {analysisResult && (() => {
            const analysis = analysisResult.analysis ?? analysisResult;
            const score = analysisResult.score ?? analysis.score ?? 0;
            const strengths = Array.isArray(analysis.strengths) ? analysis.strengths : [];
            const gaps = Array.isArray(analysis.gaps) ? analysis.gaps : [];
            const recommendations = Array.isArray(analysis.recommendations) ? analysis.recommendations : [];
            const keywordMatches = Array.isArray(analysis.keyword_matches) ? analysis.keyword_matches : [];

            return (
              <div className="space-y-6 mb-10">
                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-semibold flex items-center gap-2">
                        <FaChartBar className="text-violet-400" /> Match Score
                      </h2>
                      {(analysisResult.tracked_job || analysisResult.target_role) && (
                        <p className="text-sm text-zinc-400 mt-1">
                          {analysisResult.tracked_job
                            ? `${analysisResult.tracked_job.company} — ${analysisResult.tracked_job.role}`
                            : analysisResult.target_role}
                        </p>
                      )}
                    </div>
                    <div className="text-5xl font-bold text-violet-400">{score}/100</div>
                  </div>
                  <div className="w-full bg-zinc-800/50 rounded-full h-4 mb-3">
                    <div
                      className="bg-gradient-to-r from-violet-500 to-violet-600 h-4 rounded-full transition-all duration-700"
                      style={{ width: `${Math.min(score, 100)}%` }}
                    ></div>
                  </div>
                  <p className="text-center text-zinc-400">
                    {score >= 80
                      ? "Excellent match!"
                      : score >= 60
                        ? "Good match with room for improvement"
                        : "Needs significant improvement"}
                  </p>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                  <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                    <FaFileAlt className="text-violet-400" /> Summary
                  </h2>
                  <p className="text-zinc-300 leading-relaxed">
                    {analysis.summary || "No summary provided"}
                  </p>
                </div>

                {keywordMatches.length > 0 && (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                      <FaTags className="text-cyan-400" /> Matched Keywords
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {keywordMatches.map((kw, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-sm"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                      <FaLightbulb className="text-emerald-400" /> Strengths
                    </h2>
                    {strengths.length > 0 ? (
                      <ul className="space-y-2 text-zinc-300">
                        {strengths.map((strength, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <FaCheckCircle className="text-emerald-400 mt-1 flex-shrink-0" />
                            <span>{strength}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-zinc-400 italic">No strengths identified</p>
                    )}
                  </div>

                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                      <FaTimesCircle className="text-red-400" /> Areas for Improvement
                    </h2>
                    {gaps.length > 0 ? (
                      <ul className="space-y-2 text-zinc-300">
                        {gaps.map((gap, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <FaTimesCircle className="text-red-400 mt-1 flex-shrink-0" />
                            <span>{gap}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-zinc-400 italic">No gaps identified</p>
                    )}
                  </div>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                  <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                    <FaCheckCircle className="text-violet-400" /> Recommendations
                  </h2>
                  {recommendations.length > 0 ? (
                    <ol className="list-decimal list-inside space-y-2 text-zinc-300">
                      {recommendations.map((rec, index) => (
                        <li key={index}>{rec}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-zinc-400 italic">No recommendations provided</p>
                  )}
                </div>
              </div>
            );
          })()}

          {/* History */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
            <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
              <FaHistory className="text-violet-400" /> Recent Analyses
            </h2>
            {history.length === 0 ? (
              <p className="text-zinc-500 text-sm">No saved analyses yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 bg-zinc-950 border border-zinc-800 rounded-xl p-4"
                  >
                    <button
                      type="button"
                      onClick={() => setAnalysisResult(item)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="font-medium text-white truncate">
                        {item.tracked_job
                          ? `${item.tracked_job.company} — ${item.tracked_job.role}`
                          : item.target_role || "General Resume Analysis"}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {item.created_at ? new Date(item.created_at).toLocaleString() : ""}
                      </p>
                    </button>
                    <span className="text-sm font-bold text-violet-400 shrink-0">
                      {item.score ?? 0}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(item.id)}
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition"
                      title="Delete analysis"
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

export default ResumeAnalyzer;
