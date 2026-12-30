-- USER ACCOUNT : START
create table if not exists user_account
(
    id           bigserial,
    username     varchar(1024)                       not null,
    salt         varchar(1024)                       not null,
    password     varchar(1024)                       not null,
    created_at   timestamp default CURRENT_TIMESTAMP not null,
    is_active    boolean   default true              not null,
    is_deleted   boolean   default false             not null,
    deleted_at   timestamp,
    is_blocked   boolean   default false             not null,
    is_forgotten boolean   default false             not null,
    modified_at  timestamp default CURRENT_TIMESTAMP not null
);

alter table user_account
    owner to current_user;

create unique index if not exists user_account_username_uindex
    on user_account (username);

alter table user_account
    add constraint user_account_pk_2
        primary key (id);

alter table user_account
    add constraint user_account_pk
        unique (username);

create index if not exists user_account_is_deleted_index
    on user_account (is_deleted);

create index if not exists user_account_deleted_at_index
    on user_account (deleted_at);

create index if not exists user_account_is_deleted_deleted_at_index
    on user_account (is_deleted, deleted_at);
-- USER ACCOUNT : END

-- KEY VALUE STORE : START
create table if not exists kv_store
(
    id         bigserial,
    k          varchar(1024)                       not null,
    v          varchar(1024)                       not null,
    created_at timestamp default CURRENT_TIMESTAMP not null
);

alter table kv_store
    owner to current_user;

create unique index if not exists kv_store_k_uindex
    on kv_store (k);

alter table kv_store
    add constraint kv_store_pk
        primary key (k);


-- USER PROFILE : START
create table if not exists user_profile
(
    id           bigserial,
    user_id      bigint                              not null,
    profile_name varchar(128),
    display_name varchar(128)                        not null,
    phone_number varchar(128),
    email        varchar(128),
    address      varchar(512),
    website_url  varchar(128),
    created_at   timestamp default CURRENT_TIMESTAMP not null,
    modified_at  timestamp default CURRENT_TIMESTAMP not null,
    is_deleted   boolean   default false             not null,
    deleted_at   timestamp
);

comment on column user_profile.id is 'user profile id';

comment on column user_profile.user_id is 'user account id';

comment on column user_profile.profile_name is 'user''s profile''s name';

comment on column user_profile.display_name is 'user''s public display name';

alter table user_profile
    owner to current_user;

alter table user_profile
    add constraint user_profile_pk
        unique (id);

alter table user_profile
    add constraint user_profile_user_account_id_fk
        foreign key (user_id) references user_account;

create index if not exists user_profile_is_deleted_index
    on user_profile (is_deleted);

create index if not exists user_profile_deleted_at_index
    on user_profile (deleted_at);

create index if not exists user_profile_is_deleted_deleted_at_index
    on user_profile (is_deleted, deleted_at);
-- USER PROFILE : END

-- EVENT : START
create table if not exists event
(
    id                         bigserial,

    -- Orgnisers
    organiser_id               bigint                              not null,
    organisers                  text,

    -- Event fields
    title                      varchar(1024)                       not null,
    description                text,
    online_location            varchar(1024),

    -- Timing
    start_at                   timestamp                           not null,
    end_at                     timestamp                           not null,

    -- Payment
    is_paid                    boolean   default false             not null,
    price_minor                integer   default 0                 not null,
    currency                   varchar(3) default 'usd'            not null,
    stripe_product_id          varchar(128),
    stripe_price_id            varchar(128),

    -- Broadcast
    is_broadcast               boolean   default false             not null,
    broadcast_type             varchar(64),

    -- Tags and Categories
    tags                       text,
    categories                 text,

    -- Visibility and Interaction
    is_interactive             boolean   default true              not null,
    is_anonymous               boolean   default false             not null,

    -- Engagement
    interested                 text,

    -- Attachments
    attached_documents         text,

    -- other
    group_id                   bigint default null,
    created_at                 timestamp default    CURRENT_TIMESTAMP   not null,
    modified_at                timestamp default    CURRENT_TIMESTAMP   not null,
    is_deleted                 boolean   default    false               not null,
    deleted_at                 timestamp,
    is_hidden                  boolean   default    false               not null,
    is_archived                boolean   default    false               not null
);

