let videos = [];
let recordingInterval = null;
let recordingStartTime = 0; // Kayıt başlangıç zamanını sakla

document.addEventListener('DOMContentLoaded', async () => {
  // Kayıt durumunu kontrol et
  chrome.runtime.sendMessage({ action: 'get-recording-state' }, (response) => {
    if (response && response.isRecording) {
      console.log('Popup: Recording is active, showing recording UI');
      showRecordingUI();
    } else {
      console.log('Popup: No active recording');
    }
  });
  
  await loadVideos();
  
  // Modal event listeners
  document.getElementById('merge-help-btn').addEventListener('click', () => {
    document.getElementById('merge-modal').style.display = 'flex';
  });
  
  document.getElementById('modal-close-btn').addEventListener('click', () => {
    document.getElementById('merge-modal').style.display = 'none';
  });
  
  document.getElementById('merge-modal').addEventListener('click', (e) => {
    if (e.target.id === 'merge-modal') {
      document.getElementById('merge-modal').style.display = 'none';
    }
  });
  
  document.getElementById('copy-ffmpeg-btn').addEventListener('click', () => {
    const command = document.getElementById('ffmpeg-command').textContent;
    navigator.clipboard.writeText(command).then(() => {
      const btn = document.getElementById('copy-ffmpeg-btn');
      btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17L4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      setTimeout(() => {
        btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2"/><path d="M5 15H4C3.46957 15 2.96086 14.7893 2.58579 14.4142C2.21071 14.0391 2 13.5304 2 13V4C2 3.46957 2.21071 2.96086 2.58579 2.58579C2.96086 2.21071 3.46957 2 4 2H13C13.5304 2 14.0391 2.21071 14.4142 2.58579C14.7893 2.96086 15 3.46957 15 4V5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      }, 2000);
    });
  });

  // Ekran kaydı başlat
  document.getElementById('start-recording-btn').addEventListener('click', async () => {
    const prefix = document.getElementById('file-prefix').value.trim() || 'perculus_kayit';
    const filename = `${prefix}_${Date.now()}.webm`;
    
    console.log('Popup: Start recording button clicked');
    
    // Background'a kayıt başlatma isteği gönder
    try {
      chrome.runtime.sendMessage({
        action: 'start-screen-recording',
        filename: filename
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Recording start error:', chrome.runtime.lastError);
          alert('Hata: ' + chrome.runtime.lastError.message);
          return;
        }
        
        console.log('Recording request sent:', response);
        
        // UI'ı hemen kayıt moduna al
        if (response && response.success) {
          recordingStartTime = Date.now();
          showRecordingUI();
        }
      });
    } catch (error) {
      console.error('Exception:', error);
      alert('Hata: ' + error.message);
    }
  });

  // Ekran kaydı durdur
  document.getElementById('stop-recording-btn').addEventListener('click', async () => {
    console.log('Popup: Stop recording button clicked');
    
    chrome.runtime.sendMessage({
      action: 'stop-screen-recording'
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Recording stop error:', chrome.runtime.lastError);
        return;
      }
      
      console.log('Stop recording response:', response);
      
      if (response && response.success) {
        hideRecordingUI();
      }
    });
  });
});

// Kayıt UI'ını göster
function showRecordingUI() {
  console.log('Popup: Showing recording UI');
  
  document.getElementById('record-action').style.display = 'none';
  document.getElementById('recording-controls').style.display = 'flex';
  document.getElementById('actions').style.display = 'none';
  document.getElementById('video-list').style.display = 'none';
  document.getElementById('loading').style.display = 'none';
  document.getElementById('no-videos').style.display = 'none';
  
  // Zamanlayıcıyı durdur (varsa)
  if (recordingInterval) {
    clearInterval(recordingInterval);
    recordingInterval = null;
  }
  
  // Yeni zamanlayıcı başlat
  let startTime = recordingStartTime || Date.now();
  recordingInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const seconds = (elapsed % 60).toString().padStart(2, '0');
    document.getElementById('recording-time').textContent = `${minutes}:${seconds}`;
  }, 1000);
}

