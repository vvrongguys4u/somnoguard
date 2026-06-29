import {
  FaceLandmarker,
  FilesetResolver,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const CLASS_NAMES = ["Closed", "Open", "no_yawn", "yawn"];
let cvModel = null;
let recentEARStatus = [];
const WINDOW_SIZE = 6;

// Ganti setInterval dengan flag animasi untuk stabilitas frame rate
let animationFrameId = null;

async function loadModel() {
  try {
    cvModel = await tf.loadLayersModel("/static/model/model.json");
    console.log("Model berhasil dimuat");
    const camStatusText = document.getElementById("cam-status-text");
    if (camStatusText && isCamActive) {
      camStatusText.textContent = translations[currentLang].cam_active;
    }
  } catch (error) {
    console.error("Gagal load model:", error);
    alert("Model deteksi gagal dimuat: " + error.message);
  }
}

const translations = {
  id: {
    nav_dashboard: "Beranda",
    nav_deteksi: "Deteksi",
    nav_tentang: "Tentang",
    dash_title: "Selamat Datang di SomnoGuard",
    dash_desc:
      "Sistem Cerdas Pendeteksi Mata Mengantuk. Proyek website ini dimana menggunakan teknologi Computer Vision secara real-time untuk memantau tingkat kesadaran Anda, mencegah risiko fatal akibat kelelahan dan microsleep.",
    dash_btn: "Mulai Proses Deteksi",
    det_cam_title: "Kamera Pemantau",
    det_cam_off: "Akses Kamera Belum Diaktifkan",
    cam_active: "[ Kamera Aktif - Menunggu Model CV... ]",
    btn_start_cam: "Mulai Kamera",
    btn_stop_cam: "Hentikan",
    det_result_title: "Hasil Analisis Real-Time",
    det_status_label: "STATUS KONDISI MATA",
    status_normal: "NORMAL",
    det_ear_label: "TINGKAT KEWASPADAAN MATA",
    about_title: "Tentang Proyek SomnoGuard",
    about_goal_title: "Tujuan Sistem",
    about_goal_desc:
      "Proyek ini dibangun untuk mendeteksi tanda-tanda awal kantuk melalui analisis pergerakan kelopak mata (berkedip atau terpejam). Tujuannya adalah memberikan peringatan dini demi menghindari kecelakaan atau kesalahan kerja akibat menurunnya kewaspadaan.",
    footer_text: "&copy; 2026 Proyek Deteksi Mata Mengantuk",
  },
  en: {
    nav_dashboard: "Dashboard",
    nav_deteksi: "Detection",
    nav_tentang: "About",
    dash_title: "Welcome to SomnoGuard",
    dash_desc:
      "Smart Drowsy Eye Detection System. This website project uses real-time Computer Vision technology to monitor your awareness level, preventing fatal risks caused by fatigue and microsleep.",
    dash_btn: "Start Detection Process",
    det_cam_title: "Monitoring Camera",
    det_cam_off: "Camera Access Not Activated",
    cam_active: "[ Camera Active - Waiting for CV Model... ]",
    btn_start_cam: "Start Camera",
    btn_stop_cam: "Stop",
    det_result_title: "Real-Time Analysis Results",
    det_status_label: "EYE CONDITION STATUS",
    status_normal: "NORMAL",
    det_ear_label: "EYE ALERTNESS LEVEL",
    about_title: "About the SomnoGuard Project",
    about_goal_title: "System Goal",
    about_goal_desc:
      "This project is built to detect early signs of drowsiness through eyelid movement analysis (blinking or closing). The goal is to provide early warnings to prevent accidents or work errors due to reduced alertness.",
    footer_text: "&copy; 2026 Drowsy Eye Detection Project",
  },
  ja: {
    nav_dashboard: "ダッシュボード",
    nav_deteksi: "検出",
    nav_tentang: "概要",
    dash_title: "SomnoGuardへようこそ",
    dash_desc:
      "スマート居眠り検知システム。このウェブサイトプロジェクトは、リアルタイムのコンピュータビジョン技術を活用して意識レベルを監視し、疲労やマイクロスリープによる致命的なリスクを防ぎます。",
    dash_btn: "検出プロセスを開始",
    det_cam_title: "監視カメラ",
    det_cam_off: "カメラアクセスが有効になっていません",
    cam_active: "[ カメラ起動中 - CVモデルを待機しています... ]",
    btn_start_cam: "カメラを起動",
    btn_stop_cam: "停止",
    det_result_title: "リアルタイム分析結果",
    det_status_label: "目の状態ステータス",
    status_normal: "正常",
    det_ear_label: "目の覚醒レベル",
    about_title: "SomnoGuardプロジェクトについて",
    about_goal_title: "システムの目的",
    about_goal_desc:
      "このプロジェクトは、まぶたの動き（まばたきや閉眼）を分析することで眠気の初期兆候を検出するために構築されました。警戒心の低下による事故や作業ミスを防ぐための早期警告を提供することを目的としています。",
    footer_text: "&copy; 2026 居眠り検知プロジェクト",
  },
};


let currentLang = "id";
let isCamActive = false;
let stream = null;
let video = null;

function setLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.getAttribute("data-i18n");
    if (translations[lang][key]) {
      element.textContent = translations[lang][key];
    }
  });

  const aboutTeamDesc = document.getElementById("about-team-desc");
  if (aboutTeamDesc) {
    aboutTeamDesc.innerHTML = translations[lang].about_team_desc;
  }

  const footerText = document.getElementById("footer-text");
  if (footerText) {
    footerText.innerHTML = translations[lang].footer_text;
  }

  const camStatusText = document.getElementById("cam-status-text");
  if (camStatusText) {
    camStatusText.textContent = isCamActive
      ? translations[lang].cam_active
      : translations[lang].det_cam_off;
  }

  localStorage.setItem("somnoguard_lang", lang);
}

