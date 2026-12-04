import asyncio
import base64
import glob
import json
import logging
import os
import re
import shutil
import tempfile
import threading
import time
import uuid

import imageio_ffmpeg
import yt_dlp
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel
from yt_dlp.utils import DownloadError
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()
logger = logging.getLogger("nexus_downloader")


def _normalize_origin(origin: str) -> str:
    return origin.strip().rstrip("/")


def _load_allowed_origins():
    explicit = os.getenv("FRONTEND_ORIGINS", "")
    single = os.getenv("FRONTEND_ORIGIN", "")

    origins = []
    if explicit:
        origins.extend(_normalize_origin(item) for item in explicit.split(",") if item.strip())
    if single:
        origins.append(_normalize_origin(single))

    if not origins:
        origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

    seen = set()
    unique_origins = []
    for origin in origins:
        if origin and origin not in seen:
            seen.add(origin)
            unique_origins.append(origin)

    return unique_origins


cors_kwargs = {
    "allow_origins": _load_allowed_origins(),
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
    "expose_headers": ["Content-Disposition", "Content-Length"],
}

frontend_origin_regex = os.getenv("FRONTEND_ORIGIN_REGEX")
local_origin_regex = r"https?://(?:localhost|127\.0\.0\.1)(?::\d+)?"
if frontend_origin_regex:
    cors_kwargs["allow_origin_regex"] = (
        f"(?:{frontend_origin_regex.strip()})|(?:{local_origin_regex})"
    )
else:
    cors_kwargs["allow_origin_regex"] = local_origin_regex

app.add_middleware(
    CORSMiddleware,
    **cors_kwargs,
)

DOWNLOAD_FOLDER = "downloads"
os.makedirs(DOWNLOAD_FOLDER, exist_ok=True)

JOB_TTL_SECONDS = 1800
JOBS: dict[str, dict] = {}
JOBS_LOCK = threading.Lock()


class DownloadCancelled(Exception):
    pass


class DownloadRequest(BaseModel):
    url: str
    type: str   # "audio" or "video"
    format: str = "mp4"


def _resolve_cookie_file():
    cookie_file_from_path = os.getenv("YTDLP_COOKIE_FILE", "").strip()
    if cookie_file_from_path:
        return cookie_file_from_path, None

    cookies_b64 = os.getenv("YTDLP_COOKIES_B64", "").strip()
    cookies_raw = os.getenv("YTDLP_COOKIES", "")

    if not cookies_b64 and not cookies_raw:
        return None, None

    if cookies_b64:
        try:
            cookie_text = base64.b64decode(cookies_b64).decode("utf-8")
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Invalid YTDLP_COOKIES_B64 value: {exc}")
    else:
        cookie_text = cookies_raw.replace("\\n", "\n")

    temp_cookie_file = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", suffix=".txt", delete=False)
    temp_cookie_file.write(cookie_text)
    temp_cookie_file.flush()
    temp_cookie_file.close()
    return temp_cookie_file.name, temp_cookie_file.name


def _error_response(message: str, code: str, request_id: str | None = None):
    payload = {
        "ok": False,
        "error": {
            "code": code,
            "message": message,
        },
    }

    if request_id:
        payload["error"]["requestId"] = request_id

    return JSONResponse(status_code=200, content=payload)


def _cleanup_job_files(file_id: str) -> None:
    for path in glob.glob(os.path.join(DOWNLOAD_FOLDER, f"{file_id}.*")):
        if os.path.isfile(path):
            try:
                os.remove(path)
            except OSError:
                pass


