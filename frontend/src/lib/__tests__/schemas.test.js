import { describe, it, expect } from "vitest";
import { jobSchema, userUpdateSchema } from "../schemas";

describe("jobSchema", () => {
  it("accepts valid job payload and coerces salary strings", () => {
    const parsed = jobSchema.parse({
      company: "Acme Corp",
      role: "Backend Engineer",
      status: "Interview",
      salary_min: "90000",
      salary_max: "120000",
      source_url: "https://example.com/jobs/1",
      contact_email: "recruiter@example.com",
    });

    expect(parsed.salary_min).toBe(90000);
    expect(parsed.salary_max).toBe(120000);
    expect(parsed.status).toBe("Interview");
  });

  it("rejects salary_max less than salary_min", () => {
    const res = jobSchema.safeParse({
      company: "Acme",
      role: "Engineer",
      salary_min: 150000,
      salary_max: 100000,
    });

    expect(res.success).toBe(false);
    expect(res.error.issues.some((i) => i.path[0] === "salary_max")).toBe(true);
  });

  it("rejects invalid source URL and contact email", () => {
    const res = jobSchema.safeParse({
      company: "Acme",
      role: "Engineer",
      source_url: "not-a-url",
      contact_email: "bad-email",
    });

    expect(res.success).toBe(false);
    const paths = res.error.issues.map((i) => i.path[0]);
    expect(paths).toContain("source_url");
    expect(paths).toContain("contact_email");
  });
});

describe("userUpdateSchema", () => {
  it("accepts valid user update payload", () => {
    const res = userUpdateSchema.safeParse({
      name: "Priya Patel",
      email: "priya@example.com",
      role_id: "2",
      is_active: true,
    });

    expect(res.success).toBe(true);
  });

  it("rejects short name and invalid email", () => {
    const res = userUpdateSchema.safeParse({
      name: "A",
      email: "invalid",
    });

    expect(res.success).toBe(false);
    const paths = res.error.issues.map((i) => i.path[0]);
    expect(paths).toContain("name");
    expect(paths).toContain("email");
  });
});
