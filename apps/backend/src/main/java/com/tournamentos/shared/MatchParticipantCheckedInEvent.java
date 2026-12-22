package com.tournamentos.shared;

import java.util.UUID;

/**
 * Published synchronously when a player checks into a specific scheduled match via QR or desk.
 */
public record MatchParticipantCheckedInEvent(
        UUID organizationId,
        UUID tournamentId,
        UUID matchId,
        UUID registrationId,
        UUID actorUserId
) {}
