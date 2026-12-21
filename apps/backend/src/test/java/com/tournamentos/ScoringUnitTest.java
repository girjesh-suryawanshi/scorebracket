package com.tournamentos;

import com.tournamentos.scoring.BadmintonMatchStateMachine;
import com.tournamentos.scoring.BadmintonMatchStateMachine.GameState;
import com.tournamentos.scoring.BadmintonMatchStateMachine.MatchSnapshot;
import com.tournamentos.scoring.BadmintonMatchStateMachine.RuleSpec;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ScoringUnitTest {

    @Test
    void enforcesDeuceWinByTwoCapAt30AndIntervalAt11() {
        RuleSpec bwf = RuleSpec.bwfStandard(false);
        MatchSnapshot s = new MatchSnapshot(1, 1, 1, 1, false, "IN_PROGRESS", null, List.of(new GameState(1, 0, 0, null)));

        // Advance side 1 to 10, side 2 to 5 -> 11th point triggers interval
        for (int i = 0; i < 10; i++) s = BadmintonMatchStateMachine.awardPoint(s, 1, bwf);
        for (int i = 0; i < 5; i++) s = BadmintonMatchStateMachine.awardPoint(s, 2, bwf);
        assertThat(s.intervalActive()).isFalse();
        s = BadmintonMatchStateMachine.awardPoint(s, 1, bwf);
        assertThat(s.games().get(0).side1Points()).isEqualTo(11);
        assertThat(s.intervalActive()).isTrue();

        // Advance both to 20-20 -> deuce, reaching 21-20 does NOT end game!
        for (int i = 0; i < 9; i++) s = BadmintonMatchStateMachine.awardPoint(s, 1, bwf);
        for (int i = 0; i < 15; i++) s = BadmintonMatchStateMachine.awardPoint(s, 2, bwf);
        assertThat(BadmintonMatchStateMachine.isDeuce(20, 20, bwf)).isTrue();
        s = BadmintonMatchStateMachine.awardPoint(s, 1, bwf);
        assertThat(s.games().get(0).side1Points()).isEqualTo(21);
        assertThat(s.games().get(0).winnerSlot()).isNull();
        assertThat(s.currentGame()).isEqualTo(1);

        // Advance to 29-29 -> next point wins at 30 cap!
        s = new MatchSnapshot(1, 1, 1, 1, false, "IN_PROGRESS", null, List.of(new GameState(1, 29, 29, null)));
        s = BadmintonMatchStateMachine.awardPoint(s, 2, bwf);
        assertThat(s.games().get(0).side2Points()).isEqualTo(30);
        assertThat(s.games().get(0).winnerSlot()).isEqualTo(2);
        assertThat(s.currentGame()).isEqualTo(2);

        // Winning game 2 finishes match in straight games
        for (int i = 0; i < 21; i++) s = BadmintonMatchStateMachine.awardPoint(s, 2, bwf);
        assertThat(s.status()).isEqualTo("COMPLETED");
        assertThat(s.winnerSlot()).isEqualTo(2);

        final MatchSnapshot finished = s;
        assertThatThrownBy(() -> BadmintonMatchStateMachine.awardPoint(finished, 1, bwf))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void enforcesDoublesServiceRotationAndCourtSideParity() {
        RuleSpec dbl = RuleSpec.bwfStandard(true);
        MatchSnapshot s = new MatchSnapshot(1, 1, 1, 1, false, "IN_PROGRESS", null, List.of(new GameState(1, 0, 0, null)));
        s = BadmintonMatchStateMachine.awardPoint(s, 1, dbl);
        assertThat(s.servingSide()).isEqualTo(1);
        assertThat(BadmintonMatchStateMachine.courtSide(s.games().get(0).side1Points())).isEqualTo("LEFT");

        // Serve changes hands to team 2 (odd score 1 -> LEFT court / member index 2)
        s = BadmintonMatchStateMachine.awardPoint(s, 2, dbl);
        assertThat(s.servingSide()).isEqualTo(2);
        assertThat(s.serverMemberIndex()).isEqualTo(2);
    }
}
