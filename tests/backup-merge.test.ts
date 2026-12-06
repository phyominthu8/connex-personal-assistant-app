import { describe, expect, it } from "vitest";

import { mergeConnexRecords } from "../lib/backup-merge";
import type { LocalTask } from "../lib/local-store";
import type { LocalMilestone, LocalProject } from "../lib/project-store";

const project = (id: string, title: string): LocalProject => ({
  id,
  title,
  type: "work",
  status: "active",
  color: "#4F46E5",
  icon: "folder",
});

const milestone = (id: string, projectId: string): LocalMilestone => ({
  id,
  projectId,
  title: `Milestone ${id}`,
  color: "#16A34A",
  dueDate: "2026-12-10",
  completed: false,
});

const task = (id: string, projectId?: string, milestoneId?: string): LocalTask => ({
  id,
  title: `Task ${id}`,
  color: "#2563EB",
  due: "Tomorrow",
  dueDate: "2026-12-03",
  dueTime: "09:00",
  priority: "Medium",
  project: projectId ? "Imported project" : "Personal",
  projectId,
  milestoneId,
  category: "General",
  complete: false,
});

describe("partial backup import", () => {
  it("imports only new records and skips existing IDs", () => {
    const result = mergeConnexRecords(
      { projects: [project("p1", "Existing")], milestones: [milestone("m1", "p1")], tasks: [task("t1", "p1", "m1")] },
      {
        projects: [project("p1", "Duplicate"), project("p2", "New"), project("p2", "Duplicate in file")],
        milestones: [milestone("m1", "p1"), milestone("m2", "p2")],
        tasks: [task("t1", "p1", "m1"), task("t2", "p2", "m2")],
      },
    );

    expect(result.projects.map((item) => item.id)).toEqual(["p1", "p2"]);
    expect(result.milestones.map((item) => item.id)).toEqual(["m1", "m2"]);
    expect(result.tasks.map((item) => item.id)).toEqual(["t1", "t2"]);
    expect(result.imported).toEqual({ projects: 1, milestones: 1, tasks: 1 });
    expect(result.skipped).toEqual({ projects: 2, milestones: 1, tasks: 1 });
  });

  it("skips orphaned milestones and tasks to preserve relationships", () => {
    const result = mergeConnexRecords(
      { projects: [], milestones: [], tasks: [] },
      {
        projects: [project("p1", "Valid")],
        milestones: [milestone("m1", "missing"), milestone("m2", "p1")],
        tasks: [task("t1", "missing"), task("t2", "p1", "missing"), task("t3", "p1", "m2")],
      },
    );

    expect(result.projects.map((item) => item.id)).toEqual(["p1"]);
    expect(result.milestones.map((item) => item.id)).toEqual(["m2"]);
    expect(result.tasks.map((item) => item.id)).toEqual(["t3"]);
    expect(result.skipped).toEqual({ projects: 0, milestones: 1, tasks: 2 });
  });
});
