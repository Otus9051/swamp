document.addEventListener('DOMContentLoaded', () => {
    // Basic init
    updateQueueStats();

    // Start polling status loop
    setInterval(pollStatus, 2000);
});

async function testAuth() {
    const username = document.getElementById('lastfm-username').value;
    const apiKey = document.getElementById('lastfm-api-key').value;
    const statusDiv = document.getElementById('auth-status');

    if (!username || !apiKey) {
        statusDiv.innerText = "Error: Username and API Key are required for auth check.";
        statusDiv.style.color = "var(--danger-color)";
        return;
    }

    statusDiv.innerText = "Testing authentication...";
    statusDiv.style.color = "var(--text-color)";

    try {
        const response = await fetch('/api/test_lastfm_auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, api_key: apiKey })
        });

        const data = await response.json();

        if (response.ok) {
            statusDiv.innerText = data.message;
            statusDiv.style.color = "var(--success-color)";
        } else {
            statusDiv.innerText = `Error: ${data.error}`;
            statusDiv.style.color = "var(--danger-color)";
        }
    } catch (e) {
        statusDiv.innerText = `Error: ${e.message}`;
        statusDiv.style.color = "var(--danger-color)";
    }
}

async function fetchLastFm() {
    const username = document.getElementById('lastfm-username').value;
    const apiKey = document.getElementById('lastfm-api-key').value;
    const fromDate = document.getElementById('lastfm-from').value;
    const toDate = document.getElementById('lastfm-to').value;
    const fetchAll = document.getElementById('lastfm-lifetime').checked;
    const statusDiv = document.getElementById('fetch-status');

    if (!username || !apiKey) {
        statusDiv.innerText = "Error: Username and API Key are required.";
        statusDiv.style.color = "var(--danger-color)";
        return;
    }

    let from_ts = null;
    let to_ts = null;
    if (fromDate) {
        from_ts = Math.floor(new Date(fromDate).getTime() / 1000);
    }
    if (toDate) {
        to_ts = Math.floor(new Date(toDate).getTime() / 1000);
    }

    statusDiv.innerText = "Fetching from Last.fm...";
    statusDiv.style.color = "var(--text-color)";

    const mediaType = document.querySelector('input[name="media-type"]:checked').value;

    try {
        const response = await fetch('/api/fetch_lastfm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, api_key: apiKey, from_ts, to_ts, fetch_all: fetchAll, media_type: mediaType })
        });

        const data = await response.json();

        if (response.ok) {
            appendQueue(data.albums);
            statusDiv.innerText = `Successfully fetched ${data.albums.length} unique albums.`;
            statusDiv.style.color = "var(--success-color)";
        } else {
            statusDiv.innerText = `Error: ${data.error}`;
            statusDiv.style.color = "var(--danger-color)";
        }
    } catch (e) {
        statusDiv.innerText = `Error: ${e.message}`;
        statusDiv.style.color = "var(--danger-color)";
    }
}

async function checkLibrary() {
    const queueText = document.getElementById('queue-text');
    const destPath = document.getElementById('dest-path').value;
    const btn = document.getElementById('btn-dedupe');

    const albums = getQueueArray();
    if (albums.length === 0) return;

    if (!destPath) {
        alert("Please set a destination directory first.");
        return;
    }

    btn.disabled = true;
    btn.innerText = "Checking...";

    try {
        const response = await fetch('/api/check_library', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ albums, music_dir: destPath })
        });

        const data = await response.json();

        if (response.ok) {
            queueText.value = data.missing.join('\n');
            updateQueueStats();
            alert(`Deduplication complete. ${albums.length - data.missing.length} existing albums removed.`);
        } else {
            alert(`Error: ${data.error}`);
        }
    } catch (e) {
        alert(`Error: ${e.message}`);
    } finally {
        btn.disabled = false;
        btn.innerText = "Deduplicate vs Library";
    }
}

function clearQueue() {
    if (confirm("Are you sure you want to clear the queue?")) {
        document.getElementById('queue-text').value = '';
        updateQueueStats();
    }
}

function getQueueArray() {
    const text = document.getElementById('queue-text').value;
    return text.split('\n').map(a => a.trim()).filter(a => a);
}

function addManualQueue() {
    const inputStr = document.getElementById('manual-queue-input').value.trim();
    if (!inputStr) return;

    appendQueue([inputStr]);
    document.getElementById('manual-queue-input').value = '';
}

