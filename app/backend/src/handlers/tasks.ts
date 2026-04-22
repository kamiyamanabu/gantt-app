import type { Request, Response } from 'express';

import { pool } from '../db.js';

type DbTaskRow = {
  id: number;
  task_name: string;
  assignee_user_id: number;
  assignee_name: string;
  assignee_role: 'admin' | 'worker';
  start_date: string;
  end_date: string;
  effort_days: number;
  version: number;
  baseline_start_date: string | null;
  baseline_end_date: string | null;
  baseline_assignee_user_id: number | null;
  baseline_effort_days: number | null;
};

type DbDependencyRow = {
  id: number;
  predecessor_task_id: number;
  successor_task_id: number;
  dependency_type: 'FS';
};

type ShiftedTask = {
  id: number;
  startDate: string;
  endDate: string;
};

function toNumber(value: number | string): number {
  return typeof value === 'number' ? value : Number(value);
}

function toDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00`);
}

function toYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function durationDays(startYmd: string, endYmd: string): number {
  const ms = toDate(endYmd).getTime() - toDate(startYmd).getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24)) + 1;
}

async function ensureSeedData(projectId: number): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO projects (id, project_name, status)
       VALUES ($1, 'Sample Project', 'active')
       ON CONFLICT (id) DO NOTHING`,
      [projectId]
    );

    await client.query(
      `INSERT INTO users (id, user_name, role) VALUES
         (201, '田中', 'admin'),
         (202, '佐藤', 'worker'),
         (203, '山田', 'worker')
       ON CONFLICT (id) DO NOTHING`
    );

    const existing = await client.query('SELECT COUNT(*)::int AS count FROM tasks WHERE project_id = $1', [projectId]);
    if (existing.rows[0].count === 0) {
      await client.query(
        `INSERT INTO tasks (id, project_id, task_name, assignee_user_id, start_date, end_date, effort_days, sort_order)
         VALUES
          (1001, $1, '要件定義', 201, '2026-04-02', '2026-04-05', 4, 1),
          (1002, $1, '設計', 202, '2026-04-06', '2026-04-10', 5, 2),
          (1003, $1, '実装', 203, '2026-04-11', '2026-04-17', 7, 3)`,
        [projectId]
      );

      await client.query(
        `INSERT INTO task_dependencies (project_id, predecessor_task_id, successor_task_id, dependency_type)
         VALUES
          ($1, 1001, 1002, 'FS'),
          ($1, 1002, 1003, 'FS')
         ON CONFLICT (project_id, predecessor_task_id, successor_task_id) DO NOTHING`,
        [projectId]
      );

      await client.query(
        `INSERT INTO task_baselines (task_id, baseline_assignee_user_id, baseline_start_date, baseline_end_date, baseline_effort_days)
         SELECT id, assignee_user_id, start_date, end_date, effort_days
         FROM tasks
         WHERE project_id = $1
         ON CONFLICT (task_id) DO NOTHING`,
        [projectId]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getProjectTasks(req: Request, res: Response): Promise<void> {
  const projectId = Number(req.params.projectId);
  if (!Number.isFinite(projectId)) {
    res.status(400).json({ errorCode: 'E40001', message: 'Invalid projectId', details: {} });
    return;
  }

  await ensureSeedData(projectId);

  const projectResult = await pool.query(
    `SELECT id, project_name, baseline_fixed_at
     FROM projects
     WHERE id = $1`,
    [projectId]
  );

  if (projectResult.rowCount === 0) {
    res.status(404).json({ errorCode: 'E40401', message: 'Project not found', details: { projectId } });
    return;
  }

  const tasksResult = await pool.query<DbTaskRow>(
    `SELECT
        t.id,
        t.task_name,
        t.assignee_user_id,
        u.user_name AS assignee_name,
        u.role AS assignee_role,
        t.start_date::text,
        t.end_date::text,
        t.effort_days,
        t.version,
        b.baseline_start_date::text,
        b.baseline_end_date::text,
        b.baseline_assignee_user_id,
        b.baseline_effort_days
      FROM tasks t
      JOIN users u ON u.id = t.assignee_user_id
      LEFT JOIN task_baselines b ON b.task_id = t.id
      WHERE t.project_id = $1
      ORDER BY t.sort_order, t.id`,
    [projectId]
  );

  const dependenciesResult = await pool.query<DbDependencyRow>(
    `SELECT id, predecessor_task_id, successor_task_id, dependency_type
     FROM task_dependencies
     WHERE project_id = $1
     ORDER BY id`,
    [projectId]
  );

  const tasks = tasksResult.rows.map((row) => {
    const baselineEnd = row.baseline_end_date ?? row.end_date;
    const delayMs = toDate(row.end_date).getTime() - toDate(baselineEnd).getTime();
    const delayDays = Math.round(delayMs / (1000 * 60 * 60 * 24));

    return {
      id: toNumber(row.id),
      name: row.task_name,
      assigneeUserId: toNumber(row.assignee_user_id),
      assigneeName: row.assignee_name,
      assigneeRole: row.assignee_role,
      startDate: row.start_date,
      endDate: row.end_date,
      effortDays: toNumber(row.effort_days),
      version: toNumber(row.version),
      baseline: {
        startDate: row.baseline_start_date ?? row.start_date,
        endDate: baselineEnd,
        assigneeUserId: toNumber(row.baseline_assignee_user_id ?? row.assignee_user_id),
        effortDays: toNumber(row.baseline_effort_days ?? row.effort_days)
      },
      diff: {
        delayDays,
        assigneeChanged: toNumber(row.baseline_assignee_user_id ?? row.assignee_user_id) !== toNumber(row.assignee_user_id),
        effortDiffDays: toNumber(row.effort_days) - toNumber(row.baseline_effort_days ?? row.effort_days)
      }
    };
  });

  const dependencies = dependenciesResult.rows.map((row) => ({
    id: toNumber(row.id),
    predecessorTaskId: toNumber(row.predecessor_task_id),
    successorTaskId: toNumber(row.successor_task_id),
    type: row.dependency_type
  }));

  res.json({
    project: {
      id: toNumber(projectResult.rows[0].id),
      name: projectResult.rows[0].project_name,
      baselineFixedAt: projectResult.rows[0].baseline_fixed_at
        ? toYmd(new Date(projectResult.rows[0].baseline_fixed_at))
        : null
    },
    tasks,
    dependencies
  });
}

export async function updateTaskDates(req: Request, res: Response): Promise<void> {
  const taskId = Number(req.params.taskId);
  const startDate = String(req.body.startDate ?? '');
  const endDate = String(req.body.endDate ?? '');
  const version = Number(req.body.version ?? NaN);

  if (!Number.isFinite(taskId) || !startDate || !endDate || !Number.isFinite(version)) {
    res.status(400).json({ errorCode: 'E40001', message: 'Invalid request body', details: {} });
    return;
  }

  if (toDate(startDate) > toDate(endDate)) {
    res.status(400).json({ errorCode: 'E40002', message: 'startDate must be <= endDate', details: {} });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const currentTaskResult = await client.query(
      `SELECT id, project_id, start_date::text, end_date::text, version
       FROM tasks
       WHERE id = $1
       FOR UPDATE`,
      [taskId]
    );

    if (currentTaskResult.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ errorCode: 'E40402', message: 'Task not found', details: { taskId } });
      return;
    }

    const currentTask = currentTaskResult.rows[0] as {
      id: number;
      project_id: number;
      start_date: string;
      end_date: string;
      version: number;
    };

    if (toNumber(currentTask.version) !== version) {
      await client.query('ROLLBACK');
      res.status(409).json({
        errorCode: 'E40901',
        message: 'Version conflict',
        details: { currentVersion: toNumber(currentTask.version) }
      });
      return;
    }

    const updatedTaskResult = await client.query(
      `UPDATE tasks
       SET start_date = $1, end_date = $2, effort_days = $3, version = version + 1
       WHERE id = $4
       RETURNING id, start_date::text, end_date::text, version`,
      [startDate, endDate, durationDays(startDate, endDate), taskId]
    );

    await client.query(
      `INSERT INTO change_logs (project_id, task_id, changed_by_user_id, change_type, before_json, after_json, is_auto_shift)
       VALUES ($1, $2, 201, 'UPDATE_DATES', $3::jsonb, $4::jsonb, false)`,
      [
        currentTask.project_id,
        taskId,
        JSON.stringify({ startDate: currentTask.start_date, endDate: currentTask.end_date }),
        JSON.stringify({ startDate, endDate })
      ]
    );

    const shifted: ShiftedTask[] = [];
    const queue: number[] = [taskId];

    while (queue.length > 0) {
      const predecessorId = queue.shift() as number;

      const predecessorRes = await client.query(
        `SELECT id, end_date::text
         FROM tasks
         WHERE id = $1`,
        [predecessorId]
      );
      const predecessorEnd = predecessorRes.rows[0].end_date as string;
      const minStart = addDays(toDate(predecessorEnd), 1);

      const successorsRes = await client.query(
        `SELECT
            s.id,
            s.start_date::text,
            s.end_date::text,
            s.version
         FROM task_dependencies d
         JOIN tasks s ON s.id = d.successor_task_id
         WHERE d.predecessor_task_id = $1 AND d.dependency_type = 'FS'
         FOR UPDATE`,
        [predecessorId]
      );

      for (const successor of successorsRes.rows as Array<{ id: number; start_date: string; end_date: string; version: number }>) {
        if (toDate(successor.start_date) < minStart) {
          const keepDuration = durationDays(successor.start_date, successor.end_date);
          const nextStart = toYmd(minStart);
          const nextEnd = toYmd(addDays(minStart, keepDuration - 1));

          await client.query(
            `UPDATE tasks
             SET start_date = $1, end_date = $2, effort_days = $3, version = version + 1
             WHERE id = $4`,
            [nextStart, nextEnd, keepDuration, successor.id]
          );

          await client.query(
            `INSERT INTO change_logs (project_id, task_id, changed_by_user_id, change_type, before_json, after_json, is_auto_shift)
             VALUES ($1, $2, 201, 'AUTO_SHIFT', $3::jsonb, $4::jsonb, true)`,
            [
              currentTask.project_id,
              successor.id,
              JSON.stringify({ startDate: successor.start_date, endDate: successor.end_date }),
              JSON.stringify({ startDate: nextStart, endDate: nextEnd })
            ]
          );

          shifted.push({ id: toNumber(successor.id), startDate: nextStart, endDate: nextEnd });
          queue.push(successor.id);
        }
      }
    }

    await client.query('COMMIT');

    const updatedTask = updatedTaskResult.rows[0] as { id: number; start_date: string; end_date: string; version: number };
    res.json({
      updatedTask: {
        id: toNumber(updatedTask.id),
        startDate: updatedTask.start_date,
        endDate: updatedTask.end_date,
        version: toNumber(updatedTask.version)
      },
      autoShiftedTasks: shifted
    });
  } catch (error) {
    await client.query('ROLLBACK');
    res.status(500).json({
      errorCode: 'E50001',
      message: 'Unexpected server error',
      details: { message: (error as Error).message }
    });
  } finally {
    client.release();
  }
}