// Kayıt UI'ını gizle
function hideRecordingUI() {
  console.log('Popup: Hiding recording UI');
  
  document.getElementById('recording-controls').style.display = 'none';
  
  // Zamanlayıcıyı durdur
  if (recordingInterval) {
    clearInterval(recordingInterval);
    recordingInterval = null;
  }
  document.getElementById('recording-time').textContent = '00:00';
  recordingStartTime = 0;
  
  // Önceki durumu geri yükle
  if (videos.length > 0) {
    document.getElementById('video-list').style.display = 'block';
    document.getElementById('actions').style.display = 'flex';
  } else {
    document.getElementById('no-videos').style.display = 'flex';
  }
  document.getElementById('record-action').style.display = 'flex';
}

// Yenile butonu
document.getElementById('refresh-btn').addEventListener('click', async () => {
  await loadVideos();
});

// Ayrı ayrı indir butonu
document.getElementById('download-all-btn').addEventListener('click', async () => {
  const prefix = document.getElementById('file-prefix').value.trim() || 'perculus_ders';
  
  for (let i = 0; i < videos.length; i++) {
    const video = videos[i];
    await downloadVideo(video, prefix);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
});

// Birleştir ve indir butonu
document.getElementById('merge-all-btn').addEventListener('click', async () => {
  const prefix = document.getElementById('file-prefix').value.trim() || 'perculus_ders';
  const outputFilename = `${prefix}_birlesik.webm`;
  
  // Progress modal'ı göster
  document.getElementById('merge-progress-modal').style.display = 'flex';
  document.getElementById('merge-status').textContent = 'Videolar indiriliyor...';
  document.getElementById('merge-progress-bar').style.width = '10%';
  document.getElementById('merge-progress-text').textContent = '10%';
  
  try {
    chrome.runtime.sendMessage({
      action: 'merge-request',
      videos: videos,
      outputFilename: outputFilename
    }, (response) => {
      if (response && response.success) {
        document.getElementById('merge-status').textContent = '✓ Birleştirme tamamlandı!';
        document.getElementById('merge-progress-bar').style.width = '100%';
        document.getElementById('merge-progress-text').textContent = '100%';
        
        setTimeout(() => {
          document.getElementById('merge-progress-modal').style.display = 'none';
        }, 2000);
      } else {
        document.getElementById('merge-status').textContent = '❌ Hata: ' + (response?.error || 'Bilinmeyen hata');
        setTimeout(() => {
          document.getElementById('merge-progress-modal').style.display = 'none';
        }, 3000);
      }
    });
  } catch (error) {
    console.error('Merge error:', error);
    document.getElementById('merge-status').textContent = '❌ Hata: ' + error.message;
  }
});

// Mesaj dinleyici - İlerleme ve durum güncellemeleri
chrome.runtime.onMessage.addListener((message) => {
  console.log('Popup: Message received:', message.action);
  
  if (message.action === 'merge-progress') {
    document.getElementById('merge-status').textContent = 'FFmpeg çalışıyor...';
    document.getElementById('merge-progress-bar').style.width = message.progress + '%';
    document.getElementById('merge-progress-text').textContent = message.progress + '%';
  }
  
  if (message.action === 'recording-time-update') {
    const elapsed = message.elapsed;
    const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const seconds = (elapsed % 60).toString().padStart(2, '0');
    document.getElementById('recording-time').textContent = `${minutes}:${seconds}`;
  }
  
  // Kayıt başlatma hatası
  if (message.action === 'recording-error') {
    console.log('Popup: Recording error received');
    hideRecordingUI();
    alert('Kayıt hatası: ' + message.error);
  }
  
  // Kayıt başarıyla başladı
  if (message.action === 'recording-started') {
    console.log('Popup: Recording successfully started:', message.result);
  }
});

async function loadVideos() {
  // Eğer kayıt aktifse video yükleme yapma
  chrome.runtime.sendMessage({ action: 'get-recording-state' }, async (stateResponse) => {
    if (stateResponse && stateResponse.isRecording) {
      console.log('Popup: Recording active, skipping video load');
      return;
    }
    
    showLoading();
    
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs || !tabs[0]) {
        showEmptyState();
        return;
      }
      
      const tabId = tabs[0].id;
      
      chrome.tabs.sendMessage(tabId, { action: "getVideos" }, (response) => {
        if (chrome.runtime.lastError) {
          console.warn("Content script bulunamadı, inject ediliyor...");
          
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content.js']
          }, () => {
            if (chrome.runtime.lastError) {
              console.error("Injection failed:", chrome.runtime.lastError);
              showEmptyState();
              return;
            }
            
            setTimeout(() => {
              chrome.tabs.sendMessage(tabId, { action: "getVideos" }, (resp) => {
                if (chrome.runtime.lastError || !resp || !resp.videos) {
                  showEmptyState();
                } else {
                  displayVideos(resp.videos);
                }
              });
            }, 500);
          });
        } else if (!response || !response.videos || response.videos.length === 0) {
          showEmptyState();
        } else {
          displayVideos(response.videos);
        }
      });
      
    } catch (error) {
      console.error("Error loading videos:", error);
      showEmptyState();
    }
  });
}

