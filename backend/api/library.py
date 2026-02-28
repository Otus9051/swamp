from flask import request, jsonify
import os
from . import api_bp

def dedupe_against_library(albums, music_dir):
    """Checks which albums are missing from the music directory."""
    try:
        existing_folders = os.listdir(music_dir)
    except FileNotFoundError:
        return {"error": "Invalid music directory path."}
    except Exception as e:
        return {"error": str(e)}

    missing = []
    for target in albums:
        target_clean = target.strip()
        if not target_clean:
            continue
            
        found = any(folder.lower().startswith(target_clean.lower()) for folder in existing_folders)
        if not found:
            missing.append(target_clean)

    return {"missing": missing}

@api_bp.route('/check_library', methods=['POST'])
def api_check_library():
    data = request.json
    albums = data.get('albums', [])
    music_dir = data.get('music_dir')
    
    if not music_dir:
        return jsonify({"error": "Music directory path is required."}), 400
        
    result = dedupe_against_library(albums, music_dir)
    return jsonify(result)
