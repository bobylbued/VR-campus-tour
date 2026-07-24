/**
 * Stereoscopic VR renderer using Three.js (Cardboard-style split-screen).
 */
const VRRenderer = (function () {
  const SPHERE_RADIUS = 500;
  const IPD = 0.064;

  let container = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let sphere = null;
  let animationId = null;
  let active = false;

  let baseYaw = 0;
  let basePitch = 0;
  let orientAlpha = 0;
  let orientBeta = 0;
  let orientGamma = 0;
  let orientListener = null;
  let gyroSensitivity = 1;

  let gazeTargets = [];
  let onGazeActivate = null;

  function degToRad(d) { return d * Math.PI / 180; }

  function marzipanoToVector3(yawRad, pitchRad, radius) {
    const x = radius * Math.cos(pitchRad) * Math.sin(yawRad);
    const y = radius * Math.sin(pitchRad);
    const z = -radius * Math.cos(pitchRad) * Math.cos(yawRad);
    return new THREE.Vector3(x, y, z);
  }

  function init(containerEl) {
    container = containerEl;
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000);
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / 2 / window.innerHeight, 0.1, 2000);

    window.addEventListener('resize', onResize);
  }

  function onResize() {
    if (!renderer || !camera) return;
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / 2 / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  async function loadPanorama(imagePath, links, hotspots) {
    if (sphere) {
      scene.remove(sphere);
      sphere.geometry.dispose();
      sphere.material.map.dispose();
      sphere.material.dispose();
      sphere = null;
    }

    gazeTargets.forEach(t => {
      if (t.mesh) {
        scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
      }
    });
    gazeTargets = [];

    return new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        imagePath,
        (texture) => {
          const geometry = new THREE.SphereGeometry(SPHERE_RADIUS, 64, 32);
          geometry.scale(-1, 1, 1);
          const material = new THREE.MeshBasicMaterial({ map: texture });
          sphere = new THREE.Mesh(geometry, material);
          scene.add(sphere);

          links.forEach(link => addGazeTarget({
            id: `link-${link.to_id}`,
            type: 'link',
            yaw: degToRad(link.yaw),
            pitch: degToRad(link.pitch),
            data: link,
            radius: 0.08,
          }));

          hotspots.forEach(hs => addGazeTarget({
            id: `hotspot-${hs.id}`,
            type: 'hotspot',
            yaw: degToRad(hs.yaw),
            pitch: degToRad(hs.pitch),
            data: hs,
            radius: 0.06,
          }));

          resolve();
        },
        undefined,
        reject
      );
    });
  }

  function addGazeTarget({ id, type, yaw, pitch, data, radius }) {
    const pos = marzipanoToVector3(yaw, pitch, SPHERE_RADIUS * 0.95);
    const geometry = new THREE.SphereGeometry(SPHERE_RADIUS * radius, 16, 16);
    const material = new THREE.MeshBasicMaterial({
      color: type === 'link' ? 0x1a56db : 0xeab308,
      transparent: true,
      opacity: 0.01,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(pos);
    scene.add(mesh);

    gazeTargets.push({ id, type, yaw, pitch, data, mesh, radius });
  }

  function addUIGazeTarget(id, element, type, data, options = {}) {
    gazeTargets.push({
      id,
      type,
      element,
      data,
      isUI: true,
      gazeZone: options.gazeZone || 'center',
    });
  }

  function clearUIGazeTargets() {
    gazeTargets = gazeTargets.filter(t => !t.isUI);
  }

  function setGazeCallback(callback) {
    onGazeActivate = callback;
  }

  function applyOrientation() {
    const alpha = orientAlpha * gyroSensitivity;
    const beta = orientBeta * gyroSensitivity;
    const gamma = orientGamma * gyroSensitivity;

    const euler = new THREE.Euler(
      THREE.MathUtils.degToRad(beta),
      THREE.MathUtils.degToRad(alpha),
      THREE.MathUtils.degToRad(-gamma),
      'YXZ'
    );

    camera.quaternion.setFromEuler(euler);
    camera.quaternion.multiply(
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(basePitch, baseYaw, 0, 'YXZ')
      )
    );
  }

  function startOrientationTracking(sensitivity) {
    gyroSensitivity = sensitivity || 1;

    orientListener = (event) => {
      if (event.alpha !== null) orientAlpha = event.alpha;
      if (event.beta !== null) orientBeta = event.beta;
      if (event.gamma !== null) orientGamma = event.gamma;
    };

    window.addEventListener('deviceorientation', orientListener, true);
  }

  function stopOrientationTracking() {
    if (orientListener) {
      window.removeEventListener('deviceorientation', orientListener, true);
      orientListener = null;
    }
  }

  async function requestOrientationPermission() {
    if (window.DeviceOrientationEvent &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const result = await DeviceOrientationEvent.requestPermission();
        return result === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }

  function renderEye(x, width, height, eyeOffset) {
    const eyeSeparation = IPD * SPHERE_RADIUS * 0.5;
    camera.position.set(eyeOffset * eyeSeparation, 0, 0);
    camera.updateMatrixWorld();

    renderer.setViewport(x, 0, width, height);
    renderer.setScissor(x, 0, width, height);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
  }

  function getCameraDirection() {
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyQuaternion(camera.quaternion);
    return dir;
  }

  function isLookingAtBottomZone() {
    // In landscape VR headset use, tilting head down increases beta toward ~120–160°
    return orientBeta > 55 && orientBeta < 145;
  }

  function getGazeCheckPoints() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return [
      { id: 'left-eye', x: w * 0.25, y: h * 0.5 },
      { id: 'right-eye', x: w * 0.75, y: h * 0.5 },
      { id: 'bottom-center', x: w * 0.5, y: h * 0.88 },
    ];
  }

  function getGazeHit() {
    const checkPoints = getGazeCheckPoints();

    let closest = null;
    let closestScore = Infinity;
    let activePoint = null;

    gazeTargets.forEach(target => {
      if (target.isUI) {
        const rect = target.element.getBoundingClientRect();

        if (target.gazeZone === 'bottom') {
          if (isLookingAtBottomZone()) {
            const point = checkPoints.find(p => p.id === 'bottom-center');
            const dist = Math.hypot(
              point.x - (rect.left + rect.width / 2),
              point.y - (rect.top + rect.height / 2)
            );
            if (dist < closestScore) {
              closestScore = dist;
              closest = target;
              activePoint = point;
            }
          }
          return;
        }

        const points = checkPoints.filter(p => p.id !== 'bottom-center');

        for (const point of points) {
          if (point.x >= rect.left && point.x <= rect.right &&
              point.y >= rect.top && point.y <= rect.bottom) {
            const dist = Math.hypot(
              point.x - (rect.left + rect.width / 2),
              point.y - (rect.top + rect.height / 2)
            );
            if (dist < closestScore) {
              closestScore = dist;
              closest = target;
              activePoint = point;
            }
            break;
          }
        }
        return;
      }

      const dir = getCameraDirection();
      const targetDir = target.mesh.position.clone().normalize();
      const angle = dir.angleTo(targetDir);
      const threshold = target.radius * 1.5;
      if (angle < threshold && angle < closestScore) {
        closestScore = angle;
        closest = target;
        activePoint = checkPoints.find(p => p.id === 'left-eye');
      }
    });

    if (closest) {
      closest._activeGazePoint = activePoint;
    }
    return closest;
  }

  let gazeState = { target: null, startTime: 0, progress: 0 };
  let dwellTimeMs = 2000;
  let onGazeProgress = null;

  function setDwellTime(seconds) {
    dwellTimeMs = seconds * 1000;
  }

  function setGazeProgressCallback(callback) {
    onGazeProgress = callback;
  }

  function updateGaze() {
    const hit = getGazeHit();

    if (hit && hit.id === gazeState.target?.id) {
      const elapsed = Date.now() - gazeState.startTime;
      gazeState.progress = Math.min(elapsed / dwellTimeMs, 1);
      if (onGazeProgress) {
        onGazeProgress(gazeState.progress, hit, hit._activeGazePoint);
      }
      if (gazeState.progress >= 1) {
        if (onGazeActivate) {
          onGazeActivate(hit);
        }
        gazeState = { target: null, startTime: 0, progress: 0 };
        if (onGazeProgress) onGazeProgress(0, null, null);
      }
    } else if (hit) {
      gazeState = { target: hit, startTime: Date.now(), progress: 0 };
      if (onGazeProgress) onGazeProgress(0, hit, hit._activeGazePoint);
    } else {
      if (gazeState.target) {
        gazeState = { target: null, startTime: 0, progress: 0 };
        if (onGazeProgress) onGazeProgress(0, null, null);
      }
    }
  }

  function animate() {
    if (!active) return;
    animationId = requestAnimationFrame(animate);

    applyOrientation();

    const halfW = window.innerWidth / 2;
    const h = window.innerHeight;

    renderEye(0, halfW, h, -0.5);
    renderEye(halfW, halfW, h, 0.5);

    updateGaze();
  }

  function enter() {
    active = true;
    container.style.display = 'block';
    animate();
  }

  function exit() {
    active = false;
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    stopOrientationTracking();
    container.style.display = 'none';
    gazeState = { target: null, startTime: 0, progress: 0 };
  }

  function isActive() {
    return active;
  }

  function destroy() {
    exit();
    if (renderer) {
      renderer.dispose();
      container.removeChild(renderer.domElement);
    }
    window.removeEventListener('resize', onResize);
  }

  return {
    init,
    loadPanorama,
    addGazeTarget,
    addUIGazeTarget,
    clearUIGazeTargets,
    setGazeCallback,
    setGazeProgressCallback,
    setDwellTime,
    requestOrientationPermission,
    startOrientationTracking,
    stopOrientationTracking,
    enter,
    exit,
    isActive,
    destroy,
    getGazeHit,
    onResize,
  };
})();
