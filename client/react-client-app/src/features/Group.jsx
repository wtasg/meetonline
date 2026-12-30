import { useState, useEffect } from "react";
import { CheckCircle, XCircle } from "lucide-react";
import {
    Alert,
    AlertDescription,
    Badge,
    Button,
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
    Container,
    EmptyState,
    Heading,
    Input,
    Label,
    Stack,
    Text,
    Textarea,
} from "@wtasnorg/ui";
import {
    createGroup,
    fetchGroups,
    fetchGroup,
    updateGroup,
    deleteGroup,
    joinGroup,
    leaveGroup,
    searchGroups,
} from "../actions/groupActions.js";

const MESSAGE_STATE = {
    IDLE: "idle",
    SUCCESS: "success",
    SERVER_ERROR: "serverError",
    CLIENT_ERROR: "clientError"
};

function Group() {
    const [groups, setGroups] = useState([]);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [searchResults, setSearchResults] = useState([]);
    const [isCreating, setIsCreating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [formData, setFormData] = useState({
        groupName: "",
        description: "",
        isPublic: true,
        tags: "",
        categories: "",
    });
    const [searchTerm, setSearchTerm] = useState("");
    const [message, setMessage] = useState({ text: "", state: MESSAGE_STATE.IDLE });

    useEffect(() => {
        loadGroups();
    }, []);

    const loadGroups = async () => {
        const response = await fetchGroups();
        if (response.ok) {
            setGroups(response.groups);
            setMessage({ text: "", state: MESSAGE_STATE.IDLE });
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleCreateGroup = async (e) => {
        e.preventDefault();
        const response = await createGroup(formData);
        if (response.ok) {
            setMessage({ text: "Group created successfully!", state: MESSAGE_STATE.SUCCESS });
            setFormData({
                groupName: "",
                description: "",
                isPublic: true,
                tags: "",
                categories: "",
            });
            setIsCreating(false);
            loadGroups();
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleUpdateGroup = async (e) => {
        e.preventDefault();
        if (!selectedGroup) return;

        const updates = {};
        if (formData.groupName !== undefined) updates.groupName = formData.groupName;
        if (formData.description !== undefined) updates.description = formData.description;
        if (formData.isPublic !== undefined) updates.isPublic = formData.isPublic;
        if (formData.tags !== undefined) updates.tags = formData.tags;
        if (formData.categories !== undefined) updates.categories = formData.categories;

        const response = await updateGroup(selectedGroup.id, updates);
        if (response.ok) {
            setMessage({ text: "Group updated successfully!", state: MESSAGE_STATE.SUCCESS });
            setIsEditing(false);
            setSelectedGroup(null);
            loadGroups();
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleDeleteGroup = async (groupId) => {
        if (!window.confirm("Are you sure you want to delete this group?")) return;

        const response = await deleteGroup(groupId);
        if (response.ok) {
            setMessage({ text: "Group deleted successfully!", state: MESSAGE_STATE.SUCCESS });
            loadGroups();
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleJoinGroup = async (groupId) => {
        const response = await joinGroup(groupId);
        if (response.ok) {
            setMessage({ text: "Joined group successfully!", state: MESSAGE_STATE.SUCCESS });
            loadGroups();
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleLeaveGroup = async (groupId) => {
        const response = await leaveGroup(groupId);
        if (response.ok) {
            setMessage({ text: "Left group successfully!", state: MESSAGE_STATE.SUCCESS });
            loadGroups();
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchTerm) return;

        const response = await searchGroups(searchTerm);
        if (response.ok) {
            setSearchResults(response.groups);
            setMessage({ text: `Found ${response.groups.length} groups`, state: MESSAGE_STATE.SUCCESS });
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleViewGroup = async (groupId) => {
        const response = await fetchGroup(groupId);
        if (response.ok) {
            setSelectedGroup(response.group);
            setIsSearching(false);
        } else {
            setMessage({ text: response.message, state: MESSAGE_STATE.SERVER_ERROR });
        }
    };

    const handleEditClick = (group) => {
        setSelectedGroup(group);
        setFormData({
            groupName: group.groupName,
            description: group.description,
            isPublic: group.isPublic,
            tags: group.tags,
            categories: group.categories,
        });
        setIsEditing(true);
        setIsCreating(false);
    };

    const handleCreateClick = () => {
        setIsCreating(true);
        setIsEditing(false);
        setIsSearching(false);
        setSelectedGroup(null);
        setFormData({
            groupName: "",
            description: "",
            isPublic: true,
            tags: "",
            categories: "",
        });
    };

    const handleSearchClick = () => {
        setIsSearching(true);
        setIsCreating(false);
        setIsEditing(false);
        setSelectedGroup(null);
    };

    return (
        <Container className="p-3">
            <Stack gap="md">
                <Heading level={1}>Groups</Heading>

                {message.state !== MESSAGE_STATE.IDLE && (
                    <Alert variant={message.state === MESSAGE_STATE.SUCCESS ? "success" : "destructive"}>
                        <AlertDescription>
                            <Stack direction="row" align="center" gap="xs">
                                {message.state === MESSAGE_STATE.SUCCESS ? <CheckCircle size={18} /> : <XCircle size={18} />}
                                <span>{message.text}</span>
                            </Stack>
                        </AlertDescription>
                    </Alert>
                )}

                <Stack direction="row" gap="sm" className="wrap">
                    <Button priority="primary" onClick={handleCreateClick}>Create Group</Button>
                    <Button priority="secondary" onClick={handleSearchClick}>Search Groups</Button>
                    <Button priority="secondary" onClick={() => {
                        setIsCreating(false);
                        setIsEditing(false);
                        setIsSearching(false);
                        setSelectedGroup(null);
                    }}>View My Groups</Button>
                </Stack>

                {isCreating && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Create New Group</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCreateGroup}>
                                <Stack gap="md">
                                    <Stack gap="xs">
                                        <Label>Group Name</Label>
                                        <Input
                                            type="text"
                                            value={formData.groupName}
                                            onChange={(e) => setFormData({ ...formData, groupName: e.target.value })}
                                            required
                                        />
                                    </Stack>
                                    <Stack gap="xs">
                                        <Label>Description</Label>
                                        <Textarea
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            rows={4}
                                        />
                                    </Stack>
                                    <label className="form-checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={formData.isPublic}
                                            onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                                        />
                                        Public Group
                                    </label>
                                    <Stack gap="xs">
                                        <Label>Tags</Label>
                                        <Input
                                            type="text"
                                            value={formData.tags}
                                            onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                                        />
                                    </Stack>
                                    <Stack gap="xs">
                                        <Label>Categories</Label>
                                        <Input
                                            type="text"
                                            value={formData.categories}
                                            onChange={(e) => setFormData({ ...formData, categories: e.target.value })}
                                        />
                                    </Stack>
                                    <Stack direction="row" gap="sm">
                                        <Button type="submit" priority="primary">Create</Button>
                                        <Button type="button" priority="secondary" onClick={() => setIsCreating(false)}>Cancel</Button>
                                    </Stack>
                                </Stack>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {isEditing && selectedGroup && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Edit Group</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleUpdateGroup}>
                                <Stack gap="md">
                                    <Stack gap="xs">
                                        <Label>Group Name</Label>
                                        <Input
                                            type="text"
                                            value={formData.groupName}
                                            onChange={(e) => setFormData({ ...formData, groupName: e.target.value })}
                                        />
                                    </Stack>
                                    <Stack gap="xs">
                                        <Label>Description</Label>
                                        <Textarea
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            rows={4}
                                        />
                                    </Stack>
                                    <label className="form-checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={formData.isPublic}
                                            onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                                        />
                                        Public Group
                                    </label>
                                    <Stack gap="xs">
                                        <Label>Tags</Label>
                                        <Input
                                            type="text"
                                            value={formData.tags}
                                            onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                                        />
                                    </Stack>
                                    <Stack gap="xs">
                                        <Label>Categories</Label>
                                        <Input
                                            type="text"
                                            value={formData.categories}
                                            onChange={(e) => setFormData({ ...formData, categories: e.target.value })}
                                        />
                                    </Stack>
                                    <Stack direction="row" gap="sm">
                                        <Button type="submit" priority="primary">Update</Button>
                                        <Button type="button" priority="secondary" onClick={() => {
                                            setIsEditing(false);
                                            setSelectedGroup(null);
                                        }}>Cancel</Button>
                                    </Stack>
                                </Stack>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {isSearching && (
                    <Stack gap="md">
                        <Heading level={2}>Search Groups</Heading>
                        <form onSubmit={handleSearch}>
                            <Stack gap="sm">
                                <Label>Search Term</Label>
                                <Input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Search by group name"
                                />
                                <div>
                                    <Button type="submit" priority="primary">Search</Button>
                                </div>
                            </Stack>
                        </form>
                        <Stack gap="sm">
                            {searchResults.map((group) => (
                                <Card key={group.id} padding="sm">
                                    <CardHeader>
                                        <CardTitle>{group.groupName}</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <Text>{group.description}</Text>
                                    </CardContent>
                                    <CardFooter>
                                        <Stack direction="row" gap="sm">
                                            <Button priority="secondary" size="sm" onClick={() => handleViewGroup(group.id)}>View</Button>
                                            <Button priority="primary" size="sm" onClick={() => handleJoinGroup(group.id)}>Join</Button>
                                        </Stack>
                                    </CardFooter>
                                </Card>
                            ))}
                        </Stack>
                    </Stack>
                )}

                {!isCreating && !isEditing && !isSearching && (
                    <Stack gap="sm">
                        <Heading level={2}>My Groups</Heading>
                        {groups.length === 0 ? (
                            <EmptyState size="sm" title="No groups yet. Create one to get started!" />
                        ) : (
                            <Stack gap="sm">
                                {groups.map((group) => (
                                    <Card key={group.id} padding="sm">
                                        <CardHeader>
                                            <Stack direction="row" justify="between" align="center">
                                                <CardTitle>{group.groupName}</CardTitle>
                                                <Badge variant={group.isPublic ? "success" : "secondary"} size="sm">
                                                    {group.isPublic ? "Public" : "Private"}
                                                </Badge>
                                            </Stack>
                                        </CardHeader>
                                        <CardContent>
                                            <Stack gap="xs">
                                                <Text>{group.description}</Text>
                                                <Text size="sm" variant="muted"><strong>Tags:</strong> {group.tags}</Text>
                                                <Text size="sm" variant="muted"><strong>Categories:</strong> {group.categories}</Text>
                                            </Stack>
                                        </CardContent>
                                        <CardFooter>
                                            <Stack direction="row" gap="sm">
                                                <Button priority="secondary" size="sm" onClick={() => handleEditClick(group)}>Edit</Button>
                                                <Button priority="danger" size="sm" onClick={() => handleDeleteGroup(group.id)}>Delete</Button>
                                                <Button priority="ghost" size="sm" onClick={() => handleLeaveGroup(group.id)}>Leave</Button>
                                            </Stack>
                                        </CardFooter>
                                    </Card>
                                ))}
                            </Stack>
                        )}
                    </Stack>
                )}

                {selectedGroup && !isEditing && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Group Details</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Stack gap="xs">
                                <Text><strong>Name:</strong> {selectedGroup.groupName}</Text>
                                <Text><strong>Description:</strong> {selectedGroup.description}</Text>
                                <Text><strong>Public:</strong> {selectedGroup.isPublic ? "Yes" : "No"}</Text>
                                <Text><strong>Tags:</strong> {selectedGroup.tags}</Text>
                                <Text><strong>Categories:</strong> {selectedGroup.categories}</Text>
                                <Text><strong>Created:</strong> {new Date(selectedGroup.createdAt).toLocaleString()}</Text>
                            </Stack>
                        </CardContent>
                        <CardFooter>
                            <Button priority="secondary" onClick={() => setSelectedGroup(null)}>Close</Button>
                        </CardFooter>
                    </Card>
                )}
            </Stack>
        </Container>
    );
}

export default Group;
