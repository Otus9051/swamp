from flask import request, jsonify
import requests
from bs4 import BeautifulSoup
import logging
from . import api_bp

@api_bp.route('/fetch_apple_music', methods=['POST'])
def api_fetch_apple_music():
    data = request.json
    url = data.get('url')
    media_type = data.get('media_type', 'album')
    if not url:
        return jsonify({'error': 'Missing url parameter'}), 400
    
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
        }
        res = requests.get(url, headers=headers)
        res.raise_for_status()
        res.encoding = 'utf-8'
        
        soup = BeautifulSoup(res.text, 'html.parser')
        scripts = soup.find_all('script')
        
        target_json = None
        for script in scripts:
            content = script.string
            if content and 'serialized-server-data' in content:
                target_json = content.strip()
                break
            if script.get('id') == 'serialized-server-data' and script.string:
                target_json = script.string.strip()
                break
                
        if not target_json:
            return jsonify({'error': 'Could not find playlist data on page. Apple Music may have changed their layout.'}), 500
            
        import json
        data_blob = json.loads(target_json)
        
        def find_tracks(node):
            if isinstance(node, dict):
                if 'title' in node and 'artistName' in node:
                    album_name = ''
                    if 'tertiaryLinks' in node and node['tertiaryLinks']:
                        links = node['tertiaryLinks']
                        if isinstance(links, list) and len(links) > 0:
                            album_name = links[0].get('title', '')
                    return [{
                        'title': node.get('title'),
                        'artistName': node.get('artistName'),
                        'albumName': album_name
                    }]
                
                results = []
                for v in node.values():
                    res = find_tracks(v)
                    if res:
                        results.extend(res)
                return results
            elif isinstance(node, list):
                results = []
                for item in node:
                    res = find_tracks(item)
                    if res:
                        results.extend(res)
                return results
            return []

        tracks = find_tracks(data_blob)
        
        albums = []
        for t in tracks:
            artist = t.get('artistName', '').strip()
            title = t.get('title', '').strip()
            
            if media_type == 'track':
                target = title
            else:
                album_name = t.get('albumName', '').strip()
                target = album_name if album_name else title
            
            # Avoid empty entries
            if not target:
                continue
                
            if artist and target:
                entry = f"{artist} - {target}".replace(' - Single', '').replace(' - EP', '')
                albums.append(entry)
            elif target:
                entry = target.replace(' - Single', '').replace(' - EP', '')
                albums.append(entry)
                
        # Dedupe while preserving order
        unique_albums = list(dict.fromkeys(albums))
        return jsonify({'albums': unique_albums})
    except Exception as e:
        logging.error(f"Fetch Apple Music Failed: {e}")
        return jsonify({'error': str(e)}), 500
