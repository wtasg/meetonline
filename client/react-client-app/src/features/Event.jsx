import { useState, useEffect } from "react";
import { CheckCircle, XCircle } from "lucide-react";
import {
    Alert,
    AlertDescription,
    Badge,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
    Container,
    EmptyState,
    Grid,
    Heading,
    Input,
    Label,
    Stack,
    Text,
    Textarea,
} from "@wtasnorg/ui";
import { formatStripeAmount, getStripeCurrencyMultiplier } from "@wtasnorg/ui/billing";
import {
    createEvent,
    fetchEvents,
    fetchEvent,
    updateEvent,
    deleteEvent,
} from "../actions/eventActions.js";

const MESSAGE_STATE = {
    IDLE: "idle",
    SUCCESS: "success",
    SERVER_ERROR: "serverError",
    CLIENT_ERROR: "clientError"
};

function Event() {
    const [events, setEvents] = useState([]);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [message, setMessage] = useState({ text: "", state: MESSAGE_STATE.IDLE });

    const [formData, setFormData] = useState({
        title: "",
        description: "",
        onlineLocation: "",
        startAt: "",
        endAt: "",
        isPaid: false,
        priceMajor: "",
        currency: "usd",
        isBroadcast: false,
        broadcastType: "",
        tags: "",
        categories: "",
        isInteractive: true,
        isAnonymous: false,
    });

    useEffect(() => {
        loadEvents();
    }, []);

    async function loadEvents() {
        const result = await fetchEvents();
        if (result.ok) {
            setEvents(result.events);
            setMessage({ text: "", state: MESSAGE_STATE.IDLE });
        } else {
            setMessage({ text: result.message || "Failed to load events.", state: MESSAGE_STATE.SERVER_ERROR });
        }
    }

    async function handleCreateEvent(e) {
        e.preventDefault();
        setMessage({ text: "", state: MESSAGE_STATE.IDLE });

        let priceMinor = 0;
        if (formData.isPaid) {
            const parsedMajor = Number(formData.priceMajor);
            priceMinor = Math.round(parsedMajor * getStripeCurrencyMultiplier(formData.currency));
            if (!Number.isFinite(parsedMajor) || parsedMajor <= 0 || !Number.isFinite(priceMinor) || priceMinor <= 0) {
                setMessage({ text: "Please enter a valid positive ticket price.", state: MESSAGE_STATE.CLIENT_ERROR });
                return;
            }
        }

        const result = await createEvent({
            title: formData.title,
            description: formData.description,
            onlineLocation: formData.onlineLocation,
            startAt: formData.startAt,
            endAt: formData.endAt,
            isPaid: formData.isPaid,
            priceMinor,
            currency: formData.currency,
            isBroadcast: formData.isBroadcast,
            broadcastType: formData.broadcastType,
            tags: formData.tags,
            categories: formData.categories,
            isInteractive: formData.isInteractive,
            isAnonymous: formData.isAnonymous,
        });

        if (result.ok) {
            setMessage({ text: "Event created successfully!", state: MESSAGE_STATE.SUCCESS });
            setIsCreating(false);
            resetForm();
            loadEvents();
        } else {
            setMessage({ text: result.message || "Failed to create event.", state: MESSAGE_STATE.SERVER_ERROR });
        }
    }

    async function handleUpdateEvent(e) {
        e.preventDefault();
        setMessage({ text: "", state: MESSAGE_STATE.IDLE });

        let priceMinor = 0;
        if (formData.isPaid) {
            const parsedMajor = Number(formData.priceMajor);
            priceMinor = Math.round(parsedMajor * getStripeCurrencyMultiplier(formData.currency));
            if (!Number.isFinite(parsedMajor) || parsedMajor <= 0 || !Number.isFinite(priceMinor) || priceMinor <= 0) {
                setMessage({ text: "Please enter a valid positive ticket price.", state: MESSAGE_STATE.CLIENT_ERROR });
                return;
            }
        }

        const result = await updateEvent(selectedEvent.id, {
            title: formData.title,
            description: formData.description,
            onlineLocation: formData.onlineLocation,
            startAt: formData.startAt,
            endAt: formData.endAt,
            isPaid: formData.isPaid,
            priceMinor,
            currency: formData.currency,
            isBroadcast: formData.isBroadcast,
            broadcastType: formData.broadcastType,
            tags: formData.tags,
            categories: formData.categories,
            isInteractive: formData.isInteractive,
            isAnonymous: formData.isAnonymous,
        });

        if (result.ok) {
            setMessage({ text: "Event updated successfully!", state: MESSAGE_STATE.SUCCESS });
            setIsEditing(false);
            setSelectedEvent(null);
            resetForm();
            loadEvents();
        } else {
            setMessage({ text: result.message || "Failed to update event.", state: MESSAGE_STATE.SERVER_ERROR });
        }
    }

    async function handleDeleteEvent(eventId) {
        setMessage({ text: "", state: MESSAGE_STATE.IDLE });

        if (!confirm("Are you sure you want to delete this event?")) {
            return;
        }

        const result = await deleteEvent(eventId);
        if (result.ok) {
            setMessage({ text: "Event deleted successfully!", state: MESSAGE_STATE.SUCCESS });
            setSelectedEvent(null);
            loadEvents();
        } else {
            setMessage({ text: result.message || "Failed to delete event.", state: MESSAGE_STATE.SERVER_ERROR });
        }
    }

    async function handleViewEvent(eventId) {
        setMessage({ text: "", state: MESSAGE_STATE.IDLE });
        const result = await fetchEvent(eventId);
        if (result.ok) {
            setSelectedEvent(result.event);
            setIsEditing(false);
            setIsCreating(false);
        } else {
            setMessage({ text: result.message || "Failed to load event.", state: MESSAGE_STATE.SERVER_ERROR });
        }
    }

    function handleEditClick(event) {
        setSelectedEvent(event);
        setFormData({
            title: event.title || "",
            description: event.description || "",
            onlineLocation: event.onlineLocation || "",
            startAt: event.startAt ? event.startAt.slice(0, 16) : "",
            endAt: event.endAt ? event.endAt.slice(0, 16) : "",
            isPaid: event.isPaid || false,
            priceMajor: event.priceMinor ? String(event.priceMinor / getStripeCurrencyMultiplier(event.currency || "usd")) : "",
            currency: event.currency || "usd",
            isBroadcast: event.isBroadcast || false,
            broadcastType: event.broadcastType || "",
            tags: event.tags || "",
            categories: event.categories || "",
            isInteractive: event.isInteractive !== false,
            isAnonymous: event.isAnonymous || false,
        });
        setIsEditing(true);
        setIsCreating(false);
    }

    function handleCreateClick() {
        resetForm();
        setIsCreating(true);
        setIsEditing(false);
        setSelectedEvent(null);
    }

    function resetForm() {
        setFormData({
            title: "",
            description: "",
            onlineLocation: "",
            startAt: "",
            endAt: "",
            isPaid: false,
            priceMajor: "",
            currency: "usd",
            isBroadcast: false,
            broadcastType: "",
            tags: "",
            categories: "",
            isInteractive: true,
            isAnonymous: false,
        });
    }

    function handleInputChange(e) {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    }

    function formatDateTime(isoString) {
        if (!isoString) return "N/A";
        const date = new Date(isoString);
        return date.toLocaleString();
    }

    return (
        <Container className="p-3">
            <Stack gap="md">
                <Heading level={2}>Events</Heading>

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

                <div>
                    <Button onClick={handleCreateClick} priority="primary">
                        Create New Event
                    </Button>
                </div>

                {/* Create/Edit Form */}
                {(isCreating || isEditing) && (
                    <Card>
                        <CardHeader>
                            <CardTitle>{isEditing ? "Edit Event" : "Create Event"}</CardTitle>
                            <CardDescription>Fields marked with * are required</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={isEditing ? handleUpdateEvent : handleCreateEvent}>
                                <Stack gap="md">
                                    <Stack gap="xs">
                                        <Label htmlFor="title">Title *</Label>
                                        <Input
                                            type="text"
                                            id="title"
                                            name="title"
                                            value={formData.title}
                                            onChange={handleInputChange}
                                            required
                                        />
                                    </Stack>

                                    <Stack gap="xs">
                                        <Label htmlFor="description">Description</Label>
                                        <Textarea
                                            id="description"
                                            name="description"
                                            value={formData.description}
                                            onChange={handleInputChange}
                                            rows={3}
                                        />
                                    </Stack>

                                    <Stack gap="xs">
                                        <Label htmlFor="onlineLocation">Online Location (URL)</Label>
                                        <Input
                                            type="text"
                                            id="onlineLocation"
                                            name="onlineLocation"
                                            value={formData.onlineLocation}
                                            onChange={handleInputChange}
                                        />
                                    </Stack>

                                    <Grid cols={2} gap="md">
                                        <Stack gap="xs">
                                            <Label htmlFor="startAt">Start Time *</Label>
                                            <Input
                                                type="datetime-local"
                                                id="startAt"
                                                name="startAt"
                                                value={formData.startAt}
                                                onChange={handleInputChange}
                                                required
                                            />
                                        </Stack>
                                        <Stack gap="xs">
                                            <Label htmlFor="endAt">End Time *</Label>
                                            <Input
                                                type="datetime-local"
                                                id="endAt"
                                                name="endAt"
                                                value={formData.endAt}
                                                onChange={handleInputChange}
                                                required
                                            />
                                        </Stack>
                                    </Grid>

                                    <Grid cols={2} gap="md">
                                        <Stack gap="xs">
                                            <Label htmlFor="tags">Tags</Label>
                                            <Input
                                                type="text"
                                                id="tags"
                                                name="tags"
                                                value={formData.tags}
                                                onChange={handleInputChange}
                                                placeholder="e.g., tech, webinar"
                                            />
                                        </Stack>
                                        <Stack gap="xs">
                                            <Label htmlFor="categories">Categories</Label>
                                            <Input
                                                type="text"
                                                id="categories"
                                                name="categories"
                                                value={formData.categories}
                                                onChange={handleInputChange}
                                                placeholder="e.g., education, business"
                                            />
                                        </Stack>
                                    </Grid>

                                    <Stack direction="row" gap="md" className="wrap">
                                        <label className="form-checkbox-label">
                                            <input
                                                type="checkbox"
                                                name="isPaid"
                                                checked={formData.isPaid}
                                                onChange={handleInputChange}
                                            />
                                            Paid Event
                                        </label>
                                        <label className="form-checkbox-label">
                                            <input
                                                type="checkbox"
                                                name="isBroadcast"
                                                checked={formData.isBroadcast}
                                                onChange={handleInputChange}
                                            />
                                            Broadcast
                                        </label>
                                        <label className="form-checkbox-label">
                                            <input
                                                type="checkbox"
                                                name="isInteractive"
                                                checked={formData.isInteractive}
                                                onChange={handleInputChange}
                                            />
                                            Interactive
                                        </label>
                                        <label className="form-checkbox-label">
                                            <input
                                                type="checkbox"
                                                name="isAnonymous"
                                                checked={formData.isAnonymous}
                                                onChange={handleInputChange}
                                            />
                                            Allow Anonymous
                                        </label>
                                    </Stack>

                                    {formData.isPaid && (
                                        <Grid cols={2} gap="md">
                                            <Stack gap="xs">
                                                <Label htmlFor="priceMajor">Ticket price *</Label>
                                                <Input
                                                    type="number"
                                                    id="priceMajor"
                                                    name="priceMajor"
                                                    min={formData.currency === "gbp" ? "0.30" : formData.currency === "inr" ? "50.00" : "0.50"}
                                                    max={formData.currency === "inr" ? "1000000.00" : "100000.00"}
                                                    step="0.01"
                                                    value={formData.priceMajor}
                                                    onChange={handleInputChange}
                                                    required
                                                />
                                            </Stack>
                                            <Stack gap="xs">
                                                <Label htmlFor="currency">Currency *</Label>
                                                <select
                                                    id="currency"
                                                    name="currency"
                                                    value={formData.currency}
                                                    onChange={handleInputChange}
                                                    className="form-input"
                                                    required
                                                >
                                                    <option value="usd">USD</option>
                                                    <option value="eur">EUR</option>
                                                    <option value="gbp">GBP</option>
                                                    <option value="inr">INR</option>
                                                </select>
                                            </Stack>
                                            <Text variant="muted">
                                                {formData.priceMajor && Number.isFinite(Number(formData.priceMajor))
                                                    ? formatStripeAmount(
                                                        Math.round(Number(formData.priceMajor) * getStripeCurrencyMultiplier(formData.currency)),
                                                        { currency: formData.currency.toUpperCase() }
                                                    )
                                                    : "Enter a price in the selected currency."}
                                            </Text>
                                        </Grid>
                                    )}

                                    {formData.isBroadcast && (
                                        <Stack gap="xs">
                                            <Label htmlFor="broadcastType">Broadcast Type</Label>
                                            <select
                                                id="broadcastType"
                                                name="broadcastType"
                                                value={formData.broadcastType}
                                                onChange={handleInputChange}
                                                className="form-input"
                                            >
                                                <option value="">Select type...</option>
                                                <option value="youtube">YouTube</option>
                                                <option value="twitch">Twitch</option>
                                                <option value="prerecorded">Pre-recorded</option>
                                            </select>
                                        </Stack>
                                    )}

                                    <Stack direction="row" gap="sm">
                                        <Button type="submit" priority="primary">
                                            {isEditing ? "Update Event" : "Create Event"}
                                        </Button>
                                        <Button type="button" priority="secondary" onClick={() => { setIsCreating(false); setIsEditing(false); resetForm(); }}>
                                            Cancel
                                        </Button>
                                    </Stack>
                                </Stack>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {/* Event Detail View */}
                {selectedEvent && !isEditing && (
                    <Card>
                        <CardHeader>
                            <CardTitle>{selectedEvent.title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Stack gap="xs">
                                <Text><strong>Description:</strong> {selectedEvent.description || "No description"}</Text>
                                {selectedEvent.isPaid && selectedEvent.priceMinor > 0 && (
                                    <Text><strong>Price:</strong> {formatStripeAmount(selectedEvent.priceMinor, { currency: selectedEvent.currency?.toUpperCase() || "USD" })}</Text>
                                )}
                                {(!selectedEvent.isPaid || selectedEvent.canViewLocation === true) && (
                                    <Text><strong>Online Location:</strong> {selectedEvent.onlineLocation || "N/A"}</Text>
                                )}
                                <Text><strong>Start:</strong> {formatDateTime(selectedEvent.startAt)}</Text>
                                <Text><strong>End:</strong> {formatDateTime(selectedEvent.endAt)}</Text>
                                <Text><strong>Tags:</strong> {selectedEvent.tags || "None"}</Text>
                                <Text><strong>Categories:</strong> {selectedEvent.categories || "None"}</Text>
                                <Stack direction="row" gap="xs" className="wrap">
                                    {selectedEvent.isPaid && <Badge variant={selectedEvent.canViewLocation ? "success" : "warning"} size="sm">{selectedEvent.canViewLocation ? (selectedEvent.isOrganiser ? "Paid · Organiser" : "Paid · Enrolled") : "Paid event"}</Badge>}
                                    {selectedEvent.isBroadcast && <Badge variant="outline" size="sm">Broadcast: {selectedEvent.broadcastType || "?"}</Badge>}
                                    {selectedEvent.isInteractive && <Badge variant="success" size="sm">Interactive</Badge>}
                                    {selectedEvent.isAnonymous && <Badge variant="secondary" size="sm">Allows Anonymous</Badge>}
                                </Stack>
                            </Stack>
                        </CardContent>
                        <CardFooter>
                            <Stack direction="row" gap="sm">
                                <Button priority="secondary" onClick={() => handleEditClick(selectedEvent)}>Edit</Button>
                                <Button priority="danger" onClick={() => handleDeleteEvent(selectedEvent.id)}>Delete</Button>
                                <Button priority="ghost" onClick={() => setSelectedEvent(null)}>Close</Button>
                            </Stack>
                        </CardFooter>
                    </Card>
                )}

                {/* Events List */}
                <Stack gap="sm">
                    <Heading level={3}>Your Events ({events.length})</Heading>
                    {events.length === 0 ? (
                        <EmptyState size="sm" title="No events found. Create your first event!" />
                    ) : (
                        <Stack gap="sm">
                            {events.map(event => (
                                <Card
                                    key={event.id}
                                    padding="sm"
                                    variant={selectedEvent?.id === event.id ? "outlined" : "default"}
                                    className="clickable"
                                    onClick={() => handleViewEvent(event.id)}
                                >
                                    <CardHeader>
                                        <CardTitle>{event.title}</CardTitle>
                                        <CardDescription>
                                            {formatDateTime(event.startAt)} - {formatDateTime(event.endAt)}
                                        </CardDescription>
                                    </CardHeader>
                                </Card>
                            ))}
                        </Stack>
                    )}
                </Stack>
            </Stack>
        </Container>
    );
}

export default Event;
