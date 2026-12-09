BEGIN;

CREATE TABLE IF NOT EXISTS resource_current (
    resource_id UUID PRIMARY KEY,
    resource_type TEXT NOT NULL,
    patient_id UUID,
    version BIGINT NOT NULL CHECK (version > 0),
    payload JSONB NOT NULL,
    local_committed_at TIMESTAMPTZ NOT NULL,
    originating_event_id UUID NOT NULL,
    UNIQUE (resource_id, version)
);

CREATE TABLE IF NOT EXISTS resource_history (
    resource_id UUID NOT NULL,
    version BIGINT NOT NULL CHECK (version > 0),
    event_id UUID NOT NULL,
    payload JSONB NOT NULL,
    local_committed_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (resource_id, version)
);

CREATE TABLE IF NOT EXISTS clinical_event (
    event_id UUID PRIMARY KEY,
    aggregate_type TEXT NOT NULL,
    patient_id UUID,
    encounter_id UUID,
    resource_id UUID,
    previous_version BIGINT,
    resulting_version BIGINT,
    event_type TEXT NOT NULL,
    actor_id UUID NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    local_committed_at TIMESTAMPTZ NOT NULL,
    payload JSONB NOT NULL,
    idempotency_key TEXT NOT NULL,
    UNIQUE (idempotency_key)
);

CREATE TABLE IF NOT EXISTS audit_event (
    audit_event_id UUID PRIMARY KEY,
    audit_sequence BIGSERIAL NOT NULL,
    node_id TEXT NOT NULL,
    actor_id UUID,
    role TEXT,
    privilege_snapshot JSONB,
    action TEXT NOT NULL,
    resource_scope TEXT,
    patient_id UUID,
    purpose TEXT,
    outcome TEXT NOT NULL,
    denial_reason TEXT,
    session_id TEXT,
    context_epoch UUID,
    emergency_access_id UUID,
    occurred_at TIMESTAMPTZ NOT NULL,
    policy_version TEXT NOT NULL,
    previous_hash TEXT,
    event_hash TEXT NOT NULL,
    checkpoint_id UUID,
    UNIQUE (audit_sequence)
);

CREATE TABLE IF NOT EXISTS local_user (
    user_id UUID PRIMARY KEY,
    credential_verifier TEXT NOT NULL,
    account_status TEXT NOT NULL,
    role_assignments JSONB NOT NULL,
    facility_scopes JSONB NOT NULL,
    clinical_privileges JSONB NOT NULL,
    policy_version TEXT NOT NULL,
    approval_provenance JSONB,
    last_revocation_sync_at TIMESTAMPTZ,
    context_invalidation_version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS outbox (
    outbox_id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES clinical_event(event_id),
    destination TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    payload_hash_algorithm TEXT NOT NULL,
    status TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    delivered_at TIMESTAMPTZ
);

CREATE OR REPLACE FUNCTION reject_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'immutable record cannot be updated or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER resource_history_immutable
BEFORE UPDATE OR DELETE ON resource_history
FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TRIGGER clinical_event_immutable
BEFORE UPDATE OR DELETE ON clinical_event
FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TRIGGER audit_event_immutable
BEFORE UPDATE OR DELETE ON audit_event
FOR EACH ROW EXECUTE FUNCTION reject_mutation();

COMMIT;
