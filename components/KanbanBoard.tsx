'use client';

import { useState, useEffect, useRef } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Moon,
  Sun,
  Plus,
  X,
  GripVertical,
  Trash2,
  ClipboardList,
  Loader,
  CheckCircle2,
  Inbox,
  Check,
  RotateCcw,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type Priority = 'high' | 'medium' | 'low';
type ColumnId = 'todo' | 'inprogress' | 'done';

interface Task {
  id: string;
  content: string;
  priority: Priority;
  columnId: ColumnId;
  createdAt: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const COLUMNS: { id: ColumnId; title: string }[] = [
  { id: 'todo', title: '할 일' },
  { id: 'inprogress', title: '진행 중' },
  { id: 'done', title: '완료' },
];

const PRIORITY_MAP: Record<Priority, { label: string; bg: string; text: string; dot: string }> = {
  high: {
    label: '높음',
    bg: 'bg-red-500/10 dark:bg-red-500/15',
    text: 'text-red-600 dark:text-red-400',
    dot: 'bg-red-500',
  },
  medium: {
    label: '중간',
    bg: 'bg-amber-500/10 dark:bg-amber-500/15',
    text: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500',
  },
  low: {
    label: '낮음',
    bg: 'bg-sky-500/10 dark:bg-sky-500/15',
    text: 'text-sky-600 dark:text-sky-400',
    dot: 'bg-sky-500',
  },
};

const COLUMN_META: Record<
  ColumnId,
  {
    icon: React.ReactNode;
    dotColor: string;
    headerColor: string;
    badgeBg: string;
    badgeText: string;
    ringColor: string;
    emptyText: string;
  }
> = {
  todo: {
    icon: <ClipboardList size={14} />,
    dotColor: 'bg-violet-500',
    headerColor: 'text-violet-600 dark:text-violet-400',
    badgeBg: 'bg-violet-50 dark:bg-violet-500/10',
    badgeText: 'text-violet-600 dark:text-violet-400',
    ringColor: 'ring-violet-400/40',
    emptyText: '새 할일을 추가해보세요',
  },
  inprogress: {
    icon: <Loader size={14} />,
    dotColor: 'bg-amber-500',
    headerColor: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-50 dark:bg-amber-500/10',
    badgeText: 'text-amber-600 dark:text-amber-400',
    ringColor: 'ring-amber-400/40',
    emptyText: '진행 중인 작업이 없어요',
  },
  done: {
    icon: <CheckCircle2 size={14} />,
    dotColor: 'bg-green-500',
    headerColor: 'text-green-600 dark:text-green-400',
    badgeBg: 'bg-green-50 dark:bg-green-500/10',
    badgeText: 'text-green-600 dark:text-green-400',
    ringColor: 'ring-green-400/40',
    emptyText: '완료된 작업이 없어요',
  },
};

// ─── PriorityBadge ────────────────────────────────────────────────────────────

function PriorityBadge({
  priority,
  onChange,
  small = false,
}: {
  priority: Priority;
  onChange: (p: Priority) => void;
  small?: boolean;
}) {
  const p = PRIORITY_MAP[priority];
  const cycle = () => {
    const order: Priority[] = ['high', 'medium', 'low'];
    onChange(order[(order.indexOf(priority) + 1) % 3]);
  };
  return (
    <button
      onClick={(e) => { e.stopPropagation(); cycle(); }}
      title="클릭하여 우선순위 변경"
      className={`
        flex items-center gap-1 rounded-full font-semibold cursor-pointer transition-opacity hover:opacity-80
        ${small ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'}
        ${p.bg} ${p.text}
      `}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
      {p.label}
    </button>
  );
}

// ─── TaskCard ─────────────────────────────────────────────────────────────────

function TaskCard({
  task,
  onDelete,
  onUpdate,
  onCheck,
  isOverlay = false,
}: {
  task: Task;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Task>) => void;
  onCheck: (id: string) => void;
  isOverlay?: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(task.content);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: isOverlay,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  useEffect(() => {
    if (isEditing) {
      textareaRef.current?.focus();
      textareaRef.current?.select();
    }
  }, [isEditing]);

  const saveEdit = () => {
    const trimmed = editContent.trim();
    if (trimmed && trimmed !== task.content) {
      onUpdate(task.id, { content: trimmed });
    } else {
      setEditContent(task.content);
    }
    setIsEditing(false);
  };

  const isDone = task.columnId === 'done';

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout={!isDragging}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: isDragging ? 0 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14 } }}
      transition={{ duration: 0.18 }}
      className={`
        group relative rounded-xl
        bg-white dark:bg-[#1c1c1f]
        border border-gray-300 dark:border-[#2c2c30]
        shadow-[0_1px_4px_rgba(0,0,0,0.1)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.12)]
        dark:shadow-none dark:hover:shadow-[0_4px_20px_rgba(0,0,0,0.3)]
        transition-shadow duration-200 p-3.5 select-none
        ${isDone ? 'opacity-70' : ''}
        ${isOverlay ? '!opacity-100 shadow-2xl ring-2 ring-violet-500/30 rotate-1' : ''}
      `}
    >
      {/* Top bar: checkbox + drag handle + priority + delete */}
      <div className="flex items-center gap-2 mb-2.5">

        {/* Checkbox (todo/inprogress) or Restore button (done) */}
        {!isDone ? (
          <button
            onClick={(e) => { e.stopPropagation(); onCheck(task.id); }}
            title="완료로 이동"
            className="
              w-4 h-4 rounded-full flex-shrink-0
              border-2 border-gray-300 dark:border-gray-600
              hover:border-green-500 hover:bg-green-50
              dark:hover:border-green-500 dark:hover:bg-green-500/10
              transition-all duration-150
            "
          />
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); onCheck(task.id); }}
            title="할 일로 복구"
            className="
              w-4 h-4 rounded-full flex-shrink-0
              bg-green-500 hover:bg-amber-500
              flex items-center justify-center
              transition-colors duration-150
            "
          >
            <Check size={9} className="text-white" strokeWidth={3} />
          </button>
        )}

        {/* Drag handle */}
        <button
          {...(!isOverlay ? { ...attributes, ...listeners } : {})}
          onClick={(e) => e.stopPropagation()}
          className="cursor-grab active:cursor-grabbing touch-none text-gray-300 dark:text-[#3a3a3d] hover:text-gray-400 dark:hover:text-gray-500 transition-colors flex-shrink-0"
        >
          <GripVertical size={15} />
        </button>

        <PriorityBadge
          priority={task.priority}
          onChange={(p) => onUpdate(task.id, { priority: p })}
        />

        <button
          onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
          className="ml-auto opacity-0 group-hover:opacity-100 p-0.5 rounded text-gray-300 dark:text-[#3a3a3d] hover:text-red-500 dark:hover:text-red-500 transition-all"
        >
          <X size={14} />
        </button>
      </div>

      {/* Content */}
      {isEditing ? (
        <textarea
          ref={textareaRef}
          value={editContent}
          onChange={(e) => setEditContent(e.target.value)}
          onBlur={saveEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(); }
            if (e.key === 'Escape') { setEditContent(task.content); setIsEditing(false); }
          }}
          rows={2}
          className="w-full bg-transparent text-sm text-slate-900 dark:text-gray-200 outline-none resize-none border-b-2 border-violet-500 pb-1 leading-relaxed"
        />
      ) : (
        <p
          onDoubleClick={() => !isOverlay && !isDone && setIsEditing(true)}
          title={isDone ? undefined : '더블클릭하여 편집'}
          className={`text-sm leading-relaxed ${
            isDone
              ? 'line-through text-gray-400 dark:text-gray-600'
              : 'text-slate-900 dark:text-gray-300'
          }`}
        >
          {task.content}
        </p>
      )}

      {/* Footer: date + restore hint for done */}
      <div className="mt-3 flex items-center justify-between">
        <p className="text-[11px] text-gray-300 dark:text-[#3a3a3d]">
          {new Date(task.createdAt).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
        </p>
        {isDone && (
          <span className="text-[10px] text-gray-300 dark:text-[#3a3a3d] flex items-center gap-1">
            <RotateCcw size={10} />
            복구
          </span>
        )}
      </div>
    </motion.div>
  );
}

