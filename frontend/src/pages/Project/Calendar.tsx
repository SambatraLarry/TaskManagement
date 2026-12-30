import { Link, useLocation } from "react-router-dom";
import { LateLabel } from "../../components/tasks/DueDate";
import DueTile from "../../components/tasks/DueTile";
import { ErrorState, Loading } from "../../components/ui/States";
import { useTasks } from "../../hooks/queries";
import { useFilters } from "../../hooks/useFilters";
import { useProjectContext } from "../../hooks/useProjectContext";
import type { Task } from "../../types";
import { parseDate, today, toISODate } from "../../utils/dates";
import { isClosed, isOverdue } from "../../utils/labels";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function monthGrid(month: string) {
    const first = parseDate(`${month}-01`);
    const offset = (first.getDay() + 6) % 7;
    const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) =>
        toISODate(new Date(first.getFullYear(), first.getMonth(), 1 - offset + index, 12)),
    );
}

function shiftMonth(month: string, step: number) {
    const date = parseDate(`${month}-01`);
    date.setMonth(date.getMonth() + step);
    return toISODate(date).slice(0, 7);
}

export default function Calendar() {
    const { project } = useProjectContext();
    const { pathname, search } = useLocation();
    const filters = useFilters();
    const requested = filters.get("month");
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : today().slice(0, 7);
    const days = monthGrid(month);
    const scheduled = useTasks({
        project: project.id,
        due_after: days[0],
        due_before: days[days.length - 1],
        ordering: "due_date",
        page_size: 100,
    });
    const recent = useTasks({
        project: project.id,
        status: ["todo", "in_progress", "in_review"],
        ordering: "-due_date",
        page_size: 100,
    });

    const late = useTasks({ project: project.id, overdue: true, ordering: "due_date", page_size: 100 });

    const queries = [scheduled, recent, late];
    const error = queries.find((query) => query.error)?.error;
    if (error) return <ErrorState error={error} onRetry={() => queries.forEach((query) => void query.refetch())} />;
    if (!scheduled.data || !late.data) return <Loading />;

    const lateElsewhere = late.data.results.filter(
        ({ due_date }) => due_date !== null && (due_date < days[0] || due_date > days[days.length - 1]),
    );

    const undated = recent.data?.results.filter((task) => task.due_date === null) ?? [];
    const linkTo = (task: Task) => ({
        to: `/projects/${project.id}/tasks/${task.id}`,
        state: { from: pathname + search },
    });

    return (
        <>
            <header className="mb-4 flex flex-wrap items-center gap-3">
                <h2 className="mr-auto text-lg font-semibold first-letter:uppercase">
                    {parseDate(`${month}-01`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
                </h2>
                <button type="button" className="btn" onClick={() => filters.setFilter("month", shiftMonth(month, -1))}>Mois précédent</button>
                <button type="button" className="btn" onClick={() => filters.setFilter("month", "")}>Aujourd'hui</button>
                <button type="button" className="btn" onClick={() => filters.setFilter("month", shiftMonth(month, 1))}>Mois suivant</button>
            </header>
            {lateElsewhere.length > 0 && (
                <section className="mb-5">
                    <h3 className="mb-2 font-bold text-alert">En retard, hors de ce mois</h3>
                    <ul className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
                        {lateElsewhere.map((task) => (
                            <li key={task.id} className="flex max-w-xs items-center gap-3">
                                <DueTile task={task} />
                                <div className="min-w-0">
                                    <Link {...linkTo(task)} className="font-semibold wrap-break-word hover:underline">{task.reference} {task.title}</Link>
                                    <p><LateLabel task={task} /></p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            <div className="overflow-x-auto">
                <div className="grid min-w-[760px] grid-cols-7 border-t border-l text-[13px]">
                    {WEEKDAYS.map((day) => (
                        <div key={day} className="border-r border-b px-2 py-1.5 font-semibold">{day}</div>
                    ))}
                    {days.map((day) => (
                        <div key={day} className={`min-h-24 min-w-0 border-r border-b p-1.5 ${day === today() ? "bg-accent-muted" : ""}`}>
                            <span className={day.startsWith(month) ? "font-medium" : "text-muted"}>{Number(day.slice(8))}</span>
                            {scheduled.data.results
                                .filter((task) => task.due_date === day)
                                .map((task) => (
                                    <Link
                                        key={task.id}
                                        {...linkTo(task)}
                                        title={isOverdue(task) ? `${task.title}, en retard` : task.title}
                                        className={`mt-1 block truncate rounded-md px-1.5 py-1 ${
                                            isOverdue(task) ? "bg-alert font-semibold text-on-alert" : isClosed(task.status) ? "bg-subtle text-muted line-through" : "bg-subtle"
                                        }`}
                                    >
                                        <span className="font-semibold">{task.reference}</span> {task.title}
                                    </Link>
                                ))}
                        </div>
                    ))}
                </div>
            </div>
            {scheduled.data.count === 0 && <p className="mt-3 text-sm text-muted">Aucune échéance sur cette période.</p>}
            {scheduled.data.next !== null && (
                <p className="mt-3 text-sm text-muted">Seules les 100 premières échéances sont affichées.</p>
            )}
            {undated.length > 0 && (
                <section className="mt-6">
                    <h2 className="mb-2 font-semibold">Sans échéance</h2>
                    <ul className="flex flex-col gap-2 text-sm">
                        {undated.map((task) => (
                            <li key={task.id}>
                                <Link {...linkTo(task)} className="link">{task.reference} {task.title}</Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}
