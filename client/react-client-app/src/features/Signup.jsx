import { useState, useEffect } from "react";
import { Button, Card, CardContent, CardFooter, CardHeader, CardTitle, Container, Input, Label, Stack } from "@wtasnorg/ui";
import { hasUserSession } from "../utils/session";
import { preSignupAction } from "../actions/authActions";
import { Link } from "../components/Link";
import { ServiceError } from "../components/Error";

function Signup({ onSignup }) {
    const [signup_password, set_signup_password] = useState("");
    const [signup_username, set_signup_username] = useState("");
    const [presignupError, setPresignupError] = useState("");

    function updateSignupPassword(password) {
        set_signup_password(password);
    }

    function updateSignupUsername(username) {
        set_signup_username(username);
    }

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
        <Container className="p-3 flex hac vac">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle>Signup</CardTitle>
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
                                placeholder="Username"
                                value={signup_username}
                                onChange={e => updateSignupUsername(e.target.value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label htmlFor="signup_password">Password</Label>
                            <Input
                                type="password"
                                id="signup_password"
                                name="signup_password"
                                placeholder="Password"
                                value={signup_password}
                                onChange={e => updateSignupPassword(e.target.value)}
                            />
                        </Stack>

                        <Button
                            type="button"
                            priority="primary"
                            fullWidth
                            onClick={onSignupLocal}
                        >
                            Signup
                        </Button>
                    </Stack>
                </CardContent>
                <CardFooter>
                    <Link to="/login">login instead</Link>
                </CardFooter>
            </Card>
        </Container>
    );
}

export { Signup };
