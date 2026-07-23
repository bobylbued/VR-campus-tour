package com.campustour.vr

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.campustour.vr.ui.VRCampusTourAppRoot
import com.campustour.vr.ui.theme.VRCampusTourTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            VRCampusTourTheme {
                VRCampusTourAppRoot()
            }
        }
    }
}
