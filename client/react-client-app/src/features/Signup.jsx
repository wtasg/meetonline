import { useState, useEffect } from "react";
import { Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Input, Label, Stack, Text } from "@wtasnorg/ui";
import { hasUserSession } from "../utils/session";
import { preSignupAction } from "../actions/authActions";
import { Link } from "../components/Link";
import { ServiceError } from "../components/Error";

function Signup({ onSignup }) {
    const [signup_password, set_signup_password] = useState("");
    const [signup_username, set_signup_username] = useState("");
    const [presignupError, setPresignupError] = useState("");

    async function onSignupLocal() {
        if (!signup_password || !signup_username) {
            return;
        }
        await onSignup({ username: signup_username, password: signup_password });
        set_signup_password("");
        set_signup_username("");
    }

    useEffect(() => {
        (async function () {
            if (!hasUserSession()) {
                const result = await preSignupAction();
                if (!result.ok) {
                    setPresignupError(result.message);
                } else {
                    setPresignupError("");
                }
            }
        })();
    }, []);

    return (
        <div className="flex min-h-[70vh] items-center justify-center py-6">
            <Card variant="elevated" className="w-full max-w-md">
                <CardHeader className="space-y-1 text-center">
                    <CardTitle className="text-2xl">Create an account</CardTitle>
                    <CardDescription>Join MeetOnline to host and join sessions</CardDescription>
                </CardHeader>
                <CardContent>
                    <Stack gap="md">
                        {presignupError && <ServiceError hasError={true} message={presignupError} />}

                        <Stack gap="xs">
                            <Label htmlFor="signup_username">Username</Label>
                            <Input
                                type="text"
                                id="signup_username"
                                name="signup_username"
                                placeholder="Choose a username"
                                value={signup_username}
                                onChange={e => set_signup_username(e.target.value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label htmlFor="signup_password">Password</Label>
                            <Input
                                type="password"
                                id="signup_password"
                                name="signup_password"
                                placeholder="Create a password"
                                value={signup_password}
                                onChange={e => set_signup_password(e.target.value)}
                            />
                        </Stack>

                        <Button
                            type="button"
                            priority="primary"
                            fullWidth
                            onClick={onSignupLocal}
                        >
                            Sign up
                        </Button>
                    </Stack>
                </CardContent>
                <CardFooter className="justify-center">
                    <Text size="sm" variant="muted">
                        Already have an account? <Link to="/login">Login</Link>
                    </Text>
                </CardFooter>
            </Card>
        </div>
    );
}

export { Signup };
