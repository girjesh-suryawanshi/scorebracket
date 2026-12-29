package com.tournamentos.draws;

import com.tournamentos.seeding.SeedingService;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.UUID;

/**
 * Pure deterministic placement algorithms for Badminton draws:
 * - BWF Mirrored Knockout with top-seed BYE protection (any N >= 2)
 * - Circle Method Round Robin (even & odd N)
 * - Snake-seeded Group partition for Group-to-Knockout
 */
final class BracketPlacementEngine {

    record BracketSlot(SeedingService.SeedingEntryDto entrant, boolean bye) {}

    record Pair<T>(T first, T second) {}

    private BracketPlacementEngine() {
    }

    static int nextPowerOfTwo(int n) {
        int b = 1;
        while (b < n) {
            b <<= 1;
        }
        return Math.max(2, b);
    }

    static List<Integer> mirroredSeedOrder(int bracketSize) {
        List<Integer> order = new ArrayList<>();
        order.add(1);
        while (order.size() < bracketSize) {
            int nextSum = order.size() * 2 + 1;
            List<Integer> next = new ArrayList<>(order.size() * 2);
            for (int i = 0; i < order.size(); i++) {
                int s = order.get(i);
                if (i % 2 == 0) {
                    next.add(s);
                    next.add(nextSum - s);
                } else {
                    next.add(nextSum - s);
                    next.add(s);
                }
            }
            order = next;
        }
        return order;
    }

    static List<BracketSlot> buildKnockoutSlots(List<SeedingService.SeedingEntryDto> entrants, long randomSeed) {
        return buildKnockoutSlots(entrants, randomSeed, Map.of(), "NONE");
    }

    static List<BracketSlot> buildKnockoutSlots(
            List<SeedingService.SeedingEntryDto> entrants,
            long randomSeed,
            Map<UUID, String> affiliations,
            String separationMode
    ) {
        int n = entrants.size();
        int bracketSize = nextPowerOfTwo(n);

        List<SeedingService.SeedingEntryDto> seeded = entrants.stream()
                .filter(e -> e.seedNumber() != null)
                .sorted(Comparator.comparingInt(SeedingService.SeedingEntryDto::seedNumber))
                .toList();
        List<SeedingService.SeedingEntryDto> unseeded = new ArrayList<>(entrants.stream()
                .filter(e -> e.seedNumber() == null)
                .sorted(Comparator.comparing(e -> e.registrationId().toString()))
                .toList());
        Collections.shuffle(unseeded, new Random(randomSeed));

        List<SeedingService.SeedingEntryDto> rankedEntrants = new ArrayList<>(n);
        rankedEntrants.addAll(seeded);
        rankedEntrants.addAll(unseeded);

        List<Integer> seedPositions = mirroredSeedOrder(bracketSize);
        List<BracketSlot> slots = new ArrayList<>(bracketSize);
        for (int rank1Based : seedPositions) {
            if (rank1Based <= n) {
                slots.add(new BracketSlot(rankedEntrants.get(rank1Based - 1), false));
            } else {
                slots.add(new BracketSlot(null, true));
            }
        }
        if (affiliations != null && !affiliations.isEmpty()
                && separationMode != null && !"NONE".equalsIgnoreCase(separationMode)) {
            applyAffiliationSeparation(slots, affiliations);
        }
        return slots;
    }

    static List<String> analyzeKnockoutSeparationWarnings(List<BracketSlot> slots, Map<UUID, String> affiliations) {
        if (affiliations == null || affiliations.isEmpty() || slots == null || slots.isEmpty()) {
            return List.of();
        }
        List<String> warnings = new ArrayList<>();
        int totalPairs = slots.size() / 2;
        Map<String, Integer> freq = new HashMap<>();
        for (BracketSlot s : slots) {
            String aff = affiliationOf(s, affiliations);
            if (aff != null) {
                freq.merge(aff, 1, Integer::sum);
            }
        }
        for (var e : freq.entrySet()) {
            if (e.getValue() > totalPairs) {
                warnings.add("Complete Round-1 separation is impossible for '" + e.getKey() + "' (" + e.getValue()
                        + " entrants across " + totalPairs + " Round-1 matches); balanced distribution applied.");
            }
        }
        for (int i = 0; i + 1 < slots.size(); i += 2) {
            String affA = affiliationOf(slots.get(i), affiliations);
            String affB = affiliationOf(slots.get(i + 1), affiliations);
            if (affA != null && affA.equals(affB)) {
                warnings.add("Round-1 match #" + ((i / 2) + 1) + " pairs two entrants with '" + affA + "'.");
            }
        }
        return warnings;
    }

