<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=28&pause=1200&color=0EA5E9&center=true&vCenter=true&width=900&lines=Own+Media;Download+Audio+and+Video+with+Ease;Fast%2C+Simple%2C+Powerful" alt="Typing animation" />
</p>

```text
               ┌──────────────────────────────────────────────────────────────┐
               │                                                              │
               │      ██████╗ ██╗    ██╗███╗   ██╗    ███╗   ███╗             │
               │     ██╔═══██╗██║    ██║████╗  ██║    ████╗ ████║             │
               │     ██║   ██║██║ █╗ ██║██╔██╗ ██║    ██╔████╔██║             │
               │     ██║   ██║██║███╗██║██║╚██╗██║    ██║╚██╔╝██║             │
               │     ╚██████╔╝╚███╔███╔╝██║ ╚████║    ██║ ╚═╝ ██║             │
               │      ╚═════╝  ╚══╝╚══╝ ╚═╝  ╚═══╝    ╚═╝     ╚═╝             │
               │                                                              │
               │      Full-Stack Media Downloader with React + FastAPI        │
               │                                                              │
               └──────────────────────────────────────────────────────────────┘

Own Media is a full-stack media downloader that lets you paste a supported link, choose audio or video output, and download the processed file through a polished browser interface. The frontend is built with React and Vite, while the backend uses FastAPI and `yt-dlp` to fetch and serve the media.

## Overview

This project is built as a clean two-part application:

- The **frontend** handles the user interface, form state, responsive layout, and download progress display.
- The **backend** accepts download requests, processes the media with `yt-dlp`, and returns the generated file to the browser.

The result is a lightweight and responsive local downloader that is easy to run, easy to extend, and visually polished.

## Purpose

The goal of Own Media is to provide a simple workflow for:

- Downloading supported media from a pasted URL.
- Switching between video and audio output.
- Choosing a format before the download starts.
- Showing live download and processing status.
- Keeping the setup minimal for local development.

## Features

| Feature | What it does |
|---|---|
| Responsive design | Adapts to mobile, tablet, and desktop screens.
| Media type selector | Lets the user switch between audio and video.
| Format selector | Provides output format choices based on the selected media type.
| Progress states | Shows connecting, downloading, processing, done, and error states.
| File response handling | Streams the finished file back to the browser as a download.
| CORS support | Allows the frontend and backend to communicate locally or in deployment.
| Modern UI | Uses a glass-style card layout, gradient accents, and subtle motion.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4 |
| Backend | FastAPI, Uvicorn, Pydantic |
| Media engine | `yt-dlp` |
| Runtime | Node.js for the frontend, Python for the backend |
| Styling | Tailwind utility classes and custom theme tokens |

## Project Structure

```text
downloader/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── downloads/
│   └── ffmpeg.zip
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── main.jsx
│   │   └── components/
│   │       └── DownloaderForm.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── .gitignore
└── README.md
```

## Frontend Setup

### Requirements

- Node.js 18 or newer
- npm

### Install dependencies

```bash
cd frontend
npm install
```

### Run the frontend

```bash
npm run dev
```

The frontend will usually be available at `http://localhost:5173`.

### Optional frontend environment variable

If your backend is running on a different URL, create a `frontend/.env` file:

```env
VITE_API_BASE_URL=http://localhost:8000
```

If this variable is not set, the app falls back to `/api`.

## Backend Setup

### Requirements

- Python 3.10 or newer
- `pip`

### Create a virtual environment

```bash
cd backend
python -m venv .venv
```

Activate the environment, then install the dependencies:

```bash
pip install -r requirements.txt
```

### Run the backend

```bash
uvicorn main:app --reload
```

The backend will usually run at `http://localhost:8000`.

YouTube downloads require a JavaScript runtime: Node.js 22+ or Deno 2.3+ must be available on `PATH`. The backend automatically enables Node.js when it is available; otherwise, yt-dlp uses its default Deno runtime.

### Production notes

The backend is production-ready for Render with `yt-dlp` and ffmpeg support. It exposes both `Content-Disposition` and `Content-Length` so the frontend can show filename and download progress correctly across origins.

Set these environment variables in Render:

```env
FRONTEND_ORIGINS=https://your-frontend.vercel.app
FRONTEND_ORIGIN_REGEX=https://.*\.vercel\.app
```

The regex is optional, but it helps if you want to allow Vercel preview deployments without updating the backend for every preview URL.

### Backend CORS origins

`FRONTEND_ORIGINS` accepts a comma-separated list. Include the frontend origin you use locally as well as any deployed frontend origins:

```env
FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://your-frontend.vercel.app
```

If you use `FRONTEND_ORIGIN` instead, it can also be set alongside `FRONTEND_ORIGINS` to add one more allowed origin.
Local `localhost` and `127.0.0.1` frontends are also accepted on any port, including when Vite selects a different port because `5173` is already in use.

## How It Works

1. Paste a supported media link into the form.
2. Choose whether you want audio or video.
3. Select the format you want to download.
4. The frontend sends a request to the FastAPI backend.
5. `yt-dlp` processes the media and prepares the output file.
6. The backend returns the file and the browser starts the download.

## Useful Tips

- Keep `.env` files private and commit only `.env.example` files with safe placeholder values.
- Do not commit `backend/downloads/` contents because they are generated at runtime.
- If the frontend cannot reach the backend, confirm `VITE_API_BASE_URL` and `FRONTEND_ORIGIN` match your local ports.
- If downloads fail, verify that the pasted URL is supported by `yt-dlp`.
- Keep `yt-dlp` up to date. The backend leaves YouTube player-client selection to `yt-dlp` because hard-coding clients can make formats unavailable.
- If you want broader format conversion support, make sure `ffmpeg` is available in your environment. The backend now includes `imageio-ffmpeg` so it can usually resolve an ffmpeg binary automatically.
- Before publishing, review `.gitignore` so temporary files, logs, and caches stay out of GitHub.

## Deployment

### Frontend on Vercel

Set the frontend root directory to `frontend`, the build command to `npm run build`, and the output directory to `dist`.

Add this environment variable in Vercel:

```env
VITE_API_BASE_URL=https://your-backend.onrender.com
```

### Backend on Render

Use the `backend` folder as the service root. A typical Render configuration is:

```bash
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port $PORT
```

Make sure the backend environment includes your frontend origin so CORS allows the deployed Vercel app to call the API.

## Conclusion

Own Media combines a polished React interface with a FastAPI media-processing backend to create a practical downloader for local use and future expansion. It is simple to run, easy to style, and ready for further features such as authentication, deployment, or expanded media handling.

## Support

For help, feedback, or contributions:

- Open a GitHub issue in the repository.
- Use pull requests for improvements and fixes.
- Contact the maintainer at: rohitadak0@gmail.com

Replace the email above with your real support contact before publishing the repository.
