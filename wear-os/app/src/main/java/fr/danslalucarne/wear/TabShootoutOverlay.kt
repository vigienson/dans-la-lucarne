package fr.danslalucarne.wear

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import androidx.wear.compose.foundation.rotary.rotaryScrollable
import androidx.wear.compose.material.Text
import kotlin.math.max

private val TabBg = Color(0xFF091326)
private val TabCard = Color(0xFF15294A)
private val TabGold = Color(0xFFE5D52B)
private val TabGreen = Color(0xFF28B463)
private val TabGreenTxt = Color(0xFF4CD08A)
private val TabRed = Color(0xFFC62828)
private val TabPurple = Color(0xFF3D2466)
private val TabPurpleTxt = Color(0xFFE0C3FC)
private val TabMuted = Color(0xFF9EB3D4)

private data class ComputedTab(
    val n: Int,
    val nous: Int,
    val eux: Int,
    val us: List<TabShot>,
    val op: List<TabShot>,
    val clinch: String?, // "V" | "D" | null
    val suddenDeath: Boolean,
    val nextCamp: String,
    val nextRound: Int
)

private fun computeTab(tab: TabState): ComputedTab {
    val us = tab.tirs.filter { it.camp == "nous" }
    val op = tab.tirs.filter { it.camp == "eux" }
    val nous = us.count { it.ok }
    val eux = op.count { it.ok }
    val n = tab.n.coerceAtLeast(1)
    val remUs = max(0, n - us.size)
    val remOp = max(0, n - op.size)
    var clinch: String? = null
    if (us.size <= n && op.size <= n) {
        when {
            nous > eux + remOp -> clinch = "V"
            eux > nous + remUs -> clinch = "D"
            us.size == n && op.size == n && nous != eux -> clinch = if (nous > eux) "V" else "D"
        }
    }
    if (clinch == null && us.size == op.size && us.size >= n && nous != eux) {
        clinch = if (nous > eux) "V" else "D"
    }
    val sd = (us.size >= n && op.size >= n && nous == eux) || us.size > n || op.size > n
    val nextCamp = if (us.size == op.size) tab.first else if (us.size < op.size) "nous" else "eux"
    val nextRound = if (us.size == op.size) us.size + 1 else max(us.size, op.size)
    return ComputedTab(n, nous, eux, us, op, clinch, sd, nextCamp, nextRound)
}

