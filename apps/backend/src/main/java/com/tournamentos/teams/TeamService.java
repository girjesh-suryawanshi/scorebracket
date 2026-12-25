package com.tournamentos.teams;

import com.tournamentos.audit.AuditService;
import com.tournamentos.players.PlayerService;
import com.tournamentos.shared.TokenHashUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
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

    public record TeamSummaryDto(
            UUID id,
            String displayName,
            String customTeamName,
            String partnershipStatus,
            UUID captainPlayerId,
            UUID partnerPlayerId
    ) {
        public TeamSummaryDto(UUID id, String displayName, String partnershipStatus) {
            this(id, displayName, null, partnershipStatus, null, null);
        }
    }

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
        return createDoublesPair(
                orgId, tournamentId, categoryId,
                captainPlayerId, partnerPlayerId, null, autoConfirmPartner, actorUserId
        );
    }

    @Transactional
    public TeamSummaryDto createDoublesPair(
            UUID orgId,
            UUID tournamentId,
            UUID categoryId,
            UUID captainPlayerId,
            UUID partnerPlayerId,
            String customTeamName,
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
        String normCustom = normalizeTeamName(customTeamName);
        String displayName = formatDisplayName(normCustom, captain.fullName(), partner.fullName());

        TeamEntity team = teamRepo.save(new TeamEntity(
                UUID.randomUUID(),
                orgId,
                tournamentId,
                categoryId,
                displayName,
                normCustom,
                status,
                autoConfirmPartner ? null : TokenHashUtil.generateOpaqueToken(16),
                now
        ));

        memberRepo.save(new TeamMemberEntity(UUID.randomUUID(), team.getId(), captainPlayerId, "CAPTAIN", now));
        memberRepo.save(new TeamMemberEntity(UUID.randomUUID(), team.getId(), partnerPlayerId, "PARTNER",
                autoConfirmPartner ? now : null));
        auditService.record(orgId, actorUserId, "DOUBLES_PAIR_CREATED", "TEAM", team.getId().toString(), null);
        return new TeamSummaryDto(team.getId(), team.getDisplayName(), team.getCustomTeamName(),
                team.getPartnershipStatus(), captainPlayerId, partnerPlayerId);
    }

    @Transactional
    public TeamSummaryDto updateDoublesPair(
            UUID orgId,
            UUID teamId,
            UUID captainPlayerId,
            UUID partnerPlayerId,
            String customTeamName,
            UUID actorUserId
    ) {
        if (captainPlayerId.equals(partnerPlayerId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Captain and doubles partner must be distinct players.");
        }
        TeamEntity team = teamRepo.findByIdAndOrganizationId(teamId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found."));
        var captain = playerService.getPlayer(orgId, captainPlayerId);
        var partner = playerService.getPlayer(orgId, partnerPlayerId);
        Instant now = Instant.now();
        String normCustom = normalizeTeamName(customTeamName);
        team.updateDisplayName(formatDisplayName(normCustom, captain.fullName(), partner.fullName()), normCustom, now);
        team.markConfirmed(now);
        teamRepo.save(team);

        memberRepo.findByTeamIdAndRole(teamId, "CAPTAIN").ifPresentOrElse(
                m -> { m.setPlayerId(captainPlayerId, now); memberRepo.save(m); },
                () -> memberRepo.save(new TeamMemberEntity(UUID.randomUUID(), teamId, captainPlayerId, "CAPTAIN", now))
        );
        memberRepo.findByTeamIdAndRole(teamId, "PARTNER").ifPresentOrElse(
                m -> { m.setPlayerId(partnerPlayerId, now); memberRepo.save(m); },
                () -> memberRepo.save(new TeamMemberEntity(UUID.randomUUID(), teamId, partnerPlayerId, "PARTNER", now))
        );
        auditService.record(orgId, actorUserId, "DOUBLES_TEAM_UPDATED", "TEAM", teamId.toString(), null);
        return new TeamSummaryDto(team.getId(), team.getDisplayName(), team.getCustomTeamName(),
                team.getPartnershipStatus(), captainPlayerId, partnerPlayerId);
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
        return toSummary(team);
    }

    @Transactional(readOnly = true)
    public TeamSummaryDto getSummary(UUID orgId, UUID teamId) {
        TeamEntity team = teamRepo.findByIdAndOrganizationId(teamId, orgId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found."));
        return toSummary(team);
    }

    private TeamSummaryDto toSummary(TeamEntity team) {
        List<TeamMemberEntity> members = memberRepo.findByTeamId(team.getId());
        UUID cap = members.stream().filter(m -> "CAPTAIN".equals(m.getRole())).map(TeamMemberEntity::getPlayerId).findFirst().orElse(null);
        UUID part = members.stream().filter(m -> "PARTNER".equals(m.getRole())).map(TeamMemberEntity::getPlayerId).findFirst().orElse(null);
        return new TeamSummaryDto(team.getId(), team.getDisplayName(), team.getCustomTeamName(),
                team.getPartnershipStatus(), cap, part);
    }

    private String normalizeTeamName(String raw) {
        if (raw == null) return null;
        String t = raw.trim().replaceAll("<[^>]*>", "");
        return t.isEmpty() ? null : (t.length() > 160 ? t.substring(0, 160) : t);
    }

    private String formatDisplayName(String customTeamName, String p1Name, String p2Name) {
        String pair = p1Name + " / " + p2Name;
        return customTeamName != null ? customTeamName + " (" + pair + ")" : pair;
    }
}