const RIGHT_EYE = [33, 160, 158, 133, 153, 144];
const LEFT_EYE = [362, 385, 387, 263, 373, 380];

function calcEAR(landmarks, eyeIndices) {
  const p = eyeIndices.map((i) => landmarks[i]);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const vertical1 = dist(p[1], p[5]);
  const vertical2 = dist(p[2], p[4]);
  const horizontal = dist(p[0], p[3]);

  return (vertical1 + vertical2) / (2.0 * horizontal);
}

function calcMAR(landmarks) {
  const topLip = landmarks[13];
  const bottomLip = landmarks[14];
  const leftCorner = landmarks[78];
  const rightCorner = landmarks[308];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const verticalDist = dist(topLip, bottomLip);
  const horizontalDist = dist(leftCorner, rightCorner);

  return verticalDist / horizontalDist;
}

let isPredicting = false;
async function predictFrame() {
  if (isPredicting) return;
  if (
    !isCamActive ||
    !cvModel ||
    !faceLandmarker ||
    !video ||
    video.readyState !== 4
  ) {
    if (isCamActive) animationFrameId = requestAnimationFrame(predictFrame);
    return;
  }

  isPredicting = true;
  tf.engine().startScope();

  try {
    const result = faceLandmarker.detectForVideo(video, performance.now());
    if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
      return;
    }

    const landmarks = result.faceLandmarks[0];

    const earLeft = calcEAR(landmarks, LEFT_EYE);
    const earRight = calcEAR(landmarks, RIGHT_EYE);
    const avgEAR = (earLeft + earRight) / 2;

    const mar = calcMAR(landmarks);

    const eyeIndices = [
      33, 133, 160, 159, 158, 157, 173, 263, 362, 387, 386, 385, 384, 398,
    ];
    let minX = 1,
      maxX = 0,
      minY = 1,
      maxY = 0;
    eyeIndices.forEach((i) => {
      const pt = landmarks[i];
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    });
    const boxWidth = maxX - minX;
    const boxHeight = maxY - minY;
    const marginX = boxWidth * 0.6;
    const marginY = boxHeight * 1.2;

    const top = Math.max(0, minY - marginY);
    const left = Math.max(0, minX - marginX);
    const bottom = Math.min(1, maxY + marginY);
    const right = Math.min(1, maxX + marginX);

    const frame = tf.browser.fromPixels(video).toFloat().expandDims(0);
    const cropped = tf.image.cropAndResize(
      frame,
      [[top, left, bottom, right]],
      [0],
      [128, 128],
    );

    const debugCanvas = document.getElementById("debug-canvas");
    if (debugCanvas) {
      const displayTensor = cropped
        .squeeze()
        .div(tf.scalar(255))
        .clipByValue(0, 1);
      await tf.browser.toPixels(displayTensor, debugCanvas);
    }

    const prediction = cvModel.predict(cropped);
    const scores = await prediction.data();

    let maxIdx = 0;
    for (let i = 1; i < scores.length; i++) {
      if (scores[i] > scores[maxIdx]) maxIdx = i;
    }

    const label = CLASS_NAMES[maxIdx];
    const confidence = (scores[maxIdx] * 100).toFixed(1);

    updateUI(avgEAR, mar, label, parseFloat(confidence));
  } catch (err) {
    console.error("Prediksi error:", err);
  } finally {
    tf.engine().endScope();
    isPredicting = false;
    if (isCamActive) {
      animationFrameId = requestAnimationFrame(predictFrame);
    }
  }
}


