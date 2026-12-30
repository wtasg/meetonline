import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Container, Label, Stack, Text } from "@wtasnorg/ui";
import { fetchUserProfile, updateAddress, updateDisplayName, updateEmail, updatePhoneNumber, updateProfileName, updateWebsiteUrl } from "../actions/userProfileActions.js";
import { EditableValue } from "../components/EditableValue.jsx";
import { ServiceError } from "../components/Error.jsx";
import { resetLocation, resetUserSession } from "../session.js";
import { setStoredDisplayName } from "../utils/session.js";

function UserProfile() {
    const [serviceError, setServiceError] = useState({ hasError: false, message: "" });
    const [profile, setProfile] = useState({ profileName: "", displayName: "", phoneNumber: "", email: "", address: "", websiteUrl: "", createdAt: "", modifiedAt: "" });
    useEffect(() => {
        let isMounted = true;

        (async function () {
            try {
                const profile = await fetchUserProfile();
                if (!isMounted) return;

                const sessionErrorMessages = [
                    "Missing Cookie Headers.",
                    "Missing Session.",
                    "Invalid Session.",
                ];

                if (!profile.ok) {
                    if (sessionErrorMessages.includes(profile.message)) {
                        resetUserSession();
                        resetLocation();
                        return;
                    }

                    setServiceError({ hasError: true, message: profile.message });
                    return;
                }

                const { id, profileName, displayName, phoneNumber, email, address, websiteUrl, createdAt, modifiedAt } = profile.user_profile;
                setProfile({ id, profileName, displayName, phoneNumber, email, address, websiteUrl, createdAt, modifiedAt });

                // Save display name to session for navigation
                setStoredDisplayName(displayName);

            } catch (error) {
                console.log({ error });
                if (isMounted) {
                    setServiceError({ hasError: true, message: "Unexpected Error" });
                }
            }
        })();

        return () => { isMounted = false; };
    }, []);

    function updateProfileDetail(key, value) {
        if (key === "profileName") {
            updateProfileName(value);
        } else if (key === "displayName") {
            updateDisplayName(value);
        } else if (key === "email") {
            updateEmail(value);
        } else if (key === "phoneNumber") {
            updatePhoneNumber(value);
        } else if (key === "address") {
            updateAddress(value);
        } else if (key === "websiteUrl") {
            updateWebsiteUrl(value);
        }
        profile[key] = value;
        setProfile({ ...profile });
    }

    return (
        <Container className="p-3">
            <Card className="max-w-lg">
                <CardHeader>
                    <CardTitle>User Profile</CardTitle>
                    <CardDescription>Change and hit enter to save.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Stack gap="md">
                        <ServiceError {...serviceError} />

                        <Stack gap="xs">
                            <Label>Profile Name</Label>
                            <EditableValue
                                initialValue={profile.profileName}
                                onChangeFn={(value) => updateProfileDetail("profileName", value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label>Display Name</Label>
                            <EditableValue
                                initialValue={profile.displayName}
                                onChangeFn={(value) => updateProfileDetail("displayName", value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label>Phone Number</Label>
                            <EditableValue
                                initialValue={profile.phoneNumber}
                                onChangeFn={(value) => updateProfileDetail("phoneNumber", value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label>Email</Label>
                            <EditableValue
                                valueType={"email"}
                                initialValue={profile.email}
                                onChangeFn={(value) => updateProfileDetail("email", value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label>Address</Label>
                            <EditableValue
                                initialValue={profile.address}
                                onChangeFn={(value) => updateProfileDetail("address", value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label>Website URL</Label>
                            <EditableValue
                                initialValue={profile.websiteUrl}
                                onChangeFn={(value) => updateProfileDetail("websiteUrl", value)}
                            />
                        </Stack>

                        <Stack gap="xs">
                            <Label>Created At</Label>
                            <Text variant="muted">{profile.createdAt}</Text>
                        </Stack>

                        <Stack gap="xs">
                            <Label>Modified At</Label>
                            <Text variant="muted">{profile.modifiedAt}</Text>
                        </Stack>
                    </Stack>
                </CardContent>
            </Card>
        </Container>
    );
}

export { UserProfile };