comment on table event is 'Events created by user profiles';
comment on column event.id is 'Primary key for events table';
comment on column event.organiser_id is 'FK: profile_id who created the event';
comment on column event.organisers is 'FK: profile who created the event';
comment on column event.title is 'Title of the event or meeting';
comment on column event.description is 'Description of the event';
comment on column event.online_location is 'Meeting URL or Meeting ID';
comment on column event.start_at is 'Event start timestamp';
comment on column event.end_at is 'Event end time';
comment on column event.is_paid is 'Whether the event requires payment';
comment on column event.price_minor is 'Event price in smallest currency unit (0 for free events)';
comment on column event.currency is 'Lowercase ISO-4217 currency code';
comment on column event.stripe_product_id is 'Optional Stripe product ID';
comment on column event.stripe_price_id is 'Optional Stripe price ID';
comment on column event.is_broadcast is 'Whether the event is a broadcast (YT Live, Twitch, prerecorded)';
comment on column event.broadcast_type is 'Type of broadcast: youtube, twitch, prerecorded';
comment on column event.tags is 'hashtag for event';
comment on column event.categories is 'categories for event';
comment on column event.is_interactive is 'Will organiser interact with attendees?';
comment on column event.is_anonymous is 'Whether attendees can join anonymously';
comment on column event.interested is 'interested users';
comment on column event.attached_documents is 'attach document link';
comment on column event.group_id is 'Reserved for groups feature';
comment on column event.created_at is 'Record creation timestamp';
comment on column event.modified_at is 'Record update timestamp';
comment on column event.is_deleted is 'delete flag';
comment on column event.deleted_at is 'soft delete timestamp - scheduled for hard delete after 90 days';
comment on column event.is_hidden is 'whether event is hidden from public listing';
comment on column event.is_archived is 'whether event is archived';

alter table event
    owner to current_user;

-- Primary Key
alter table event
    add constraint event_pk
        primary key (id);

-- Foreign Keys
alter table event
    add constraint event_end_after_start_check
        check (end_at > start_at);

alter table event
    add constraint event_broadcast_type_check
        check (broadcast_type IS NULL OR broadcast_type IN ('youtube', 'twitch', 'prerecorded'));

alter table event
    add constraint event_price_minor_check
        check (price_minor >= 0);

alter table event
    add constraint event_currency_check
        check (currency ~ '^[a-z]{3}$');

-- NOTE: schema.sql targets fresh database initialization. When upgrading an
-- existing DB that already contains is_paid = true rows with price_minor = 0,
-- backfill valid prices (or set is_paid = false for legacy unpaid listings)
-- before adding event_paid_price_check:
--   UPDATE event SET is_paid = false WHERE is_paid = true AND price_minor = 0;
alter table event
    add constraint event_paid_price_check
        check ((is_paid AND price_minor > 0) OR (NOT is_paid AND price_minor = 0));
-- Indexes
create index if not exists event_start_at_index
    on event (start_at);

create index if not exists event_organiser_id_index
    on event (organiser_id);

create index if not exists event_is_hidden_index
    on event (is_hidden);

create index if not exists event_is_archived_index
    on event (is_archived);

create index if not exists event_created_at_desc_index
    on event (created_at desc);

create index if not exists event_is_deleted_index
    on event (is_deleted);

create index if not exists event_deleted_at_index
    on event (deleted_at);

create index if not exists event_is_deleted_deleted_at_index
    on event (is_deleted, deleted_at);
-- EVENT : END


-- GROUP : START
create table if not exists "group"
(
    id                         bigserial,
    user_profile_id            bigint                              not null,
    group_name                 varchar(256)                        not null,
    description                text,
    is_public                  boolean   default true              not null,
    members                    text,
    tags                       text,
    categories                 text,
    created_at                 timestamp default CURRENT_TIMESTAMP not null,
    modified_at                timestamp default CURRENT_TIMESTAMP not null,
    is_deleted                 boolean   default false             not null,
    deleted_at                 timestamp,
    is_hidden                  boolean   default false             not null,
    is_archived                boolean   default false             not null
);

