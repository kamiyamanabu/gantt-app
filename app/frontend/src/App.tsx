import { useEffect, useMemo, useState } from 'react';
import './App.css';

type Role = 'admin' | 'worker';

type Task = {
  id: number;
  no: number;
  name: string;
  assigneeUserId: number;
  assignee: string;
  roleClass: 'admin' | 'worker';
  start: string;
  end: string;
  baselineEnd: string;
  version: number;
};

type Dependency = {
  predecessor: number;
  successor: number;
  type: 'FS';
};

type DragMode = 'move' | 'resize';

const DAY_PX = 56;
const AXIS_DAYS = 24;
const AXIS_START = new Date('2026-04-01T00:00:00');

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:3001';
const PROJECT_ID = 1;

function toDate(s: string): Date {
  return new Date(`${s}T00:00:00`);
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function durationDays(task: Task): number {
  return daysBetween(toDate(task.start), toDate(task.end)) + 1;
}

function diffDays(task: Task): number {
  return daysBetween(toDate(task.baselineEnd), toDate(task.end));
}

function md(taskDate: string): string {
  const d = toDate(taskDate);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}/${day}`;
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dependencies, setDependencies] = useState<Dependency[]>([]);
  const [role, setRole] = useState<Role>('admin');
  const [fsLogs, setFsLogs] = useState<string[]>(['未実行']);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const axisLabels = useMemo(() => {
    return Array.from({ length: AXIS_DAYS }).map((_, i) => {
      const d = addDays(AXIS_START, i);
      return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
    });
  }, []);

  function canEdit(task: Task): boolean {
    if (role === 'admin') {
      return true;
    }
    return task.roleClass === 'worker';
  }

  async function updateByDrag(taskId: number, deltaDays: number, mode: DragMode): Promise<void> {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) {
      return;
    }

    let nextStart = target.start;
    let nextEnd = target.end;
    if (mode === 'move') {
      nextStart = toYmd(addDays(toDate(target.start), deltaDays));
      nextEnd = toYmd(addDays(toDate(target.end), deltaDays));
    } else {
      const minEnd = toDate(target.start);
      const candidate = addDays(toDate(target.end), deltaDays);
      const safeEnd = candidate < minEnd ? minEnd : candidate;
      nextEnd = toYmd(safeEnd);
    }

    try {
      setErrorMessage('');
      const response = await fetch(`${API_BASE}/tasks/${taskId}/dates`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: nextStart,
          endDate: nextEnd,
          version: target.version
        })
      });

      if (!response.ok) {
        const errorBody = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(errorBody.message ?? `Update failed (${response.status})`);
      }

      const result = (await response.json()) as {
        autoShiftedTasks: Array<{ id: number; startDate: string; endDate: string }>;
      };
      const idToName = new Map(tasks.map((t) => [t.id, t.name]));
      const logs = result.autoShiftedTasks.map((item) => {
        const name = idToName.get(item.id) ?? `Task#${item.id}`;
        return `${name}: ${md(item.startDate)}-${md(item.endDate)}`;
      });
      setFsLogs(logs.length > 0 ? logs : ['調整なし']);
      await loadTasks();
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  function beginDrag(e: React.MouseEvent<HTMLElement>, taskId: number, mode: DragMode): void {
    const x0 = e.clientX;

    function onMove(ev: MouseEvent): void {
      const diff = ev.clientX - x0;
      const snapped = Math.round(diff / DAY_PX);
      const bar = document.querySelector<HTMLDivElement>(`div[data-task="${taskId}"]`);
      if (!bar) {
        return;
      }

      if (mode === 'move') {
        const base = Number(bar.dataset.left ?? '0');
        const px = Math.max(0, (base + snapped) * DAY_PX);
        bar.style.transform = `translateX(${px - base * DAY_PX}px)`;
      } else {
        const baseWidth = Number(bar.dataset.width ?? '1');
        const nextWidth = Math.max(1, baseWidth + snapped);
        bar.style.width = `${nextWidth * DAY_PX}px`;
      }
    }

    function onUp(ev: MouseEvent): void {
      const diff = ev.clientX - x0;
      const delta = Math.round(diff / DAY_PX);
      if (delta !== 0) {
        void updateByDrag(taskId, delta, mode);
      }
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    }

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  async function shiftDesignPlusTwo(): Promise<void> {
    await updateByDrag(1002, 2, 'move');
  }

  function resetAll(): void {
    void loadTasks();
    setFsLogs(['未実行']);
  }

  async function loadTasks(): Promise<void> {
    try {
      setIsLoading(true);
      setErrorMessage('');
      const response = await fetch(`${API_BASE}/projects/${PROJECT_ID}/tasks`);
      if (!response.ok) {
        throw new Error(`Failed to load tasks (${response.status})`);
      }

      const data = (await response.json()) as {
        tasks: Array<{
          id: number;
          name: string;
          assigneeUserId: number;
          assigneeName: string;
          assigneeRole: 'admin' | 'worker';
          startDate: string;
          endDate: string;
          baseline: { endDate: string };
          version: number;
        }>;
        dependencies: Array<{
          predecessorTaskId: number;
          successorTaskId: number;
          type: 'FS';
        }>;
      };

      setTasks(
        data.tasks.map((task, index) => ({
          id: task.id,
          no: index + 1,
          name: task.name,
          assigneeUserId: task.assigneeUserId,
          assignee: task.assigneeName,
          roleClass: task.assigneeRole,
          start: task.startDate,
          end: task.endDate,
          baselineEnd: task.baseline.endDate,
          version: task.version
        }))
      );

      setDependencies(
        data.dependencies.map((d) => ({
          predecessor: d.predecessorTaskId,
          successor: d.successorTaskId,
          type: d.type
        }))
      );
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadTasks();
  }, []);

  return (
    <div className="wrap">
      <section className="card">
        <header className="header">
          <div>
            <h1 className="title">プロジェクトガント 本実装（React）</h1>
            <div className="meta">
              ロール: <strong>{role === 'admin' ? '管理者' : '作業者'}</strong> / 依存: FS ({dependencies.length}) / 工数: 日単位 / ベースライン: 初回固定
            </div>
          </div>
          <div className="toolbar">
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="role selector">
              <option value="admin">管理者モード</option>
              <option value="worker">作業者モード</option>
            </select>
            <button className="primary" onClick={() => void shiftDesignPlusTwo()}>設計を +2日遅らせる</button>
            <button onClick={resetAll}>初期状態に戻す</button>
          </div>
        </header>

        {errorMessage && (
          <div className="panel">
            <div className="note">エラー: {errorMessage}</div>
          </div>
        )}

        {isLoading ? (
          <div className="panel">読み込み中...</div>
        ) : (

        <div className="board">
          <div className="left">
            <div className="head-row">
              <div>No</div>
              <div>タスク</div>
              <div>担当</div>
              <div>開始</div>
              <div>終了</div>
              <div>工数</div>
              <div>差分</div>
            </div>
            {tasks.map((task) => {
              const diff = diffDays(task);
              const diffClass = diff > 0 ? 'diff-bad' : 'diff-good';
              const diffText = diff > 0 ? `+${diff}日` : `${diff}日`;
              return (
                <div className="row" key={`row-${task.id}`}>
                  <div>{task.no}</div>
                  <div>{task.name}</div>
                  <div>{task.assignee}</div>
                  <div>{md(task.start)}</div>
                  <div>{md(task.end)}</div>
                  <div>{durationDays(task)}日</div>
                  <div className={diffClass}>{diffText}</div>
                </div>
              );
            })}
          </div>

          <div className="right">
            <div className="timeline">
              <div className="time-head">
                {axisLabels.map((label) => (
                  <div key={label}>{label}</div>
                ))}
              </div>

              {tasks.map((task) => {
                const leftDays = daysBetween(AXIS_START, toDate(task.start));
                const widthDays = durationDays(task);
                const editable = canEdit(task);

                return (
                  <div className="lane" key={`lane-${task.id}`}>
                    <div
                      className={`bar ${task.roleClass} ${editable ? '' : 'locked'}`.trim()}
                      data-task={task.id}
                      data-left={leftDays}
                      data-width={widthDays}
                      style={{ left: `${leftDays * DAY_PX}px`, width: `${widthDays * DAY_PX}px` }}
                      onMouseDown={editable ? (e) => beginDrag(e, task.id, 'move') : undefined}
                    >
                      <span className="bar-label">{task.name}</span>
                      {editable && (
                        <span
                          className="resize-handle"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            beginDrag(e, task.id, 'resize');
                          }}
                          title="ドラッグで工数変更"
                        >
                          ||
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}

        <div className="legend">
          <span><span className="dot green" />管理者が編集可能</span>
          <span><span className="dot orange" />作業者入力対象（開始/終了）</span>
          <span><span className="dot red" />遅延差分</span>
          <span><span className="dot gray" />右端ハンドルで工数変更</span>
        </div>

        <div className="panel grid-2">
          <div className="note">
            <strong>FS自動調整ログ</strong>
            <div>{fsLogs.join(' / ')}</div>
          </div>
          <div className="note">
            <strong>権限制御</strong>
            <div>作業者は開始日・終了日の調整のみ。工数変更と担当変更は管理者対象です。</div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default App;
