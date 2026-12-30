import { pojo } from "@wtasnorg/node-lib";
import { toISOStringOrEmpty } from "../utils/dateUtils.js";

/**
 * Updates an event object with new values.
 * @param {Object} event - The existing event object.
 * @param {Object} updates - The updates to apply.
 * @returns {Object} The updated event object.
 * @throws {Error} If event is invalid.
 */
const updateEvent = (event, updates) => {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
        throw new Error("Invalid event object passed to updateEvent.");
    }
    return {
        ...event,
        ...updates,
        modifiedAt: new Date().toISOString(),
    };
};

const eventKeyMap = {
    id: "id",
    organiserId: "organiser_id",
    organiser_id: "organiserId",
    organisers: "organisers",
    title: "title",
    description: "description",
    onlineLocation: "online_location",
    online_location: "onlineLocation",
    startAt: "start_at",
    start_at: "startAt",
    endAt: "end_at",
    end_at: "endAt",
    isPaid: "is_paid",
    is_paid: "isPaid",
    priceMinor: "price_minor",
    price_minor: "priceMinor",
    currency: "currency",
    stripeProductId: "stripe_product_id",
    stripe_product_id: "stripeProductId",
    stripePriceId: "stripe_price_id",
    stripe_price_id: "stripePriceId",
    isBroadcast: "is_broadcast",
    is_broadcast: "isBroadcast",
    broadcastType: "broadcast_type",
    broadcast_type: "broadcastType",
    tags: "tags",
    categories: "categories",
    isInteractive: "is_interactive",
    is_interactive: "isInteractive",
    isAnonymous: "is_anonymous",
    is_anonymous: "isAnonymous",
    interested: "interested",
    attachedDocuments: "attached_documents",
    attached_documents: "attachedDocuments",
    groupId: "group_id",
    group_id: "groupId",
    createdAt: "created_at",
    created_at: "createdAt",
    modifiedAt: "modified_at",
    modified_at: "modifiedAt",
    isDeleted: "is_deleted",
    is_deleted: "isDeleted",
    deletedAt: "deleted_at",
    deleted_at: "deletedAt",
    isHidden: "is_hidden",
    is_hidden: "isHidden",
    isArchived: "is_archived",
    is_archived: "isArchived",
};

/**
 * Model representing an event.
 */
class EventModel {
    constructor() {
        this.id = null;
        this.organiserId = null;
        this.organisers = null;
        this.title = null;
        this.description = null;
        this.onlineLocation = null;
        this.startAt = null;
        this.endAt = null;
        this.isPaid = false;
        this.priceMinor = 0;
        this.currency = "usd";
        this.stripeProductId = null;
        this.stripePriceId = null;
        this.isBroadcast = false;
        this.broadcastType = null;
        this.tags = null;
        this.categories = null;
        this.isInteractive = true;
        this.isAnonymous = false;
        this.interested = null;
        this.attachedDocuments = null;
        this.groupId = null;
        this.createdAt = null;
        this.modifiedAt = null;
        this.isDeleted = false;
        this.deletedAt = null;
        this.isHidden = false;
        this.isArchived = false;
        this.__isNull = true;
        this.__isDefault = false;
    }

    /**
     * Creates an EventModel from a database row.
     * @param {Object} row - Database row object.
     * @returns {EventModel} The model instance.
     * @throws {Error} If row is invalid.
     */
    static fromDatabaseRow(row) {
        if (!row) {
            throw new Error("Invalid database row.");
        }
        const instance = new EventModel();

        instance.id = row.id ?? 0;
        instance.organiserId = row.organiser_id ?? 0;
        instance.organisers = row.organisers ?? "";
        instance.title = row.title ?? "default event";
        instance.description = row.description ?? "";
        instance.onlineLocation = row.online_location ?? "";
        instance.startAt = toISOStringOrEmpty(row.start_at);
        instance.endAt = toISOStringOrEmpty(row.end_at);
        instance.isPaid = Boolean(row.is_paid);
        instance.priceMinor = Number(row.price_minor ?? 0);
        instance.currency = row.currency ?? "usd";
        instance.stripeProductId = row.stripe_product_id ?? "";
        instance.stripePriceId = row.stripe_price_id ?? "";
        instance.isBroadcast = Boolean(row.is_broadcast);
        instance.broadcastType = row.broadcast_type ?? "";
        instance.tags = row.tags ?? "";
        instance.categories = row.categories ?? "";
        instance.isInteractive = Boolean(row.is_interactive);
        instance.isAnonymous = Boolean(row.is_anonymous);
        instance.interested = row.interested ?? "";
        instance.attachedDocuments = row.attached_documents ?? "";
        instance.groupId = row.group_id ?? 0;
        instance.createdAt = toISOStringOrEmpty(row.created_at);
        instance.modifiedAt = toISOStringOrEmpty(row.modified_at);
        instance.isDeleted = Boolean(row.is_deleted);
        instance.deletedAt = toISOStringOrEmpty(row.deleted_at);
        instance.isHidden = Boolean(row.is_hidden);
        instance.isArchived = Boolean(row.is_archived);
        instance.__isNull = false;
        instance.__isDefault = false;
        return instance;
    }

    /**
     * Creates a null (empty) EventModel.
     * @returns {EventModel} A null model instance.
     */
    static null() {
        return new EventModel();
    }

    /**
     * Creates a default EventModel with sample data.
     * @returns {EventModel} A default model instance.
     */
    static default() {
        const instance = new EventModel();
        instance.id = 0;
        instance.organiserId = 0;
        instance.organisers = "";
        instance.title = "default event";
        instance.description = "";
        instance.onlineLocation = "";
        instance.startAt = new Date().toISOString();
        instance.endAt = new Date(Date.now() + 3600 * 1000).toISOString();
        instance.isPaid = false;
        instance.priceMinor = 0;
        instance.currency = "usd";
        instance.stripeProductId = "";
        instance.stripePriceId = "";
        instance.isBroadcast = false;
        instance.broadcastType = "";
        instance.tags = "";
        instance.categories = "";
        instance.isInteractive = true;
        instance.isAnonymous = false;
        instance.interested = "";
        instance.attachedDocuments = "";
        instance.groupId = 0;
        instance.createdAt = new Date().toISOString();
        instance.modifiedAt = new Date().toISOString();
        instance.isDeleted = false;
        instance.deletedAt = null;
        instance.isHidden = false;
        instance.isArchived = false;
        instance.__isNull = false;
        instance.__isDefault = true;
        return instance;
    }

    /**
     * Converts the model to a client-safe plain object.
     * Defaults to fail-closed (canViewLocation = false) so paid events never
     * leak onlineLocation unless the caller explicitly authorizes it.
     * @param {{ canViewLocation?: boolean }} [options] - Serialization options.
     * @returns {Object} Plain object without internal properties.
     */
    toClient({ canViewLocation = false } = {}) {
        const obj = pojo(this);
        delete obj.__isDefault;
        delete obj.__isNull;
        if (this.isPaid && !canViewLocation) {
            obj.onlineLocation = "";
        }
        return obj;
    }
}

export { updateEvent, EventModel, eventKeyMap };
