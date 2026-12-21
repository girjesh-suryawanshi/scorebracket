package com.tournamentos.teams;

import com.tournamentos.audit.AuditService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.UUID;

@Service
public class TeamService {

    private final TeamRepository teamRepo;
    private final TeamMemberRepository memberRepo;
    private final PlayerService playerService;
    private final AuditService auditService;

    TeamService(
            TeamRepository teamRepo,
            TeamMemberRepository memberRepo,
            PlayerService playerService,
            AuditService auditService
    ) {
        this.teamRepo = teamRepo;
        this.memberRepo = memberRepo;
        this.playerService = playerService;
        this.auditService = auditService;
    }

    public record TeamSummaryDto(UUID id, String displayName, String partnershipStatus) {}

    @Transactional
    public TeamSummaryDto createDoublesPair(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            UUID captainPlayerId,
            UUID partnerPlayerId,
            boolean autoConfirmPartner,
            UUID actorUserId
    ) {
        if (captainPlayerId.equals(partnerPlayerId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Captain and doubles partner must be distinct players.");
        }
        var captain = playerService.getPlayer(orgId, captainPlayerId);
        var partner = playerService.getPlayer(orgId, partnerPlayerId);
        Instant now = Instant.now();
        String status = autoConfirmPartner ? "CONFIRMED" : "PENDING_PARTNER";

        TeamEntity team = teamRepo.save(new TeamEntity(
                UUID.randomUUID(),
                orgId,
                tournamentId,
                categoryId,
                captain.fullName() + " / " + partner.fullName(),
                status,
                autoConfirmPartner ? null : TokenHashUtil.generateOpaqueToken(16),
                now
        ));

        memberRepo.save(new TeamMemberEntity(UUID.randomUUID(), team.getId(), captainPlayerId, "CAPTAIN", now));
        memberRepo.save(new TeamMemberEntity(UUID.randomUUID(), team.getId(), partnerPlayerId, "PARTNER",
                autoConfirmPartner ? now : null));
        auditService.record(orgId, actorUserId, "DOUBLES_PAIR_CREATED", "TEAM", team.getId().toString(), null);
        return new TeamSummaryDto(team.getId(), team.getDisplayName(), team.getPartnershipStatus());
    }

    @Transactional
    public TeamSummaryDto confirmPartner(UUID orgId, UUID teamId, UUID actorUserId) {
        TeamEntity team = teamRepo.findByIdAndOrganizationId(teamId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found."));
        Instant now = Instant.now();
        team.markConfirmed(now);
        teamRepo.save(team);
        memberRepo.findByTeamIdAndRole(teamId, "PARTNER").ifPresent(m -> {
            m.confirm(now);
            memberRepo.save(m);
        });
        auditService.record(orgId, actorUserId, "DOUBLES_PARTNER_CONFIRMED", "TEAM", teamId.toString(), null);
        return new TeamSummaryDto(team.getId(), team.getDisplayName(), team.getPartnershipStatus());
    }

    @Transactional(readOnly = true)
    public TeamSummaryDto getSummary(UUID orgId, UUID teamId) {
        TeamEntity team = teamRepo.findByIdAndOrganizationId(teamId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found."));
        return new TeamSummaryDto(team.getId(), team.getDisplayName(), team.getPartnershipStatus());
    }
}
