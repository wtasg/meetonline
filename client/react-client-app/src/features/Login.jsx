import { useState, useEffect } from "react";
import { Alert, AlertDescription, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, Container, Input, Label, Stack } from "@wtasnorg/ui";
import { ServiceError } from "../components/Error";
import { location } from "../session";
import { Link } from "../components/Link";
import { SocialLoginButtons } from "../components/SocialLoginButtons";

/**
 * Returns true if user credentials are valid to POST
 * @param {string} username
 * @param {string} password
 * @returns {boolean}
 */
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

    function updateLoginPassword(password) {
        set_login_password(password);
    }

    function updateLoginUsername(username) {
        set_login_username(username);
    }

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
        <Container className="p-3 flex hac vac">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle>Login</CardTitle>
                </CardHeader>
                <CardContent>
                    <Stack gap="md">
                        {failedLogin && <ServiceError hasError={true} message="login failed" />}
                        {fromSignup && (
                            <Alert variant="success">
                                <AlertDescription>Signup was successful!</AlertDescription>
                            </Alert>
                        )}

                        <Stack gap="xs">
                            <Label htmlFor="login_username">Username</Label>
                            <Input
                                type="text"
                                id="login_username"
                                name="login_username"
                                placeholder="Username"
                                value={login_username}
                                onChange={e => updateLoginUsername(e.target.value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label htmlFor="login_password">Password</Label>
                            <Input
                                type="password"
                                id="login_password"
                                name="login_password"
                                placeholder="Password"
                                value={login_password}
                                onChange={e => updateLoginPassword(e.target.value)}
                            />
                        </Stack>

                        <Button
                            type="button"
                            priority="primary"
                            fullWidth
                            disabled={!isValid}
                            onClick={onLoginLocal}
                        >
                            Login
                        </Button>

                        <SocialLoginButtons mode="login" />
                    </Stack>
                </CardContent>
                <CardFooter>
                    <Link to="/signup">create a new account</Link>
                </CardFooter>
            </Card>
        </Container>
    );
}

export { Login };
