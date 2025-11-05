const { FFmpeg } = FFmpegWASM;
let ffmpeg = null;
const fileChunks = {}; // filename -> chunks array

// FFmpeg'i yükle
async function loadFFmpeg() {
  if (ffmpeg) return ffmpeg;
  
  ffmpeg = new FFmpeg();
  
  ffmpeg.on('log', ({ message }) => {
    console.log('[FFmpeg]', message);
  });
  
  ffmpeg.on('progress', ({ progress, time }) => {
    // İlerleme bilgisini background'a gönder
    chrome.runtime.sendMessage({
      action: 'ffmpeg-progress',
      progress: Math.round(progress * 100),
      time: time
    }).catch(() => {});
  });
  
  const baseURL = chrome.runtime.getURL('vendor');
  
  await ffmpeg.load({
    coreURL: `${baseURL}/ffmpeg-core.js`,
    wasmURL: `${baseURL}/ffmpeg-core.wasm`,
  });
  
  return ffmpeg;
}

// Chunk'ları birleştir ve FFmpeg'e yaz
async function writeChunk(filename, chunk, chunkIndex, totalChunks) {
  if (!fileChunks[filename]) {
    fileChunks[filename] = [];
  }
  
  fileChunks[filename][chunkIndex] = new Uint8Array(chunk);
  
  console.log(`[Offscreen] Received chunk ${chunkIndex + 1}/${totalChunks} for ${filename}`);
  
  // Tüm chunk'lar alındı mı?
  if (fileChunks[filename].length === totalChunks) {
    console.log(`[Offscreen] All chunks received for ${filename}, writing to FFmpeg...`);
    
    // Chunk'ları birleştir
    const totalLength = fileChunks[filename].reduce((sum, chunk) => sum + chunk.length, 0);
    const combined = new Uint8Array(totalLength);
    let offset = 0;
    
    for (const chunk of fileChunks[filename]) {
      combined.set(chunk, offset);
      offset += chunk.length;
    }
    
    // FFmpeg'i yükle
    await loadFFmpeg();
    
    // FFmpeg'e yaz
    await ffmpeg.writeFile(filename, combined);
    console.log(`[Offscreen] ${filename} written to FFmpeg (${(totalLength / 1024 / 1024).toFixed(2)} MB)`);
    
    // Temizle
    delete fileChunks[filename];
  }
}

// Videoları birleştir
async function mergeVideos(outputFilename) {
  try {
    console.log('[Offscreen] Starting merge...');
    
    await loadFFmpeg();
    
    // Birleştirme komutu (PiP layout)
    await ffmpeg.exec([
      '-i', 'screen.webm',
      '-i', 'camera.webm',
      '-filter_complex',
      '[1:v]scale=320:-1[pip];[0:v][pip]overlay=W-w-20:20',
      '-c:v', 'libvpx-vp9',
      '-c:a', 'libopus',
      '-b:v', '2M',
      outputFilename
    ]);
    
    console.log('[Offscreen] Merge complete');
    
    return { success: true };
    
  } catch (error) {
    console.error('[Offscreen] Merge error:', error);
    throw error;
  }
}

// Birleştirilmiş videoyu oku
async function readMergedVideo(filename) {
  try {
    const data = await ffmpeg.readFile(filename);
    
    // Temizle
    await ffmpeg.deleteFile('screen.webm');
    await ffmpeg.deleteFile('camera.webm');
    await ffmpeg.deleteFile(filename);
    
    return Array.from(data);
  } catch (error) {
    console.error('[Offscreen] Read error:', error);
    throw error;
  }
}

// Background'dan gelen mesajları dinle
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'write-chunk') {
    writeChunk(
      message.filename,
      message.chunk,
      message.chunkIndex,
      message.totalChunks
    ).then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      sendResponse({ success: false, error: error.message });
    });
    
    return true;
  }
  
  if (message.action === 'merge-videos') {
    mergeVideos(message.outputFilename).then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      sendResponse({ success: false, error: error.message });
    });
    
    return true;
  }
  
  if (message.action === 'read-merged-video') {
    readMergedVideo(message.filename).then((data) => {
      sendResponse({ success: true, data: data });
    }).catch((error) => {
      sendResponse({ success: false, error: error.message });
    });
    
    return true;
  }
});

console.log('[Offscreen] FFmpeg worker ready');