# SWAMP (Streamrip Web App for Music Preservation)

**SWAMP** is a powerful, modern, "brutalist" Web UI that acts as a desktop-class hub for organizing and batch-downloading music via the [Streamrip](https://github.com/nathom/streamrip) CLI. It bridges the gap between various music discovery platforms (Last.fm, Apple Music, YouTube) and your local music library, making batch preservation effortless.

This app is also entirely vibe coded using Google Antigravity. Bug fixing has been done manually. 

## Features

- **Multi-Platform Importers**: Extract track and album lists instantly from multiple sources into a dynamic Queue Editor.
  - **Last.fm**: Fetch recent scrobbles with date filtering or export your entire account lifetime.
  - **Apple Music**: Scrape public playlist URLs or upload your macOS Music.app `Library.xml` export directly.
  - **YouTube**: Extract massive playlists using `yt-dlp` and automatically clean up video titles into proper `Artist - Album` format using the `song.link` API.
- **Smart Queue & Deduplication**: Manually edit your download queue or hit "Deduplicate vs Library" to automatically scan your existing music directory and remove items you've already downloaded.
- **Download Flexibility**:
  - **Track/Album Toggle**: Dynamically configure the fetchers and Streamrip to target either full Albums or individual Tracks.
  - **Platform Fallbacks**: Instead of relying on one provider, configure fallback loops (e.g., try Qobuz first, seamlessly fallback to Deezer if the release isn't available).
- **Live Progress Tracking**: Monitor the background `rip` subprocess in real-time with continuous log output and progress bars.

## Prerequisites

Before running SWAMP, ensure your system has the underlying engines installed:

1. **Python 3.8+**
2. **[Streamrip](https://github.com/nathom/streamrip)**: The `rip` CLI command must be accessible in your system's PATH and properly configured (i.e., you have run `rip config` and logged into your respective tidal/qobuz/deezer accounts).
3. **[yt-dlp](https://github.com/yt-dlp/yt-dlp)**: Required only if you intend to use the YouTube Playlist importer.

## Installation

1. Clone or download this repository.
2. Install the lightweight Python backend dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```

## Running the App

1. Start the Flask backend server from the root of the project:
   ```bash
   python3 backend/app.py
   ```
2. Open your web browser and navigate to:
   ```text
   http://127.0.0.1:5000
   ```

## Workflow Guide

1. **Configure**: Set your exact `Destination Directory` at the top of the UI. This is where streamrip will save your files and where the deduplicator will look.
2. **Fetch**: Use any of the panels on the left to pull data from Last.fm, Apple Music, or YouTube. The entries will compile in the Queue Editor on the right.
3. **Refine**: Click "Deduplicate vs Library" to remove anything you already have. You can also manually type and add items, or clear out mistakes.
4. **Select Options**: Choose whether you are downloading **Albums** or **Tracks**, and select your preferred download provider (with or without a fallback).
5. **Rip**: Click "Start Streamrip Download" and watch the logs roll in!

## Tech Stack

- **Frontend**: Vanilla HTML / CSS / JavaScript. Built with a bespoke thick-bordered, high-contrast brutalist aesthetic (featuring Light and Dark modes).
- **Backend**: Python / Flask. Refactored cleanly into Flask Blueprints for modular API handling.
