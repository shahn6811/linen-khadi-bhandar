import { useState, useEffect, useRef } from "react";
import {
  X,
  Upload,
  Camera,
  RotateCcw,
  Download,
  Trash2,
  Columns2,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { productTitle } from "./Edit.jsx";
import { hi } from "../shared/words.js";

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image-load-failed"));
    img.src = src;
  });
}

function drawContain(ctx, img, x, y, w, h) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const br = w / Math.max(1, h);
  let dw = w;
  let dh = h;
  if (ir > br) {
    dh = w / ir;
  } else {
    dw = h * ir;
  }
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  return { dx, dy, dw, dh };
}

function drawCover(ctx, img, x, y, w, h) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const br = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > br) {
    sw = sh * br;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = sw / br;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export function PhotoPreview({ p, brand, gallery, photo, setPhoto, onClose }) {
  const defaultMode = p.fabric ? "side" : "overlay";
  const defaultScale = p.fabric ? 0.5 : 0.68;
  const defaultPos = { x: 0, y: 12 };

  const [userUrl, setUserUrl] = useState("");
  const [mode, setMode] = useState(defaultMode);
  const [pos, setPos] = useState(defaultPos);
  const [scale, setScale] = useState(defaultScale);
  const [opacity, setOpacity] = useState(0.95);
  const [rotate, setRotate] = useState(0);
  const [blend, setBlend] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const dialogRef = useRef(null);
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const closeBtnRef = useRef(null);
  const urlRef = useRef("");

  const activeSrc = gallery[photo] || p.image;
  const title = productTitle(p);

  const clearPhoto = () => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = "";
    }
    setUserUrl("");
    setErr("");
  };

  useEffect(() => {
    return () => {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = "";
      }
    };
  }, []);

  useEffect(() => {
    const before = document.activeElement;
    closeBtnRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll(
          "button,input,select,textarea,a[href],[tabindex]:not([tabindex='-1'])",
        ),
      ).filter((el) => !el.disabled && el.getClientRects().length);
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (
        !dialogRef.current.contains(document.activeElement) ||
        document.activeElement === (e.shiftKey ? first : last)
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [onClose]);

  function onFile(file) {
    if (!file) return;
    setErr("");
    if (file.type && !ALLOWED_TYPES.has(file.type)) {
      setErr("Please choose a JPG, PNG, or WebP photo.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setErr("Photo is too large. Please pick one under 20 MB.");
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const next = URL.createObjectURL(file);
    urlRef.current = next;
    setUserUrl(next);
  }

  function resetTransform() {
    setPos(defaultPos);
    setScale(defaultScale);
    setOpacity(0.95);
    setRotate(0);
    setBlend(false);
  }

  function onPointerDown(e) {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: pos.x,
      oy: pos.y,
      w: rect.width,
      h: rect.height,
    };
  }

  function onPointerMove(e) {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = ((e.clientX - d.sx) / d.w) * 100;
    const dy = ((e.clientY - d.sy) / d.h) * 100;
    setPos({
      x: clamp(d.ox + dx, -45, 45),
      y: clamp(d.oy + dy, -45, 45),
    });
  }

  function onPointerEnd(e) {
    if (dragRef.current?.id === e.pointerId) {
      dragRef.current = null;
    }
  }

  function onOverlayKey(e) {
    const step = e.shiftKey ? 6 : 2;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPos((v) => ({ ...v, x: clamp(v.x - step, -45, 45) }));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPos((v) => ({ ...v, x: clamp(v.x + step, -45, 45) }));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setPos((v) => ({ ...v, y: clamp(v.y - step, -45, 45) }));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setPos((v) => ({ ...v, y: clamp(v.y + step, -45, 45) }));
    }
  }

  async function downloadPreview() {
    if (!userUrl || !activeSrc || saving) return;
    setSaving(true);
    setErr("");
    try {
      const [userImg, prodImg] = await Promise.all([
        loadImg(userUrl),
        loadImg(activeSrc),
      ]);
      const canvas = document.createElement("canvas");
      const W = 900;
      const H = 1125;
      const footH = 76;
      const stageH = H - footH;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-canvas");

      ctx.fillStyle = "#f1eee7";
      ctx.fillRect(0, 0, W, stageH);

      if (mode === "side") {
        const pad = 20;
        const gap = 14;
        const paneW = (W - pad * 2 - gap) / 2;
        const paneH = stageH - pad * 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(pad, pad, paneW, paneH);
        ctx.clip();
        drawCover(ctx, userImg, pad, pad, paneW, paneH);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(pad + paneW + gap, pad, paneW, paneH);
        ctx.clip();
        drawCover(ctx, prodImg, pad + paneW + gap, pad, paneW, paneH);
        ctx.restore();
      } else {
        drawContain(ctx, userImg, 0, 0, W, stageH);
        const cx = W / 2 + (pos.x / 100) * W;
        const cy = stageH / 2 + (pos.y / 100) * stageH;
        const boxW = W * scale;
        const boxH = stageH * scale;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((rotate * Math.PI) / 180);
        ctx.globalAlpha = opacity;
        ctx.globalCompositeOperation = blend ? "multiply" : "source-over";
        drawContain(ctx, prodImg, -boxW / 2, -boxH / 2, boxW, boxH);
        ctx.restore();
      }

      ctx.fillStyle = "#fffcf7";
      ctx.fillRect(0, stageH, W, footH);
      ctx.fillStyle = "#e3d9ce";
      ctx.fillRect(0, stageH, W, 1);
      ctx.fillStyle = "#2c211c";
      ctx.font = "600 22px Georgia, serif";
      ctx.textBaseline = "middle";
      const label = `${brand || "Linen Khadi Bhandar"} · ${title}`;
      ctx.fillText(label.slice(0, 60), 28, stageH + footH / 2);

      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) throw new Error("blob-failed");
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `lkb-preview-${p.id}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 3000);
    } catch {
      setErr("Could not save preview image. Please try another photo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="pvBackdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="pvDialog"
        role="dialog"
        aria-modal="true"
        aria-label={p.fabric ? "Match with your photo" : "Preview on your photo"}
      >
        <div className="pvHead">
          <div>
            <h3>
              {p.fabric ? "Match with your photo" : "Preview on your photo"}
            </h3>
            <p className="pvSub">{title}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="pvClose"
            aria-label="Close photo preview"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <p className="pvPrivacy">
          <ShieldCheck size={15} />
          <span>Your photo stays on your device — never uploaded.</span>
        </p>

        <div className="pvModes" role="group" aria-label="Preview mode">
          <button
            type="button"
            aria-pressed={mode === "overlay"}
            className={mode === "overlay" ? "active" : ""}
            onClick={() => setMode("overlay")}
          >
            <Layers size={15} /> Overlay
          </button>
          <button
            type="button"
            aria-pressed={mode === "side"}
            className={mode === "side" ? "active" : ""}
            onClick={() => setMode("side")}
          >
            <Columns2 size={15} /> Side by side
          </button>
        </div>

        {!userUrl ? (
          <div className="pvEmpty">
            <img className="pvEmptyThumb" src={activeSrc} alt={title} />
            <p>
              {p.fabric
                ? "Add a photo of yourself to compare this fabric colour against your skin tone."
                : "Add a photo of yourself to position this product over it."}
            </p>
            <div className="pvUploadRow">
              <label className="primary pvPick">
                <Upload size={16} /> Choose photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    onFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              <label className="outline pvPick">
                <Camera size={16} /> Take photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="user"
                  onChange={(e) => {
                    onFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <small className="pvHint">JPG, PNG or WebP · up to 20 MB</small>
          </div>
        ) : mode === "side" ? (
          <div className="pvSide" ref={stageRef}>
            <figure>
              <img
                src={userUrl}
                alt="Your photo"
                onError={() => {
                  clearPhoto();
                  setErr("Could not read this photo. Please try a JPG, PNG, or WebP.");
                }}
              />
              <figcaption>Your photo</figcaption>
            </figure>
            <figure>
              <img src={activeSrc} alt={title} />
              <figcaption>{title}</figcaption>
            </figure>
          </div>
        ) : (
          <div className="pvStageWrap">
            <div className="pvStage" ref={stageRef}>
              <img
                className="pvUser"
                src={userUrl}
                alt="Your photo"
                draggable={false}
                onError={() => {
                  clearPhoto();
                  setErr("Could not read this photo. Please try a JPG, PNG, or WebP.");
                }}
              />
              <div
                role="group"
                tabIndex={0}
                aria-label="Drag product to reposition"
                className={`pvOverlay${blend ? " blend" : ""}`}
                style={{
                  width: `${Math.round(scale * 100)}%`,
                  height: `${Math.round(scale * 100)}%`,
                  opacity,
                  transform: `translate(-50%, -50%) translate(${pos.x}%, ${pos.y}%) rotate(${rotate}deg)`,
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onKeyDown={onOverlayKey}
              >
                <img src={activeSrc} alt="" draggable={false} />
              </div>
            </div>
            <small className="pvDragTip">
              {hi
                ? "उत्पाद को खींचकर सही जगह रखें (या कीबोर्ड तीर दबाएँ)।"
                : "Drag the product to reposition (or use arrow keys)."}
            </small>
          </div>
        )}

        {err && (
          <p className="pvError" role="alert">
            {err}
          </p>
        )}

        {gallery.length > 1 && (
          <div className="pvThumbs" aria-label="Choose product photo">
            {gallery.map((url, i) => (
              <button
                type="button"
                key={i}
                aria-label={"Photo " + (i + 1)}
                aria-pressed={photo === i}
                className={photo === i ? "current" : ""}
                onClick={() => setPhoto(i)}
              >
                <img src={url} alt="" />
              </button>
            ))}
          </div>
        )}

        {userUrl && mode === "overlay" && (
          <div className="pvControls">
            <label>
              <span>Size</span>
              <input
                type="range"
                min="0.25"
                max="1.5"
                step="0.01"
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
              />
              <output>{Math.round(scale * 100)}%</output>
            </label>
            <label>
              <span>Opacity</span>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.01"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
              <output>{Math.round(opacity * 100)}%</output>
            </label>
            <label>
              <span>Rotate</span>
              <input
                type="range"
                min="-30"
                max="30"
                step="1"
                value={rotate}
                onChange={(e) => setRotate(Number(e.target.value))}
              />
              <output>{rotate}°</output>
            </label>
            <div className="pvToggleRow">
              <button
                type="button"
                className={`pvChip${blend ? " active" : ""}`}
                aria-pressed={blend}
                onClick={() => setBlend((b) => !b)}
              >
                Blend white background
              </button>
              <button
                type="button"
                className="pvChip"
                onClick={resetTransform}
              >
                <RotateCcw size={14} /> Reset
              </button>
            </div>
          </div>
        )}

        {userUrl && (
          <div className="pvActions">
            <label className="outline pvPick">
              <Upload size={15} /> Change photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              className="outline"
              onClick={clearPhoto}
            >
              <Trash2 size={15} /> Remove photo
            </button>
            <button
              type="button"
              className="primary"
              disabled={saving}
              onClick={downloadPreview}
            >
              <Download size={15} /> {saving ? "Saving…" : "Save preview"}
            </button>
          </div>
        )}

        <p className="pvNote">
          Manual visual preview for colour &amp; styling — not AI fitting.
        </p>
      </div>
    </div>
  );
}