comment on table "group" is 'Groups created by user profiles';
comment on column "group".id is 'Primary key for groups table';
comment on column "group".user_profile_id is 'FK: profile_id who created the group';
comment on column "group".group_name is 'Name of the group';
comment on column "group".description is 'Description of the group';
comment on column "group".is_public is 'Whether the group is publicly searchable';
comment on column "group".members is 'JSON array of member user_profile_ids';
comment on column "group".tags is 'Tags for the group';
comment on column "group".categories is 'Categories for the group';
comment on column "group".created_at is 'Record creation timestamp';
comment on column "group".modified_at is 'Record update timestamp';
comment on column "group".is_deleted is 'Soft delete flag';
comment on column "group".deleted_at is 'Soft delete timestamp - scheduled for hard delete after 90 days';
comment on column "group".is_hidden is 'Whether group is hidden from public listing';
comment on column "group".is_archived is 'Whether group is archived';

alter table "group"
    owner to current_user;

-- Primary Key
alter table "group"
    add constraint group_pk
        primary key (id);

-- Foreign Keys
alter table "group"
    add constraint group_user_profile_id_fk
        foreign key (user_profile_id) references user_profile(id);

-- Indexes
create index if not exists group_user_profile_id_index
    on "group" (user_profile_id);

create index if not exists group_group_name_index
    on "group" (group_name);

create index if not exists group_is_public_index
    on "group" (is_public);

create index if not exists group_is_hidden_index
    on "group" (is_hidden);

create index if not exists group_is_archived_index
    on "group" (is_archived);

create index if not exists group_is_deleted_index
    on "group" (is_deleted);

create index if not exists group_created_at_desc_index
    on "group" (created_at desc);

create index if not exists group_deleted_at_index
    on "group" (deleted_at);

create index if not exists group_is_deleted_deleted_at_index
    on "group" (is_deleted, deleted_at);
-- GROUP : END


-- USER SETTINGS : START
create table if not exists user_settings
(
    id                  bigserial,
    user_profile_id     bigint                              not null,
    theme               varchar(64)   default 'gray'        not null,
    scheme              varchar(32)   default 'light'       not null,
    filter              varchar(32)   default 'default'     not null,
    font_size           varchar(32)   default 'medium'      not null,
    font_family         varchar(128)  default 'system-ui'   not null,
    font_contrast       varchar(32)   default 'normal'      not null,
    notifications       boolean       default true          not null,
    online_presence     boolean       default true          not null,
    sounds              boolean       default true          not null,
    created_at          timestamp     default CURRENT_TIMESTAMP not null,
    modified_at         timestamp     default CURRENT_TIMESTAMP not null
);

comment on table user_settings is 'User settings per profile';
comment on column user_settings.id is 'Primary key for user_settings table';
comment on column user_settings.user_profile_id is 'FK: user_profile.id';
comment on column user_settings.theme is 'Color theme/palette: gray, teal, pink';
comment on column user_settings.scheme is 'Color scheme: light, dark, high-contrast';
comment on column user_settings.filter is 'Color filter: default, natural, vivid, muted';
comment on column user_settings.font_size is 'Font size: small, medium, large, x-large';
comment on column user_settings.font_family is 'Font family';
comment on column user_settings.font_contrast is 'Font contrast: low, normal, high';
comment on column user_settings.notifications is 'Enable notifications';
comment on column user_settings.online_presence is 'Show online presence';
comment on column user_settings.sounds is 'Enable sounds';
comment on column user_settings.created_at is 'Record creation timestamp';
comment on column user_settings.modified_at is 'Record update timestamp';

alter table user_settings
    owner to current_user;

alter table user_settings
    add constraint user_settings_pk
        primary key (id);

alter table user_settings
    add constraint user_settings_user_profile_id_uindex
        unique (user_profile_id);

alter table user_settings
    add constraint user_settings_user_profile_id_fk
        foreign key (user_profile_id) references user_profile (id);

alter table user_settings
    add constraint user_settings_theme_check
        check (theme IN ('gray', 'teal', 'pink'));

