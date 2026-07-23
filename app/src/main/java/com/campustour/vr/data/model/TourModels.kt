package com.campustour.vr.data.model

data class TourLocation(
    val id: String,
    val name: String,
    val description: String,
    val panoramaUrl: String,
    val audioUrl: String? = null,
    val isStartLocation: Boolean = false
)

data class NavigationLink(
    val id: String,
    val fromLocationId: String,
    val toLocationId: String,
    val yawDegrees: Float,
    val pitchDegrees: Float = 0f,
    val label: String = ""
)

data class InfoHotspot(
    val id: String,
    val locationId: String,
    val title: String,
    val description: String,
    val audioUrl: String? = null,
    val yawDegrees: Float,
    val pitchDegrees: Float = 0f
)

data class CampusTourGraph(
    val locations: List<TourLocation>,
    val navigationLinks: List<NavigationLink>,
    val infoHotspots: List<InfoHotspot>
) {
    fun startLocation(): TourLocation? =
        locations.firstOrNull { it.isStartLocation } ?: locations.firstOrNull()

    fun linksFrom(locationId: String): List<NavigationLink> =
        navigationLinks.filter { it.fromLocationId == locationId }

    fun hotspotsAt(locationId: String): List<InfoHotspot> =
        infoHotspots.filter { it.locationId == locationId }

    fun locationById(id: String): TourLocation? =
        locations.firstOrNull { it.id == id }
}

enum class ViewMode {
    VR,
    NON_VR
}

enum class HotspotKind {
    NAVIGATION,
    INFO
}

data class ScreenHotspot(
    val id: String,
    val kind: HotspotKind,
    val label: String,
    val x: Float,
    val y: Float,
    val yawDegrees: Float,
    val pitchDegrees: Float = 0f,
    val targetLocationId: String? = null,
    val infoTitle: String? = null,
    val infoDescription: String? = null,
    val audioUrl: String? = null
)
