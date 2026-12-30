interface Props {
    page: number;
    count: number;
    pageSize?: number;
    onChange: (page: number) => void;
}

export default function Pagination({ page, count, pageSize = 25, onChange }: Props) {
    const pages = Math.ceil(count / pageSize);
    if (pages <= 1) return null;
    return (
        <nav aria-label="Pagination" className="mt-4 flex items-center justify-end gap-3 text-sm">
            <button type="button" className="btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>
                Précédent
            </button>
            <span>
                Page {page} sur {pages}
            </span>
            <button type="button" className="btn" disabled={page >= pages} onClick={() => onChange(page + 1)}>
                Suivant
            </button>
        </nav>
    );
}
