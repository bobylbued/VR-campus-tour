package com.campustour.vr.ui.tour

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.campustour.vr.data.model.CampusTourGraph
import com.campustour.vr.data.model.HotspotKind
import com.campustour.vr.data.model.InfoHotspot
import com.campustour.vr.data.model.NavigationLink
import com.campustour.vr.data.model.ScreenHotspot
import com.campustour.vr.data.model.TourLocation
import com.campustour.vr.data.repository.TourRepository
import com.campustour.vr.panorama.CameraOrientation
import com.campustour.vr.panorama.PanoramaProjection
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class TourUiState(
    val isLoading: Boolean = true,
    val graph: CampusTourGraph? = null,
    val currentLocation: TourLocation? = null,
    val screenHotspots: List<ScreenHotspot> = emptyList(),
    val camera: CameraOrientation = CameraOrientation(),
    val activeInfoHotspot: ScreenHotspot? = null,
    val dwellTargetId: String? = null,
    val dwellProgress: Float = 0f,
    val errorMessage: String? = null
)

class TourViewModel(
    private val repository: TourRepository = TourRepository()
) : ViewModel() {

    private val _uiState = MutableStateFlow(TourUiState())
    val uiState: StateFlow<TourUiState> = _uiState.asStateFlow()

    private var viewWidth = 1
    private var viewHeight = 1

    init {
        loadTour()
    }

    fun loadTour() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { repository.loadTourGraph() }
                .onSuccess { graph ->
                    val start = graph.startLocation()
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            graph = graph,
                            currentLocation = start
                        )
                    }
                }
                .onFailure { error ->
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            errorMessage = error.message ?: "Failed to load tour"
                        )
                    }
                }
        }
    }

    fun updateViewport(width: Int, height: Int) {
        viewWidth = width.coerceAtLeast(1)
        viewHeight = height.coerceAtLeast(1)
        refreshHotspots()
    }

    fun updateCamera(camera: CameraOrientation) {
        _uiState.update { it.copy(camera = camera) }
        refreshHotspots()
    }

    fun onHotspotTapped(hotspot: ScreenHotspot) {
        when (hotspot.kind) {
            HotspotKind.NAVIGATION -> hotspot.targetLocationId?.let(::navigateToLocation)
            HotspotKind.INFO -> _uiState.update { it.copy(activeInfoHotspot = hotspot) }
        }
    }

    fun dismissInfo() {
        _uiState.update { it.copy(activeInfoHotspot = null) }
    }

    fun navigateToLocation(locationId: String) {
        val location = _uiState.value.graph?.locationById(locationId) ?: return
        _uiState.update {
            it.copy(
                currentLocation = location,
                activeInfoHotspot = null,
                dwellTargetId = null,
                dwellProgress = 0f
            )
        }
        refreshHotspots()
    }

    fun updateDwell(targetId: String?, progress: Float) {
        _uiState.update { it.copy(dwellTargetId = targetId, dwellProgress = progress) }
    }

    fun triggerDwellSelection(hotspot: ScreenHotspot) {
        onHotspotTapped(hotspot)
        _uiState.update { it.copy(dwellTargetId = null, dwellProgress = 0f) }
    }

    private fun refreshHotspots() {
        val state = _uiState.value
        val location = state.currentLocation ?: return
        val graph = state.graph ?: return

        val navHotspots = graph.linksFrom(location.id).mapNotNull { link ->
            link.toScreenHotspot(state.camera, HotspotKind.NAVIGATION, graph)
        }
        val infoHotspots = graph.hotspotsAt(location.id).mapNotNull { hotspot ->
            hotspot.toScreenHotspot(state.camera)
        }

        _uiState.update { it.copy(screenHotspots = navHotspots + infoHotspots) }
    }

    private fun NavigationLink.toScreenHotspot(
        camera: CameraOrientation,
        kind: HotspotKind,
        graph: CampusTourGraph
    ): ScreenHotspot? {
        val projection = PanoramaProjection.projectToScreen(
            hotspotYawDegrees = yawDegrees,
            hotspotPitchDegrees = pitchDegrees,
            cameraYawDegrees = camera.yawDegrees,
            cameraPitchDegrees = camera.pitchDegrees,
            viewWidth = viewWidth,
            viewHeight = viewHeight
        ) ?: return null

        val target = graph.locationById(toLocationId)
        return ScreenHotspot(
            id = id,
            kind = kind,
            label = label.ifBlank { target?.name ?: "Go" },
            x = projection.first,
            y = projection.second,
            yawDegrees = yawDegrees,
            pitchDegrees = pitchDegrees,
            targetLocationId = toLocationId
        )
    }

    private fun InfoHotspot.toScreenHotspot(camera: CameraOrientation): ScreenHotspot? {
        val projection = PanoramaProjection.projectToScreen(
            hotspotYawDegrees = yawDegrees,
            hotspotPitchDegrees = pitchDegrees,
            cameraYawDegrees = camera.yawDegrees,
            cameraPitchDegrees = camera.pitchDegrees,
            viewWidth = viewWidth,
            viewHeight = viewHeight
        ) ?: return null

        return ScreenHotspot(
            id = id,
            kind = HotspotKind.INFO,
            label = title,
            x = projection.first,
            y = projection.second,
            yawDegrees = yawDegrees,
            pitchDegrees = pitchDegrees,
            infoTitle = title,
            infoDescription = description,
            audioUrl = audioUrl
        )
    }
}
