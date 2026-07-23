package com.campustour.vr.data.repository

import com.campustour.vr.data.firebase.FirebaseTourRepository
import com.campustour.vr.data.model.CampusTourGraph
import com.campustour.vr.data.model.SampleCampusData
import com.campustour.vr.data.model.TourLocation
import com.google.firebase.FirebaseApp

class TourRepository(
    private val firebaseRepository: FirebaseTourRepository = FirebaseTourRepository()
) {
    suspend fun loadTourGraph(): CampusTourGraph {
        if (!isFirebaseConfigured()) {
            return SampleCampusData.graph()
        }

        return runCatching { firebaseRepository.fetchTourGraph() }
            .getOrElse { SampleCampusData.graph() }
            .let { graph ->
                if (graph.locations.isEmpty()) SampleCampusData.graph() else graph
            }
    }

    suspend fun saveLocation(location: TourLocation) {
        if (isFirebaseConfigured()) {
            firebaseRepository.upsertLocation(location)
        }
    }

    private fun isFirebaseConfigured(): Boolean {
        return try {
            FirebaseApp.getInstance().options.applicationId.isNotBlank()
        } catch (e: IllegalStateException) {
            false
        }
    }
}