function updateQueueStats() {
    const arr = getQueueArray();
    document.getElementById('queue-stats').innerText = `Total: ${arr.length}`;
}

// Update stats when typing
document.getElementById('queue-text').addEventListener('input', updateQueueStats);

async function startDownload() {
    let albums = getQueueArray();
    const destPath = document.getElementById('dest-path').value;
    const mediaType = document.querySelector('input[name="media-type"]:checked').value;
    const platformPref = document.getElementById('platform-pref').value;

    if (albums.length === 0) {
        alert("Queue is empty.");
        return;
    }

    if (!destPath) {
        alert("Destination directory is missing.");
        return;
    }

    // Auto deduplicate check before starting
    try {
        const checkRes = await fetch('/api/check_library', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ albums, music_dir: destPath })
        });

        if (checkRes.ok) {
            const checkData = await checkRes.json();
            if (checkData.missing && checkData.missing.length < albums.length) {
                console.log(`Auto deduped ${albums.length - checkData.missing.length} items.`);
                albums = checkData.missing;
                document.getElementById('queue-text').value = albums.join('\n');
                updateQueueStats();
            }
        }
    } catch (e) {
        console.warn("Auto deduplication failed", e);
    }

    if (albums.length === 0) {
        alert("All albums in queue are already downloaded in the destination directory.");
        return;
    }

    try {
        const response = await fetch('/api/start_download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                albums,
                destination_dir: destPath,
                media_type: mediaType,
                platform_pref: platformPref
            })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(`Error: ${data.error}`);
        }
    } catch (e) {
        alert(`Error: ${e.message}`);
    }
}

async function cancelDownload() {
    if (!confirm("Cancel current download task?")) return;

    try {
        await fetch('/api/cancel_download', { method: 'POST' });
    } catch (e) {
        alert(`Error: ${e.message}`);
    }
}

// State tracking for logs
let lastLogCount = 0;

async function pollStatus() {
    try {
        const response = await fetch('/api/download_status?_t=' + Date.now());
        const data = await response.json();

        const btnDownload = document.getElementById('btn-download');
        const btnCancel = document.getElementById('btn-cancel');
        const runStatusSpan = document.getElementById('run-status');
        const currentTask = document.getElementById('current-task');
        const logContainer = document.getElementById('log-container');
        const progressBar = document.getElementById('progress-bar');

        if (data.is_running) {
            btnDownload.disabled = true;
            btnCancel.disabled = false;
            runStatusSpan.innerText = "Status: Running";
            runStatusSpan.style.color = "var(--danger-color)"; // Red like recording
            currentTask.innerText = data.progress;

            // Simple Progress bar logic based on log format "[1/10]"
            const match = data.progress.match(/\[(\d+)\/(\d+)\]/);
            if (match) {
                const current = parseInt(match[1]);
                const total = parseInt(match[2]);
                const pct = (current / total) * 100;
                progressBar.style.width = `${pct}%`;
            } else {
                progressBar.style.width = `100%`; // Indeterminate
            }

        } else {
            btnDownload.disabled = false;
            btnCancel.disabled = true;
            runStatusSpan.innerText = "Status: Idle";
            runStatusSpan.style.color = "var(--text-color)";
            currentTask.innerText = data.progress || "Ready.";
            if (data.progress === "Finished.") {
                progressBar.style.width = "100%";
            } else {
                progressBar.style.width = "0%";
            }
        }

        // Update logs if new logic appeared
        if (data.log && data.log.length > lastLogCount) {
            // Re-render logs
            logContainer.innerHTML = '';
            // Show new logs at top
            const reversedLogs = [...data.log].reverse();
            reversedLogs.forEach(entry => {
                const div = document.createElement('div');
                div.className = 'log-entry';
                div.innerText = entry;
                logContainer.appendChild(div);
            });
            lastLogCount = data.log.length;
        } else if (!data.is_running && data.log && data.log.length === 0) {
            logContainer.innerHTML = '';
            lastLogCount = 0;
            progressBar.style.width = "0%";
        }

    } catch (e) {
        console.error("Failed to poll status", e);
    }
}

