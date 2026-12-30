import {
    closestCorners,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    MouseSensor,
    pointerWithin,
    TouchSensor,
    useSensor,
    useSensors,
    type CollisionDetection,
    type DragEndEvent,
    type DragOverEvent,
    type KeyboardCoordinateGetter,
    type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import BoardColumn from "../../components/tasks/BoardColumn";
import QuickAdd from "../../components/tasks/QuickAdd";
import TaskCard, { TaskCardContent } from "../../components/tasks/TaskCard";
import TaskForm from "../../components/tasks/TaskForm";
import Icon from "../../components/ui/Icon";
import { ErrorState, Loading } from "../../components/ui/States";
import { useApiMutation } from "../../hooks/useApiMutation";
import { fetchWholeColumn, useBoard, type Columns } from "../../hooks/useBoard";
import { useFilters } from "../../hooks/useFilters";
import { useProjectContext } from "../../hooks/useProjectContext";
import * as api from "../../services/api";
import { canEditTask, hasRole } from "../../services/permissions";
import type { Task, TaskInput, TaskStatus } from "../../types";
import { STATUS_LABELS, STATUSES } from "../../utils/labels";

// Sous le pointeur, une carte est prioritaire sur sa colonne.
const detectCollision: CollisionDetection = (args) => {
    const hits = pointerWithin(args);
    if (hits.length === 0) return closestCorners(args);
    const card = hits.find((hit) => typeof hit.id === "number");
    return card ? [card] : hits;
};

// Gauche et droite changent de colonne, haut et bas changent de rang.
const moveWithArrows: KeyboardCoordinateGetter = (event, args) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.code];
    if (!step) return sortableKeyboardCoordinates(event, args);
    event.preventDefault();
    const { collisionRect, droppableRects } = args.context;
    if (!collisionRect) return;
    const columns = STATUSES.map((status) => droppableRects.get(status));
    const center = collisionRect.left + collisionRect.width / 2;
    const current = columns.findIndex((rect) => rect && center >= rect.left && center <= rect.right);
    const target = current < 0 ? undefined : columns[current + step];
    return target && { x: target.left + 10, y: collisionRect.top };
};

function findStatus(columns: Columns, id: UniqueIdentifier) {
    return STATUSES.find((status) => status === id || columns[status].some((task) => task.id === id));
}

// Le backend numérote toute la colonne, y compris les sous-tâches et cartes filtrées.
function serverPosition(fullColumn: Task[], visible: Task[], taskId: number) {
    const column = fullColumn.filter((task) => task.id !== taskId);
    const index = visible.findIndex((task) => task.id === taskId);
    const rankOf = (neighbor: Task | undefined) => column.findIndex((task) => task.id === neighbor?.id);
    const next = rankOf(visible[index + 1]);
    if (next >= 0) return next;
    const previous = rankOf(visible[index - 1]);
    return previous >= 0 ? previous + 1 : column.length;
}

