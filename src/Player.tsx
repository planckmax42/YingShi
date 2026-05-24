import React, { useCallback, useRef, useState } from "react";
import { EZUIKitPlayer } from "ezuikit-js";
import { isMobile } from "./utils";
import "./index.css";

type HelmetDetectionSummary = {
  code: string;
  msg: string;
  hasViolation: boolean;
  targetCount: number;
};

const Player = () => {
  const [activeView, setActiveView] = useState<"home" | "settings">("home");
  const [detecting, setDetecting] = useState(false);
  const [detectionSummary, setDetectionSummary] =
    useState<HelmetDetectionSummary | null>(null);
  const player = useRef<any>(null);
  const detectionFileRef = useRef<HTMLInputElement>(null);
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

  const handleDestroy = () => {
    if (player.current) {
      player.current.destroy();
      player.current = null;
    }
  };

  const handlePickDetectionImage = useCallback(() => {
    detectionFileRef.current?.click();
  }, []);

  const handleDetectionFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";

      if (!file) {
        return;
      }

      const formData = new FormData();
      const accessToken = accessTokenRef.current?.value.trim();
      formData.append("image", file);
      if (accessToken) {
        formData.append("accessToken", accessToken);
      }

      setDetecting(true);
      try {
        const response = await fetch("http://127.0.0.1:8088/api/helmet/detect", {
          method: "POST",
          body: formData,
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "AI检测请求失败");
        }

        setDetectionSummary({
          code: result.code,
          msg: result.msg,
          hasViolation: Boolean(result.hasViolation),
          targetCount: Number(result.targetCount || 0),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "AI检测请求失败";
        setDetectionSummary({
          code: "LOCAL_ERROR",
          msg: message,
          hasViolation: false,
          targetCount: 0,
        });
      } finally {
        setDetecting(false);
      }
    },
    [],
  );

  return (
    <div className="player-page">
      <input
        ref={detectionFileRef}
        className="visually-hidden"
        type="file"
        accept="image/*"
        onChange={handleDetectionFileChange}
      />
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
              className={`view-panel ${
                activeView === "home" ? "active" : ""
              }`}
              aria-hidden={activeView !== "home"}
            >
              <div className="monitor-workstation">
                <section className="monitor-main" aria-label="Real time monitor">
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
                      <button className="tool-button icon" type="button" onClick={handlePlay}>
                        Play
                      </button>
                      <button className="tool-button icon" type="button" onClick={handleStop}>
                        Stop
                      </button>
                      <button className="tool-button icon" type="button" onClick={handleCloseSound}>
                        Mute
                      </button>
                    </div>
                    <div className="tool-group">
                      <button className="tool-button secondary" type="button" onClick={handleOpenSound}>
                        开启声音
                      </button>
                      <button className="tool-button secondary" type="button" onClick={handleCapturePicture}>
                        抓拍
                      </button>
                      <button className="tool-button secondary" type="button" onClick={handleStartSave}>
                        录制
                      </button>
                      <button className="tool-button secondary" type="button" onClick={handleStopSave}>
                        停止录制
                      </button>
                      <button
                        className="tool-button primary"
                        type="button"
                        disabled={detecting}
                        onClick={handlePickDetectionImage}
                      >
                        {detecting ? "检测中..." : "AI检测"}
                      </button>
                      <button className="tool-button warning" type="button" onClick={handleStartTalk}>
                        喊话
                      </button>
                    </div>
                    <div className="tool-group">
                      <select className="stream-select" defaultValue="main">
                        <option value="main">主码流 (HD)</option>
                        <option value="sub">子码流 (SD)</option>
                      </select>
                      <button className="tool-button icon" type="button" onClick={handleGetOSDTime}>
                        OSD
                      </button>
                      <button className="tool-button icon" type="button" onClick={handleFullscreen}>
                        全屏
                      </button>
                      <button className="tool-button icon" type="button" onClick={handleStopTalk}>
                        停喊
                      </button>
                    </div>
                  </div>
                </section>

                <aside className="alarm-panel" aria-label="Real time alarms">
                  <div className="alarm-tabs">
                    <button className="active" type="button">实时告警</button>
                    <button type="button">识别日志</button>
                  </div>
                  <div className="alarm-list">
                    {detectionSummary ? (
                      <article
                        className={`alarm-item ${
                          detectionSummary.hasViolation ? "critical" : ""
                        }`}
                      >
                        <div className="alarm-row">
                          <span>
                            {detectionSummary.hasViolation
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
                        <button className="tool-button danger compact" type="button">
                          标记核实
                        </button>
                        <button className="tool-button secondary compact" type="button">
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
                  <section className="kpi-strip" aria-label="Monitoring overview">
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
                    <input ref={accessTokenRef} placeholder="ezopen accessToken" defaultValue="at.dfuig87i4hxszrm42m7k8cyfdb02551s-3ns9g3jf8r-0goqmlr-tfidhmqs5" />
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
