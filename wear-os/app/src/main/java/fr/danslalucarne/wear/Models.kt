package fr.danslalucarne.wear

import org.json.JSONArray
import org.json.JSONObject

data class Player(
    val id: String,
    val nom: String,
    val numero: String = "",
    val poste: String = "MIL"
)

data class SeasonRow(
    val id: String,
    val libelle: String,
    val club: String,
    val abrev: String,
    val categorie: String,
    val effectif: List<String>
)

data class EventRow(
    val id: String,
    val saison: String,
    val type: String,
    val titre: String,
    val date: String,
    val heure: String = "",
    val mitemps: String,
    val statut: String
)

data class ChronoState(
    val start: Long = 0L,
    val off: Long = 0L,
    val paused: Long? = null,
    val half: Int = 1,
    val mt: Boolean = false,
    val h1: Long = 0L,
    val end: Long? = null
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("start", start)
        put("off", off)
        if (paused != null) put("paused", paused) else put("paused", JSONObject.NULL)
        put("half", half)
        put("mt", mt)
        put("h1", h1)
        if (end != null) put("end", end)
    }

    companion object {
        fun fromJson(o: JSONObject?): ChronoState {
            if (o == null) return ChronoState()
            return ChronoState(
                start = o.optLong("start", 0L),
                off = o.optLong("off", 0L),
                paused = if (o.has("paused") && !o.isNull("paused")) o.optLong("paused") else null,
                half = o.optInt("half", 1).coerceIn(1, 2),
                mt = o.optBoolean("mt", false),
                h1 = o.optLong("h1", 0L),
                end = if (o.has("end") && !o.isNull("end")) o.optLong("end") else null
            )
        }
    }
}

data class CompoEvent(
    val kind: String,
    val outId: String? = null,
    val inId: String? = null
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("kind", kind)
        if (!outId.isNullOrEmpty()) put("out", outId)
        if (!inId.isNullOrEmpty()) put("in", inId)
    }
}

data class CompoHistItem(
    val min: Int,
    val formation: String? = null,
    val places: Map<String, String>,
    val evs: List<CompoEvent> = emptyList()
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("min", min)
        if (!formation.isNullOrEmpty()) put("formation", formation)
        put("places", JSONObject().apply { places.forEach { (k, v) -> put(k, v) } })
        if (evs.isNotEmpty()) {
            put("evs", JSONArray().apply { evs.forEach { put(it.toJson()) } })
        }
    }

    companion object {
        fun fromJson(o: JSONObject): CompoHistItem {
            val pl = mutableMapOf<String, String>()
            o.optJSONObject("places")?.let { pObj ->
                pObj.keys().forEach { k ->
                    val v = pObj.optString(k, "")
                    if (v.isNotEmpty()) pl[k] = v
                }
            }
            val evList = mutableListOf<CompoEvent>()
            o.optJSONArray("evs")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val eo = arr.optJSONObject(i) ?: continue
                    evList += CompoEvent(
                        kind = eo.optString("kind", ""),
                        outId = eo.optString("out", "").ifEmpty { null },
                        inId = eo.optString("in", "").ifEmpty { null }
                    )
                }
            }
            val form = o.optString("formation", "").ifEmpty { null }
            return CompoHistItem(min = o.optInt("min", 0), formation = form, places = pl, evs = evList)
        }
    }
}

