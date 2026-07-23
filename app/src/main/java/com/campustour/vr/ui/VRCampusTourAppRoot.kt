package com.campustour.vr.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.campustour.vr.data.model.ViewMode
import com.campustour.vr.ui.admin.AdminScreen
import com.campustour.vr.ui.admin.AdminViewModel
import com.campustour.vr.ui.home.HomeScreen
import com.campustour.vr.ui.navigation.Routes
import com.campustour.vr.ui.settings.SettingsScreen
import com.campustour.vr.ui.settings.SettingsViewModel
import com.campustour.vr.ui.tour.TourScreen
import com.campustour.vr.ui.tour.TourViewModel

@Composable
fun VRCampusTourAppRoot() {
    val navController = rememberNavController()

    NavHost(
        navController = navController,
        startDestination = Routes.HOME
    ) {
        composable(Routes.HOME) {
            HomeScreen(
                onStartTour = { viewMode ->
                    navController.navigate(Routes.tour(viewMode.name))
                },
                onOpenSettings = { navController.navigate(Routes.SETTINGS) },
                onOpenAdmin = { navController.navigate(Routes.ADMIN) }
            )
        }

        composable(Routes.TOUR) { backStackEntry ->
            val viewModeName = backStackEntry.arguments?.getString("viewMode") ?: ViewMode.NON_VR.name
            val viewMode = runCatching { ViewMode.valueOf(viewModeName) }
                .getOrDefault(ViewMode.NON_VR)
            val tourViewModel: TourViewModel = viewModel()
            val settingsViewModel: SettingsViewModel = viewModel(
                factory = SettingsViewModel.factory(LocalContext.current.applicationContext)
            )
            TourScreen(
                viewMode = viewMode,
                tourViewModel = tourViewModel,
                settingsViewModel = settingsViewModel,
                onBack = { navController.popBackStack() }
            )
        }

        composable(Routes.SETTINGS) {
            val settingsViewModel: SettingsViewModel = viewModel(
                factory = SettingsViewModel.factory(LocalContext.current.applicationContext)
            )
            SettingsScreen(
                viewModel = settingsViewModel,
                onBack = { navController.popBackStack() }
            )
        }

        composable(Routes.ADMIN) {
            val adminViewModel: AdminViewModel = viewModel()
            AdminScreen(
                viewModel = adminViewModel,
                onBack = { navController.popBackStack() }
            )
        }
    }
}
