package com.campustour.vr.ui.settings

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.campustour.vr.data.settings.AppSettings
import com.campustour.vr.data.settings.SettingsRepository
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class SettingsViewModel(
    private val repository: SettingsRepository
) : ViewModel() {

    val settings: StateFlow<AppSettings> = repository.settings.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = AppSettings()
    )

    fun updateVolume(value: Float) = viewModelScope.launch { repository.updateVolume(value) }
    fun updateLanguage(value: String) = viewModelScope.launch { repository.updateLanguage(value) }
    fun updateGyroSensitivity(value: Float) =
        viewModelScope.launch { repository.updateGyroSensitivity(value) }

    fun updateDwellTime(value: Float) =
        viewModelScope.launch { repository.updateDwellTimeSeconds(value) }

    fun updateAudioNarration(enabled: Boolean) =
        viewModelScope.launch { repository.updateAudioNarrationEnabled(enabled) }

    companion object {
        fun factory(context: Context): ViewModelProvider.Factory =
            object : ViewModelProvider.Factory {
                @Suppress("UNCHECKED_CAST")
                override fun <T : ViewModel> create(modelClass: Class<T>): T {
                    return SettingsViewModel(SettingsRepository(context)) as T
                }
            }
    }
}