// ─── KanbanColumn ─────────────────────────────────────────────────────────────

function KanbanColumn({
  id,
  title,
  tasks,
  onAdd,
  onDelete,
  onUpdate,
  onCheck,
  onClearDone,
}: {
  id: ColumnId;
  title: string;
  tasks: Task[];
  onAdd: (columnId: ColumnId, content: string, priority: Priority) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Task>) => void;
  onCheck: (id: string) => void;
  onClearDone?: () => void;
}) {
  const [inputVisible, setInputVisible] = useState(false);
  const [inputText, setInputText] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const inputRef = useRef<HTMLInputElement>(null);

  const meta = COLUMN_META[id];

  // Make the entire column droppable (handles empty column case)
  const { setNodeRef, isOver } = useDroppable({ id });

  useEffect(() => {
    if (inputVisible) inputRef.current?.focus();
  }, [inputVisible]);

  const submit = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    onAdd(id, trimmed, priority);
    setInputText('');
    setInputVisible(false);
  };

  return (
    <div
      ref={setNodeRef}
      className={`
        flex flex-col w-[300px] min-w-[280px] rounded-2xl
        bg-gray-50 dark:bg-[#111113]
        border border-gray-200/70 dark:border-[#222225]
        transition-all duration-150
        ${isOver ? `ring-2 ${meta.ringColor}` : ''}
      `}
    >
      {/* Column header */}
      <div className="flex items-center gap-2 px-4 py-3.5">
        <span className={`w-2 h-2 rounded-full ${meta.dotColor}`} />
        <span className={meta.headerColor}>{meta.icon}</span>
        <h2 className={`text-sm font-semibold ${meta.headerColor}`}>{title}</h2>
        <span
          className={`ml-auto text-xs font-semibold px-2 py-0.5 rounded-full ${meta.badgeBg} ${meta.badgeText}`}
        >
          {tasks.length}
        </span>
      </div>

      {/* Task list */}
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 flex flex-col gap-2 px-3 pb-2 min-h-[100px] max-h-[60vh] overflow-y-auto">
          <AnimatePresence initial={false}>
            {tasks.length === 0 ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-12 gap-2.5"
              >
                <Inbox
                  size={30}
                  className="text-gray-200 dark:text-[#2a2a2d]"
                  strokeWidth={1.5}
                />
                <p className="text-xs text-gray-300 dark:text-[#404045] text-center leading-relaxed">
                  {meta.emptyText}
                </p>
              </motion.div>
            ) : (
              tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onDelete={onDelete}
                  onUpdate={onUpdate}
                  onCheck={onCheck}
                />
              ))
            )}
          </AnimatePresence>
        </div>
      </SortableContext>

      {/* Add task area */}
      <div className="px-3 pb-3">
        <AnimatePresence mode="wait">
          {inputVisible ? (
            <motion.div
              key="form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl bg-white dark:bg-[#1c1c1f] border border-gray-200 dark:border-[#2c2c30] p-3 flex flex-col gap-2.5">
                <input
                  ref={inputRef}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submit();
                    if (e.key === 'Escape') { setInputText(''); setInputVisible(false); }
                  }}
                  placeholder="할일 입력..."
                  maxLength={200}
                  className="w-full bg-transparent text-sm text-gray-800 dark:text-gray-200 placeholder:text-gray-300 dark:placeholder:text-[#3a3a3d] outline-none"
                />
                <div className="flex items-center gap-2">
                  {/* Priority selector */}
                  <div className="flex gap-1">
                    {(['high', 'medium', 'low'] as Priority[]).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPriority(p)}
                        className={`
                          text-[10px] px-2 py-0.5 rounded-full font-semibold transition-all
                          ${priority === p
                            ? `${PRIORITY_MAP[p].bg} ${PRIORITY_MAP[p].text} ring-1 ring-current`
                            : 'text-gray-400 dark:text-gray-600 hover:text-gray-600 dark:hover:text-gray-400'
                          }
                        `}
                      >
                        {PRIORITY_MAP[p].label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={submit}
                    className="ml-auto text-xs bg-violet-600 hover:bg-violet-700 text-white px-3 py-1 rounded-lg font-semibold transition-colors"
                  >
                    추가
                  </button>
                  <button
                    onClick={() => { setInputText(''); setInputVisible(false); }}
                    className="text-gray-300 dark:text-[#3a3a3d] hover:text-gray-500 dark:hover:text-gray-500 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.button
              key="add-btn"
              onClick={() => setInputVisible(true)}
              className="w-full flex items-center gap-2 text-gray-300 dark:text-[#3a3a3d] hover:text-violet-600 dark:hover:text-violet-400 text-sm py-2 px-2 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-500/5 transition-all"
            >
              <Plus size={15} />
              <span>할일 추가</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Clear done button */}
      {id === 'done' && tasks.length > 0 && onClearDone && (
        <div className="px-3 pb-3">
          <button
            onClick={onClearDone}
            className="w-full flex items-center justify-center gap-1.5 text-xs text-gray-300 dark:text-[#3a3a3d] hover:text-red-500 dark:hover:text-red-500 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-500/5 transition-all"
          >
            <Trash2 size={12} />
            완료 항목 전체 삭제
          </button>
        </div>
      )}
    </div>
  );
}

