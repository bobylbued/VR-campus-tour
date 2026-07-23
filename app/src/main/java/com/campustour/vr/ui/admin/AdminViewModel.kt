package com.campustour.vr.ui.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.campustour.vr.data.firebase.FirebaseTourRepository
import com.campustour.vr.data.model.CampusTourGraph
import com.campustour.vr.data.model.NavigationLink
import com.campustour.vr.data.model.TourLocation
import com.campustour.vr.data.repository.TourRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AdminUiState(
    val isLoading: Boolean = true,
    val graph: CampusTourGraph? = null,
    val statusMessage: String? = null,
    val adminEmail: String = "",
    val adminPassword: String = "",
    val newLocationId: String = "",
    val newLocationName: String = "",
    val linkFromId: String = "",
    val linkToId: String = "",
    val linkYaw: String = "0"
)

class AdminViewModel(
    private val tourRepository: TourRepository = TourRepository(),
    private val firebaseRepository: FirebaseTourRepository = FirebaseTourRepository()
) : ViewModel() {

    private val _uiState = MutableStateFlow(AdminUiState())
    val uiState: StateFlow<AdminUiState> = _uiState.asStateFlow()

    init {
        refresh()
    }

    fun refresh() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            val graph = tourRepository.loadTourGraph()
            _uiState.update { it.copy(isLoading = false, graph = graph) }
        }
    }

    fun updateAdminEmail(value: String) = _uiState.update { it.copy(adminEmail = value) }
    fun updateAdminPassword(value: String) = _uiState.update { it.copy(adminPassword = value) }
    fun updateNewLocationId(value: String) = _uiState.update { it.copy(newLocationId = value) }
    fun updateNewLocationName(value: String) = _uiState.update { it.copy(newLocationName = value) }
    fun updateLinkFromId(value: String) = _uiState.update { it.copy(linkFromId = value) }
    fun updateLinkToId(value: String) = _uiState.update { it.copy(linkToId = value) }
    fun updateLinkYaw(value: String) = _uiState.update { it.copy(linkYaw = value) }

    fun saveLocation() {
        val state = _uiState.value
        if (state.newLocationId.isBlank() || state.newLocationName.isBlank()) {
            _uiState.update { it.copy(statusMessage = "Location ID and name are required.") }
            return
        }

        viewModelScope.launch {
            runCatching {
                firebaseRepository.ensureAdminSignedIn(state.adminEmail, state.adminPassword)
                val location = TourLocation(
                    id = state.newLocationId.trim(),
                    name = state.newLocationName.trim(),
                    description = "Uploaded from admin panel.",
                    panoramaUrl = "pending://${state.newLocationId.trim()}.jpg",
                    isStartLocation = state.graph?.locations.isNullOrEmpty()
                )
                tourRepository.saveLocation(location)
            }.onSuccess {
                _uiState.update {
                    it.copy(statusMessage = "Location saved. Upload a panorama image from Firebase Storage console.")
                }
                refresh()
            }.onFailure { error ->
                _uiState.update {
                    it.copy(statusMessage = error.message ?: "Failed to save location.")
                }
            }
        }
    }

    fun saveNavigationLink() {
        val state = _uiState.value
        if (state.linkFromId.isBlank() || state.linkToId.isBlank()) {
            _uiState.update { it.copy(statusMessage = "From and To location IDs are required.") }
            return
        }

        viewModelScope.launch {
            runCatching {
                firebaseRepository.ensureAdminSignedIn(state.adminEmail, state.adminPassword)
                val link = NavigationLink(
                    id = "${state.linkFromId.trim()}_to_${state.linkToId.trim()}",
                    fromLocationId = state.linkFromId.trim(),
                    toLocationId = state.linkToId.trim(),
                    yawDegrees = state.linkYaw.toFloatOrNull() ?: 0f,
                    label = "Go to ${state.linkToId.trim()}"
                )
                firebaseRepository.upsertNavigationLink(link)
            }.onSuccess {
                _uiState.update { it.copy(statusMessage = "Navigation link saved.") }
                refresh()
            }.onFailure { error ->
                _uiState.update {
                    it.copy(statusMessage = error.message ?: "Failed to save navigation link.")
                }
            }
        }
    }
}
