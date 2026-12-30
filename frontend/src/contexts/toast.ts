import { createContext, useContext } from "react";

export type ToastKind = "success" | "error";

export const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {});

export const useToast = () => useContext(ToastContext);

export const toastHost = document.createElement("div");
toastHost.popover = "manual";
toastHost.className = "toast-host";

// Une fenêtre modale rend inerte tout ce qui est hors d'elle : les notifications doivent y être déplacées.
export function attachToasts() {
    const parent = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
    if (toastHost.parentElement !== parent) parent.append(toastHost);
    if (!toastHost.matches(":popover-open")) toastHost.showPopover();
}
