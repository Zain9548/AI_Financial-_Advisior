"""
AI Financial Intelligence & Risk Detection System
ONE-CLICK STARTUP — Run this file to start everything
Usage: python run.py
"""

import subprocess
import sys
import os

def install_requirements():
    print("📦 Installing requirements...")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", "requirements.txt", "-q"])
    print("✅ Requirements installed\n")

def train_models():
    print("🤖 Training ML Models (first time only)...")
    result = subprocess.run([sys.executable, "backend/train_models.py"], capture_output=False)
    if result.returncode != 0:
        print("❌ Model training failed. Check errors above.")
        sys.exit(1)
    print("✅ Models trained\n")

def start_server():
    print("🚀 Starting Flask Server...")
    print("   Dashboard → http://localhost:5000")
    print("   Press Ctrl+C to stop\n")
    os.system(f"{sys.executable} backend/app.py")

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    
    print("=" * 55)
    print("  AI Financial Intelligence & Risk Detection System")
    print("  B.Tech Final Year Project")
    print("=" * 55 + "\n")

    # Step 1: Install
    if "--skip-install" not in sys.argv:
        install_requirements()

    # Step 2: Train models if not already trained
    if not os.path.exists("models/risk_classifier.pkl"):
        train_models()
    else:
        print("✅ Models already trained — skipping training\n")

    # Step 3: Start server
    start_server()