// ─── KanbanBoard (Main) ───────────────────────────────────────────────────────

export default function KanbanBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [isDark, setIsDark] = useState(false);

  // Load from localStorage
  useEffect(() => {
    const savedTasks = localStorage.getItem('kanban-tasks');
    if (savedTasks) {
      try { setTasks(JSON.parse(savedTasks)); } catch { /* ignore */ }
    }

    const savedTheme = localStorage.getItem('kanban-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = savedTheme ? savedTheme === 'dark' : prefersDark;
    setIsDark(dark);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
  }, [tasks]);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('kanban-theme', next ? 'dark' : 'light');
      return next;
    });
  };

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveTask(tasks.find((t) => t.id === active.id) ?? null);
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    if (activeId === overId) return;

    setTasks((prev) => {
      const activeTask = prev.find((t) => t.id === activeId);
      if (!activeTask) return prev;

      // Is the pointer over a column directly (empty column drop)?
      const isOverColumn = COLUMNS.some((c) => c.id === overId);
      const overTask = prev.find((t) => t.id === overId);
      const targetColumnId = isOverColumn
        ? (overId as ColumnId)
        : overTask?.columnId;

      if (!targetColumnId || activeTask.columnId === targetColumnId) return prev;

      // Move task to new column
      return prev.map((t) =>
        t.id === activeId ? { ...t, columnId: targetColumnId } : t
      );
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveTask(null);
    if (!over || active.id === over.id) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Only handle reordering within the same column
    setTasks((prev) => {
      const aTask = prev.find((t) => t.id === activeId);
      const oTask = prev.find((t) => t.id === overId);

      if (!aTask || !oTask || aTask.columnId !== oTask.columnId) return prev;

      const colTasks = prev.filter((t) => t.columnId === aTask.columnId);
      const others = prev.filter((t) => t.columnId !== aTask.columnId);
      const ai = colTasks.findIndex((t) => t.id === activeId);
      const oi = colTasks.findIndex((t) => t.id === overId);

      return [...others, ...arrayMove(colTasks, ai, oi)];
    });
  };

  const addTask = (columnId: ColumnId, content: string, priority: Priority) => {
    const newTask: Task = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      content,
      priority,
      columnId,
      createdAt: Date.now(),
    };
    setTasks((prev) => [...prev, newTask]);
  };

  const deleteTask = (id: string) =>
    setTasks((prev) => prev.filter((t) => t.id !== id));

  const updateTask = (id: string, updates: Partial<Task>) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));

  // Toggle between done ↔ todo
  const checkTask = (id: string) =>
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, columnId: t.columnId === 'done' ? 'todo' : 'done' }
          : t
      )
    );

  const clearDone = () =>
    setTasks((prev) => prev.filter((t) => t.columnId !== 'done'));

  const totalDone = tasks.filter((t) => t.columnId === 'done').length;
  const totalTasks = tasks.length;

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0b] transition-colors duration-300">
      {/* ── Navbar ── */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/75 dark:bg-[#0a0a0b]/80 border-b border-gray-200/60 dark:border-[#1a1a1d]">
        <div className="max-w-[1100px] mx-auto px-6 h-14 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-violet-600 flex items-center justify-center shadow-sm shadow-violet-500/30">
              <ClipboardList size={14} className="text-white" />
            </div>
            <span className="font-bold text-gray-900 dark:text-white tracking-tight">
              Kanban
            </span>
            <span className="hidden sm:inline text-xs text-gray-400 dark:text-gray-600 ml-1">
              {totalTasks > 0 ? `${totalTasks}개 · ${totalDone}개 완료` : ''}
            </span>
          </div>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1a1a1d] transition-colors"
            title={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* ── Board ── */}
      <main className="max-w-[1100px] mx-auto px-6 py-8">
        {/* Page title */}
        <div className="mb-7">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">내 보드</h1>
          <p className="text-sm text-gray-400 dark:text-gray-600 mt-0.5">
            {new Date().toLocaleDateString('ko-KR', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })}
          </p>
        </div>

        {/* Kanban columns */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
        >
          <div className="flex gap-4 items-start overflow-x-auto pb-8">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                title={col.title}
                tasks={tasks.filter((t) => t.columnId === col.id)}
                onAdd={addTask}
                onDelete={deleteTask}
                onUpdate={updateTask}
                onCheck={checkTask}
                onClearDone={col.id === 'done' ? clearDone : undefined}
              />
            ))}
          </div>

          {/* Drag overlay: floating card preview */}
          <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
            {activeTask ? (
              <div className="w-[300px]">
                <TaskCard
                  task={activeTask}
                  onDelete={() => {}}
                  onUpdate={() => {}}
                  onCheck={() => {}}
                  isOverlay
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>
    </div>
  );
}
