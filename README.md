# VR Campus Tour

This repository contains two implementations of the VR Campus Tour:

| Platform | Stack | How to run |
|----------|-------|------------|
| **Web App** (recommended) | Node.js, Express, MySQL, Marzipano | See [Web App Setup](#web-app-setup) below |
| **Android App** | Kotlin, Jetpack Compose, OpenGL | Open in Android Studio and run on device/emulator |

The web app is the primary deliverable — accessible from any browser, easy to host, and simple to demonstrate. The Android app can be used as a native wrapper or standalone alternative.

---

## Web App

A web-based virtual campus tour that lets users explore campus locations through immersive 360° panoramic images. Similar to Google Street View, users navigate between connected scenes using directional arrows and information hotspots.

## Features

- **360° Panoramic Viewer** — Powered by [Marzipano](https://www.marzipano.net/) for smooth equirectangular rendering
- **Interactive Navigation** — Directional arrows connect panoramic locations
- **Information Hotspots** — Clickable info points with descriptions, images, and audio narration
- **VR Mode** — Fullscreen + device orientation support for smartphone VR headsets
- **Settings** — Language, audio, gyroscope/mouse sensitivity, auto-rotate
- **Admin Panel** — Upload panoramas, manage navigation links and hotspots

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, CSS, JavaScript |
| 360° Viewer | Marzipano |
| Backend | Node.js + Express |
| Database | MySQL |
| File Storage | Local uploads (`public/uploads/`) |

## Web App Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ (includes npm)
- [MySQL](https://dev.mysql.com/downloads/) 8+

### 1. Install dependencies

```bash
cd vr-campus-tour
npm install
```

### 2. Configure environment

Copy the example env file and edit it with your MySQL credentials:

```bash
copy .env.example .env
```

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=vr_campus_tour
JWT_SECRET=your-random-secret-key
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

### 3. Initialize the database

```bash
npm run init-db
```

This creates the database, tables, and default admin account.

### 4. Start the server

```bash
npm start
```

Open **http://localhost:3000** in your browser.

For development with auto-reload:

```bash
npm run dev
```

## Usage

### For Visitors

1. Open the homepage and click **Start Campus Tour**
2. Look around by dragging (mouse) or moving your device
3. Click blue arrows to move to connected locations
4. Click yellow info hotspots to read about facilities
5. Use **VR Mode** for an immersive experience with a headset

### For Administrators

1. Go to **Administrator Login** (footer link) or `/admin/login.html`
2. Sign in with the credentials from your `.env` file
3. **Upload Panoramas** — Add 360° equirectangular images (JPG/PNG, up to 50 MB)
4. **Add Navigation Links** — Connect locations with yaw/pitch angles for arrow placement
5. **Add Hotspots** — Place information points with optional images and audio

#### Finding yaw/pitch angles

Open a panorama in the tour viewer, then use browser DevTools to inspect the Marzipano view parameters, or estimate visually:
- **Yaw**: horizontal rotation (-180 to 180 degrees)
- **Pitch**: vertical angle (-90 to 90 degrees)

## Project Structure

```
vr-campus-tour/
├── server/
│   ├── index.js              # Express app entry point
│   ├── config/database.js    # MySQL connection pool
│   ├── middleware/auth.js    # JWT authentication
│   ├── routes/               # API routes
│   └── scripts/              # Database init scripts
├── public/
│   ├── index.html            # Homepage
│   ├── tour.html             # 360° viewer
│   ├── settings.html         # User settings
│   ├── admin/                # Admin panel pages
│   ├── css/                  # Stylesheets
│   ├── js/                   # Client-side scripts
│   └── uploads/              # Uploaded media files
├── package.json
└── .env.example
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | No | Admin login |
| GET | `/api/panoramas` | No | List all panoramas |
| GET | `/api/panoramas/start` | No | Get starting panorama |
| GET | `/api/panoramas/:id` | No | Get panorama with links & hotspots |
| POST | `/api/panoramas` | Yes | Upload panorama |
| DELETE | `/api/panoramas/:id` | Yes | Delete panorama |
| POST | `/api/links` | Yes | Create navigation link |
| DELETE | `/api/links/:id` | Yes | Delete link |
| POST | `/api/hotspots` | Yes | Create hotspot |
| DELETE | `/api/hotspots/:id` | Yes | Delete hotspot |

## Deployment

The app can be deployed to:

- **Render / Railway** — Node.js backend with MySQL add-on
- **Hostinger / cPanel** — Upload files, configure MySQL, run with PM2
- **VPS** — Nginx reverse proxy + PM2 process manager

For production, set a strong `JWT_SECRET`, change the default admin password, and configure your MySQL connection for the hosting environment.

## License

MIT

---

## Android App

The `app/` directory contains a native Android VR Campus Tour built with Kotlin and Jetpack Compose. Open the project root in Android Studio to build and run it on a device or emulator.
"# VR-campus-tour" 