@Composable
fun TabShootoutOverlay(
    match: MatchRow,
    clubAbrev: String,
    squadPlayers: List<Player>,
    playersMap: Map<String, Player>,
    fromFinish: Boolean,
    onStart: (Int) -> Unit,
    onAddShot: (camp: String, tireurId: String, gardienId: String, ok: Boolean, round: Int) -> Unit,
    onUndo: () -> Unit,
    onFinishMatch: () -> Unit,
    onCloseToScore: () -> Unit,
    onCancel: () -> Unit
) {
    val tab = match.tab
    var plannedN by remember { mutableIntStateOf(if (match.format == "5") 3 else 5) }
    var shooterId by remember { mutableStateOf<String?>(null) }
    var gkId by remember(match.compo.places["0"]) { mutableStateOf(match.compo.places["0"].orEmpty()) }
    var pickMode by remember { mutableStateOf<String?>(null) } // null | "shooter" | "gk"

    // 1. Paramétrage avant le 1er tir
    if (tab == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(TabBg)
                .padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text("🎯 Tirs au but", color = TabGold, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(2.dp))
            Text("Tireurs prévus / équipe", color = TabMuted, fontSize = 10.sp)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(3, 4, 5).forEach { k ->
                    Box(
                        modifier = Modifier
                            .size(width = 42.dp, height = 34.dp)
                            .clip(CircleShape)
                            .background(if (plannedN == k) TabGreen else TabCard)
                            .clickable { plannedN = k },
                        contentAlignment = Alignment.Center
                    ) {
                        Text("$k", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Black)
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(34.dp)
                    .clip(CircleShape)
                    .background(TabPurple)
                    .clickable { onStart(plannedN) },
                contentAlignment = Alignment.Center
            ) {
                Text("▶️ Démarrer", color = TabPurpleTxt, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
            }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (fromFinish) {
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(Color(0xFF444B57))
                            .clickable { onFinishMatch() }
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text("Match nul", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                }
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(TabCard)
                        .clickable { onCancel() }
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text("Retour", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        return
    }

    val ct = computeTab(tab)

    // 2. Sélecteur de tireur ou de gardien (LazyColumn ultra-fluide)
    if (pickMode != null) {
        val isGkPick = pickMode == "gk"
        val used = remember(ct.us) { ct.us.mapNotNull { it.tireur.ifEmpty { null } }.toSet() }
        val list = remember(isGkPick, squadPlayers, used) {
            if (isGkPick) squadPlayers
            else squadPlayers.filter { it.id !in used } + squadPlayers.filter { it.id in used }
        }
        val listState = rememberLazyListState()
        val focusRequester = remember { FocusRequester() }
        LaunchedEffect(Unit) { focusRequester.requestFocus() }

        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxSize()
                .background(TabBg)
                .rotaryScrollable(RotaryScrollableDefaults.behavior(listState), focusRequester)
                .focusable(),
            contentPadding = PaddingValues(top = 24.dp, bottom = 30.dp, start = 18.dp, end = 18.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            item {
                Text(
                    text = if (isGkPick) "🧤 Gardien ?" else "Tireur #${ct.nextRound} ?",
                    color = TabGold,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
            items(list, key = { it.id }) { p ->
                val alreadyShot = !isGkPick && p.id in used
                val isCurGk = isGkPick && p.id == gkId
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(34.dp)
                        .alpha(if (alreadyShot) 0.55f else 1f)
                        .clip(CircleShape)
                        .background(if (isCurGk) Color(0xFF174A32) else TabCard)
                        .clickable {
                            if (isGkPick) gkId = p.id else shooterId = p.id
                            pickMode = null
                        }
                        .padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(p.nom, color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    if (isCurGk) Text("GB", color = TabGreenTxt, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                    else if (alreadyShot) Text("déjà", color = TabMuted, fontSize = 9.sp)
                }
            }
            item {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(TabCard)
                        .clickable { pickMode = null }
                        .padding(horizontal = 12.dp, vertical = 4.dp)
                ) {
                    Text("← Retour", color = Color.White, fontSize = 10.sp)
                }
            }
        }
        return
    }

    // 3. Écran principal de la séance TAB
    val rounds = max(ct.n, max(ct.us.size, ct.op.size)).coerceAtMost(8)
    val shooterName = shooterId?.let { playersMap[it]?.nom }
    val gkName = gkId.takeIf { it.isNotEmpty() }?.let { playersMap[it]?.nom } ?: "GB"

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TabBg)
            .padding(horizontal = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = if (ct.suddenDeath) "🎯 TAB · MORT SUBITE" else "🎯 TAB (${ct.n} tir.)",
            color = TabPurpleTxt,
            fontSize = 9.5.sp,
            fontWeight = FontWeight.ExtraBold
        )
        Text(
            text = "${ct.nous} – ${ct.eux}",
            color = Color.White,
            fontSize = 28.sp,
            fontWeight = FontWeight.Black
        )
        Spacer(Modifier.height(2.dp))
        // Pastilles de progression
        Column(verticalArrangement = Arrangement.spacedBy(3.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            TabDotsRow(label = clubAbrev.take(4), shots = ct.us, rounds = rounds)
            TabDotsRow(label = "EUX", shots = ct.op, rounds = rounds)
        }
        Spacer(Modifier.height(5.dp))

        if (ct.clinch != null) {
            Text(
                text = if (ct.clinch == "V") "🏆 Victoire !" else "Fin : défaite",
                color = if (ct.clinch == "V") TabGreenTxt else Color(0xFFFF8A80),
                fontSize = 11.5.sp,
                fontWeight = FontWeight.ExtraBold
            )
            Spacer(Modifier.height(4.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(34.dp)
                    .clip(CircleShape)
                    .background(if (ct.clinch == "V") TabGreen else TabRed)
                    .clickable { onFinishMatch() },
                contentAlignment = Alignment.Center
            ) {
                Text("🏁 Terminer match", color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.ExtraBold)
            }
        } else if (ct.nextCamp == "nous") {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color(0xFF1F3B68))
                    .clickable { pickMode = "shooter" }
                    .padding(horizontal = 10.dp, vertical = 3.dp)
            ) {
                Text(
                    text = if (shooterName != null) "Tireur : $shooterName ▾" else "Choisir tireur ▾",
                    color = Color.White,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(Modifier.height(5.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(CircleShape)
                        .background(TabGreen)
                        .clickable {
                            if (shooterId == null) pickMode = "shooter"
                            else {
                                onAddShot("nous", shooterId!!, "", true, ct.nextRound)
                                shooterId = null
                            }
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Text("⚽ BUT", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(CircleShape)
                        .background(TabRed)
                        .clickable {
                            if (shooterId == null) pickMode = "shooter"
                            else {
                                onAddShot("nous", shooterId!!, "", false, ct.nextRound)
                                shooterId = null
                            }
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Text("🧤 ARRÊT", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
        } else {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color(0xFF3A3114))
                    .border(1.dp, TabGold.copy(alpha = 0.45f), CircleShape)
                    .clickable { pickMode = "gk" }
                    .padding(horizontal = 10.dp, vertical = 3.dp)
            ) {
                Text("🧤 GB : $gkName ▾", color = TabGold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(5.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(CircleShape)
                        .background(TabRed)
                        .clickable { onAddShot("eux", "", gkId, true, ct.nextRound) },
                    contentAlignment = Alignment.Center
                ) {
                    Text("⚽ BUT", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(CircleShape)
                        .background(TabGreen)
                        .clickable { onAddShot("eux", "", gkId, false, ct.nextRound) },
                    contentAlignment = Alignment.Center
                ) {
                    Text("🧤 ARRÊT", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
        }

        Spacer(Modifier.height(6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(
                modifier = Modifier
                    .alpha(if (tab.tirs.isNotEmpty()) 1f else 0.4f)
                    .clip(CircleShape)
                    .background(Color(0xFF3A3114))
                    .clickable(enabled = tab.tirs.isNotEmpty()) { onUndo() }
                    .padding(horizontal = 11.dp, vertical = 3.dp)
            ) {
                Text("↩", color = TabGold, fontSize = 10.5.sp, fontWeight = FontWeight.ExtraBold)
            }
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(TabCard)
                    .clickable { onCloseToScore() }
                    .padding(horizontal = 11.dp, vertical = 3.dp)
            ) {
                Text("✓ OK", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun TabDotsRow(label: String, shots: List<TabShot>, rounds: Int) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, color = TabMuted, fontSize = 8.5.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(28.dp))
        for (i in 0 until rounds) {
            val s = shots.getOrNull(i)
            Box(
                modifier = Modifier
                    .size(9.dp)
                    .clip(CircleShape)
                    .background(
                        when {
                            s == null -> Color.White.copy(alpha = 0.22f)
                            s.ok -> TabGreen
                            else -> TabRed
                        }
                    )
            )
        }
    }
}