async function fetchYouTube() {
    const url = document.getElementById('yt-url').value;
    const useSonglink = document.getElementById('yt-songlink').checked;
    const statusDiv = document.getElementById('yt-status');

    if (!url) {
        statusDiv.innerText = "Error: YouTube Playlist URL is required.";
        statusDiv.style.color = "var(--danger-color)";
        return;
    }

    statusDiv.innerText = useSonglink ? "Fetching via yt-dlp and resolving via song.link (this may take a while)..." : "Fetching playlist via yt-dlp...";
    statusDiv.style.color = "var(--text-color)";

    const mediaType = document.querySelector('input[name="media-type"]:checked').value;

    try {
        const response = await fetch('/api/fetch_youtube', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, use_songlink: useSonglink, media_type: mediaType })
        });

        const data = await response.json();

        if (response.ok) {
            appendQueue(data.albums);
            statusDiv.innerText = `Successfully fetched ${data.albums.length} tracks.`;
            statusDiv.style.color = "var(--success-color)";
        } else {
            statusDiv.innerText = `Error: ${data.error}`;
            statusDiv.style.color = "var(--danger-color)";
        }
    } catch (e) {
        statusDiv.innerText = `Error: ${e.message}`;
        statusDiv.style.color = "var(--danger-color)";
    }
}

async function fetchAppleMusicUrl() {
    const url = document.getElementById('am-url').value;
    const statusDiv = document.getElementById('am-status');

    if (!url) {
        statusDiv.innerText = "Error: Apple Music Playlist URL is required.";
        statusDiv.style.color = "var(--danger-color)";
        return;
    }

    statusDiv.innerText = "Scraping Apple Music playlist...";
    statusDiv.style.color = "var(--text-color)";

    const mediaType = document.querySelector('input[name="media-type"]:checked').value;

    try {
        const response = await fetch('/api/fetch_apple_music', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, media_type: mediaType })
        });

        const data = await response.json();

        if (response.ok) {
            appendQueue(data.albums);
            statusDiv.innerText = `Successfully scraped ${data.albums.length} tracks.`;
            statusDiv.style.color = "var(--success-color)";
        } else {
            statusDiv.innerText = `Error: ${data.error}`;
            statusDiv.style.color = "var(--danger-color)";
        }
    } catch (e) {
        statusDiv.innerText = `Error: ${e.message}`;
        statusDiv.style.color = "var(--danger-color)";
    }
}

// Ensure the local amconvert.js is loaded in index.html first
async function processAppleMusic() {
    const fileInput = document.getElementById('am-file');
    const statusDiv = document.getElementById('am-status');

    if (fileInput.files.length === 0) {
        statusDiv.innerText = "Error: Please select an XML or TSV file first.";
        statusDiv.style.color = "var(--danger-color)";
        return;
    }

    const file = fileInput.files[0];
    const reader = new FileReader();

    statusDiv.innerText = "Reading file...";
    statusDiv.style.color = "var(--text-color)";

    reader.onload = async (e) => {
        try {
            statusDiv.innerText = "Parsing XML/TSV...";
            const text = e.target.result;

            if (!window.PlaylistConverter) {
                throw new Error("amconvert.js (PlaylistConverter) is not loaded!");
            }

            // Re-use user's amconvert.js script to extract songs
            const result = await window.PlaylistConverter.parse(text, { trimSpaces: true, removeDup: true }, (progress) => {
                statusDiv.innerText = progress.text;
            });

            if (result && result.songs && result.songs.length > 0) {
                // Map to format based on media type
                const mediaType = document.querySelector('input[name="media-type"]:checked').value;
                const formatted = result.songs.map(s =>
                    mediaType === 'track' ? `${s.artist} - ${s.title}` : `${s.artist} - ${s.album}`
                );
                appendQueue(formatted);
                statusDiv.innerText = `Successfully parsed ${formatted.length} tracks.`;
                statusDiv.style.color = "var(--success-color)";
            } else {
                throw new Error("No tracks found in the file.");
            }

        } catch (err) {
            statusDiv.innerText = `Error parsing file: ${err.message}`;
            statusDiv.style.color = "var(--danger-color)";
        }
    };

    reader.onerror = () => {
        statusDiv.innerText = "Error reading file.";
        statusDiv.style.color = "var(--danger-color)";
    };

    reader.readAsText(file);
}

function appendQueue(albumsList) {
    if (!albumsList || albumsList.length === 0) return;
    const queueText = document.getElementById('queue-text');
    const current = queueText.value.trim();
    const newText = albumsList.join('\n');

    if (current) {
        queueText.value = current + '\n' + newText;
    } else {
        queueText.value = newText;
    }
    updateQueueStats();
}
