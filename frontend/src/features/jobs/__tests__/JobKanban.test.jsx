import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import JobKanban from "../JobKanban";

const SAMPLE_JOBS = [
  {
    id: 1,
    company: "Stripe",
    role: "Senior Engineer",
    status: "Applied",
    status_label: "Applied",
    location: "Remote",
    applied_at: "2026-07-10",
  },
  {
    id: 2,
    company: "Figma",
    role: "Frontend Engineer",
    status: "Interview",
    status_label: "Interview",
    location: "San Francisco",
    applied_at: "2026-07-08",
  },
];

describe("JobKanban", () => {
  it("renders all 5 status columns and job cards", () => {
    render(
      <JobKanban
        jobs={SAMPLE_JOBS}
        onStatusChange={vi.fn()}
        onSelectJob={vi.fn()}
      />
    );

    expect(screen.getByRole("heading", { name: "Applied" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Interview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Offer" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Rejected" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Withdrawn" })).toBeInTheDocument();

    expect(screen.getByText("Stripe")).toBeInTheDocument();
    expect(screen.getByText("Figma")).toBeInTheDocument();
  });

  it("calls onSelectJob when a card is clicked", () => {
    const onSelectJob = vi.fn();
    render(
      <JobKanban
        jobs={SAMPLE_JOBS}
        onStatusChange={vi.fn()}
        onSelectJob={onSelectJob}
      />
    );

    fireEvent.click(screen.getByText("Stripe"));
    expect(onSelectJob).toHaveBeenCalledWith(SAMPLE_JOBS[0]);
  });
});
