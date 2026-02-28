from flask import Blueprint

api_bp = Blueprint('api', __name__)

from . import test_auth
from . import lastfm
from . import youtube
from . import apple_music
from . import library
from . import downloader
