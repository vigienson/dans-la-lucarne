package fr.danslalucarne.wear

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.ScrollableDefaults
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.foundation.rotary.RotaryScrollableDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CompactChip
import androidx.wear.compose.material.Text
import kotlin.math.hypot
import kotlin.math.roundToInt

private val PitchDeep = Color(0xFF091326)
private val PitchMid = Color(0xFF0D3A24)
private val PitchCenter = Color(0xFF145435)
private val PitchGold = Color(0xFFE5D52B)
private val PitchGreen = Color(0xFF28B463)
private val PitchDrop = Color(0xFF4CD08A)
private val PitchMuted = Color(0xFF9EB3D4)
private val PitchCard = Color(0xFF15294A)

data class PitchSlotDef(val slot: String, val xPct: Float, val yPct: Float, val label: String)
data class FormationOption(val id: String, val label: String, val desc: String, val slots: List<PitchSlotDef>)

object WatchFormations {
    val byFormat: Map<String, List<FormationOption>> = mapOf(
        "5" to listOf(
            FormationOption(
                id = "1-2-1",
                label = "1-2-1",
                desc = "Losange · 1 déf., 2 mil., 1 att.",
                slots = listOf(
                    PitchSlotDef("0", 50f, 74f, "GB"),
                    PitchSlotDef("1", 50f, 58f, "DEF"),
                    PitchSlotDef("2", 22f, 45f, "MIL G"),
                    PitchSlotDef("3", 78f, 45f, "MIL D"),
                    PitchSlotDef("4", 50f, 31f, "ATT")
                )
            ),
            FormationOption(
                id = "2-2",
                label = "2-2",
                desc = "Carré · 2 déf., 2 att.",
                slots = listOf(
                    PitchSlotDef("0", 50f, 74f, "GB"),
                    PitchSlotDef("1", 31f, 55f, "DEF G"),
                    PitchSlotDef("2", 69f, 55f, "DEF D"),
                    PitchSlotDef("3", 31f, 33f, "ATT G"),
                    PitchSlotDef("4", 69f, 33f, "ATT D")
                )
            )
        ),
        "8" to listOf(
            FormationOption(
                id = "3-3-1",
                label = "3-3-1",
                desc = "Réf. FFF · 3 déf., 3 mil., 1 att.",
                slots = listOf(
                    PitchSlotDef("0", 50f, 76f, "GB"),
                    PitchSlotDef("1", 22f, 61f, "DEF G"),
                    PitchSlotDef("2", 50f, 62f, "DEF C"),
                    PitchSlotDef("3", 78f, 61f, "DEF D"),
                    PitchSlotDef("4", 20f, 45f, "MIL G"),
                    PitchSlotDef("5", 50f, 46f, "MIL C"),
                    PitchSlotDef("6", 80f, 45f, "MIL D"),
                    PitchSlotDef("7", 50f, 30f, "ATT")
                )
            ),
            FormationOption(
                id = "3-2-2",
                label = "3-2-2",
                desc = "Solide · 3 déf., 2 mil., 2 att.",
                slots = listOf(
                    PitchSlotDef("0", 50f, 76f, "GB"),
                    PitchSlotDef("1", 22f, 61f, "DEF G"),
                    PitchSlotDef("2", 50f, 62f, "DEF C"),
                    PitchSlotDef("3", 78f, 61f, "DEF D"),
                    PitchSlotDef("4", 31f, 46f, "MIL G"),
                    PitchSlotDef("5", 69f, 46f, "MIL D"),
                    PitchSlotDef("6", 31f, 30f, "ATT G"),
                    PitchSlotDef("7", 69f, 30f, "ATT D")
                )
            ),
            FormationOption(
                id = "2-3-2",
                label = "2-3-2",
                desc = "Offensif · 2 déf., 3 mil., 2 att.",
                slots = listOf(
                    PitchSlotDef("0", 50f, 76f, "GB"),
                    PitchSlotDef("1", 31f, 61f, "DEF G"),
                    PitchSlotDef("2", 69f, 61f, "DEF D"),
                    PitchSlotDef("3", 20f, 46f, "MIL G"),
                    PitchSlotDef("4", 50f, 47f, "MIL C"),
                    PitchSlotDef("5", 80f, 46f, "MIL D"),
                    PitchSlotDef("6", 31f, 30f, "ATT G"),
                    PitchSlotDef("7", 69f, 30f, "ATT D")
                )
            ),
            FormationOption(
                id = "2-4-1",
                label = "2-4-1",
                desc = "Milieu · 2 déf., 4 mil., 1 att.",
                slots = listOf(
                    PitchSlotDef("0", 50f, 76f, "GB"),
                    PitchSlotDef("1", 31f, 61f, "DEF G"),
                    PitchSlotDef("2", 69f, 61f, "DEF D"),
                    PitchSlotDef("3", 17f, 45f, "MIL G"),
                    PitchSlotDef("4", 39f, 48f, "MIL C"),
                    PitchSlotDef("5", 61f, 48f, "MIL C"),
                    PitchSlotDef("6", 83f, 45f, "MIL D"),
                    PitchSlotDef("7", 50f, 30f, "ATT")
                )
            )
        ),
        "11" to listOf(
            FormationOption("4-3-3", "4-3-3", "Classique offensif", emptyList()),
            FormationOption("4-4-2", "4-4-2", "Équilibré", emptyList()),
            FormationOption("4-2-3-1", "4-2-3-1", "Moderne · 2 récup.", emptyList()),
            FormationOption("3-5-2", "3-5-2", "3 centraux · 2 pistons", emptyList()),
            FormationOption("3-4-3", "3-4-3", "Très offensif", emptyList())
        )
    )

