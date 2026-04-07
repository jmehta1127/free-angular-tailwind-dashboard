import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type Priority = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'todo' | 'inprogress' | 'done';

export interface KanbanTask {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
}

export interface KanbanColumn {
  id: TaskStatus;
  title: string;
  tasks: KanbanTask[];
}

const INITIAL_COLUMNS: KanbanColumn[] = [
  {
    id: 'todo',
    title: 'To Do',
    tasks: [
      { id: '1', title: 'Research competitors', description: 'Analyze top 5 competitor dashboards', priority: 'High', status: 'todo' },
      { id: '2', title: 'Design wireframes', description: 'Create low-fidelity wireframes for new features', priority: 'Medium', status: 'todo' },
    ]
  },
  {
    id: 'inprogress',
    title: 'In Progress',
    tasks: [
      { id: '3', title: 'Implement auth flow', description: 'Set up login and registration pages', priority: 'High', status: 'inprogress' },
    ]
  },
  {
    id: 'done',
    title: 'Done',
    tasks: [
      { id: '4', title: 'Set up project', description: 'Initialize Angular project with Tailwind', priority: 'Low', status: 'done' },
    ]
  }
];

@Injectable({ providedIn: 'root' })
export class KanbanService {
  private idCounter = 100;
  private columnsSubject = new BehaviorSubject<KanbanColumn[]>(
    INITIAL_COLUMNS.map(col => ({ ...col, tasks: [...col.tasks] }))
  );
  columns$ = this.columnsSubject.asObservable();

  addTask(columnId: string, task: Omit<KanbanTask, 'id'>): void {
    const columns = this.cloneColumns();
    const column = columns.find(c => c.id === columnId);
    if (!column) return;
    column.tasks.push({ ...task, id: (++this.idCounter).toString() });
    this.columnsSubject.next(columns);
  }

  moveTask(taskId: string, sourceColumnId: string, targetColumnId: string): void {
    if (sourceColumnId === targetColumnId) return;
    const columns = this.cloneColumns();
    const source = columns.find(c => c.id === sourceColumnId);
    const target = columns.find(c => c.id === targetColumnId);
    if (!source || !target) return;
    const taskIndex = source.tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;
    const [task] = source.tasks.splice(taskIndex, 1);
    task.status = target.id;
    target.tasks.push(task);
    this.columnsSubject.next(columns);
  }

  updateTask(taskId: string, updates: Partial<KanbanTask>): void {
    const columns = this.cloneColumns();
    for (const col of columns) {
      const task = col.tasks.find(t => t.id === taskId);
      if (!task) continue;
      Object.assign(task, updates);
      if (updates.status && updates.status !== col.id) {
        const targetCol = columns.find(c => c.id === updates.status);
        if (targetCol) {
          col.tasks = col.tasks.filter(t => t.id !== taskId);
          targetCol.tasks.push(task);
        }
      }
      this.columnsSubject.next(columns);
      return;
    }
  }

  reorderTask(columnId: string, taskId: string, direction: 'up' | 'down'): void {
    const columns = this.cloneColumns();
    const column = columns.find(c => c.id === columnId);
    if (!column) return;
    const index = column.tasks.findIndex(t => t.id === taskId);
    if (index === -1) return;
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= column.tasks.length) return;
    [column.tasks[index], column.tasks[swapIndex]] = [column.tasks[swapIndex], column.tasks[index]];
    this.columnsSubject.next(columns);
  }

  private cloneColumns(): KanbanColumn[] {
    return this.columnsSubject.value.map(col => ({
      ...col,
      tasks: col.tasks.map(t => ({ ...t }))
    }));
  }
}
