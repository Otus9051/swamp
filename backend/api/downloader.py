from flask import request, jsonify
import threading
import subprocess
import time
import os
from . import api_bp

# Global state for downloader
download_state = {
    "is_running": False,
    "current_album": "",
    "progress": "",
    "log": []
}

def run_download_task(albums, destination_dir, media_type, platform_pref):
    """Background thread to run streamrip sequentially."""
    global download_state
    download_state["is_running"] = True
    download_state["log"] = []
    
    total = len(albums)
    
    # Determine fallback logic
    platforms_to_try = []
    if platform_pref == "qobuz_only":
        platforms_to_try = ["qobuz"]
    elif platform_pref == "deezer_only":
        platforms_to_try = ["deezer"]
    elif platform_pref == "qobuz_deezer":
        platforms_to_try = ["qobuz", "deezer"]
    elif platform_pref == "deezer_qobuz":
        platforms_to_try = ["deezer", "qobuz"]
    else:
        platforms_to_try = ["qobuz"] # default
    
    for i, item in enumerate(albums):
        if not download_state["is_running"]:
            break # Can be cancelled
            
        item = item.strip()
        if not item:
            continue
            
        status = f"[{i+1}/{total}] Ripping {media_type}: {item}"
        download_state["current_album"] = item
        download_state["progress"] = status
        download_state["log"].append(status)
        print(status)
        
        success = False
        
        for platform in platforms_to_try:
            if not download_state["is_running"]:
                break
                
            try:
                # rip --folder <path> search <platform> <media_type> "<item>" -f
                download_state["log"].append(f"  -> Trying {platform.capitalize()}...")
                process = subprocess.Popen(
                    ["rip", "--folder", destination_dir, "search", platform, media_type, item, "-f"],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    cwd=destination_dir
                )
                
                output = ""
                for line in process.stdout:
                    output += line
                    
                process.wait()
                
                if process.returncode == 0 and "Aborted!" not in output:
                    download_state["log"].append(f"  -> Successfully downloaded on {platform.capitalize()}.")
                    success = True
                    break # Stop trying platforms for this item
                else:
                    if "Aborted!" in output:
                        download_state["log"].append(f"  -> {platform.capitalize()}: Aborted / Not found.")
                    else:
                        download_state["log"].append(f"  -> {platform.capitalize()} returned non-zero exit code.")
                    
            except Exception as e:
                download_state["log"].append(f"  -> Error running rip for {item} on {platform}: {e}")
                
            time.sleep(1) # Breather between platform attempts
            
        if not success and download_state["is_running"]:
            download_state["log"].append(f"Failed to download: {item} (All attempted platforms failed)")
            
        # Breather before next item
        time.sleep(1.5)
        
    download_state["is_running"] = False
    download_state["progress"] = "Finished."


@api_bp.route('/start_download', methods=['POST'])
def api_start_download():
    global download_state
    
    if download_state["is_running"]:
        return jsonify({"error": "A download task is already running."}), 400
        
    data = request.json
    albums = data.get('albums', [])
    destination_dir = data.get('destination_dir')
    media_type = data.get('media_type', 'album')
    platform_pref = data.get('platform_pref', 'qobuz_only')
    
    if not albums:
        return jsonify({"error": "No items provided to download."}), 400
        
    if not destination_dir or not os.path.isdir(destination_dir):
        return jsonify({"error": "Valid destination directory is required."}), 400
        
    if media_type not in ['album', 'track']:
        return jsonify({"error": "media_type must be 'album' or 'track'."}), 400
        
    # Start thread
    thread = threading.Thread(target=run_download_task, args=(albums, destination_dir, media_type, platform_pref))
    thread.daemon = True
    thread.start()
    
    return jsonify({"message": "Download started."})

@api_bp.route('/cancel_download', methods=['POST'])
def api_cancel_download():
    global download_state
    if not download_state["is_running"]:
        return jsonify({"message": "No download is running."})
        
    download_state["is_running"] = False
    download_state["progress"] = "Cancelling..."
    download_state["log"].append("User requested cancellation. Stopping after current task finishes.")
    return jsonify({"message": "Download cancelled."})

@api_bp.route('/download_status', methods=['GET'])
def api_download_status():
    global download_state
    return jsonify(download_state)
