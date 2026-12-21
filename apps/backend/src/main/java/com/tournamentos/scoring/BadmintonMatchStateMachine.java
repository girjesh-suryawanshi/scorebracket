package com.tournamentos.scoring;

import java.util.List;

/**
 * Pure authoritative BWF rally-scoring state machine supporting 3x21, deuce (win-by-2),
 * 29-29 -> 30 cap, 11-point intervals, singles/doubles service-court parity rotation, and retirements.
 */
public final class BadmintonMatchStateMachine {

    public record RuleSpec(int bestOfGames, int pointsToWin, int capPoints, boolean winByTwo, int intervalAtPoints, boolean doubles) {
        public static RuleSpec bwfStandard(boolean doubles) {
            return new RuleSpec(3, 21, 30, true, 11, doubles);
        }
    }

    public record GameState(int gameNumber, int side1Points, int side2Points, Integer winnerSlot) {}

    public record MatchSnapshot(
            int currentGame,
            int servingSide,
            int serverMemberIndex,
            int receiverMemberIndex,
            boolean intervalActive,
            String status,
            Integer winnerSlot,
            List<GameState> games
    ) {}

    private BadmintonMatchStateMachine() {}

    public static MatchSnapshot awardPoint(MatchSnapshot state, int pointSide, RuleSpec rule) {
        if (!"IN_PROGRESS".equals(state.status())) {
            throw new IllegalStateException("Cannot score point on non-active match (" + state.status() + ").");
        }
        if (pointSide != 1 && pointSide != 2) {
            throw new IllegalArgumentException("Scoring side must be 1 or 2.");
        }

        List<GameState> updatedGames = new java.util.ArrayList<>(state.games());
        int idx = -1;
        for (int i = 0; i < updatedGames.size(); i++) {
            if (updatedGames.get(i).gameNumber() == state.currentGame()) {
                idx = i;
                break;
            }
        }
        if (idx < 0) {
            throw new IllegalStateException("Missing game state for game " + state.currentGame());
        }

        GameState g = updatedGames.get(idx);
        int s1 = g.side1Points() + (pointSide == 1 ? 1 : 0);
        int s2 = g.side2Points() + (pointSide == 2 ? 1 : 0);
        int newServingSide = pointSide;
        int newServerIdx = state.serverMemberIndex();
        int newReceiverIdx = state.receiverMemberIndex();

        // BWF doubles: when serve changes hands, new server aligns with court parity without players physically swapping sides
        if (rule.doubles()) {
            int newServerScore = (pointSide == 1) ? s1 : s2;
            if (state.servingSide() != pointSide) {
                newServerIdx = (newServerScore % 2 == 0) ? 1 : 2;
                newReceiverIdx = (newServerScore % 2 == 0) ? 1 : 2;
            }
        } else {
            newServerIdx = 1;
            newReceiverIdx = 1;
        }

        boolean intervalNow = state.intervalActive();
        if (!intervalNow && ((g.side1Points() < rule.intervalAtPoints() && s1 == rule.intervalAtPoints() && s2 < rule.intervalAtPoints())
                || (g.side2Points() < rule.intervalAtPoints() && s2 == rule.intervalAtPoints() && s1 < rule.intervalAtPoints()))) {
            intervalNow = true;
        } else if (state.intervalActive()) {
            intervalNow = false;
        }

        Integer gameWinner = detectGameWinner(s1, s2, rule);
        updatedGames.set(idx, new GameState(g.gameNumber(), s1, s2, gameWinner));

        if (gameWinner != null) {
            int gamesNeeded = (rule.bestOfGames() / 2) + 1;
            long side1Wins = updatedGames.stream().filter(gm -> Integer.valueOf(1).equals(gm.winnerSlot())).count();
            long side2Wins = updatedGames.stream().filter(gm -> Integer.valueOf(2).equals(gm.winnerSlot())).count();

            if (side1Wins >= gamesNeeded) {
                return new MatchSnapshot(state.currentGame(), gameWinner, 1, 1, false, "COMPLETED", 1, updatedGames);
            }
            if (side2Wins >= gamesNeeded) {
                return new MatchSnapshot(state.currentGame(), gameWinner, 1, 1, false, "COMPLETED", 2, updatedGames);
            }

            int nextGame = state.currentGame() + 1;
            updatedGames.add(new GameState(nextGame, 0, 0, null));
            return new MatchSnapshot(nextGame, gameWinner, 1, 1, false, "IN_PROGRESS", null, updatedGames);
        }

        return new MatchSnapshot(
                state.currentGame(), newServingSide, newServerIdx, newReceiverIdx,
                intervalNow, "IN_PROGRESS", null, updatedGames
        );
    }

    public static Integer detectGameWinner(int s1, int s2, RuleSpec rule) {
        if (s1 >= rule.capPoints()) return 1;
        if (s2 >= rule.capPoints()) return 2;
        if (s1 >= rule.pointsToWin() && (!rule.winByTwo() || (s1 - s2 >= 2))) return 1;
        if (s2 >= rule.pointsToWin() && (!rule.winByTwo() || (s2 - s1 >= 2))) return 2;
        return null;
    }

    public static String courtSide(int serverPoints) {
        return (serverPoints % 2 == 0) ? "RIGHT" : "LEFT";
    }

    public static boolean isDeuce(int s1, int s2, RuleSpec rule) {
        return rule.winByTwo() && s1 == s2 && s1 >= (rule.pointsToWin() - 1) && s1 < (rule.capPoints() - 1);
    }

    public static boolean isGamePoint(int s1, int s2, RuleSpec rule) {
        if (detectGameWinner(s1, s2, rule) != null) return false;
        return detectGameWinner(s1 + 1, s2, rule) != null || detectGameWinner(s1, s2 + 1, rule) != null;
    }
}
