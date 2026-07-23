package com.campustour.vr.ui.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.campustour.vr.R

@Composable
fun AdminScreen(
    viewModel: AdminViewModel,
    onBack: () -> Unit
) {
    val state by viewModel.uiState.collectAsState()

    Scaffold { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(stringResource(R.string.admin_panel), style = MaterialTheme.typography.headlineMedium)
            Text(stringResource(R.string.firebase_setup_hint))

            if (state.isLoading) {
                CircularProgressIndicator()
                return@Column
            }

            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.adminEmail,
                onValueChange = viewModel::updateAdminEmail,
                label = { Text("Admin Email") }
            )
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.adminPassword,
                onValueChange = viewModel::updateAdminPassword,
                label = { Text("Admin Password") }
            )

            Text("Create / Update Location", style = MaterialTheme.typography.titleMedium)
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.newLocationId,
                onValueChange = viewModel::updateNewLocationId,
                label = { Text("Location ID") }
            )
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.newLocationName,
                onValueChange = viewModel::updateNewLocationName,
                label = { Text("Location Name") }
            )
            Button(onClick = viewModel::saveLocation) {
                Text(stringResource(R.string.upload_panorama))
            }

            Spacer(modifier = Modifier.height(8.dp))
            Text(stringResource(R.string.connect_locations), style = MaterialTheme.typography.titleMedium)
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.linkFromId,
                onValueChange = viewModel::updateLinkFromId,
                label = { Text("From Location ID") }
            )
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.linkToId,
                onValueChange = viewModel::updateLinkToId,
                label = { Text("To Location ID") }
            )
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = state.linkYaw,
                onValueChange = viewModel::updateLinkYaw,
                label = { Text("Arrow Yaw (degrees)") }
            )
            Button(onClick = viewModel::saveNavigationLink) {
                Text(stringResource(R.string.save))
            }

            state.graph?.locations?.forEach { location ->
                Text("• ${location.id}: ${location.name}")
            }

            state.statusMessage?.let { message ->
                Text(message, color = MaterialTheme.colorScheme.primary)
            }

            Button(onClick = onBack) {
                Text(stringResource(R.string.back))
            }
        }
    }
}
