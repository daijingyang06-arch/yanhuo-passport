import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  Video,
} from 'lucide-react';
import type { QualityMetrics } from '../../shared/types';
import { qualitySummary } from '../lib';

export interface RecordedClip {
  clip: Blob;
  poster: Blob;
  contactSheet: Blob;
  durationMs: number;
  quality: QualityMetrics;
}

type Stage = 'idle' | 'starting' | 'ready' | 'recording' | 'finishing' | 'uploading' | 'error';

interface CameraRecorderProps {
  durationSec: number;
  manualStop?: boolean;
  nonce: string;
  title: string;
  onRecorded: (clip: RecordedClip) => Promise<void> | void;
  hint?: string;
}

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

function buildCandidates(): string[] {
  const candidates = [
    'video/mp4',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/webm;codecs=vp9',
  ];
  if (typeof MediaRecorder === 'undefined') return [];
  return candidates.filter((candidate) => MediaRecorder.isTypeSupported(candidate));
}

function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return fetch(dataUrl).then((response) => response.blob());
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('无法生成证据拼图'));
    image.src = src;
  });
}

function selectEvenly<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  const result: T[] = [];
  for (let index = 0; index < count; index += 1) {
    result.push(items[Math.round((index * (items.length - 1)) / (count - 1))]);
  }
  return result;
}

async function buildContactSheet(
  rawFrames: ImageBitmap[],
  fallback: string,
): Promise<Blob> {
  try {
    const frames: Array<ImageBitmap | HTMLImageElement> =
      rawFrames.length > 0
        ? selectEvenly(rawFrames, 6)
        : [await loadImage(fallback)];
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrlToBlob(fallback);
    ctx.fillStyle = '#0b110e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const columns = 3;
    const rows = 2;
    const cellWidth = canvas.width / columns;
    const cellHeight = canvas.height / rows;
    for (let index = 0; index < frames.length; index += 1) {
      const image = frames[index];
      const cellX = (index % columns) * cellWidth;
      const cellY = Math.floor(index / columns) * cellHeight;
      const scale = Math.min(cellWidth / image.width, cellHeight / image.height);
      const drawWidth = image.width * scale;
      const drawHeight = image.height * scale;
      ctx.drawImage(
        image,
        cellX + (cellWidth - drawWidth) / 2,
        cellY + (cellHeight - drawHeight) / 2,
        drawWidth,
        drawHeight,
      );
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(cellX + 1, cellY + 1, cellWidth - 2, cellHeight - 2);
    }
    return await new Promise<Blob>((resolve) => {
      canvas.toBlob(
        (blob) => resolve(blob ?? new Blob([], { type: 'image/jpeg' })),
        'image/jpeg',
        0.84,
      );
    });
  } catch {
    return dataUrlToBlob(fallback);
  }
}

function averageQuality(samples: QualityMetrics[]): QualityMetrics {
  if (samples.length === 0) {
    return { brightness: 0, overexposed: 0, dark: 0, sharpness: 0 };
  }
  const sum = samples.reduce(
    (total, sample) => ({
      brightness: total.brightness + sample.brightness,
      overexposed: total.overexposed + sample.overexposed,
      dark: total.dark + sample.dark,
      sharpness: total.sharpness + sample.sharpness,
    }),
    { brightness: 0, overexposed: 0, dark: 0, sharpness: 0 },
  );
  return {
    brightness: sum.brightness / samples.length,
    overexposed: sum.overexposed / samples.length,
    dark: sum.dark / samples.length,
    sharpness: sum.sharpness / samples.length,
  };
}

function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return '摄像头权限被拒绝。请在浏览器地址栏允许摄像头后重试。';
    }
    if (error.name === 'NotFoundError') return '没有检测到摄像头。';
    if (error.name === 'NotReadableError') return '摄像头正被其他应用占用，请关闭后重试。';
  }
  if (error instanceof Error) return error.message;
  return '无法开启摄像头，请重试。';
}