def _build_ydl_opts(
    output_template: str,
    media_type: str,
    format_choice: str,
    cookie_file_path: str | None,
) -> dict:
    ydl_opts = {
        "outtmpl": output_template,
        "quiet": True,
        "noplaylist": True,
        "ffmpeg_location": imageio_ffmpeg.get_ffmpeg_exe(),
        "retries": 3,
        "fragment_retries": 3,
    }

    node_runtime = shutil.which("node")
    if node_runtime:
        ydl_opts["js_runtimes"] = {"node": {"path": node_runtime}, "deno": {}}

    if cookie_file_path:
        ydl_opts["cookiefile"] = cookie_file_path

    if media_type == "audio":
        audio_format = (
            format_choice
            if format_choice in {"m4a", "mp3", "wav", "flac", "webm", "best"}
            else "m4a"
        )
        ydl_opts["format"] = "bestaudio/best"

        if audio_format == "webm":
            ydl_opts["format"] = "bestaudio[ext=webm]/bestaudio/best"
        elif audio_format != "best":
            ydl_opts["postprocessors"] = [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": audio_format,
                    "preferredquality": "0",
                }
            ]

    elif media_type == "video":
        video_format = (
            format_choice
            if format_choice in {"mp4", "webm", "mkv", "best"}
            else "mp4"
        )
        if video_format == "mp4":
            ydl_opts.update({
                "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best",
                "merge_output_format": "mp4",
                "postprocessors": [
                    {
                        "key": "FFmpegVideoRemuxer",
                        "preferedformat": "mp4",
                    }
                ],
            })
        elif video_format == "webm":
            ydl_opts.update({
                "format": "bestvideo[ext=webm]+bestaudio[ext=webm]/best[ext=webm]/bestvideo+bestaudio/best",
                "postprocessors": [
                    {
                        "key": "FFmpegVideoConvertor",
                        "preferedformat": "webm",
                    }
                ],
            })
        elif video_format == "mkv":
            ydl_opts.update({
                "format": "bestvideo+bestaudio/best",
                "merge_output_format": "mkv",
                "postprocessors": [
                    {
                        "key": "FFmpegVideoRemuxer",
                        "preferedformat": "mkv",
                    }
                ],
            })
        else:
            ydl_opts["format"] = "bestvideo+bestaudio/best"

    return ydl_opts


def _sanitize_download_filename(title: str | None, ext: str, fallback_name: str) -> str:
    if not title:
        return fallback_name
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " ", title)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    if not cleaned:
        return fallback_name
    cleaned = cleaned[:120].rstrip(" .")
    suffix = ext.lstrip(".")
    return f"{cleaned}.{suffix}" if suffix else cleaned


def _prune_expired_jobs() -> None:
    now = time.time()
    expired_ids = []
    with JOBS_LOCK:
        for job_id, job in JOBS.items():
            if job.get("status") in {"ready", "error", "cancelled"} and now - job.get("updatedAt", now) > JOB_TTL_SECONDS:
                expired_ids.append((job_id, job.get("fileId")))
        for job_id, _ in expired_ids:
            JOBS.pop(job_id, None)
    for _, file_id in expired_ids:
        if file_id:
            _cleanup_job_files(file_id)


def _public_job_snapshot(job: dict) -> dict:
    return {
        "jobId": job["jobId"],
        "status": job["status"],
        "progress": job["progress"],
        "downloadedBytes": job["downloadedBytes"],
        "totalBytes": job["totalBytes"],
        "speed": job["speed"],
        "eta": job["eta"],
        "streamIndex": job["streamIndex"],
        "totalStreams": job["totalStreams"],
        "title": job["title"],
        "message": job["message"],
        "filename": job["downloadFilename"],
        "error": job["error"],
    }


def _classify_download_error(url: str, exc: DownloadError) -> tuple[str, str]:
    error_message = str(exc)
    normalized = error_message.lower()
    logger.warning("yt-dlp error while processing URL: %s", error_message)

    if "sign in to confirm" in normalized or "not a bot" in normalized:
        return (
            "This media is currently restricted by the source platform and cannot be downloaded right now.",
            "source_restricted",
        )

    logger.info("yt-dlp rejected download for URL: %s", url)
    return (
        "The source platform did not allow this download request.",
        "source_denied",
    )


