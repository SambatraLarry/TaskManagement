import { Link } from "react-router-dom";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function NotFound() {
    usePageTitle("Page introuvable");
    return (
        <div className="page py-20 text-center">
            <h1 className="page-title">Page introuvable</h1>
            <p className="mt-2 mb-6 text-muted">Cette adresse ne correspond à aucun écran.</p>
            <Link to="/dashboard" className="btn">Revenir à la vue d'ensemble</Link>
        </div>
    );
}
