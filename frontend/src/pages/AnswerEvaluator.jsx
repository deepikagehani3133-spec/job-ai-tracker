import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import toast from "react-hot-toast";
import MainLayout from "../layouts/MainLayout";
import {
  FaChartBar,
  FaClipboardList,
  FaCommentDots,
  FaCheckCircle,
  FaTimesCircle,
  FaLightbulb,
  FaRedo,
  FaHistory,
  FaTrash,
} from "react-icons/fa";

function AnswerEvaluator() {
  const { user } = useAuth();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [evaluationError, setEvaluationError] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .get("/ai/answer-evaluations")
      .then((res) => {
        if (active) setHistory(res.data.data ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleEvaluate = async () => {
    if (!question.trim()) {
      toast.error("Please enter a question");
      return;
    }

    if (!answer.trim() || answer.length < 20) {
      toast.error("Answer is too short (minimum 20 characters)");
      return;
    }

    setIsEvaluating(true);
    setEvaluationError(null);
    setEvaluationResult(null);

    try {
      const response = await api.post("/ai/answer-evaluations", {
        question,
        answer,
      });

      const created = response.data.data || response.data;
      setEvaluationResult(created);
      setHistory((prev) => [created, ...prev]);
      toast.success("Answer evaluation complete!");
    } catch (error) {
      setEvaluationError(error.message || "Evaluation failed");
      toast.error(error.message || "Failed to evaluate answer");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    try {
      await api.delete(`/ai/answer-evaluations/${id}`);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (evaluationResult?.id === id) setEvaluationResult(null);
      toast.success("Evaluation deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete evaluation");
    }
  };

  const handleReset = () => {
    setQuestion("");
    setAnswer("");
    setEvaluationResult(null);
    setEvaluationError(null);
  };

  if (!user) return null;

  return (
    <MainLayout>
      <div className="min-h-screen bg-zinc-950 text-white p-4 md:p-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <FaClipboardList className="text-violet-400" />
              Answer Evaluator
            </h1>
            <p className="text-zinc-400 mt-2">
              Get AI-powered feedback on your interview answers and track your progress.
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 mb-8">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleEvaluate();
              }}
              className="space-y-6"
            >
              <div>
                <label className="block mb-2 text-sm font-medium text-zinc-400">
                  Interview Question
                </label>
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Enter the interview question you want to practice..."
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                  required
                />
              </div>

              <div>
                <label className="block mb-2 text-sm font-medium text-zinc-400">
                  Your Answer
                </label>
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Type your answer here..."
                  rows={7}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                  minLength={20}
                  required
                />
                <div className="flex justify-between mt-2 text-xs text-zinc-500">
                  <span>{answer.length} characters</span>
                  <span>Minimum: 20 characters</span>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isEvaluating}
                  className="px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition disabled:opacity-50 flex items-center gap-2"
                >
                  <FaRedo /> Clear
                </button>
                <button
                  type="submit"
                  disabled={isEvaluating}
                  className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 transition disabled:opacity-50 font-semibold flex items-center gap-2"
                >
                  {isEvaluating ? (
                    <>
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                      Evaluating...
                    </>
                  ) : (
                    <>
                      <FaCheckCircle /> Evaluate Answer
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {evaluationError && (
            <div className="bg-red-900/20 border border-red-800/30 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-4">
                <FaTimesCircle className="text-red-400 mt-1 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-red-400 mb-2">Evaluation Failed</h3>
                  <p className="text-zinc-300">{evaluationError}</p>
                </div>
              </div>
            </div>
          )}

          {evaluationResult && (() => {
            const feedback = evaluationResult.feedback ?? evaluationResult;
            const score = evaluationResult.score ?? feedback.score ?? 0;
            const strengths = Array.isArray(feedback.strengths) ? feedback.strengths : [];
            const improvements = Array.isArray(feedback.improvements) ? feedback.improvements : [];

            return (
              <div className="space-y-6 mb-10">
                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-bold flex items-center gap-2">
                        <FaChartBar className="text-violet-400" /> Response Score
                      </h2>
                      {evaluationResult.question && (
                        <p className="text-sm text-zinc-400 mt-1 line-clamp-2">
                          {evaluationResult.question}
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
                      ? "Excellent response!"
                      : score >= 60
                        ? "Good response with room for improvement"
                        : "Needs significant improvement"}
                  </p>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                  <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                    <FaCommentDots className="text-violet-400" /> Feedback Summary
                  </h2>
                  <p className="text-zinc-300 leading-relaxed">
                    {feedback.summary || "No summary provided"}
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                      <FaCheckCircle className="text-emerald-400" /> Strengths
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
                    <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                      <FaTimesCircle className="text-red-400" /> Areas for Improvement
                    </h2>
                    {improvements.length > 0 ? (
                      <ul className="space-y-2 text-zinc-300">
                        {improvements.map((imp, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <FaTimesCircle className="text-red-400 mt-1 flex-shrink-0" />
                            <span>{imp}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-zinc-400 italic">No improvements suggested</p>
                    )}
                  </div>
                </div>

                {feedback.improved_answer && (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                      <FaLightbulb className="text-amber-400" /> Suggested Improved Answer
                    </h2>
                    <div className="bg-zinc-800/50 rounded-xl p-4">
                      <p className="text-zinc-300 whitespace-pre-wrap">
                        {feedback.improved_answer}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    onClick={handleReset}
                    className="px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition flex items-center gap-2"
                  >
                    <FaRedo /> Evaluate Another
                  </button>
                </div>
              </div>
            );
          })()}

          {/* History */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
            <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
              <FaHistory className="text-violet-400" /> Recent Evaluations
            </h2>
            {history.length === 0 ? (
              <p className="text-zinc-500 text-sm">No saved evaluations yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 bg-zinc-950 border border-zinc-800 rounded-xl p-4"
                  >
                    <button
                      type="button"
                      onClick={() => setEvaluationResult(item)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="font-medium text-white truncate">{item.question}</p>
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
                      title="Delete evaluation"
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

export default AnswerEvaluator;
