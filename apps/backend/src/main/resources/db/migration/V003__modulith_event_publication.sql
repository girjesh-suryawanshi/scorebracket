-- V003: Spring Modulith JPA event publication table required by ddl-auto=validate
CREATE TABLE event_publication (
    id               UUID PRIMARY KEY,
    completion_date  TIMESTAMPTZ,
    event_type       VARCHAR(512) NOT NULL,
    listener_id      VARCHAR(512) NOT NULL,
    publication_date TIMESTAMPTZ NOT NULL,
    serialized_event TEXT NOT NULL
);

CREATE INDEX idx_event_publication_serialized ON event_publication (serialized_event);
CREATE INDEX idx_event_publication_incomplete ON event_publication (completion_date) WHERE completion_date IS NULL;
