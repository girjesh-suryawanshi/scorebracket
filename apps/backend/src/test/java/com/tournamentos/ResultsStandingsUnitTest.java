package com.tournamentos;

import com.tournamentos.results.StandingsCalculator;
import com.tournamentos.results.StandingsCalculator.MatchStatInput;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ResultsStandingsUnitTest {

    @Test
    void appliesHeadToHeadThenGameDiffThenPointDiffInRoundRobin() {
        UUID a = UUID.randomUUID();
        UUID b = UUID.randomUUID();
        UUID c = UUID.randomUUID();
        Map<UUID, String> entrants = Map.of(a, "Alpha", b, "Beta", c, "Gamma");

        // 3-way tie at 1 win each -> tiebreak checks gameDiff (+1 for Beta > 0 for Alpha > -1 for Gamma)
        List<MatchStatInput> matches = List.of(
                new MatchStatInput(a, "Alpha", b, "Beta", a, 2, 1, 55, 50, 1, 3, false),
                new MatchStatInput(b, "Beta", c, "Gamma", b, 2, 0, 42, 28, 2, 3, false),
                new MatchStatInput(c, "Gamma", a, "Alpha", c, 2, 1, 50, 48, 3, 3, false)
        );

        var ranked = StandingsCalculator.compute("ROUND_ROBIN", matches, entrants);
        assertThat(ranked).hasSize(3);
        // After Alpha beats Beta (2-1 -> +1), Gamma beats Alpha (2-1 -> 0 for Alpha, -1), Beta beats Gamma (2-0 -> Beta +1)
        assertThat(ranked.get(0).registrationId()).isEqualTo(b);
        assertThat(ranked.get(0).rankPosition()).isEqualTo(1);
        assertThat(ranked.get(1).registrationId()).isEqualTo(a);
        assertThat(ranked.get(2).registrationId()).isEqualTo(c);
    }

    @Test
    void breaksTwoWayTieByHeadToHeadBeforeGameDiff() {
        UUID x = UUID.randomUUID();
        UUID y = UUID.randomUUID();
        UUID z = UUID.randomUUID();
        Map<UUID, String> entrants3 = Map.of(x, "Xena", y, "Yash", z, "Zed");
        List<MatchStatInput> matches3 = List.of(
                new MatchStatInput(z, "Zed", x, "Xena", z, 2, 0, 42, 20, 1, 3, false), // Zed beats Xena cleanly
                new MatchStatInput(z, "Zed", y, "Yash", z, 2, 1, 55, 50, 2, 3, false), // Yash took 1 game off Zed (+diff)
                new MatchStatInput(x, "Xena", y, "Yash", x, 2, 1, 52, 50, 3, 3, false)  // Xena beat Yash H2H despite worse gameDiff (-1 vs 0)!
        );
        var ranked = StandingsCalculator.compute("ROUND_ROBIN", matches3, entrants3);
        assertThat(ranked.get(0).registrationId()).isEqualTo(z);
        assertThat(ranked.get(1).registrationId()).isEqualTo(x);
        assertThat(ranked.get(2).registrationId()).isEqualTo(y);
    }
}
