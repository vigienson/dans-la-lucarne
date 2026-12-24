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
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.scrollBy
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
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CompactChip
import androidx.wear.compose.material.HorizontalPageIndicator
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PageIndicatorState
import androidx.wear.compose.material.Text
import kotlinx.coroutines.launch

private val BgDeep = Color(0xFF091326)
private val CardBg = Color(0xFF15294A)
private val UsdfGold = Color(0xFFE5D52B)
private val WinGreen = Color(0xFF28B463)
private val WinText = Color(0xFF4CD08A)
private val LossRed = Color(0xFFC62828)
private val Muted = Color(0xFF9EB3D4)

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

                // Garde l'écran allumé uniquement pendant un match en cours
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

                    // Bandeau toast fugace (confirmation but / changement / vocal)
                    st.toast?.let { msg ->
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopCenter)
                                .padding(top = 8.dp, start = 18.dp, end = 18.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color(0xEE1A365D))
                                .padding(horizontal = 10.dp, vertical = 5.dp)
                        ) {
                            Text(
                                text = msg,
                                color = UsdfGold,
                                fontSize = 11.sp,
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
    val listState = rememberScalingLazyListState()
    val focusRequester = remember { FocusRequester() }
    val coroutineScope = rememberCoroutineScope()

    val orderedMatches = remember(state.snapshot) {
        state.snapshot.matches.values.sortedWith(
            compareBy<MatchRow> {
                when (it.statut) {
                    "en_cours" -> 0
                    "prevu" -> 1
                    else -> 2
                }
            }.thenByDescending { state.snapshot.events[it.rencontre]?.date.orEmpty() }
                .thenByDescending { it.ordre }
        ).take(12)
    }

    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    ScalingLazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .onRotaryScrollEvent {
                coroutineScope.launch { listState.scrollBy(it.verticalScrollPixels) }
                true
            }
            .focusRequester(focusRequester)
            .focusable(),
        contentPadding = PaddingValues(top = 24.dp, bottom = 28.dp, start = 14.dp, end = 14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        item {
            Text(
                text = state.snapshot.clubAbrev,
                color = UsdfGold,
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
        item {
            CompactChip(
                onClick = onRefresh,
                label = {
                    Text(
                        if (state.syncing) "Synchro..." else "↻ Actualiser" + if (state.pendingOps > 0) " (${state.pendingOps})" else "",
                        fontSize = 11.sp
                    )
                },
                colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg)
            )
        }
        if (state.role == "admin") {
            item {
                Chip(
                    onClick = onStartDemo,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.chipColors(backgroundColor = Color(0xFF3A3114)),
                    label = {
                        Text("🧪 Match d'essai", color = UsdfGold, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
                    },
                    secondaryLabel = {
                        Text("Admin uniquement · local", color = Color(0xFFD6C78A), fontSize = 10.sp)
                    }
                )
            }
        }
        if (orderedMatches.isEmpty()) {
            item {
                Text("Aucun match trouvé", color = Muted, fontSize = 11.sp, textAlign = TextAlign.Center)
            }
        } else {
            items(orderedMatches, key = { it.id }) { m ->
                val isLive = m.statut == "en_cours"
                val tag = when (m.statut) {
                    "en_cours" -> "● EN DIRECT"
                    "prevu" -> "PRÊT"
                    else -> "FINI"
                }
                Chip(
                    onClick = { onPick(m.id) },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.chipColors(
                        backgroundColor = if (isLive) Color(0xFF174A32) else CardBg
                    ),
                    label = {
                        Text("vs ${m.adversaire}", maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    },
                    secondaryLabel = {
                        Text(
                            "$tag · ${m.butsPour}–${m.butsContre}",
                            color = if (isLive) WinText else Muted,
                            fontSize = 11.sp
                        )
                    }
                )
            }
        }
        item {
            Spacer(Modifier.height(4.dp))
            CompactChip(
                onClick = onLogout,
                label = { Text("Changer code", fontSize = 10.sp) },
                colors = ChipDefaults.secondaryChipColors(backgroundColor = Color(0xFF2B1D24))
            )
        }
    }
}

private sealed class ActiveOverlay {
    data object None : ActiveOverlay()
    data object PickScorer : ActiveOverlay()
    data class PickAssist(val scorerId: String) : ActiveOverlay()
    data object PickGk : ActiveOverlay()
    data object PickSubIn : ActiveOverlay()
    data class PickSubOut(val inId: String) : ActiveOverlay()
}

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
    var overlay by remember { mutableStateOf<ActiveOverlay>(ActiveOverlay.None) }

    val squadPlayers = remember(match.compo.joueurs, state.snapshot.players) {
        val list = match.compo.joueurs.mapNotNull { state.snapshot.players[it] }
        if (list.isNotEmpty()) list else state.snapshot.players.values.sortedBy { it.nom }
    }
    val onPitchIds = remember(match.compo.places) { match.compo.places.values.toSet() }
    val benchPlayers = squadPlayers.filter { it.id !in onPitchIds }
    val pitchPlayers = squadPlayers.filter { it.id in onPitchIds }

    val launchSpeech = rememberVoiceLauncher(
        context = context,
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
                VoiceCommand.FinishMatch -> repo.finishMatch(match.id)
                is VoiceCommand.Unknown -> {
                    haptic(context, false)
                    repo.showVoiceFeedback("🎙️ « ${cmd.raw.take(22)} » ?")
                    // Secours tactile immédiat si incompris
                    overlay = if (pagerState.currentPage == 1) ActiveOverlay.PickGk else ActiveOverlay.PickScorer
                }
            }
        }
    )

    // Overlay de sélection tactile (couronne rotative active !)
    when (val ov = overlay) {
        ActiveOverlay.PickScorer -> {
            PlayerPickerOverlay(
                title = "Buteur ?",
                players = squadPlayers,
                topAction = "CSC adverse" to {
                    haptic(context, true)
                    repo.addGoal(match.id, "nous", special = "csc")
                    overlay = ActiveOverlay.None
                },
                onPick = { p -> overlay = ActiveOverlay.PickAssist(p.id) },
                onCancel = { overlay = ActiveOverlay.None }
            )
            return
        }
        is ActiveOverlay.PickAssist -> {
            PlayerPickerOverlay(
                title = "Passeur ?",
                players = squadPlayers.filter { it.id != ov.scorerId },
                topAction = "Sans passe" to {
                    haptic(context, true)
                    repo.addGoal(match.id, "nous", buteurId = ov.scorerId)
                    overlay = ActiveOverlay.None
                },
                onPick = { p ->
                    haptic(context, true)
                    repo.addGoal(match.id, "nous", buteurId = ov.scorerId, passeurId = p.id)
                    overlay = ActiveOverlay.None
                },
                onCancel = { overlay = ActiveOverlay.None }
            )
            return
        }
        ActiveOverlay.PickGk -> {
            PlayerPickerOverlay(
                title = "Nouveau GB ?",
                players = squadPlayers,
                topAction = null,
                onPick = { p ->
                    haptic(context, true)
                    repo.swapGoalkeeper(match.id, p.id)
                    overlay = ActiveOverlay.None
                },
                onCancel = { overlay = ActiveOverlay.None }
            )
            return
        }
        ActiveOverlay.PickSubIn -> {
            PlayerPickerOverlay(
                title = "Entrant ?",
                players = if (benchPlayers.isNotEmpty()) benchPlayers else squadPlayers,
                topAction = null,
                onPick = { p -> overlay = ActiveOverlay.PickSubOut(p.id) },
                onCancel = { overlay = ActiveOverlay.None }
            )
            return
        }
        is ActiveOverlay.PickSubOut -> {
            PlayerPickerOverlay(
                title = "Sortant ?",
                players = if (pitchPlayers.isNotEmpty()) pitchPlayers else squadPlayers.filter { it.id != ov.inId },
                topAction = null,
                onPick = { p ->
                    haptic(context, true)
                    repo.substitutePlayers(match.id, ov.inId, p.id)
                    overlay = ActiveOverlay.None
                },
                onCancel = { overlay = ActiveOverlay.None }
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
                    nowMs = state.nowMs,
                    repo = repo,
                    onKickoff = { haptic(context, true); repo.kickoff(match.id) },
                    onGoalUs = { overlay = ActiveOverlay.PickScorer },
                    onGoalOpp = { haptic(context, true); repo.addGoal(match.id, "eux") },
                    onMic = launchSpeech
                )
                1 -> RotationsPage(
                    match = match,
                    players = state.snapshot.players,
                    onChangeGk = { overlay = ActiveOverlay.PickGk },
                    onSub = { overlay = ActiveOverlay.PickSubIn },
                    onMic = launchSpeech
                )
                else -> ControlsPage(
                    match = match,
                    pendingOps = state.pendingOps,
                    repo = repo,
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

@Composable
private fun ScorePage(
    match: MatchRow,
    nowMs: Long,
    repo: MatchRepository,
    onKickoff: () -> Unit,
    onGoalUs: () -> Unit,
    onGoalOpp: () -> Unit,
    onMic: () -> Unit
) {
    val isDemo = match.id == DEMO_MATCH_ID
    val clk = when {
        match.statut == "prevu" -> if (isDemo) "🧪 ESSAI" else "PRÊT"
        match.statut == "termine" -> if (isDemo) "🧪 FINAL" else "FINAL"
        match.chrono.mt -> "MI-TEMPS"
        match.chrono.paused != null -> "PAUSE · ${formatClock(repo.elapsedMs(match, nowMs))}"
        else -> (if (isDemo) "🧪 " else "") + formatClock(repo.elapsedMs(match, nowMs))
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = if (isDemo) "$clk · Mode test" else "$clk · ${match.adversaire}",
            color = if (isDemo) UsdfGold else Muted,
            fontSize = 11.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = "${match.butsPour} – ${match.butsContre}",
            color = Color.White,
            fontSize = 38.sp,
            fontWeight = FontWeight.Black
        )
        Spacer(Modifier.height(8.dp))
        if (match.statut == "prevu") {
            Button(
                onClick = onKickoff,
                modifier = Modifier.fillMaxWidth(0.86f).height(46.dp),
                colors = ButtonDefaults.buttonColors(backgroundColor = WinGreen)
            ) {
                Text("COUP D'ENVOI", fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = Color.White)
            }
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onGoalUs,
                    modifier = Modifier.weight(1f).height(48.dp),
                    colors = ButtonDefaults.buttonColors(backgroundColor = WinGreen)
                ) {
                    Text("+ NOUS", fontWeight = FontWeight.ExtraBold, fontSize = 12.sp, color = Color.White)
                }
                Button(
                    onClick = onGoalOpp,
                    modifier = Modifier.weight(1f).height(48.dp),
                    colors = ButtonDefaults.buttonColors(backgroundColor = LossRed)
                ) {
                    Text("+ EUX", fontWeight = FontWeight.ExtraBold, fontSize = 12.sp, color = Color.White)
                }
            }
            Spacer(Modifier.height(6.dp))
            CompactChip(
                onClick = onMic,
                label = { Text("🎙️ Vocal", fontSize = 11.sp, fontWeight = FontWeight.Bold) },
                colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg)
            )
        }
    }
}

@Composable
private fun RotationsPage(
    match: MatchRow,
    players: Map<String, Player>,
    onChangeGk: () -> Unit,
    onSub: () -> Unit,
    onMic: () -> Unit
) {
    val gkName = match.compo.places["0"]?.let { players[it]?.nom } ?: "Non défini"
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text("🧤 $gkName · ${match.compo.formation}", color = UsdfGold, fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Spacer(Modifier.height(8.dp))
        Chip(
            onClick = onChangeGk,
            modifier = Modifier.fillMaxWidth(),
            colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg),
            label = { Text("🧤 Changer GB", fontWeight = FontWeight.Bold, fontSize = 12.sp) }
        )
        Spacer(Modifier.height(6.dp))
        Chip(
            onClick = onSub,
            modifier = Modifier.fillMaxWidth(),
            colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg),
            label = { Text("🔄 Remplacement", fontWeight = FontWeight.Bold, fontSize = 12.sp) }
        )
        Spacer(Modifier.height(6.dp))
        CompactChip(
            onClick = onMic,
            label = { Text("🎙️ « Changement… »", fontSize = 10.sp, fontWeight = FontWeight.Bold) },
            colors = ChipDefaults.secondaryChipColors(backgroundColor = Color(0xFF1F3B68))
        )
    }
}