const EAR_MIN = 0.05;
const EAR_MAX = 0.5;

function earToAlertness(ear) {
  const pct = ((ear - EAR_MIN) / (EAR_MAX - EAR_MIN)) * 100;
  return Math.max(0, Math.min(100, pct));
}

const ALARM_THRESHOLD = 30; 
let alarmAudioCtx = null;
let alarmIntervalId = null;
let isAlarmActive = false;

function beepOnce() {
  if (!alarmAudioCtx)
    alarmAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = alarmAudioCtx.createOscillator();
  const gain = alarmAudioCtx.createGain();
  osc.type = "square";
  osc.frequency.value = 880;
  gain.gain.value = 0.15;
  osc.connect(gain);
  gain.connect(alarmAudioCtx.destination);
  osc.start();
  osc.stop(alarmAudioCtx.currentTime + 0.25);
}

function startAlarm() {
  if (isAlarmActive) return;
  isAlarmActive = true;
  beepOnce();
  alarmIntervalId = setInterval(beepOnce, 500);
}

function stopAlarm() {
  isAlarmActive = false;
  if (alarmIntervalId) {
    clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
}

function updateUI(ear, mar, cnnLabel, cnnConfidence) {
  const statusIndicator = document.getElementById("status-indicator");
  const earValue = document.getElementById("ear-value");
  const alertness = earToAlertness(ear);
  if (earValue) earValue.textContent = alertness.toFixed(0) + "%";

  if (alertness < ALARM_THRESHOLD) {
    startAlarm();
  } else {
    stopAlarm();
  }

  const EAR_THRESHOLD = 0.21;
  const MAR_THRESHOLD = 0.5;
  const matatertutupEAR = ear < EAR_THRESHOLD;
  const matatertutupCNN = cnnLabel === "Closed" && cnnConfidence > 70;
  const matatertutup = matatertutupEAR || matatertutupCNN;

  recentEARStatus.push(matatertutup);
  if (recentEARStatus.length > WINDOW_SIZE) recentEARStatus.shift();

  const closedCount = recentEARStatus.filter((v) => v === true).length;
  const closedRatio = closedCount / recentEARStatus.length;

  const menguap = mar > MAR_THRESHOLD;
  if (statusIndicator) {
    if (recentEARStatus.length >= WINDOW_SIZE && closedRatio >= 0.7) {
      statusIndicator.textContent =
        currentLang === "id"
          ? "MENGANTUK"
          : currentLang === "en"
            ? "DROWSY"
            : "居眠り検知!";
      statusIndicator.style.backgroundColor = "#e53935";
    } else if (menguap) {
      statusIndicator.textContent =
        currentLang === "id"
          ? "MENGUAP"
          : currentLang === "en"
            ? "YAWNING"
            : "あくび検知!";
      statusIndicator.style.backgroundColor = "#fb8c00";
    } else {
      statusIndicator.textContent = translations[currentLang].status_normal;
      statusIndicator.style.backgroundColor = "var(--success-color, #4caf50)";
    }
  }
}

async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true });
    if (video) video.srcObject = stream;
    isCamActive = true;

    const btnStart = document.getElementById("btn-start-cam");
    const btnStop = document.getElementById("btn-stop-cam");
    if (btnStart) btnStart.disabled = true;
    if (btnStop) btnStop.disabled = false;

    const statusIndicator = document.getElementById("status-indicator");
    if (statusIndicator)
      statusIndicator.textContent = translations[currentLang].status_normal;

    const camStatusText = document.getElementById("cam-status-text");
    if (camStatusText) camStatusText.style.display = "none";
    if (video) video.style.display = "block";

    const debugCanvas = document.getElementById("debug-canvas");
    if (debugCanvas) debugCanvas.style.display = "block";

    animationFrameId = requestAnimationFrame(predictFrame);
  } catch (error) {
    console.error(error);
    alert("Kamera tidak dapat diakses: " + error.name + " - " + error.message);
  }
}

