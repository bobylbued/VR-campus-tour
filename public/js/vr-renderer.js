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

  function addUIGazeTarget(id, element, type, data) {
    gazeTargets.push({ id, type, element, data, isUI: true });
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

  function getGazeHit() {
    const dir = getCameraDirection();
    const cameraPos = new THREE.Vector3();
    camera.getWorldPosition(cameraPos);

    let closest = null;
    let closestAngle = Infinity;

    gazeTargets.forEach(target => {
      if (target.isUI) {
        const rect = target.element.getBoundingClientRect();
        const eyeCenters = [
          { x: window.innerWidth * 0.25, y: window.innerHeight * 0.5 },
          { x: window.innerWidth * 0.75, y: window.innerHeight * 0.5 },
        ];

        for (const center of eyeCenters) {
          if (center.x >= rect.left && center.x <= rect.right &&
              center.y >= rect.top && center.y <= rect.bottom) {
            const dist = Math.hypot(
              center.x - (rect.left + rect.width / 2),
              center.y - (rect.top + rect.height / 2)
            );
            if (dist < closestAngle) {
              closestAngle = dist;
              closest = target;
            }
            break;
          }
        }
        return;
      }

      const targetDir = target.mesh.position.clone().normalize();
      const angle = dir.angleTo(targetDir);
      const threshold = target.radius * 1.5;
      if (angle < threshold && angle < closestAngle) {
        closestAngle = angle;
        closest = target;
      }
    });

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
        onGazeProgress(gazeState.progress, hit);
      }
      if (gazeState.progress >= 1) {
        if (onGazeActivate) {
          onGazeActivate(hit);
        }
        gazeState = { target: null, startTime: 0, progress: 0 };
        if (onGazeProgress) onGazeProgress(0, null);
      }
    } else if (hit) {
      gazeState = { target: hit, startTime: Date.now(), progress: 0 };
      if (onGazeProgress) onGazeProgress(0, hit);
    } else {
      if (gazeState.target) {
        gazeState = { target: null, startTime: 0, progress: 0 };
        if (onGazeProgress) onGazeProgress(0, null);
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
  };
})();
