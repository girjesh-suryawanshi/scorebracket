package com.tournamentos.draws;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface CompetitionStageRepository extends JpaRepository<CompetitionStageEntity, UUID> {
    void deleteByCategoryId(UUID categoryId);
}

interface CompetitionGroupRepository extends JpaRepository<CompetitionGroupEntity, UUID> {
    List<CompetitionGroupEntity> findByCategoryIdOrderByGroupCodeAsc(UUID categoryId);

    void deleteByCategoryId(UUID categoryId);
}

interface GroupMembershipRepository extends JpaRepository<GroupMembershipEntity, UUID> {
    List<GroupMembershipEntity> findByGroupIdOrderByPositionOrderAsc(UUID groupId);

    void deleteByGroupId(UUID groupId);
}

interface DrawRepository extends JpaRepository<DrawEntity, UUID> {
    Optional<DrawEntity> findByCategoryIdAndOrganizationId(UUID categoryId, UUID organizationId);
}

interface DrawVersionRepository extends JpaRepository<DrawVersionEntity, UUID> {
    Optional<DrawVersionEntity> findById(UUID id);

    long countByDrawId(UUID drawId);
}

interface DrawRevisionRepository extends JpaRepository<DrawRevisionEntity, UUID> {
    List<DrawRevisionEntity> findByDrawIdOrderByRevisionNumberDesc(UUID drawId);

    long countByDrawId(UUID drawId);
}

interface MatchRepository extends JpaRepository<MatchEntity, UUID> {
    List<MatchEntity> findByDrawVersionIdOrderByRoundNumberAscMatchOrderAsc(UUID drawVersionId);

    List<MatchEntity> findByGroupIdOrderByRoundNumberAscMatchOrderAsc(UUID groupId);

    Optional<MatchEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    boolean existsByCategoryIdAndStatusIn(UUID categoryId, List<String> statuses);

    void deleteByCategoryId(UUID categoryId);
}

interface MatchParticipantRepository extends JpaRepository<MatchParticipantEntity, UUID> {
    List<MatchParticipantEntity> findByMatchIdOrderBySlotNumberAsc(UUID matchId);

    Optional<MatchParticipantEntity> findByMatchIdAndSlotNumber(UUID matchId, int slotNumber);
}

interface MatchDependencyRepository extends JpaRepository<MatchDependencyEntity, UUID> {
    Optional<MatchDependencyEntity> findBySourceMatchIdAndOutcomeType(UUID sourceMatchId, String outcomeType);
}
