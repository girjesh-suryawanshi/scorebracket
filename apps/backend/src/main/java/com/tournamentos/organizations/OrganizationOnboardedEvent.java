package com.tournamentos.organizations;

import java.util.UUID;

public record OrganizationOnboardedEvent(
        UUID organizationId,
        UUID actorUserId,
        String organizationName
) {
}
