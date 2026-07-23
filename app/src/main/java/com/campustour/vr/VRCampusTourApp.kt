package com.campustour.vr

import android.app.Application
import com.google.firebase.FirebaseApp

class VRCampusTourApp : Application() {
    override fun onCreate() {
        super.onCreate()
        if (FirebaseApp.getApps(this).isEmpty()) {
            runCatching { FirebaseApp.initializeApp(this) }
        }
    }
}
