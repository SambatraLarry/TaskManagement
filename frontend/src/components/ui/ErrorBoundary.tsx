import { Component, type ReactNode } from "react";

interface Props {
    // Un changement de cette valeur réaffiche le contenu.
    resetKey?: string;
    children: ReactNode;
}

export default class ErrorBoundary extends Component<Props, { hasError: boolean }> {
    state = { hasError: false };

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidUpdate(previous: Props) {
        if (this.state.hasError && previous.resetKey !== this.props.resetKey) {
            this.setState({ hasError: false });
        }
    }

    render() {
        if (!this.state.hasError) return this.props.children;
        return (
            <div role="alert" className="page py-20 text-center">
                <h1 className="page-title">Cet écran n'a pas pu s'afficher</h1>
                <p className="mt-2 mb-6 text-muted">Rechargez la page. Vos données enregistrées sont conservées.</p>
                <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                    Recharger la page
                </button>
            </div>
        );
    }
}