export default function Board() {
    const context = useProjectContext();
    const { project, access, isArchived } = context;
    const navigate = useNavigate();
    const filters = useFilters();
    const onlyMine = filters.get("mine") === "1";
    const onlyOverdue = filters.get("overdue") === "1";
    const board = useBoard(project.id, {
        assignee: onlyMine ? "me" : undefined,
        overdue: onlyOverdue || undefined,
    });
    const move = useApiMutation(async ({ id, status, column }: { id: number; status: TaskStatus; column: Task[] }) =>
        api.moveTask({
            id,
            status,
            position: serverPosition(await fetchWholeColumn(project.id, status), column, id),
        }),
    );

    const [draft, setDraft] = useState<Columns | null>(null);
    const [activeTask, setActiveTask] = useState<Task | null>(null);
    const [quickStatus, setQuickStatus] = useState<TaskStatus | null>(null);
    const [newTask, setNewTask] = useState<Partial<TaskInput> | null>(null);
    const [showsCancelled, setShowsCancelled] = useState(false);

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
        useSensor(KeyboardSensor, { coordinateGetter: moveWithArrows }),
    );

    if (board.error) return <ErrorState error={board.error} onRetry={() => void board.refetch()} />;
    if (board.isPending) return <Loading />;

    const canCreate = !isArchived && hasRole(access, "member");
    const isSaving = draft !== null && activeTask === null;

    const visible = board.columns;
    const shown = draft ?? visible;

    const cancelDrag = () => {
        setActiveTask(null);
        setDraft(null);
    };

    const handleDragOver = ({ active, over }: DragOverEvent) => {
        if (!over || !activeTask) return;
        const from = findStatus(shown, active.id);
        const to = findStatus(shown, over.id);
        if (!from || !to || from === to) return;
        const target = [...shown[to]];
        const overIndex = target.findIndex((task) => task.id === over.id);
        target.splice(overIndex < 0 ? target.length : overIndex, 0, activeTask);
        setDraft({
            ...shown,
            [from]: shown[from].filter((task) => task.id !== active.id),
            [to]: target,
        });
    };

    const handleDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
        const status = findStatus(shown, active.id);
        if (!over || !status || !activeTask) return cancelDrag();

        const from = shown[status].findIndex((task) => task.id === active.id);
        const to = shown[status].findIndex((task) => task.id === over.id);
        const column = to < 0 ? shown[status] : arrayMove(shown[status], from, to);
        const isUnchanged =
            status === activeTask.status &&
            column.every((task, index) => task.id === visible[status][index].id);
        if (isUnchanged) return cancelDrag();

        setDraft({ ...shown, [status]: column });
        setActiveTask(null);
        move.mutate(
            { id: activeTask.id, status, column },
            {
                onSettled: async () => {
                    await board.refetch();
                    setDraft(null);
                    if (activatorEvent instanceof KeyboardEvent) {
                        setTimeout(() => {
                            const card = document.getElementById(`move-${active.id}`);
                            (card ?? document.getElementById(`toggle-${status}`))?.focus();
                        });
                    }
                },
            },
        );
    };

    const describe = (id: UniqueIdentifier | undefined) => {
        const status = id === undefined ? undefined : findStatus(shown, id);
        return status ? `Colonne ${STATUS_LABELS[status]}.` : "Hors du tableau.";
    };

    const renderColumn = (status: TaskStatus) => {
        const isCancelled = status === "cancelled";
        const query = board.queries[status];
        return (
            <BoardColumn
                key={status}
                status={status}
                tasks={shown[status]}
                count={(query.data?.pages[0].count ?? 0) + shown[status].length - visible[status].length}
                isCollapsed={isCancelled && !showsCancelled}
                onToggle={isCancelled ? () => setShowsCancelled(!showsCancelled) : undefined}
                renderTask={(task) => (
                    <TaskCard
                        key={task.id}
                        task={task}
                        color={project.color}
                        canDrag={!isArchived && !isSaving && canEditTask(access, task)}
                        onOpen={() => void navigate(`/projects/${project.id}/tasks/${task.id}`)}
                    />
                )}
            >
                {query.hasNextPage && (
                    <button type="button" className="btn mt-2 w-full" disabled={query.isFetching} onClick={() => void query.fetchNextPage()}>
                        Charger plus
                    </button>
                )}
                {!isCancelled && canCreate && quickStatus !== status && (
                    <button type="button" className="btn mt-2 w-full border-dashed bg-transparent text-muted" onClick={() => setQuickStatus(status)}>
                        <Icon name="plus" /> Ajouter une tâche
                    </button>
                )}
                {canCreate && quickStatus === status && (
                    <QuickAdd
                        projectId={project.id}
                        access={access}
                        status={status}
                        onClose={() => setQuickStatus(null)}
                        onExpand={(values) => {
                            setQuickStatus(null);
                            setNewTask(values);
                        }}
                    />
                )}
            </BoardColumn>
        );
    };

    return (
        <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <button type="button" className="btn" aria-pressed={onlyMine} onClick={() => filters.setFilter("mine", onlyMine ? "" : "1")}>
                    Mes tâches
                </button>
                <button type="button" className="btn" aria-pressed={onlyOverdue} onClick={() => filters.setFilter("overdue", onlyOverdue ? "" : "1")}>
                    En retard
                </button>
                {canCreate && (
                    <button type="button" className="btn btn-primary ml-auto" onClick={() => setNewTask({})}>
                        <Icon name="plus" /> Créer une tâche
                    </button>
                )}
            </div>
            <DndContext
                sensors={sensors}
                collisionDetection={detectCollision}
                accessibility={{
                    screenReaderInstructions: {
                        draggable: "Appuyez sur Espace pour saisir la carte, déplacez-la avec les flèches, puis Espace pour la déposer ou Échap pour annuler.",
                    },
                    announcements: {
                        onDragStart: ({ active }) => `Carte saisie. ${describe(active.id)}`,
                        onDragOver: ({ over }) => describe(over?.id),
                        onDragEnd: ({ over }) => `Carte déposée. ${describe(over?.id)}`,
                        onDragCancel: () => "Déplacement annulé.",
                    },
                }}
                onDragStart={({ active }) => {
                    const status = findStatus(visible, active.id);
                    setActiveTask(status ? (visible[status].find((task) => task.id === active.id) ?? null) : null);
                    setDraft(visible);
                }}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
                onDragCancel={cancelDrag}
            >
                <div className="flex items-start gap-3 overflow-x-auto p-0.5 pb-3">{STATUSES.map(renderColumn)}</div>
                <DragOverlay>
                    {activeTask && (
                        <div className="rotate-1 cursor-grabbing rounded-lg border bg-surface p-3 text-sm shadow-xl">
                            <TaskCardContent task={activeTask} color={project.color} />
                        </div>
                    )}
                </DragOverlay>
            </DndContext>
            {newTask && <TaskForm project={project} access={access} initial={newTask} onClose={() => setNewTask(null)} />}
            <Outlet context={context} />
        </>
    );
}
