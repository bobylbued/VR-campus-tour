package com.campustour.vr.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.campustour.vr.R

@Composable
fun SettingsScreen(
    viewModel: SettingsViewModel,
    onBack: () -> Unit
) {
    val settings by viewModel.settings.collectAsState()

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.settings), style = MaterialTheme.typography.headlineMedium)

            SettingSlider(
                label = stringResource(R.string.volume),
                value = settings.volume,
                valueRange = 0f..1f,
                onValueChange = viewModel::updateVolume
            )

            SettingSlider(
                label = stringResource(R.string.gyro_sensitivity),
                value = settings.gyroSensitivity,
                valueRange = 0.2f..2.5f,
                onValueChange = viewModel::updateGyroSensitivity
            )

            SettingSlider(
                label = stringResource(R.string.dwell_time),
                value = settings.dwellTimeSeconds,
                valueRange = 1f..5f,
                onValueChange = viewModel::updateDwellTime
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(stringResource(R.string.audio_narration))
                Switch(
                    checked = settings.audioNarrationEnabled,
                    onCheckedChange = viewModel::updateAudioNarration
                )
            }

            Text(
                text = "${stringResource(R.string.language)}: ${settings.language.uppercase()}",
                style = MaterialTheme.typography.bodyLarge
            )

            Spacer(modifier = Modifier.height(8.dp))
            Button(onClick = onBack) {
                Text(stringResource(R.string.back))
            }
        }
    }
}

@Composable
private fun SettingSlider(
    label: String,
    value: Float,
    valueRange: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit
) {
    Column {
        Text("$label: ${"%.1f".format(value)}")
        Slider(
            value = value,
            onValueChange = onValueChange,
            valueRange = valueRange
        )
    }
}
