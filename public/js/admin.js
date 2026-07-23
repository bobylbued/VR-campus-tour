(function () {
  const token = localStorage.getItem('adminToken');
  if (!token) {
    window.location.href = '/admin/login.html';
    return;
  }

  let panoramas = [];

  const headers = () => ({
    Authorization: `Bearer ${token}`,
  });

  const authHeaders = () => ({
    ...headers(),
    'Content-Type': 'application/json',
  });

  function showAlert(message, type = 'success') {
    const box = document.getElementById('alertBox');
    box.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
    setTimeout(() => { box.innerHTML = ''; }, 4000);
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401) {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin/login.html';
      throw new Error('Session expired');
    }
    return res;
  }

  // Navigation
  document.querySelectorAll('.admin-nav button[data-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-nav button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
      document.getElementById(`section-${btn.dataset.section}`).classList.add('active');
    });
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/admin/login.html';
  });

  // Verify token on load
  apiFetch('/api/auth/verify', { headers: headers() })
    .then(r => r.json())
    .then(d => { if (!d.valid) throw new Error(); })
    .catch(() => {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin/login.html';
    });

  function populatePanoramaSelects() {
    const selects = ['filterLinksBy', 'hotspotPanorama', 'filterHotspotsBy'];
    selects.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const isFilter = id.startsWith('filter');
      el.innerHTML = isFilter ? '<option value="">All locations</option>' : '';
      panoramas.forEach((p) => {
        el.innerHTML += `<option value="${p.id}">${p.name}</option>`;
      });
    });
  }

  async function loadPanoramas() {
    const res = await fetch('/api/panoramas');
    panoramas = await res.json();
    populatePanoramaSelects();

    const tbody = document.getElementById('panoramaTable');
    tbody.innerHTML = panoramas.map(p => `
      <tr>
        <td><img src="${p.image_path}" alt="${p.name}"></td>
        <td>${p.name}</td>
        <td>${p.is_start ? '<span class="badge badge-start">Start</span>' : ''}</td>
        <td>
          <a href="/tour.html?id=${p.id}" class="btn btn-sm btn-edit" target="_blank">Preview</a>
          <a href="/admin/navigation-editor.html?id=${p.id}" class="btn btn-sm btn-edit">Edit Nav</a>
          <button class="btn btn-sm btn-danger" onclick="deletePanorama(${p.id})">Delete</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="4">No panoramas yet. Upload one above.</td></tr>';
  }

  window.deletePanorama = async (id) => {
    if (!confirm('Delete this panorama and all its links/hotspots?')) return;
    const res = await apiFetch(`/api/panoramas/${id}`, { method: 'DELETE', headers: headers() });
    if (res.ok) {
      showAlert('Panorama deleted');
      loadPanoramas();
      loadLinks();
      loadHotspots();
    }
  };

  document.getElementById('uploadPanoramaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('name', document.getElementById('panoName').value);
    formData.append('description', document.getElementById('panoDescription').value);
    formData.append('image', document.getElementById('panoImage').files[0]);
    formData.append('is_start', document.getElementById('panoIsStart').checked);

    const res = await apiFetch('/api/panoramas', {
      method: 'POST',
      headers: headers(),
      body: formData,
    });

    if (res.ok) {
      showAlert('Panorama uploaded successfully');
      e.target.reset();
      loadPanoramas();
    } else {
      const data = await res.json();
      showAlert(data.error || 'Upload failed', 'error');
    }
  });

  async function loadLinks() {
    const filterId = document.getElementById('filterLinksBy').value;
    const tbody = document.getElementById('linksTable');
    tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';

    let allLinks = [];
    const panosToLoad = filterId ? panoramas.filter(p => p.id == filterId) : panoramas;

    for (const p of panosToLoad) {
      const res = await fetch(`/api/links/panorama/${p.id}`);
      const links = await res.json();
      links.forEach(l => { l.from_name = p.name; });
      allLinks = allLinks.concat(links);
    }

    tbody.innerHTML = allLinks.map(l => `
      <tr>
        <td>${l.from_name}</td>
        <td>${l.to_name}</td>
        <td>${l.label}</td>
        <td>
          <a href="/admin/navigation-editor.html?id=${l.from_panorama_id}" class="btn btn-sm btn-edit">Edit</a>
          <button class="btn btn-sm btn-danger" onclick="deleteLink(${l.id})">Delete</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="4">No navigation links yet.</td></tr>';
  }

  window.deleteLink = async (id) => {
    if (!confirm('Delete this navigation link?')) return;
    const res = await apiFetch(`/api/links/${id}`, { method: 'DELETE', headers: headers() });
    if (res.ok) {
      showAlert('Link deleted');
      loadLinks();
    }
  };

  document.getElementById('filterLinksBy').addEventListener('change', loadLinks);

  async function loadHotspots() {
    const filterId = document.getElementById('filterHotspotsBy').value;
    const tbody = document.getElementById('hotspotsTable');
    tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';

    let allHotspots = [];
    const panosToLoad = filterId ? panoramas.filter(p => p.id == filterId) : panoramas;

    for (const p of panosToLoad) {
      const res = await fetch(`/api/hotspots/panorama/${p.id}`);
      const hotspots = await res.json();
      hotspots.forEach(h => { h.panorama_name = p.name; });
      allHotspots = allHotspots.concat(hotspots);
    }

    tbody.innerHTML = allHotspots.map(h => `
      <tr>
        <td>${h.panorama_name}</td>
        <td>${h.title}</td>
        <td>${h.yaw}°</td>
        <td>${h.pitch}°</td>
        <td><button class="btn btn-sm btn-danger" onclick="deleteHotspot(${h.id})">Delete</button></td>
      </tr>
    `).join('') || '<tr><td colspan="5">No hotspots yet.</td></tr>';
  }

  window.deleteHotspot = async (id) => {
    if (!confirm('Delete this hotspot?')) return;
    const res = await apiFetch(`/api/hotspots/${id}`, { method: 'DELETE', headers: headers() });
    if (res.ok) {
      showAlert('Hotspot deleted');
      loadHotspots();
    }
  };

  document.getElementById('addHotspotForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('panorama_id', document.getElementById('hotspotPanorama').value);
    formData.append('title', document.getElementById('hotspotTitle').value);
    formData.append('description', document.getElementById('hotspotDescription').value);
    formData.append('yaw', document.getElementById('hotspotYaw').value);
    formData.append('pitch', document.getElementById('hotspotPitch').value);

    const imageFile = document.getElementById('hotspotImage').files[0];
    const audioFile = document.getElementById('hotspotAudio').files[0];
    if (imageFile) formData.append('image', imageFile);
    if (audioFile) formData.append('audio', audioFile);

    const res = await apiFetch('/api/hotspots', {
      method: 'POST',
      headers: headers(),
      body: formData,
    });

    if (res.ok) {
      showAlert('Hotspot added');
      e.target.reset();
      loadHotspots();
    } else {
      const data = await res.json();
      showAlert(data.error || 'Failed to add hotspot', 'error');
    }
  });

  document.getElementById('filterHotspotsBy').addEventListener('change', loadHotspots);

  loadPanoramas().then(() => {
    loadLinks();
    loadHotspots();
  });
})();
