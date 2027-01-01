import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadLora } from "@remotion/google-fonts/Lora";
import { loadFont as loadOswald } from "@remotion/google-fonts/Oswald";
import data from "./data-cl.json";

// Video (Spotify Canvas ya da kullanicinin verdigi video) tam ekran + zamanli soz satirlari + sol altta bilgi.
// Soz metni burada YOK: data.lines kullanicinin kendi dosyasindan gelir (src/lyricsSong.js).

const { fontFamily: mont } = loadMontserrat("normal", { weights: ["600", "800", "900"], subsets: ["latin", "latin-ext"] });
const { fontFamily: serif } = loadLora("italic", { weights: ["600"], subsets: ["latin", "latin-ext"] });
const { fontFamily: osw } = loadOswald("normal", { weights: ["500", "700"], subsets: ["latin", "latin-ext"] });

type Line = { t: number; end: number; text: string };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;
const shadow = "0 3px 18px rgba(0,0,0,0.8), 0 0 4px rgba(0,0,0,0.65)";

// Kelime zamanlari: satir suresi harf sayisina gore paylastirilir
const words = (l: Line) => {
  const list = l.text.split(/\s+/).filter(Boolean);
  const total = list.reduce((a, w) => a + w.length + 1, 0);
  const span = (l.end - l.t) * 0.85;
  let acc = 0;
  return list.map((w) => {
    const s = l.t + (span * acc) / total;
    acc += w.length + 1;
    return { w, s, e: l.t + (span * acc) / total };
  });
};

export const CanvasLyrics: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const DUR = data.durationSeconds as number;
  const style = String(data.style);
  const lines = data.lines as Line[];
  const accent = `hsl(${data.hue}, 92%, 66%)`;
  const idx = lines.findIndex((l) => t >= l.t && t < l.end);
  const line = idx >= 0 ? lines[idx] : null;
  const prev = idx > 0 ? lines[idx - 1] : null;
  const enter = line ? ease((t - line.t) / 0.28) : 0;
  const size = line && line.text.length > 34 ? 0.84 : 1;
  const badgeIn = ease((t - 0.4) / 0.6);
  const fadeOut = clamp((t - (DUR - 0.3)) / 0.3);

  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: mont }}>
      <Audio src={staticFile("cl-audio.wav")} />
      <OffthreadVideo src={staticFile("cl-video.mp4")} muted style={{ width: 1080, height: 1920, objectFit: "cover" }} />
      <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.32) 34%, rgba(0,0,0,0) 56%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.25) 0%, transparent 58%)" }} />

      {/* Sozler tam merkezde: x=540, y=960; satir sayisi degisse de ortasi sabit. */}
      {line && style === "sade" ? (
        <div style={{ position: "absolute", left: 90, width: 900, top: "50%", transform: "translateY(-50%)", textAlign: "center" }}>
          {prev ? <div style={{ position: "absolute", bottom: "calc(100% + 20px)", width: "100%", fontWeight: 600, fontSize: 36, color: "#fff", opacity: 0.4 * (1 - enter * 0.3), textShadow: shadow }}>{prev.text}</div> : null}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 18, fontWeight: 800, fontSize: 70 * size, lineHeight: 1.16, opacity: enter }}>
            {words(line).map((w, i) => (
              <span key={i} style={{ color: t >= w.s && t < w.e ? accent : "#fff", opacity: t >= w.s ? 1 : 0.38, textShadow: shadow }}>{w.w}</span>
            ))}
          </div>
        </div>
      ) : null}

      {line && style === "kutu" ? (
        <div style={{ position: "absolute", left: 90, width: 900, top: "50%", transform: "translateY(-50%)", display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 8, rowGap: 10, fontWeight: 900, fontSize: 66 * size, textTransform: "uppercase", opacity: enter, scale: String(0.94 + 0.06 * enter) }}>
          {words(line).map((w, i) => {
            const on = t >= w.s && t < w.e;
            return (
              <span key={i} lang="tr" style={{ padding: "2px 16px", borderRadius: 16, background: on ? accent : "transparent", color: on ? "#0b0b10" : "#fff", textShadow: on ? "none" : shadow }}>{w.w.toLocaleUpperCase("tr-TR")}</span>
            );
          })}
        </div>
      ) : null}

      {line && style === "zarif" ? (
        <div style={{ position: "absolute", left: 90, width: 900, top: "50%", transform: "translateY(-50%)", textAlign: "center", opacity: enter, filter: `blur(${(1 - enter) * 8}px)` }}>
          <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: 80 * size, lineHeight: 1.25, letterSpacing: -0.5, textWrap: "balance", color: "#fff", textShadow: shadow }}>{line.text}</div>
          <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", top: "calc(100% + 24px)", height: 3, borderRadius: 3, width: 40 + 180 * clamp((t - line.t) / (line.end - line.t)), background: accent, opacity: 0.85 }} />
        </div>
      ) : null}

      {/* sol alt bilgi: TikTok aciklama alaninin ustunde */}
      <div style={{ position: "absolute", left: 60, right: 160, top: 1350, display: "flex", gap: 22, opacity: badgeIn, translate: `${(1 - badgeIn) * -40}px 0px` }}>
        <div style={{ width: 9, borderRadius: 5, background: accent }} />
        <div style={{ textShadow: shadow, color: "#fff", minWidth: 0 }}>
          <div style={{ fontFamily: osw, fontWeight: 700, fontSize: 62, lineHeight: 1.1, letterSpacing: 1 }}>{data.badge.big}</div>
          {data.badge.small ? <div style={{ fontWeight: 600, fontSize: 30, marginTop: 2, color: accent }}>{data.badge.small}</div> : null}
          <div style={{ fontWeight: 600, fontSize: 30, marginTop: 8, opacity: 0.92, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {String(data.title)} · {String(data.artist)}
          </div>
        </div>
      </div>

      <div style={{ position: "absolute", left: 60, top: 150, fontFamily: osw, fontWeight: 500, fontSize: 24, letterSpacing: 5, color: "rgba(255,255,255,0.72)", textShadow: shadow }}>@YENISARKILARIM</div>
      <AbsoluteFill style={{ background: "#000", opacity: fadeOut }} />
    </AbsoluteFill>
  );
};
