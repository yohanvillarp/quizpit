package tech.nikelyh.quizpit.core.designsystem.component

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.viewinterop.AndroidView
import app.rive.runtime.kotlin.RiveAnimationView
import app.rive.runtime.kotlin.core.Alignment as RiveAlignment
import app.rive.runtime.kotlin.core.Fit as RiveFit
import coil.compose.SubcomposeAsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import tech.nikelyh.quizpit.core.data.repository.AvatarRepository

private const val RIVE_STATE_MACHINE = "QuizPitAvatarSM"
private val riveHttpClient = OkHttpClient()

enum class AvatarRenderMode {
    THUMBNAIL,
    INTERACTIVE,
}

@Composable
fun AvatarRenderer(
    avatarId: String,
    modifier: Modifier = Modifier,
    mode: AvatarRenderMode = AvatarRenderMode.THUMBNAIL,
    contentDescription: String? = null,
    isStunned: Boolean = false,
    isPressed: Boolean = false,
    powerTriggerKey: Int = 0,
    victoryTriggerKey: Int = 0,
    fallbackContent: @Composable () -> Unit,
) {
    val avatars by AvatarRepository.avatars.collectAsState()
    val avatar = remember(avatars, avatarId) {
        avatars.find { it.id == avatarId }
    }

    val riveUrl = avatar?.riveUrl?.takeIf { it.isNotBlank() }
    val thumbUrl = avatar?.thumbnailUrl?.takeIf { it.isNotBlank() }

    var riveBytes by remember(riveUrl) { mutableStateOf<ByteArray?>(null) }
    var riveFailed by remember(riveUrl) { mutableStateOf(false) }

    LaunchedEffect(mode, riveUrl) {
        if (mode != AvatarRenderMode.INTERACTIVE || riveUrl == null) {
            riveBytes = null
            return@LaunchedEffect
        }
        riveFailed = false
        val downloaded = withContext(Dispatchers.IO) {
            try {
                val request = Request.Builder().url(riveUrl).build()
                riveHttpClient.newCall(request).execute().use { response ->
                    if (response.isSuccessful) response.body?.bytes() else null
                }
            } catch (_: Throwable) {
                null
            }
        }
        if (downloaded != null && downloaded.isNotEmpty()) {
            riveBytes = downloaded
        } else {
            riveFailed = true
        }
    }

    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        val loadedBytes = riveBytes
        if (mode == AvatarRenderMode.INTERACTIVE && loadedBytes != null && !riveFailed) {
            var lastPowerKey by remember(riveUrl) { mutableStateOf(powerTriggerKey) }
            var lastVictoryKey by remember(riveUrl) { mutableStateOf(victoryTriggerKey) }

            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { context ->
                    RiveAnimationView(context)
                },
                update = { view ->
                    try {
                        if (view.tag != riveUrl) {
                            view.tag = riveUrl
                            view.setRiveBytes(
                                bytes = loadedBytes,
                                stateMachineName = RIVE_STATE_MACHINE,
                                autoplay = true,
                                fit = RiveFit.CONTAIN,
                                alignment = RiveAlignment.CENTER,
                            )
                        }
                        view.setBooleanState(RIVE_STATE_MACHINE, "isStunned", isStunned)
                        view.setBooleanState(RIVE_STATE_MACHINE, "isPressed", isPressed)

                        if (powerTriggerKey != lastPowerKey) {
                            lastPowerKey = powerTriggerKey
                            view.fireState(RIVE_STATE_MACHINE, "triggerPower")
                        }
                        if (victoryTriggerKey != lastVictoryKey) {
                            lastVictoryKey = victoryTriggerKey
                            view.fireState(RIVE_STATE_MACHINE, "triggerVictory")
                        }
                    } catch (_: Throwable) {
                        riveFailed = true
                    }
                },
            )
        } else if (thumbUrl != null) {
            SubcomposeAsyncImage(
                model = thumbUrl,
                contentDescription = contentDescription ?: avatar?.name ?: avatarId,
                contentScale = ContentScale.Fit,
                modifier = Modifier.fillMaxSize(),
                loading = { fallbackContent() },
                error = { fallbackContent() },
            )
        } else {
            fallbackContent()
        }
    }
}
