package fr.danslalucarne.wear

import org.junit.Assert.assertEquals
import org.junit.Test

class VoiceParserTest {
    private val squad = listOf(
        Player("J1", "Paul", "10", "ATT"),
        Player("J2", "Maxime", "9", "MIL"),
        Player("J3", "Luca", "5", "DEF"),
        Player("J4", "Owen", "8", "MIL"),
        Player("J5", "Raphaël", "12", "ATT"),
        Player("J6", "Ayoub", "16", "GB")
    )

    @Test
    fun parsesGoalWithAssist() {
        val cmd = VoiceParser.parse("But Paul passe Maxime", squad)
        assertEquals(VoiceCommand.GoalUs("J1", "J2"), cmd)
    }

    @Test
    fun parsesGoalSoloAccentInsensitive() {
        val cmd = VoiceParser.parse("but de Raphael", squad)
        assertEquals(VoiceCommand.GoalUs("J5", null), cmd)
    }

    @Test
    fun parsesGoalCscAndOpponent() {
        assertEquals(VoiceCommand.GoalCsc, VoiceParser.parse("contre son camp", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("but adverse", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("but pour eux", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("pour eux", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("but adversaire", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("contre nous", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("encaissé", squad))
        assertEquals(VoiceCommand.GoalOpp, VoiceParser.parse("eux", squad))
    }

    @Test
    fun parsesSubstitutionCommand() {
        val cmd = VoiceParser.parse("changement Luca par Owen", squad)
        assertEquals(VoiceCommand.Sub("J3", "J4"), cmd)
    }

    @Test
    fun parsesKeeperSwapWithFuzzyName() {
        val cmd = VoiceParser.parse("gardien Ayoube", squad)
        assertEquals(VoiceCommand.SwapGk("J6"), cmd)
    }

    @Test
    fun parsesMatchControls() {
        assertEquals(VoiceCommand.Pause, VoiceParser.parse("pause", squad))
        assertEquals(VoiceCommand.HalfTime, VoiceParser.parse("mi-temps", squad))
        assertEquals(VoiceCommand.UndoGoal, VoiceParser.parse("annuler le but", squad))
        assertEquals(VoiceCommand.FinishMatch, VoiceParser.parse("fin du match", squad))
    }
}