alter table user_settings
    add constraint user_settings_scheme_check
        check (scheme IN ('light', 'dark', 'high-contrast'));

alter table user_settings
    add constraint user_settings_filter_check
        check (filter IN ('default', 'natural', 'vivid', 'muted'));

alter table user_settings
    add constraint user_settings_font_size_check
        check (font_size IN ('small', 'medium', 'large', 'x-large'));

alter table user_settings
    add constraint user_settings_font_contrast_check
        check (font_contrast IN ('low', 'normal', 'high'));

create index if not exists user_settings_user_profile_id_index
    on user_settings (user_profile_id);

-- USER SETTINGS : END


-- JWT TOKENS : START
create table if not exists jwt_tokens
(
    id                          bigserial,
    user_id                     bigint                              not null,
    access_token                varchar(1024)                       not null,
    refresh_token               varchar(1024)                       not null,
    access_token_expires_at     timestamp                           not null,
    refresh_token_expires_at    timestamp                           not null,
    is_revoked                  boolean   default false             not null,
    created_at                  timestamp default CURRENT_TIMESTAMP not null,
    modified_at                 timestamp default CURRENT_TIMESTAMP not null
);

comment on table jwt_tokens is 'JWT tokens for user authentication';
comment on column jwt_tokens.id is 'Primary key for jwt_tokens table';
comment on column jwt_tokens.user_id is 'FK: user_account.id';
comment on column jwt_tokens.access_token is 'JWT access token';
comment on column jwt_tokens.refresh_token is 'JWT refresh token';
comment on column jwt_tokens.access_token_expires_at is 'Access token expiration timestamp';
comment on column jwt_tokens.refresh_token_expires_at is 'Refresh token expiration timestamp';
comment on column jwt_tokens.is_revoked is 'Whether the token pair has been revoked';
comment on column jwt_tokens.created_at is 'Record creation timestamp';
comment on column jwt_tokens.modified_at is 'Record update timestamp';

alter table jwt_tokens
    owner to current_user;

alter table jwt_tokens
    add constraint jwt_tokens_pk
        primary key (id);

alter table jwt_tokens
    add constraint jwt_tokens_user_id_fk
        foreign key (user_id) references user_account(id);

create index if not exists jwt_tokens_user_id_index
    on jwt_tokens (user_id);

create index if not exists jwt_tokens_access_token_index
    on jwt_tokens (access_token);

create index if not exists jwt_tokens_refresh_token_index
    on jwt_tokens (refresh_token);

create index if not exists jwt_tokens_is_revoked_index
    on jwt_tokens (is_revoked);

-- JWT TOKENS : END


-- SEARCH QUERIES : START
create table if not exists search_queries
(
    id                  bigserial,
    user_id             bigint                              not null,
    search_term         varchar(1024)                       not null,
    search_types        text,
    results_count       integer   default 0                 not null,
    created_at          timestamp default CURRENT_TIMESTAMP not null
);

comment on table search_queries is 'Search queries performed by users';
comment on column search_queries.id is 'Primary key for search_queries table';
comment on column search_queries.user_id is 'FK: user_account.id';
comment on column search_queries.search_term is 'The search term used';
comment on column search_queries.search_types is 'Comma-separated list of types searched (users, events, groups)';
comment on column search_queries.results_count is 'Total number of results returned';
comment on column search_queries.created_at is 'Record creation timestamp';

alter table search_queries
    owner to current_user;

alter table search_queries
    add constraint search_queries_pk
        primary key (id);

alter table search_queries
    add constraint search_queries_user_id_fk
        foreign key (user_id) references user_account(id);

create index if not exists search_queries_user_id_index
    on search_queries (user_id);

create index if not exists search_queries_search_term_index
    on search_queries (search_term);

create index if not exists search_queries_created_at_index
    on search_queries (created_at desc);

-- SEARCH QUERIES : END