    private static void applyAffiliationSeparation(List<BracketSlot> slots, Map<UUID, String> affiliations) {
        int len = slots.size();
        for (int pass = 0; pass < 3; pass++) {
            for (int pairStart = 0; pairStart < len; pairStart += 2) {
                BracketSlot a = slots.get(pairStart);
                BracketSlot b = slots.get(pairStart + 1);
                String affA = affiliationOf(a, affiliations);
                String affB = affiliationOf(b, affiliations);
                if (affA == null || !Objects.equals(affA, affB)) {
                    continue;
                }
                int swapSourceIdx = isUnseededEntrant(b) ? pairStart + 1 : (isUnseededEntrant(a) ? pairStart : -1);
                if (swapSourceIdx < 0) {
                    continue;
                }
                int partnerIdx = (swapSourceIdx == pairStart) ? pairStart + 1 : pairStart;
                String conflictAff = affiliationOf(slots.get(partnerIdx), affiliations);

                int bestTarget = -1;
                int halfBoundary = len / 2;
                boolean sourceInFirstHalf = swapSourceIdx < halfBoundary;
                for (int j = 0; j < len; j++) {
                    if (j == pairStart || j == pairStart + 1) continue;
                    BracketSlot cand = slots.get(j);
                    if (!isUnseededEntrant(cand)) continue;
                    String candAff = affiliationOf(cand, affiliations);
                    if (Objects.equals(candAff, conflictAff)) continue;
                    int candOpponentIdx = (j % 2 == 0) ? j + 1 : j - 1;
                    String oppAff = affiliationOf(slots.get(candOpponentIdx), affiliations);
                    if (Objects.equals(affA, oppAff)) continue;

                    bestTarget = j;
                    if ((j < halfBoundary) != sourceInFirstHalf) {
                        break; // prefer opposite half swap
                    }
                }
                if (bestTarget >= 0) {
                    BracketSlot tmp = slots.get(swapSourceIdx);
                    slots.set(swapSourceIdx, slots.get(bestTarget));
                    slots.set(bestTarget, tmp);
                }
            }
        }
    }

    private static boolean isUnseededEntrant(BracketSlot slot) {
        return !slot.bye() && slot.entrant() != null && slot.entrant().seedNumber() == null;
    }

    private static String affiliationOf(BracketSlot slot, Map<UUID, String> affiliations) {
        if (slot.bye() || slot.entrant() == null) return null;
        return affiliations.get(slot.entrant().registrationId());
    }

    static List<List<Pair<SeedingService.SeedingEntryDto>>> buildRoundRobinRounds(
            List<SeedingService.SeedingEntryDto> entrants,
            long randomSeed
    ) {
        List<SeedingService.SeedingEntryDto> list = new ArrayList<>(entrants);
        list.sort((a, b) -> {
            if (a.seedNumber() != null && b.seedNumber() != null) return Integer.compare(a.seedNumber(), b.seedNumber());
            if (a.seedNumber() != null) return -1;
            if (b.seedNumber() != null) return 1;
            return a.registrationId().compareTo(b.registrationId());
        });
        // Preserve seeded front, deterministic shuffle unseeded
        int firstUnseeded = 0;
        while (firstUnseeded < list.size() && list.get(firstUnseeded).seedNumber() != null) {
            firstUnseeded++;
        }
        if (firstUnseeded < list.size()) {
            Collections.shuffle(list.subList(firstUnseeded, list.size()), new Random(randomSeed));
        }

        if (list.size() % 2 == 1) {
            list.add(null); // virtual BYE
        }
        int m = list.size();
        int totalRounds = m - 1;
        List<List<Pair<SeedingService.SeedingEntryDto>>> rounds = new ArrayList<>(totalRounds);
        List<SeedingService.SeedingEntryDto> ring = new ArrayList<>(list);
        for (int r = 0; r < totalRounds; r++) {
            List<Pair<SeedingService.SeedingEntryDto>> pairs = new ArrayList<>();
            for (int i = 0; i < m / 2; i++) {
                SeedingService.SeedingEntryDto a = ring.get(i);
                SeedingService.SeedingEntryDto b = ring.get(m - 1 - i);
                if (a != null && b != null) {
                    pairs.add(new Pair<>(a, b));
                }
            }
            rounds.add(pairs);
            SeedingService.SeedingEntryDto last = ring.remove(m - 1);
            ring.add(1, last);
        }
        return rounds;
    }

    static List<List<SeedingService.SeedingEntryDto>> partitionSnakeGroups(
            List<SeedingService.SeedingEntryDto> entrants,
            int groupCount,
            long randomSeed
    ) {
        return partitionSnakeGroups(entrants, groupCount, randomSeed, Map.of(), "NONE");
    }

    static List<List<SeedingService.SeedingEntryDto>> partitionSnakeGroups(
            List<SeedingService.SeedingEntryDto> entrants,
            int groupCount,
            long randomSeed,
            Map<UUID, String> affiliations,
            String separationMode
    ) {
        return partitionSnakeGroups(entrants, groupCount, randomSeed, affiliations, separationMode, Map.of(), null);
    }

