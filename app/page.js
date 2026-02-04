"use client";
import Image from "next/image";
import Head from "next/head";
import { useMemo, useRef, useState } from "react";

/**
 * Hardcoded Apify token (client-side; insecure for production).
 * Tries Apify first, falls back to Nitter if Apify fails.
 */
const APIFY_TOKEN = "apify_api_iMt7gZP4TH5ohPdPsXsi8DcdVB36IL2DVkNf";
const APIFY_ACTORS = ["clockworks/twitter-scraper"];
const makeApifyEndpoint = (actor) =>
  `https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?token=${APIFY_TOKEN}`;

/** Perle keywords + comment text (in-file) */
const KEYWORDS = [
  "perle",
  "perle labs",
  "beta",
  "label",
  "annotate",
  "onchain",
  "ai",
  "builder",
];

function perleComment(score) {
  if (score <= 30)
    return "Perle Scan: Low signal detected. Start contributing.";
  if (score <= 60)
    return "Perle Scan: Warming up. Early contributor vibes.";
  if (score <= 80) return "Perle Scan: Solid builder energy unlocked.";
  return "Perle Scan: Elite contributor. High-context Perle brain.";
}

export default function Home() {
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [score, setScore] = useState(0);
  const [tweetsScanned, setTweetsScanned] = useState(0);
  const [keywordsFound, setKeywordsFound] = useState(0);
  const [sourceNote, setSourceNote] = useState("");
  const [errorDetail, setErrorDetail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [pfpUrl, setPfpUrl] = useState("");

  const canvasRef = useRef(null);

  const gaugeStyle = useMemo(
    () => ({
      background: `conic-gradient(var(--accent) ${Math.max(
        0,
        Math.min(100, score)
      ) * 3.6}deg, rgba(0,255,153,0.08) 0deg)`,
    }),
    [score]
  );

  // Apify fetch (clockworks/twitter-scraper)
  const fetchPostsViaApify = async (handle) => {
    const input = {
      handles: [handle],
      tweetsDesired: 10,
    };

    let lastErr = null;
    for (const actor of APIFY_ACTORS) {
      const endpoint = makeApifyEndpoint(actor);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const text = await res.text();
        if (!res.ok) {
          lastErr = new Error(`Apify ${actor} HTTP ${res.status}: ${text}`);
          continue;
        }
        let items = [];
        try {
          items = JSON.parse(text);
        } catch (e) {
          lastErr = new Error(`Apify ${actor} JSON parse failed: ${e.message}`);
          continue;
        }

        const normalized = items
          .map((i) => i.text || i.fullText || i.full_text || i.title || "")
          .filter(Boolean)
          .slice(0, 5);

        if (normalized.length) {
          setSourceNote(`Fetched via Apify actor: ${actor}`);
          return normalized;
        }
        lastErr = new Error(`Apify ${actor} returned empty items`);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("Apify failed.");
  };

  // Fallback Nitter method
  const fetchPostsViaNitter = async (handle) => {
    const proxy = "https://api.allorigins.win/raw?url=";
    const url = `https://nitter.net/${handle}`;
    const res = await fetch(proxy + encodeURIComponent(url));
    if (!res.ok) throw new Error(`Nitter HTTP ${res.status}`);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");

    // Try grabbing display name from Nitter
    const nameCandidate =
      doc.querySelector(".profile-card .profile-name")?.textContent ||
      doc.querySelector(".profile-card .profile-card-info h3")?.textContent ||
      `@${handle}`;
    setDisplayName(nameCandidate);

    const items = [...doc.querySelectorAll(".timeline-item")].slice(0, 5);
    const normalized = items
      .map((item) => item.querySelector(".tweet-content")?.innerText || "")
      .filter(Boolean);

    if (normalized.length > 0) {
      setSourceNote("");
      return normalized;
    }
    throw new Error("Nitter returned no posts");
  };

const drawCircularImage = (ctx, src, x, y, size) =>
  new Promise((resolve, reject) => {
    const img = new window.Image();

    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, x, y, size, size);
      ctx.restore();
      resolve();
    };

    img.onerror = reject;

    img.src = src;
  });


const generateCard = async (handle, s, name, avatarUrl) => {
  const canvas = canvasRef.current;
  if (!canvas) return;

  const dpr = window.devicePixelRatio || 1;

  // Logical size
  const W = 1200;
  const H = 675;

  // Physical size
  canvas.width = W * dpr;
  canvas.height = H * dpr;

  canvas.style.width = W + "px";
  canvas.style.height = H + "px";

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Clear
  ctx.clearRect(0, 0, W, H);

  // Background
  const grd = ctx.createRadialGradient(600, 0, 200, 600, 300, 900);
  grd.addColorStop(0, "#0f172a");
  grd.addColorStop(1, "#020617");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);

  // Grid
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Border
  ctx.strokeStyle = "rgba(0,255,153,0.35)";
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Title
  const tg = ctx.createLinearGradient(0, 0, 500, 0);
  tg.addColorStop(0, "#00ff99");
  tg.addColorStop(1, "#38bdf8");
  ctx.fillStyle = tg;
  ctx.font = "bold 68px Arial";
  ctx.fillText("Perle", 80, 120);
  ctx.fillStyle = "#e5e7eb";
  ctx.fillText(" Authenticity", 255, 120);

  ctx.fillStyle = "#9aa5b1";
  ctx.font = "600 28px Arial";
  ctx.fillText("Scanner", 80, 165);

  await drawCircularImage(ctx, avatarUrl, 80, 192, 64);

  ctx.fillStyle = "#cfe3f6";
  ctx.font = "bold 24px Arial";
  ctx.fillText(name, 160, 235);

  // Gauge
  const cx = 600;
  const cy = 300;
  const r = 130;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(0,255,153,0.18)";
  ctx.lineWidth = 14;
  ctx.stroke();

  const deg = (Math.max(0, Math.min(100, s)) / 100) * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + deg);
  ctx.strokeStyle = "#00ff99";
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.fillStyle = "#fff";
  ctx.font = "bold 60px Arial";
  ctx.textAlign = "center";
  ctx.fillText(`${s}`, cx, cy + 16);

  ctx.font = "600 18px Arial";
  ctx.fillText("SCORE", cx, cy + 42);
  ctx.textAlign = "left";

