import type { LocalTask } from "./local-store";
import type { LocalMilestone, LocalProject } from "./project-store";

export type BackupEntityCounts = {
  projects: number;
  tasks: number;
  milestones: number;
};

type BackupRecords = {
  projects: LocalProject[];
  tasks: LocalTask[];
  milestones: LocalMilestone[];
};

type MergeResult<T> = {
  records: T[];
  imported: number;
  skipped: number;
};

function uniqueById<T extends { id: string }>(records: T[]): T[] {
  const ids = new Set<string>();
  return records.filter((record) => {
    if (ids.has(record.id)) return false;
    ids.add(record.id);
    return true;
  });
}

function mergeUnique<T extends { id: string }>(current: T[], incoming: T[]): MergeResult<T> {
  const records = uniqueById(current);
  const ids = new Set(records.map((record) => record.id));
  let imported = 0;
  let skipped = 0;

  for (const record of incoming) {
    if (ids.has(record.id)) {
      skipped += 1;
      continue;
    }
    ids.add(record.id);
    records.push(record);
    imported += 1;
  }

  return { records, imported, skipped };
}

export type PartialImportResult = BackupRecords & {
  imported: BackupEntityCounts;
  skipped: BackupEntityCounts;
};

/**
 * Merge an exported backup into local data without replacing anything that is
 * already present. IDs are the stable identity for each entity type.
 *
 * The relationship checks intentionally happen after projects and milestones
 * are merged so a task or milestone can refer to an existing local record or
 * to a record included in the same backup.
 */
export function mergeConnexRecords(current: BackupRecords, incoming: BackupRecords): PartialImportResult {
  const projectMerge = mergeUnique(current.projects, incoming.projects);
  const projects = projectMerge.records;
  const projectIds = new Set(projects.map((project) => project.id));

  const validMilestones = incoming.milestones.filter((milestone) => projectIds.has(milestone.projectId));
  const milestoneMerge = mergeUnique(current.milestones, validMilestones);
  const milestones = milestoneMerge.records;
  const milestoneIds = new Set(milestones.map((milestone) => milestone.id));

  const validTasks = incoming.tasks.filter(
    (task) =>
      (!task.projectId || projectIds.has(task.projectId)) &&
      (!task.milestoneId || milestoneIds.has(task.milestoneId)),
  );
  const taskMerge = mergeUnique(current.tasks, validTasks);

  return {
    projects,
    tasks: taskMerge.records,
    milestones,
    imported: {
      projects: projectMerge.imported,
      tasks: taskMerge.imported,
      milestones: milestoneMerge.imported,
    },
    skipped: {
      projects: projectMerge.skipped,
      tasks: incoming.tasks.length - validTasks.length + taskMerge.skipped,
      milestones: incoming.milestones.length - validMilestones.length + milestoneMerge.skipped,
    },
  };
}
