import { useState, useEffect } from "react";
import { Alert, AlertDescription, Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Input, Label, Stack, Text } from "@wtasnorg/ui";
import { ServiceError } from "../components/Error";
import { location } from "../session";
import { Link } from "../components/Link";
import { SocialLoginButtons } from "../components/SocialLoginButtons";

function areUserCredentialsValid(username, password) {
    return typeof username === "string" &&
        typeof password === "string" &&
        username.trim().length > 0 &&
        password.trim().length > 0;
}

function Login({ onLogin }) {
    const [login_password, set_login_password] = useState("");
    const [login_username, set_login_username] = useState("");
    const [isValid, setIsValid] = useState(false);

    const [fromSignup] = useState(location.retrieve("path")?.endsWith("#signup:true") || false);
    const [failedLogin, setFailedLogin] = useState(false);

    async function onLoginLocal() {
        if (!login_password || !login_username) {
            return;
        }

        try {
            if (onLogin) {
                await onLogin({ username: login_username, password: login_password });
            }
            setFailedLogin(false);
        } catch {
            setFailedLogin(true);
        }
        set_login_password("");
        set_login_username("");
    }

    useEffect(() => {
        setIsValid(areUserCredentialsValid(login_username, login_password));
    }, [login_password, login_username]);

    return (
        <div className="flex min-h-[70vh] items-center justify-center py-8">
            <Card variant="elevated" className="w-full max-w-md p-2">
                <CardHeader className="space-y-2 pb-6 text-center">
                    <CardTitle className="text-2xl">Welcome back</CardTitle>
                    <CardDescription>Sign in to your MeetOnline account</CardDescription>
                </CardHeader>
                <CardContent>
                    <Stack gap="lg">
                        {failedLogin && <ServiceError hasError={true} message="Login failed. Please check your credentials." />}
                        {fromSignup && (
                            <Alert variant="success">
                                <AlertDescription>Signup was successful! You can now sign in.</AlertDescription>
                            </Alert>
                        )}

                        <Stack gap="sm">
                            <Label htmlFor="login_username">Username</Label>
                            <Input
                                type="text"
                                id="login_username"
                                name="login_username"
                                placeholder="Enter your username"
                                value={login_username}
                                onChange={e => set_login_username(e.target.value)}
                                className="h-11 px-3.5"
                            />
                        </Stack>

                        <Stack gap="sm">
                            <Label htmlFor="login_password">Password</Label>
                            <Input
                                type="password"
                                id="login_password"
                                name="login_password"
                                placeholder="Enter your password"
                                value={login_password}
                                onChange={e => set_login_password(e.target.value)}
                                className="h-11 px-3.5"
                            />
                        </Stack>

                        <div className="pt-2">
                            <Button
                                type="button"
                                priority="primary"
                                size="lg"
                                fullWidth
                                disabled={!isValid}
                                onClick={onLoginLocal}
                            >
                                Login
                            </Button>
                        </div>

                        <SocialLoginButtons mode="login" />
                    </Stack>
                </CardContent>
                <CardFooter className="justify-center pt-6">
                    <Text size="sm" variant="muted">
                        Don&apos;t have an account? <Link to="/signup">Create one</Link>
                    </Text>
                </CardFooter>
            </Card>
        </div>
    );
}

export { Login };