function showLoading() {
  document.getElementById('loading').style.display = 'flex';
  document.getElementById('no-videos').style.display = 'none';
  document.getElementById('video-list').style.display = 'none';
  document.getElementById('actions').style.display = 'none';
  document.getElementById('record-action').style.display = 'none';
  document.getElementById('recording-controls').style.display = 'none';
}

function showEmptyState() {
  document.getElementById('loading').style.display = 'none';
  document.getElementById('no-videos').style.display = 'flex';
  document.getElementById('video-list').style.display = 'none';
  document.getElementById('actions').style.display = 'none';
  document.getElementById('recording-controls').style.display = 'none';
  document.getElementById('record-action').style.display = 'flex';
}

function displayVideos(videoList) {
  videos = videoList;
  
  document.getElementById('loading').style.display = 'none';
  document.getElementById('no-videos').style.display = 'none';
  document.getElementById('video-list').style.display = 'block';
  document.getElementById('actions').style.display = 'flex';
  document.getElementById('recording-controls').style.display = 'none';
  document.getElementById('record-action').style.display = 'flex';
  
  const hasScreen = videoList.some(v => v.type === 'Ekran Paylaşımı');
  const hasCamera = videoList.some(v => v.type === 'Kamera');
  
  if (hasScreen && hasCamera) {
    document.getElementById('merge-all-btn').style.display = 'inline-flex';
  } else {
    document.getElementById('merge-all-btn').style.display = 'none';
  }
  
  const container = document.getElementById('video-list');
  container.innerHTML = '';
  
  videoList.forEach((video, index) => {
    const item = document.createElement('div');
    item.className = 'video-item';
    
    item.innerHTML = `
      <div class="video-icon">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M23 7L16 12L23 17V7Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="1" y="5" width="15" height="14" rx="2" stroke="currentColor" stroke-width="2"/>
        </svg>
      </div>
      <div class="video-info">
        <div class="video-title">${video.title}</div>
        <div class="video-type">
          <span class="badge webm">WebM</span>
          <span>${video.type}</span>
        </div>
      </div>
      <div class="video-actions">
        <button class="btn-sm btn-outline" data-index="${index}">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M7 10L12 15L17 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M12 15V3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          İndir
        </button>
      </div>
    `;
    
    const downloadBtn = item.querySelector('button');
    downloadBtn.addEventListener('click', () => {
      const prefix = document.getElementById('file-prefix').value.trim() || 'perculus_ders';
      downloadVideo(video, prefix);
    });
    
    container.appendChild(item);
  });
}

async function downloadVideo(video, prefix) {
  chrome.runtime.sendMessage({
    action: "download",
    url: video.url,
    filename: `${prefix}_${video.filename}`
  });
}