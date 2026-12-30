import { Button, Divider, Grid, Stack, Text } from "@wtasnorg/ui";
import { triggerOAuthLoginAction } from "../actions/oauthActions";

function SocialLoginButtons({ mode = "login" }) {
    const providers = [
        { id: "google", name: "Google" },
        { id: "microsoft", name: "Microsoft" },
        { id: "facebook", name: "Facebook" },
        { id: "apple", name: "Apple" }
    ];

    const handleSocialAction = (provider) => {
        triggerOAuthLoginAction(provider, mode);
    };

    return (
        <Stack gap="sm" className="w-full pt-1">
            <div className="flex items-center gap-3">
                <Divider className="flex-1" />
                <Text size="sm" variant="muted" className="shrink-0">
                    Or {mode === "login" ? "continue" : "connect"} with
                </Text>
                <Divider className="flex-1" />
            </div>
            <Grid cols={2} gap="sm" className="grid-cols-2">
                {providers.map(p => (
                    <Button
                        key={p.id}
                        type="button"
                        priority="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => handleSocialAction(p.id)}
                    >
                        {p.name}
                    </Button>
                ))}
            </Grid>
        </Stack>
    );
}

export { SocialLoginButtons };
