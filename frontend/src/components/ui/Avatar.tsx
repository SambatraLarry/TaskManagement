import type { UserSummary } from "../../types";

interface Props {
    user: Pick<UserSummary, "full_name" | "email" | "avatar">;
    size?: number;
}

export default function Avatar({ user, size = 28 }: Props) {
    const name = user.full_name || user.email;
    const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };

    if (user.avatar) {
        return (
            <img src={user.avatar} alt={name} title={name} style={style} className="shrink-0 rounded-full object-cover" />
        );
    }
    const initials = name.split(" ").slice(0, 2).map((word) => word[0]).join("").toUpperCase();
    return (
        <span
            role="img"
            aria-label={name}
            title={name}
            style={style}
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-muted font-semibold text-accent"
        >
            {initials}
        </span>
    );
}
