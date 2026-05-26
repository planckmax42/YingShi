import React, { useCallback, useEffect, useRef, useState } from "react";
import { EZUIKitPlayer } from "ezuikit-js";
import { isMobile } from "./utils";
import "./index.css";

type HelmetDetectionSummary = {
  code: string;
  msg: string;
  hasViolation: boolean;
  targetCount: number;
};

type UploadedFrame = {
  frameId: string;
  cameraId: string;
  objectKey: string;
  objectUri: string;
};

type FrameCaptureLog = {
  id: number;
  time: string;
  message: string;
  detail?: unknown;
};

const CAMERA_ID = "SITE_02_HQ";
const FRAME_SIGNATURE_WIDTH = 32;
const FRAME_SIGNATURE_HEIGHT = 18;
const FRAME_CHANGE_THRESHOLD = 8;
const FORCE_SAMPLE_INTERVAL_MS = 10_000;
const FRAME_VALIDATION_WIDTH = 32;
const FRAME_VALIDATION_HEIGHT = 18;
const MIN_FRAME_AVERAGE_LUMA = 1;
const MIN_FRAME_LUMA_VARIANCE = 0;
const defaultEzopenAccessToken =
  ((import.meta as any).env?.VITE_EZOPEN_ACCESS_TOKEN as string | undefined) ||
  "";
const apiBaseUrl =
  ((import.meta as any).env?.VITE_API_BASE_URL as string | undefined)?.replace(
    /\/+$/,
    "",
  ) || "";
const frameCaptureLogListeners = new Set<(log: FrameCaptureLog) => void>();
let frameCaptureLogId = 0;

const emitFrameCaptureLog = (message: string, detail?: unknown) => {
  const log = {
    id: ++frameCaptureLogId,
    time: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    message,
    detail,
  };

  console.warn(`[frame-capture] ${message}`, detail ?? "");
  frameCaptureLogListeners.forEach((listener) => listener(log));
};

const formatFrameCaptureLogDetail = (detail: unknown) => {
  if (detail === undefined) {
    return "";
  }

  if (typeof detail === "string") {
    return detail;
  }

  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
};

const loadImageFromBlob = (imageBlob: Blob) => {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(imageBlob);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("抽帧图片读取失败"));
    };
    image.src = objectUrl;
  });
};

const canvasToJpegBlob = (canvas: HTMLCanvasElement) => {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        reject(new Error("抽帧图片编码失败"));
      },
      "image/jpeg",
      0.85,
    );
  });
};

const base64ToBlob = (base64Image: string) => {
  const trimmedImage = base64Image.trim();
  const dataUrlMatch = trimmedImage.match(/^data:([^;]+);base64,(.*)$/);
  const mimeType = dataUrlMatch?.[1] || "image/jpeg";
  const rawBase64 = dataUrlMatch ? dataUrlMatch[2] : trimmedImage;
  const byteString = window.atob(rawBase64);
  const bytes = new Uint8Array(byteString.length);

  for (let index = 0; index < byteString.length; index += 1) {
    bytes[index] = byteString.charCodeAt(index);
  }

  return new Blob([bytes], { type: mimeType });
};

const extractCapturePictureBase64 = (payload: unknown) => {
  if (!payload || typeof payload !== "object") {
    return "";
  }

  const captureInfo = payload as {
    base64?: unknown;
    data?: { base64?: unknown };
  };
  const base64 = captureInfo.data?.base64 ?? captureInfo.base64;
  return typeof base64 === "string" ? base64 : "";
};

const capturePlayerFrameBlobFromSdk = (ezPlayer: any) => {
  return new Promise<Blob>((resolve, reject) => {
    if (typeof ezPlayer.capturePicture !== "function") {
      reject(new Error("当前播放器不支持 SDK 截图"));
      return;
    }

    const timeoutId = window.setTimeout(() => {
      reject(new Error("SDK 截图超时"));
    }, 5000);

    try {
      ezPlayer.capturePicture(
        "default",
        (payload: unknown) => {
          window.clearTimeout(timeoutId);
          emitFrameCaptureLog("sdk capturePicture callback", payload);

          try {
            const base64Image = extractCapturePictureBase64(payload);
            if (!base64Image) {
              reject(new Error("SDK 截图未返回 base64 图片"));
              return;
            }
            resolve(base64ToBlob(base64Image));
          } catch (error) {
            reject(
              error instanceof Error ? error : new Error("SDK 截图解析失败"),
            );
          }
        },
        false,
      );
    } catch (error) {
      window.clearTimeout(timeoutId);
      reject(error instanceof Error ? error : new Error("SDK 截图失败"));
    }
  });
};

