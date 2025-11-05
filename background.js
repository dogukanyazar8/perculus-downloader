chrome.runtime.onInstalled.addListener(function() {
  chrome.declarativeContent.onPageChanged.removeRules(undefined, function() {
    chrome.declarativeContent.onPageChanged.addRules([{
      conditions: [
        new chrome.declarativeContent.PageStateMatcher({
          pageUrl: { schemes: ['https', 'http'] },
          css: ["div[id = 'perculus-container']"]
        })
      ],
      actions: [new chrome.declarativeContent.ShowAction() ]
    }]);
  });
});

const pendingDownloads = new Map();
let isRecording = false; // Kayıt durumu state'i

// Offscreen document oluştur
async function createOffscreenDocument() {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });
  
  if (existingContexts.length > 0) {
    return;
  }
  
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['WORKERS'],
    justification: 'FFmpeg video processing'
  });
}

// İndirme isteklerini dinle
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Kayıt durumu sorgulama (popup açılınca)
  if (message.action === "get-recording-state") {
    console.log("Background: Recording state requested, isRecording:", isRecording);
    sendResponse({ isRecording: isRecording });
    return true;
  }
  
  // Normal video indirme
  if (message.action === "download") {
    console.log("Background: Download request received", message);
    
    const desiredFilename = message.filename;
    
    chrome.downloads.download({
      url: message.url,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error("Download error:", chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        console.log("Download started with ID:", downloadId);
        pendingDownloads.set(downloadId, desiredFilename);
        sendResponse({ success: true, downloadId: downloadId });
      }
    });
    
    return true;
  }
  
  // Ekran kaydı indirme
  if (message.action === "download-recording") {
    console.log("Background: Recording download request received");
    
    chrome.downloads.download({
      url: message.blobUrl,
      filename: message.filename,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error("Recording download error:", chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        console.log("Recording download started:", downloadId);
        
        // Kayıt tamamlandı, state'i sıfırla
        isRecording = false;
        console.log("Background: Recording state reset to false");
        
        setTimeout(() => {
          try {
            URL.revokeObjectURL(message.blobUrl);
          } catch (e) {
            console.log("Blob URL already revoked");
          }
        }, 60000);
        sendResponse({ success: true, downloadId: downloadId });
      }
    });
    
    return true;
  }
  
  // Ekran kaydı başlatma isteği (popup'tan)
  if (message.action === "start-screen-recording") {
    console.log("Background: Start recording request from popup");
    
    // State'i kaydet
    isRecording = true;
    console.log("Background: Recording state set to true");
    
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: 'start-screen-recording',
          filename: message.filename
        }, (response) => {
          if (chrome.runtime.lastError) {
            console.error("Content script error:", chrome.runtime.lastError);
            isRecording = false; // Hata varsa state'i sıfırla
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
          } else {
            sendResponse(response);
          }
        });
      } else {
        isRecording = false; // Tab yoksa state'i sıfırla
        sendResponse({ success: false, error: 'Aktif sekme bulunamadı' });
      }
    });
    
    return true;
  }
  
  // Ekran kaydı durdurma isteği (popup'tan)
  if (message.action === "stop-screen-recording") {
    console.log("Background: Stop recording request from popup");
    
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: 'stop-screen-recording'
        }, (response) => {
          if (chrome.runtime.lastError) {
            console.error("Content script error:", chrome.runtime.lastError);
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
          } else {
            sendResponse(response);
          }
        });
      } else {
        sendResponse({ success: false, error: 'Aktif sekme bulunamadı' });
      }
    });
    
    return true;
  }
  
  // Kayıt başlatma durumu (content script'ten)
  if (message.action === "recording-started") {
    console.log("Background: Recording started notification");
    
    chrome.runtime.sendMessage({
      action: "recording-started",
      result: message.result
    }).catch(() => {});
    
    return false;
  }
  
  // Kayıt hatası (content script'ten)
  if (message.action === "recording-error") {
    console.log("Background: Recording error notification");
    
    // Hata olursa state'i sıfırla
    isRecording = false;
    console.log("Background: Recording state reset to false due to error");
    
    chrome.runtime.sendMessage({
      action: "recording-error",
      error: message.error
    }).catch(() => {});
    
    return false;
  }
  
  // Video birleştirme isteği (Canvas ile)
  if (message.action === "merge-request") {
    console.log("Background: Merge request received");
    
    handleMergeRequest(message.videos, message.outputFilename).then((result) => {
      sendResponse(result);
    }).catch((error) => {
      sendResponse({ success: false, error: error.message });
    });
    
    return true;
  }
  
  // Canvas ilerleme güncellemesi
  if (message.action === "canvas-progress") {
    chrome.runtime.sendMessage({
      action: "merge-progress",
      progress: message.progress
    }).catch(() => {});
  }
  
  // FFmpeg ilerleme güncellemesi
  if (message.action === "ffmpeg-progress") {
    chrome.runtime.sendMessage({
      action: "merge-progress",
      progress: message.progress,
      time: message.time
    }).catch(() => {});
  }
  
  // Kayıt zamanı güncellemesi (content script'ten)
  if (message.action === "recording-time-update") {
    chrome.runtime.sendMessage({
      action: "recording-time-update",
      elapsed: message.elapsed
    }).catch(() => {});
  }
});

