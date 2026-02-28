from flask import Flask
from api import api_bp

app = Flask(__name__, static_folder='../frontend', static_url_path='')

app.register_blueprint(api_bp, url_prefix='/api')

@app.route('/')
def index():
    return app.send_static_file('index.html')

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