    fun listFor(format: String): List<FormationOption> = byFormat[format] ?: byFormat["5"]!!

    fun slotsFor(format: String, formation: String): List<PitchSlotDef> {
        val list = listFor(format)
        return (list.firstOrNull { it.id == formation } ?: list.first()).slots
    }
}

@Composable
fun PitchPickerOverlay(
    title: String,
    format: String,
    formation: String,
    places: Map<String, String>,
    players: Map<String, Player>,
    benchCount: Int = 0,
    topAction: Pair<String, () -> Unit>? = null,
    disabledId: String? = null,
    badgeId: String? = null,
    clickableFormation: Boolean = false,
    dragMode: Boolean = false,
    onFormationClick: (() -> Unit)? = null,
    onBenchClick: (() -> Unit)? = null,
    onSwapSlots: ((String, String) -> Unit)? = null,
    onPick: (Player) -> Unit,
    onCancel: () -> Unit
) {
    val slots = remember(format, formation) { WatchFormations.slotsFor(format, formation) }
    val density = LocalDensity.current
    val dragSlopPx = with(density) { 10.dp.toPx() }
    val dropRadiusPx = with(density) { 44.dp.toPx() }
    val nodeHalfW = with(density) { 34.dp.toPx() }
    val nodeHalfH = with(density) { 24.dp.toPx() }

    var draggingSlot by remember { mutableStateOf<String?>(null) }
    var dragDelta by remember { mutableStateOf(Offset.Zero) }
    var hoverSlot by remember { mutableStateOf<String?>(null) }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(PitchCenter, PitchMid, PitchDeep)
                )
            )
    ) {
        val wPx = constraints.maxWidth.toFloat()
        val hPx = constraints.maxHeight.toFloat()

        // Repères de terrain (ligne médiane, rond central, surfaces)
        Canvas(modifier = Modifier.fillMaxSize()) {
            val stroke = Stroke(width = 1.4.dp.toPx())
            val lineColor = Color.White.copy(alpha = 0.25f)
            val midY = size.height * 0.46f
            drawLine(lineColor, Offset(size.width * 0.08f, midY), Offset(size.width * 0.92f, midY), strokeWidth = stroke.width)
            drawCircle(lineColor, radius = size.width * 0.115f, center = Offset(size.width * 0.5f, midY), style = stroke)
            // Surface basse (notre gardien)
            drawRoundRect(
                lineColor,
                topLeft = Offset(size.width * 0.28f, size.height * 0.72f),
                size = Size(size.width * 0.44f, size.height * 0.22f),
                cornerRadius = CornerRadius(4.dp.toPx()),
                style = stroke
            )
            drawRoundRect(
                lineColor,
                topLeft = Offset(size.width * 0.38f, size.height * 0.81f),
                size = Size(size.width * 0.24f, size.height * 0.12f),
                cornerRadius = CornerRadius(3.dp.toPx()),
                style = stroke
            )
            // Surface haute (adverse)
            drawRoundRect(
                lineColor,
                topLeft = Offset(size.width * 0.30f, size.height * 0.06f),
                size = Size(size.width * 0.40f, size.height * 0.15f),
                cornerRadius = CornerRadius(4.dp.toPx()),
                style = stroke
            )
        }

        // Bandeau haut compact (titre ou formation cliquable + action / aide)
        Column(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 12.dp)
                .zIndex(20f),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            if (clickableFormation && onFormationClick != null) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(PitchDeep.copy(alpha = 0.88f))
                        .border(1.dp, PitchGold.copy(alpha = 0.55f), CircleShape)
                        .clickable { onFormationClick() }
                        .padding(horizontal = 10.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = "$title ▾",
                        color = PitchGold,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
                if (dragMode) {
                    Text(
                        text = "Glisser = échanger · Appui = banc",
                        color = Color.White.copy(alpha = 0.78f),
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(PitchDeep.copy(alpha = 0.58f))
                            .padding(horizontal = 7.dp, vertical = 1.dp)
                    )
                }
            } else {
                Text(
                    text = title,
                    color = PitchGold,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(PitchDeep.copy(alpha = 0.78f))
                        .padding(horizontal = 9.dp, vertical = 2.dp)
                )
                topAction?.let { (lbl, act) ->
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(Color(0xFF2B4C7E))
                            .border(1.dp, Color.White.copy(alpha = 0.25f), CircleShape)
                            .clickable { act() }
                            .padding(horizontal = 10.dp, vertical = 3.dp)
                    ) {
                        Text(lbl, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Joueurs positionnés selon la formation active
        slots.forEach { slotDef ->
            val pid = places[slotDef.slot] ?: return@forEach
            val player = players[pid] ?: return@forEach
            val isGk = slotDef.slot == "0"
            val isDisabled = disabledId != null && player.id == disabledId
            val isBadge = badgeId != null && player.id == badgeId
            val isDragging = draggingSlot == slotDef.slot
            val isDropTarget = hoverSlot == slotDef.slot

            val baseCx = wPx * (slotDef.xPct / 100f)
            val baseCy = hPx * (slotDef.yPct / 100f)
            val curDx = if (isDragging) dragDelta.x else 0f
            val curDy = if (isDragging) dragDelta.y else 0f

            val gestureMod = if (isDisabled) {
                Modifier
            } else if (dragMode && onSwapSlots != null) {
                Modifier.pointerInput(slotDef.slot, slots, places) {
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        var accum = Offset.Zero
                        var startedDrag = false
                        var target: String? = null
                        val pointerId = down.id
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == pointerId } ?: break
                            if (!change.pressed) {
                                change.consume()
                                break
                            }
                            val step = change.position - change.previousPosition
                            accum += step
                            if (!startedDrag && hypot(accum.x, accum.y) > dragSlopPx) {
                                startedDrag = true
                                draggingSlot = slotDef.slot
                            }
                            if (startedDrag) {
                                change.consume()
                                dragDelta = accum
                                val fingerX = baseCx + accum.x
                                val fingerY = baseCy + accum.y
                                var bestSlot: String? = null
                                var bestDist = dropRadiusPx
                                slots.forEach { other ->
                                    if (other.slot == slotDef.slot || !places.containsKey(other.slot)) return@forEach
                                    val ox = wPx * (other.xPct / 100f)
                                    val oy = hPx * (other.yPct / 100f)
                                    val d = hypot(fingerX - ox, fingerY - oy)
                                    if (d < bestDist) {
                                        bestDist = d
                                        bestSlot = other.slot
                                    }
                                }
                                target = bestSlot
                                hoverSlot = bestSlot
                            }
                        }
                        if (startedDrag) {
                            val dst = target
                            draggingSlot = null
                            dragDelta = Offset.Zero
                            hoverSlot = null
                            if (dst != null && dst != slotDef.slot) {
                                onSwapSlots(slotDef.slot, dst)
                            }
                        } else {
                            onPick(player)
                        }
                    }
                }
            } else {
                Modifier.clickable { onPick(player) }
            }

            Column(
                modifier = Modifier
                    .offset {
                        IntOffset(
                            (baseCx - nodeHalfW).roundToInt(),
                            (baseCy - nodeHalfH).roundToInt()
                        )
                    }
                    .widthIn(min = 68.dp, max = 68.dp)
                    .zIndex(if (isDragging) 50f else if (isDropTarget) 30f else 10f)
                    .then(gestureMod)
                    .graphicsLayer {
                        translationX = curDx
                        translationY = curDy
                    }
                    .alpha(if (isDisabled) 0.38f else 1f)
                    .scale(if (isDragging) 1.12f else if (isDropTarget) 1.10f else 1f),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                val jerseySize = if (format == "8") 24.dp else 29.dp
                Box(
                    modifier = Modifier
                        .size(jerseySize)
                        .clip(CircleShape)
                        .background(
                            when {
                                isBadge -> PitchGreen
                                isGk -> Color(0xFF0F2340)
                                else -> PitchGold
                            }
                        )
                        .border(
                            width = if (isDropTarget) 2.5.dp else 1.8.dp,
                            color = when {
                                isDropTarget -> PitchDrop
                                isBadge -> Color.White
                                isGk -> PitchGold
                                else -> PitchDeep
                            },
                            shape = CircleShape
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (isBadge) "⚽" else player.numero.ifEmpty { player.nom.take(1).uppercase() },
                        color = when {
                            isBadge -> Color.White
                            isGk -> PitchGold
                            else -> PitchDeep
                        },
                        fontSize = if (format == "8") 9.5.sp else 11.5.sp,
                        fontWeight = FontWeight.Black
                    )
                }
                Text(
                    text = player.nom,
                    color = if (isDropTarget) PitchDrop else Color.White,
                    fontSize = if (format == "8") 8.5.sp else 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(PitchDeep.copy(alpha = 0.84f))
                        .border(
                            width = 0.8.dp,
                            color = if (isDropTarget) PitchDrop else Color.White.copy(alpha = 0.14f),
                            shape = CircleShape
                        )
                        .padding(horizontal = 5.dp, vertical = 1.dp)
                )
            }
        }

        // Bas : Banc (si utile) + Annuler
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 10.dp)
                .zIndex(20f),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (onBenchClick != null && benchCount > 0) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color(0xFF3A3114))
                        .border(1.dp, PitchGold.copy(alpha = 0.45f), CircleShape)
                        .clickable { onBenchClick() }
                        .padding(horizontal = 9.dp, vertical = 4.dp)
                ) {
                    Text("🪑 Banc ($benchCount)", color = PitchGold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                }
            }
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color(0xEB0F2340))
                    .border(1.dp, Color.White.copy(alpha = 0.18f), CircleShape)
                    .clickable { onCancel() }
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text("Annuler", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun FormationPickerOverlay(
    format: String,
    currentFormation: String,
    onPick: (String) -> Unit,
    onCancel: () -> Unit
) {
    val listState = rememberScalingLazyListState(initialCenterItemIndex = 0)
    val options = remember(format) { WatchFormations.listFor(format) }
    ScalingLazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .background(PitchDeep),
        autoCentering = null,
        flingBehavior = ScrollableDefaults.flingBehavior(),
        rotaryScrollableBehavior = RotaryScrollableDefaults.behavior(listState),
        contentPadding = PaddingValues(top = 28.dp, bottom = 36.dp, start = 16.dp, end = 16.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        item {
            Text(
                text = "Formation (foot à $format)",
                color = PitchGold,
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
        items(options, key = { it.id }) { opt ->
            val active = opt.id == currentFormation
            Chip(
                onClick = { onPick(opt.id) },
                modifier = Modifier.fillMaxWidth(),
                colors = ChipDefaults.chipColors(
                    backgroundColor = if (active) Color(0xFF174A32) else PitchCard
                ),
                label = {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            opt.label,
                            color = if (active) PitchDrop else PitchGold,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        if (active) {
                            Text("ACTUEL", color = PitchDrop, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                },
                secondaryLabel = {
                    Text(opt.desc, color = PitchMuted, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            )
        }
        item {
            Spacer(Modifier.height(2.dp))
            CompactChip(onClick = onCancel, label = { Text("← Retour", fontSize = 10.sp) })
        }
    }
}
