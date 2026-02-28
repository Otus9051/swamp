from flask import request, jsonify
import requests
import urllib.parse
import subprocess
import json
import logging
import time
from . import api_bp

def resolve_song_link(url_or_title):
    """Hits the Odesli (song.link) API to try and find a clean Artist - Album string."""
    try:
        if "http" in url_or_title:
            api_url = f"https://api.song.link/v1-alpha.1/links?url={urllib.parse.quote(url_or_title)}&userCountry=US"
        else:
            api_url = f"https://api.song.link/v1-alpha.1/links?q={urllib.parse.quote(url_or_title)}&userCountry=US"
            
        max_retries = 3
        delay = 6
        for attempt in range(max_retries):
            resp = requests.get(api_url)
            if resp.status_code == 429:
                logging.warning(f"Song.link rate limited (429). Waiting {delay} seconds...")
                time.sleep(delay)
                delay *= 2  # Exponential backoff
                continue
            
            resp.raise_for_status()
            data = resp.json()
            entities = data.get('entitiesByUniqueId', {})
            
            # Prefer Spotify / Apple Music, then fallback to Youtube Music
            platforms = ['spotify', 'appleMusic', 'youtubeMusic']
            
            for platform in platforms:
                for uid, entity in entities.items():
                    if entity.get('apiProvider') == platform:
                        artist = entity.get('artistName', '')
                        title = entity.get('title', '')
                        if artist and title:
                            return f"{artist} - {title}"
            
            # If nothing found, return None
            return None
            
        logging.error("Song.link rate limit exhausted.")
        return None
    except Exception as e:
        logging.error(f"Failed to resolve song.link for {url_or_title}: {e}")
        return None

def fetch_youtube_playlist(url, use_songlink=True):
    """Uses yt-dlp to extract titles from a playlist."""
    try:
        # --flat-playlist to not download videos, -J for json
        process = subprocess.Popen(
            ["yt-dlp", "--flat-playlist", "-J", url],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )
        stdout, stderr = process.communicate()
        
        if process.returncode != 0:
            print(f"yt-dlp error: {stderr}")
            return [], "Error running yt-dlp. Is the playlist public?"
            
        data = json.loads(stdout)
        entries = data.get('entries', [])
        
        albums = []
        for entry in entries:
            title = entry.get('title')
            webpage_url = entry.get('url') # Sometimes present
            if not webpage_url and entry.get('id'):
                webpage_url = f"https://www.youtube.com/watch?v={entry.get('id')}"
                
            if not title:
                continue
                
            # Filter deleted videos
            if title == "[Private video]" or title == "[Deleted video]":
                continue
                
            final_name = title
            if use_songlink:
                # Try url first, then title
                resolved = resolve_song_link(webpage_url) if webpage_url else None
                if not resolved:
                    resolved = resolve_song_link(title)
                
                # Final fallback to raw title if song.link fails completely
                if resolved:
                    final_name = resolved
            
            if final_name not in albums:
                albums.append(final_name)
                
        return albums, None
    except Exception as e:
        return [], str(e)

@api_bp.route('/fetch_youtube', methods=['POST'])
def api_fetch_youtube():
    data = request.json
    url = data.get('url')
    use_songlink = data.get('use_songlink', True)
    
    if not url:
        return jsonify({"error": "Playlist URL is required."}), 400
        
    albums, err = fetch_youtube_playlist(url, use_songlink)
    if err:
        return jsonify({"error": err}), 500
        
    return jsonify({"albums": albums})
