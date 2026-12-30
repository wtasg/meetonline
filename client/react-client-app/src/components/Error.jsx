import { Alert, AlertDescription, AlertTitle } from "@wtasnorg/ui";

function Error({ children }) {
    return (
        <Alert variant="destructive">
            <AlertDescription>{children}</AlertDescription>
        </Alert>
    );
}

function ServiceError({ message, hasError, children }) {
    if (!hasError) {
        return null;
    }
    return (
        <Alert variant="destructive">
            {message && <AlertTitle>{message}</AlertTitle>}
            {children && <AlertDescription>{children}</AlertDescription>}
        </Alert>
    );
}

export {
    Error,
    ServiceError
};
