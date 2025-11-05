(function() {
    'use strict';
    
    console.log('[Screen Recorder] ULTRA HIGH QUALITY Canvas recorder loaded');
    
    let isRecording = false;
    let canvas = null;
    let ctx = null;
    let videoElement = null;
    let mediaRecorder = null;
    let recordedChunks = [];
    let animationFrameId = null;

    async function startScreenRecording(filename) {
        try {
            console.log('[Screen Recorder] Starting MAXIMUM QUALITY recording...');
            
            // Ekran paylaşımı al - MAXIMUM settings
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    displaySurface: 'monitor',
                    width: { ideal: 2560, max: 3840 },
                    height: { ideal: 1440, max: 2160 },
                    frameRate: { ideal: 60, max: 60 },
                    cursor: 'always'
                },
                audio: true
            });
            
            console.log('[Screen Recorder] Display stream acquired');
            
            const videoTrack = displayStream.getVideoTracks()[0];
            const videoSettings = videoTrack.getSettings();
            
            console.log('[Screen Recorder] 📹 Source Settings:');
            console.log('  - Resolution:', videoSettings.width, 'x', videoSettings.height);
            console.log('  - Frame Rate:', videoSettings.frameRate, 'FPS');
            console.log('  - Megapixels:', (videoSettings.width * videoSettings.height / 1000000).toFixed(2), 'MP');
            
            // Mikrofon
            let micStream = null;
            try {
                micStream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true,
                        sampleRate: 48000
                    }
                });
                console.log('[Screen Recorder] Microphone acquired');
            } catch (e) {
                console.warn('[Screen Recorder] No microphone:', e.message);
            }
            
            // Canvas oluştur - YÜKSEK KALİTE AYARLARI
            canvas = document.createElement('canvas');
            canvas.width = videoSettings.width;
            canvas.height = videoSettings.height;
            
            // Context optimizasyonları
            ctx = canvas.getContext('2d', {
                alpha: false,                    // Alpha kanalı yok = daha hızlı
                desynchronized: true,            // GPU hızlandırması
                willReadFrequently: false,       // Okuma değil yazma optimize
                imageSmoothingEnabled: true,     // Smooth rendering
                imageSmoothingQuality: 'high'    // En yüksek kalite
            });
            
            // Image smoothing kalitesi
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            
            console.log('[Screen Recorder] Canvas created:', canvas.width, 'x', canvas.height);
            console.log('[Screen Recorder] Context settings: imageSmoothingQuality =', ctx.imageSmoothingQuality);
            
            // Video element oluştur
            videoElement = document.createElement('video');
            videoElement.srcObject = displayStream;
            videoElement.muted = true;
            videoElement.play();
            
            // Canvas stream'i oluştur - YÜKSEK FPS
            const targetFPS = Math.min(videoSettings.frameRate, 60);
            const canvasStream = canvas.captureStream(targetFPS);
            
            console.log('[Screen Recorder] Canvas stream FPS:', targetFPS);
            
            // Audio ekle
            const audioContext = new AudioContext({ sampleRate: 48000 });
            const audioDestination = audioContext.createMediaStreamDestination();
            
            // Sistem sesi
            const systemAudio = displayStream.getAudioTracks();
            if (systemAudio.length > 0) {
                const systemSource = audioContext.createMediaStreamSource(new MediaStream(systemAudio));
                systemSource.connect(audioDestination);
                console.log('[Screen Recorder] System audio connected');
            }
            
            // Mikrofon sesi
            if (micStream) {
                const micSource = audioContext.createMediaStreamSource(micStream);
                micSource.connect(audioDestination);
                console.log('[Screen Recorder] Microphone connected');
            }
            
            // Final stream
            const finalStream = new MediaStream([
                ...canvasStream.getVideoTracks(),
                ...audioDestination.stream.getAudioTracks()
            ]);
            
            console.log('[Screen Recorder] Final stream created');
            
            // AGRESIF BİTRATE HESAPLAMA
            const resolution = videoSettings.width * videoSettings.height;
            const fps = videoSettings.frameRate || 30;
            let videoBitrate;
            
            // Çözünürlük ve FPS'e göre optimal bitrate
            if (resolution >= 3840 * 2160) {
                // 4K
                videoBitrate = fps >= 50 ? 80000000 : 60000000; // 80/60 Mbps
            } else if (resolution >= 2560 * 1440) {
                // 2K
                videoBitrate = fps >= 50 ? 50000000 : 40000000; // 50/40 Mbps
            } else if (resolution >= 1920 * 1080) {
                // Full HD
                videoBitrate = fps >= 50 ? 35000000 : 30000000; // 35/30 Mbps
            } else {
                videoBitrate = 20000000; // 20 Mbps
            }
            
            console.log('[Screen Recorder] 🎯 Target bitrate:', (videoBitrate / 1000000), 'Mbps');
            console.log('[Screen Recorder] 🎯 Expected actual: ~' + (videoBitrate * 0.6 / 1000000).toFixed(1) + '-' + (videoBitrate * 0.8 / 1000000).toFixed(1), 'Mbps');
            
            // MediaRecorder oluştur - EN İYİ CODEC
            const codecPriority = [
                'video/webm;codecs=vp9,opus',
                'video/webm;codecs=vp8,opus',
                'video/webm;codecs=h264,opus',
                'video/webm'
            ];
            
            let selectedMimeType = null;
            for (const mimeType of codecPriority) {
                if (MediaRecorder.isTypeSupported(mimeType)) {
                    selectedMimeType = mimeType;
                    console.log('[Screen Recorder] ✅ Using codec:', mimeType);
                    break;
                }
            }
            
            const options = {
                videoBitsPerSecond: videoBitrate,
                audioBitsPerSecond: 320000,      // 320 kbps audio
                bitsPerSecond: videoBitrate + 320000
            };
            
            if (selectedMimeType) {
                options.mimeType = selectedMimeType;
            }
            
            console.log('[Screen Recorder] 🎬 MediaRecorder config:', {
                videoBitrate: (videoBitrate / 1000000).toFixed(1) + ' Mbps',
                audioBitrate: '320 kbps',
                totalBitrate: ((videoBitrate + 320000) / 1000000).toFixed(1) + ' Mbps'
            });
            
            mediaRecorder = new MediaRecorder(finalStream, options);
            recordedChunks = [];
            
            let totalSize = 0;
            let chunkCount = 0;
            const startTime = Date.now();
            let lastLogTime = startTime;
            
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    recordedChunks.push(event.data);
                    totalSize += event.data.size;
                    chunkCount++;
                    
                    // Her 5 saniyede bir detaylı log
                    const now = Date.now();
                    if (now - lastLogTime >= 5000) {
                        const elapsed = (now - startTime) / 1000;
                        const mbps = (totalSize * 8 / 1000000 / elapsed).toFixed(2);
                        const sizeMB = (totalSize / 1024 / 1024).toFixed(2);
                        console.log('[Screen Recorder] 📊 Live Stats:');
                        console.log('  - Current bitrate:', mbps, 'Mbps');
                        console.log('  - Total size:', sizeMB, 'MB');
                        console.log('  - Duration:', elapsed.toFixed(1), 's');
                        console.log('  - Chunks:', chunkCount);
                        console.log('  - MB/s:', (totalSize / elapsed / 1024 / 1024).toFixed(2));
                        lastLogTime = now;
                    }
                }
            };
            
            mediaRecorder.onerror = (event) => {
                console.error('[Screen Recorder] MediaRecorder error:', event.error);
            };
            
            mediaRecorder.onstop = () => {
                console.log('[Screen Recorder] Recording stopped');
                
                cancelAnimationFrame(animationFrameId);
                
                const duration = (Date.now() - startTime) / 1000;
                const avgBitrate = (totalSize * 8 / 1000000 / duration).toFixed(2);
                const sizeMB = (totalSize / 1024 / 1024).toFixed(2);
                
                console.log('[Screen Recorder] 📊 Final Stats:');
                console.log('  - Average bitrate:', avgBitrate, 'Mbps');
                console.log('  - Total size:', sizeMB, 'MB');
                console.log('  - Duration:', duration.toFixed(1), 's');
                console.log('  - Resolution:', canvas.width + 'x' + canvas.height);
                console.log('  - Total chunks:', chunkCount);
                console.log('  - MB/min:', (totalSize / duration * 60 / 1024 / 1024).toFixed(2));
                
                // Kalite değerlendirmesi
                const bitrateNum = parseFloat(avgBitrate);
                if (resolution >= 2560 * 1440) {
                    // 2K
                    if (bitrateNum >= 25) {
                        console.log('✅ 2K Kalite: MÜKEMMEL (25+ Mbps) 🎉');
                    } else if (bitrateNum >= 20) {
                        console.log('✅ 2K Kalite: ÇOK İYİ (20-25 Mbps) 👍');
                    } else if (bitrateNum >= 15) {
                        console.log('✅ 2K Kalite: İYİ (15-20 Mbps) 👌');
                    } else if (bitrateNum >= 10) {
                        console.log('⚠️ 2K Kalite: ORTA (10-15 Mbps)');
                    } else {
                        console.log('⚠️ 2K Kalite: DÜŞÜK (<10 Mbps)');
                    }
                } else if (resolution >= 1920 * 1080) {
                    // Full HD
                    if (bitrateNum >= 20) {
                        console.log('✅ Full HD Kalite: MÜKEMMEL (20+ Mbps) 🎉');
                    } else if (bitrateNum >= 15) {
                        console.log('✅ Full HD Kalite: ÇOK İYİ (15-20 Mbps) 👍');
                    } else if (bitrateNum >= 10) {
                        console.log('✅ Full HD Kalite: İYİ (10-15 Mbps) 👌');
                    } else {
                        console.log('⚠️ Full HD Kalite: ORTA (<10 Mbps)');
                    }
                }
                
                const blob = new Blob(recordedChunks, { type: 'video/webm' });
                const url = URL.createObjectURL(blob);
                
                console.log('[Screen Recorder] ✅ Blob created:', (blob.size / 1024 / 1024).toFixed(2), 'MB');
                
                window.postMessage({
                    type: 'FROM_PAGE',
                    payload: {
                        action: 'download-recording',
                        blobUrl: url,
                        filename: filename
                    }
                }, '*');
                
                // Cleanup
                displayStream.getTracks().forEach(t => t.stop());
                if (micStream) micStream.getTracks().forEach(t => t.stop());
                audioContext.close();
                videoElement.srcObject = null;
                canvas = null;
                ctx = null;
                
                isRecording = false;
            };
            
            // Frame drawing loop - YÜKSEK PERFORMANS
            let frameCount = 0;
            const fpsInterval = 1000 / targetFPS;
            let lastFrameTime = Date.now();
            
            function drawFrame() {
                if (!isRecording) return;
                
                const now = Date.now();
                const elapsed = now - lastFrameTime;
                
                // FPS kontrolü
                if (elapsed >= fpsInterval) {
                    lastFrameTime = now - (elapsed % fpsInterval);
                    
                    // Frame çiz
                    ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
                    frameCount++;
                    
                    // Her 300 frame'de bir FPS logla (5 saniye @ 60fps)
                    if (frameCount % 300 === 0) {
                        const actualFPS = (frameCount / ((now - startTime) / 1000)).toFixed(1);
                        console.log('[Screen Recorder] 🎬 Actual FPS:', actualFPS);
                    }
                }
                
                animationFrameId = requestAnimationFrame(drawFrame);
            }
            
            // Kayıt başlat - KÜÇÜK CHUNK INTERVAL
            mediaRecorder.start(50); // 50ms chunks (çok sık encoding = daha tutarlı kalite)
            isRecording = true;
            drawFrame();
            
            console.log('[Screen Recorder] ✅ ULTRA HIGH QUALITY recording started!');
            console.log('[Screen Recorder] 💡 Settings:');
            console.log('  - Target FPS:', targetFPS);
            console.log('  - Chunk interval: 50ms');
            console.log('  - Canvas smoothing: high');
            console.log('  - Audio: 320 kbps');
            
            // Kullanıcı durdurursa
            displayStream.getVideoTracks()[0].onended = () => {
                if (isRecording) stopScreenRecording();
            };
            
            // Zamanlayıcı
            const intervalId = setInterval(() => {
                if (!isRecording) {
                    clearInterval(intervalId);
                    return;
                }
                
                const elapsed = Math.floor((Date.now() - startTime) / 1000);
                window.postMessage({
                    type: 'FROM_PAGE',
                    payload: {
                        action: 'recording-time-update',
                        elapsed: elapsed
                    }
                }, '*');
            }, 1000);
            
            return { success: true, message: 'Ultra high quality recording started' };
            
        } catch (error) {
            console.error('[Screen Recorder] Error:', error);
            return { success: false, error: error.message };
        }
    }

    function stopScreenRecording() {
        if (mediaRecorder && isRecording) {
            console.log('[Screen Recorder] Stopping...');
            mediaRecorder.stop();
        }
        return { success: true };
    }

    window.addEventListener('message', (event) => {
        if (event.source !== window) return;
        
        if (event.data.type === 'FROM_EXTENSION') {
            if (event.data.action === 'start-screen-recording') {
                startScreenRecording(event.data.filename).then((result) => {
                    window.postMessage({
                        type: 'FROM_PAGE',
                        payload: {
                            action: 'recording-started',
                            result: result
                        }
                    }, '*');
                }).catch((error) => {
                    window.postMessage({
                        type: 'FROM_PAGE',
                        payload: {
                            action: 'recording-error',
                            error: error.message
                        }
                    }, '*');
                });
            }
            
            if (event.data.action === 'stop-screen-recording') {
                const result = stopScreenRecording();
                window.postMessage({
                    type: 'FROM_PAGE',
                    payload: {
                        action: 'recording-stopped',
                        result: result
                    }
                }, '*');
            }
        }
    });
    
    console.log('[Screen Recorder] Ready in ULTRA MAXIMUM QUALITY mode 🚀');
})();