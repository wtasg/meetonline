import { useState } from "react";
import { Alert, AlertDescription, Button, Card, CardContent, CardHeader, CardTitle, Container, Heading, Input, Label, Stack, Text } from "@wtasnorg/ui";
import { applyTheme, applyScheme, applyFilter } from "../utils/theme.js";

const THEMES = [
    { value: "gray", label: "Gray" },
    { value: "teal", label: "Teal" },
    { value: "pink", label: "Pink" }
];

const SCHEMES = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "high-contrast", label: "High Contrast" }
];

const FILTERS = [
    { value: "default", label: "Default" },
    { value: "natural", label: "Natural" },
    { value: "vivid", label: "Vivid" },
    { value: "muted", label: "Muted" }
];

function ThemePlayground() {
    const [theme, setTheme] = useState("gray");
    const [scheme, setScheme] = useState("light");
    const [filter, setFilter] = useState("default");

    function handleThemeChange(newTheme) {
        setTheme(newTheme);
        applyTheme(newTheme);
    }

    function handleSchemeChange(newScheme) {
        setScheme(newScheme);
        applyScheme(newScheme);
    }

    function handleFilterChange(newFilter) {
        setFilter(newFilter);
        applyFilter(newFilter);
    }

    return (
        <Container className="theme-playground p-4">
            <Stack gap="lg">
                <Stack gap="xs">
                    <Heading level={1}>Theme System Playground</Heading>
                    <Text variant="muted">Test different theme combinations and see how they affect the UI.</Text>
                </Stack>

                {/* Theme Controls */}
                <Card>
                    <CardHeader>
                        <CardTitle>Theme Controls</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Stack gap="md">
                            <Stack direction="row" justify="between" align="center">
                                <Label>Color Palette</Label>
                                <Stack direction="row" gap="xs">
                                    {THEMES.map(({ value, label }) => (
                                        <Button
                                            key={value}
                                            priority={theme === value ? "primary" : "secondary"}
                                            size="sm"
                                            onClick={() => handleThemeChange(value)}
                                        >
                                            {label}
                                        </Button>
                                    ))}
                                </Stack>
                            </Stack>

                            <Stack direction="row" justify="between" align="center">
                                <Label>Scheme</Label>
                                <Stack direction="row" gap="xs">
                                    {SCHEMES.map(({ value, label }) => (
                                        <Button
                                            key={value}
                                            priority={scheme === value ? "primary" : "secondary"}
                                            size="sm"
                                            onClick={() => handleSchemeChange(value)}
                                        >
                                            {label}
                                        </Button>
                                    ))}
                                </Stack>
                            </Stack>

                            <Stack direction="row" justify="between" align="center">
                                <Label>Color Filter</Label>
                                <Stack direction="row" gap="xs">
                                    {FILTERS.map(({ value, label }) => (
                                        <Button
                                            key={value}
                                            priority={filter === value ? "primary" : "secondary"}
                                            size="sm"
                                            onClick={() => handleFilterChange(value)}
                                        >
                                            {label}
                                        </Button>
                                    ))}
                                </Stack>
                            </Stack>
                        </Stack>
                    </CardContent>
                </Card>

                {/* UI Samples */}
                <Card>
                    <CardHeader>
                        <CardTitle>Sample UI Elements</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Stack gap="lg">
                            <Stack gap="xs">
                                <Heading level={3}>Typography</Heading>
                                <Heading level={1}>Heading 1</Heading>
                                <Heading level={2}>Heading 2</Heading>
                                <Heading level={3}>Heading 3</Heading>
                                <Heading level={4}>Heading 4</Heading>
                                <Text>This is a paragraph with normal text.</Text>
                                <Text variant="muted">This is secondary text.</Text>
                            </Stack>

                            <Stack gap="xs">
                                <Heading level={3}>Buttons</Heading>
                                <Stack direction="row" gap="sm">
                                    <Button priority="primary">Primary Button</Button>
                                    <Button priority="secondary">Secondary Button</Button>
                                    <Button disabled>Disabled Button</Button>
                                </Stack>
                            </Stack>

                            <Stack gap="xs">
                                <Heading level={3}>Form Elements</Heading>
                                <Input type="text" placeholder="Text input" />
                            </Stack>

                            <Stack gap="xs">
                                <Heading level={3}>State Messages</Heading>
                                <Alert variant="success">
                                    <AlertDescription>Success: Operation completed successfully!</AlertDescription>
                                </Alert>
                                <Alert variant="warning">
                                    <AlertDescription>Warning: Please review this information.</AlertDescription>
                                </Alert>
                                <Alert variant="destructive">
                                    <AlertDescription>Error: Something went wrong!</AlertDescription>
                                </Alert>
                                <Alert variant="info">
                                    <AlertDescription>Info: Here&apos;s some helpful information.</AlertDescription>
                                </Alert>
                            </Stack>
                        </Stack>
                    </CardContent>
                </Card>

                {/* Current Settings Display */}
                <Card>
                    <CardHeader>
                        <CardTitle>Current Settings</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Stack gap="xs">
                            <Text><strong>Theme:</strong> {theme}</Text>
                            <Text><strong>Scheme:</strong> {scheme}</Text>
                            <Text><strong>Filter:</strong> {filter}</Text>
                            <Text><strong>HTML Root Attributes:</strong></Text>
                            <pre className="p-3 border rounded overflow-auto">
                                {`data-theme="${document.documentElement.getAttribute("data-theme") || "none"}"\n`}
                                {`data-filter="${document.documentElement.getAttribute("data-filter") || "none"}"\n`}
                                {`class="${document.documentElement.className || "none"}"`}
                            </pre>
                        </Stack>
                    </CardContent>
                </Card>
            </Stack>
        </Container>
    );
}

export default ThemePlayground;
