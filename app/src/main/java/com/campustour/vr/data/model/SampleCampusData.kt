package com.campustour.vr.data.model

object SampleCampusData {
    const val MAIN_GATE_ID = "main_gate"
    const val LIBRARY_ID = "library"
    const val QUAD_ID = "quad"

    fun graph(): CampusTourGraph = CampusTourGraph(
        locations = listOf(
            TourLocation(
                id = MAIN_GATE_ID,
                name = "Main Gate",
                description = "Welcome to campus. The main gate is the primary entrance for visitors and new students.",
                panoramaUrl = "asset:///panoramas/main_gate.jpg",
                isStartLocation = true
            ),
            TourLocation(
                id = LIBRARY_ID,
                name = "Central Library",
                description = "The central library provides study spaces, digital archives, and research support for all students.",
                panoramaUrl = "asset:///panoramas/library.jpg"
            ),
            TourLocation(
                id = QUAD_ID,
                name = "Campus Quad",
                description = "The quad is a green open space surrounded by academic buildings and student lounges.",
                panoramaUrl = "asset:///panoramas/quad.jpg"
            )
        ),
        navigationLinks = listOf(
            NavigationLink(
                id = "gate_to_quad",
                fromLocationId = MAIN_GATE_ID,
                toLocationId = QUAD_ID,
                yawDegrees = 90f,
                label = "To Campus Quad"
            ),
            NavigationLink(
                id = "quad_to_gate",
                fromLocationId = QUAD_ID,
                toLocationId = MAIN_GATE_ID,
                yawDegrees = 270f,
                label = "To Main Gate"
            ),
            NavigationLink(
                id = "quad_to_library",
                fromLocationId = QUAD_ID,
                toLocationId = LIBRARY_ID,
                yawDegrees = 0f,
                label = "To Library"
            ),
            NavigationLink(
                id = "library_to_quad",
                fromLocationId = LIBRARY_ID,
                toLocationId = QUAD_ID,
                yawDegrees = 180f,
                label = "To Campus Quad"
            )
        ),
        infoHotspots = listOf(
            InfoHotspot(
                id = "gate_info",
                locationId = MAIN_GATE_ID,
                title = "Visitor Information",
                description = "Security and visitor registration are available at the gate booth from 7 AM to 7 PM.",
                yawDegrees = 45f
            ),
            InfoHotspot(
                id = "library_info",
                locationId = LIBRARY_ID,
                title = "Library Hours",
                description = "Open Monday to Saturday, 8 AM to 9 PM. Extended hours during finals week.",
                yawDegrees = -30f
            )
        )
    )
}