export function CameraRecorder({
  durationSec,
  manualStop = false,
  nonce,
  title,
  onRecorded,
  hint,
}: CameraRecorderProps) {
  const [stage, setStage] = useState<Stage>('idle');
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [focusHint,setFocusHint]=useState('');
  const [quality, setQuality] = useState<QualityMetrics | null>(null);
  const [hasResult, setHasResult] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage>('idle');
  const durationRef = useRef(durationSec * 1000);
  const nonceRef = useRef(nonce);
  const titleRef = useRef(title);
  const onRecordedRef = useRef(onRecorded);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef(0);
  const elapsedRef = useRef(0);
  const intervalRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const mountedRef = useRef(true);
  const samplesRef = useRef<QualityMetrics[]>([]);
  const lastSampleRef = useRef(0);
  const sampledFramesRef = useRef<ImageBitmap[]>([]);
  const lastFrameAtRef = useRef(0);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  durationRef.current = durationSec * 1000;
  nonceRef.current = nonce;
  titleRef.current = title;
  onRecordedRef.current = onRecorded;

  const updateStage = useCallback((next: Stage) => {
    stageRef.current = next;
    setStage(next);
  }, []);

  const stopCameraStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stopInterval = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const canFullscreen =
    typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const toggleFullscreen = useCallback(async () => {
    const shell = shellRef.current;
    if (!shell) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (shell.requestFullscreen) {
        await shell.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by the browser or unsupported on the device.
    }
  }, []);

  useEffect(() => {
    const handleChange = () => {
      setFullscreen(document.fullscreenElement === shellRef.current);
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  const drawOverlay = useCallback((ctx: CanvasRenderingContext2D) => {
    const width = CANVAS_WIDTH;
    const height = CANVAS_HEIGHT;
    const currentStage = stageRef.current;
    const recording = currentStage === 'recording';
    const progress = Math.min(1, elapsedRef.current / durationRef.current);
    const seconds = (elapsedRef.current / 1000).toFixed(1).padStart(4, '0');
    const total = (durationRef.current / 1000).toFixed(0);

    ctx.fillStyle = 'rgba(8, 14, 10, 0.62)';
    ctx.fillRect(0, 0, width, 82);
    ctx.fillStyle = 'rgba(8, 14, 10, 0.76)';
    ctx.fillRect(0, height - 124, width, 124);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f7f3e8';
    ctx.font = '700 24px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText('验货护照', 42, 51);
    ctx.fillStyle = 'rgba(247, 243, 232, 0.58)';
    ctx.font = '500 12px Consolas, monospace';
    ctx.fillText('EVIDENCE CAPTURE', 168, 50);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f7f3e8';
    ctx.font = '600 22px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(titleRef.current, width - 42, 51);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff8d5e';
    ctx.fillRect(42, height - 103, 4, 68);
    ctx.font = '600 14px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = '#ffb996';
    ctx.fillText('本次口令', 62, height - 84);
    ctx.font = '700 38px Consolas, "SFMono-Regular", monospace';
    ctx.fillStyle = '#fffdf5';
    ctx.fillText(nonceRef.current, 62, height - 40);

    ctx.textAlign = 'right';
    ctx.font = '600 16px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = recording ? '#ff8d5e' : '#c6d2ca';
    ctx.fillText(recording ? `● REC ${seconds}s / ${total}s` : currentStage === 'ready' ? 'READY' : 'PREVIEW', width - 42, height - 82);
    ctx.fillStyle = 'rgba(247, 243, 232, 0.65)';
    ctx.font = '500 14px Consolas, monospace';
    ctx.fillText(new Date().toLocaleString('zh-CN', { hour12: false }), width - 42, height - 44);

    if (recording) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(42, height - 20, width - 84, 4);
      ctx.fillStyle = '#ff8d5e';
      ctx.fillRect(42, height - 20, (width - 84) * progress, 4);
    }

    ctx.textAlign = 'left';
  }, []);

  const sampleQuality = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) return;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
      offscreenRef.current.width = 160;
      offscreenRef.current.height = 90;
    }
    const offscreen = offscreenRef.current;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
    const { data } = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
    const pixelCount = offscreen.width * offscreen.height;
    const gray = new Float32Array(pixelCount);
    let sum = 0;
    let overexposed = 0;
    let dark = 0;

    for (let index = 0; index < pixelCount; index += 1) {
      const offset = index * 4;
      const value = 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2];
      gray[index] = value;
      sum += value;
      if (value > 245) overexposed += 1;
      if (value < 15) dark += 1;
    }

    let gradient = 0;
    let gradientCount = 0;
    for (let y = 0; y < offscreen.height; y += 1) {
      for (let x = 0; x < offscreen.width; x += 1) {
        const index = y * offscreen.width + x;
        if (x > 0) {
          gradient += Math.abs(gray[index] - gray[index - 1]);
          gradientCount += 1;
        }
        if (y > 0) {
          gradient += Math.abs(gray[index] - gray[index - offscreen.width]);
          gradientCount += 1;
        }
      }
    }

    const sharpness=gradientCount>0?gradient/gradientCount:0;
    setFocusHint(sum/pixelCount<45?'光线偏暗，请补光':sharpness<4?'画面细节不足，请稳住手机、稍微拉远再对焦':'');
    if(stageRef.current!=='recording') return;
    samplesRef.current.push({
      brightness: sum / pixelCount,
      overexposed: overexposed / pixelCount,
      dark: dark / pixelCount,
      sharpness: gradientCount > 0 ? gradient / gradientCount : 0,
    });
  }, []);

  const drawLoop = useCallback(
    (time: number) => {
      if (!activeRef.current) {
        rafRef.current = null;
        return;
      }
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0b110e';
          ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            const scale = Math.max(CANVAS_WIDTH / video.videoWidth, CANVAS_HEIGHT / video.videoHeight);
            const drawWidth = video.videoWidth * scale;
            const drawHeight = video.videoHeight * scale;
            ctx.drawImage(
              video,
              (CANVAS_WIDTH - drawWidth) / 2,
              (CANVAS_HEIGHT - drawHeight) / 2,
              drawWidth,
              drawHeight,
            );
          }
          drawOverlay(ctx);
        }
      }
      if ((stageRef.current === 'recording'||stageRef.current==='ready') && time - lastSampleRef.current > 260) {
        lastSampleRef.current = time;
        sampleQuality();
      }
      if (stageRef.current === 'recording' && time - lastFrameAtRef.current > 720) {
        lastFrameAtRef.current = time;
        const canvas = canvasRef.current;
        if (canvas && sampledFramesRef.current.length < 9) {
          // Copy the frame off the compositor. Encoding JPEGs during
          // recording can starve MediaRecorder on slower machines.
          createImageBitmap(canvas)
            .then((bitmap) => {
              if (sampledFramesRef.current.length < 9) {
                sampledFramesRef.current.push(bitmap);
              } else {
                bitmap.close();
              }
            })
            .catch(() => undefined);
        }
      }
      rafRef.current = requestAnimationFrame(drawLoop);
    },
    [drawOverlay, sampleQuality],
  );

  const startCamera = useCallback(async () => {
    setError('');
    setQuality(null);
    setHasResult(false);
    updateStage('starting');
    stopCameraStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('当前浏览器不支持摄像头。请使用最新版 Chrome / Edge，并在 localhost 或 HTTPS 下访问。');
      updateStage('error');
      return;
    }
    try {
      let stream: MediaStream | null = null;
      let lastError: unknown = null;
      // Browsers can take a moment to release a camera after the previous
      // step finishes. Retry transient device-busy errors before giving up.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30 },
            },
            audio: false,
          });
          break;
        } catch (caught) {
          lastError = caught;
          const name = caught instanceof DOMException ? caught.name : '';
          if (name === 'NotAllowedError' || name === 'NotFoundError' || attempt === 2) break;
          await new Promise((resolve) => window.setTimeout(resolve, 350));
        }
      }
      if (!stream) throw lastError ?? new Error('无法开启摄像头');
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('摄像头预览初始化失败');
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      activeRef.current = true;
      updateStage('ready');
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(drawLoop);
      }
    } catch (caught) {
      stopCameraStream();
      activeRef.current = false;
      setError(cameraErrorMessage(caught));
      updateStage('error');
    }
  }, [drawLoop, stopCameraStream, updateStage]);

  const stopRecording = useCallback(() => {
    stopInterval();
    const recorder = recorderRef.current;
    if (recorder && recorder.state === 'recording') {
      updateStage('finishing');
      recorder.stop();
    }
  }, [stopInterval, updateStage]);

  const startRecording = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (stageRef.current !== 'ready') return;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setError('当前浏览器不支持画布录制，请更换 Chrome / Edge。');
      updateStage('error');
      return;
    }
    const mimeType = buildCandidates()[0] ?? '';
    let recorder: MediaRecorder;
    try {
      const captureStream = canvas.captureStream(30);
      recorder = new MediaRecorder(
        captureStream,
        mimeType
          ? { mimeType, videoBitsPerSecond: 2_500_000 }
          : { videoBitsPerSecond: 2_500_000 },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '无法开始录制');
      updateStage('error');
      return;
    }

    chunksRef.current = [];
    samplesRef.current = [];
    sampledFramesRef.current.forEach((bitmap) => bitmap.close());
    sampledFramesRef.current = [];
    lastSampleRef.current = 0;
    lastFrameAtRef.current = 0;
    recordStartRef.current = performance.now();
    elapsedRef.current = 0;
    setElapsed(0);
    setQuality(null);
    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      stopInterval();
      const durationMs = performance.now() - recordStartRef.current;
      const type = recorder.mimeType || mimeType || 'video/webm';
      const clip = new Blob(chunksRef.current, { type });
      const metrics = averageQuality(samplesRef.current);
      const captureStream = recorder.stream;
      captureStream.getTracks().forEach((track) => track.stop());
      const posterDataUrl = canvas.toDataURL('image/jpeg', 0.86);
      const poster = await dataUrlToBlob(posterDataUrl);
      const contactSheet = await buildContactSheet(sampledFramesRef.current, posterDataUrl);
      sampledFramesRef.current.forEach((bitmap) => bitmap.close());
      sampledFramesRef.current = [];
      if (!mountedRef.current) return;
      setQuality(metrics);
      updateStage('uploading');
      try {
        await onRecordedRef.current({
          clip,
          poster,
          contactSheet,
          durationMs,
          quality: metrics,
        });
        // The clip is safely uploaded. Release the camera before the parent
        // swaps this recorder for a preview or the next step.
        stopCameraStream();
        activeRef.current = false;
        if (mountedRef.current) {
          setHasResult(true);
          updateStage('ready');
        }
      } catch (caught) {
        stopCameraStream();
        activeRef.current = false;
        if (mountedRef.current) {
          setError(caught instanceof Error ? caught.message : '保存失败，请重试');
          updateStage('error');
        }
      }
    };

    recorder.start(250);
    updateStage('recording');
    intervalRef.current = window.setInterval(() => {
      const current = performance.now() - recordStartRef.current;
      elapsedRef.current = current;
      setElapsed(current);
      if (current >= durationRef.current) {
        stopRecording();
      }
    }, 100);
  }, [stopCameraStream, stopInterval, stopRecording, updateStage]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeRef.current = false;
      stopInterval();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const recorder = recorderRef.current;
      if (recorder && recorder.state === 'recording') {
        recorder.onstop = null;
        recorder.stop();
      }
      recorderRef.current = null;
      sampledFramesRef.current.forEach((bitmap) => bitmap.close());
      sampledFramesRef.current = [];
      stopCameraStream();
    };
  }, [stopCameraStream, stopInterval]);

  const seconds = Math.min(durationSec, Math.floor(elapsed / 1000));
  const recordingIntent = stage === 'recording' || stage === 'finishing';
  const progress = Math.max(0, Math.min(100, (elapsed / (durationSec * 1000)) * 100));

  return (
    <div ref={shellRef} className={`recorder recorder-${stage}`}>
      <div className="recorder-stage">
        {focusHint && (stage==='ready'||stage==='recording') && <span role="status" style={{position:'absolute',top:'22%',left:'5%',maxWidth:'90%',zIndex:5,background:'#271b07df',padding:'6px 10px',borderRadius:8,color:'#ffdf94',fontSize:13,pointerEvents:'none'}}>{focusHint}</span>}
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="recorder-canvas"
          aria-label={`${title} 摄像头画面`}
        />
        <video ref={videoRef} className="recorder-source" muted playsInline aria-hidden="true" />

        {(stage === 'idle' || stage === 'error') && (
          <div className="recorder-cover">
            {stage === 'error' ? (
              <>
                <span className="recorder-cover-icon recorder-cover-icon-error">
                  <AlertTriangle size={26} />
                </span>
                <strong>摄像头暂时不可用</strong>
                <p>{error}</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
                  <RefreshCw size={15} />
                  重新开启摄像头
                </button>
              </>
            ) : (
              <>
                <span className="recorder-cover-icon">
                  <Camera size={28} />
                </span>
                <strong>开启摄像头，开始取证</strong>
                <p>请避开人脸、住址和证件；系统口令会写入每段视频。</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
                  <Video size={15} />
                  开启摄像头
                </button>
              </>
            )}
          </div>
        )}

        {stage === 'starting' && (
          <div className="recorder-cover recorder-cover-quiet">
            <LoaderCircle className="spin" size={28} />
            <strong>正在请求摄像头…</strong>
            <p>首次使用需要在浏览器地址栏允许摄像头。</p>
          </div>
        )}

        {(stage === 'finishing' || stage === 'uploading') && (
          <div className="recorder-cover recorder-cover-quiet">
            <LoaderCircle className="spin" size={28} />
            <strong>{stage === 'uploading' ? '正在保存证据…' : '正在收尾…'}</strong>
            <p>请不要关闭页面。</p>
          </div>
        )}
      </div>

      <div className="recorder-controls">
        {stage === 'ready' && (
          <>
            <button type="button" className="btn btn-primary" onClick={startRecording}>
              <Play size={17} fill="currentColor" />
              {hasResult ? '重录这一段' : manualStop ? '开始连续录制' : `开始录制 ${durationSec} 秒`}
            </button>
            <span className="recorder-control-note">
              {hasResult ? '已保存。可以继续，或重录覆盖。' : manualStop ? `拍完可手动结束，最长 ${durationSec} 秒。` : '录满自动停止，无需手动结束。'}
            </span>
          </>
        )}
        {stage === 'recording' && (
          <>
            <div className="recorder-progress" aria-hidden="true">
              <span style={{ width: `${progress}%` }} />
            </div>
            <span className="recorder-control-note recorder-rec-note">
              <span className="rec-dot" />
              录制中 {seconds}/{durationSec} 秒
              {durationSec-seconds<=15 && manualStop && ` · 剩余 ${durationSec-seconds} 秒`}
            </span>
          </>
        )}
        {manualStop && stage==='recording' && <button type="button" className="btn btn-secondary" disabled={elapsed<3000} onClick={stopRecording}>结束录制</button>}
        {stage === 'idle' && <span className="recorder-control-note">等待开启摄像头</span>}
        {stage === 'error' && <span className="recorder-control-note recorder-error-note">{error}</span>}
        {stage === 'uploading' && <span className="recorder-control-note">上传并校验中…</span>}
        {canFullscreen && (stage === 'ready' || stage === 'recording') && (
          <button
            type="button"
            className="recorder-fs-icon"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? '退出全屏拍摄' : '全屏拍摄'}
            title={fullscreen ? '退出全屏' : '全屏拍摄'}
          >
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        )}
      </div>

      {(quality || hint) && (
        <div className="recorder-foot">
          {quality && (
            <span className={qualitySummary(quality).startsWith('画质提示') ? 'quality-warn' : 'quality-ok'}>
              {qualitySummary(quality).startsWith('画质提示') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
              {qualitySummary(quality)}
            </span>
          )}
          {hint && <span className="recorder-hint">{hint}</span>}
        </div>
      )}
      {recordingIntent && <p className="sr-only">正在录制</p>}
    </div>
  );
}
