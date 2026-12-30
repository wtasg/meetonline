import { Button, Divider, Grid, Stack, Text } from "@wtasnorg/ui";
import { triggerOAuthLoginAction } from "../actions/oauthActions";

function SocialLoginButtons({ mode = "login" }) {
    // mode can be "login" or "connect"
    const providers = [
        { id: "google", name: "Google", color: "#DB4437" },
        { id: "microsoft", name: "Microsoft", color: "#00A4EF" },
        { id: "facebook", name: "Facebook", color: "#4267B2" },
        { id: "apple", name: "Apple", color: "#000000" }
    ];

    const handleSocialAction = (provider) => {
        triggerOAuthLoginAction(provider, mode);
    };

    return (
        <Stack gap="sm" className="w-full">
            <Stack direction="row" align="center" gap="sm" className="my-2">
                <Divider className="flex-1" />
                <Text size="sm" variant="muted">Or {mode === "login" ? "login" : "connect"} with</Text>
                <Divider className="flex-1" />
            </Stack>
            <Grid cols={2} gap="sm">
                {providers.map(p => (
                    <Button
                        key={p.id}
                        type="button"
                        priority="secondary"
                        fullWidth
                        style={{ borderColor: p.color }}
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
