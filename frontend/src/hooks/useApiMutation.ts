import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../contexts/toast";
import { ApiError } from "../services/api";

interface Options {
    success?: string;
    // Le formulaire affiche lui-même ses erreurs, avec Field et FormError.
    showsFieldErrors?: boolean;
}

export function fieldErrors(error: Error | null) {
    return error instanceof ApiError ? error.fields : {};
}

export function useApiMutation<Input, Result>(
    request: (input: Input) => Promise<Result>,
    { success, showsFieldErrors = false }: Options = {},
) {
    const queryClient = useQueryClient();
    const notify = useToast();

    return useMutation({
        mutationFn: (input: Input) => request(input),
        onSuccess: () => {
            void queryClient.invalidateQueries();
            if (success) notify(success);
        },
        onError: (error) => {
            if (!showsFieldErrors) notify(error.message, "error");
        },
    });
}