const createFrameSignature = async (imageBlob: Blob) => {
  const image = await loadImageFromBlob(imageBlob);
  return new Promise<Uint8ClampedArray>((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = FRAME_SIGNATURE_WIDTH;
    canvas.height = FRAME_SIGNATURE_HEIGHT;

    const context = canvas.getContext("2d");
    if (!context) {
      reject(new Error("无法创建抽帧分析画布"));
      return;
    }

    context.drawImage(
      image,
      0,
      0,
      FRAME_SIGNATURE_WIDTH,
      FRAME_SIGNATURE_HEIGHT,
    );
    const pixels = context.getImageData(
      0,
      0,
      FRAME_SIGNATURE_WIDTH,
      FRAME_SIGNATURE_HEIGHT,
    ).data;
    const signature = new Uint8ClampedArray(
      FRAME_SIGNATURE_WIDTH * FRAME_SIGNATURE_HEIGHT,
    );

    for (
      let sourceIndex = 0, targetIndex = 0;
      sourceIndex < pixels.length;
      sourceIndex += 4, targetIndex += 1
    ) {
      signature[targetIndex] = Math.round(
        (pixels[sourceIndex] +
          pixels[sourceIndex + 1] +
          pixels[sourceIndex + 2]) /
          3,
      );
    }

    resolve(signature);
  });
};

const averagePixelDiff = (
  current: Uint8ClampedArray,
  previous: Uint8ClampedArray | null,
) => {
  if (!previous || previous.length !== current.length) {
    return Number.POSITIVE_INFINITY;
  }

  let total = 0;
  for (let index = 0; index < current.length; index += 1) {
    total += Math.abs(current[index] - previous[index]);
  }
  return total / current.length;
};

const getElementArea = (element: HTMLCanvasElement | HTMLVideoElement) => {
  if (element instanceof HTMLCanvasElement) {
    return element.width * element.height;
  }
  return element.videoWidth * element.videoHeight;
};

const getElementSize = (element: HTMLCanvasElement | HTMLVideoElement) => {
  if (element instanceof HTMLCanvasElement) {
    return { width: element.width, height: element.height };
  }
  return { width: element.videoWidth, height: element.videoHeight };
};

const describeFrameSource = (
  element: HTMLCanvasElement | HTMLVideoElement,
  index: number,
) => {
  const rect = element.getBoundingClientRect();
  const { width, height } = getElementSize(element);
  return {
    index,
    tag: element.tagName.toLowerCase(),
    cssWidth: Math.round(rect.width),
    cssHeight: Math.round(rect.height),
    sourceWidth: width,
    sourceHeight: height,
    area: getElementArea(element),
    className: element.className,
  };
};

const getFrameStats = (
  source: HTMLCanvasElement | HTMLVideoElement,
  width: number,
  height: number,
) => {
  const canvas = document.createElement("canvas");
  canvas.width = FRAME_VALIDATION_WIDTH;
  canvas.height = FRAME_VALIDATION_HEIGHT;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("无法创建抽帧校验画布");
  }

  context.drawImage(
    source,
    0,
    0,
    width,
    height,
    0,
    0,
    FRAME_VALIDATION_WIDTH,
    FRAME_VALIDATION_HEIGHT,
  );

  const pixels = context.getImageData(
    0,
    0,
    FRAME_VALIDATION_WIDTH,
    FRAME_VALIDATION_HEIGHT,
  ).data;

  let lumaTotal = 0;
  let lumaSquaredTotal = 0;
  const pixelCount = pixels.length / 4;

  for (let index = 0; index < pixels.length; index += 4) {
    const luma =
      0.299 * pixels[index] +
      0.587 * pixels[index + 1] +
      0.114 * pixels[index + 2];
    lumaTotal += luma;
    lumaSquaredTotal += luma * luma;
  }

  const averageLuma = lumaTotal / pixelCount;
  const variance = lumaSquaredTotal / pixelCount - averageLuma * averageLuma;
  return { averageLuma, variance };
};

