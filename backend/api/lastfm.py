from flask import request, jsonify
import requests
from . import api_bp

def fetch_lastfm_albums(username, api_key, limit=200, from_ts=None, to_ts=None, fetch_all=False, media_type='album'):
    """Fetches recent tracks from Last.fm and extracts unique albums or tracks."""
    base_url = f"http://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user={username}&api_key={api_key}&format=json&limit={limit}"
    
    if from_ts:
        base_url += f"&from={from_ts}"
    if to_ts:
        base_url += f"&to={to_ts}"
        
    albums = []
    page = 1
    total_pages = 1
    
    while page <= total_pages:
        url = base_url + f"&page={page}"
        try:
            response = requests.get(url)
            response.raise_for_status()
            data = response.json()
            
            if 'recenttracks' in data:
                if page == 1 and fetch_all:
                    attr = data['recenttracks'].get('@attr', {})
                    total_pages = int(attr.get('totalPages', 1))
                
                if 'track' in data['recenttracks']:
                    tracks = data['recenttracks']['track']
                    if not isinstance(tracks, list):
                        tracks = [tracks] 
                        
                    for track in tracks:
                        artist_name = track.get('artist', {}).get('#text', '').strip()
                        
                        if media_type == 'track':
                            track_name = track.get('name', '').strip()
                            if track_name and artist_name:
                                full_name = f"{artist_name} - {track_name}"
                                if full_name not in albums:
                                    albums.append(full_name)
                        else:
                            album_name = track.get('album', {}).get('#text', '').strip()
                            if album_name and artist_name:
                                full_name = f"{artist_name} - {album_name}"
                                if full_name not in albums:
                                    albums.append(full_name)
                                
            if not fetch_all:
                break
                
            page += 1
            
        except Exception as e:
            print(f"Error fetching Last.fm page {page}: {e}")
            break
            
    return albums

@api_bp.route('/fetch_lastfm', methods=['POST'])
def api_fetch_lastfm():
    data = request.json
    username = data.get('username')
    api_key = data.get('api_key')
    from_ts = data.get('from_ts')
    to_ts = data.get('to_ts')
    fetch_all = data.get('fetch_all', False)
    media_type = data.get('media_type', 'album')
    
    if not username or not api_key:
        return jsonify({"error": "Username and API Key are required."}), 400
        
    albums = fetch_lastfm_albums(username, api_key, from_ts=from_ts, to_ts=to_ts, fetch_all=fetch_all, media_type=media_type)
    return jsonify({"albums": albums})