function stopCamera() {
  isCamActive = false;
  stopAlarm();

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }

  try {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  } catch (e) {
    console.warn("Stream sudah berhenti sebelumnya:", e);
  }

  recentEARStatus = [];
  if (video) {
    video.srcObject = null;
    video.style.display = "none";
  }

  const debugCanvas = document.getElementById("debug-canvas");
  if (debugCanvas) {
    const ctx = debugCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, debugCanvas.width, debugCanvas.height);
    debugCanvas.style.display = "none";
  }

  const btnStart = document.getElementById("btn-start-cam");
  const btnStop = document.getElementById("btn-stop-cam");
  if (btnStart) btnStart.disabled = false;
  if (btnStop) btnStop.disabled = true;

  const statusIndicator = document.getElementById("status-indicator");
  if (statusIndicator) {
    statusIndicator.textContent = translations[currentLang].status_normal;
    statusIndicator.style.backgroundColor = "var(--success-color, #4caf50)";
  }

  const camStatusText = document.getElementById("cam-status-text");
  if (camStatusText) {
    camStatusText.style.display = "block";
    camStatusText.textContent = translations[currentLang].det_cam_off;
  }

  const earValue = document.getElementById("ear-value");
  if (earValue) earValue.textContent = "0%";
}

let faceLandmarker = null;
async function loadFaceModel() {
  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
    );
    faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      },
      runningMode: "VIDEO",
      numFaces: 1,
    });
    console.log("Face landmarker berhasil dimuat");
  } catch (error) {
    console.error("Gagal load face landmarker:", error);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  video = document.getElementById("camera");

  if (video) {
    loadModel();
    loadFaceModel();
  }

  const langSwitcher = document.getElementById("lang-switcher");
  if (langSwitcher) {
    langSwitcher.addEventListener("change", (e) => {
      setLanguage(e.target.value);
    });
  }

  const btnStart = document.getElementById("btn-start-cam");
  if (btnStart) btnStart.addEventListener("click", startCamera);

  const btnStop = document.getElementById("btn-stop-cam");
  if (btnStop) btnStop.addEventListener("click", stopCamera);

  const savedLang = localStorage.getItem("somnoguard_lang");
  if (savedLang && translations[savedLang]) {
    if (langSwitcher) langSwitcher.value = savedLang;
    setLanguage(savedLang);
  } else {
    setLanguage("id");
  }
});