def download_media(
    url,
    media_type,
    format_choice,
    progress_hooks=None,
    postprocessor_hooks=None,
    on_retry=None,
    file_id: str | None = None,
    return_metadata: bool = False,
):
    file_id = file_id or str(uuid.uuid4())
    output_template = os.path.join(DOWNLOAD_FOLDER, f"{file_id}.%(ext)s")
    cookie_file_path, temporary_cookie_file = _resolve_cookie_file()

    def _resolve_downloaded_file() -> str:
        matches = [
            path
            for path in glob.glob(os.path.join(DOWNLOAD_FOLDER, f"{file_id}.*"))
            if os.path.isfile(path) and not path.endswith((".part", ".ytdl", ".temp"))
        ]
        if not matches:
            raise FileNotFoundError("Downloaded file could not be located")
        return max(matches, key=os.path.getmtime)

    ydl_opts = _build_ydl_opts(output_template, media_type, format_choice, cookie_file_path)
    if progress_hooks:
        ydl_opts["progress_hooks"] = progress_hooks
    if postprocessor_hooks:
        ydl_opts["postprocessor_hooks"] = postprocessor_hooks

    info = None
    try:
        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(url, download=True)
        except DownloadError as exc:
            error_message = str(exc)
            normalized = error_message.lower()
            if "403" in normalized or "forbidden" in normalized:
                logger.warning("yt-dlp hit 403 Forbidden; retrying without cache and with fallback clients: %s", error_message)
                _cleanup_job_files(file_id)
                if on_retry:
                    on_retry()
                fallback_clients = (
                    ["web_embedded", "tv_samsung", "web"]
                    if cookie_file_path
                    else ["android_vr", "tv_simply", "web_embedded", "ios_producer"]
                )
                retry_opts = {
                    **ydl_opts,
                    "cachedir": False,
                    "extractor_args": {"youtube": {"player_client": fallback_clients}},
                }
                with yt_dlp.YoutubeDL(retry_opts) as ydl:
                    info = ydl.extract_info(url, download=True)
            else:
                raise
    except DownloadCancelled:
        _cleanup_job_files(file_id)
        raise
    except DownloadError as exc:
        _cleanup_job_files(file_id)
        message, code = _classify_download_error(url, exc)
        return _error_response(message=message, code=code)
    except Exception:
        _cleanup_job_files(file_id)
        raise
    finally:
        if temporary_cookie_file:
            try:
                os.remove(temporary_cookie_file)
            except OSError:
                pass

    filename = _resolve_downloaded_file()
    if return_metadata:
        ext = os.path.splitext(filename)[1]
        title = info.get("title") if isinstance(info, dict) else None
        display_name = _sanitize_download_filename(title, ext, os.path.basename(filename))
        return filename, display_name

    return filename


