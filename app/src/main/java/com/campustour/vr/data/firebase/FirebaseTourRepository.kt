package com.campustour.vr.data.firebase

import android.net.Uri
import com.campustour.vr.data.model.CampusTourGraph
import com.campustour.vr.data.model.InfoHotspot
import com.campustour.vr.data.model.NavigationLink
import com.campustour.vr.data.model.TourLocation
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.storage.FirebaseStorage
import kotlinx.coroutines.tasks.await

class FirebaseTourRepository(
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance(),
    private val storage: FirebaseStorage = FirebaseStorage.getInstance(),
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    suspend fun fetchTourGraph(): CampusTourGraph {
        val locations = firestore.collection(LOCATIONS)
            .get()
            .await()
            .documents
            .mapNotNull { doc ->
                val data = doc.data ?: return@mapNotNull null
                TourLocation(
                    id = doc.id,
                    name = data["name"] as? String ?: return@mapNotNull null,
                    description = data["description"] as? String ?: "",
                    panoramaUrl = data["panoramaUrl"] as? String ?: return@mapNotNull null,
                    audioUrl = data["audioUrl"] as? String,
                    isStartLocation = data["isStartLocation"] as? Boolean ?: false
                )
            }

        val links = firestore.collection(NAVIGATION_LINKS)
            .get()
            .await()
            .documents
            .mapNotNull { doc ->
                val data = doc.data ?: return@mapNotNull null
                NavigationLink(
                    id = doc.id,
                    fromLocationId = data["fromLocationId"] as? String ?: return@mapNotNull null,
                    toLocationId = data["toLocationId"] as? String ?: return@mapNotNull null,
                    yawDegrees = (data["yawDegrees"] as? Number)?.toFloat() ?: 0f,
                    pitchDegrees = (data["pitchDegrees"] as? Number)?.toFloat() ?: 0f,
                    label = data["label"] as? String ?: ""
                )
            }

        val hotspots = firestore.collection(INFO_HOTSPOTS)
            .get()
            .await()
            .documents
            .mapNotNull { doc ->
                val data = doc.data ?: return@mapNotNull null
                InfoHotspot(
                    id = doc.id,
                    locationId = data["locationId"] as? String ?: return@mapNotNull null,
                    title = data["title"] as? String ?: return@mapNotNull null,
                    description = data["description"] as? String ?: "",
                    audioUrl = data["audioUrl"] as? String,
                    yawDegrees = (data["yawDegrees"] as? Number)?.toFloat() ?: 0f,
                    pitchDegrees = (data["pitchDegrees"] as? Number)?.toFloat() ?: 0f
                )
            }

        return CampusTourGraph(locations, links, hotspots)
    }

    suspend fun upsertLocation(location: TourLocation) {
        firestore.collection(LOCATIONS).document(location.id).set(
            mapOf(
                "name" to location.name,
                "description" to location.description,
                "panoramaUrl" to location.panoramaUrl,
                "audioUrl" to location.audioUrl,
                "isStartLocation" to location.isStartLocation
            )
        ).await()
    }

    suspend fun upsertNavigationLink(link: NavigationLink) {
        firestore.collection(NAVIGATION_LINKS).document(link.id).set(
            mapOf(
                "fromLocationId" to link.fromLocationId,
                "toLocationId" to link.toLocationId,
                "yawDegrees" to link.yawDegrees,
                "pitchDegrees" to link.pitchDegrees,
                "label" to link.label
            )
        ).await()
    }

    suspend fun uploadPanorama(locationId: String, imageUri: Uri): String {
        val ref = storage.reference.child("panoramas/$locationId.jpg")
        ref.putFile(imageUri).await()
        return ref.downloadUrl.await().toString()
    }

    suspend fun ensureAdminSignedIn(email: String, password: String) {
        if (auth.currentUser == null) {
            auth.signInWithEmailAndPassword(email, password).await()
        }
    }

    companion object {
        private const val LOCATIONS = "locations"
        private const val NAVIGATION_LINKS = "navigation_links"
        private const val INFO_HOTSPOTS = "info_hotspots"
    }
}
