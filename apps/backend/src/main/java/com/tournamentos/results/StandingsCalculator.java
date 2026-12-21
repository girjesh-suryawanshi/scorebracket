package com.tournamentos.results;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Computes official badminton round-robin / group tie-breakers
 * (Matches Won -> Head-to-Head -> Game Difference -> Point Difference -> Points Scored)
 * and Knockout podium rankings.
 */
public final class StandingsCalculator {

    public record MatchStatInput(
            UUID slot1RegId,
            String slot1Name,
            UUID slot2RegId,
            String slot2Name,
            UUID winnerRegId,
            int slot1Games,
            int slot2Games,
            int slot1Points,
            int slot2Points,
            int roundNumber,
            int maxRound,
            boolean bye
    ) {}

    public record RankedStanding(
            UUID registrationId,
            String participantName,
            int rankPosition,
            String awardLabel,
            int matchesPlayed,
            int matchesWon,
            int matchesLost,
            int gamesWon,
            int gamesLost,
            int pointsFor,
            int pointsAgainst
    ) {}

    private static final class MutableAcc {
        final UUID regId;
        String name;
        int played, won, lost, gw, gl, pf, pa;
        int highestRoundWon = 0;
        int highestRoundReached = 0;

        MutableAcc(UUID regId, String name) {
            this.regId = regId;
            this.name = name;
        }

        int gameDiff() { return gw - gl; }
        int pointDiff() { return pf - pa; }
    }

    private StandingsCalculator() {}

    public static List<RankedStanding> compute(String drawFormat, List<MatchStatInput> matches, Map<UUID, String> allApprovedEntrants) {
        Map<UUID, MutableAcc> accMap = new HashMap<>();
        allApprovedEntrants.forEach((id, name) -> accMap.put(id, new MutableAcc(id, name)));
        Map<String, UUID> headToHead = new HashMap<>();

        for (MatchStatInput m : matches) {
            if (m.bye()) continue;
            if (m.slot1RegId() != null) {
                MutableAcc a1 = accMap.computeIfAbsent(m.slot1RegId(), id -> new MutableAcc(id, m.slot1Name()));
                a1.highestRoundReached = Math.max(a1.highestRoundReached, m.roundNumber());
            }
            if (m.slot2RegId() != null) {
                MutableAcc a2 = accMap.computeIfAbsent(m.slot2RegId(), id -> new MutableAcc(id, m.slot2Name()));
                a2.highestRoundReached = Math.max(a2.highestRoundReached, m.roundNumber());
            }
            if (m.winnerRegId() == null || m.slot1RegId() == null || m.slot2RegId() == null) continue;

            MutableAcc a1 = accMap.get(m.slot1RegId());
            MutableAcc a2 = accMap.get(m.slot2RegId());
            a1.played++;
            a2.played++;
            a1.gw += m.slot1Games();
            a1.gl += m.slot2Games();
            a2.gw += m.slot2Games();
            a2.gl += m.slot1Games();
            a1.pf += m.slot1Points();
            a1.pa += m.slot2Points();
            a2.pf += m.slot2Points();
            a2.pa += m.slot1Points();

            if (m.winnerRegId().equals(m.slot1RegId())) {
                a1.won++;
                a2.lost++;
                a1.highestRoundWon = Math.max(a1.highestRoundWon, m.roundNumber());
            } else {
                a2.won++;
                a1.lost++;
                a2.highestRoundWon = Math.max(a2.highestRoundWon, m.roundNumber());
            }
            headToHead.put(pairKey(m.slot1RegId(), m.slot2RegId()), m.winnerRegId());
        }

        List<MutableAcc> list = new ArrayList<>(accMap.values());
        boolean isKnockout = "KNOCKOUT".equalsIgnoreCase(drawFormat);
        int maxRound = matches.stream().mapToInt(MatchStatInput::maxRound).max().orElse(1);

        if (isKnockout) {
            list.sort(Comparator
                    .comparingInt((MutableAcc a) -> a.highestRoundWon).reversed()
                    .thenComparing(Comparator.comparingInt((MutableAcc a) -> a.highestRoundReached).reversed())
                    .thenComparing(Comparator.comparingInt(MutableAcc::gameDiff).reversed())
                    .thenComparing(Comparator.comparingInt(MutableAcc::pointDiff).reversed())
                    .thenComparing(a -> a.name));
        } else {
            // Round robin BWF tiebreaks (strict weak ordering):
            // 2-way tie on matchesWon -> head-to-head; 3+-way tie -> gameDiff -> pointDiff -> pointsFor -> H2H -> name
            Map<Integer, Long> winTierCounts = list.stream()
                    .collect(java.util.stream.Collectors.groupingBy(a -> a.won, java.util.stream.Collectors.counting()));
            list.sort((a, b) -> {
                int c = Integer.compare(b.won, a.won);
                if (c != 0) return c;
                if (winTierCounts.getOrDefault(a.won, 0L) == 2L) {
                    UUID h2h = headToHead.get(pairKey(a.regId, b.regId));
                    if (h2h != null) {
                        return h2h.equals(a.regId) ? -1 : 1;
                    }
                }
                c = Integer.compare(b.gameDiff(), a.gameDiff());
                if (c != 0) return c;
                c = Integer.compare(b.pointDiff(), a.pointDiff());
                if (c != 0) return c;
                c = Integer.compare(b.pf, a.pf);
                if (c != 0) return c;
                UUID h2h = headToHead.get(pairKey(a.regId, b.regId));
                if (h2h != null) {
                    return h2h.equals(a.regId) ? -1 : 1;
                }
                return a.name.compareToIgnoreCase(b.name);
            });
        }

        List<RankedStanding> result = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            MutableAcc a = list.get(i);
            int rank = i + 1;
            String label = switch (rank) {
                case 1 -> "Champion";
                case 2 -> "Runner-Up";
                case 3 -> (isKnockout && maxRound >= 2) ? "Semi-Finalist" : "Third Place";
                default -> rank <= 4 && isKnockout ? "Semi-Finalist" : "Participant";
            };
            result.add(new RankedStanding(
                    a.regId, a.name, rank, label,
                    a.played, a.won, a.lost, a.gw, a.gl, a.pf, a.pa
            ));
        }
        return result;
    }

    private static String pairKey(UUID a, UUID b) {
        return a.compareTo(b) < 0 ? a + "|" + b : b + "|" + a;
    }
}