def _run_download_job(job_id: str, url: str, media_type: str, format_choice: str) -> None:
    seen_files: list[str] = []
    max_pct = 0.0

    def _reset_attempt() -> None:
        nonlocal max_pct
        seen_files.clear()
        max_pct = 0.0
        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if job:
                job.update({
                    "status": "connecting",
                    "progress": 0.0,
                    "downloadedBytes": 0,
                    "totalBytes": 0,
                    "speed": 0.0,
                    "eta": None,
                    "message": "Retrying with alternate stream client...",
                    "updatedAt": time.time(),
                })

    def _progress_hook(d: dict) -> None:
        nonlocal max_pct
        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if not job or job.get("cancelled"):
                raise DownloadCancelled("Download cancelled by user")

        info_dict = d.get("info_dict") or {}
        req_formats = info_dict.get("requested_formats") or []
        is_video_only = info_dict.get("vcodec") not in (None, "none") and info_dict.get("acodec") == "none"
        filename = d.get("filename") or ""
        if filename and filename not in seen_files:
            seen_files.append(filename)

        if req_formats:
            total_streams = len(req_formats)
        elif media_type == "video" and (is_video_only or len(seen_files) > 1):
            total_streams = 2
        else:
            total_streams = 1

        stream_idx = min(seen_files.index(filename), total_streams - 1) if filename in seen_files else 0

        if total_streams == 1:
            start_pct, end_pct = 0.0, 94.0
        elif total_streams == 2:
            sizes = [
                float(fmt.get("filesize") or fmt.get("filesize_approx") or 0)
                for fmt in req_formats[:2]
            ]
            if len(sizes) == 2 and all(s > 0 for s in sizes):
                total_sz = sum(sizes)
                w0 = min(max((sizes[0] / total_sz) * 92.0, 12.0), 80.0)
            else:
                w0 = 68.0
            start_pct, end_pct = (0.0, w0) if stream_idx == 0 else (w0, 92.0)
        else:
            span = 92.0 / total_streams
            start_pct = stream_idx * span
            end_pct = (stream_idx + 1) * span

        downloaded = float(d.get("downloaded_bytes") or 0)
        total = float(d.get("total_bytes") or d.get("total_bytes_estimate") or 0)
        status_val = d.get("status")

        if status_val == "finished":
            frac = 1.0
            if total <= 0 and downloaded > 0:
                total = downloaded
        elif total > 0:
            frac = min(max(downloaded / total, 0.0), 1.0)
        else:
            frac = 0.0

        overall_pct = round(start_pct + frac * (end_pct - start_pct), 1)
        if overall_pct < max_pct:
            overall_pct = max_pct
        max_pct = overall_pct

        title = info_dict.get("title")
        if total_streams > 1:
            stage_msg = f"Downloading stream {stream_idx + 1} of {total_streams}..."
        elif media_type == "audio":
            stage_msg = "Downloading audio stream..."
        else:
            stage_msg = "Downloading video stream..."

        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if not job:
                return
            if job.get("cancelled"):
                raise DownloadCancelled("Download cancelled by user")
            job.update({
                "status": "downloading",
                "progress": overall_pct,
                "downloadedBytes": int(downloaded),
                "totalBytes": int(total),
                "speed": float(d.get("speed") or 0),
                "eta": int(d["eta"]) if d.get("eta") is not None else None,
                "streamIndex": stream_idx + 1,
                "totalStreams": total_streams,
                "title": title or job["title"],
                "message": stage_msg,
                "updatedAt": time.time(),
            })

    def _postprocessor_hook(d: dict) -> None:
        nonlocal max_pct
        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if not job or job.get("cancelled"):
                raise DownloadCancelled("Download cancelled by user")

        if d.get("status") in ("started", "processing"):
            pp_name = d.get("postprocessor") or ""
            msg = "Extracting & encoding audio..." if "ExtractAudio" in pp_name else "Merging & finalizing format..."
            next_pct = max(max_pct, 95.0)
            max_pct = next_pct
            with JOBS_LOCK:
                job = JOBS.get(job_id)
                if job:
                    job.update({
                        "status": "processing",
                        "progress": next_pct,
                        "speed": 0.0,
                        "eta": None,
                        "message": msg,
                        "updatedAt": time.time(),
                    })

    with JOBS_LOCK:
        file_id = JOBS[job_id]["fileId"]

    try:
        result = download_media(
            url,
            media_type,
            format_choice,
            progress_hooks=[_progress_hook],
            postprocessor_hooks=[_postprocessor_hook],
            on_retry=_reset_attempt,
            file_id=file_id,
            return_metadata=True,
        )

        if isinstance(result, JSONResponse):
            payload = json.loads(result.body.decode("utf-8"))
            err = payload.get("error") or {}
            with JOBS_LOCK:
                job = JOBS.get(job_id)
                if job:
                    job.update({
                        "status": "error",
                        "message": err.get("message") or "Download failed.",
                        "error": err,
                        "updatedAt": time.time(),
                    })
            return

        file_path, display_name = result
        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if not job or job.get("cancelled"):
                _cleanup_job_files(file_id)
                return
            job.update({
                "status": "ready",
                "progress": 100.0,
                "speed": 0.0,
                "eta": 0,
                "filePath": file_path,
                "downloadFilename": display_name,
                "message": "Download complete — saving file...",
                "updatedAt": time.time(),
            })
    except DownloadCancelled:
        _cleanup_job_files(file_id)
        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if job:
                job.update({
                    "status": "cancelled",
                    "message": "Download cancelled.",
                    "updatedAt": time.time(),
                })
    except Exception:
        _cleanup_job_files(file_id)
        request_id = uuid.uuid4().hex[:8]
        logger.exception("Unhandled async download error request_id=%s", request_id)
        with JOBS_LOCK:
            job = JOBS.get(job_id)
            if job:
                if job.get("cancelled"):
                    job.update({
                        "status": "cancelled",
                        "message": "Download cancelled.",
                        "updatedAt": time.time(),
                    })
                else:
                    job.update({
                        "status": "error",
                        "message": "Unable to process this download right now. Please try again later.",
                        "error": {
                            "code": "server_error",
                            "message": "Unable to process this download right now. Please try again later.",
                            "requestId": request_id,
                        },
                        "updatedAt": time.time(),
                    })


