package fr.danslalucarne.wear

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.RecognizerIntent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import androidx.wear.compose.foundation.rotary.rotaryScrollable
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CompactChip
import androidx.wear.compose.material.HorizontalPageIndicator
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PageIndicatorState
import androidx.wear.compose.material.Text
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val BgDeep = Color(0xFF091326)
private val CardBg = Color(0xFF15294A)
private val UsdfGold = Color(0xFFE5D52B)
private val WinGreen = Color(0xFF28B463)
private val WinText = Color(0xFF4CD08A)
private val LossRed = Color(0xFFC62828)
private val Muted = Color(0xFF9EB3D4)
private val HtBg = Color(0xFF5C3B09)
private val HtText = Color(0xFFF6B93B)
private val TabPurple = Color(0xFF3D2466)
private val TabPurpleTxt = Color(0xFFE0C3FC)

class MainActivity : ComponentActivity() {
    private lateinit var repo: MatchRepository

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        repo = MatchRepository(this)
        intent?.getStringExtra("code")?.takeIf { it.length >= 8 }?.let { repo.connectWithCode(it) }

        setContent {
            MaterialTheme {
                val st by repo.state.collectAsStateWithLifecycle()
                val activeMatch = st.activeMatchId?.let { st.snapshot.matches[it] }

                DisposableEffect(activeMatch?.statut) {
                    if (activeMatch?.statut == "en_cours") {
                        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    } else {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    }
                    onDispose { window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
                }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(BgDeep)
                ) {
                    when {
                        !st.configured -> SetupScreen(
                            loading = st.loading,
                            error = st.error,
                            onConnect = { repo.connectWithCode(it) }
                        )
                        activeMatch == null -> MatchListScreen(
                            state = st,
                            onPick = { repo.openMatch(it) },
                            onStartDemo = { repo.startDemoMatch() },
                            onRefresh = { repo.refreshNow() },
                            onLogout = { repo.disconnect() }
                        )
                        else -> MatchRemotePager(
                            state = st,
                            match = activeMatch,
                            repo = repo,
                            onBack = { repo.openMatch(null) }
                        )
                    }

                    st.toast?.let { msg ->
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopCenter)
                                .padding(top = 8.dp, start = 18.dp, end = 18.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color(0xEE1A365D))
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = msg,
                                color = UsdfGold,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        repo.stopLivePolling()
        super.onDestroy()
    }
}

private fun haptic(context: Context, strong: Boolean = false) {
    runCatching {
        val v = if (Build.VERSION.SDK_INT >= 31) {
            (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
        v.vibrate(VibrationEffect.createOneShot(if (strong) 90L else 35L, VibrationEffect.DEFAULT_AMPLITUDE))
    }
}

private fun formatClock(ms: Long): String {
    val s = (ms / 1000L).coerceAtLeast(0L)
    return "%02d:%02d".format(s / 60L, s % 60L)
}

private fun formatShortDate(isoDate: String, heure: String): String {
    if (isoDate.isBlank()) return heure.ifBlank { "Prévu" }
    val parts = isoDate.split("-")
    if (parts.size != 3) return if (heure.isNotBlank()) "$isoDate · $heure" else isoDate
    val months = arrayOf("jan.", "fév.", "mar.", "avr.", "mai", "juin", "juil.", "août", "sep.", "oct.", "nov.", "déc.")
    val mIdx = ((parts[1].toIntOrNull() ?: 1) - 1).coerceIn(0, 11)
    val day = parts[2].toIntOrNull() ?: 1
    val dTxt = "$day ${months[mIdx]}"
    return if (heure.isNotBlank()) "$dTxt · $heure" else dTxt
}

@Composable
private fun SetupScreen(loading: Boolean, error: String?, onConnect: (String) -> Unit) {
    var code by remember { mutableStateOf("") }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("DANS LA LUCARNE", color = UsdfGold, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
        Spacer(Modifier.height(6.dp))
        Text("Code Admin / Coach", color = Color.White, fontSize = 11.sp)
        Spacer(Modifier.height(6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(CardBg)
                .padding(horizontal = 10.dp, vertical = 8.dp)
        ) {
            BasicTextField(
                value = code,
                onValueChange = { code = it },
                singleLine = true,
                textStyle = TextStyle(color = Color.White, fontSize = 13.sp, textAlign = TextAlign.Center),
                modifier = Modifier.fillMaxWidth()
            )
        }
        error?.let {
            Spacer(Modifier.height(4.dp))
            Text(it, color = Color(0xFFFF786E), fontSize = 10.sp, textAlign = TextAlign.Center)
        }
        Spacer(Modifier.height(8.dp))
        CompactChip(
            label = { Text(if (loading) "Connexion..." else "Valider", fontWeight = FontWeight.Bold) },
            onClick = { onConnect(code) },
            enabled = !loading,
            colors = ChipDefaults.primaryChipColors(backgroundColor = WinGreen, contentColor = Color.White)
        )
    }
}

@Composable
private fun MatchListScreen(
    state: WatchUiState,
    onPick: (String) -> Unit,
    onStartDemo: () -> Unit,
    onRefresh: () -> Unit,
    onLogout: () -> Unit
) {
    val listState = rememberLazyListState()
    val focusRequester = remember { FocusRequester() }

    // Uniquement en_cours et prochains matchs prévus (matchs terminés masqués !)
    // Tri chronologique : EN DIRECT d'abord, puis date ↑, heure ↑, ordre ↑
    val upcomingMatches = remember(state.snapshot) {
        state.snapshot.matches.values
            .filter { it.id != DEMO_MATCH_ID && (it.statut == "en_cours" || it.statut == "prevu") }
            .sortedWith(
                compareBy<MatchRow> { if (it.statut == "en_cours") 0 else 1 }
                    .thenBy { state.snapshot.events[it.rencontre]?.date.orEmpty().ifBlank { "9999-99-99" } }
                    .thenBy { state.snapshot.events[it.rencontre]?.heure.orEmpty().ifBlank { "99:99" } }
                    .thenBy { it.ordre }
            )
    }

    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    LazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .rotaryScrollable(RotaryScrollableDefaults.behavior(listState), focusRequester)
            .focusable(),
        contentPadding = PaddingValues(top = 22.dp, bottom = 30.dp, start = 16.dp, end = 16.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        item {
            Text(
                text = state.snapshot.clubAbrev,
                color = UsdfGold,
                fontSize = 12.5.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
        item {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(CardBg)
                    .clickable { onRefresh() }
                    .padding(horizontal = 12.dp, vertical = 5.dp)
            ) {
                Text(
                    if (state.syncing) "Synchro..." else "↻ Actualiser" + if (state.pendingOps > 0) " (${state.pendingOps})" else "",
                    color = Color.White,
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
        if (state.role == "admin") {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color(0xFF3A3114))
                        .clickable { onStartDemo() }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text("🧪 Match d'essai", color = UsdfGold, fontWeight = FontWeight.ExtraBold, fontSize = 11.5.sp)
                    Text("Admin uniquement · local", color = Color(0xFFD6C78A), fontSize = 9.5.sp)
                }
            }
        }
        if (upcomingMatches.isEmpty()) {
            item {
                Text(
                    "Pas de match aujourd'hui",
                    color = Muted,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(vertical = 8.dp)
                )
            }
        } else {
            items(upcomingMatches, key = { it.id }) { m ->
                val isLive = m.statut == "en_cours"
                val ev = state.snapshot.events[m.rencontre]
                val sub = if (isLive) "● EN DIRECT · ${m.butsPour}–${m.butsContre}"
                else formatShortDate(ev?.date.orEmpty(), ev?.heure.orEmpty())
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(if (isLive) Color(0xFF174A32) else CardBg)
                        .clickable { onPick(m.id) }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text("vs ${m.adversaire}", color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    Text(sub, color = if (isLive) WinText else Muted, fontSize = 10.sp)
                }
            }
        }
        item {
            Spacer(Modifier.height(4.dp))
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color(0xFF2B1D24))
                    .clickable { onLogout() }
                    .padding(horizontal = 12.dp, vertical = 4.dp)
            ) {
                Text("Changer code", color = Color.White, fontSize = 9.5.sp)
            }
        }
    }
}

private sealed class ActiveOverlay {
    data object None : ActiveOverlay()
    data class PickScorer(val showBench: Boolean = false) : ActiveOverlay()
    data class PickAssist(val scorerId: String, val showBench: Boolean = false) : ActiveOverlay()
    data class PickGk(val showBench: Boolean = false) : ActiveOverlay()
    data object PickSubOut : ActiveOverlay()
    data class PickSubIn(val outId: String) : ActiveOverlay()
    data object PickFormation : ActiveOverlay()
    data class TabShootout(val fromFinish: Boolean = false) : ActiveOverlay()
    data object GoalsList : ActiveOverlay()
}

private data class GoalListEntry(
    val goal: GoalRow,
    val scoreAfter: String
)

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun MatchRemotePager(
    state: WatchUiState,
    match: MatchRow,
    repo: MatchRepository,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val pagerState = rememberPagerState(initialPage = 0, pageCount = { 3 })
    val scope = rememberCoroutineScope()
    var overlay by remember { mutableStateOf<ActiveOverlay>(ActiveOverlay.None) }

    val jumpToScore: () -> Unit = {
        overlay = ActiveOverlay.None
        scope.launch { pagerState.scrollToPage(0) }
    }

    val squadPlayers = remember(match.compo.joueurs, state.snapshot.players) {
        val list = match.compo.joueurs.mapNotNull { state.snapshot.players[it] }.distinctBy { it.id }
        if (list.isNotEmpty()) list else state.snapshot.players.values.sortedBy { it.nom }
    }
    val onPitchIds = remember(match.compo.places) { match.compo.places.values.toSet() }
    val gkId = match.compo.places["0"]
    val pitchPlayers = remember(squadPlayers, onPitchIds) { squadPlayers.filter { it.id in onPitchIds } }
    val benchPlayers = remember(squadPlayers, onPitchIds) { squadPlayers.filter { it.id !in onPitchIds } }

    val goalEntries = remember(state.snapshot.goals, match.id) {
        val chronoGoals = state.snapshot.goals.values
            .filter { it.match == match.id }
            .sortedWith(compareBy<GoalRow> { it.creeLe }.thenBy { it.minute })
        var bp = 0
        var bc = 0
        chronoGoals.map { g ->
            if (g.camp == "nous") bp++ else bc++
            GoalListEntry(g, "$bp–$bc")
        }.reversed()
    }

    val handleFinishTap: () -> Unit = {
        if (match.butsPour == match.butsContre && match.tab == null) {
            repo.pauseIfRunning(match.id)
            haptic(context, true)
            overlay = ActiveOverlay.TabShootout(fromFinish = true)
            repo.showVoiceFeedback("Égalité : TAB ou Nul")
        } else {
            haptic(context, true)
            repo.finishMatch(match.id)
        }
    }

    val voicePrompt = if (pagerState.currentPage == 1) {
        "Ex: Changement Luca par Owen · ou gardien Ayoub"
    } else {
        "Ex: But Paul passe Maxime · ou « pour eux »"
    }

    val launchSpeech = rememberVoiceLauncher(
        context = context,
        prompt = voicePrompt,
        onResult = { phrase ->
            val cmd = VoiceParser.parse(phrase, squadPlayers)
            when (cmd) {
                is VoiceCommand.GoalUs -> {
                    haptic(context, true)
                    repo.addGoal(match.id, "nous", cmd.scorerId, cmd.assistId.orEmpty())
                }
                VoiceCommand.GoalCsc -> {
                    haptic(context, true)
                    repo.addGoal(match.id, "nous", special = "csc")
                }
                VoiceCommand.GoalOpp -> {
                    haptic(context, true)
                    repo.addGoal(match.id, "eux")
                }
                is VoiceCommand.SwapGk -> {
                    haptic(context, true)
                    repo.swapGoalkeeper(match.id, cmd.newGkId)
                }
                is VoiceCommand.Sub -> {
                    haptic(context, true)
                    repo.substitutePlayers(match.id, cmd.playerAId, cmd.playerBId)
                }
                VoiceCommand.Pause -> repo.togglePause(match.id)
                VoiceCommand.Resume -> repo.togglePause(match.id)
                VoiceCommand.HalfTime -> repo.halfTime(match.id)
                VoiceCommand.UndoGoal -> repo.undoLastGoal(match.id)
                VoiceCommand.FinishMatch -> handleFinishTap()
                is VoiceCommand.Unknown -> {
                    haptic(context, false)
                    repo.showVoiceFeedback("🎙️ « ${cmd.raw.take(22)} » ?")
                    overlay = if (pagerState.currentPage == 1) ActiveOverlay.PickGk() else ActiveOverlay.PickScorer()
                }
            }
        }
    )

    val pitchResolvedCount = match.compo.places.values.count { state.snapshot.players.containsKey(it) }
    val canUsePitch = WatchFormations.slotsFor(match.format, match.compo.formation).isNotEmpty() && pitchResolvedCount >= 2

    when (val ov = overlay) {
        is ActiveOverlay.PickScorer -> {
            if (canUsePitch && !ov.showBench) {
                PitchPickerOverlay(
                    title = "Buteur ?",
                    format = match.format,
                    formation = match.compo.formation,
                    places = match.compo.places,
                    players = state.snapshot.players,
                    benchCount = benchPlayers.size,
                    topAction = "CSC adverse" to {
                        haptic(context, true)
                        repo.addGoal(match.id, "nous", special = "csc")
                        overlay = ActiveOverlay.None
                    },
                    onBenchClick = { overlay = ActiveOverlay.PickScorer(showBench = true) },
                    onPick = { p -> overlay = ActiveOverlay.PickAssist(p.id) },
                    onCancel = { overlay = ActiveOverlay.None }
                )
            } else {
                PlayerPickerOverlay(
                    title = if (ov.showBench) "Buteur ? · Banc" else "Buteur ?",
                    players = if (ov.showBench) benchPlayers else squadPlayers,
                    tagFor = { if (ov.showBench) "BANC" else if (it.id == gkId) "GB" else null },
                    topAction = if (ov.showBench) {
                        "‹ Terrain" to { overlay = ActiveOverlay.PickScorer(showBench = false) }
                    } else {
                        "CSC adverse" to {
                            haptic(context, true)
                            repo.addGoal(match.id, "nous", special = "csc")
                            overlay = ActiveOverlay.None
                        }
                    },
                    onPick = { p -> overlay = ActiveOverlay.PickAssist(p.id) },
                    onCancel = { overlay = ActiveOverlay.None }
                )
            }
            return
        }
        is ActiveOverlay.PickAssist -> {
            if (canUsePitch && !ov.showBench) {
                PitchPickerOverlay(
                    title = "Passeur ?",
                    format = match.format,
                    formation = match.compo.formation,
                    places = match.compo.places,
                    players = state.snapshot.players,
                    benchCount = benchPlayers.size,
                    disabledId = ov.scorerId,
                    badgeId = ov.scorerId,
                    topAction = "Sans passe" to {
                        haptic(context, true)
                        repo.addGoal(match.id, "nous", buteurId = ov.scorerId)
                        overlay = ActiveOverlay.None
                    },
                    onBenchClick = { overlay = ActiveOverlay.PickAssist(ov.scorerId, showBench = true) },
                    onPick = { p ->
                        haptic(context, true)
                        repo.addGoal(match.id, "nous", buteurId = ov.scorerId, passeurId = p.id)
                        overlay = ActiveOverlay.None
                    },
                    onCancel = { overlay = ActiveOverlay.None }
                )
            } else {
                PlayerPickerOverlay(
                    title = if (ov.showBench) "Passeur ? · Banc" else "Passeur ?",
                    players = (if (ov.showBench) benchPlayers else squadPlayers).filter { it.id != ov.scorerId },
                    tagFor = { if (ov.showBench) "BANC" else if (it.id == gkId) "GB" else null },
                    topAction = if (ov.showBench) {
                        "‹ Terrain" to { overlay = ActiveOverlay.PickAssist(ov.scorerId, showBench = false) }
                    } else {
                        "Sans passe" to {
                            haptic(context, true)
                            repo.addGoal(match.id, "nous", buteurId = ov.scorerId)
                            overlay = ActiveOverlay.None
                        }
                    },
                    onPick = { p ->
                        haptic(context, true)
                        repo.addGoal(match.id, "nous", buteurId = ov.scorerId, passeurId = p.id)
                        overlay = ActiveOverlay.None
                    },
                    onCancel = { overlay = ActiveOverlay.None }
                )
            }
            return
        }
        is ActiveOverlay.PickGk -> {
            if (canUsePitch && !ov.showBench) {
                PitchPickerOverlay(
                    title = "Nouveau GB ?",
                    format = match.format,
                    formation = match.compo.formation,
                    places = match.compo.places,
                    players = state.snapshot.players,
                    benchCount = benchPlayers.size,
                    disabledId = gkId,
                    onBenchClick = { overlay = ActiveOverlay.PickGk(showBench = true) },
                    onPick = { p ->
                        haptic(context, true)
                        repo.swapGoalkeeper(match.id, p.id)
                        jumpToScore() // Retour direct à l'écran 1 !
                    },
                    onCancel = { overlay = ActiveOverlay.None }
                )
            } else {
                PlayerPickerOverlay(
                    title = if (ov.showBench) "Nouveau GB ? · Banc" else "Nouveau GB ?",
                    players = if (ov.showBench) benchPlayers else squadPlayers,
                    tagFor = { if (it.id == gkId) "ACTUEL" else if (it.id in onPitchIds) "TERRAIN" else "BANC" },
                    topAction = if (ov.showBench) {
                        "‹ Terrain" to { overlay = ActiveOverlay.PickGk(showBench = false) }
                    } else null,
                    onPick = { p ->
                        haptic(context, true)
                        repo.swapGoalkeeper(match.id, p.id)
                        jumpToScore() // Retour direct à l'écran 1 !
                    },
                    onCancel = { overlay = ActiveOverlay.None }
                )
            }
            return
        }
        ActiveOverlay.PickSubOut -> {
            if (canUsePitch) {
                PitchPickerOverlay(
                    title = "Tactique · ${match.compo.formation}",
                    format = match.format,
                    formation = match.compo.formation,
                    places = match.compo.places,
                    players = state.snapshot.players,
                    clickableFormation = true,
                    dragMode = true,
                    bottomLabel = "✓ Valider",
                    bottomIsPrimary = true,
                    onFormationClick = { overlay = ActiveOverlay.PickFormation },
                    onSwapSlots = { sA, sB ->
                        haptic(context, true)
                        repo.swapPitchSlots(match.id, sA, sB)
                    },
                    onPick = { p -> overlay = ActiveOverlay.PickSubIn(p.id) },
                    onCancel = { jumpToScore() } // ✓ Valider → retour direct à l'écran 1 !
                )
            } else {
                val outCandidates = if (pitchPlayers.isNotEmpty()) pitchPlayers else squadPlayers
                PlayerPickerOverlay(
                    title = "Sortant · Terrain (${outCandidates.size})",
                    players = outCandidates,
                    tagFor = { if (it.id == gkId) "GB" else "TERRAIN" },
                    topAction = "Formation : ${match.compo.formation} ▾" to { overlay = ActiveOverlay.PickFormation },
                    onPick = { p -> overlay = ActiveOverlay.PickSubIn(p.id) },
                    onCancel = { jumpToScore() },
                    cancelLabel = "✓ Valider"
                )
            }
            return
        }
        ActiveOverlay.PickFormation -> {
            FormationPickerOverlay(
                format = match.format,
                currentFormation = match.compo.formation,
                onPick = { f ->
                    haptic(context, true)
                    repo.changeFormation(match.id, f)
                    overlay = ActiveOverlay.PickSubOut
                },
                onCancel = { overlay = ActiveOverlay.PickSubOut }
            )
            return
        }
        is ActiveOverlay.PickSubIn -> {
            val inCandidates = if (benchPlayers.isNotEmpty()) benchPlayers else squadPlayers.filter { it.id != ov.outId }
            val outName = state.snapshot.players[ov.outId]?.nom ?: "?"
            PlayerPickerOverlay(
                title = "Entrant pour $outName (${inCandidates.size})",
                players = inCandidates,
                tagFor = { if (it.id in onPitchIds) "ÉCHANGE" else "BANC" },
                topAction = null,
                onPick = { p ->
                    haptic(context, true)
                    repo.substitutePlayers(match.id, ov.outId, p.id)
                    overlay = ActiveOverlay.PickSubOut // Reste sur l'écran Tactique !
                },
                onCancel = { overlay = ActiveOverlay.PickSubOut }
            )
            return
        }
        is ActiveOverlay.TabShootout -> {
            TabShootoutOverlay(
                match = match,
                clubAbrev = state.snapshot.clubAbrev,
                squadPlayers = squadPlayers,
                playersMap = state.snapshot.players,
                fromFinish = ov.fromFinish,
                onStart = { n ->
                    haptic(context, true)
                    repo.startShootout(match.id, n)
                },
                onAddShot = { camp, tireurId, gardienId, ok, round ->
                    haptic(context, true)
                    repo.addShootoutShot(match.id, camp, tireurId, gardienId, ok, round)
                },
                onUndo = {
                    haptic(context, false)
                    repo.undoShootoutShot(match.id)
                },
                onFinishMatch = {
                    haptic(context, true)
                    repo.finishMatch(match.id)
                    jumpToScore()
                },
                onCloseToScore = { jumpToScore() },
                onCancel = { overlay = ActiveOverlay.None }
            )
            return
        }
        ActiveOverlay.GoalsList -> {
            GoalsListOverlay(
                goals = goalEntries,
                players = state.snapshot.players,
                onDelete = { gid ->
                    haptic(context, true)
                    repo.deleteGoal(match.id, gid)
                },
                onClose = { overlay = ActiveOverlay.None }
            )
            return
        }
        ActiveOverlay.None -> Unit
    }

    val indicatorState = remember {
        object : PageIndicatorState {
            override val pageOffset: Float get() = pagerState.currentPageOffsetFraction
            override val selectedPage: Int get() = pagerState.currentPage
            override val pageCount: Int get() = 3
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        HorizontalPager(state = pagerState, modifier = Modifier.fillMaxSize()) { page ->
            when (page) {
                0 -> ScorePage(
                    match = match,
                    goalCount = goalEntries.size,
                    repo = repo,
                    onKickoff = { haptic(context, true); repo.kickoff(match.id) },
                    onGoalUs = { overlay = ActiveOverlay.PickScorer() },
                    onGoalOpp = { haptic(context, true); repo.addGoal(match.id, "eux") },
                    onTogglePause = {
                        if (match.statut == "en_cours" && !match.chrono.mt) {
                            haptic(context, true)
                            repo.togglePause(match.id)
                        }
                    },
                    onMic = launchSpeech,
                    onVar = { haptic(context, true); repo.undoLastGoal(match.id) },
                    onHalfTime = { haptic(context, true); repo.halfTime(match.id) },
                    onSecondHalf = { haptic(context, true); repo.startSecondHalf(match.id) },
                    onFinish = handleFinishTap
                )
                1 -> RotationsPage(
                    match = match,
                    players = state.snapshot.players,
                    pitchCount = pitchPlayers.size,
                    benchCount = benchPlayers.size,
                    onChangeGk = { overlay = ActiveOverlay.PickGk() },
                    onSub = { overlay = ActiveOverlay.PickSubOut },
                    onMic = launchSpeech
                )
                else -> ControlsPage(
                    match = match,
                    goalCount = goalEntries.size,
                    pendingOps = state.pendingOps,
                    repo = repo,
                    onOpenGoals = { overlay = ActiveOverlay.GoalsList },
                    onOpenTab = { overlay = ActiveOverlay.TabShootout(fromFinish = false) },
                    onFinish = handleFinishTap,
                    onBack = onBack
                )
            }
        }
        HorizontalPageIndicator(
            pageIndicatorState = indicatorState,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 6.dp),
            selectedColor = UsdfGold,
            unselectedColor = Color(0x55FFFFFF)
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ScorePage(
    match: MatchRow,
    goalCount: Int,
    repo: MatchRepository,
    onKickoff: () -> Unit,
    onGoalUs: () -> Unit,
    onGoalOpp: () -> Unit,
    onTogglePause: () -> Unit,
    onMic: () -> Unit,
    onVar: () -> Unit,
    onHalfTime: () -> Unit,
    onSecondHalf: () -> Unit,
    onFinish: () -> Unit
) {
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    val running = match.statut == "en_cours" && match.chrono.paused == null && !match.chrono.mt
    LaunchedEffect(running, match.id) {
        if (!running) {
            nowMs = System.currentTimeMillis()
            return@LaunchedEffect
        }
        while (true) {
            nowMs = System.currentTimeMillis()
            delay(1000L)
        }
    }

    val isDemo = match.id == DEMO_MATCH_ID
    val (mtN, _) = repo.mtCfg(match)
    val tabSuffix = match.tab?.let { " · TAB ${it.nous}–${it.eux}" }.orEmpty()
    val clk = when {
        match.statut == "prevu" -> if (isDemo) "🧪 ESSAI" else "PRÊT"
        match.statut == "termine" -> if (isDemo) "🧪 FINAL" else "FINAL"
        match.chrono.mt -> "MI-TEMPS"
        match.chrono.paused != null -> "PAUSE · ${formatClock(repo.elapsedMs(match, nowMs))}"
        else -> (if (isDemo) "🧪 " else "") + formatClock(repo.elapsedMs(match, nowMs))
    }

    val showHt = match.statut == "en_cours" && mtN == 2 && match.chrono.half == 1 && !match.chrono.mt
    val show2h = match.statut == "en_cours" && match.chrono.mt
    val showFin = match.statut != "termine"

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = (if (isDemo) "$clk · Mode test" else "$clk · ${match.adversaire}") + tabSuffix,
            color = if (isDemo || match.chrono.paused != null) UsdfGold else Muted,
            fontSize = 10.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(14.dp))
                .combinedClickable(
                    onClick = {},
                    onLongClick = onTogglePause
                )
                .padding(horizontal = 10.dp, vertical = 1.dp)
        ) {
            Text(
                text = "${match.butsPour} – ${match.butsContre}",
                color = if (match.chrono.paused != null) UsdfGold else Color.White,
                fontSize = 35.sp,
                fontWeight = FontWeight.Black
            )
        }
        Spacer(Modifier.height(3.dp))
        if (match.statut == "prevu") {
            Button(
                onClick = onKickoff,
                modifier = Modifier.fillMaxWidth(0.86f).height(44.dp),
                colors = ButtonDefaults.buttonColors(backgroundColor = WinGreen)
            ) {
                Text("COUP D'ENVOI", fontWeight = FontWeight.ExtraBold, fontSize = 12.5.sp, color = Color.White)
            }
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Button(
                    onClick = onGoalUs,
                    modifier = Modifier.weight(1f).height(42.dp),
                    colors = ButtonDefaults.buttonColors(backgroundColor = WinGreen)
                ) {
                    Text("+ NOUS", fontWeight = FontWeight.ExtraBold, fontSize = 11.5.sp, color = Color.White)
                }
                Button(
                    onClick = onGoalOpp,
                    modifier = Modifier.weight(1f).height(42.dp),
                    colors = ButtonDefaults.buttonColors(backgroundColor = LossRed)
                ) {
                    Text("+ EUX", fontWeight = FontWeight.ExtraBold, fontSize = 11.5.sp, color = Color.White)
                }
            }
            Spacer(Modifier.height(6.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                SmallPillBtn("🎙️ Vocal", CardBg, Color.White, minW = 78, onClick = onMic)
                SmallPillBtn(
                    text = "↩ VAR",
                    bg = if (goalCount > 0) Color(0xFF3A3114) else Color(0xFF1A2233),
                    fg = if (goalCount > 0) UsdfGold else Color(0x66FFFFFF),
                    enabled = goalCount > 0,
                    minW = 78,
                    onClick = onVar
                )
            }
            if (showHt || show2h || showFin) {
                Spacer(Modifier.height(5.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (showHt) {
                        SmallPillBtn("⏱️ Mi-temps", HtBg, HtText, minW = 78, borderColor = HtText.copy(alpha = 0.4f), onClick = onHalfTime)
                    } else if (show2h) {
                        SmallPillBtn("▶️ 2e MT", Color(0xFF174A32), WinText, minW = 78, borderColor = WinText.copy(alpha = 0.45f), onClick = onSecondHalf)
                    }
                    if (showFin) {
                        SmallPillBtn("🏁 Fin", LossRed, Color.White, minW = 78, onClick = onFinish)
                    }
                }
            }
        }
    }
}

@Composable
private fun SmallPillBtn(
    text: String,
    bg: Color,
    fg: Color,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    minW: Int = 0,
    borderColor: Color? = null,
    onClick: () -> Unit
) {
    val base = modifier
        .then(if (minW > 0) Modifier.width(minW.dp) else Modifier)
        .height(27.dp)
        .alpha(if (enabled) 1f else 0.45f)
        .clip(CircleShape)
        .background(bg)
        .then(if (borderColor != null) Modifier.border(1.dp, borderColor, CircleShape) else Modifier)
        .clickable(enabled = enabled) { onClick() }
        .padding(horizontal = 8.dp)
    Box(modifier = base, contentAlignment = Alignment.Center) {
        Text(
            text = text,
            color = fg,
            fontSize = 9.5.sp,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun RotationsPage(
    match: MatchRow,
    players: Map<String, Player>,
    pitchCount: Int,
    benchCount: Int,
    onChangeGk: () -> Unit,
    onSub: () -> Unit,
    onMic: () -> Unit
) {
    val gkName = match.compo.places["0"]?.let { players[it]?.nom } ?: "Non défini"
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 24.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            "🧤 $gkName · ${match.compo.formation}",
            color = UsdfGold,
            fontSize = 11.5.sp,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            "Terrain : $pitchCount · Banc : $benchCount",
            color = Muted,
            fontSize = 9.5.sp
        )
        Spacer(Modifier.height(7.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(35.dp)
                .clip(CircleShape)
                .background(CardBg)
                .clickable { onChangeGk() },
            contentAlignment = Alignment.Center
        ) {
            Text("🧤 Changer GB", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
        }
        Spacer(Modifier.height(5.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(35.dp)
                .clip(CircleShape)
                .background(CardBg)
                .clickable { onSub() },
            contentAlignment = Alignment.Center
        ) {
            Text("🔄 Remplacement", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
        }
        Spacer(Modifier.height(6.dp))
        SmallPillBtn("🎙️ « Changement… »", Color(0xFF1F3B68), Color.White, onClick = onMic)
    }
}

@Composable
private fun ControlsPage(
    match: MatchRow,
    goalCount: Int,
    pendingOps: Int,
    repo: MatchRepository,
    onOpenGoals: () -> Unit,
    onOpenTab: () -> Unit,
    onFinish: () -> Unit,
    onBack: () -> Unit
) {
    val (mtN, _) = repo.mtCfg(match)
    val isDemo = match.id == DEMO_MATCH_ID
    val showPause = match.statut == "en_cours" && !match.chrono.mt
    val showHt = match.statut == "en_cours" && mtN == 2 && match.chrono.half == 1 && !match.chrono.mt
    val show2h = match.statut == "en_cours" && match.chrono.mt
    val showFin = match.statut != "termine"
    val tabLbl = match.tab?.let { "TAB ${it.nous}–${it.eux}" } ?: "TAB"

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            if (isDemo) "🧪 ESSAI LOCAL" else if (pendingOps > 0) "⏳ $pendingOps en attente" else "✓ Synchro OK",
            color = if (isDemo || pendingOps > 0) UsdfGold else WinText,
            fontSize = 9.5.sp,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(5.dp))
        SmallPillBtn(
            text = "📋 Buts ($goalCount)",
            bg = Color(0xFF1F3B68),
            fg = Color.White,
            modifier = Modifier.fillMaxWidth().height(30.dp),
            onClick = onOpenGoals
        )
        Spacer(Modifier.height(4.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            SmallPillBtn(
                text = if (match.chrono.paused != null) "▶️ Reprise" else "⏸️ Pause",
                bg = CardBg,
                fg = Color.White,
                enabled = showPause,
                modifier = Modifier.weight(1f),
                onClick = { repo.togglePause(match.id) }
            )
            SmallPillBtn(
                text = "↩ VAR",
                bg = if (goalCount > 0) Color(0xFF3A3114) else Color(0xFF1A2233),
                fg = if (goalCount > 0) UsdfGold else Color(0x66FFFFFF),
                enabled = goalCount > 0,
                modifier = Modifier.weight(1f),
                onClick = { repo.undoLastGoal(match.id) }
            )
        }
        Spacer(Modifier.height(4.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            SmallPillBtn(
                text = "🎯 $tabLbl",
                bg = TabPurple,
                fg = TabPurpleTxt,
                modifier = Modifier.weight(1f),
                onClick = onOpenTab
            )
            when {
                showHt -> SmallPillBtn("⏱️ Mi-temps", HtBg, HtText, modifier = Modifier.weight(1f), onClick = { repo.halfTime(match.id) })
                show2h -> SmallPillBtn("▶️ 2e MT", Color(0xFF174A32), WinText, modifier = Modifier.weight(1f), onClick = { repo.startSecondHalf(match.id) })
                showFin -> SmallPillBtn("🏁 Fin", LossRed, Color.White, modifier = Modifier.weight(1f), onClick = onFinish)
                else -> SmallPillBtn("Terminé", Color(0xFF1A2233), Muted, enabled = false, modifier = Modifier.weight(1f), onClick = {})
            }
        }
        Spacer(Modifier.height(4.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            if ((showHt || show2h) && showFin) {
                SmallPillBtn("🏁 Fin", LossRed, Color.White, modifier = Modifier.weight(1f), onClick = onFinish)
            } else {
                SmallPillBtn("↻ Synchro", CardBg, Color.White, modifier = Modifier.weight(1f), onClick = { repo.refreshNow() })
            }
            SmallPillBtn("← Matchs", CardBg, Color.White, modifier = Modifier.weight(1f), onClick = onBack)
        }
        if (isDemo) {
            Spacer(Modifier.height(4.dp))
            SmallPillBtn(
                text = "↺ Réinitialiser essai",
                bg = Color(0xFF3A3114),
                fg = UsdfGold,
                onClick = { repo.startDemoMatch() }
            )
        }
    }
}

@Composable
private fun GoalsListOverlay(
    goals: List<GoalListEntry>,
    players: Map<String, Player>,
    onDelete: (String) -> Unit,
    onClose: () -> Unit
) {
    val listState = rememberLazyListState()
    val focusRequester = remember { FocusRequester() }
    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    LazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .background(BgDeep)
            .rotaryScrollable(RotaryScrollableDefaults.behavior(listState), focusRequester)
            .focusable(),
        contentPadding = PaddingValues(top = 24.dp, bottom = 32.dp, start = 16.dp, end = 16.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        item {
            Text(
                "Liste des buts (${goals.size})",
                color = UsdfGold,
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
        if (goals.isEmpty()) {
            item {
                Text("Aucun but marqué", color = Muted, fontSize = 11.sp, textAlign = TextAlign.Center)
            }
        } else {
            item {
                Text("Appui sur un but = supprimer", color = Muted, fontSize = 9.sp, textAlign = TextAlign.Center)
            }
            items(goals, key = { it.goal.id }) { entry ->
                val g = entry.goal
                val isUs = g.camp == "nous"
                val title = when {
                    !isUs -> "But adverse"
                    g.special == "csc" -> "CSC adverse"
                    g.buteur.isNotEmpty() -> players[g.buteur]?.nom ?: "But"
                    else -> "But marqué"
                }
                val assist = if (isUs && g.passeur.isNotEmpty()) {
                    players[g.passeur]?.nom?.let { " · PD $it" }.orEmpty()
                } else ""
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(if (isUs) Color(0xFF174A32) else Color(0xFF4B1D24))
                        .clickable { onDelete(g.id) }
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text("${if (isUs) "⚽" else "🥅"} $title", color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("${g.minute}' · ${entry.scoreAfter}$assist", color = if (isUs) WinText else Color(0xFFFFB4AE), fontSize = 9.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
        item {
            Spacer(Modifier.height(4.dp))
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(CardBg)
                    .clickable { onClose() }
                    .padding(horizontal = 12.dp, vertical = 4.dp)
            ) {
                Text("← Retour", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun PlayerPickerOverlay(
    title: String,
    players: List<Player>,
    tagFor: (Player) -> String?,
    topAction: Pair<String, () -> Unit>?,
    onPick: (Player) -> Unit,
    onCancel: () -> Unit,
    cancelLabel: String = "Annuler"
) {
    val listState = rememberLazyListState()
    val focusRequester = remember { FocusRequester() }
    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    LazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .background(BgDeep)
            .rotaryScrollable(RotaryScrollableDefaults.behavior(listState), focusRequester)
            .focusable(),
        contentPadding = PaddingValues(top = 24.dp, bottom = 32.dp, start = 16.dp, end = 16.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        item {
            Text(
                title,
                color = UsdfGold,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.ExtraBold,
                textAlign = TextAlign.Center,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        topAction?.let { (lbl, act) ->
            item {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color(0xFF2B4C7E))
                        .clickable { act() }
                        .padding(horizontal = 12.dp, vertical = 5.dp)
                ) {
                    Text(lbl, color = Color.White, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        items(players, key = { it.id }) { p ->
            val tag = tagFor(p)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(36.dp)
                    .clip(CircleShape)
                    .background(CardBg)
                    .clickable { onPick(p) }
                    .padding(horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (p.numero.isNotEmpty()) {
                    Box(
                        modifier = Modifier.size(20.dp).clip(CircleShape).background(UsdfGold),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(p.numero, color = BgDeep, fontSize = 9.5.sp, fontWeight = FontWeight.Black)
                    }
                    Spacer(Modifier.width(7.dp))
                }
                Text(
                    p.nom,
                    color = Color.White,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (tag != null) {
                    Spacer(Modifier.width(4.dp))
                    Text(
                        tag,
                        color = if (tag == "GB" || tag == "ACTUEL") UsdfGold else Muted,
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
        item {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(CardBg)
                    .clickable { onCancel() }
                    .padding(horizontal = 12.dp, vertical = 4.dp)
            ) {
                Text(cancelLabel, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun rememberVoiceLauncher(
    context: Context,
    prompt: String,
    onResult: (String) -> Unit
): () -> Unit {
    val curPrompt by rememberUpdatedState(prompt)
    val speechLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { res ->
        val matches = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
        val first = matches?.firstOrNull()?.trim().orEmpty()
        if (first.isNotEmpty()) onResult(first)
    }

    val startSpeech = {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR")
            putExtra(RecognizerIntent.EXTRA_PROMPT, curPrompt)
        }
        runCatching { speechLauncher.launch(intent) }
    }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) startSpeech()
    }

    return {
        val ok = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (ok) startSpeech() else permLauncher.launch(Manifest.permission.RECORD_AUDIO)
    }
}
