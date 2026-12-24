package fr.danslalucarne.wear

import java.text.Normalizer

sealed class VoiceCommand {
    data class GoalUs(val scorerId: String, val assistId: String? = null) : VoiceCommand()
    data object GoalCsc : VoiceCommand()
    data object GoalOpp : VoiceCommand()
    data class SwapGk(val newGkId: String) : VoiceCommand()
    data class Sub(val playerAId: String, val playerBId: String) : VoiceCommand()
    data object Pause : VoiceCommand()
    data object Resume : VoiceCommand()
    data object HalfTime : VoiceCommand()
    data object UndoGoal : VoiceCommand()
    data object FinishMatch : VoiceCommand()
    data class Unknown(val raw: String) : VoiceCommand()
}

object VoiceParser {
    private fun norm(s: String): String {
        val decomposed = Normalizer.normalize(s.lowercase().trim(), Normalizer.Form.NFD)
        return decomposed
            .replace(Regex("\\p{InCombiningDiacriticalMarks}+"), "")
            .replace(Regex("[^a-z0-9 ]+"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    private fun findPlayersInOrder(text: String, candidates: List<Player>): List<Pair<Int, Player>> {
        val tokens = text.split(" ").filter { it.isNotEmpty() }
        val found = mutableListOf<Pair<Int, Player>>()
        val used = mutableSetOf<String>()

        tokens.forEachIndexed { idx, tok ->
            if (tok.length < 2) return@forEachIndexed
            // Correspondance exacte d'abord, puis préfixe tolérant (ex. "raph" -> "raphael", "ayoube" -> "ayoub")
            val exact = candidates.firstOrNull { norm(it.nom) == tok && it.id !in used }
            val fuzzy = exact ?: candidates.firstOrNull {
                it.id !in used && run {
                    val pn = norm(it.nom)
                    pn.isNotEmpty() && (
                        (tok.length >= 3 && pn.startsWith(tok)) ||
                            (pn.length >= 3 && tok.startsWith(pn) && tok.length - pn.length <= 2)
                        )
                }
            }
            if (fuzzy != null) {
                used += fuzzy.id
                found += idx to fuzzy
            }
        }
        return found.sortedBy { it.first }
    }

    fun parse(rawInput: String, candidates: List<Player>): VoiceCommand {
        val t = norm(rawInput)
        if (t.isEmpty()) return VoiceCommand.Unknown(rawInput)

        // Contrôles simples
        if (t.contains("annul") || t == "var" || t.contains("retour but")) return VoiceCommand.UndoGoal
        if (t.contains("fin du match") || t == "fin match" || t == "termine" || t == "sifflet final") return VoiceCommand.FinishMatch
        if (t.contains("mi temps") || t == "mitemps") return VoiceCommand.HalfTime
        if (t == "pause" || t.contains("mettre en pause") || t == "stop chrono") return VoiceCommand.Pause
        if (t.contains("reprendre") || t == "play" || t == "relance") return VoiceCommand.Resume

        // CSC / But adverse
        if (t == "csc" || t.contains("contre son camp")) return VoiceCommand.GoalCsc
        if (
            t == "eux" ||
            t.contains("pour eux") ||
            t.contains("but eux") ||
            t.contains("but adverse") ||
            t.contains("but adversaire") ||
            t.contains("adversaire") ||
            t.contains("but encaisse") ||
            t.contains("encaisse") ||
            t.contains("contre nous") ||
            t.contains("ils ont marque") ||
            t.contains("autre equipe") ||
            t.contains("equipe adverse")
        ) {
            return VoiceCommand.GoalOpp
        }

        val players = findPlayersInOrder(t, candidates)

        // Changement / remplacement ("changement Luca par Owen", "Owen remplace Luca")
        if (t.contains("changement") || t.contains("remplace") || t.contains("remplacement") || t.contains("sortie") || t.contains("entree")) {
            if (players.size >= 2) {
                return VoiceCommand.Sub(players[0].second.id, players[1].second.id)
            }
        }

        // Changement de gardien ("gardien Owen", "Owen au goal", "change gardien Ayoub")
        if (t.contains("gardien") || t.contains("goal") || t.contains("cage") || t.contains("gant")) {
            if (players.isNotEmpty()) {
                return VoiceCommand.SwapGk(players[0].second.id)
            }
        }

        // But (+ passe éventuelle)
        if (t.contains("but") || t.contains("passe") || t.contains("marque")) {
            if (players.size >= 2) {
                return VoiceCommand.GoalUs(scorerId = players[0].second.id, assistId = players[1].second.id)
            }
            if (players.size == 1) {
                return VoiceCommand.GoalUs(scorerId = players[0].second.id, assistId = null)
            }
        }

        // Raccourci ultra-rapide : "Paul Maxime" (2 prénoms) => but Paul + passe Maxime
        if (players.size == 2 && t.split(" ").size <= 3) {
            return VoiceCommand.GoalUs(scorerId = players[0].second.id, assistId = players[1].second.id)
        }

        return VoiceCommand.Unknown(rawInput)
    }
}