@app.post("/download/start")
async def start_download(req: DownloadRequest):
    if req.type not in ["audio", "video"]:
        raise HTTPException(status_code=400, detail="Invalid type")

    cleaned_url = req.url.strip()
    if not cleaned_url:
        raise HTTPException(status_code=400, detail="A valid URL is required")

    _prune_expired_jobs()
    job_id = uuid.uuid4().hex
    file_id = str(uuid.uuid4())
    now = time.time()

    with JOBS_LOCK:
        JOBS[job_id] = {
            "jobId": job_id,
            "fileId": file_id,
            "status": "connecting",
            "progress": 0.0,
            "downloadedBytes": 0,
            "totalBytes": 0,
            "speed": 0.0,
            "eta": None,
            "streamIndex": 1,
            "totalStreams": 1,
            "title": None,
            "message": "Fetching media info...",
            "filePath": None,
            "downloadFilename": None,
            "error": None,
            "cancelled": False,
            "updatedAt": now,
        }

    worker = threading.Thread(
        target=_run_download_job,
        args=(job_id, cleaned_url, req.type, req.format),
        daemon=True,
    )
    worker.start()

    return {"ok": True, "jobId": job_id}


@app.get("/download/status/{job_id}")
async def download_status(job_id: str):
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Download job not found")
        return _public_job_snapshot(job)


@app.get("/download/progress/{job_id}")
async def download_progress_stream(job_id: str):
    with JOBS_LOCK:
        if job_id not in JOBS:
            raise HTTPException(status_code=404, detail="Download job not found")

    async def event_generator():
        last_payload = None
        last_sent_at = 0.0
        while True:
            with JOBS_LOCK:
                job = JOBS.get(job_id)
                snapshot = _public_job_snapshot(job) if job else None

            if snapshot is None:
                err_payload = json.dumps({
                    "status": "error",
                    "error": {"code": "job_not_found", "message": "Download session expired."},
                })
                yield f"data: {err_payload}\n\n"
                break

            serialized = json.dumps(snapshot)
            now = time.time()
            if serialized != last_payload or (now - last_sent_at) >= 1.0:
                yield f"data: {serialized}\n\n"
                last_payload = serialized
                last_sent_at = now

            if snapshot["status"] in {"ready", "error", "cancelled"}:
                break

            await asyncio.sleep(0.05)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/download/file/{job_id}")
async def download_file(job_id: str):
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Download job not found")
        if job["status"] != "ready" or not job.get("filePath"):
            raise HTTPException(status_code=409, detail="Download is not ready yet")
        file_path = job["filePath"]
        download_filename = job.get("downloadFilename") or os.path.basename(file_path)

    if not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="Downloaded file is missing")

    return FileResponse(
        path=file_path,
        filename=download_filename,
        media_type="application/octet-stream",
    )


@app.post("/download/cancel/{job_id}")
async def cancel_download(job_id: str):
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if not job:
            return {"ok": True, "status": "not_found"}
        job["cancelled"] = True
        if job.get("status") not in {"ready", "error", "cancelled"}:
            job["status"] = "cancelled"
            job["message"] = "Download cancelled."
        job["updatedAt"] = time.time()
        file_id = job.get("fileId")

    if file_id and job.get("status") in {"ready", "error", "cancelled"}:
        _cleanup_job_files(file_id)

    return {"ok": True, "status": "cancelled"}


@app.post("/download")
async def download(req: DownloadRequest):
    if req.type not in ["audio", "video"]:
        raise HTTPException(status_code=400, detail="Invalid type")

    if not req.url.strip():
        raise HTTPException(status_code=400, detail="A valid URL is required")

    try:
        result = download_media(req.url.strip(), req.type, req.format, return_metadata=True)

        if isinstance(result, JSONResponse):
            return result

        file_path, display_name = result
        return FileResponse(
            path=file_path,
            filename=display_name,
            media_type="application/octet-stream"
        )

    except HTTPException:
        raise
    except Exception as exc:
        request_id = uuid.uuid4().hex[:8]
        logger.exception("Unhandled download error request_id=%s", request_id)
        return _error_response(
            message="Unable to process this download right now. Please try again later.",
            code="server_error",
            request_id=request_id,
        )


@app.get("/")
async def home():
    return {"message": "FastAPI Downloader Running 🚀"}