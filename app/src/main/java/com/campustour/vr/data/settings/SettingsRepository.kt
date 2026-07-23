package com.campustour.vr.data.settings

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.settingsDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "vr_campus_tour_settings"
)

data class AppSettings(
    val volume: Float = 0.8f,
    val language: String = "en",
    val gyroSensitivity: Float = 1.0f,
    val dwellTimeSeconds: Float = 2.0f,
    val audioNarrationEnabled: Boolean = true
)

class SettingsRepository(private val context: Context) {
    val settings: Flow<AppSettings> = context.settingsDataStore.data.map { prefs ->
        AppSettings(
            volume = prefs[VOLUME] ?: 0.8f,
            language = prefs[LANGUAGE] ?: "en",
            gyroSensitivity = prefs[GYRO_SENSITIVITY] ?: 1.0f,
            dwellTimeSeconds = prefs[DWELL_TIME]?.toFloat()?.div(10f) ?: 2.0f,
            audioNarrationEnabled = prefs[AUDIO_NARRATION] ?: true
        )
    }

    suspend fun updateVolume(value: Float) {
        context.settingsDataStore.edit { it[VOLUME] = value.coerceIn(0f, 1f) }
    }

    suspend fun updateLanguage(value: String) {
        context.settingsDataStore.edit { it[LANGUAGE] = value }
    }

    suspend fun updateGyroSensitivity(value: Float) {
        context.settingsDataStore.edit { it[GYRO_SENSITIVITY] = value.coerceIn(0.2f, 2.5f) }
    }

    suspend fun updateDwellTimeSeconds(value: Float) {
        val stored = (value.coerceIn(1f, 5f) * 10f).toInt()
        context.settingsDataStore.edit { it[DWELL_TIME] = stored }
    }

    suspend fun updateAudioNarrationEnabled(enabled: Boolean) {
        context.settingsDataStore.edit { it[AUDIO_NARRATION] = enabled }
    }

    companion object {
        private val VOLUME = floatPreferencesKey("volume")
        private val LANGUAGE = stringPreferencesKey("language")
        private val GYRO_SENSITIVITY = floatPreferencesKey("gyro_sensitivity")
        private val DWELL_TIME = intPreferencesKey("dwell_time")
        private val AUDIO_NARRATION = booleanPreferencesKey("audio_narration")
    }
}
