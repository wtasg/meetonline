import { Spinner, Stack, Text } from "@wtasnorg/ui";

export function LoadingScreen() {
    return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-background z-50">
            <Stack align="center" gap="md">
                <Spinner size="lg" label="Loading..." />
                <Text size="lg" weight="medium" className="animate-pulse">
                    Loading...
                </Text>
            </Stack>
        </div>
    );
}
