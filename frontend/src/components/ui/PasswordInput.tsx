import { useState, type ComponentProps } from "react";
import Icon from "./Icon";

export default function PasswordInput(props: Omit<ComponentProps<"input">, "type" | "className">) {
    const [isVisible, setIsVisible] = useState(false);
    return (
        <span className="flex gap-1.5">
            <input {...props} type={isVisible ? "text" : "password"} className="field min-w-0 flex-1" />
            <button
                type="button"
                className="btn"
                aria-pressed={isVisible}
                aria-label="Afficher le mot de passe"
                onClick={() => setIsVisible(!isVisible)}
            >
                <Icon name={isVisible ? "eye-slash" : "eye"} />
            </button>
        </span>
    );
}
