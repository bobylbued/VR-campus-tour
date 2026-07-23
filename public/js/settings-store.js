const DEFAULT_SETTINGS = {
  language: 'en',
  audioNarration: true,
  gyroSensitivity: 1,
  mouseSensitivity: 1,
  autoRotate: false,
  showHotspotLabels: true,
  dwellTime: 2,
};

const SettingsStore = {
  get() {
    try {
      const stored = localStorage.getItem('vrCampusSettings');
      return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  save(settings) {
    localStorage.setItem('vrCampusSettings', JSON.stringify(settings));
  },
};
