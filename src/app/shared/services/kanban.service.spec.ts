import { TestBed } from '@angular/core/testing';
import * as fc from 'fast-check';
import { KanbanService, KanbanColumn, KanbanTask, TaskStatus, Priority } from './kanban.service';

describe('KanbanService', () => {
  let service: KanbanService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(KanbanService);
  });

  function getColumns(): KanbanColumn[] {
    let columns: KanbanColumn[] = [];
    service.columns$.subscribe(c => columns = c);
    return columns;
  }

  function findTask(columns: KanbanColumn[], taskId: string): KanbanTask | undefined {
    for (const col of columns) {
      const t = col.tasks.find(task => task.id === taskId);
      if (t) return t;
    }
    return undefined;
  }

  function totalTaskCount(columns: KanbanColumn[]): number {
    return columns.reduce((sum, col) => sum + col.tasks.length, 0);
  }

  // --- Initial State ---

  it('should have three columns', () => {
    const columns = getColumns();
    expect(columns.length).toBe(3);
  });

  it('should have columns in order: todo, inprogress, done', () => {
    const columns = getColumns();
    expect(columns[0].id).toBe('todo');
    expect(columns[1].id).toBe('inprogress');
    expect(columns[2].id).toBe('done');
  });

  it('should have seed data in each column', () => {
    const columns = getColumns();
    expect(columns[0].tasks.length).toBe(2);
    expect(columns[1].tasks.length).toBe(1);
    expect(columns[2].tasks.length).toBe(1);
  });

  it('should have correct titles on columns', () => {
    const columns = getColumns();
    expect(columns[0].title).toBe('To Do');
    expect(columns[1].title).toBe('In Progress');
    expect(columns[2].title).toBe('Done');
  });


  // --- addTask ---

  it('should append a task to the correct column', () => {
    service.addTask('todo', { title: 'New task', description: 'Desc', priority: 'Low', status: 'todo' });
    const columns = getColumns();
    const todoTasks = columns[0].tasks;
    expect(todoTasks.length).toBe(3);
    expect(todoTasks[2].title).toBe('New task');
  });

  it('should assign a unique ID to added tasks', () => {
    service.addTask('todo', { title: 'Task A', description: '', priority: 'Low', status: 'todo' });
    service.addTask('todo', { title: 'Task B', description: '', priority: 'Low', status: 'todo' });
    const columns = getColumns();
    const ids = columns[0].tasks.map(t => t.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('should not modify other columns when adding a task', () => {
    service.addTask('todo', { title: 'New', description: '', priority: 'Low', status: 'todo' });
    const columns = getColumns();
    expect(columns[1].tasks.length).toBe(1);
    expect(columns[2].tasks.length).toBe(1);
  });

  it('should no-op when adding to a non-existent column', () => {
    const before = getColumns();
    const totalBefore = totalTaskCount(before);
    service.addTask('nonexistent', { title: 'X', description: '', priority: 'Low', status: 'todo' });
    const after = getColumns();
    expect(totalTaskCount(after)).toBe(totalBefore);
  });

  // --- moveTask ---

  it('should move a task from source to target column', () => {
    service.moveTask('1', 'todo', 'inprogress');
    const columns = getColumns();
    expect(columns[0].tasks.length).toBe(1);
    expect(columns[1].tasks.length).toBe(2);
    expect(columns[1].tasks.find(t => t.id === '1')).toBeTruthy();
  });

  it('should update task status after move', () => {
    service.moveTask('1', 'todo', 'done');
    const columns = getColumns();
    const task = columns[2].tasks.find(t => t.id === '1');
    expect(task?.status).toBe('done');
  });

  it('should no-op when moving to the same column', () => {
    service.moveTask('1', 'todo', 'todo');
    const columns = getColumns();
    expect(columns[0].tasks.length).toBe(2);
  });

  it('should no-op when task ID does not exist in source', () => {
    service.moveTask('999', 'todo', 'done');
    const columns = getColumns();
    expect(columns[0].tasks.length).toBe(2);
    expect(columns[2].tasks.length).toBe(1);
  });

  it('should preserve total task count after move', () => {
    const totalBefore = totalTaskCount(getColumns());
    service.moveTask('3', 'inprogress', 'done');
    expect(totalTaskCount(getColumns())).toBe(totalBefore);
  });


  // --- updateTask ---

  it('should update task fields without changing column', () => {
    service.updateTask('1', { title: 'Updated title', priority: 'Low' });
    const columns = getColumns();
    const task = columns[0].tasks.find(t => t.id === '1');
    expect(task?.title).toBe('Updated title');
    expect(task?.priority).toBe('Low');
    expect(columns[0].tasks.length).toBe(2);
  });

  it('should move task to new column when status changes', () => {
    service.updateTask('1', { status: 'done' });
    const columns = getColumns();
    expect(columns[0].tasks.find(t => t.id === '1')).toBeUndefined();
    expect(columns[2].tasks.find(t => t.id === '1')).toBeTruthy();
  });

  it('should preserve total task count after updateTask with status change', () => {
    const totalBefore = totalTaskCount(getColumns());
    service.updateTask('1', { status: 'inprogress' });
    expect(totalTaskCount(getColumns())).toBe(totalBefore);
  });

  it('should not move task when status matches current column', () => {
    service.updateTask('1', { status: 'todo', title: 'Same column' });
    const columns = getColumns();
    expect(columns[0].tasks.find(t => t.id === '1')?.title).toBe('Same column');
    expect(columns[0].tasks.length).toBe(2);
  });

  // --- reorderTask ---

  it('should swap task down with the one below it', () => {
    const before = getColumns();
    const firstId = before[0].tasks[0].id;
    const secondId = before[0].tasks[1].id;

    service.reorderTask('todo', firstId, 'down');
    const after = getColumns();
    expect(after[0].tasks[0].id).toBe(secondId);
    expect(after[0].tasks[1].id).toBe(firstId);
  });

  it('should swap task up with the one above it', () => {
    const before = getColumns();
    const firstId = before[0].tasks[0].id;
    const secondId = before[0].tasks[1].id;

    service.reorderTask('todo', secondId, 'up');
    const after = getColumns();
    expect(after[0].tasks[0].id).toBe(secondId);
    expect(after[0].tasks[1].id).toBe(firstId);
  });

  it('should no-op when moving first task up', () => {
    const before = getColumns();
    const firstId = before[0].tasks[0].id;

    service.reorderTask('todo', firstId, 'up');
    const after = getColumns();
    expect(after[0].tasks[0].id).toBe(firstId);
  });

  it('should no-op when moving last task down', () => {
    const before = getColumns();
    const lastId = before[0].tasks[before[0].tasks.length - 1].id;

    service.reorderTask('todo', lastId, 'down');
    const after = getColumns();
    expect(after[0].tasks[after[0].tasks.length - 1].id).toBe(lastId);
  });

  it('should not affect other tasks when reordering', () => {
    // Add a third task to todo so we can verify the uninvolved task stays put
    service.addTask('todo', { title: 'Third', description: '', priority: 'Low', status: 'todo' });
    const before = getColumns();
    const thirdId = before[0].tasks[2].id;

    service.reorderTask('todo', before[0].tasks[0].id, 'down');
    const after = getColumns();
    expect(after[0].tasks[2].id).toBe(thirdId);
  });


  // --- Property-Based Tests (fast-check) ---

  const priorityArb = fc.constantFrom<Priority>('Low', 'Medium', 'High');
  const statusArb = fc.constantFrom<TaskStatus>('todo', 'inprogress', 'done');

  // Feature: kanban-board, Property 4: moveTask preserves board integrity
  it('should preserve total task count when moving tasks between columns', () => {
    expect(() => fc.assert(fc.property(
      statusArb, statusArb,
      (source, target) => {
        const svc = new KanbanService();
        let cols: KanbanColumn[] = [];
        svc.columns$.subscribe(c => cols = c);

        const totalBefore = cols.reduce((s, c) => s + c.tasks.length, 0);
        const sourceCol = cols.find(c => c.id === source);
        if (sourceCol && sourceCol.tasks.length > 0) {
          const taskId = sourceCol.tasks[0].id;
          svc.moveTask(taskId, source, target);
        }
        let colsAfter: KanbanColumn[] = [];
        svc.columns$.subscribe(c => colsAfter = c);
        const totalAfter = colsAfter.reduce((s, c) => s + c.tasks.length, 0);
        return totalAfter === totalBefore;
      }
    ), { numRuns: 100 })).not.toThrow();
  });

  // Feature: kanban-board, Property 6: addTask appends with unique ID
  it('should always produce unique IDs across multiple addTask calls', () => {
    expect(() => fc.assert(fc.property(
      fc.array(fc.record({
        title: fc.string({ minLength: 1, maxLength: 50 }),
        description: fc.string({ maxLength: 100 }),
        priority: priorityArb,
        columnId: statusArb
      }), { minLength: 1, maxLength: 20 }),
      (taskInputs) => {
        const svc = new KanbanService();
        for (const input of taskInputs) {
          svc.addTask(input.columnId, {
            title: input.title,
            description: input.description,
            priority: input.priority,
            status: input.columnId
          });
        }
        let cols: KanbanColumn[] = [];
        svc.columns$.subscribe(c => cols = c);
        const allIds = cols.flatMap(c => c.tasks.map(t => t.id));
        return new Set(allIds).size === allIds.length;
      }
    ), { numRuns: 100 })).not.toThrow();
  });

  // Feature: kanban-board, Property 7: updateTask with status change moves task to correct column
  it('should move task to the column matching the new status on updateTask', () => {
    expect(() => fc.assert(fc.property(
      statusArb,
      (newStatus) => {
        const svc = new KanbanService();
        svc.updateTask('1', { status: newStatus });
        let cols: KanbanColumn[] = [];
        svc.columns$.subscribe(c => cols = c);
        const targetCol = cols.find(c => c.id === newStatus);
        const taskInTarget = targetCol?.tasks.find(t => t.id === '1');
        if (!taskInTarget) return false;
        for (const col of cols) {
          if (col.id !== newStatus && col.tasks.find(t => t.id === '1')) return false;
        }
        return true;
      }
    ), { numRuns: 100 })).not.toThrow();
  });

  // Feature: kanban-board, Property 8: reorderTask swaps adjacent tasks
  it('should only swap the target task with its neighbor, leaving others unchanged', () => {
    expect(() => fc.assert(fc.property(
      fc.constantFrom<'up' | 'down'>('up', 'down'),
      (direction) => {
        const svc = new KanbanService();
        svc.addTask('todo', { title: 'Extra1', description: '', priority: 'Low', status: 'todo' });
        svc.addTask('todo', { title: 'Extra2', description: '', priority: 'Medium', status: 'todo' });

        let cols: KanbanColumn[] = [];
        svc.columns$.subscribe(c => cols = c);
        const todoTasks = cols[0].tasks;
        const idsBefore = todoTasks.map(t => t.id);

        const taskId = idsBefore[1];
        svc.reorderTask('todo', taskId, direction);

        let colsAfter: KanbanColumn[] = [];
        svc.columns$.subscribe(c => colsAfter = c);
        const idsAfter = colsAfter[0].tasks.map(t => t.id);

        if (idsAfter.length !== idsBefore.length) return false;

        const swapIndex = direction === 'up' ? 0 : 2;
        if (idsAfter[1] !== idsBefore[swapIndex]) return false;
        if (idsAfter[swapIndex] !== idsBefore[1]) return false;

        for (let i = 0; i < idsBefore.length; i++) {
          if (i !== 1 && i !== swapIndex && idsAfter[i] !== idsBefore[i]) return false;
        }
        return true;
      }
    ), { numRuns: 100 })).not.toThrow();
  });
});