-- USER NOTIFICATIONS : START
create table if not exists user_notifications
(
    id                  bigserial,
    user_profile_id     bigint                              not null,
    type                varchar(64)                         not null,
    source              varchar(128),
    message             text                                not null,
    created_at          timestamp default CURRENT_TIMESTAMP not null,
    is_read             boolean   default false             not null,
    read_at             timestamp,
    is_deleted          boolean   default false             not null,
    deleted_at          timestamp
);

comment on table user_notifications is 'User notifications';
comment on column user_notifications.id is 'Primary key for user_notifications table';
comment on column user_notifications.user_profile_id is 'FK: user_profile.id';
comment on column user_notifications.type is 'Type of notification: comment, event_create, event_modify, event_delete, group_create, group_modify, group_delete, payment_succeeded, payment_failed, payment_refunded, message, system, other';
comment on column user_notifications.source is 'Source ID (profile_id, event_id, group_id, etc.)';
comment on column user_notifications.message is 'Notification message text';
comment on column user_notifications.created_at is 'Record creation timestamp';
comment on column user_notifications.is_read is 'Whether the notification has been read';
comment on column user_notifications.read_at is 'Timestamp when notification was marked as read';
comment on column user_notifications.is_deleted is 'Soft delete flag';
comment on column user_notifications.deleted_at is 'Timestamp when notification was deleted';

alter table user_notifications
    owner to current_user;

alter table user_notifications
    add constraint user_notifications_pk
        primary key (id);

alter table user_notifications
    add constraint user_notifications_user_profile_id_fk
        foreign key (user_profile_id) references user_profile(id);

alter table user_notifications
    add constraint user_notifications_type_check
        check (type IN ('comment', 'event_create', 'event_modify', 'event_delete', 'group_create', 'group_modify', 'group_delete', 'payment_succeeded', 'payment_failed', 'payment_refunded', 'message', 'system', 'other'));

create index if not exists user_notifications_user_profile_id_index
    on user_notifications (user_profile_id);

create index if not exists user_notifications_is_read_index
    on user_notifications (is_read);

create index if not exists user_notifications_is_deleted_index
    on user_notifications (is_deleted);

create index if not exists user_notifications_created_at_desc_index
    on user_notifications (created_at desc);

-- USER NOTIFICATIONS : END


-- PENDING DELETIONS : START
create table if not exists pending_deletions
(
    id                      bigserial,
    entity_type             varchar(64)                         not null,
    entity_id               bigint                              not null,
    user_profile_id         bigint                              not null,
    scheduled_deletion_at   timestamp                           not null,
    created_at              timestamp default CURRENT_TIMESTAMP not null,
    is_processed            boolean   default false             not null,
    processed_at            timestamp
);

comment on table pending_deletions is 'Track items pending hard deletion after soft delete';
comment on column pending_deletions.id is 'Primary key for pending_deletions table';
comment on column pending_deletions.entity_type is 'Type of entity: event, group, user_account, user_profile';
comment on column pending_deletions.entity_id is 'ID of the entity to be deleted';
comment on column pending_deletions.user_profile_id is 'User profile ID who initiated the deletion';
comment on column pending_deletions.scheduled_deletion_at is 'When the hard delete should occur (90 days from soft delete)';
comment on column pending_deletions.created_at is 'Record creation timestamp';
comment on column pending_deletions.is_processed is 'Whether the hard delete has been processed';
comment on column pending_deletions.processed_at is 'When the hard delete was processed';

alter table pending_deletions
    owner to current_user;

alter table pending_deletions
    add constraint pending_deletions_pk
        primary key (id);

alter table pending_deletions
    add constraint pending_deletions_entity_type_check
        check (entity_type IN ('event', 'group', 'user_account', 'user_profile'));

alter table pending_deletions
    add constraint pending_deletions_user_profile_id_fk
        foreign key (user_profile_id) references user_profile(id);

create index if not exists pending_deletions_entity_type_id_index
    on pending_deletions (entity_type, entity_id);

create index if not exists pending_deletions_scheduled_deletion_at_index
    on pending_deletions (scheduled_deletion_at);

create index if not exists pending_deletions_is_processed_index
    on pending_deletions (is_processed);

create index if not exists pending_deletions_user_profile_id_index
    on pending_deletions (user_profile_id);

-- PENDING DELETIONS : END


