import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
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

function JobCardContent({ job }) {
  return (
    <>
      <p className="font-semibold text-white text-sm truncate">{job.company}</p>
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
    </>
  );
}

function DraggableJobCard({ job, onSelectJob }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `job-${job.id}`,
    data: { job },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onSelectJob(job)}
      className={`cursor-grab active:cursor-grabbing rounded-xl bg-zinc-900 border border-zinc-800 hover:border-violet-500/50 p-3.5 transition touch-none ${
        isDragging ? "opacity-30" : ""
      }`}
    >
      <JobCardContent job={job} />
    </div>
  );
}

function DroppableColumn({ column, jobs, onSelectJob }) {
  const { isOver, setNodeRef } = useDroppable({
    id: column.key,
    data: { status: column.key },
  });

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[340px] rounded-2xl bg-zinc-950/70 border border-t-4 ${column.accent} p-3 transition ${
        isOver ? "border-violet-500 bg-violet-500/10" : "border-zinc-800"
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="font-semibold text-sm text-zinc-200">{column.label}</h3>
        <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
          {jobs.length}
        </span>
      </div>

      <div className="space-y-3">
        {jobs.length === 0 ? (
          <div className="text-xs text-zinc-600 text-center py-8 border border-dashed border-zinc-800 rounded-xl">
            Drop here
          </div>
        ) : (
          jobs.map((job) => (
            <DraggableJobCard key={job.id} job={job} onSelectJob={onSelectJob} />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * JobKanban — accessible pointer & keyboard drag-and-drop board using @dnd-kit/core.
 */
export default function JobKanban({ jobs, onStatusChange, onSelectJob }) {
  const [activeJob, setActiveJob] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  );

  const handleDragStart = (event) => {
    setActiveJob(event.active.data.current?.job ?? null);
  };

  const handleDragEnd = (event) => {
    const dragged = event.active.data.current?.job;
    const targetStatus = event.over?.id;
    setActiveJob(null);

    if (!dragged || !targetStatus || typeof targetStatus !== "string") return;
    if (dragged.status === targetStatus) return;

    onStatusChange(dragged, targetStatus);
  };

  const handleDragCancel = () => {
    setActiveJob(null);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 overflow-x-auto pb-2">
        {COLUMNS.map((col) => (
          <DroppableColumn
            key={col.key}
            column={col}
            jobs={jobs.filter((j) => j.status === col.key)}
            onSelectJob={onSelectJob}
          />
        ))}
      </div>

      <DragOverlay>
        {activeJob ? (
          <div className="rounded-xl bg-zinc-900 border border-violet-500 p-3.5 shadow-2xl shadow-violet-950/60 w-60 opacity-95 rotate-1">
            <JobCardContent job={activeJob} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
