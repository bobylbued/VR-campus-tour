(function () {
  const token = localStorage.getItem('adminToken');
  if (!token) {
    window.location.href = '/admin/login.html';
    return;
  }

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const authHeaders = () => ({ ...headers(), 'Content-Type': 'application/json' });

  let panoramas = [];
  let currentPanoramaId = null;
  let currentPanoramaData = null;
  let viewer = null;
  let scene = null;
  let sceneView = null;
  let editMode = false;
  let linkHotspots = [];
  let selectedLinkId = null;
  let pendingCoords = null;
  let draggingHotspot = null;

  const editorPano = document.getElementById('editorPano');
  const editorLoading = document.getElementById('editorLoading');
  const editorHint = document.getElementById('editorHint');
  const editModeBadge = document.getElementById('editModeBadge');
  const editorViewport = document.getElementById('editorViewport');
  const linkPanel = document.getElementById('linkPanel');
  const panoramaSelect = document.getElementById('editorPanoramaSelect');
  const panelDestination = document.getElementById('panelDestination');
  const panelLabel = document.getElementById('panelLabel');
  const panelTitle = document.getElementById('panelTitle');

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401) {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin/login.html';
      throw new Error('Session expired');
    }
    return res;
  }

  function radToDeg(rad) {
    return rad * 180 / Math.PI;
  }

  function degToRad(deg) {
    return deg * Math.PI / 180;
  }

  function initViewer() {
    viewer = new Marzipano.Viewer(editorPano, {
      controls: { mouseViewMode: 'drag' },
    });
  }

  async function loadPanoramas() {
    const res = await fetch('/api/panoramas');
    panoramas = await res.json();

    panoramaSelect.innerHTML = panoramas.map(p =>
      `<option value="${p.id}">${p.name}</option>`
    ).join('');

    populateDestinationSelect();

    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    if (urlId && panoramas.some(p => p.id == urlId)) {
      panoramaSelect.value = urlId;
    }

    if (panoramas.length > 0) {
      await loadPanorama(parseInt(panoramaSelect.value, 10));
    } else {
      editorLoading.innerHTML = '<span>No panoramas uploaded yet.</span>';
    }
  }

  function populateDestinationSelect(excludeId) {
    panelDestination.innerHTML = panoramas
      .filter(p => p.id !== excludeId)
      .map(p => `<option value="${p.id}">${p.name}</option>`)
      .join('');
  }

  async function loadPanorama(id) {
    editorLoading.classList.remove('hidden');
    currentPanoramaId = id;
    closePanel();
    clearLinkHotspots();

    try {
      const res = await fetch(`/api/panoramas/${id}`);
      if (!res.ok) throw new Error('Panorama not found');
      currentPanoramaData = await res.json();

      history.replaceState(null, '', `?id=${id}`);
      populateDestinationSelect(id);

      if (scene) {
        viewer.destroyScene(scene);
      }

      const source = Marzipano.ImageUrlSource.fromString(currentPanoramaData.image_path);
      const geometry = new Marzipano.EquirectGeometry([{ width: 4096 }]);
      const limiter = Marzipano.RectilinearView.limit.traditional(4096, 120 * Math.PI / 180);
      sceneView = new Marzipano.RectilinearView({ yaw: 0, pitch: 0, fov: Math.PI / 2 }, limiter);

      scene = viewer.createScene({
        source,
        geometry,
        view: sceneView,
        pinFirstLevel: true,
      });

      scene.switchTo();
      renderExistingLinks(currentPanoramaData.links);
    } catch (err) {
      console.error(err);
    } finally {
      editorLoading.classList.add('hidden');
    }
  }

  function clearLinkHotspots() {
    linkHotspots.forEach(h => {
      if (h.marzipanoHotspot) {
        scene.hotspotContainer().destroyHotspot(h.marzipanoHotspot);
      }
    });
    linkHotspots = [];
    selectedLinkId = null;
  }

  function renderExistingLinks(links) {
    links.forEach(link => createLinkHotspot(link));
  }

  function createLinkHotspot(link) {
    const el = document.createElement('div');
    el.className = 'editor-link-hotspot';
    el.innerHTML = '➤';
    el.dataset.linkId = link.id;

    const label = document.createElement('span');
    label.className = 'hotspot-label';
    label.textContent = link.label || link.to_name || 'Go';
    el.appendChild(label);

    const yaw = degToRad(link.yaw);
    const pitch = degToRad(link.pitch);

    const marzipanoHotspot = scene.hotspotContainer().createHotspot(el, { yaw, pitch });

    const hotspotData = {
      id: link.id,
      to_id: link.to_panorama_id,
      to_name: link.to_name,
      label: link.label || 'Go',
      yaw: link.yaw,
      pitch: link.pitch,
      element: el,
      marzipanoHotspot,
    };

    el.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (editMode) {
        startDrag(hotspotData, e);
      } else {
        selectLink(hotspotData);
      }
    });

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!editMode) {
        selectLink(hotspotData);
      }
    });

    linkHotspots.push(hotspotData);
    return hotspotData;
  }

  function selectLink(hotspotData) {
    linkHotspots.forEach(h => h.element.classList.remove('selected'));
    hotspotData.element.classList.add('selected');
    selectedLinkId = hotspotData.id;
    pendingCoords = null;

    panelTitle.textContent = 'Edit Navigation Arrow';
    panelDestination.value = hotspotData.to_id;
    panelLabel.value = hotspotData.label;
    document.getElementById('panelDelete').style.display = 'block';
    linkPanel.classList.add('open');
  }

  function openNewLinkPanel(yaw, pitch) {
    linkHotspots.forEach(h => h.element.classList.remove('selected'));
    selectedLinkId = null;
    pendingCoords = { yaw, pitch };

    panelTitle.textContent = 'New Navigation Arrow';
    panelLabel.value = 'Go';
    if (panelDestination.options.length > 0) {
      panelDestination.selectedIndex = 0;
    }
    document.getElementById('panelDelete').style.display = 'none';
    linkPanel.classList.add('open');

    if (panelDestination.value) {
      saveCurrentLink();
    }
  }

  function closePanel() {
    linkPanel.classList.remove('open');
    selectedLinkId = null;
    pendingCoords = null;
    linkHotspots.forEach(h => h.element.classList.remove('selected'));
  }

  function startDrag(hotspotData, e) {
    draggingHotspot = hotspotData;
    hotspotData.element.classList.add('dragging');
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;

    const onMove = (moveEvent) => {
      if (!moved && (Math.abs(moveEvent.clientX - startX) > 4 || Math.abs(moveEvent.clientY - startY) > 4)) {
        moved = true;
        selectLink(hotspotData);
      }
      if (!moved) return;

      const rect = editorPano.getBoundingClientRect();
      const x = moveEvent.clientX - rect.left;
      const y = moveEvent.clientY - rect.top;
      const coords = sceneView.screenToCoordinates({ x, y });
      if (coords) {
        hotspotData.marzipanoHotspot.setPosition({ yaw: coords.yaw, pitch: coords.pitch });
        hotspotData.yaw = radToDeg(coords.yaw);
        hotspotData.pitch = radToDeg(coords.pitch);
      }
    };

    const onUp = async () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      hotspotData.element.classList.remove('dragging');
      draggingHotspot = null;

      if (!moved) {
        selectLink(hotspotData);
        return;
      }

      await apiFetch(`/api/links/${hotspotData.id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          yaw: hotspotData.yaw,
          pitch: hotspotData.pitch,
          to_panorama_id: hotspotData.to_id,
          label: hotspotData.label,
        }),
      });
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    e.preventDefault();
  }

  editorPano.addEventListener('click', (e) => {
    if (!editMode) return;
    if (e.target.closest('.editor-link-hotspot')) return;
    if (draggingHotspot) return;

    const rect = editorPano.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const coords = sceneView.screenToCoordinates({ x, y });
    if (!coords) return;

    openNewLinkPanel(radToDeg(coords.yaw), radToDeg(coords.pitch));
  });

  document.getElementById('btnEditMode').addEventListener('click', () => {
    editMode = !editMode;
    const btn = document.getElementById('btnEditMode');
    btn.textContent = editMode ? 'Exit Edit Mode' : 'Edit Navigation';
    btn.classList.toggle('btn-primary', !editMode);
    btn.classList.toggle('btn-danger', editMode);
    editorViewport.classList.toggle('edit-mode', editMode);
    editModeBadge.classList.toggle('active', editMode);
    editorHint.textContent = editMode
      ? 'Click anywhere on the panorama to place a navigation arrow. Drag existing arrows to reposition.'
      : 'Click "Edit Navigation" then click anywhere on the panorama to place an arrow.';
    if (!editMode) closePanel();
  });

  async function saveCurrentLink() {
    const toId = parseInt(panelDestination.value, 10);
    const label = panelLabel.value || 'Go';

    if (!toId) return;

    if (selectedLinkId) {
      const hotspot = linkHotspots.find(h => h.id === selectedLinkId);
      if (!hotspot) return;

      await apiFetch(`/api/links/${selectedLinkId}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          yaw: hotspot.yaw,
          pitch: hotspot.pitch,
          to_panorama_id: toId,
          label,
        }),
      });

      hotspot.to_id = toId;
      hotspot.label = label;
      hotspot.element.querySelector('.hotspot-label').textContent = label;
      hotspot.to_name = panoramas.find(p => p.id === toId)?.name || label;
    } else if (pendingCoords) {
      const res = await apiFetch('/api/links', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          from_panorama_id: currentPanoramaId,
          to_panorama_id: toId,
          yaw: pendingCoords.yaw,
          pitch: pendingCoords.pitch,
          label,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const destName = panoramas.find(p => p.id === toId)?.name || label;
        createLinkHotspot({
          id: data.id,
          to_panorama_id: toId,
          to_name: destName,
          label,
          yaw: pendingCoords.yaw,
          pitch: pendingCoords.pitch,
        });
        pendingCoords = null;
        selectedLinkId = data.id;
        document.getElementById('panelDelete').style.display = 'block';
        panelTitle.textContent = 'Edit Navigation Arrow';
      }
    }
  }

  document.getElementById('panelClose').addEventListener('click', closePanel);

  document.getElementById('panelSave').addEventListener('click', async () => {
    await saveCurrentLink();
    closePanel();
  });

  panelDestination.addEventListener('change', () => {
    saveCurrentLink();
  });

  panelLabel.addEventListener('change', () => {
    if (selectedLinkId) saveCurrentLink();
  });

  document.getElementById('panelDelete').addEventListener('click', async () => {
    if (!selectedLinkId) return;
    if (!confirm('Delete this navigation arrow?')) return;

    await apiFetch(`/api/links/${selectedLinkId}`, {
      method: 'DELETE',
      headers: headers(),
    });

    const idx = linkHotspots.findIndex(h => h.id === selectedLinkId);
    if (idx >= 0) {
      scene.hotspotContainer().destroyHotspot(linkHotspots[idx].marzipanoHotspot);
      linkHotspots.splice(idx, 1);
    }

    closePanel();
  });

  panoramaSelect.addEventListener('change', () => {
    loadPanorama(parseInt(panoramaSelect.value, 10));
  });

  apiFetch('/api/auth/verify', { headers: headers() })
    .then(r => r.json())
    .then(d => { if (!d.valid) throw new Error(); })
    .catch(() => {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin/login.html';
    });

  initViewer();
  loadPanoramas();
})();
