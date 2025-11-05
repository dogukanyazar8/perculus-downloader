let overlay = null;
let spinner = null;
let statusText = null;

const showSpinner = (message = "İşleniyor...") => {
    overlay = document.createElement("div");
    overlay.style = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        z-index: 999999;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
    `;
    
    const container = document.createElement("div");
    container.style = `
        background: white;
        padding: 30px 40px;
        border-radius: 12px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        text-align: center;
        min-width: 300px;
    `;
    
    spinner = document.createElement("img");
    spinner.src = chrome.runtime.getURL("assets/spinner.gif");
    spinner.style = "width: 64px; height: 64px; margin-bottom: 15px;";
    
    statusText = document.createElement("div");
    statusText.style = `
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
        font-size: 16px;
        color: #333;
        font-weight: 500;
        margin-bottom: 8px;
    `;
    statusText.textContent = message;
    
    const detailText = document.createElement("div");
    detailText.style = `
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
        font-size: 13px;
        color: #666;
    `;
    detailText.textContent = "Lütfen bekleyin...";
    
    container.appendChild(spinner);
    container.appendChild(statusText);
    container.appendChild(detailText);
    overlay.appendChild(container);
    document.body.appendChild(overlay);
}

const updateStatus = (message) => {
    if (statusText) {
        statusText.textContent = message;
    }
}

const hideSpinner = () => {
    if (overlay !== null) {
        overlay.remove();
        overlay = null;
        spinner = null;
        statusText = null;
    }
}

const getLecMedia = () => {
    const videos = [];
    
    // Önce replay videoları ara (id="replay-..." ile başlayan)
    const replayVideos = document.querySelectorAll('video[id^="replay-"]');
    
    console.log("Found replay videos:", replayVideos.length);
    
    replayVideos.forEach((video, index) => {
        const sources = video.querySelectorAll('source');
        
        // Her video için sadece WebM'i bul
        let webmSource = null;
        
        sources.forEach(source => {
            const src = source.src;
            
            // Sadece WebM dosyalarını al
            if (src && 
                !src.startsWith('data:') && 
                !src.startsWith('blob:') &&
                src.includes('.webm')) {
                webmSource = src;
            }
        });
        
        if (webmSource) {
            console.log(`Video ${index + 1}: Found WebM -`, webmSource);
            
            // Video türünü belirle
            let type = 'Video';
            let filename = 'video.webm';
            
            if (webmSource.includes('_s.webm')) {
                type = 'Ekran Paylaşımı';
                filename = 'screen.webm';
            } else if (webmSource.includes('_c.webm')) {
                type = 'Kamera';
                filename = 'camera.webm';
            }
            
            videos.push({
                url: webmSource,
                type: type,
                filename: filename,
                title: type
            });
        } else {
            console.warn(`Video ${index + 1}: No WebM source found`);
        }
    });
    
    // Eğer replay bulunamazsa normal video elementlerine bak
    if (videos.length === 0) {
        const allVideos = document.getElementsByTagName("video");
        for (let video of allVideos) {
            const src = video.currentSrc;
            if (src && 
                !src.startsWith('data:') && 
                !src.startsWith('blob:') &&
                src.includes('.webm')) {
                videos.push({
                    url: src,
                    type: 'Video',
                    filename: 'video.webm',
                    title: 'Video'
                });
            }
        }
    }
    
    console.log("Total WebM videos found:", videos);
    return videos;
}

const merge = async (filename) => {
    try {
        showSpinner("Medya dosyaları aranıyor...");
        
        const videos = getLecMedia();
        const mediaFiles = videos.map(v => v.url);
        
        console.log("Total media files found:", mediaFiles.length);
        console.log("Media URLs:", mediaFiles);
        
        if (mediaFiles.length === 0) {
            updateStatus("⚠ Hata: Video bulunamadı!");
            setTimeout(() => hideSpinner(), 2000);
            return;
        }

        // Dosya isimlerini belirle (screen ve camera)
        const filenames = [];
        for (let i = 0; i < videos.length; i++) {
            const video = videos[i];
            let name = filename.replace('.mp4', '');
            name += '_' + video.filename;
            filenames.push(name);
        }

        updateStatus(`${mediaFiles.length} dosya bulundu, indiriliyor...`);
        
        // Background script'e indirme talebi gönder
        for (let i = 0; i < mediaFiles.length; i++) {
            const url = mediaFiles[i];
            const fname = filenames[i];
            
            updateStatus(`${fname} indiriliyor...`);
            
            // Background script'e mesaj gönder
            chrome.runtime.sendMessage({
                action: "download",
                url: url,
                filename: fname
            }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error("Download message error:", chrome.runtime.lastError);
                } else {
                    console.log("Download response:", response);
                }
            });
            
            // Kısa bekleme
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        updateStatus("✓ İndirme başlatıldı!");
        setTimeout(() => hideSpinner(), 2000);

    } catch (error) {
        console.error("Merge error:", error);
        updateStatus("❌ Bir hata oluştu: " + error.message);
        setTimeout(() => hideSpinner(), 3000);
    }
}

// Screen recorder'ı sayfaya inject et (sadece bir kez)
let recorderInjected = false;

function injectScreenRecorder() {
    if (recorderInjected) return;
    
    console.log('[Content] Injecting screen recorder...');
    
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('screen-recorder.js');
    script.onload = () => {
        console.log('[Content] Screen recorder injected successfully');
        recorderInjected = true;
    };
    script.onerror = (error) => {
        console.error('[Content] Failed to inject screen recorder:', error);
    };
    
    (document.head || document.documentElement).appendChild(script);
}

// Sayfa yüklendiğinde inject et
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectScreenRecorder);
} else {
    injectScreenRecorder();
}

// Mesaj dinleyici
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log("Content script received:", message);
    
    if (message.action === "getVideos") {
        const videos = getLecMedia();
        sendResponse({ videos: videos });
        return true;
    }
    
    if (message && message.action === "merge" && message.filename) {
        merge(message.filename);
        sendResponse({ status: "started" });
        return true;
    }
    
    // Ekran kaydı mesajlarını sayfaya relay et
    if (message.action === 'start-screen-recording' || message.action === 'stop-screen-recording') {
        // Inject edilmişse, sayfa context'ine mesaj gönder
        window.postMessage({
            type: 'FROM_EXTENSION',
            action: message.action,
            filename: message.filename
        }, '*');
        
        sendResponse({ success: true, message: 'Kayıt isteği gönderildi' });
        return true;
    }
});

// Sayfa context'inden gelen mesajları dinle
window.addEventListener('message', (event) => {
    // Sadece kendi sayfamızdan gelen mesajları işle
    if (event.source !== window) return;
    
    if (event.data.type === 'FROM_PAGE') {
        // Sayfadan gelen mesajları background'a ilet
        chrome.runtime.sendMessage(event.data.payload);
    }
});

console.log("✅ Perculus Downloader content script loaded!");