-- USER OAUTH CONNECTIONS : START
create table if not exists user_oauth_connections
(
    id           bigserial,
    user_id      bigint                              not null,
    provider     varchar(64)                         not null, -- 'google', 'microsoft', 'apple', 'facebook'
    provider_id  varchar(1024)                       not null,
    email        varchar(256),
    profile_data text,                                         -- store raw profile as JSON string
    created_at   timestamp default CURRENT_TIMESTAMP not null,
    modified_at  timestamp default CURRENT_TIMESTAMP not null
);

alter table user_oauth_connections
    owner to current_user;

alter table user_oauth_connections
    add constraint user_oauth_connections_pk
        primary key (id);

alter table user_oauth_connections
    add constraint user_oauth_connections_user_id_fk
        foreign key (user_id) references user_account (id) on delete cascade;

alter table user_oauth_connections
    add constraint user_oauth_connections_provider_provider_id_key
        unique (provider, provider_id);

create index if not exists user_oauth_connections_user_id_index
    on user_oauth_connections (user_id);
-- USER OAUTH CONNECTIONS : END

-- STRIPE CUSTOMERS : START
create table if not exists stripe_customers
(
    user_id            bigint                              not null,
    stripe_customer_id varchar(128)                        not null,
    created_at         timestamp default CURRENT_TIMESTAMP not null
);

comment on table stripe_customers is 'Maps user_account.id to Stripe customer IDs';
comment on column stripe_customers.user_id is 'FK: user_account.id';
comment on column stripe_customers.stripe_customer_id is 'Unique Stripe customer ID';

alter table stripe_customers
    owner to current_user;

alter table stripe_customers
    add constraint stripe_customers_pk
        primary key (user_id);

alter table stripe_customers
    add constraint stripe_customers_stripe_id_key
        unique (stripe_customer_id);

alter table stripe_customers
    add constraint stripe_customers_user_id_fk
        foreign key (user_id) references user_account (id) on delete cascade;
-- STRIPE CUSTOMERS : END

-- PAYMENTS : START
create table if not exists payments
(
    id                                 bigserial,
    user_profile_id                    bigint,
    event_id                           bigint,
    client_reference_id                uuid                                not null,
    stripe_checkout_session_id         varchar(256),
    stripe_checkout_session_expires_at timestamp,
    stripe_payment_intent_id           varchar(256),
    amount_minor                       integer                             not null,
    amount_refunded_minor              integer   default 0                 not null,
    currency                           varchar(3)                          not null,
    status                             varchar(32)                         not null,
    created_at                         timestamp default CURRENT_TIMESTAMP not null,
    modified_at                        timestamp default CURRENT_TIMESTAMP not null
);

comment on table payments is 'One-time Stripe Checkout payments for paid events';
comment on column payments.user_profile_id is 'FK: user_profile.id';
comment on column payments.event_id is 'FK: event.id';
comment on column payments.client_reference_id is 'Stable UUID idempotency and webhook correlation key';
comment on column payments.amount_minor is 'Immutable snapshot amount in smallest currency unit';
comment on column payments.amount_refunded_minor is 'Monotonic cumulative refunded amount in smallest currency unit';

alter table payments
    owner to current_user;

alter table payments
    add constraint payments_pk
        primary key (id);

alter table payments
    add constraint payments_client_reference_id_key
        unique (client_reference_id);

alter table payments
    add constraint payments_stripe_checkout_session_id_key
        unique (stripe_checkout_session_id);

-- Retention policy: preserve financial payment records after 90-day hard
-- deletion of a user_profile or event by nulling the FK (anonymized record).
alter table payments
    add constraint payments_user_profile_id_fk
        foreign key (user_profile_id) references user_profile (id) on delete set null;

alter table payments
    add constraint payments_event_id_fk
        foreign key (event_id) references event (id) on delete set null;

alter table payments
    add constraint payments_amount_minor_check
        check (amount_minor > 0);

alter table payments
    add constraint payments_amount_refunded_check
        check (amount_refunded_minor >= 0 AND amount_refunded_minor <= amount_minor);

