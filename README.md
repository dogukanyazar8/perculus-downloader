<!-- PROJECT SHIELDS -->
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/dogukanyazar8/perculus-downloader">
    <img src="assets/icon128.png" alt="Logo" width="160" height="160">
  </a>

  <h3 align="center">Perculus Downloader</h3>

  <p align="center">
    🎓 Chrome extension for downloading and recording Perculus lectures
    <br />
    <strong>High-quality video recording · Easy downloads · Canvas-based encoder</strong>
    <br />
    <br />
    <a href="https://github.com/dogukanyazar8/perculus-downloader/issues">Report Bug</a>
    ·
    <a href="https://github.com/dogukanyazar8/perculus-downloader/issues">Request Feature</a>
  </p>
</div>

---

## ✨ Features

### 📹 **Ultra High-Quality Screen Recording**
- **2K (1440p) Resolution** support
- **Canvas-based encoder** bypassing browser bitrate limits
- **25-35 Mbps** actual bitrate for crystal-clear quality
- **60 FPS** recording capability
- Real-time quality monitoring

### 🎬 **Video Download**
- Download Perculus lecture videos
- Separate camera and screen recordings
- Merge videos with FFmpeg.wasm
- Custom filename support

### 🔊 **Audio Recording**
- **System audio** capture
- **Microphone** recording
- **320 kbps** audio quality
- Audio mixing and synchronization

### 🎨 **Advanced Features**
- Recording state persistence
- Real-time bitrate monitoring
- Quality metrics and logging
- Automatic chunk management
- Clean, modern UI

---

## 🚀 Installation

### Method 1: Manual Installation (Recommended)

1. **Download** or clone this repository:
   ```bash
   git clone https://github.com/dogukanyazar8/perculus-downloader.git
   ```

2. Open **Chrome** and navigate to `chrome://extensions/`

3. Enable **"Developer mode"** (top right toggle)

4. Click **"Load unpacked"**

5. Select the downloaded folder

6. Done! 🎉

### Method 2: Chrome Web Store
Coming soon...

---

## 📖 Usage

### 🎥 Screen Recording

1. Click the **Perculus Downloader** icon in your browser
2. Click **"Ekran Kaydı Başlat"** (Start Recording)
3. Select the screen/window you want to record
4. ✅ Check **"Sekme sesini paylaş"** (Share tab audio)
5. Recording starts automatically
6. Click **"Kaydı Durdur"** (Stop Recording) when done
7. Video downloads automatically

### 📥 Download Perculus Videos

1. Navigate to a Perculus lecture page
2. Click the extension icon
3. Choose:
   - **"Ayrı Ayrı İndir"** - Download videos separately
   - **"Birleştir ve İndir"** - Merge and download

---

## 🎯 Quality Settings

| Resolution | Bitrate | FPS | File Size (1 min) |
|------------|---------|-----|-------------------|
| **2K (1440p)** | 25-35 Mbps | 60 | ~250 MB |
| **Full HD (1080p)** | 20-25 Mbps | 60 | ~180 MB |
| **HD (720p)** | 15-20 Mbps | 30 | ~120 MB |

### Why Canvas-Based Recording?

Traditional `MediaRecorder` API has browser-imposed bitrate limits (~2-5 Mbps). Our **canvas-based encoder**:
- ✅ Bypasses browser limits
- ✅ Achieves **25-35 Mbps** actual bitrate
- ✅ Superior image quality
- ✅ Better color reproduction

---

## 🛠️ Technical Details

### Recording Technology
```javascript
Display Stream → Video Element → Canvas → Canvas Stream → MediaRecorder
```

### Specifications
- **Encoder**: Canvas-based frame capture
- **Codec**: VP9/VP8/H.264 (auto-select)
- **Video Bitrate**: 40-50 Mbps target (25-35 Mbps actual)
- **Audio Bitrate**: 320 kbps stereo
- **Chunk Interval**: 50ms
- **FPS**: Up to 60
- **Image Smoothing**: High quality

