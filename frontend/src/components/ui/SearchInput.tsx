import { useRef } from "react";

interface Props {
    label: string;
    defaultValue: string;
    onSearch: (value: string) => void;
}

export default function SearchInput({ label, defaultValue, onSearch }: Props) {
    const timer = useRef<number>(undefined);
    return (
        <input
            type="search"
            aria-label={label}
            placeholder={label}
            defaultValue={defaultValue}
            onChange={(event) => {
                const { value } = event.target;
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => onSearch(value), 250);
            }}
            className="field min-w-48 flex-1"
        />
    );
}