alter table payments
    add constraint payments_currency_check
        check (currency ~ '^[a-z]{3}$');

alter table payments
    add constraint payments_status_check
        check (status IN ('pending', 'succeeded', 'failed', 'expired', 'refunded'));

create index if not exists payments_user_profile_created_at_index
    on payments (user_profile_id, created_at desc);

create index if not exists payments_event_user_status_index
    on payments (event_id, user_profile_id, status);

create unique index if not exists payments_succeeded_unique_index
    on payments (event_id, user_profile_id)
    where status = 'succeeded' AND event_id IS NOT NULL AND user_profile_id IS NOT NULL;
-- PAYMENTS : END

-- STRIPE WEBHOOK EVENTS : START
create table if not exists stripe_webhook_events
(
    event_id     varchar(256)                        not null,
    type         varchar(128)                        not null,
    processed_at timestamp default CURRENT_TIMESTAMP not null
);

comment on table stripe_webhook_events is 'Committed Stripe webhook event IDs for idempotency';

alter table stripe_webhook_events
    owner to current_user;

alter table stripe_webhook_events
    add constraint stripe_webhook_events_pk
        primary key (event_id);
-- STRIPE WEBHOOK EVENTS : END

-- SEED DATA : START

-- 1. Insert User Account
INSERT INTO user_account (username, salt, password, created_at)
VALUES 
('user0', '$2b$12$Wgvs800D/nh.eZfTZzJvF.', '$2b$12$Wgvs800D/nh.eZfTZzJvF./tThk6FRyUrV4pCWaRqentxG72PhwKy', CURRENT_TIMESTAMP),
('user9', '$2b$12$My2xS1e.S9ZkoP1Od4m24.', '$2b$12$My2xS1e.S9ZkoP1Od4m24.I4xBjc6X2InEBVDG4fX3oE4JuFuZ.HO', CURRENT_TIMESTAMP)
ON CONFLICT (username) DO NOTHING;

-- 2. Insert User Profile
INSERT INTO user_profile (user_id, display_name, profile_name, email, created_at)
VALUES 
(
    (
        SELECT id FROM user_account
        WHERE username = 'user0'
    ),
    'User 0',
    'user0',
    'user0@meet.online',
    CURRENT_TIMESTAMP
),
(
    (
        SELECT id FROM user_account
        WHERE username = 'user9'
    ),
    'User 9',
    'user9',
    'user9@meet.online',
    CURRENT_TIMESTAMP
)
ON CONFLICT DO NOTHING;

-- 3. Insert Groups
INSERT INTO "group" (user_profile_id, group_name, description, is_public, created_at)
VALUES
(
    (
        SELECT id FROM user_profile
        WHERE display_name = 'User 0'
        ORDER BY id
        LIMIT 1
    ),
    'Hiking Enthusiasts',
    'A group for people who love hiking.',
    true,
    CURRENT_TIMESTAMP
),
(
    (
        SELECT id FROM user_profile
        WHERE display_name = 'User 9'
        ORDER BY id
        LIMIT 1
    ),
    'Tech Talk',
    'Discussing latest tech trends.',
    true,
    CURRENT_TIMESTAMP
);

-- 4. Insert Events
INSERT INTO event (organiser_id, title, description, start_at, end_at, is_paid, is_broadcast, created_at)
VALUES
(
    (
        SELECT id FROM user_profile
        WHERE display_name = 'User 0'
        ORDER BY id
        LIMIT 1
    ),
    'Morning Hike',
    'Easy hike for beginners.',
    CURRENT_TIMESTAMP + interval '1 day',
    CURRENT_TIMESTAMP + interval '1 day 2 hours',
    false,
    false,
    CURRENT_TIMESTAMP
),
(
    (
        SELECT id FROM user_profile
        WHERE display_name = 'User 9'
        ORDER BY id
        LIMIT 1
    ),
    'Tech Keynote',
    'Live stream of tech event.',
    CURRENT_TIMESTAMP + interval '5 days',
    CURRENT_TIMESTAMP + interval '5 days 1 hour',
    false,
    true,
    CURRENT_TIMESTAMP
);

-- SEED DATA : END