const captureVisiblePlayerFrameBlob = async () => {
  const sources = Array.from(
    document.querySelectorAll<HTMLCanvasElement | HTMLVideoElement>(
      "#player-container canvas, #player-container video",
    ),
  )
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getElementArea(element) > 0;
    })
    .sort((left, right) => getElementArea(right) - getElementArea(left));

  if (sources.length === 0) {
    emitFrameCaptureLog("no canvas/video source found in #player-container");
    throw new Error("未找到可抽帧的视频画面");
  }

  emitFrameCaptureLog(
    "candidate sources",
    sources.map((source, index) => describeFrameSource(source, index)),
  );

  for (const [index, source] of sources.entries()) {
    const { width, height } = getElementSize(source);
    const stats = getFrameStats(source, width, height);
    emitFrameCaptureLog("source stats", {
      ...describeFrameSource(source, index),
      averageLuma: Number(stats.averageLuma.toFixed(2)),
      variance: Number(stats.variance.toFixed(2)),
    });
    if (
      stats.averageLuma < MIN_FRAME_AVERAGE_LUMA ||
      stats.variance < MIN_FRAME_LUMA_VARIANCE
    ) {
      continue;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("无法创建抽帧画布");
    }

    context.drawImage(source, 0, 0, width, height);
    return canvasToJpegBlob(canvas);
  }

  throw new Error("当前视频帧为空，已跳过本次抽帧");
};

const validateFrameBlob = async (imageBlob: Blob) => {
  const image = await loadImageFromBlob(imageBlob);

  const canvas = document.createElement("canvas");
  canvas.width = FRAME_VALIDATION_WIDTH;
  canvas.height = FRAME_VALIDATION_HEIGHT;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("无法创建抽帧校验画布");
  }

  context.drawImage(image, 0, 0, FRAME_VALIDATION_WIDTH, FRAME_VALIDATION_HEIGHT);
  const pixels = context.getImageData(
    0,
    0,
    FRAME_VALIDATION_WIDTH,
    FRAME_VALIDATION_HEIGHT,
  ).data;
  let lumaTotal = 0;
  let lumaSquaredTotal = 0;
  const pixelCount = pixels.length / 4;
  for (let index = 0; index < pixels.length; index += 4) {
    const luma =
      0.299 * pixels[index] +
      0.587 * pixels[index + 1] +
      0.114 * pixels[index + 2];
    lumaTotal += luma;
    lumaSquaredTotal += luma * luma;
  }
  const averageLuma = lumaTotal / pixelCount;
  const variance = lumaSquaredTotal / pixelCount - averageLuma * averageLuma;
  emitFrameCaptureLog("encoded blob stats", {
    averageLuma: Number(averageLuma.toFixed(2)),
    variance: Number(variance.toFixed(2)),
    size: imageBlob.size,
  });
  if (averageLuma < MIN_FRAME_AVERAGE_LUMA || variance < MIN_FRAME_LUMA_VARIANCE) {
    throw new Error("当前视频帧为空，已跳过本次抽帧");
  }
  return imageBlob;
};

const uploadFrameObject = async (imageBlob: Blob, capturedAt: string) => {
  const formData = new FormData();
  formData.append("cameraId", CAMERA_ID);
  formData.append("capturedAt", capturedAt);
  formData.append("image", imageBlob, "frame.jpg");

  const uploadUrl = `${apiBaseUrl}/api/frames/upload`;
  emitFrameCaptureLog("frame upload request", {
    url: uploadUrl,
    size: imageBlob.size,
    type: imageBlob.type,
  });

  let response: Response;
  try {
    response = await fetch(uploadUrl, {
      method: "POST",
      body: formData,
    });
  } catch (error) {
    emitFrameCaptureLog(
      "frame upload network error",
      error instanceof Error ? error.message : String(error),
    );
    throw error;
  }

  const result = await response.json().catch(() => ({
    message: `抽帧图片上传失败，HTTP ${response.status}`,
  }));

  if (!response.ok) {
    emitFrameCaptureLog("frame upload failed", {
      status: response.status,
      result,
    });
    throw new Error(result.message || "抽帧图片上传失败");
  }

  emitFrameCaptureLog("frame upload result", result);
  return result as UploadedFrame;
};

