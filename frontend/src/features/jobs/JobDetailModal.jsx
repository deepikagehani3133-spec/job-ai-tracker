import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Modal, Badge, Button } from "../../components/ui";
import { STATUS_BADGES, DATE_FORMAT, DATETIME_FORMAT, SALARY_FORMAT } from "../../lib/theme";
import { downloadJobIcs } from "./api";
import {
  FaCalendarPlus,
  FaExternalLinkAlt,
  FaFileAlt,
  FaEnvelopeOpenText,
  FaUserTie,
  FaEdit,
  FaMapMarkerAlt,
  FaMoneyBillWave,
  FaUser,
} from "react-icons/fa";

export default function JobDetailModal({ job, onClose, onEdit }) {
  if (!job) return null;

  const handleDownloadIcs = async () => {
    try {
      await downloadJobIcs(job.id, `interview-${job.company.toLowerCase().replace(/\s+/g, "-")}.ics`);
      toast.success("Calendar invite downloaded");
    } catch (err) {
      toast.error(err.message || "Could not export calendar invite");
    }
  };

  const query = new URLSearchParams({
    job_id: String(job.id),
    role: job.role || "",
    company: job.company || "",
  }).toString();

  return (
    <Modal isOpen={!!job} onClose={onClose} title={job.company} maxWidth="max-w-2xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-medium text-zinc-200">{job.role}</p>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-zinc-400">
              {job.location && (
                <span className="flex items-center gap-1.5">
                  <FaMapMarkerAlt className="text-violet-400" /> {job.location}
                </span>
              )}
              {(job.salary_min || job.salary_max) && (
                <span className="flex items-center gap-1.5">
                  <FaMoneyBillWave className="text-emerald-400" />
                  {SALARY_FORMAT(job.salary_min, job.salary_max)}
                </span>
              )}
            </div>
          </div>
          <Badge className={STATUS_BADGES[job.status] || ""}>
            {job.status_label ?? job.status}
          </Badge>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5">
            <p className="text-zinc-500 text-xs mb-1">Applied Date</p>
            <p className="text-zinc-200">{DATE_FORMAT(job.applied_at) || "—"}</p>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5">
            <p className="text-zinc-500 text-xs mb-1">Interview Date</p>
            <div className="flex items-center justify-between gap-2">
              <p className="text-zinc-200">{job.interview_at ? DATETIME_FORMAT(job.interview_at) : "Not scheduled"}</p>
              {job.interview_at && (
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1 shrink-0"
                >
                  <FaCalendarPlus /> .ics
                </button>
              )}
            </div>
          </div>
        </div>

        {(job.contact_name || job.contact_email || job.source_url) && (
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2 text-sm">
            {(job.contact_name || job.contact_email) && (
              <p className="flex items-center gap-2 text-zinc-300">
                <FaUser className="text-violet-400" />
                {job.contact_name || "Recruiter"}
                {job.contact_email && (
                  <a
                    href={`mailto:${job.contact_email}`}
                    className="text-cyan-400 hover:underline ml-1"
                  >
                    {job.contact_email}
                  </a>
                )}
              </p>
            )}
            {job.source_url && (
              <a
                href={job.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-cyan-400 hover:underline"
              >
                <FaExternalLinkAlt /> View Job Posting
              </a>
            )}
          </div>
        )}

        <div>
          <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Notes</p>
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-300 whitespace-pre-wrap">
            {job.notes || "No notes recorded yet."}
          </div>
        </div>

        {/* AI shortcuts linked to this job */}
        <div className="border-t border-zinc-800 pt-4">
          <p className="text-xs uppercase tracking-wider text-zinc-500 mb-3">
            AI Tools for This Role
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/resume-analyzer?${query}`}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium flex items-center gap-2 transition"
            >
              <FaFileAlt className="text-violet-400" /> Match Resume
            </Link>
            <Link
              to={`/cover-letters?${query}`}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium flex items-center gap-2 transition"
            >
              <FaEnvelopeOpenText className="text-cyan-400" /> Generate Cover Letter
            </Link>
            <Link
              to={`/mock-interview?${query}`}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium flex items-center gap-2 transition"
            >
              <FaUserTie className="text-emerald-400" /> Mock Interview
            </Link>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            onClick={() => {
              onClose();
              onEdit(job);
            }}
          >
            <FaEdit /> Edit Job
          </Button>
        </div>
      </div>
    </Modal>
  );
}