    static List<List<SeedingService.SeedingEntryDto>> partitionSnakeGroups(
            List<SeedingService.SeedingEntryDto> entrants,
            int groupCount,
            long randomSeed,
            Map<UUID, String> affiliations,
            String separationMode,
            Map<String, String> explicitGroupMap,
            List<String> warningsOut
    ) {
        List<SeedingService.SeedingEntryDto> ordered = new ArrayList<>(entrants);
        ordered.sort((a, b) -> {
            if (a.seedNumber() != null && b.seedNumber() != null) return Integer.compare(a.seedNumber(), b.seedNumber());
            if (a.seedNumber() != null) return -1;
            if (b.seedNumber() != null) return 1;
            return a.registrationId().compareTo(b.registrationId());
        });

        Map<String, String> normGroupMap = new HashMap<>();
        if (explicitGroupMap != null) {
            for (var e : explicitGroupMap.entrySet()) {
                if (e.getKey() != null && !e.getKey().isBlank() && e.getValue() != null && !e.getValue().isBlank()) {
                    String gVal = e.getValue().trim().toUpperCase(Locale.ROOT);
                    if (gVal.startsWith("GROUP ")) gVal = gVal.substring(6).trim();
                    normGroupMap.put(e.getKey().trim().toLowerCase(Locale.ROOT), gVal);
                }
            }
        }

        List<List<SeedingService.SeedingEntryDto>> groups = new ArrayList<>(groupCount);
        for (int g = 0; g < groupCount; g++) {
            groups.add(new ArrayList<>());
        }

        List<SeedingService.SeedingEntryDto> remaining = new ArrayList<>();
        if (!normGroupMap.isEmpty() && affiliations != null && !affiliations.isEmpty()
                && separationMode != null && !"NONE".equalsIgnoreCase(separationMode)) {
            for (SeedingService.SeedingEntryDto e : ordered) {
                String aff = affiliations.get(e.registrationId());
                String targetCode = aff != null ? normGroupMap.get(aff.trim().toLowerCase(Locale.ROOT)) : null;
                if (targetCode != null && targetCode.length() == 1) {
                    int idx = targetCode.charAt(0) - 'A';
                    if (idx >= 0 && idx < groupCount) {
                        groups.get(idx).add(e);
                        continue;
                    }
                }
                remaining.add(e);
            }
        } else {
            remaining.addAll(ordered);
        }

        int unseededIdx = 0;
        while (unseededIdx < remaining.size() && remaining.get(unseededIdx).seedNumber() != null) {
            unseededIdx++;
        }
        if (unseededIdx < remaining.size()) {
            List<SeedingService.SeedingEntryDto> unseeded = remaining.subList(unseededIdx, remaining.size());
            Collections.shuffle(unseeded, new Random(randomSeed));
            if (affiliations != null && !affiliations.isEmpty()
                    && separationMode != null && !"NONE".equalsIgnoreCase(separationMode)) {
                Map<String, List<SeedingService.SeedingEntryDto>> buckets = new HashMap<>();
                for (SeedingService.SeedingEntryDto e : unseeded) {
                    String aff = affiliations.getOrDefault(e.registrationId(), "_none_" + e.registrationId());
                    buckets.computeIfAbsent(aff, k -> new ArrayList<>()).add(e);
                }
                List<SeedingService.SeedingEntryDto> interleaved = new ArrayList<>(unseeded.size());
                var bucketIter = buckets.values().stream()
                        .sorted((x, y) -> Integer.compare(y.size(), x.size()))
                        .toList();
                boolean added = true;
                int depth = 0;
                while (added) {
                    added = false;
                    for (List<SeedingService.SeedingEntryDto> b : bucketIter) {
                        if (depth < b.size()) {
                            interleaved.add(b.get(depth));
                            added = true;
                        }
                    }
                    depth++;
                }
                for (int k = 0; k < interleaved.size(); k++) {
                    unseeded.set(k, interleaved.get(k));
                }
            }
        }

        // Balance remaining entrants into smallest groups respecting snake balance
        for (SeedingService.SeedingEntryDto e : remaining) {
            int bestIdx = 0;
            int minSize = Integer.MAX_VALUE;
            for (int g = 0; g < groupCount; g++) {
                if (groups.get(g).size() < minSize) {
                    minSize = groups.get(g).size();
                    bestIdx = g;
                }
            }
            groups.get(bestIdx).add(e);
        }

        if (warningsOut != null && affiliations != null && !affiliations.isEmpty()
                && separationMode != null && !"NONE".equalsIgnoreCase(separationMode)) {
            for (int g = 0; g < groups.size(); g++) {
                String code = String.valueOf((char) ('A' + g));
                Map<String, Integer> groupAttrCounts = new HashMap<>();
                for (var e : groups.get(g)) {
                    String aff = affiliations.get(e.registrationId());
                    if (aff != null && !aff.isBlank()) {
                        groupAttrCounts.merge(aff, 1, Integer::sum);
                    }
                }
                for (var entry : groupAttrCounts.entrySet()) {
                    if (entry.getValue() > 1 && normGroupMap.isEmpty()) {
                        warningsOut.add("Group " + code + " contains " + entry.getValue()
                                + " entrants with '" + entry.getKey() + "' because total participants exceed group separation slots.");
                    }
                }
            }
        }
        return groups;
    }

    static String roundName(int matchesInRound, String prefix) {
        return switch (matchesInRound) {
            case 1 -> prefix + "Final";
            case 2 -> prefix + "Semi Final";
            case 4 -> prefix + "Quarter Final";
            default -> prefix + "Round of " + (matchesInRound * 2);
        };
    }
}