const Player = () => {
  const [activeView, setActiveView] = useState<"home" | "settings">("home");
  const [detecting, setDetecting] = useState(false);
  const [frameDetectionEnabled, setFrameDetectionEnabled] = useState(false);
  const [detectionSummary, setDetectionSummary] =
    useState<HelmetDetectionSummary | null>(null);
  const [frameCaptureLogs, setFrameCaptureLogs] = useState<FrameCaptureLog[]>(
    [],
  );
  const player = useRef<any>(null);
  const frameDetectionTimerRef = useRef<number | null>(null);
  const detectionInFlightRef = useRef(false);
  const firstFrameDisplayedRef = useRef(false);
  const lastFrameSignatureRef = useRef<Uint8ClampedArray | null>(null);
  const lastFrameSubmittedAtRef = useRef(0);
  const urlRef = useRef<HTMLInputElement>(null);
  const accessTokenRef = useRef<HTMLInputElement>(null);
  const staticPathRef = useRef<HTMLInputElement>(null);
  const domainRef = useRef<HTMLInputElement>(null);
  const languageRef = useRef<HTMLSelectElement>(null);
  const templateRef = useRef<HTMLSelectElement>(null);

  const initPlayer = useCallback(() => {
    const container = document.getElementById("player-container");

    if (container) {
      let width = container.clientWidth || 600;
      let height = container.clientHeight || 400;

      const url = urlRef.current?.value.trim();
      const accessToken = accessTokenRef.current?.value.trim();
      const staticPath = staticPathRef.current?.value.trim() || undefined;
      const domain = domainRef.current?.value.trim() || "https://open.ys7.com";
      const language = languageRef.current?.value.trim();
      const template = templateRef.current?.value.trim();

      if (!url || !accessToken) {
        console.warn("url or accessToken is empty!");
        setDetectionSummary({
          code: "LOCAL_ERROR",
          msg: "请先在配置管理里填写视频播放 accessToken",
          hasViolation: false,
          targetCount: 0,
        });
        return;
      }

      if (isMobile()) {
        width = document.documentElement.clientWidth;
        height = (width * 9) / 16;
      }

      if (player.current) {
        player.current.destroy();
        player.current = null;
      }

      firstFrameDisplayedRef.current = false;
      lastFrameSignatureRef.current = null;
      lastFrameSubmittedAtRef.current = 0;

      player.current = new EZUIKitPlayer({
        id: "player-container",
        url,
        accessToken,
        width,
        height,
        template,
        staticPath, // 如果想使用本地静态资源，请复制根目录下ezuikit_static 到当前目录下， 然后设置该值
        // quality: 1, //
        language, // zh | en
        // isCloudRecord: true, // 如果是云录制的播放 需要这个值，是必须的, 8.2.0 开始 默认支持
        scaleMode: 1, // 默认 0 完全填充窗口，会有拉伸 1: 等比适配 2: 等比完全填充窗口, 超出隐藏 @sine 8.2.0
        env: {
          // https://open.ys7.com/help/1772?h=domain
          // domain默认是 https://open.ys7.com, 如果是私有化部署或海外的环境，请配置对应的domain
          // The default domain is https://open.ys7.com If it is a private deployment or overseas (outside of China) environment, please configure the corresponding domain
          domain, // "https://open.ys7.com"
        },
        plugin: ["talk"], // 加载插件，talk-对讲
        // 日志打印设置
        loggerOptions: {
          // player.setLoggerOptions(options)
          level: "INFO", // INFO LOG  WARN  ERROR
          name: "ezuikit",
          showTime: true,
        },
        // 视频流的信息回调类型
        /**
         * 打开流信息回调，监听 streamInfoCB 事件
         * 0 : 每次都回调
         * 1 : 只回调一次
         * 注意：会影响性能
         * 默认值 1
         */
        streamInfoCBType: 1,
        // v8.1.10
        // 自定义清晰度 默认 null, 如果有值 sdk 内部不在进行获取, null 默认使用接口获取的清晰度列表, videoLevelList.length === 0 不展示清晰度控件 sdk 内部不在进行获取, videoLevelList.length > 0 展示控件 sdk 内部不在进行获取
        // videoLevelList: [
        //   { level: 1, name: "标清", streamTypeIn: 2 }, // 需要保证支持子码流 (streamTypeIn=2)
        //   { level: 2, name: "高清", streamTypeIn: 1 },
        // ],
        // videoLevelList: [
        //   { level: -1, name: "标清", streamTypeIn: 2 }, // 8.1.17 开始 当 level 的值小于 0时， 不在向设备发送指令，仅根据 streamTypeIn 切换码流 （请保证 streamTypeIn 对应的码流存在）
        //   { level: -2, name: "高清", streamTypeIn: 1 }, // 8.1.17 开始 当 level 的值小于 0时， 不在向设备发送指令，仅根据 streamTypeIn 切换码流 （请保证 streamTypeIn 对应的码流存在）
        // ]
      });

      (window as any).player = player.current;

      player.current.eventEmitter.on(
        EZUIKitPlayer.EVENTS.videoInfo,
        (info: any) => {
          console.log("videoinfo", info);
        },
      );

      player.current.eventEmitter.on(
        EZUIKitPlayer.EVENTS.audioInfo,
        (info: any) => {
          console.log("audioInfo", info);
        },
      );

      // 首帧渲染成功
      // first frame display
      player.current.eventEmitter.on(
        EZUIKitPlayer.EVENTS.firstFrameDisplay,
        () => {
          firstFrameDisplayedRef.current = true;
          console.log("firstFrameDisplay ");
        },
      );
      player.current.eventEmitter.on(
        EZUIKitPlayer.EVENTS.streamInfoCB,
        (info: any) => {
          console.log("streamInfoCB ", info);
        },
      );
    }
  }, []);

  /** 播放 */
  const handlePlay = useCallback(() => {
    if (player.current) {
      player.current.play();
    }
  }, []);

  /** 停止 */
  const handleStop = useCallback(() => {
    if (player.current) {
      player.current.stop();
    }
  }, []);

  /** 开启声音， 默认 0.8, 暂时不可调节， 如要调节请调节系统音量 */
  const handleOpenSound = useCallback(() => {
    if (player.current) {
      player.current.openSound();
    }
  }, []);

  const handleCloseSound = useCallback(() => {
    if (player.current) {
      player.current.closeSound();
    }
  }, []);

  /** 开始录制， 录制需要在播放状态下才可以 */
  const handleStartSave = useCallback(() => {
    if (player.current) {
      player.current.startSave();
    }
  }, []);

  const handleStopSave = useCallback(() => {
    if (player.current) {
      player.current.stopSave();
    }
  }, []);

  /** 抓图/截图 */
  const handleCapturePicture = useCallback(() => {
    if (player.current) {
      player.current.capturePicture();
    }
  }, []);

  /** 全屏 */
  const handleFullscreen = useCallback(() => {
    if (player.current) {
      player.current.fullScreen();
    }
  }, []);

  /** 获取OSD时间 */
  const handleGetOSDTime = useCallback(() => {
    if (player.current) {
      player.current.getOSDTime();
    }
  }, []);

  /**
   * 开始对讲 （仅直播live）
   */
  const handleStartTalk = useCallback(() => {
    if (player.current) {
      player.current.startTalk();
    }
  }, []);

  /**
   * 开始对讲 （仅直播live）
   */
  const handleStopTalk = useCallback(() => {
    if (player.current) {
      player.current.stopTalk();
    }
  }, []);

  const captureFrameBlob = useCallback(async () => {
    if (!player.current) {
      throw new Error("播放器未初始化");
    }
    if (!firstFrameDisplayedRef.current) {
      throw new Error("视频首帧尚未渲染，请等画面出现后再抽帧检测");
    }

    try {
      emitFrameCaptureLog("try sdk capturePicture");
      return validateFrameBlob(
        await capturePlayerFrameBlobFromSdk(player.current),
      );
    } catch (error) {
      emitFrameCaptureLog(
        "sdk capturePicture failed, fallback to DOM canvas",
        error instanceof Error ? error.message : String(error),
      );
      return validateFrameBlob(await captureVisiblePlayerFrameBlob());
    }
  }, []);

  const detectCurrentFrame = useCallback(async () => {
    if (detectionInFlightRef.current) {
      return;
    }

    detectionInFlightRef.current = true;
    setDetecting(true);

    try {
      const imageBlob = await captureFrameBlob();
      const signature = await createFrameSignature(imageBlob);
      const diff = averagePixelDiff(signature, lastFrameSignatureRef.current);
      const now = Date.now();
      const shouldForceSample =
        now - lastFrameSubmittedAtRef.current >= FORCE_SAMPLE_INTERVAL_MS;

      lastFrameSignatureRef.current = signature;

      if (diff < FRAME_CHANGE_THRESHOLD && !shouldForceSample) {
        return;
      }

      lastFrameSubmittedAtRef.current = now;
      const accessToken = accessTokenRef.current?.value.trim();
      const capturedAt = new Date().toISOString();
      const uploadedFrame = await uploadFrameObject(imageBlob, capturedAt);
      const response = await fetch(`${apiBaseUrl}/api/frames`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          frameId: uploadedFrame.frameId,
          cameraId: CAMERA_ID,
          objectKey: uploadedFrame.objectKey,
          objectUri: uploadedFrame.objectUri,
          capturedAt,
          reason:
            diff < FRAME_CHANGE_THRESHOLD && shouldForceSample
              ? "force_sample"
              : "motion_changed",
          accessToken: accessToken || undefined,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "抽帧任务提交失败");
      }

      emitFrameCaptureLog("frame submit result", result);
      setDetectionSummary({
        code: "QUEUED",
        msg: `抽帧已入队 ${result.frameId}`,
        hasViolation: false,
        targetCount: 0,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "抽帧任务提交失败";
      setDetectionSummary({
        code: "LOCAL_ERROR",
        msg: message,
        hasViolation: false,
        targetCount: 0,
      });
    } finally {
      detectionInFlightRef.current = false;
      setDetecting(false);
    }
  }, [captureFrameBlob]);

  const stopFrameDetection = useCallback(() => {
    if (frameDetectionTimerRef.current !== null) {
      window.clearInterval(frameDetectionTimerRef.current);
      frameDetectionTimerRef.current = null;
    }
    lastFrameSignatureRef.current = null;
    lastFrameSubmittedAtRef.current = 0;
    setFrameDetectionEnabled(false);
  }, []);

  const handleDestroy = useCallback(() => {
    stopFrameDetection();
    if (player.current) {
      player.current.destroy();
      player.current = null;
    }
  }, [stopFrameDetection]);

  const startFrameDetection = useCallback(() => {
    if (!player.current || frameDetectionTimerRef.current !== null) {
      if (!player.current) {
        setDetectionSummary({
          code: "LOCAL_ERROR",
          msg: "请先初始化并播放视频",
          hasViolation: false,
          targetCount: 0,
        });
      }
      return;
    }

    setFrameDetectionEnabled(true);
    void detectCurrentFrame();
    frameDetectionTimerRef.current = window.setInterval(() => {
      void detectCurrentFrame();
    }, 1000);
  }, [detectCurrentFrame]);

  const handleToggleFrameDetection = useCallback(() => {
    if (frameDetectionEnabled) {
      stopFrameDetection();
      return;
    }

    startFrameDetection();
  }, [frameDetectionEnabled, startFrameDetection, stopFrameDetection]);

  useEffect(() => {
    const handleFrameCaptureLog = (log: FrameCaptureLog) => {
      setFrameCaptureLogs((currentLogs) => [log, ...currentLogs].slice(0, 30));
    };

    frameCaptureLogListeners.add(handleFrameCaptureLog);

    return () => {
      frameCaptureLogListeners.delete(handleFrameCaptureLog);
      if (frameDetectionTimerRef.current !== null) {
        window.clearInterval(frameDetectionTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="player-page">
      <div className="app-shell">
        <aside className="sidebar" aria-label="Primary navigation">
          <div className="brand">
            <div className="brand-mark">AI</div>
            <div>
              <strong>安全智控平台</strong>
              <span>AI Monitoring v2.0</span>
            </div>
          </div>

          <nav className="sidebar-nav">
            <button
              className={`nav-item ${activeView === "home" ? "active" : ""}`}
              type="button"
              aria-current={activeView === "home" ? "page" : undefined}
              onClick={() => setActiveView("home")}
            >
              <span className="nav-icon">01</span>
              <span>实时监测</span>
            </button>
            <button
              className={`nav-item ${
                activeView === "settings" ? "active" : ""
              }`}
              type="button"
              aria-current={activeView === "settings" ? "page" : undefined}
              onClick={() => setActiveView("settings")}
            >
              <span className="nav-icon">02</span>
              <span>配置管理</span>
            </button>
          </nav>

          <div className="sidebar-footer">
            <span className="state-dot"></span>
            <span className="section-label">服务状态</span>
            <strong>运行正常 · 延时 42ms</strong>
          </div>
        </aside>

        <main className="content-area">
          <header className="topbar">
            <div className="topbar-title">
              <h1>
                {activeView === "home"
                  ? "工地安全帽检测控制台"
                  : "视频源配置管理"}
              </h1>
              <span>
                {activeView === "home"
                  ? "当前区域: A-2 核心施工作业面"
                  : "配置视频流地址、鉴权信息和播放模板"}
              </span>
            </div>
            <div className="topbar-actions">
              <button className="tool-button secondary" type="button">
                查看系统日志
              </button>
              <span className="version-tag">v1.4.2 STABLE</span>
            </div>
          </header>

          <div className="view-stack">
            <section
              className={`view-panel ${activeView === "home" ? "active" : ""}`}
              aria-hidden={activeView !== "home"}
            >
              <div className="monitor-workstation">
                <section
                  className="monitor-main"
                  aria-label="Real time monitor"
                >
                  <div className="monitor-header">
                    <div>
                      <span className="section-label">实时识别监控</span>
                      <strong>SITE_02_HQ · 2号作业区视频流</strong>
                    </div>
                    <div className="monitor-meta">
                      <span className="live-dot"></span>
                      <strong>LIVE</strong>
                      <span>1920x1080 @ 30fps</span>
                    </div>
                  </div>

                  <div className="player-shell">
                    <div id="player-container"></div>
                  </div>

                  <div className="monitor-toolbar" aria-label="Player controls">
                    <div className="tool-group">
                      <button
                        className="tool-button primary"
                        type="button"
                        onClick={initPlayer}
                      >
                        初始化
                      </button>
                      <button
                        className="tool-button danger"
                        type="button"
                        onClick={handleDestroy}
                      >
                        销毁
                      </button>
                    </div>
                    <div className="tool-group">
                      <button
                        className="tool-button icon"
                        type="button"
                        onClick={handlePlay}
                      >
                        Play
                      </button>
                      <button
                        className="tool-button icon"
                        type="button"
                        onClick={handleStop}
                      >
                        Stop
                      </button>
                      <button
                        className="tool-button icon"
                        type="button"
                        onClick={handleCloseSound}
                      >
                        Mute
                      </button>
                    </div>
                    <div className="tool-group">
                      <button
                        className="tool-button secondary"
                        type="button"
                        onClick={handleOpenSound}
                      >
                        开启声音
                      </button>
                      <button
                        className="tool-button secondary"
                        type="button"
                        onClick={handleCapturePicture}
                      >
                        抓拍
                      </button>
                      <button
                        className="tool-button secondary"
                        type="button"
                        onClick={handleStartSave}
                      >
                        录制
                      </button>
                      <button
                        className="tool-button secondary"
                        type="button"
                        onClick={handleStopSave}
                      >
                        停止录制
                      </button>
                      <button
                        className={`tool-button ${
                          frameDetectionEnabled ? "warning" : "primary"
                        }`}
                        type="button"
                        onClick={handleToggleFrameDetection}
                      >
                        {frameDetectionEnabled ? "停止抽帧" : "1秒抽帧检测"}
                      </button>
                      <button
                        className="tool-button warning"
                        type="button"
                        onClick={handleStartTalk}
                      >
                        喊话
                      </button>
                    </div>
                    <div className="tool-group">
                      <select className="stream-select" defaultValue="main">
                        <option value="main">主码流 (HD)</option>
                        <option value="sub">子码流 (SD)</option>
                      </select>
                      <button
                        className="tool-button icon"
                        type="button"
                        onClick={handleGetOSDTime}
                      >
                        OSD
                      </button>
                      <button
                        className="tool-button icon"
                        type="button"
                        onClick={handleFullscreen}
                      >
                        全屏
                      </button>
                      <button
                        className="tool-button icon"
                        type="button"
                        onClick={handleStopTalk}
                      >
                        停喊
                      </button>
                    </div>
                  </div>
                </section>

                <aside className="alarm-panel" aria-label="Real time alarms">
                  <div className="alarm-tabs">
                    <button className="active" type="button">
                      实时告警
                    </button>
                    <button type="button">识别日志</button>
                  </div>
                  <div className="alarm-list">
                    {detectionSummary ? (
                      <article
                        className={`alarm-item ${
                          detectionSummary.hasViolation ||
                          detectionSummary.code === "LOCAL_ERROR"
                            ? "critical"
                            : ""
                        }`}
                      >
                        <div className="alarm-row">
                          <span>
                            {detectionSummary.code === "LOCAL_ERROR"
                              ? "AI检测异常"
                              : detectionSummary.hasViolation
                                ? "AI检测违规"
                                : "AI检测完成"}
                          </span>
                          <time>{detectionSummary.code}</time>
                        </div>
                        <p>
                          {detectionSummary.msg}，识别目标{" "}
                          {detectionSummary.targetCount} 个
                        </p>
                      </article>
                    ) : null}
                    <article className="alarm-item critical">
                      <div className="alarm-row">
                        <span>未佩戴安全帽</span>
                        <time>14:42:15</time>
                      </div>
                      <p>区域 [A-2-西区] 检测到 1 人未按规佩戴安全帽</p>
                      <div className="alarm-actions">
                        <button
                          className="tool-button danger compact"
                          type="button"
                        >
                          标记核实
                        </button>
                        <button
                          className="tool-button secondary compact"
                          type="button"
                        >
                          回放取证
                        </button>
                      </div>
                    </article>
                    <article className="alarm-item">
                      <div className="alarm-row">
                        <span>非法入侵</span>
                        <time>14:38:02</time>
                      </div>
                      <p>电子围栏 [1号门] 检测到非作业时间段移动物体</p>
                    </article>
                    <article className="alarm-item">
                      <div className="alarm-row">
                        <span>系统自检</span>
                        <time>14:30:00</time>
                      </div>
                      <p>全系统参数校验通过，运行状态良好</p>
                    </article>
                  </div>
                  <div className="frame-log-panel">
                    <div className="frame-log-header">
                      <h3>抽帧日志</h3>
                      <button
                        className="tool-button secondary compact"
                        type="button"
                        onClick={() => setFrameCaptureLogs([])}
                      >
                        清空
                      </button>
                    </div>
                    <div className="frame-log-list">
                      {frameCaptureLogs.length > 0 ? (
                        frameCaptureLogs.map((log) => (
                          <article className="frame-log-item" key={log.id}>
                            <div>
                              <time>{log.time}</time>
                              <strong>{log.message}</strong>
                            </div>
                            {log.detail !== undefined ? (
                              <pre>{formatFrameCaptureLogDetail(log.detail)}</pre>
                            ) : null}
                          </article>
                        ))
                      ) : (
                        <p>暂无抽帧日志</p>
                      )}
                    </div>
                  </div>
                  <div className="parameter-panel">
                    <h3>实时识别参数</h3>
                    <div className="param-row">
                      <span>置信度阈值</span>
                      <strong>0.85</strong>
                    </div>
                    <div className="meter">
                      <span style={{ width: "85%" }} />
                    </div>
                    <div className="param-row">
                      <span>检测区域覆盖率</span>
                      <strong>92%</strong>
                    </div>
                    <div className="param-row">
                      <span>昨日累计拦截</span>
                      <strong className="danger-text">24 起</strong>
                    </div>
                  </div>
                  <section
                    className="kpi-strip"
                    aria-label="Monitoring overview"
                  >
                    <div className="kpi-item">
                      <span>摄像头在线</span>
                      <strong>
                        12 <small>/ 14</small>
                      </strong>
                      <em>+2 从昨日</em>
                    </div>
                    <div className="kpi-item">
                      <span>安全帽佩戴率</span>
                      <strong>98.2%</strong>
                      <em className="success">持续达标</em>
                    </div>
                    <div className="kpi-item">
                      <span>待处理告警</span>
                      <strong className="danger-text">04</strong>
                      <em className="danger-text">CRITICAL</em>
                    </div>
                    <div className="kpi-item">
                      <span>识别引擎延迟</span>
                      <strong>45ms</strong>
                      <em>P99: 120ms</em>
                    </div>
                  </section>
                </aside>
              </div>
            </section>

            <section
              className={`view-panel ${
                activeView === "settings" ? "active" : ""
              }`}
              aria-hidden={activeView !== "settings"}
            >
              <section className="config-panel" aria-label="SDK configuration">
                <div className="config-header">
                  <span className="section-label">视频源配置</span>
                  <h2>连接参数</h2>
                </div>
                <div className="form">
                  <div className="form-item">
                    <label>url</label>
                    {/* prettier-ignore */}
                    <input ref={urlRef} placeholder="ezopen url" defaultValue="ezopen://open.ys7.com/BG6982446/1.hd.live" />
                  </div>
                  <div className="form-item">
                    <label>accessToken</label>
                    {/* prettier-ignore */}
                    <input ref={accessTokenRef} placeholder="ezopen accessToken" defaultValue={defaultEzopenAccessToken} />
                  </div>
                  <div className="form-item">
                    <label>staticPath</label>
                    {/* prettier-ignore */}
                    {/* https://openstatic.ys7.com/ezuikit_js/v8.1.9/ezuikit_static */}
                    <input
                      ref={staticPathRef}
                      placeholder="ezopen staticPath"
                      defaultValue="https://openstatic.ys7.com/ezuikit_js/v8.1.14/ezuikit_static"
                    />
                  </div>
                  <div className="form-item">
                    <label>domain</label>
                    {/* prettier-ignore */}
                    <input ref={domainRef} placeholder="ezopen env.domain" defaultValue="https://open.ys7.com" />
                  </div>
                  <div className="form-row">
                    <div className="form-item">
                      <label>language</label>
                      <select ref={languageRef} defaultValue="zh">
                        <option value="zh">zh</option>
                        <option value="en">en</option>
                      </select>
                    </div>
                    <div className="form-item">
                      <label>template</label>
                      {/* prettier-ignore */}
                      <select ref={templateRef} defaultValue="pcLive">
                        <option value="simple">simple</option>
                        <option value="pcLive">pcLive</option>
                        {/* To use the replay theme, please use the replay playback address */}
                        <option value="pcRec">pcRec</option>
                        {/* <option value="mobileLive">mobileLive</option>
                        <option value="mobileRec">mobileRec</option> */}
                      </select>
                    </div>
                  </div>
                </div>
                <p className="hint">
                  Private deployment or overseas environments require a matching
                  domain value.
                </p>
              </section>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Player;
