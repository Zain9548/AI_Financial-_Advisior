"""
AI Financial Intelligence & Risk Detection System
Flask REST API Server — Fixed NumPy JSON serialization
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from dotenv import load_dotenv
import os
import sys
import json
import numpy as np

load_dotenv()

sys.path.insert(0, os.path.dirname(__file__))
from backend.models import db
from backend.routes.auth import auth_bp
from intelligence_engine import analyze_all

# ─────────────────────────────────────────────
# CUSTOM JSON ENCODER — fixes numpy bool_, int64, float32 etc.
# ─────────────────────────────────────────────
class NumpyEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, np.bool_):
            return bool(obj)
        if isinstance(obj, np.integer):
            return int(obj)
        if isinstance(obj, np.floating):
            return float(obj)
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        return super().default(obj)

def safe_jsonify(data):
    """Convert all numpy types recursively then jsonify."""
    clean = json.loads(json.dumps(data, cls=NumpyEncoder))
    return jsonify(clean)

# ─────────────────────────────────────────────
# APP SETUP
# ─────────────────────────────────────────────
app = Flask(
    __name__,
    static_folder=os.path.join(os.path.dirname(__file__), "../frontend/static"),
    template_folder=os.path.join(os.path.dirname(__file__), "../frontend")
)

# App Configuration
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///ai_financial.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'default-dev-secret-key')

# Initialize Extensions
CORS(app)
db.init_app(app)
migrate = Migrate(app, db)
jwt = JWTManager(app)

# Register Blueprints
app.register_blueprint(auth_bp, url_prefix='/api/auth')

# Create tables if they don't exist
with app.app_context():
    db.create_all()

# ── Serve frontend ──────────────────────────────────────
@app.route("/")
def index():
    return send_from_directory(
        os.path.join(os.path.dirname(__file__), "../frontend"), "index.html"
    )

@app.route("/static/<path:filename>")
def static_files(filename):
    return send_from_directory(app.static_folder, filename)

# ── Main API ─────────────────────────────────────────────
@app.route("/api/analyze", methods=["POST"])
def analyze():
    try:
        data = request.get_json(force=True)
        if not data:
            return safe_jsonify({"error": "No JSON body received"}), 400

        result = analyze_all(data)
        return safe_jsonify({"success": True, "data": result})

    except RuntimeError as e:
        return safe_jsonify({"error": str(e)}), 503
    except Exception as e:
        import traceback
        return safe_jsonify({"error": str(e), "trace": traceback.format_exc()}), 500

# ── Scenario endpoint ─────────────────────────────────────
@app.route("/api/simulate", methods=["POST"])
def simulate():
    try:
        body      = request.get_json(force=True)
        base_data = body.get("base_data", {})
        scenarios = body.get("scenarios", [])
        from intelligence_engine import simulate_scenario
        result = simulate_scenario(base_data, scenarios)
        return safe_jsonify({"success": True, "data": result})
    except Exception as e:
        return safe_jsonify({"error": str(e)}), 500

# ── Health check ──────────────────────────────────────────
@app.route("/api/health")
def health():
    return safe_jsonify({"status": "ok", "message": "AI Financial System running"})

if __name__ == "__main__":
    print("🚀 Starting AI Financial Intelligence System...")
    print("   URL: http://localhost:5000")
    app.run(debug=True, host="0.0.0.0", port=5000)