// Video birleştirme işlemi (Canvas ile)
async function handleMergeRequest(videos, outputFilename) {
  try {
    console.log("Starting merge process with Canvas...");
    
    const screenVideo = videos.find(v => v.type === 'Ekran Paylaşımı');
    const cameraVideo = videos.find(v => v.type === 'Kamera');
    
    if (!screenVideo || !cameraVideo) {
      throw new Error('Her iki video da gerekli (Ekran Paylaşımı ve Kamera)');
    }
    
    await createOffscreenDocument();
    
    const result = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'merge-with-canvas',
        screenUrl: screenVideo.url,
        cameraUrl: cameraVideo.url,
        outputFilename: outputFilename
      }, (response) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else if (response && response.success) {
          resolve(response);
        } else {
          reject(new Error(response?.error || 'Merge failed'));
        }
      });
    });
    
    console.log("Merge completed, downloading...");
    
    chrome.downloads.download({
      url: result.blobUrl,
      filename: outputFilename,
      saveAs: false
    }, (downloadId) => {
      console.log("Merged video download started:", downloadId);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(result.blobUrl);
        } catch (e) {
          console.log("Blob URL already revoked");
        }
      }, 60000);
    });
    
    return { success: true, message: 'Birleştirme tamamlandı!' };
    
  } catch (error) {
    console.error("Merge error:", error);
    return { success: false, error: error.message };
  }
}

// Dosya ismini zorla değiştir
chrome.downloads.onDeterminingFilename.addListener((downloadItem, suggest) => {
  const desiredFilename = pendingDownloads.get(downloadItem.id);
  
  if (desiredFilename) {
    console.log("onDeterminingFilename: Overriding filename to:", desiredFilename);
    suggest({ 
      filename: desiredFilename,
      conflictAction: 'uniquify'
    });
  } else {
    suggest();
  }
});

// İndirme tamamlandığında kontrol et
chrome.downloads.onChanged.addListener(async (delta) => {
  if (delta.state && delta.state.current === 'complete') {
    const downloadId = delta.id;
    const desiredFilename = pendingDownloads.get(downloadId);
    
    if (!desiredFilename) {
      return;
    }
    
    console.log("Download completed:", downloadId);
    
    const downloads = await chrome.downloads.search({ id: downloadId });
    
    if (downloads && downloads[0]) {
      const download = downloads[0];
      const actualFilename = download.filename;
      const actualBasename = actualFilename.split('/').pop().split('\\').pop();
      const desiredBasename = desiredFilename.split('/').pop().split('\\').pop();
      
      if (actualBasename !== desiredBasename) {
        console.warn("⚠️ Filename mismatch!");
        showFilenameNotification(actualBasename, desiredBasename, downloadId);
      }
    }
    
    pendingDownloads.delete(downloadId);
  }
});

function showFilenameNotification(actual, desired, downloadId) {
  if (chrome.notifications) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'assets/icon128.png',
      title: 'Perculus Downloader',
      message: `Dosya adı sunucu tarafından değiştirildi.\n\nBeklenen: ${desired}\nİndirilen: ${actual}`,
      priority: 1,
      buttons: [{ title: 'Klasörü Aç' }]
    }, (notificationId) => {
      chrome.notifications.onButtonClicked.addListener((nId, buttonIndex) => {
        if (nId === notificationId && buttonIndex === 0) {
          chrome.downloads.show(downloadId);
        }
      });
    });
  }
}

console.log("Perculus Downloader background service worker loaded!");