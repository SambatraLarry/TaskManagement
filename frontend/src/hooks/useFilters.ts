import { useSearchParams } from "react-router-dom";

export function useFilters() {
    const [params, setParams] = useSearchParams();

    const setFilter = (name: string, value: string | string[]) => {
        const next = new URLSearchParams(params);
        next.delete(name);
        // Enlève l'imbricration, supprime les valeurs vides et ajoute les nouvelles valeurs
        [value].flat().filter(Boolean).forEach((item) => next.append(name, item));
        // si le filtre n'est pas "page", supprime le paramètre "page" pour revenir à la première page
        if (name !== "page") next.delete("page");
        setParams(next, { replace: true });
    };

    return {
        get: (name: string) => params.get(name) ?? "",
        getAll: (name: string) => params.getAll(name),
        page: Number(params.get("page")) || 1,
        isEmpty: [...params.keys()].every((name) => name === "page"),
        setFilter,
        clear: () => setParams({}, { replace: true }),
    };
}