@Composable
private fun ControlsPage(
    match: MatchRow,
    pendingOps: Int,
    repo: MatchRepository,
    onBack: () -> Unit
) {
    val listState = rememberScalingLazyListState()
    val (mtN, _) = repo.mtCfg(match)
    val isDemo = match.id == DEMO_MATCH_ID
    ScalingLazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(top = 22.dp, bottom = 28.dp, start = 16.dp, end = 16.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        item {
            Text(
                if (isDemo) "🧪 ESSAI LOCAL (0 écriture)" else if (pendingOps > 0) "⏳ $pendingOps en attente" else "✓ Synchro OK",
                color = if (isDemo || pendingOps > 0) UsdfGold else WinText,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
        }
        if (isDemo) {
            item {
                CompactChip(
                    onClick = { repo.startDemoMatch() },
                    label = { Text("↺ Réinitialiser essai", fontSize = 11.sp) },
                    colors = ChipDefaults.secondaryChipColors(backgroundColor = Color(0xFF3A3114))
                )
            }
        }
        if (match.statut == "en_cours" && !match.chrono.mt) {
            item {
                Chip(
                    onClick = { repo.togglePause(match.id) },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg),
                    label = { Text(if (match.chrono.paused != null) "▶️ Reprendre" else "⏸️ Pause", fontSize = 12.sp) }
                )
            }
        }
        if (match.statut == "en_cours" && mtN == 2 && match.chrono.half == 1 && !match.chrono.mt) {
            item {
                Chip(
                    onClick = { repo.halfTime(match.id) },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg),
                    label = { Text("⏱️ Mi-temps", fontSize = 12.sp) }
                )
            }
        }
        if (match.statut == "en_cours" && match.chrono.mt) {
            item {
                Chip(
                    onClick = { repo.startSecondHalf(match.id) },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.primaryChipColors(backgroundColor = WinGreen),
                    label = { Text("▶️ 2e mi-temps", fontSize = 12.sp) }
                )
            }
        }
        item {
            Chip(
                onClick = { repo.undoLastGoal(match.id) },
                modifier = Modifier.fillMaxWidth(),
                colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg),
                label = { Text("↩️ Annuler dernier but", fontSize = 12.sp) }
            )
        }
        if (match.statut != "termine") {
            item {
                Chip(
                    onClick = { repo.finishMatch(match.id) },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.primaryChipColors(backgroundColor = LossRed),
                    label = { Text("🏁 Fin du match", fontSize = 12.sp, fontWeight = FontWeight.Bold) }
                )
            }
        }
        item {
            CompactChip(onClick = { repo.refreshNow() }, label = { Text("↻ Synchroniser", fontSize = 11.sp) })
        }
        item {
            CompactChip(onClick = onBack, label = { Text("← Matchs", fontSize = 11.sp) })
        }
    }
}