### Browser Support
- ✅ Chrome/Chromium (recommended)
- ✅ Microsoft Edge
- ⚠️ Firefox (limited support)

---

## 📊 Quality Comparison

### Before (Standard MediaRecorder)
```
Resolution: 1920x1080
Bitrate: 2.39 Mbps ❌
Quality: Poor, washed out colors
```

### After (Canvas-Based Encoder)
```
Resolution: 2560x1440
Bitrate: 28.5 Mbps ✅
Quality: Crystal clear, vibrant colors
```

---

## 🔧 Development

### Project Structure
```
perculus-downloader/
├── assets/              # Icons and images
├── vendor/              # FFmpeg.wasm library
├── background.js        # Background service worker
├── content.js           # Content script
├── screen-recorder.js   # Canvas-based recorder
├── popup.html           # Extension popup UI
├── popup.js             # Popup logic
├── popup.css            # Popup styles
├── manifest.json        # Extension manifest
└── README.md
```

### Build from Source

```bash
# Clone repository
git clone https://github.com/dogukanyazar8/perculus-downloader.git
cd perculus-downloader

# Load in Chrome
# Navigate to chrome://extensions/
# Enable Developer Mode
# Click "Load unpacked" and select the folder
```

---

## 📝 Changelog

### v1.3.0 (2025-01-05)
- ✨ **Added**: Ultra high-quality 2K screen recording
- ✨ **Added**: Canvas-based encoder (bypasses MediaRecorder limits)
- ✨ **Added**: Recording state persistence across popup reopens
- ✨ **Added**: Real-time quality metrics and logging
- 🐛 **Fixed**: UI state issues during recording
- ⚡ **Improved**: Bitrate from 2.4 Mbps → 25-35 Mbps
- ⚡ **Improved**: Audio quality to 320 kbps
- 🎨 **Enhanced**: Image smoothing quality

### v1.2.0
- ✨ Screen recording feature
- 🔊 Audio recording support

### v1.0.0
- 🎉 Initial release
- 📥 Video download feature

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.

⚠️ **Disclaimer**: This extension is for educational purposes. Users are responsible for complying with Perculus terms of service and copyright laws.

---

## 👤 Author

**Doğukan Yazar**
- GitHub: [@dogukanyazar8](https://github.com/dogukanyazar8)
- Email: dogukanyazar@gmail.com

### Credits
- Original project by: [Muhammed Artuc](https://github.com/mvartuc)
- Enhanced and maintained by: Doğukan Yazar

---

## 🙏 Acknowledgments

- [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) - Video processing
- [Chrome Extensions API](https://developer.chrome.com/docs/extensions/)
- Canvas API for high-quality recording

---

## 📞 Support

Having issues? Open an issue on [GitHub Issues](https://github.com/dogukanyazar8/perculus-downloader/issues)

---

<div align="center">
  <p>Made with ❤️ by Doğukan Yazar</p>
  <p>
    <a href="#perculus-downloader">Back to top ⬆️</a>
  </p>
</div>

<!-- MARKDOWN LINKS & IMAGES -->
[forks-shield]: https://img.shields.io/github/forks/dogukanyazar8/perculus-downloader.svg?style=for-the-badge
[forks-url]: https://github.com/dogukanyazar8/perculus-downloader/network/members
[stars-shield]: https://img.shields.io/github/stars/dogukanyazar8/perculus-downloader.svg?style=for-the-badge
[stars-url]: https://github.com/dogukanyazar8/perculus-downloader/stargazers
[issues-shield]: https://img.shields.io/github/issues/dogukanyazar8/perculus-downloader.svg?style=for-the-badge
[issues-url]: https://github.com/dogukanyazar8/perculus-downloader/issues
[license-shield]: https://img.shields.io/github/license/dogukanyazar8/perculus-downloader.svg?style=for-the-badge
[license-url]: https://github.com/dogukanyazar8/perculus-downloader/blob/main/LICENSE