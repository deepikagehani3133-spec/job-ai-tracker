import { useState } from "react";
import { STATUS_BADGES, DATE_FORMAT } from "../../lib/theme";
import { Badge } from "../../components/ui";
import { FaCalendarAlt, FaMapMarkerAlt } from "react-icons/fa";

const COLUMNS = [
  { key: "Applied", label: "Applied", accent: "border-t-blue-500" },
  { key: "Interview", label: "Interview", accent: "border-t-yellow-500" },
  { key: "Offer", label: "Offer", accent: "border-t-emerald-500" },
  { key: "Rejected", label: "Rejected", accent: "border-t-red-500" },
  { key: "Withdrawn", label: "Withdrawn", accent: "border-t-zinc-500" },
];

export default function JobKanban({ jobs, onStatusChange, onSelectJob }) {
  const [draggingId, setDraggingId] = useState(null);
  const [overColumn, setOverColumn] = useState(null);

  const handleDragStart = (e, job) => {
    setDraggingId(job.id);
    e.dataTransfer.setData("text/plain", String(job.id));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setOverColumn(null);
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    setOverColumn(null);
    const id = Number(e.dataTransfer.getData("text/plain") || draggingId);
    const job = jobs.find((j) => j.id === id);
    if (!job || job.status === targetStatus) return;
    onStatusChange(job, targetStatus);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 overflow-x-auto pb-2">
      {COLUMNS.map((col) => {
        const colJobs = jobs.filter((j) => j.status === col.key);
        const isOver = overColumn === col.key;

        return (
          <div
            key={col.key}
            onDragOver={(e) => {
              e.preventDefault();
              setOverColumn(col.key);
            }}
            onDragLeave={() => setOverColumn(null)}
            onDrop={(e) => handleDrop(e, col.key)}
            className={`min-h-[320px] rounded-2xl bg-zinc-950/70 border border-t-4 ${col.accent} p-3 transition ${
              isOver ? "border-violet-500 bg-violet-500/5" : "border-zinc-800"
            }`}
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="font-semibold text-sm text-zinc-200">{col.label}</h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                {colJobs.length}
              </span>
            </div>

            <div className="space-y-3">
              {colJobs.length === 0 ? (
                <div className="text-xs text-zinc-600 text-center py-8 border border-dashed border-zinc-800 rounded-xl">
                  Drop here
                </div>
              ) : (
                colJobs.map((job) => (
                  <div
                    key={job.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, job)}
                    onDragEnd={handleDragEnd}
                    onClick={() => onSelectJob(job)}
                    className={`cursor-grab active:cursor-grabbing rounded-xl bg-zinc-900 border border-zinc-800 hover:border-violet-500/50 p-3.5 transition ${
                      draggingId === job.id ? "opacity-50 scale-[0.98]" : ""
                    }`}
                  >
                    <p className="font-semibold text-white text-sm truncate">
                      {job.company}
                    </p>
                    <p className="text-zinc-400 text-xs mt-0.5 truncate">{job.role}</p>

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <Badge className={`${STATUS_BADGES[job.status] || ""} text-[10px]`}>
                        {job.status_label ?? job.status}
                      </Badge>
                    </div>

                    <div className="mt-2.5 space-y-1 text-[11px] text-zinc-500">
                      {job.location && (
                        <p className="flex items-center gap-1.5 truncate">
                          <FaMapMarkerAlt className="shrink-0" /> {job.location}
                        </p>
                      )}
                      {job.applied_at && (
                        <p className="flex items-center gap-1.5">
                          <FaCalendarAlt className="shrink-0" />
                          {DATE_FORMAT(job.applied_at)}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
