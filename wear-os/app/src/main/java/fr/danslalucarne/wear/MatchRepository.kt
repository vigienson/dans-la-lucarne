package fr.danslalucarne.wear

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import kotlin.math.max
import kotlin.random.Random

const val DEMO_MATCH_ID = "DEMO_LOCAL_MATCH"

data class WatchUiState(
    val configured: Boolean = false,
    val loading: Boolean = false,
    val error: String? = null,
    val toast: String? = null,
    val role: String = "",
    val snapshot: AppSnapshot = AppSnapshot(),
    val activeMatchId: String? = null,
    val pendingOps: Int = 0,
    val syncing: Boolean = false
)

class MatchRepository(context: Context) {
    private val store = LocalStore(context.applicationContext)
    private val api = ApiClient(BuildConfig.API_URL)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private val _state = MutableStateFlow(
        WatchUiState(
            configured = store.accessCode.length >= 8,
            role = store.userRole,
            pendingOps = store.loadOutbox().length()
        )
    )
    val state: StateFlow<WatchUiState> = _state.asStateFlow()

    private var pollJob: Job? = null
    private var toastJob: Job? = null

    init {
        if (store.accessCode.length >= 8) {
            ensureRoleAndRefresh()
        }
    }

    private fun ensureRoleAndRefresh() {
        scope.launch {
            if (store.userRole.isEmpty()) {
                val res = withContext(Dispatchers.IO) { runCatching { api.ping(store.accessCode, store.deviceId) } }
                res.onSuccess { p ->
                    store.userRole = p.role
                    _state.value = _state.value.copy(role = p.role)
                }
            }
            syncInternal(silent = false)
        }
    }

    fun startLivePolling() {
        pollJob?.cancel()
        pollJob = scope.launch {
            while (isActive) {
                delay(5500L)
                val mid = _state.value.activeMatchId
                if (mid == DEMO_MATCH_ID) continue
                val m = mid?.let { _state.value.snapshot.matches[it] }
                if (store.accessCode.length >= 8 && (m?.statut == "en_cours" || _state.value.pendingOps > 0)) {
                    syncInternal(silent = true)
                }
            }
        }
    }

    fun stopLivePolling() {
        pollJob?.cancel()
    }

    private fun showToast(msg: String) {
        toastJob?.cancel()
        _state.value = _state.value.copy(toast = msg)
        toastJob = scope.launch {
            delay(2800L)
            _state.value = _state.value.copy(toast = null)
        }
    }

