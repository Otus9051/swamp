from flask import request, jsonify
import requests
from . import api_bp

@api_bp.route('/test_lastfm_auth', methods=['POST'])
def api_test_lastfm_auth():
    data = request.json
    username = data.get('username')
    api_key = data.get('api_key')
    
    if not username or not api_key:
        return jsonify({"error": "Username and API Key are required."}), 400
        
    url = f"http://ws.audioscrobbler.com/2.0/?method=user.getinfo&user={username}&api_key={api_key}&format=json"
    try:
        response = requests.get(url)
        response.raise_for_status()
        data = response.json()
        if 'user' in data:
            return jsonify({"message": f"Successfully authenticated as {data['user']['name']}!"})
        else:
            return jsonify({"error": "Invalid API Key or Username."}), 401
    except requests.exceptions.HTTPError as e:
        if e.response.status_code == 403:
            return jsonify({"error": "Invalid API Key."}), 403
        elif e.response.status_code == 404:
            return jsonify({"error": "User not found."}), 404
        return jsonify({"error": str(e)}), int(e.response.status_code)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
