package com.campustour.vr.ui.navigation

object Routes {
    const val HOME = "home"
    const val TOUR = "tour/{viewMode}"
    const val SETTINGS = "settings"
    const val ADMIN = "admin"

    fun tour(viewMode: String) = "tour/$viewMode"
}