    fun connectWithCode(code: String) {
        val clean = code.trim()
        if (clean.length < 8) {
            _state.value = _state.value.copy(error = "Code trop court (8 car. min).")
            return
        }
        scope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            val res = withContext(Dispatchers.IO) { runCatching { api.ping(clean, store.deviceId) } }
            res.onSuccess { p ->
                if (p.role != "admin" && p.role != "coach") {
                    _state.value = _state.value.copy(loading = false, error = "Réservé Admin / Coach.")
                    return@onSuccess
                }
                store.accessCode = clean
                store.userRole = p.role
                _state.value = _state.value.copy(configured = true, loading = false, role = p.role, error = null)
                showToast("Connecté (${p.role})")
                refreshNow()
            }.onFailure { e ->
                _state.value = _state.value.copy(loading = false, error = e.message ?: "Connexion impossible")
            }
        }
    }

    fun disconnect() {
        stopLivePolling()
        store.accessCode = ""
        store.userRole = ""
        store.clearOutbox()
        _state.value = WatchUiState(configured = false)
    }

    fun showVoiceFeedback(msg: String) {
        showToast(msg)
    }

    fun startDemoMatch() {
        if (_state.value.role != "admin") {
            showToast("Réservé à l'administrateur")
            return
        }
        val snap = _state.value.snapshot
        val playersMap = snap.players.toMutableMap()
        val realSorted = snap.players.values.distinctBy { it.id }.sortedWith(
            compareByDescending<Player> { it.poste == "GB" }.thenBy { it.nom }
        )
        val demoSquad = if (realSorted.size >= 7) {
            realSorted.take(7)
        } else {
            listOf(
                Player("DEMO_J1", "Paul", "10", "ATT"),
                Player("DEMO_J2", "Maxime", "9", "MIL"),
                Player("DEMO_J3", "Owen", "8", "MIL"),
                Player("DEMO_J4", "Luca", "5", "DEF"),
                Player("DEMO_J5", "Ayoub", "16", "GB"),
                Player("DEMO_J6", "Rayan", "11", "ATT"),
                Player("DEMO_J7", "Gino", "7", "MIL")
            ).also { list -> list.forEach { playersMap[it.id] = it } }
        }

        val ids = demoSquad.map { it.id }
        val gkId = demoSquad.firstOrNull { it.poste == "GB" }?.id ?: ids.last()
        val outfield = ids.filter { it != gkId }
        val places = mutableMapOf<String, String>("0" to gkId)
        outfield.take(4).forEachIndexed { idx, pid -> places[(idx + 1).toString()] = pid }

        val demoEvent = EventRow(
            id = "DEMO_EVENT",
            saison = snap.saisonId,
            type = "amical",
            titre = "Match d'essai",
            date = "2026-12-24",
            heure = "14:00",
            mitemps = "2x10",
            statut = "en_cours"
        )
        val demoMatch = MatchRow(
            id = DEMO_MATCH_ID,
            rencontre = "DEMO_EVENT",
            ordre = 999,
            adversaire = "ESSAI LOCAL",
            phase = "",
            format = "5",
            statut = "prevu",
            chrono = ChronoState(),
            butsPour = 0,
            butsContre = 0,
            compo = Compo(
                joueurs = ids,
                places = places,
                formation = "1-2-1",
                cat = "INT"
            ),
            creeLe = nowIso()
        )
        val nextEvents = snap.events.toMutableMap().apply { put(demoEvent.id, demoEvent) }
        val nextMatches = snap.matches.toMutableMap().apply { put(DEMO_MATCH_ID, demoMatch) }
        val nextGoals = snap.goals.filterValues { it.match != DEMO_MATCH_ID }
        _state.value = _state.value.copy(
            snapshot = snap.copy(players = playersMap, events = nextEvents, matches = nextMatches, goals = nextGoals),
            activeMatchId = DEMO_MATCH_ID
        )
        stopLivePolling()
        showToast("🧪 Mode essai (0 écriture)")
    }

    fun closeMatch() {
        val prev = _state.value.activeMatchId
        stopLivePolling()
        if (prev == DEMO_MATCH_ID) {
            val snap = _state.value.snapshot
            _state.value = _state.value.copy(
                activeMatchId = null,
                snapshot = snap.copy(
                    events = snap.events.filterKeys { it != "DEMO_EVENT" },
                    matches = snap.matches.filterKeys { it != DEMO_MATCH_ID },
                    goals = snap.goals.filterValues { it.match != DEMO_MATCH_ID }
                )
            )
        } else {
            _state.value = _state.value.copy(activeMatchId = null)
        }
    }

    fun openMatch(mid: String?) {
        if (mid == null) {
            closeMatch()
            return
        }
        _state.value = _state.value.copy(activeMatchId = mid)
        if (mid != DEMO_MATCH_ID) startLivePolling() else stopLivePolling()
    }

    fun refreshNow() {
        scope.launch { syncInternal(silent = false) }
    }

    private suspend fun syncInternal(silent: Boolean) {
        val code = store.accessCode
        if (code.length < 8 || _state.value.syncing) return
        if (!silent) _state.value = _state.value.copy(syncing = true, error = null)
        val outbox = store.loadOutbox()
        val sentCount = outbox.length()
        val res = withContext(Dispatchers.IO) {
            runCatching { api.sync(code, store.deviceId, outbox) }
        }
        res.onSuccess { sr ->
            // Retire uniquement les opérations envoyées (conserve celles ajoutées pendant l'appel réseau)
            val curQ = store.loadOutbox()
            val remain = JSONArray()
            for (i in sentCount until curQ.length()) {
                remain.put(curQ.get(i))
            }
            store.saveOutbox(remain)
            // Préserve le match d'essai local (ET ses joueurs DEMO_*) s'il est ouvert pendant une synchro
            val curDemoMatch = _state.value.snapshot.matches[DEMO_MATCH_ID]
            val curDemoEvent = _state.value.snapshot.events["DEMO_EVENT"]
            val curDemoPlayers = _state.value.snapshot.players.filterKeys { it.startsWith("DEMO_") }
            val mergedSnap = if (curDemoMatch != null && curDemoEvent != null) {
                sr.snapshot.copy(
                    players = sr.snapshot.players + curDemoPlayers,
                    events = sr.snapshot.events + ("DEMO_EVENT" to curDemoEvent),
                    matches = sr.snapshot.matches + (DEMO_MATCH_ID to curDemoMatch),
                    goals = sr.snapshot.goals + _state.value.snapshot.goals.filterValues { it.match == DEMO_MATCH_ID }
                )
            } else sr.snapshot
            if (sr.role.isNotEmpty()) store.userRole = sr.role
            _state.value = _state.value.copy(
                snapshot = mergedSnap,
                role = sr.role.ifEmpty { _state.value.role },
                syncing = false,
                pendingOps = remain.length(),
                error = sr.errors.firstOrNull()
            )
            if (!silent) showToast(if (remain.length() == 0) "Synchronisé ✓" else "${remain.length()} en attente")
        }.onFailure {
            _state.value = _state.value.copy(
                syncing = false,
                pendingOps = store.loadOutbox().length(),
                error = if (silent) null else "Hors-ligne (file gardée)"
            )
        }
    }

    private fun enqueueAndSync(mid: String, ops: List<JSONObject>) {
        if (mid == DEMO_MATCH_ID) return // Mode essai 100 % local : 0 écriture Sheet, 0 notif parents !
        ops.forEach { store.enqueue(it) }
        _state.value = _state.value.copy(pendingOps = store.loadOutbox().length())
        scope.launch { syncInternal(silent = true) }
    }

    private fun uid(prefix: String): String {
        val ts = System.currentTimeMillis().toString(36)
        val rnd = Random.nextInt(1000, 9999).toString(36)
        return "$prefix$ts$rnd"
    }

    private fun nowIso(): String = Instant.now().toString()

    private fun putOp(table: String, row: JSONObject): JSONObject =
        JSONObject().put("op", "put").put("t", table).put("row", row)

    private fun delOp(table: String, id: String): JSONObject =
        JSONObject().put("op", "del").put("t", table).put("id", id)

    fun mtCfg(m: MatchRow): Pair<Int, Int> {
        val ev = _state.value.snapshot.events[m.rencontre]
        val rx = Regex("^(\\d)x(\\d*)$").find(ev?.mitemps.orEmpty())
        val n = rx?.groupValues?.get(1)?.toIntOrNull() ?: 2
        val min = rx?.groupValues?.get(2)?.toIntOrNull() ?: 0
        return n to min
    }

    fun elapsedMs(m: MatchRow, now: Long = System.currentTimeMillis()): Long {
        val c = m.chrono
        if (c.start == 0L) return 0L
        val end = c.end ?: c.paused ?: now
        return max(0L, end - c.start - c.off)
    }

    fun curMinute(m: MatchRow, now: Long = System.currentTimeMillis()): Int {
        val c = m.chrono
        val (_, cfgMin) = mtCfg(m)
        val before = if (c.half == 2) (if (cfgMin > 0) cfgMin * 60000L else c.h1) else 0L
        return ((before + elapsedMs(m, now)) / 60000L).toInt() + 1
    }

    private fun updateMatchLocal(mid: String, transform: (MatchRow) -> MatchRow): MatchRow? {
        val snap = _state.value.snapshot
        val old = snap.matches[mid] ?: return null
        val updated = transform(old)
        val nextMatches = snap.matches.toMutableMap().apply { put(mid, updated) }
        _state.value = _state.value.copy(snapshot = snap.copy(matches = nextMatches))
        return updated
    }

    fun kickoff(mid: String) {
        val m = updateMatchLocal(mid) { old ->
            val ch = ChronoState(start = System.currentTimeMillis(), half = 1)
            val initHist = if (old.compo.hist.isNotEmpty()) old.compo.hist
            else listOf(CompoHistItem(min = 0, formation = old.compo.formation, places = old.compo.places))
            old.copy(statut = "en_cours", chrono = ch, compo = old.compo.copy(hist = initHist))
        } ?: return
        val row = JSONObject()
            .put("id", m.id)
            .put("statut", "en_cours")
            .put("chrono", m.chrono.toJson())
            .put("compo", m.compo.toJson())
        enqueueAndSync(mid, listOf(putOp("Matchs", row)))
        showToast("Coup d'envoi !")
    }

    fun addGoal(mid: String, camp: String, buteurId: String = "", passeurId: String = "", special: String = "") {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        val min = if (m0.chrono.start > 0L) curMinute(m0) else 1
        val gid = uid("B")
        val goal = GoalRow(
            id = gid, match = mid, camp = camp, minute = min,
            buteur = buteurId, passeur = passeurId, special = special, creeLe = nowIso()
        )
        val nextGoals = snap0.goals.toMutableMap().apply { put(gid, goal) }
        val bp = nextGoals.values.count { it.match == mid && it.camp == "nous" }
        val bc = nextGoals.values.count { it.match == mid && it.camp == "eux" }
        val updated = m0.copy(butsPour = bp, butsContre = bc)
        val nextMatches = snap0.matches.toMutableMap().apply { put(mid, updated) }
        _state.value = _state.value.copy(snapshot = snap0.copy(matches = nextMatches, goals = nextGoals))

        val mRow = JSONObject().put("id", mid).put("butsPour", bp).put("butsContre", bc)
        enqueueAndSync(mid, listOf(putOp("Buts", goal.toJson()), putOp("Matchs", mRow)))

        val msg = when {
            camp == "eux" -> "But adverse ($bp–$bc)"
            special == "csc" -> "CSC adverse ($bp–$bc)"
            buteurId.isEmpty() -> "But marqué ($bp–$bc)"
            else -> {
                val bn = snap0.players[buteurId]?.nom ?: "But"
                val pn = if (passeurId.isNotEmpty()) snap0.players[passeurId]?.nom else null
                if (pn != null) "But $bn · PD $pn" else "But $bn !"
            }
        }
        showToast(msg)
    }

    fun undoLastGoal(mid: String) {
        val snap0 = _state.value.snapshot
        val last = snap0.goals.values
            .filter { it.match == mid }
            .maxWithOrNull(compareBy<GoalRow> { it.creeLe }.thenBy { it.minute })
        if (last == null) {
            showToast("Aucun but à annuler")
            return
        }
        deleteGoal(mid, last.id, toastPrefix = "VAR : but annulé")
    }

    fun deleteGoal(mid: String, goalId: String, toastPrefix: String = "But supprimé") {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        if (!snap0.goals.containsKey(goalId)) return
        val nextGoals = snap0.goals.toMutableMap().apply { remove(goalId) }
        val bp = nextGoals.values.count { it.match == mid && it.camp == "nous" }
        val bc = nextGoals.values.count { it.match == mid && it.camp == "eux" }
        val nextMatches = snap0.matches.toMutableMap().apply { put(mid, m0.copy(butsPour = bp, butsContre = bc)) }
        _state.value = _state.value.copy(snapshot = snap0.copy(matches = nextMatches, goals = nextGoals))

        val mRow = JSONObject().put("id", mid).put("butsPour", bp).put("butsContre", bc)
        enqueueAndSync(mid, listOf(delOp("Buts", goalId), putOp("Matchs", mRow)))
        showToast("$toastPrefix ($bp–$bc)")
    }

    fun swapGoalkeeper(mid: String, newGkId: String) {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        val oldPlaces = m0.compo.places.toMutableMap()
        val oldGk = oldPlaces["0"]
        if (oldGk == newGkId) {
            showToast("${snap0.players[newGkId]?.nom ?: "?"} est déjà GB")
            return
        }
        val newGkSlot = oldPlaces.entries.firstOrNull { it.value == newGkId }?.key
        if (newGkSlot != null && oldGk != null) oldPlaces[newGkSlot] = oldGk
        else if (newGkSlot != null) oldPlaces.remove(newGkSlot)
        oldPlaces["0"] = newGkId

        val min = if (m0.chrono.start > 0L) curMinute(m0) else 0
        val histBase = m0.compo.hist.ifEmpty {
            listOf(CompoHistItem(min = 0, formation = m0.compo.formation, places = m0.compo.places))
        }
        val ev = CompoEvent(kind = "gk", outId = oldGk, inId = newGkId)
        val nextHist = histBase + CompoHistItem(min = min, formation = m0.compo.formation, places = oldPlaces, evs = listOf(ev))
        val nextCompo = m0.compo.copy(places = oldPlaces, hist = nextHist)
        updateMatchLocal(mid) { it.copy(compo = nextCompo) }
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("compo", nextCompo.toJson()))))
        showToast("🧤 GB : ${snap0.players[newGkId]?.nom ?: "?"}")
    }

    fun substitutePlayers(mid: String, playerAId: String, playerBId: String) {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        val places = m0.compo.places.toMutableMap()
        val slotA = places.entries.firstOrNull { it.value == playerAId }?.key
        val slotB = places.entries.firstOrNull { it.value == playerBId }?.key

        val outId: String
        val inId: String
        when {
            slotA != null && slotB == null -> { outId = playerAId; inId = playerBId; places[slotA] = inId }
            slotB != null && slotA == null -> { outId = playerBId; inId = playerAId; places[slotB] = inId }
            slotA != null && slotB != null -> {
                // Les deux sont sur le terrain : on échange leurs postes !
                places[slotA] = playerBId; places[slotB] = playerAId
                outId = playerAId; inId = playerBId
            }
            else -> { showToast("Aucun des 2 n'est sur le terrain"); return }
        }
        val min = if (m0.chrono.start > 0L) curMinute(m0) else 0
        val histBase = m0.compo.hist.ifEmpty {
            listOf(CompoHistItem(min = 0, formation = m0.compo.formation, places = m0.compo.places))
        }
        val evKind = if (slotA == "0" || slotB == "0") "gk" else "sub"
        val ev = CompoEvent(kind = evKind, outId = outId, inId = inId)
        val nextHist = histBase + CompoHistItem(min = min, formation = m0.compo.formation, places = places, evs = listOf(ev))
        val nextCompo = m0.compo.copy(places = places, hist = nextHist)
        updateMatchLocal(mid) { it.copy(compo = nextCompo) }
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("compo", nextCompo.toJson()))))
        val outN = snap0.players[outId]?.nom ?: "?"
        val inN = snap0.players[inId]?.nom ?: "?"
        showToast("🔄 $outN ▼ / $inN ▲")
    }

    fun swapPitchSlots(mid: String, slotA: String, slotB: String) {
        if (slotA == slotB) return
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        val places = m0.compo.places.toMutableMap()
        val pA = places[slotA] ?: return
        val pB = places[slotB] ?: return
        places[slotA] = pB
        places[slotB] = pA

        val min = if (m0.chrono.start > 0L) curMinute(m0) else 0
        val histBase = m0.compo.hist.ifEmpty {
            listOf(CompoHistItem(min = 0, formation = m0.compo.formation, places = m0.compo.places))
        }
        val evKind = if (slotA == "0" || slotB == "0") "gk" else "pos"
        val ev = if (slotA == "0") CompoEvent(kind = evKind, outId = pA, inId = pB)
        else if (slotB == "0") CompoEvent(kind = evKind, outId = pB, inId = pA)
        else CompoEvent(kind = evKind, outId = pA, inId = pB)

        val nextHist = histBase + CompoHistItem(min = min, formation = m0.compo.formation, places = places, evs = listOf(ev))
        val nextCompo = m0.compo.copy(places = places, hist = nextHist)
        updateMatchLocal(mid) { it.copy(compo = nextCompo) }
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("compo", nextCompo.toJson()))))

        if (slotA == "0" || slotB == "0") {
            val newGk = snap0.players[places["0"]]?.nom ?: "?"
            showToast("🧤 GB : $newGk")
        } else {
            val nA = snap0.players[pA]?.nom ?: "?"
            val nB = snap0.players[pB]?.nom ?: "?"
            showToast("🔁 $nA ↔ $nB")
        }
    }

    fun changeFormation(mid: String, newForm: String) {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        if (m0.compo.formation == newForm) return
        val min = if (m0.chrono.start > 0L) curMinute(m0) else 0
        val histBase = m0.compo.hist.ifEmpty {
            listOf(CompoHistItem(min = 0, formation = m0.compo.formation, places = m0.compo.places))
        }
        val ev = CompoEvent(kind = "form")
        val nextHist = histBase + CompoHistItem(min = min, formation = newForm, places = m0.compo.places, evs = listOf(ev))
        val nextCompo = m0.compo.copy(formation = newForm, hist = nextHist)
        updateMatchLocal(mid) { it.copy(compo = nextCompo) }
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("compo", nextCompo.toJson()))))
        showToast("📐 Formation : $newForm")
    }

    fun togglePause(mid: String) {
        val m = updateMatchLocal(mid) { old ->
            val c = old.chrono
            if (c.start == 0L || c.mt) return@updateMatchLocal old
            val now = System.currentTimeMillis()
            val nextC = if (c.paused == null) c.copy(paused = now)
            else c.copy(paused = null, off = c.off + max(0L, now - c.paused))
            old.copy(chrono = nextC)
        } ?: return
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("chrono", m.chrono.toJson()))))
        showToast(if (m.chrono.paused != null) "Chrono en pause" else "Chrono repris")
    }

    fun halfTime(mid: String) {
        val m = updateMatchLocal(mid) { old ->
            val el = elapsedMs(old)
            old.copy(chrono = old.chrono.copy(mt = true, h1 = el, paused = null))
        } ?: return
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("chrono", m.chrono.toJson()))))
        showToast("Mi-temps !")
    }

    fun startSecondHalf(mid: String) {
        val m = updateMatchLocal(mid) { old ->
            old.copy(chrono = ChronoState(start = System.currentTimeMillis(), half = 2, h1 = old.chrono.h1))
        } ?: return
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("chrono", m.chrono.toJson()))))
        showToast("2e mi-temps lancée !")
    }

    fun startShootout(mid: String, n: Int, first: String = "nous") {
        val tab = TabState(nous = 0, eux = 0, n = n.coerceIn(1, 10), first = if (first == "eux") "eux" else "nous")
        updateMatchLocal(mid) { it.copy(tab = tab) } ?: return
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("tab", tab.toJson()))))
        showToast("🎯 TAB : ${tab.n} tireurs")
    }

    fun addShootoutShot(mid: String, camp: String, tireurId: String, gardienId: String, ok: Boolean, round: Int) {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        val curTab = m0.tab ?: TabState()
        val shot = TabShot(camp = camp, tireur = tireurId, gardien = gardienId, ok = ok, r = round)
        val nextTirs = curTab.tirs + shot
        val nous = nextTirs.count { it.camp == "nous" && it.ok }
        val eux = nextTirs.count { it.camp == "eux" && it.ok }
        val nextTab = curTab.copy(nous = nous, eux = eux, tirs = nextTirs)
        updateMatchLocal(mid) { it.copy(tab = nextTab) }
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("tab", nextTab.toJson()))))
        showToast("${if (ok) "⚽ BUT" else "🧤 ARRÊT"} ($nous–$eux)")
    }

    fun undoShootoutShot(mid: String) {
        val snap0 = _state.value.snapshot
        val m0 = snap0.matches[mid] ?: return
        val curTab = m0.tab ?: return
        if (curTab.tirs.isEmpty()) return
        val nextTirs = curTab.tirs.dropLast(1)
        val nous = nextTirs.count { it.camp == "nous" && it.ok }
        val eux = nextTirs.count { it.camp == "eux" && it.ok }
        val nextTab = curTab.copy(nous = nous, eux = eux, tirs = nextTirs)
        updateMatchLocal(mid) { it.copy(tab = nextTab) }
        enqueueAndSync(mid, listOf(putOp("Matchs", JSONObject().put("id", mid).put("tab", nextTab.toJson()))))
        showToast("↩ Tir annulé ($nous–$eux)")
    }

    fun pauseIfRunning(mid: String) {
        val m0 = _state.value.snapshot.matches[mid] ?: return
        if (m0.chrono.start > 0L && m0.chrono.paused == null && !m0.chrono.mt) {
            togglePause(mid)
        }
    }

    fun finishMatch(mid: String) {
        val m = updateMatchLocal(mid) { old ->
            val endTs = old.chrono.end ?: old.chrono.paused ?: System.currentTimeMillis()
            old.copy(statut = "termine", chrono = old.chrono.copy(end = endTs, paused = null, mt = false))
        } ?: return
        val row = JSONObject()
            .put("id", mid)
            .put("statut", "termine")
            .put("chrono", m.chrono.toJson())
            .put("butsPour", m.butsPour)
            .put("butsContre", m.butsContre)
        if (m.tab != null) row.put("tab", m.tab.toJson())
        enqueueAndSync(mid, listOf(putOp("Matchs", row)))
        val tabTxt = m.tab?.let { " · TAB ${it.nous}–${it.eux}" }.orEmpty()
        showToast("🏁 Final : ${m.butsPour}–${m.butsContre}$tabTxt")
    }
}
