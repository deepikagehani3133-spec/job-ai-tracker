import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import toast from "react-hot-toast";
import MainLayout from "../layouts/MainLayout";
import {
  FaClipboardList,
  FaCheckCircle,
  FaTimesCircle,
  FaChartBar,
  FaEdit,
  FaUndo,
  FaRedo,
  FaSpinner,
  FaArrowRight,
  FaPlayCircle,
  FaCommentDots,
  FaLightbulb,
  FaMicrophone,
  FaStop,
  FaVolumeUp,
  FaHistory,
  FaTrash,
} from "react-icons/fa";

function MockInterview() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const [step, setStep] = useState(1); // 1: setup, 2: interview, 3: results
  const [targetRole, setTargetRole] = useState(searchParams.get("role") || "");
  const [difficulty, setDifficulty] = useState("medium");
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [error, setError] = useState(null);
  const [interviewId, setInterviewId] = useState(null);
  const [history, setHistory] = useState([]);

  // Voice dictation (Web Speech API), Whisper audio recording, & AI follow-up
  const [isListening, setIsListening] = useState(false);
  const [isRecordingWhisper, setIsRecordingWhisper] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [followUp, setFollowUp] = useState(null);
  const [loadingFollowUp, setLoadingFollowUp] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/mock-interviews")
      .then((res) => {
        if (active) setHistory(res.data.data ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  const readQuestionAloud = () => {
    const text = questions[currentQuestionIndex];
    if (!text || !("speechSynthesis" in window)) {
      toast.error("Speech synthesis is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  };

  const toggleWhisperRecording = async () => {
    if (isRecordingWhisper) {
      mediaRecorderRef.current?.stop();
      setIsRecordingWhisper(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Audio recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const formData = new FormData();
          formData.append("audio", blob, "answer.webm");
          const res = await api.post("/ai/transcribe", formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          const transcript = res.data?.text?.trim();
          if (transcript) {
            setCurrentAnswer((prev) => `${prev}${prev ? " " : ""}${transcript}`);
            toast.success("Transcribed with Groq Whisper!");
          } else {
            toast.error("No speech detected in recording.");
          }
        } catch (err) {
          toast.error(err.message || "Transcription failed.");
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingWhisper(true);
      toast.success("Recording... click Stop to transcribe with Whisper.");
    } catch {
      toast.error("Microphone permission denied.");
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast.error("Voice dictation is not supported in this browser.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + " ";
      }
      setCurrentAnswer((prev) => `${prev}${prev ? " " : ""}${transcript.trim()}`);
    };

    recognition.onerror = () => {
      setIsListening(false);
      toast.error("Microphone error — please check permissions.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
    toast.success("Listening... click Stop when finished.");
  };

  const stopVoiceIfActive = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    if (isRecordingWhisper && mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
      setIsRecordingWhisper(false);
    }
    window.speechSynthesis?.cancel();
  };

  const startInterview = async () => {
    if (!targetRole.trim()) {
      toast.error("Please enter a target role");
      return;
    }

    setIsLoading(true);
    setError(null);
    setFollowUp(null);

    try {
      const response = await api.post("/mock-interviews", {
        target_role: targetRole,
        difficulty,
      });

      const interviewData = response.data.data || response.data;
      setQuestions(interviewData.questions || []);
      setAnswers(Array(interviewData.questions?.length || 0).fill(""));
      setCurrentQuestionIndex(0);
      setCurrentAnswer("");
      setInterviewId(interviewData.id);
      setHistory((prev) => [interviewData, ...prev]);
      setStep(2);
      toast.success("Mock interview started!");
    } catch (err) {
      setError(err.message || "Failed to start interview");
      toast.error(err.message || "Could not start interview");
    } finally {
      setIsLoading(false);
    }
  };

  const goToNextQuestion = () => {
    stopVoiceIfActive();
    const answersCopy = [...answers];
    answersCopy[currentQuestionIndex] = currentAnswer;
    setAnswers(answersCopy);
    setFollowUp(null);

    if (currentQuestionIndex < questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);
      setCurrentAnswer(answersCopy[nextIndex] || "");
    }
  };

  const goToPreviousQuestion = () => {
    stopVoiceIfActive();
    const answersCopy = [...answers];
    answersCopy[currentQuestionIndex] = currentAnswer;
    setAnswers(answersCopy);
    setFollowUp(null);

    if (currentQuestionIndex > 0) {
      const prevIndex = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prevIndex);
      setCurrentAnswer(answersCopy[prevIndex] || "");
    }
  };

  const requestFollowUp = async () => {
    if (!interviewId || currentAnswer.trim().length < 10) {
      toast.error("Write or dictate at least a short answer first.");
      return;
    }
    setLoadingFollowUp(true);
    try {
      const res = await api.post(`/mock-interviews/${interviewId}/follow-up`, {
        question: questions[currentQuestionIndex],
        answer: currentAnswer,
      });
      setFollowUp(res.data.data);
    } catch (err) {
      toast.error(err.message || "Could not generate follow-up question.");
    } finally {
      setLoadingFollowUp(false);
    }
  };

  const submitInterview = async () => {
    stopVoiceIfActive();
    const answersCopy = [...answers];
    answersCopy[currentQuestionIndex] = currentAnswer;
    setAnswers(answersCopy);

    const emptyAnswers = answersCopy.filter((ans) => !ans.trim());
    if (emptyAnswers.length > 0) {
      toast.error("Please answer all questions before submitting");
      return;
    }

    if (!interviewId) {
      toast.error("Unable to submit interview: missing interview ID");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await api.post(`/mock-interviews/${interviewId}/submit`, {
        answers: answersCopy,
      });

      const interviewData = response.data.data || response.data;
      if (!interviewData.evaluation) {
        throw new Error("Evaluation response was empty.");
      }
      setEvaluation(interviewData.evaluation);
      setHistory((prev) =>
        prev.map((item) => (item.id === interviewData.id ? interviewData : item))
      );
      setStep(3);
      toast.success("Interview evaluated!");
    } catch (err) {
      setError(err.message || "Failed to submit interview");
      toast.error(err.message || "Could not submit interview");
    } finally {
      setIsSubmitting(false);
    }
  };

  const viewPastInterview = (item) => {
    if (item.evaluation) {
      setEvaluation(item.evaluation);
      setInterviewId(item.id);
      setTargetRole(item.target_role);
      setStep(3);
    } else {
      setInterviewId(item.id);
      setTargetRole(item.target_role);
      setDifficulty(item.difficulty);
      setQuestions(item.questions || []);
      setAnswers(Array(item.questions?.length || 0).fill(""));
      setCurrentQuestionIndex(0);
      setCurrentAnswer("");
      setStep(2);
    }
  };

  const deleteHistory = async (id) => {
    try {
      await api.delete(`/mock-interviews/${id}`);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      toast.success("Interview deleted");
    } catch (err) {
      toast.error(err.message || "Failed to delete interview");
    }
  };

  const restartInterview = () => {
    stopVoiceIfActive();
    setStep(1);
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setAnswers([]);
    setCurrentAnswer("");
    setEvaluation(null);
    setFollowUp(null);
    setInterviewId(null);
    setError(null);
  };

  if (!user) return null;

  return (
    <MainLayout>
      <div className="min-h-screen bg-zinc-950 text-white p-4 md:p-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <FaClipboardList className="text-violet-400" />
              Mock Interview Practice
            </h1>
            <p className="text-zinc-400 mt-2">
              Practice with AI-generated questions, voice dictation, and live follow-up probing.
            </p>
          </div>

          {/* Step 1: Setup */}
          {step === 1 && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 mb-8">
              <h2 className="text-xl font-semibold mb-4">Get Started</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startInterview();
                }}
                className="space-y-6"
              >
                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Target Job Role
                  </label>
                  <input
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g., Frontend Developer, Data Scientist"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-zinc-400">
                    Difficulty Level
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-violet-500 outline-none"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 transition disabled:opacity-50 flex items-center gap-2 font-semibold"
                  >
                    {isLoading ? (
                      <>
                        <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                        Starting...
                      </>
                    ) : (
                      <>
                        <FaPlayCircle /> Start Interview
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Step 2: Interview */}
          {step === 2 && (
            <>
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xl font-semibold">
                    Question {currentQuestionIndex + 1} of {questions.length}
                  </h2>
                  <button
                    type="button"
                    onClick={restartInterview}
                    className="text-sm text-zinc-400 hover:text-white"
                  >
                    Exit session
                  </button>
                </div>
                <div className="w-full bg-zinc-800/50 rounded-full h-2.5">
                  <div
                    className="bg-gradient-to-r from-violet-500 to-violet-600 h-2.5 rounded-full transition-all duration-500"
                    style={{
                      width: `${((currentQuestionIndex + 1) / Math.max(questions.length, 1)) * 100}%`,
                    }}
                  ></div>
                </div>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-10 h-10 flex items-center justify-center bg-violet-900/20 rounded-full text-violet-400 shrink-0">
                    <FaEdit />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-white text-lg mb-2">
                        {questions[currentQuestionIndex] || "Loading question..."}
                      </h3>
                      <button
                        type="button"
                        onClick={readQuestionAloud}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 shrink-0 transition"
                        title="Read question aloud"
                      >
                        <FaVolumeUp /> Listen
                      </button>
                    </div>
                    <p className="text-zinc-400 text-sm">
                      Type, dictate live, or record with Groq Whisper AI transcription.
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <label className="text-sm font-medium text-zinc-400">
                      Your Answer
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleWhisperRecording}
                        disabled={isTranscribing || isListening}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition disabled:opacity-50 ${
                          isRecordingWhisper
                            ? "bg-red-500/20 text-red-300 border border-red-500/40"
                            : "bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200"
                        }`}
                      >
                        {isRecordingWhisper ? <FaStop /> : <FaMicrophone />}
                        {isTranscribing
                          ? "Transcribing..."
                          : isRecordingWhisper
                            ? "Stop & Transcribe"
                            : "Whisper AI"}
                      </button>
                      <button
                        type="button"
                        onClick={toggleVoiceInput}
                        disabled={isRecordingWhisper || isTranscribing}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition disabled:opacity-50 ${
                          isListening
                            ? "bg-red-500/20 text-red-300 border border-red-500/40"
                            : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                        }`}
                      >
                        {isListening ? <FaStop /> : <FaMicrophone />}
                        {isListening ? "Stop Dictation" : "Live Dictate"}
                      </button>
                      <button
                        type="button"
                        onClick={requestFollowUp}
                        disabled={loadingFollowUp}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-medium flex items-center gap-2 transition disabled:opacity-50"
                      >
                        <FaLightbulb />
                        {loadingFollowUp ? "Thinking..." : "Ask Follow-Up"}
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={currentAnswer}
                    onChange={(e) => setCurrentAnswer(e.target.value)}
                    placeholder="Type or dictate your answer here..."
                    rows={8}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:border-violet-500 outline-none resize-y"
                  />
                  <div className="flex justify-between mt-2 text-xs text-zinc-500">
                    <span>Words: {currentAnswer.trim().split(/\s+/).filter(Boolean).length}</span>
                    <span>Characters: {currentAnswer.length}</span>
                  </div>
                </div>

                {followUp && (
                  <div className="mt-5 p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30">
                    <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold mb-1">
                      AI Interviewer Follow-Up
                    </p>
                    <p className="text-white font-medium">{followUp.follow_up}</p>
                    {followUp.hint && (
                      <p className="text-xs text-zinc-400 mt-2">Tip: {followUp.hint}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-8 flex justify-between">
                <button
                  onClick={goToPreviousQuestion}
                  disabled={currentQuestionIndex === 0 || isLoading || isSubmitting}
                  className="px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition disabled:opacity-50 flex items-center gap-2"
                >
                  <FaUndo /> Previous
                </button>

                <button
                  onClick={
                    currentQuestionIndex === questions.length - 1
                      ? submitInterview
                      : goToNextQuestion
                  }
                  disabled={isLoading || isSubmitting}
                  className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 transition disabled:opacity-50 flex items-center gap-2 font-semibold"
                >
                  {isSubmitting ? (
                    <>
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                      Submitting...
                    </>
                  ) : currentQuestionIndex === questions.length - 1 ? (
                    <>
                      <FaCheckCircle /> Finish Interview
                    </>
                  ) : (
                    <>
                      <FaArrowRight /> Next Question
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {/* Step 3: Results */}
          {step === 3 && (
            <>
              {!evaluation && !error && (
                <div className="text-center text-zinc-500 py-12">
                  <FaSpinner className="animate-spin h-8 w-8 mx-auto mb-4" />
                  <p>Getting your evaluation...</p>
                </div>
              )}

              {error && (
                <div className="bg-red-900/20 border border-red-800/30 rounded-xl p-6 mb-6">
                  <div className="flex items-start gap-4">
                    <FaTimesCircle className="text-red-400 mt-1 flex-shrink-0" />
                    <div>
                      <h3 className="font-semibold text-red-400 mb-2">Evaluation Failed</h3>
                      <p className="text-zinc-300">{error}</p>
                    </div>
                  </div>
                </div>
              )}

              {evaluation && (
                <div className="space-y-6 mb-10">
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-xl font-bold flex items-center gap-2">
                        <FaChartBar className="text-violet-400" /> Overall Score
                      </h2>
                      <div className="text-5xl font-bold text-violet-400">
                        {evaluation.overall_score}/100
                      </div>
                    </div>
                    <div className="w-full bg-zinc-800/50 rounded-full h-4 mb-3">
                      <div
                        className="bg-gradient-to-r from-violet-500 to-violet-600 h-4 rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.min(Number(evaluation.overall_score) || 0, 100)}%`,
                        }}
                      ></div>
                    </div>
                    <p className="text-center text-zinc-400">
                      {evaluation.overall_score >= 80
                        ? "Excellent performance!"
                        : evaluation.overall_score >= 60
                          ? "Good effort with room for growth"
                          : "Keep practicing — you will get there!"}
                    </p>
                  </div>

                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                    <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                      <FaCommentDots className="text-violet-400" /> Feedback Summary
                    </h2>
                    <p className="text-zinc-300 leading-relaxed">
                      {evaluation.summary || "No summary provided"}
                    </p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                      <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                        <FaCheckCircle className="text-emerald-400" /> Strengths
                      </h2>
                      {(evaluation.strengths || []).length > 0 ? (
                        <ul className="space-y-2 text-zinc-300">
                          {evaluation.strengths.map((strength, index) => (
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
                      {(evaluation.improvements || []).length > 0 ? (
                        <ul className="space-y-2 text-zinc-300">
                          {evaluation.improvements.map((imp, index) => (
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

                  {evaluation.improved_answer && (
                    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
                      <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                        <FaLightbulb className="text-amber-400" /> Example Improved Answer
                      </h2>
                      <div className="bg-zinc-800/50 rounded-xl p-4">
                        <p className="text-zinc-300 whitespace-pre-wrap">
                          {evaluation.improved_answer}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      onClick={restartInterview}
                      className="px-6 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition flex items-center gap-2"
                    >
                      <FaRedo /> New Interview
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* History */}
          {step !== 2 && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
              <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                <FaHistory className="text-violet-400" /> Past Mock Interviews
              </h2>
              {history.length === 0 ? (
                <p className="text-zinc-500 text-sm">No mock interviews yet.</p>
              ) : (
                <div className="space-y-3">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 bg-zinc-950 border border-zinc-800 rounded-xl p-4"
                    >
                      <button
                        type="button"
                        onClick={() => viewPastInterview(item)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="font-medium text-white truncate">
                          {item.target_role}{" "}
                          <span className="text-xs text-zinc-400 capitalize">
                            ({item.difficulty})
                          </span>
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {item.status === "completed" ? "Completed" : "In progress"} •{" "}
                          {item.created_at ? new Date(item.created_at).toLocaleString() : ""}
                        </p>
                      </button>
                      <span className="text-sm font-bold text-violet-400 shrink-0">
                        {item.evaluation?.overall_score !== undefined
                          ? `${item.evaluation.overall_score}/100`
                          : "Resume"}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteHistory(item.id)}
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition"
                        title="Delete interview"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}

export default MockInterview;
