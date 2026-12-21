package com.tournamentos.sports;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "sport_rule_sets")
class SportRuleSetEntity {

    @Id
    private UUID id;

    @Column(name = "sport_id", nullable = false)
    private UUID sportId;

    @Column(nullable = false, unique = true, length = 64)
    private String code;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false)
    private int version;

    @Column(name = "is_system", nullable = false)
    private boolean systemRule;

    @Column(name = "rules_json", nullable = false, columnDefinition = "TEXT")
    private String rulesJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected SportRuleSetEntity() {
    }

    UUID getId() { return id; }
    UUID getSportId() { return sportId; }
    String getCode() { return code; }
    String getName() { return name; }
    int getVersion() { return version; }
    boolean isSystemRule() { return systemRule; }
    String getRulesJson() { return rulesJson; }
}
