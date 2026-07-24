(function () {
  const settings = SettingsStore.get();
  const params = new URLSearchParams(window.location.search);
  const startId = params.get('id');
  const vrMode = params.get('vr') === 'true';

  let viewer, scene, sceneView;
  let currentPanorama = null;
  let autoRotateTimer = null;
  let vrActive = false;
  let marzipanoVisible = true;
  let vrEntering = false;

  const loading = document.getElementById('loading');
  const locationName = document.getElementById('locationName');
  const infoPanel = document.getElementById('infoPanel');
  const panoElement = document.getElementById('pano');
  const vrContainer = document.getElementById('vrContainer');
  const gazeProgressLeft = document.getElementById('gazeProgressLeft');
  const gazeProgressRight = document.getElementById('gazeProgressRight');
  const btnExitVR = document.getElementById('btnExitVR');
  const exitGazeProgress = document.querySelector('.vr-exit-gaze-progress');
  const tourOverlay = document.querySelector('.tour-overlay');

  document.getElementById('btnHome').addEventListener('click', () => {
    if (vrActive) disableVR();
    window.location.href = '/';
  });

  document.getElementById('btnSettings').addEventListener('click', () => {
    if (vrActive) disableVR();
    window.location.href = '/settings.html';
  });

  document.getElementById('closeInfo').addEventListener('click', closeInfoPanel);
  document.getElementById('btnVR').addEventListener('click', toggleVR);
  btnExitVR.addEventListener('click', () => disableVR());

  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  function onFullscreenChange() {
    if (!VRSession.isFullscreen() && vrActive && !vrEntering) {
      disableVR();
    }
  }

  function initViewer() {
    viewer = new Marzipano.Viewer(panoElement, {
      controls: { mouseViewMode: 'drag' },
    });

    VRRenderer.init(vrContainer);
    VRRenderer.setDwellTime(settings.dwellTime || 2);
    VRRenderer.setGazeCallback(handleGazeActivate);
    VRRenderer.setGazeProgressCallback(updateGazeProgressUI);
  }

  function updateGazeProgressUI(progress, target, gazePoint) {
    if (!vrActive) return;

    const centerCircumference = 2 * Math.PI * 18;
    const centerOffset = centerCircumference * (1 - progress);
    const centerRings = document.querySelectorAll('.gaze-progress-ring');
    const exitCircumference = 2 * Math.PI * 22;
    const exitOffset = exitCircumference * (1 - progress);

    const isExitTarget = target && target.id === 'btnExitVR';
    const isBottomGaze = gazePoint && gazePoint.id === 'bottom-center';

    if (progress > 0 && target && (isExitTarget || isBottomGaze)) {
      gazeProgressLeft.classList.remove('active');
      gazeProgressRight.classList.remove('active');
      centerRings.forEach(ring => { ring.style.strokeDashoffset = centerCircumference; });
      btnExitVR.classList.add('gaze-active');
      if (exitGazeProgress) {
        exitGazeProgress.style.strokeDashoffset = exitOffset;
      }
    } else if (progress > 0 && target) {
      btnExitVR.classList.remove('gaze-active');
      if (exitGazeProgress) {
        exitGazeProgress.style.strokeDashoffset = exitCircumference;
      }
      gazeProgressLeft.classList.add('active');
      gazeProgressRight.classList.add('active');
      centerRings.forEach(ring => { ring.style.strokeDashoffset = centerOffset; });
    } else {
      gazeProgressLeft.classList.remove('active');
      gazeProgressRight.classList.remove('active');
      btnExitVR.classList.remove('gaze-active');
      centerRings.forEach(ring => { ring.style.strokeDashoffset = centerCircumference; });
      if (exitGazeProgress) {
        exitGazeProgress.style.strokeDashoffset = exitCircumference;
      }
    }
  }

  function handleGazeActivate(target) {
    if (target.type === 'link') {
      stopAutoRotate();
      if (marzipanoVisible && scene) {
        viewer.destroyScene(scene);
      }
      loadPanorama(target.data.to_id, true);
    } else if (target.type === 'hotspot') {
      showInfoPanel(target.data);
    } else if (target.type === 'ui') {
      if (target.data.action) target.data.action();
    }
  }

  function registerVRUIControls() {
    VRRenderer.clearUIGazeTargets();

    VRRenderer.addUIGazeTarget('btnExitVR', btnExitVR, 'ui', {
      action: () => disableVR(),
    }, { gazeZone: 'bottom' });

    if (infoPanel.classList.contains('open')) {
      VRRenderer.addUIGazeTarget('closeInfo', document.getElementById('closeInfo'), 'ui', {
        action: () => closeInfoPanel(),
      });
    }
  }

  async function loadPanorama(id, fromVR = false) {
    loading.classList.remove('hidden');

    try {
      const res = await fetch(`/api/panoramas/${id}`);
      if (!res.ok) throw new Error('Panorama not found');
      const data = await res.json();
      currentPanorama = data;

      locationName.textContent = data.name;
      history.replaceState(null, '', `?id=${data.id}`);

      if (vrActive) {
        await VRRenderer.loadPanorama(data.image_path, data.links, data.hotspots);
        registerVRUIControls();
      } else {
        const source = Marzipano.ImageUrlSource.fromString(data.image_path);
        const geometry = new Marzipano.EquirectGeometry([{ width: 4096 }]);
        const limiter = Marzipano.RectilinearView.limit.traditional(4096, 120 * Math.PI / 180);
        sceneView = new Marzipano.RectilinearView({ yaw: 0, pitch: 0, fov: Math.PI / 2 }, limiter);
        sceneView.setParameters({ fov: Math.PI / 2 / settings.mouseSensitivity });

        scene = viewer.createScene({
          source,
          geometry,
          view: sceneView,
          pinFirstLevel: true,
        });

        scene.switchTo({ transitionDuration: 1000 });
        addHotspots(data);
      }

      if (settings.autoRotate && !vrActive) {
        startAutoRotate();
      }
    } catch (err) {
      locationName.textContent = 'Error loading panorama';
      console.error(err);
    } finally {
      loading.classList.add('hidden');
    }
  }

  function addHotspots(data) {
    data.links.forEach((link) => {
      const el = document.createElement('div');
      el.className = 'link-hotspot';
      el.innerHTML = '➤';
      el.title = link.label || link.to_name;
      if (settings.showHotspotLabels) {
        el.title = `${link.label || 'Go'} → ${link.to_name}`;
      }

      el.addEventListener('click', () => {
        stopAutoRotate();
        viewer.destroyScene(scene);
        loadPanorama(link.to_id);
      });

      scene.hotspotContainer().createHotspot(el, {
        yaw: link.yaw * Math.PI / 180,
        pitch: link.pitch * Math.PI / 180,
      });
    });

    data.hotspots.forEach((hotspot) => {
      const el = document.createElement('div');
      el.className = 'info-hotspot';
      el.innerHTML = 'ℹ';
      el.title = hotspot.title;

      el.addEventListener('click', () => showInfoPanel(hotspot));

      scene.hotspotContainer().createHotspot(el, {
        yaw: hotspot.yaw * Math.PI / 180,
        pitch: hotspot.pitch * Math.PI / 180,
      });
    });
  }

  function showInfoPanel(hotspot) {
    document.getElementById('infoTitle').textContent = hotspot.title;
    document.getElementById('infoDescription').textContent = hotspot.description || '';

    const img = document.getElementById('infoImage');
    if (hotspot.image_path) {
      img.src = hotspot.image_path;
      img.style.display = 'block';
    } else {
      img.style.display = 'none';
    }

    const audio = document.getElementById('infoAudio');
    if (hotspot.audio_path && settings.audioNarration) {
      audio.src = hotspot.audio_path;
      audio.style.display = 'block';
      audio.play().catch(() => {});
    } else {
      audio.style.display = 'none';
      audio.pause();
    }

    infoPanel.classList.add('open');
    if (vrActive) registerVRUIControls();
  }

  function closeInfoPanel() {
    infoPanel.classList.remove('open');
    const audio = document.getElementById('infoAudio');
    audio.pause();
    if (vrActive) registerVRUIControls();
  }

  function startAutoRotate() {
    stopAutoRotate();
    autoRotateTimer = setInterval(() => {
      if (sceneView) {
        sceneView.setYaw(sceneView.yaw() + 0.002);
      }
    }, 30);
  }

  function stopAutoRotate() {
    if (autoRotateTimer) {
      clearInterval(autoRotateTimer);
      autoRotateTimer = null;
    }
  }

  async function toggleVR() {
    if (vrActive) {
      disableVR();
    } else {
      await enableVR();
    }
  }

  function preventTouchInVR(e) {
    if (vrActive) e.preventDefault();
  }

  async function enableVR() {
    if (vrActive || vrEntering) return;
    vrEntering = true;
    stopAutoRotate();

    const granted = await VRRenderer.requestOrientationPermission();
    if (!granted) {
      console.warn('Device orientation permission denied');
    }

    await VRSession.begin();

    vrActive = true;
    marzipanoVisible = false;
    panoElement.style.display = 'none';
    document.body.classList.add('vr-mode');
    btnExitVR.classList.add('visible');
    document.getElementById('btnVR').classList.add('active');
    document.getElementById('btnVR').textContent = '🥽 Exit VR';

    document.addEventListener('touchstart', preventTouchInVR, { passive: false });
    document.addEventListener('touchmove', preventTouchInVR, { passive: false });

    if (currentPanorama) {
      await VRRenderer.loadPanorama(
        currentPanorama.image_path,
        currentPanorama.links,
        currentPanorama.hotspots
      );
    }

    VRRenderer.startOrientationTracking(settings.gyroSensitivity);
    VRRenderer.setDwellTime(settings.dwellTime || 2);
    VRRenderer.enter();
    registerVRUIControls();

    window.addEventListener('orientationchange', onVROrientationChange);

    vrEntering = false;
  }

  function onVROrientationChange() {
    if (!vrActive) return;
    VRSession.updatePortraitBlocker();
    if (!VRSession.isPortrait()) {
      VRSession.lockLandscape();
      VRRenderer.onResize?.();
    }
  }

  async function disableVR() {
    if (!vrActive && !vrEntering) return;

    vrActive = false;
    vrEntering = false;
    marzipanoVisible = true;

    VRRenderer.exit();
    panoElement.style.display = 'block';
    document.body.classList.remove('vr-mode');
    btnExitVR.classList.remove('visible', 'gaze-active');
    document.getElementById('btnVR').classList.remove('active');
    document.getElementById('btnVR').textContent = '🥽 VR';
    gazeProgressLeft.classList.remove('active');
    gazeProgressRight.classList.remove('active');

    document.removeEventListener('touchstart', preventTouchInVR);
    document.removeEventListener('touchmove', preventTouchInVR);
    window.removeEventListener('orientationchange', onVROrientationChange);

    await VRSession.end();

    if (scene) {
      viewer.destroyScene(scene);
      scene = null;
    }
    if (currentPanorama) {
      await loadPanorama(currentPanorama.id);
    }
  }

  async function start() {
    initViewer();

    let panoramaId = startId;
    if (!panoramaId) {
      const res = await fetch('/api/panoramas/start');
      const start = await res.json();
      if (!start) {
        loading.innerHTML = '<div style="text-align:center"><p>No panoramas uploaded yet.</p><p style="margin-top:1rem"><a href="/admin/login.html">Admin Panel</a> to add locations.</p></div>';
        return;
      }
      panoramaId = start.id;
    }

    await loadPanorama(panoramaId);

    if (vrMode) {
      await enableVR();
    }
  }

  start();
})();
