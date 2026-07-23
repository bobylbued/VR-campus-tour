const settings = SettingsStore.get();

document.getElementById('language').value = settings.language;
document.getElementById('audioNarration').checked = settings.audioNarration;
document.getElementById('gyroSensitivity').value = settings.gyroSensitivity;
document.getElementById('mouseSensitivity').value = settings.mouseSensitivity;
document.getElementById('autoRotate').checked = settings.autoRotate;
document.getElementById('showHotspotLabels').checked = settings.showHotspotLabels;
document.getElementById('dwellTime').value = String(settings.dwellTime || 2);

document.getElementById('gyroValue').textContent = settings.gyroSensitivity.toFixed(1);
document.getElementById('mouseValue').textContent = settings.mouseSensitivity.toFixed(1);

document.getElementById('gyroSensitivity').addEventListener('input', (e) => {
  document.getElementById('gyroValue').textContent = parseFloat(e.target.value).toFixed(1);
});

document.getElementById('mouseSensitivity').addEventListener('input', (e) => {
  document.getElementById('mouseValue').textContent = parseFloat(e.target.value).toFixed(1);
});

document.getElementById('settingsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  SettingsStore.save({
    language: document.getElementById('language').value,
    audioNarration: document.getElementById('audioNarration').checked,
    gyroSensitivity: parseFloat(document.getElementById('gyroSensitivity').value),
    mouseSensitivity: parseFloat(document.getElementById('mouseSensitivity').value),
    autoRotate: document.getElementById('autoRotate').checked,
    showHotspotLabels: document.getElementById('showHotspotLabels').checked,
    dwellTime: parseInt(document.getElementById('dwellTime').value, 10),
  });

  const btn = e.target.querySelector('[type="submit"]');
  const original = btn.textContent;
  btn.textContent = 'Saved!';
  setTimeout(() => { btn.textContent = original; }, 2000);
});
