import "./Navbar.css";
import { useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth, useCurrentUser } from "../../contexts/auth";
import { nameOf } from "../../utils/labels";
import Avatar from "../ui/Avatar";
import Icon, { type IconName } from "../ui/Icon";
import Logo from "../ui/Logo";

const LINKS: { to: string; label: string; shortLabel: string; icon: IconName }[] = [
    { to: "/dashboard", label: "Vue d'ensemble", shortLabel: "Accueil", icon: "house" },
    { to: "/projects", label: "Projets", shortLabel: "Projets", icon: "folder" },
    { to: "/users", label: "Utilisateurs", shortLabel: "Équipe", icon: "users" },
    { to: "/history", label: "Historique", shortLabel: "Historique", icon: "clock-rotate-left" },
];

export default function Navbar() {
    const { logout } = useAuth();
    const user = useCurrentUser();
    const menu = useRef<HTMLDivElement>(null);

    return (
        <>
            <header className="navbar">
                <Link to="/" aria-label="TaskManagement, accueil"><Logo /></Link>

                <nav className="navbar-links" aria-label="Navigation principale">
                    {LINKS.map(({ to, label, icon }) => (
                        <NavLink key={to} to={to}>
                            <Icon name={icon} />
                            {label}
                        </NavLink>
                    ))}
                </nav>

                <button type="button" popoverTarget="user-menu" className="user-button">
                    <Avatar user={user} size={36} />
                    <span className="user-name">{nameOf(user)}</span>
                    <Icon name="chevron-down" className="text-xs" />
                </button>
                <div ref={menu} id="user-menu" popover="auto" className="user-menu">
                    <p className="border-b px-3 pt-1 pb-2.5 text-sm">
                        <span className="block font-semibold">{nameOf(user)}</span>
                        <span className="text-muted">{user.is_staff ? "Administrateur" : user.job_title || user.email}</span>
                    </p>
                    <Link to="/profile" onClick={() => menu.current?.hidePopover()}>
                        <Icon name="user" />
                        Mon profil
                    </Link>
                    <button type="button" onClick={logout}>
                        <Icon name="right-from-bracket" />
                        Déconnexion
                    </button>
                </div>
            </header>

            <nav className="tabbar" aria-label="Navigation principale">
                {[...LINKS, { to: "/profile", shortLabel: "Profil", icon: "user" as const }].map(({ to, shortLabel, icon }) => (
                    <NavLink key={to} to={to}>
                        <Icon name={icon} className="text-lg" />
                        {shortLabel}
                    </NavLink>
                ))}
            </nav>
        </>
    );
}