// Comment container (dark glass)
ctx.fillStyle = "rgba(5,15,25,0.85)";
ctx.strokeStyle = "#00ff99";
roundRect(ctx, 120, 450, W - 240, 80, 18, true, true);

// Comment text (centered)
ctx.fillStyle = "#e5faff";
ctx.font = "18px monospace";
ctx.textAlign = "center";
ctx.fillText(perleComment(s), W / 2, 500);
ctx.textAlign = "left";

// Footer
ctx.fillStyle = "#9fb7c9";
ctx.font = "600 18px Arial";
ctx.fillText("Created by Maharshi", 80, H - 50);

};


  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    if (typeof r === "number") {
      r = { tl: r, tr: r, br: r, bl: r };
    } else {
      r = { tl: 0, tr: 0, br: 0, bl: 0, ...r };
    }
    ctx.beginPath();
    ctx.moveTo(x + r.tl, y);
    ctx.lineTo(x + w - r.tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    ctx.lineTo(x + w, y + h - r.br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    ctx.lineTo(x + r.bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    ctx.lineTo(x, y + r.tl);
    ctx.quadraticCurveTo(x, y, x + r.tl, y);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

const downloadCard = () => {
  const c = canvasRef.current;
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = "perle.png";
  a.click();
};





  const scan = async () => {
    const handle = username.trim().replace(/^@/, "");
    if (!handle) {
      alert("Enter a Twitter/X username");
      return;
    }

    setLoading(true);
    setErrorDetail("");
    setSourceNote("");
    setScore(0);
    setTweetsScanned(0);
    setKeywordsFound(0);
   const avatar = `/api/avatar?u=${handle}`;

    setPfpUrl(avatar);

    try {
      let posts = [];
      try {
        posts = await fetchPostsViaApify(handle);
      } catch (apifyErr) {
        setErrorDetail(apifyErr?.message || String(apifyErr));
        posts = await fetchPostsViaNitter(handle);
      }

      const matched = posts.reduce(
        (acc, text) =>
          acc + (KEYWORDS.some((k) => text.toLowerCase().includes(k)) ? 1 : 0),
        0
      );

      const localScore = Math.min(
        100,
        matched * 20 + matched * 10 + Math.floor(Math.random() * 5)
      );

      setTweetsScanned(posts.length);
      setKeywordsFound(matched);
      setScore(localScore);

      // Render shareable card (no stats inside card; avatar included)
      await generateCard(handle, localScore, displayName || `@${handle}`, avatar);
    } catch (e) {
      setErrorDetail(e?.message || String(e));

    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Perle Authenticity Scanner</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className="layout">
        {/* Header (kept compact to emphasize card) */}
          <Image src="/logo.png" alt="Perle Logo" width={60} height={60} />
        <header className="header">
   
          <h1 className="brand">
            <span className="brandAccent">Perle</span> Authenticity
          </h1>
          <div className="brandSub">Scanner</div>
        </header>

        {/* Smaller, tighter card */}
        <section className="card">
          {/* Input row */}
          <div className="row">
            <div className="inputBox" role="group" aria-label="Scan username">
              <span className="at">@</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="maharshi_2207"
                aria-label="Twitter username"
              />
            </div>
            <button
              className="primaryBtn"
              onClick={scan}
              disabled={loading}
              aria-busy={loading ? "true" : "false"}
            >
              <span className="icon">🔍</span>
              {loading ? "Scanning…" : "Scan"}
            </button>
          </div>

          {/* Profile */}
          <div className="profile">
            {pfpUrl && (
              <img className="pfp" src={pfpUrl} alt={displayName || username} />
            )}
            <div className="profileMeta">
              <div className="profileName">{displayName}</div>
              <div className="links">
             
                <a
                  href={`https://x.com/${username.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on X
                </a>
              </div>
            </div>
          </div>

          {/* Gauge + progress */}
          <div className="center">
            <div className={`gauge ${loading ? "loading" : ""}`} style={gaugeStyle}>
              <div className="dot" />
              <div className="gaugeInner">
                <div className="scoreNumber">{loading ? "…" : score}</div>
                <div className="scoreLabel">SCORE</div>
              </div>
            </div>

            <div className="progress">
              <div className="progressFill" style={{ width: `${score}%` }} />
            </div>

            <div className="pill">{perleComment(score)}</div>

            {/* Actions */}
            <div className="actions">
              <button className="secondaryBtn" onClick={downloadCard}>
                Download Card
              </button>
            </div>
          </div>

          {/* Hidden canvas (used for the downloadable card) */}
          <canvas
            ref={canvasRef}
            width="1200"
            height="675"
       style={{
  position: "fixed",
  top: "-9999px",
  left: "-9999px",
}}

          />
        </section>

        {/* Footer (overlay/status moved here) */}
        <footer className="footer">
      
          <div className="signature">Created by Maharshi </div>
        </footer>
      </main>

      {/* Compact card styles */}
      <style jsx global>{`
        :root {
          --bg: #0b1220;
          --grid: rgba(255, 255, 255, 0.04);
          --card: rgba(17, 24, 39, 0.55);
          --accent: #00ff99;
          --accent2: #38bdf8;
          --muted: #a6b3c2;
          --glass: rgba(17, 24, 39, 0.55);
          --border: rgba(56, 189, 248, 0.25);
        }

        * { box-sizing: border-box; }
        html, body, #__next { height: 100vwh; }

       body {
  margin: 0;
  color: #e5e7eb;
  font-family: ui-sans-serif, system-ui, "Segoe UI", Roboto, Arial, sans-serif;

  background:
    radial-gradient(800px 400px at 50% 0%, #151b2b 0%, #0b0f16 65%, #070a0f 100%),
    repeating-linear-gradient(
      0deg,
      rgba(255,255,255,0.035) 0px,
      rgba(255,255,255,0.035) 1px,
      transparent 1px,
      transparent 48px
    ),
    repeating-linear-gradient(
      90deg,
      rgba(255,255,255,0.035) 0px,
      rgba(255,255,255,0.035) 1px,
      transparent 1px,
      transparent 48px
    );

  background-size: cover;
}


        .layout {
          display: grid;
          grid-template-rows: auto 1fr auto;
          min-height: 100%;
          padding: clamp(20px, 2.5vw, 32px);
          gap: clamp(14px, 2vw, 24px);
          place-items: center;
        }

        .header {
          text-align: center;
          padding-inline: 10px;
        }
        .brand {
          margin: 0;
          font-size: clamp(34px, 5.5vw, 60px);
          font-weight: 800;
        }
        .brandAccent {
          background: linear-gradient(90deg, var(--accent) 0%, var(--accent2) 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          filter: drop-shadow(0 0 6px rgba(0, 255, 153, 0.3));
        }
        .brandSub {
          margin-top: 4px;
          font-size: clamp(16px, 2.6vw, 24px);
          color: #9aa5b1;
          font-weight: 600;
        }

        .card {
          width: 100%;
          max-width: 720px;           /* smaller card */
          background: var(--glass);
          border: 1px solid var(--border);
          box-shadow: 0 30px 90px rgba(0, 0, 0, 0.45);
          backdrop-filter: saturate(120%) blur(12px);
          border-radius: 20px;         /* slightly tighter radius */
          padding: clamp(14px, 2vw, 22px);
        }

        .row {
          display: flex;
          gap: 10px;
          align-items: center;
          justify-content: center;
          flex-wrap: wrap;
        }

        .inputBox {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 14px;         /* reduced padding */
          width: min(480px, 90vw);    /* reduced width */
          border-radius: 12px;
          background: rgba(11, 19, 32, 0.65);
          border: 1px solid var(--border);
        }
        .inputBox .at {
          color: #9fb7c9;
          font-weight: 600;
          letter-spacing: 0.3px;
        }
        .inputBox input {
          flex: 1;
          background: transparent;
          border: none;
          outline: none;
          color: #e5e7eb;
          font-size: 15px;           /* slightly smaller text */
        }

        .primaryBtn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 18px;        /* reduced button size */
          border: none;
          border-radius: 12px;
          font-weight: 800;
          color: #041318;
          background: linear-gradient(90deg, var(--accent) 0%, #17f1b4 100%);
          box-shadow:
            0 0 0 2px rgba(0, 255, 153, 0.35) inset,
            0 10px 22px rgba(0, 255, 153, 0.18);
          cursor: pointer;
          min-width: 120px;
        }
        .primaryBtn[disabled] { opacity: 0.7; cursor: not-allowed; }
        .icon { font-size: 18px; }

        .profile {
          margin: 12px auto 0;
          display: flex;
          gap: 12px;
          align-items: center;
          justify-content: center;
          flex-wrap: wrap;
        }
        .pfp {
        width: 44px;
  height: 44px;
          border-radius: 50%;
          border: 3px solid var(--accent);
        }
        .profileMeta { text-align: left; }
        .profileName { font-weight: 700; color: #e5e7eb; font-size: 16px; }
        .links {
          display: flex; gap: 10px; font-size: 12px; flex-wrap: wrap;
        }
        .links a { color: #38bdf8; text-decoration: none; }

        .center {
          margin-top: clamp(14px, 2.5vw, 20px);
          display: grid;
          gap: 14px;
          place-items: center;
        }

        .gauge {
          position: relative;
           width: clamp(150px, 28vw, 210px);
  height: clamp(150px, 28vw, 210px);
          border-radius: 50%;
          display: grid;
          place-items: center;
          box-shadow:
            0 0 0 5px rgba(0, 255, 153, 0.22) inset,
            0 0 28px rgba(0, 255, 153, 0.16);
          transition: background 0.6s ease;
        }
 


        .gauge.loading { animation: pulse 1.2s ease-in-out infinite; }
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 5px rgba(0,255,153,0.22) inset, 0 0 22px rgba(255,0,74,0.12); }
          50% { box-shadow: 0 0 0 5px rgba(56,189,248,0.30) inset, 0 0 28px rgba(255,0,74,0.2); }
        }
        .gaugeInner {
          width: 84%;
          height: 84%;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: radial-gradient(circle at 50% 40%, #0f172a 0%, #0b1525 65%, #091222 100%);
          border: 2px solid rgba(0, 255, 153, 0.35);
        }
        .dot {
          position: absolute;
          top: 7px;
          left: 50%;
          transform: translateX(-50%);
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #ff3042;
          box-shadow: 0 0 8px rgba(255, 48, 66, 0.55);
        }
        .scoreNumber {
  font-size: clamp(24px, 4vw, 34px); /* smaller score */
          font-weight: 800;
          color: #e5e7eb;
          text-shadow: 0 0 10px rgba(0, 255, 153, 0.18);
        }
        .scoreLabel {
          margin-top: 4px;
          color: #9fb7c9;
          letter-spacing: 1.6px;
          font-size: 12px;
        }

        .progress {
        width: min(460px, 90vw);   /* narrower progress */
          height: 6px;
          background: #091923;
          border-radius: 6px;
          overflow: hidden;
          border: 1px solid rgba(0, 255, 153, 0.22);
        }
        .progressFill {
          height: 100%;
          border-radius: 6px;
          background: linear-gradient(90deg, var(--accent) 0%, #17f1b4 100%);
          transition: width 0.4s ease;
        }

        .pill {
          margin-top: 6px;
          padding: 12px 16px;        /* compact pill */
          border-radius: 12px;
          background: rgba(3, 11, 20, 0.72);
          border: 1px solid var(--border);
          color: #cfe3f6;
          max-width: min(820px, 90vw);
          font-size: 14px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
          text-align: center;
        }

        .actions { margin-top: 6px; }
        .secondaryBtn {
          padding: 12px 16px;
          border-radius: 12px;
          border: none;
          color: #041318;
          font-weight: 800;
          background: linear-gradient(90deg, var(--accent) 0%, #17f1b4 100%);
          box-shadow:
            0 0 0 2px rgba(0, 255, 153, 0.35) inset,
            0 10px 22px rgba(0, 255, 153, 0.18);
          cursor: pointer;
        }

        /* Footer overlay area */
        .footer {
          width: 100%;
          max-width: 820px;           /* match card width */
          margin-top: 14px;
          display: grid;
          gap: 10px;
          justify-items: center;
        }
        .footerPill {
          padding: 10px 14px;
          border-radius: 12px;
          background: rgba(3, 11, 20, 0.7);
          border: 1px solid var(--border);
          color: #cfe3f6;
          max-width: min(820px, 90vw);
          font-size: 13px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
          text-align: center;
        }
        .muted { color: #6b7f90; }
        .signature {
          font-size: 12px;
          color: var(--muted);
          text-align: center;
        }

        @media (max-width: 520px) {
          .row { gap: 8px; }
          .inputBox { width: 100%; }
          .primaryBtn { width: 100%; justify-content: center; }
          .links span { display: none; }
        }
      `}</style>
    </>
  );
}

