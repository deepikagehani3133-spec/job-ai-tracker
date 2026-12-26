# Job AI Tracker Chrome Extension (Manifest V3)

Save any job posting (LinkedIn, Indeed, Greenhouse, Lever, etc.) directly into your Job AI Tracker instance.

## Install Locally
1. Open Chrome and go to `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this `browser-extension/` folder.
4. Click the extension icon → open **API Settings** → enter your API URL (default `http://127.0.0.1:8000/api`) and your Sanctum Bearer token (`localStorage.getItem('token')` from the web app).
5. Visit any job posting and click **Save Job**.