@Composable
private fun PlayerPickerOverlay(
    title: String,
    players: List<Player>,
    topAction: Pair<String, () -> Unit>?,
    onPick: (Player) -> Unit,
    onCancel: () -> Unit
) {
    val listState = rememberScalingLazyListState()
    val focusRequester = remember { FocusRequester() }
    val coroutineScope = rememberCoroutineScope()

    LaunchedEffect(Unit) { focusRequester.requestFocus() }

    ScalingLazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .background(BgDeep)
            .onRotaryScrollEvent {
                coroutineScope.launch { listState.scrollBy(it.verticalScrollPixels) }
                true
            }
            .focusRequester(focusRequester)
            .focusable(),
        contentPadding = PaddingValues(top = 24.dp, bottom = 28.dp, start = 16.dp, end = 16.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        item {
            Text(title, color = UsdfGold, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold)
        }
        topAction?.let { (lbl, act) ->
            item {
                CompactChip(
                    onClick = act,
                    label = { Text(lbl, fontSize = 11.sp, fontWeight = FontWeight.Bold) },
                    colors = ChipDefaults.primaryChipColors(backgroundColor = Color(0xFF2B4C7E))
                )
            }
        }
        items(players, key = { it.id }) { p ->
            Chip(
                onClick = { onPick(p) },
                modifier = Modifier.fillMaxWidth(),
                colors = ChipDefaults.secondaryChipColors(backgroundColor = CardBg),
                label = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (p.numero.isNotEmpty()) {
                            Box(
                                modifier = Modifier.size(22.dp).clip(CircleShape).background(UsdfGold),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(p.numero, color = BgDeep, fontSize = 10.sp, fontWeight = FontWeight.Black)
                            }
                            Spacer(Modifier.width(8.dp))
                        }
                        Text(p.nom, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            )
        }
        item {
            CompactChip(onClick = onCancel, label = { Text("Annuler", fontSize = 10.sp) })
        }
    }
}

@Composable
private fun rememberVoiceLauncher(
    context: Context,
    onResult: (String) -> Unit
): () -> Unit {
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
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Ex: But Paul passe Maxime")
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