data class Compo(
    val joueurs: List<String> = emptyList(),
    val places: Map<String, String> = emptyMap(),
    val formation: String = "1-2-1",
    val cat: String? = null,
    val hist: List<CompoHistItem> = emptyList()
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("joueurs", JSONArray().apply { joueurs.forEach { put(it) } })
        put("places", JSONObject().apply { places.forEach { (k, v) -> put(k, v) } })
        put("formation", formation)
        if (!cat.isNullOrEmpty()) put("cat", cat)
        if (hist.isNotEmpty()) {
            put("hist", JSONArray().apply { hist.forEach { put(it.toJson()) } })
        }
    }

    companion object {
        fun fromJson(o: JSONObject?): Compo {
            if (o == null) return Compo()
            val jList = mutableListOf<String>()
            o.optJSONArray("joueurs")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val id = arr.optString(i, "")
                    if (id.isNotEmpty()) jList += id
                }
            }
            val pl = mutableMapOf<String, String>()
            o.optJSONObject("places")?.let { pObj ->
                pObj.keys().forEach { k ->
                    val v = pObj.optString(k, "")
                    if (v.isNotEmpty()) pl[k] = v
                }
            }
            val hList = mutableListOf<CompoHistItem>()
            o.optJSONArray("hist")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { hList += CompoHistItem.fromJson(it) }
                }
            }
            return Compo(
                joueurs = jList,
                places = pl,
                formation = o.optString("formation", "1-2-1").ifEmpty { "1-2-1" },
                cat = o.optString("cat", "").ifEmpty { null },
                hist = hList
            )
        }
    }
}

data class TabShot(
    val camp: String, // "nous" | "eux"
    val tireur: String = "",
    val gardien: String = "",
    val ok: Boolean,
    val r: Int = 1
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("camp", camp)
        put("tireur", tireur)
        if (gardien.isNotEmpty()) put("gardien", gardien)
        put("ok", ok)
        put("r", r)
    }

    companion object {
        fun fromJson(o: JSONObject): TabShot = TabShot(
            camp = o.optString("camp", "nous"),
            tireur = o.optString("tireur", ""),
            gardien = o.optString("gardien", ""),
            ok = o.optBoolean("ok", false),
            r = o.optInt("r", 1)
        )
    }
}

data class TabState(
    val nous: Int = 0,
    val eux: Int = 0,
    val n: Int = 3,
    val first: String = "nous",
    val tirs: List<TabShot> = emptyList()
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("nous", nous)
        put("eux", eux)
        put("n", n)
        put("first", first)
        put("tirs", JSONArray().apply { tirs.forEach { put(it.toJson()) } })
    }

    companion object {
        fun fromJson(o: JSONObject?): TabState? {
            if (o == null) return null
            val list = mutableListOf<TabShot>()
            o.optJSONArray("tirs")?.let { arr ->
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { list += TabShot.fromJson(it) }
                }
            }
            val nVal = o.optInt("n", 3).coerceAtLeast(1)
            val nousVal = if (list.isNotEmpty()) list.count { it.camp == "nous" && it.ok } else o.optInt("nous", 0)
            val euxVal = if (list.isNotEmpty()) list.count { it.camp == "eux" && it.ok } else o.optInt("eux", 0)
            val firstVal = if (o.optString("first", "nous") == "eux") "eux" else "nous"
            return TabState(nous = nousVal, eux = euxVal, n = nVal, first = firstVal, tirs = list)
        }
    }
}

data class MatchRow(
    val id: String,
    val rencontre: String,
    val ordre: Int,
    val adversaire: String,
    val phase: String,
    val format: String,
    val statut: String,
    val chrono: ChronoState,
    val butsPour: Int,
    val butsContre: Int,
    val compo: Compo,
    val tab: TabState? = null,
    val creeLe: String
)

data class GoalRow(
    val id: String,
    val match: String,
    val camp: String, // "nous" | "eux"
    val minute: Int,
    val buteur: String,
    val passeur: String,
    val special: String, // "" | "csc" | "inconnu"
    val creeLe: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("match", match)
        put("camp", camp)
        put("minute", minute)
        put("buteur", buteur)
        put("passeur", passeur)
        put("special", special)
        put("creeLe", creeLe)
    }
}

data class AppSnapshot(
    val clubAbrev: String = "NOUS",
    val saisonId: String = "",
    val players: Map<String, Player> = emptyMap(),
    val events: Map<String, EventRow> = emptyMap(),
    val matches: Map<String, MatchRow> = emptyMap(),
    val goals: Map<String, GoalRow> = emptyMap(),
    val lastSyncMs: Long = 0L
)
