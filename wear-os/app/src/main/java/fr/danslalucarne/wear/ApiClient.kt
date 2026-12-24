package fr.danslalucarne.wear

import android.content.Context
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.TimeUnit

data class PingResult(val role: String, val nom: String, val serverTime: Long)
data class SyncResult(val errors: List<String>, val snapshot: AppSnapshot, val role: String = "")

class ApiClient(private val apiUrl: String) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private fun post(fn: String, dev: String, args: JSONArray): JSONObject {
        val body = JSONObject().apply {
            put("fn", fn)
            put("dev", dev)
            put("args", args)
        }.toString()
        val req = Request.Builder()
            .url(apiUrl)
            .post(body.toRequestBody(jsonType))
            .build()
        client.newCall(req).execute().use { res ->
            val raw = res.body?.string().orEmpty()
            if (!res.isSuccessful) error("Erreur HTTP ${res.code}")
            val obj = JSONObject(raw)
            if (!obj.optBoolean("ok", false)) {
                error(obj.optString("error", "Erreur serveur"))
            }
            return obj.optJSONObject("result") ?: JSONObject()
        }
    }

    fun ping(code: String, dev: String): PingResult {
        val args = JSONArray().put(code)
        val r = post("ping", dev, args)
        val moi = r.optJSONObject("moi") ?: JSONObject()
        return PingResult(
            role = moi.optString("role", ""),
            nom = moi.optString("nom", ""),
            serverTime = r.optLong("serverTime", System.currentTimeMillis())
        )
    }

    fun sync(code: String, dev: String, ops: JSONArray): SyncResult {
        val args = JSONArray().put(code).put(ops)
        val r = post("sync", dev, args)
        val errs = mutableListOf<String>()
        r.optJSONArray("results")?.let { arr ->
            for (i in 0 until arr.length()) {
                val e = arr.optString(i, "")
                if (e.isNotEmpty()) errs += e
            }
        }
        val tables = r.optJSONObject("tables") ?: JSONObject()
        val role = r.optJSONObject("moi")?.optString("role", "").orEmpty()
        return SyncResult(errs, parseSnapshot(tables), role)
    }

    private fun parseSnapshot(db: JSONObject): AppSnapshot {
        var curSaison = ""
        db.optJSONArray("Reglages")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                if (o.optString("id") == "saison") curSaison = o.optString("valeur", "")
            }
        }
        var clubAbrev = "NOUS"
        db.optJSONArray("Saisons")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                if (curSaison.isEmpty() || o.optString("id") == curSaison) {
                    val ab = o.optString("abrev", "").ifEmpty { o.optString("club", "NOUS").take(6).uppercase() }
                    clubAbrev = ab
                }
            }
        }
        val players = mutableMapOf<String, Player>()
        db.optJSONArray("Joueurs")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id", "")
                if (id.isNotEmpty()) {
                    players[id] = Player(
                        id = id,
                        nom = o.optString("nom", "?"),
                        numero = o.optString("numero", ""),
                        poste = o.optString("poste", "MIL")
                    )
                }
            }
        }
        val events = mutableMapOf<String, EventRow>()
        db.optJSONArray("Rencontres")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id", "")
                if (id.isNotEmpty()) {
                    events[id] = EventRow(
                        id = id,
                        saison = o.optString("saison", ""),
                        type = o.optString("type", ""),
                        titre = o.optString("titre", ""),
                        date = o.optString("date", ""),
                        heure = o.optString("heure", ""),
                        mitemps = o.optString("mitemps", ""),
                        statut = o.optString("statut", "")
                    )
                }
            }
        }
        val matches = mutableMapOf<String, MatchRow>()
        db.optJSONArray("Matchs")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id", "")
                if (id.isNotEmpty()) {
                    val chObj = o.optJSONObject("chrono")
                        ?: o.optString("chrono", "").takeIf { it.startsWith("{") }?.let { runCatching { JSONObject(it) }.getOrNull() }
                    val cObj = o.optJSONObject("compo")
                        ?: o.optString("compo", "").takeIf { it.startsWith("{") }?.let { runCatching { JSONObject(it) }.getOrNull() }
                    val tObj = o.optJSONObject("tab")
                        ?: o.optString("tab", "").takeIf { it.startsWith("{") }?.let { runCatching { JSONObject(it) }.getOrNull() }
                    matches[id] = MatchRow(
                        id = id,
                        rencontre = o.optString("rencontre", ""),
                        ordre = o.optInt("ordre", 0),
                        adversaire = o.optString("adversaire", "?"),
                        phase = o.optString("phase", ""),
                        format = o.optString("format", "5"),
                        statut = o.optString("statut", "prevu"),
                        chrono = ChronoState.fromJson(chObj),
                        butsPour = o.optInt("butsPour", 0),
                        butsContre = o.optInt("butsContre", 0),
                        compo = Compo.fromJson(cObj),
                        tab = TabState.fromJson(tObj),
                        creeLe = o.optString("creeLe", "")
                    )
                }
            }
        }
        val goals = mutableMapOf<String, GoalRow>()
        db.optJSONArray("Buts")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id", "")
                if (id.isNotEmpty()) {
                    goals[id] = GoalRow(
                        id = id,
                        match = o.optString("match", ""),
                        camp = o.optString("camp", "nous"),
                        minute = o.optInt("minute", 1),
                        buteur = o.optString("buteur", ""),
                        passeur = o.optString("passeur", ""),
                        special = o.optString("special", ""),
                        creeLe = o.optString("creeLe", "")
                    )
                }
            }
        }
        return AppSnapshot(
            clubAbrev = clubAbrev,
            saisonId = curSaison,
            players = players,
            events = events,
            matches = matches,
            goals = goals,
            lastSyncMs = System.currentTimeMillis()
        )
    }
}

class LocalStore(context: Context) {
    private val prefs = context.getSharedPreferences("lucarne_wear", Context.MODE_PRIVATE)

    val deviceId: String
        get() {
            val cur = prefs.getString("dev", null)
            if (!cur.isNullOrEmpty()) return cur
            val gen = "watch-" + UUID.randomUUID().toString().replace("-", "").take(20)
            prefs.edit().putString("dev", gen).apply()
            return gen
        }

    var accessCode: String
        get() = prefs.getString("code", "").orEmpty()
        set(value) {
            prefs.edit().putString("code", value.trim()).apply()
        }

    var userRole: String
        get() = prefs.getString("role", "").orEmpty()
        set(value) {
            prefs.edit().putString("role", value.trim()).apply()
        }

    fun loadOutbox(): JSONArray {
        val raw = prefs.getString("outbox", "[]") ?: "[]"
        return runCatching { JSONArray(raw) }.getOrDefault(JSONArray())
    }

    fun saveOutbox(arr: JSONArray) {
        prefs.edit().putString("outbox", arr.toString()).apply()
    }

    fun enqueue(op: JSONObject) {
        val q = loadOutbox()
        q.put(op)
        saveOutbox(q)
    }

    fun clearOutbox() {
        saveOutbox(JSONArray())
    }
}
