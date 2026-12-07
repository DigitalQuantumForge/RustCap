import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, KeyboardEvent, ReactNode } from "react";
import Accounts from "./accounts";
import "./index.css";

type Screen =
  | "auth" | "components" | "uac" | "antivirus" | "defender" | "success" | "main";
type Tab =
  | "home" | "mods" | "workshop" | "layers" | "images" | "cloud"
  | "downloads" | "security" | "settings";

interface Comp { name: string; size: string; status: "pending" | "loading" | "done" }
interface Av { name: string; status: "scanning" | "detected" | "clean" }
interface Def { path: string; status: "pending" | "active" | "done" }
interface Mod {
  id: number; name: string; author: string; cat: string;
  size: number; dl: number; hues: [string, string]; desc: string;
}
interface Download { id: number; name: string; progress: number; status: "downloading" | "done" }
interface Cross {
  dot: boolean; outline: boolean; size: number; gap: number; len: number;
  thick: number; opacity: number; rot: number; color: string;
}
interface Layer { id: number; name: string; hue: string; opacity: number; visible: boolean; blend: string }
interface Img { id: number; name: string; size: string; url: string | null; hues: [string, string] }
interface CloudBuild {
  id: number; name: string; size: number; progress: number;
  state: "idle" | "syncing" | "synced"; updated: string;
}
interface Check { id: string; label: string; hint: string; state: "idle" | "running" | "pass" | "warn" }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const now = () => new Date().toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" });

async function invokeSafe<T>(
  cmd: string, args: Record<string, unknown> | undefined, fallback: T
): Promise<T> {
  if (!isTauri) return fallback;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<T>(cmd, args);
  } catch {
    return fallback;
  }
}

const COMPS: [string, string][] = [
  ["aurora-core.dll", "2.4 MB"], ["ui-renderer.exe", "8.1 MB"],
  ["kernel-module.sys", "1.2 MB"], ["graphics-engine.dll", "12.7 MB"],
  ["network-service.exe", "3.5 MB"], ["security-guard.dll", "1.8 MB"],
  ["plugin-loader.exe", "4.2 MB"], ["config-manager.dll", "0.9 MB"],
  ["update-agent.exe", "2.1 MB"], ["telemetry-service.dll", "1.5 MB"],
];
const AVS: [string, string][] = [
  ["Windows Defender", "detected"], ["Kaspersky Security", "clean"],
  ["Avast Antivirus", "clean"], ["ESET NOD32", "clean"], ["Dr.Web", "clean"],
];
const PATHS = [
  "C:\\Windows\\System32\\Aurora Launcher\\aurora-os.exe",
  "C:\\Windows\\System32\\Aurora Launcher",
  "C:\\ProgramData\\AuroraLauncher",
];
const MODS: Mod[] = [
  { id: 1, name: "VEX REDUX", author: "VEX FAMQ", cat: "Редукс", size: 412, dl: 18400, hues: ["#22d3ee", "#8b5cf6"], desc: "Полный редукс графики: таймциклы, освещение, погода и пост-обработка." },
  { id: 2, name: "REDAN", author: "redan.team", cat: "Редукс", size: 288, dl: 15200, hues: ["#ef4444", "#1a1a28"], desc: "Агрессивный контрастный редукс с красными акцентами." },
  { id: 3, name: "PANAMERA V4", author: "panam", cat: "Редукс", size: 301, dl: 12900, hues: ["#f59e0b", "#8b5cf6"], desc: "Кинематографичная картинка с тёплым грейдом." },
  { id: 4, name: "ASHES", author: "ashes", cat: "Редукс", size: 265, dl: 11400, hues: ["#6b7280", "#22d3ee"], desc: "Пепельная палитра и приглушённые неоны." },
  { id: 5, name: "TULLER", author: "tuller", cat: "Ганпак", size: 198, dl: 9800, hues: ["#10b981", "#1a1a28"], desc: "Ганпак с переработанными моделями и звуками." },
  { id: 6, name: "TREEPSZIE GLOW", author: "treepszie", cat: "Ганпак", size: 176, dl: 8600, hues: ["#ec4899", "#8b5cf6"], desc: "Белое свечение стволов и трассеры." },
  { id: 7, name: "GUCCI NOIR V2", author: "gucci", cat: "Ганпак", size: 204, dl: 7900, hues: ["#111827", "#ec4899"], desc: "Чёрная серия с розовой подсветкой." },
  { id: 8, name: "ERD", author: "erd", cat: "Карта", size: 342, dl: 6700, hues: ["#f59e0b", "#ef4444"], desc: "Расширенная карта города." },
  { id: 9, name: "KUKANKA V2", author: "kukanka", cat: "Звук", size: 96, dl: 5400, hues: ["#22d3ee", "#10b981"], desc: "Пакет звуков окружения." },
];
const DEFAULT_CROSS: Cross = { dot: true, outline: true, size: 14, gap: 6, len: 14, thick: 2, opacity: 90, rot: 0, color: "#22d3ee" };
const SEED_LAYERS: Layer[] = [
  { id: 1, name: "Базовый грейд", hue: "#8b5cf6", opacity: 80, visible: true, blend: "normal" },
  { id: 2, name: "Неоновые блики", hue: "#22d3ee", opacity: 55, visible: true, blend: "screen" },
  { id: 3, name: "Тени и контраст", hue: "#111827", opacity: 45, visible: true, blend: "multiply" },
  { id: 4, name: "Розовый bloom", hue: "#ec4899", opacity: 35, visible: false, blend: "overlay" },
];
const SEED_IMGS: Img[] = [
  { id: 1, name: "aurora_sky_01.dds", size: "2.1 MB", url: null, hues: ["#22d3ee", "#8b5cf6"] },
  { id: 2, name: "neon_grid_02.dds", size: "1.4 MB", url: null, hues: ["#ec4899", "#1a1a28"] },
  { id: 3, name: "asphalt_night.dds", size: "3.2 MB", url: null, hues: ["#374151", "#111827"] },
  { id: 4, name: "sunset_grade.dds", size: "1.8 MB", url: null, hues: ["#f59e0b", "#ef4444"] },
  { id: 5, name: "chrome_reflect.dds", size: "2.6 MB", url: null, hues: ["#9ca3af", "#22d3ee"] },
  { id: 6, name: "acid_fog.dds", size: "0.9 MB", url: null, hues: ["#10b981", "#1a1a28"] },
];
const SEED_CLOUD: CloudBuild[] = [
  { id: 1, name: "VEX REDUX • профиль", size: 412, progress: 100, state: "synced", updated: "09:41" },
  { id: 2, name: "Мастерская • прицелы", size: 24, progress: 100, state: "synced", updated: "12:05" },
  { id: 3, name: "Слои • черновик", size: 68, progress: 0, state: "idle", updated: "не синхронизировано" },
];
const SEED_CHECKS: Check[] = [
  { id: "excl", label: "Исключения Defender", hint: "Пути приложения в белом списке", state: "idle" },
  { id: "hash", label: "Целостность компонентов", hint: "SHA-256 модулей сборки", state: "idle" },
  { id: "sig", label: "Подпись драйвера ядра", hint: "kernel-module.sys • тестовая подпись", state: "idle" },
  { id: "net", label: "Сетевой канал обновлений", hint: "TLS 1.3 • сертификат валиден", state: "idle" },
  { id: "perm", label: "Права на системные папки", hint: "Запись в целевую папку", state: "idle" },
];
const DISCORD_PATH =
  "M8.5 14.5c-.8 0-1.5-.8-1.5-1.8s.7-1.8 1.5-1.8 1.5.8 1.5 1.8-.7 1.8-1.5 1.8z" +
  "m7 0c-.8 0-1.5-.8-1.5-1.8s.7-1.8 1.5-1.8 1.5.8 1.5 1.8-.7 1.8-1.5 1.8z" +
  "M12 3c-4 0-7.5 1.6-9 4.2C1.6 10 1 13.4 1.3 16.8c1.8 1.4 3.7 2.3 5.6 2.8l1-1.7" +
  "c-.9-.3-1.7-.7-2.4-1.2l.5-.4c3.9 1.8 8.1 1.8 12 0l.5.4c-.7.5-1.5.9-2.4 1.2l1 1.7" +
  "c1.9-.5 3.8-1.4 5.6-2.8.3-3.4-.3-6.8-1.7-9.6C19.5 4.6 16 3 12 3z";
const SHIELD_CHECK =
  "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04" +
  "A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622" +
  " 0-1.042-.133-2.052-.382-3.016z";

const ART_CSS = `
.cat-card{position:relative;overflow:hidden}
.cat-art{position:absolute;right:6px;top:8px;width:52%;height:64%;pointer-events:none}
.mod-cover,.tile-cover,.drawer-cover{position:relative;overflow:hidden;background:#101014}
.mod-cover svg,.tile-cover svg,.drawer-cover svg,.hero-art svg{position:absolute;inset:0;width:100%;height:100%}
`;
const slice: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
const GUN = "M8 26h44l5-5h8v5h7v6h-11l-3 5h-8l-3-5H26l-3 6h-6l2-6H8z";

function Guns({ rows, accent }: { rows: [number, string][]; accent?: string }) {
  return (
    <g>
      {rows.map(([y, c], i) => (
        <g key={i} transform={`translate(14 ${y}) scale(0.92)`}>
          <path d={GUN} fill={c} />
          {accent && <rect x="30" y="26" width="6" height="9" fill={accent} />}
          {accent && <rect x="52" y="21" width="5" height="7" fill={accent} />}
        </g>
      ))}
    </g>
  );
}

function ModArt({ id }: { id: number }) {
  switch (id) {
    case 1:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#181410" />
          <polygon points="0,100 40,40 70,100" fill="#241c14" />
          <polygon points="60,100 100,30 160,100" fill="#2c2218" />
          <g transform="rotate(-6 20 46)">
            <text x="14" y="48" fill="#f2e3c2" fontSize="24" fontWeight="900" fontStyle="italic">VEX</text>
            <text x="60" y="44" fill="#f2e3c2" fontSize="24" fontWeight="900" fontStyle="italic">REDUX</text>
          </g>
          <circle cx="122" cy="72" r="14" fill="#120d09" />
          <circle cx="117" cy="70" r="2" fill="#c1121f" />
          <circle cx="127" cy="70" r="2" fill="#c1121f" />
        </svg>
      );
    case 2:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#efefef" />
          <polygon points="0,0 62,0 22,100 0,100" fill="#d81f26" />
          <circle cx="106" cy="42" r="20" fill="#f7f7f7" stroke="#111" strokeWidth="2" />
          <path d="M92 30q-6-8 2-10M105 24q0-10 8-8M118 30q8-6 8 2" stroke="#d81f26" strokeWidth="4" fill="none" />
          <circle cx="99" cy="40" r="3" fill="#111" />
          <circle cx="113" cy="40" r="3" fill="#111" />
          <circle cx="106" cy="48" r="4" fill="#d81f26" />
          <text x="8" y="88" fontSize="18" fontWeight="900" fill="#111">REDAN</text>
          <text x="88" y="88" fontSize="12" fontWeight="800" fill="#d81f26">REDUX</text>
        </svg>
      );
    case 3:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#241a33" />
          <rect y="62" width="160" height="38" fill="#170f22" />
          <path d="M18 72q10-14 34-14h30q20 0 26 14z" fill="#0d0913" />
          <circle cx="46" cy="74" r="6" fill="#050308" />
          <circle cx="94" cy="74" r="6" fill="#050308" />
          <circle cx="122" cy="34" r="12" fill="#e8d9c8" />
          <path d="M104 64q18-16 36 0z" fill="#6b4fa0" />
          <path d="M118 50l4 9 4-9z" fill="#fff" />
          <text x="10" y="30" fontSize="14" fontWeight="900" fill="#e8d9c8">PANAMERA</text>
          <text x="10" y="46" fontSize="13" fontWeight="900" fill="#ec4899">REDUX</text>
        </svg>
      );
    case 4:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#0e0e0e" />
          <rect width="160" height="100" fill="#1a1a1a" opacity=".55" />
          <circle cx="80" cy="40" r="18" fill="#e6e6e6" />
          <circle cx="73" cy="38" r="3" fill="#111" />
          <circle cx="87" cy="38" r="3" fill="#111" />
          <path d="M70 50q10 6 20 0" stroke="#111" strokeWidth="2" fill="none" />
          <rect x="116" y="12" width="34" height="14" fill="#d81f26" />
          <text x="119" y="22" fontSize="8" fill="#fff" fontWeight="700">+FPS BOOST</text>
          <text x="14" y="86" fontSize="17" fontWeight="900" fill="#fff">ASHES</text>
          <text x="88" y="86" fontSize="12" fontWeight="800" fill="#8a8a8a">REDUX</text>
        </svg>
      );
    case 5:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#121212" />
          <polygon points="58,18 74,10 90,18 85,34 63,34" fill="none" stroke="#e6e6e6" strokeWidth="2" />
          <path d="M66 22l4 4 4-4M70 26v6" stroke="#e6e6e6" strokeWidth="2" fill="none" />
          <circle cx="118" cy="24" r="10" fill="#111" />
          <rect x="98" y="34" width="40" height="46" fill="#e6e6e6" />
          <rect x="98" y="40" width="40" height="6" fill="#111" />
          <rect x="98" y="52" width="40" height="6" fill="#111" />
          <rect x="98" y="64" width="40" height="6" fill="#111" />
          <text x="12" y="86" fontSize="16" fontWeight="900" fill="#fff">TULLER</text>
          <text x="86" y="86" fontSize="11" fontWeight="800" fill="#8a8a8a">REDUX</text>
        </svg>
      );
    case 6:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#4a3b63" />
          <Guns rows={[[8, "#f5f5f5"], [36, "#f5f5f5"], [64, "#f5f5f5"]]} />
          <text x="10" y="96" fontSize="8" fill="#d8ccf7" fontWeight="700">TREEPSZIE GLOW WHITE</text>
        </svg>
      );
    case 7:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#0c0c0e" />
          <Guns rows={[[8, "#9a9a9a"], [36, "#9a9a9a"], [64, "#9a9a9a"]]} accent="#d81f26" />
          <text x="10" y="96" fontSize="8" fill="#8a8a8a" fontWeight="700">GUCCI NOIR V2</text>
        </svg>
      );
    case 8:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#160b0b" />
          <polygon points="110,18 152,18 130,84" fill="#2a1212" />
          <text x="14" y="54" fontSize="34" fontWeight="900" fill="#c1121f" fontStyle="italic">ERD</text>
          <text x="14" y="70" fontSize="7" fill="#7a4a4a" letterSpacing="1">ENFANTS RICHES DEPRIMES</text>
        </svg>
      );
    default:
      return (
        <svg style={slice} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
          <rect width="160" height="100" fill="#1c1c1e" />
          <polygon points="0,100 50,30 100,100" fill="#2a2a2e" />
          <polygon points="70,100 120,20 160,100" fill="#232327" />
          <circle cx="88" cy="42" r="9" fill="#0a0a0c" />
          <path d="M76 48q12-16 24 0v34H76z" fill="#0a0a0c" />
          <text x="10" y="92" fontSize="12" fontWeight="800" fill="#c9c9c9">KUKANKA V2</text>
        </svg>
      );
  }
}

function HeroArt() {
  return (
    <svg style={slice} viewBox="0 0 1200 380" preserveAspectRatio="xMidYMid slice">
      <rect width="1200" height="380" fill="#191410" />
      <polygon points="0,380 180,120 360,380" fill="#241b13" />
      <polygon points="260,380 470,80 700,380" fill="#2b2016" />
      <polygon points="620,380 830,110 1060,380" fill="#241b13" />
      <polygon points="900,380 1080,150 1200,300 1200,380" fill="#2e2318" />
      <g transform="rotate(-7 600 150)">
        <text x="320" y="196" fontSize="150" fontWeight="900" fontStyle="italic" fill="#f2e3c2" letterSpacing="-6">VEX REDUX</text>
      </g>
      <circle cx="430" cy="150" r="52" fill="#15100b" />
      <circle cx="412" cy="142" r="7" fill="#c1121f" />
      <circle cx="448" cy="142" r="7" fill="#c1121f" />
      <path d="M360 380q10-140 70-160 60 20 70 160z" fill="#2a241d" />
      <path d="M414 214l16 34 16-34z" fill="#e8e2d6" />
      <rect x="424" y="222" width="12" height="60" fill="#191410" />
      <rect x="150" y="150" width="150" height="230" rx="40" fill="#b3202a" />
      <rect x="180" y="118" width="120" height="120" rx="30" fill="#d9a021" />
      <rect x="205" y="140" width="70" height="180" rx="20" fill="#8f1a20" />
      <rect x="150" y="232" width="150" height="26" fill="#7a151b" />
    </svg>
  );
}

function BlueprintArt({ kind }: { kind: number }) {
  return (
    <svg className="cat-art" viewBox="0 0 200 80" fill="none" stroke="rgba(255,255,255,.10)" strokeWidth="1.2">
      {kind === 0 && (<><path d="M10 62h120M10 62V20M30 62V34M50 62V26M70 62V40M90 62V30M110 62V22" /><circle cx="156" cy="34" r="16" /><path d="M156 18v32M140 34h32" /></>)}
      {kind === 1 && (<><path d="M12 34h90l10-8h16v8h14v12h-22l-6 10h-16l-6-10H52l-8 14H30l6-14H12z" /><path d="M152 22h30v36h-30zM158 22v10M176 22v10M152 40h30" /></>)}
      {kind === 2 && (<><path d="M20 30h70v14H56l-6 18H34l6-18H20z" /><circle cx="104" cy="37" r="7" /><path d="M130 22l42 8-42 8zM130 30h-14" /><circle cx="150" cy="58" r="10" /><circle cx="178" cy="58" r="10" /></>)}
      {kind === 3 && (<><circle cx="56" cy="40" r="26" /><circle cx="56" cy="40" r="14" /><path d="M56 14v-8M56 74v-8M30 40h-8M90 40h-8" /><path d="M56 40q14-18 26-6M56 40q-14 18-26 6M56 40q18 14 6 26M56 40q-18-14-6-26" /><path d="M108 62l18-20 14 12 20-26 16 18" /></>)}
    </svg>
  );
}

const RAIL_ICONS: Record<Tab, ReactNode> = {
  home: (<><path strokeWidth={2.2} d="M6.2 19c.4-6 1.4-11 2.9-13.4C10.6 7.6 11.6 11 12 14" /><path strokeWidth={2.2} d="M12 14c.4-4 1.4-8 2.9-10.4 1.5 2.4 2.5 7.4 2.9 15.4" /></>),
  mods: (<><rect x="4" y="4" width="6.6" height="6.6" rx="1.8" /><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.8" /><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.8" /><rect x="14.6" y="14.6" width="5.4" height="5.4" rx="1.6" /></>),
  workshop: (<><path d="M20.7 6.3a5 5 0 0 1-6.5 6.5L7.3 19.7a2.1 2.1 0 0 1-3-3l6.9-6.9a5 5 0 0 1 6.5-6.5l-2.9 2.9 2.5 2.5 2.9-2.9z" /><path d="M5 5l14 14" /><path d="M4 4l3.2.8L5.6 7.2 4 4z" /></>),
  layers: (<><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 12.5l9 5 9-5" /><path d="M3 17l9 5 9-5" /></>),
  images: (<><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4.5 17l5-5 4 4 3-3 3 3" /></>),
  cloud: <path d="M7 18a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 8.5 4 4 0 0 1 17.5 18H7z" />,
  downloads: (<><path d="M12 4v8M8.5 9.5L12 13l3.5-3.5" /><path d="M4 15h4l1.5 2h5L16 15h4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3z" /></>),
  security: (<><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" /><path d="M9 12l2.2 2.2L15.5 10" /></>),
  settings: (<><path d="M4 7h16M4 12h16M4 17h16" /><path d="M16 5v4M10 10v4M18 15v4" /></>),
};

function crossSvg(c: Cross): string {
  const o = c.opacity / 100, g = c.gap, l = c.len, t = c.thick;
  const line = (x1: number, y1: number, x2: number, y2: number, w: number, col: string, op: number) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
  const arms: [number, number, number, number][] = [
    [100, 100 - g - l, 100, 100 - g], [100, 100 + g, 100, 100 + g + l],
    [100 - g - l, 100, 100 - g, 100], [100 + g, 100, 100 + g + l, 100],
  ];
  let s = `<g transform="rotate(${c.rot} 100 100)">`;
  if (c.outline) for (const a of arms) s += line(...a, t + 2, "#000", o * 0.8);
  for (const a of arms) s += line(...a, t, c.color, o);
  if (c.dot) {
    if (c.outline) s += `<circle cx="100" cy="100" r="${t / 1.4 + 1}" fill="#000" opacity="${o * 0.8}"/>`;
    s += `<circle cx="100" cy="100" r="${t / 1.4}" fill="${c.color}" opacity="${o}"/>`;
  }
  return s + "</g>";
}

const grad = (h: [string, string]): CSSProperties => ({
  background: `linear-gradient(135deg, ${h[0]}, ${h[1]})`,
});

export default function App() {
  const [screen, setScreen] = useState<Screen>("auth");
  const [tab, setTab] = useState<Tab>("home");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState(false);
  const [discordBusy, setDiscordBusy] = useState(false);
  const [comps, setComps] = useState<Comp[]>([]);
  const [avs, setAvs] = useState<Av[]>([]);
  const [defs, setDefs] = useState<Def[]>([]);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [stats, setStats] = useState({ comp: 0, av: 0, exc: 0 });
  const [authMethod, setAuthMethod] = useState("Пароль");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Все");
  const [sort, setSort] = useState("popular");
  const [installed, setInstalled] = useState<number[]>([1]);
  const [downloads, setDownloads] = useState<Download[]>([{ id: 1, name: "VEX REDUX", progress: 100, status: "done" }]);
  const [drawerMod, setDrawerMod] = useState<number | null>(null);
  const [drawerImg, setDrawerImg] = useState<number | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [cross, setCross] = useState<Cross>(DEFAULT_CROSS);
  const [particles, setParticles] = useState(true);
  const [glow, setGlow] = useState(true);
  const [motion, setMotion] = useState(true);
  const [showArt, setShowArt] = useState(false);
  const [accent, setAccent] = useState("#8b5cf6");
  const [layers, setLayers] = useState<Layer[]>(SEED_LAYERS);
  const [dragLayer, setDragLayer] = useState<number | null>(null);
  const [imgs, setImgs] = useState<Img[]>(SEED_IMGS);
  const [imgQuery, setImgQuery] = useState("");
  const [cloud, setCloud] = useState<CloudBuild[]>(SEED_CLOUD);
  const [checks, setChecks] = useState<Check[]>(SEED_CHECKS);
  const [checksRunning, setChecksRunning] = useState(false);
  const [guard, setGuard] = useState(true);
  const rowRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(100);

  useEffect(() => {
    const t = setInterval(() => {
      setDownloads((d) => d.map((x) => x.status === "downloading" ? { ...x, progress: Math.min(100, x.progress + 5 + Math.random() * 9) } : x)
        .map((x) => x.status === "downloading" && x.progress >= 100 ? { ...x, status: "done" as const } : x));
      setCloud((c) => c.map((b) => b.state === "syncing" ? { ...b, progress: Math.min(100, b.progress + 4 + Math.random() * 8) } : b)
        .map((b) => b.state === "syncing" && b.progress >= 100 ? { ...b, state: "synced" as const, updated: now() } : b));
    }, 150);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") { setDrawerMod(null); setDrawerImg(null); setProfileOpen(false); }
      if (screen === "main" && e.ctrlKey) {
        const m: Record<string, Tab> = { "1": "home", "2": "mods", "3": "workshop", "4": "layers", "5": "images", "6": "cloud", "7": "downloads", "8": "security", "9": "settings" };
        if (m[e.key]) { e.preventDefault(); setTab(m[e.key]); }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [screen]);

  useEffect(() => {
    if (screen !== "components") return;
    let dead = false;
    (async () => {
      const list = await invokeSafe<[string, string][]>("get_components", undefined, COMPS);
      const items: Comp[] = list.map(([name, size]) => ({ name, size, status: "pending" }));
      setComps(items);
      for (let i = 0; i < items.length; i++) {
        if (dead) return;
        items[i] = { ...items[i], status: "loading" }; setComps([...items]);
        setStatus(`Загрузка ${items[i].name}...`); setProgress(((i + 1) / items.length) * 100);
        await sleep(280 + Math.random() * 320);
        items[i] = { ...items[i], status: "done" }; setComps([...items]);
      }
      setStatus("Все компоненты загружены"); await sleep(700);
      if (!dead) setScreen("uac");
    })();
    return () => { dead = true; };
  }, [screen]);

  useEffect(() => {
    if (screen !== "antivirus") return;
    let dead = false;
    (async () => {
      const list = await invokeSafe<[string, string][]>("scan_antiviruses", undefined, AVS);
      const items: Av[] = list.map(([name]) => ({ name, status: "scanning" }));
      setAvs(items);
      for (let i = 0; i < items.length; i++) {
        if (dead) return;
        setStatus(`Проверка ${items[i].name}...`); setProgress(((i + 1) / items.length) * 100);
        await sleep(450 + Math.random() * 350);
        items[i] = { ...items[i], status: list[i][1] as "detected" | "clean" }; setAvs([...items]);
      }
      setStatus(`Найдено: ${items.filter((a) => a.status === "detected").length} активных`);
      await sleep(800); if (!dead) setScreen("defender");
    })();
    return () => { dead = true; };
  }, [screen]);

  useEffect(() => {
    if (screen !== "defender") return;
    let dead = false;
    (async () => {
      const paths = await invokeSafe<string[]>("get_defender_paths", undefined, PATHS);
      const items: Def[] = paths.map((path) => ({ path, status: "pending" }));
      setDefs(items);
      for (let i = 0; i < items.length; i++) {
        if (dead) return;
        items[i] = { ...items[i], status: "active" }; setDefs([...items]);
        setStatus(`Добавление: ${items[i].path}`); setProgress(((i + 1) / items.length) * 100);
        await invokeSafe("add_defender_exclusion", { path: items[i].path }, null);
        await sleep(300 + Math.random() * 250);
        items[i] = { ...items[i], status: "done" }; setDefs([...items]);
      }
      setStatus("Все исключения добавлены");
      setStats({ comp: COMPS.length, av: AVS.length, exc: paths.length });
      await sleep(700); if (!dead) setScreen("success");
    })();
    return () => { dead = true; };
  }, [screen]);

  const login = async () => {
    const ok = await invokeSafe<boolean>("verify_password", { password }, password === "aurora2026");
    if (ok) { setErr(false); setAuthMethod("Пароль"); setScreen("components"); }
    else { setErr(true); setTimeout(() => setErr(false), 450); }
  };

  const discord = () => {
    setDiscordBusy(true);
    setTimeout(() => { setDiscordBusy(false); setAuthMethod("Discord"); setScreen("components"); }, 1200);
  };

  const install = (m: Mod) => {
    if (installed.includes(m.id)) return;
    setInstalled((p) => [...p, m.id]);
    setDownloads((p) => [...p, { id: m.id, name: m.name, progress: 0, status: "downloading" }]);
    setToast({ msg: `Загрузка: ${m.name}` });
  };

  const uninstall = (m: Mod) => {
    setInstalled((p) => p.filter((i) => i !== m.id));
    setDownloads((p) => p.filter((d) => d.id !== m.id));
    setToast({
      msg: `Удалено: ${m.name}`,
      undo: () => {
        setInstalled((p) => [...p, m.id]);
        setDownloads((p) => [...p, { id: m.id, name: m.name, progress: 100, status: "done" }]);
        setToast(null);
      },
    });
  };

  const exportCross = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${crossSvg(cross)}</svg>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = "aurora-crosshair.svg"; a.click(); URL.revokeObjectURL(a.href);
    setToast({ msg: "Прицел экспортирован в SVG" });
  };

  const randomCross = () => setCross({
    dot: Math.random() > 0.3, outline: Math.random() > 0.4,
    size: 8 + Math.round(Math.random() * 20), gap: Math.round(Math.random() * 18),
    len: 6 + Math.round(Math.random() * 24), thick: 1 + Math.round(Math.random() * 5),
    opacity: 50 + Math.round(Math.random() * 50), rot: Math.round(Math.random() * 90),
    color: ["#22d3ee", "#8b5cf6", "#ec4899", "#10b981", "#f59e0b"][Math.floor(Math.random() * 5)],
  });

  const set = (k: keyof Cross, v: Cross[keyof Cross]) => setCross((c) => ({ ...c, [k]: v }) as Cross);
  const patchLayer = (id: number, patch: Partial<Layer>) => setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const addLayer = () => {
    const id = nextId.current++;
    const hues = ["#22d3ee", "#8b5cf6", "#ec4899", "#10b981", "#f59e0b"];
    setLayers((ls) => [...ls, { id, name: `Слой ${ls.length + 1}`, hue: hues[ls.length % hues.length], opacity: 60, visible: true, blend: "screen" }]);
    setToast({ msg: "Слой добавлен" });
  };

  const delLayer = (id: number) => {
    const idx = layers.findIndex((l) => l.id === id);
    const item = layers[idx];
    setLayers((ls) => ls.filter((l) => l.id !== id));
    setToast({
      msg: `Слой удалён: ${item.name}`,
      undo: () => { setLayers((ls) => { const c = [...ls]; c.splice(Math.min(idx, c.length), 0, item); return c; }); setToast(null); },
    });
  };

  const moveLayer = (id: number, dir: -1 | 1) => setLayers((ls) => {
    const i = ls.findIndex((l) => l.id === id); const j = i + dir;
    if (j < 0 || j >= ls.length) return ls;
    const c = [...ls]; [c[i], c[j]] = [c[j], c[i]]; return c;
  });

  const dropLayer = (targetId: number) => {
    if (dragLayer === null || dragLayer === targetId) return;
    setLayers((ls) => {
      const from = ls.findIndex((l) => l.id === dragLayer);
      const to = ls.findIndex((l) => l.id === targetId);
      const c = [...ls]; const [moved] = c.splice(from, 1); c.splice(to, 0, moved); return c;
    });
    setDragLayer(null);
  };

  const uploadImgs = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 8);
    if (files.length === 0) return;
    const added: Img[] = files.map((f) => ({
      id: nextId.current++, name: f.name,
      size: `${(f.size / 1024 / 1024).toFixed(1)} MB`,
      url: URL.createObjectURL(f), hues: ["#8b5cf6", "#22d3ee"],
    }));
    setImgs((p) => [...added, ...p]);
    setToast({ msg: `Загружено файлов: ${added.length}` });
    e.target.value = "";
  };

  const delImg = (id: number) => {
    const idx = imgs.findIndex((i) => i.id === id);
    const item = imgs[idx];
    setImgs((p) => p.filter((i) => i.id !== id));
    setDrawerImg(null);
    setToast({
      msg: `Удалено: ${item.name}`,
      undo: () => { setImgs((p) => { const c = [...p]; c.splice(Math.min(idx, c.length), 0, item); return c; }); setToast(null); },
    });
  };

  const syncOne = (id: number) => setCloud((c) => c.map((b) => (b.id === id ? { ...b, state: "syncing", progress: 0 } : b)));
  const syncAll = () => setCloud((c) => c.map((b) => ({ ...b, state: "syncing", progress: 0 })));

  const runChecks = async () => {
    setChecksRunning(true);
    for (const c of SEED_CHECKS) {
      setChecks((p) => p.map((x) => (x.id === c.id ? { ...x, state: "running" } : x)));
      await sleep(420 + Math.random() * 300);
      const warn = c.id === "sig" || (c.id === "excl" && !guard);
      setChecks((p) => p.map((x) => (x.id === c.id ? { ...x, state: warn ? "warn" : "pass" } : x)));
    }
    setChecksRunning(false);
    setToast({ msg: "Проверка безопасности завершена" });
  };

  const exportReport = () => {
    const report = { app: "Aurora OS", version: "2.5.0", generated: new Date().toISOString(), guard, checks: checks.map(({ id, label, state }) => ({ id, label, state })) };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    a.download = "aurora-security-report.json"; a.click(); URL.revokeObjectURL(a.href);
    setToast({ msg: "Отчёт сохранён" });
  };

  const filtered = useMemo(() => {
    let r = MODS.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()) && (cat === "Все" || m.cat === cat));
    if (sort === "name") r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "size") r = [...r].sort((a, b) => b.size - a.size);
    else r = [...r].sort((a, b) => b.dl - a.dl);
    return r;
  }, [query, cat, sort]);

  const filteredImgs = useMemo(() => imgs.filter((i) => i.name.toLowerCase().includes(imgQuery.toLowerCase())), [imgs, imgQuery]);
  const dMod = MODS.find((m) => m.id === drawerMod) ?? null;
  const dImg = imgs.find((i) => i.id === drawerImg) ?? null;
  const usedMB = cloud.reduce((s, b) => s + b.size, 0);

  const rail: { id: Tab; label: string; key: string }[] = [
    { id: "home", label: "Главная", key: "Ctrl 1" },
    { id: "mods", label: "Моды", key: "Ctrl 2" },
    { id: "workshop", label: "Мастерская", key: "Ctrl 3" },
    { id: "layers", label: "Слои", key: "Ctrl 4" },
    { id: "images", label: "Изображения", key: "Ctrl 5" },
    { id: "cloud", label: "Облако", key: "Ctrl 6" },
    { id: "downloads", label: "Загрузки", key: "Ctrl 7" },
    { id: "security", label: "Безопасность", key: "Ctrl 8" },
    { id: "settings", label: "Настройки", key: "Ctrl 9" },
  ];

  const railButton = (r: { id: Tab; label: string; key: string }) => (
    <button key={r.id} className={`rail-btn ${tab === r.id ? "active" : ""}`} onClick={() => setTab(r.id)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        {RAIL_ICONS[r.id]}
      </svg>
      <span className="rail-tip">{r.label}<span className="rail-key">{r.key}</span></span>
    </button>
  );

  const cover = (m: Mod) =>
    showArt ? <ModArt id={m.id} /> : <span>{m.name[0]}</span>;

  if (screen !== "main") {
    return (
      <div className="splash-stage">
        <div className="window">
          {particles && [0, 1, 2, 3, 4].map((i) => <div key={i} className="particle" />)}

          {screen === "auth" && (
            <div className="screen active">
              <div className="top-logo">
                <div className="top-logo-text">Aurora OS</div>
                <div className="top-logo-sub">Tools for creating custom OS</div>
              </div>
              <div className="auth-container">
                <h1 className="auth-title">Добро пожаловать</h1>
                <p className="auth-subtitle">Войдите, чтобы продолжить</p>
                <button className="discord-btn" onClick={discord} disabled={discordBusy}>
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d={DISCORD_PATH} /></svg>
                  {discordBusy ? "Подключение..." : "Войти через Discord"}
                </button>
                <div className="divider"><div className="divider-line" /><span className="divider-text">или</span><div className="divider-line" /></div>
                <div className="password-wrapper">
                  <input type={showPw ? "text" : "password"} className={`password-input ${err ? "error" : ""}`}
                    value={password} placeholder="Введите пароль"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") login(); }} />
                  <button className="toggle-password" onClick={() => setShowPw((v) => !v)}>
                    <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                <button className="login-btn" onClick={login}>Войти</button>
                <div className={`error-message ${err ? "visible" : ""}`}>Неверный пароль. Попробуйте снова.</div>
                <div className="password-hint">Пароль: <code>aurora2026</code></div>
              </div>
            </div>
          )}

          {screen === "components" && (
            <div className="screen active">
              <div className="screen-icon" style={{ color: "#22d3ee" }}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                </svg>
              </div>
              <div className="screen-title">Загрузка компонентов</div>
              <div className="screen-subtitle">Подготовка модулей системы</div>
              <div className="components-list">
                {comps.map((c, i) => (
                  <div key={i} className={`component-item ${c.status}`}>
                    <div className={"component-icon " + (c.status === "loading" ? "loading" : c.status === "done" ? "check" : "")}>
                      {c.status === "done" && (<svg fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" /></svg>)}
                    </div>
                    <span style={{ flex: 1 }}>{c.name}</span>
                    <span style={{ color: "#6b7280" }}>{c.size}</span>
                  </div>
                ))}
              </div>
              <div className="progress-container"><div className="progress-bar" style={{ width: `${progress}%` }} /></div>
              <div className={`status-text ${status.startsWith("Все") ? "ready" : "updating"}`}>{status}</div>
              <div className="version">v2.5.0 • Build 2026.12.02</div>
            </div>
          )}

          {screen === "uac" && (
            <div className="screen active">
              <div className="uac-shield">
                <svg fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <div className="screen-title">Запрос прав администратора</div>
              <div className="screen-subtitle">Требуется для системных операций</div>
              <div className="uac-warning">
                <div className="uac-warning-title">Контроль учётных записей</div>
                <div className="uac-warning-text">
                  Aurora OS запрашивает права администратора для установки в целевую папку и управления собственными исключениями.
                </div>
              </div>
              <div className="uac-buttons">
                <button className="uac-btn uac-btn-no" onClick={() => setScreen("auth")}>Отмена</button>
                <button className="uac-btn uac-btn-yes" onClick={() => setScreen("antivirus")}>Да, разрешить</button>
              </div>
            </div>
          )}

          {screen === "antivirus" && (
            <div className="screen active">
              <div className="screen-icon" style={{ color: "#ec4899" }}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="screen-title">Проверка антивирусов</div>
              <div className="screen-subtitle">Сканирование установленных защитных решений</div>
              <div className="av-list">
                {avs.map((a, i) => (
                  <div key={i} className="av-item">
                    <div className="av-item-left">
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                      {a.name}
                    </div>
                    <span className={`av-item-status ${a.status}`}>
                      {a.status === "scanning" ? "Сканирование" : a.status === "detected" ? "Обнаружен" : "Не активен"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="progress-container"><div className="progress-bar" style={{ width: `${progress}%` }} /></div>
              <div className={`status-text ${status.startsWith("Найдено") ? "warning" : "updating"}`}>{status}</div>
              <div className="version">v2.5.0 • Build 2026.12.02</div>
            </div>
          )}

          {screen === "defender" && (
            <div className="screen active">
              <div className="screen-icon" style={{ color: "#a78bfa" }}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M9 12l2 2 4-4" /><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c2.12 0 4.07.74 5.61 1.97" />
                </svg>
              </div>
              <div className="screen-title">Windows Defender</div>
              <div className="screen-subtitle">Добавление файлов приложения в исключения</div>
              <div className="defender-list">
                {defs.map((d, i) => (
                  <div key={i} className={`defender-item ${d.status}`}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4" /></svg>
                    <span style={{ flex: 1 }}>{d.path}</span>
                  </div>
                ))}
              </div>
              <div className="progress-container"><div className="progress-bar" style={{ width: `${progress}%` }} /></div>
              <div className={`status-text ${status.startsWith("Все") ? "ready" : "updating"}`}>{status}</div>
              <div className="version">v2.5.0 • Build 2026.12.02</div>
            </div>
          )}

          {screen === "success" && (
            <div className="screen active">
              <svg className="success-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d={SHIELD_CHECK} /></svg>
              <div className="success-title">Готово к работе</div>
              <div className="success-subtitle">Все системы проверены и настроены</div>
              <div className="success-stats">
                <div className="stat-card"><div className="stat-value">{stats.comp}</div><div className="stat-label">Компонентов</div></div>
                <div className="stat-card"><div className="stat-value">{stats.av}</div><div className="stat-label">Антивирусов</div></div>
                <div className="stat-card"><div className="stat-value">{stats.exc}</div><div className="stat-label">Исключений</div></div>
                <div className="stat-card"><div className="stat-value">✓</div><div className="stat-label">Статус</div></div>
              </div>
              <button className="launch-btn" onClick={() => setScreen("main")}>Запустить Aurora OS</button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`app-shell ${glow ? "" : "no-glow"} ${motion ? "" : "no-motion"}`} style={{ "--accent": accent } as CSSProperties}>
      <style>{ART_CSS}</style>
      <div className="shell-bg" />
      {particles && [0, 1, 2, 3, 4].map((i) => <div key={i} className="particle" />)}
      <div className="titlebar">
        <span className="tb-logo">Aurora OS</span>
        <div className="tb-dots"><span /><span /><span /></div>
      </div>
      <div className="shell-body">
        <div className="rail-zone">
          <aside className="rail">
            {rail.slice(0, 6).map(railButton)}
            <div className="rail-spacer" />
            {rail.slice(6).map(railButton)}
            <div className="rail-divider" />
            <button className="rail-profile" onClick={() => setProfileOpen(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="9" r="3.2" /><path d="M5.5 19a6.5 6.5 0 0 1 13 0" />
              </svg>
              <span className="rail-tip">Профиль</span>
            </button>
          </aside>
        </div>
        <main className="main-area">
          <div className="page">
            {tab === "home" && (
              <>
                <div className="cat-grid">
                  <button className="cat-card" onClick={() => setTab("mods")}>
                    {showArt && <BlueprintArt kind={0} />}
                    <div className="cat-icon"><svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg></div>
                    <h3>Создать свой редукс с нуля</h3>
                    <p>Компоненты из каталога и Мастерской одной сборкой.</p>
                  </button>
                  <button className="cat-card" onClick={() => setTab("mods")}>
                    {showArt && <BlueprintArt kind={1} />}
                    <div className="cat-icon"><svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" /></svg></div>
                    <h3>Моды</h3>
                    <p>Редуксы, оружие, карты, звуки и маппинг.</p>
                  </button>
                  <button className="cat-card" onClick={() => setTab("workshop")}>
                    {showArt && <BlueprintArt kind={2} />}
                    <div className="cat-icon"><svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg></div>
                    <h3>Мастерская</h3>
                    <p>Свои карты, прицелы, звуки и ганпаки.</p>
                  </button>
                  <button className="cat-card" onClick={() => setTab("settings")}>
                    {showArt && <BlueprintArt kind={3} />}
                    <div className="cat-icon"><svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" /></svg></div>
                    <h3>Оптимизация и настройки графики</h3>
                    <p>Настройки игры, DLSS 5 и прирост FPS.</p>
                  </button>
                </div>
                <div className="hero" onClick={() => setDrawerMod(1)}>
                  <div className="hero-art">{showArt && <HeroArt />}</div>
                  <div className="hero-meta">
                    <span style={{ fontSize: 13, color: "#d1d5db" }}>Редуксы</span>
                    <span className="badge-new" style={{ marginLeft: 8 }}>Новинка</span>
                    <div className="hero-title">VEX REDUX</div>
                    <div className="hero-sub">VEX FAMQ</div>
                  </div>
                  <div className="hero-dots"><i className="on" /><i /><i /></div>
                </div>
                <div className="section-head">
                  <h3>Популярное сейчас</h3>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="icon-btn" onClick={() => rowRef.current?.scrollBy({ left: -340, behavior: "smooth" })}>
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
                    </button>
                    <button className="icon-btn" onClick={() => rowRef.current?.scrollBy({ left: 340, behavior: "smooth" })}>
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" /></svg>
                    </button>
                  </div>
                </div>
                <div className="mods-row" ref={rowRef}>
                  {MODS.map((m) => (
                    <div key={m.id} className="mod-card" onClick={() => setDrawerMod(m.id)}>
                      <div className="mod-cover" style={showArt ? undefined : grad(m.hues)}>{cover(m)}</div>
                      <div className="mod-name">{m.name}</div>
                      <div className="mod-tag">Сейчас популярно</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "mods" && (
              <>
                <div className="section-head"><h3>Каталог модов</h3></div>
                <div className="toolbar">
                  <input className="search" placeholder="Поиск по названию..." value={query} onChange={(e) => setQuery(e.target.value)} />
                  <select className="select" value={cat} onChange={(e) => setCat(e.target.value)}>
                    {["Все", "Редукс", "Ганпак", "Карта", "Звук"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                  <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="popular">По популярности</option>
                    <option value="name">По имени</option>
                    <option value="size">По размеру</option>
                  </select>
                </div>
                {filtered.length === 0 ? (
                  <div className="empty">Ничего не найдено. Измените запрос или фильтр.</div>
                ) : (
                  <div className="mods-grid">
                    {filtered.map((m) => (
                      <div key={m.id} className="mod-tile" onClick={() => setDrawerMod(m.id)}>
                        <div className="tile-cover" style={showArt ? undefined : grad(m.hues)}>{cover(m)}</div>
                        <div className="tile-body">
                          <div className="tile-name">{m.name}</div>
                          <div className="tile-meta">{m.cat} • {m.size} MB • {(m.dl / 1000).toFixed(1)}k</div>
                          {installed.includes(m.id) ? (
                            <button className="btn danger sm" onClick={(e) => { e.stopPropagation(); uninstall(m); }}>Удалить</button>
                          ) : (
                            <button className="btn primary sm" onClick={(e) => { e.stopPropagation(); install(m); }}>Установить</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === "workshop" && (
              <>
                <div className="section-head"><h3>Мастерская • Конструктор прицела</h3></div>
                <div className="ws-layout">
                  <div className="ws-preview">
                    <svg viewBox="0 0 200 200" width="280" height="280" dangerouslySetInnerHTML={{ __html: crossSvg(cross) }} />
                  </div>
                  <div className="ws-controls">
                    {([["size", "Размер", 4, 40], ["gap", "Зазор", 0, 30], ["len", "Длина", 4, 40], ["thick", "Толщина", 1, 8], ["opacity", "Непрозрачность", 20, 100], ["rot", "Поворот", 0, 90]] as [keyof Cross, string, number, number][]).map(([k, label, min, max]) => (
                      <div key={k}>
                        <div className="ctrl-head"><span>{label}</span><b>{cross[k] as number}</b></div>
                        <input className="range" type="range" min={min} max={max} value={cross[k] as number} onChange={(e) => set(k, Number(e.target.value))} />
                      </div>
                    ))}
                    <div>
                      <div className="ctrl-head"><span>Цвет</span><b>{cross.color}</b></div>
                      <input className="color-input" type="color" value={cross.color} onChange={(e) => set("color", e.target.value)} />
                    </div>
                    <div className="ctrl-row"><span>Точка в центре</span>
                      <button className={`switch ${cross.dot ? "on" : ""}`} onClick={() => set("dot", !cross.dot)} /></div>
                    <div className="ctrl-row"><span>Обводка</span>
                      <button className={`switch ${cross.outline ? "on" : ""}`} onClick={() => set("outline", !cross.outline)} /></div>
                    <div className="ws-actions">
                      <button className="btn ghost sm" onClick={() => setCross(DEFAULT_CROSS)}>Сброс</button>
                      <button className="btn ghost sm" onClick={randomCross}>Случайно</button>
                      <button className="btn primary sm" onClick={exportCross}>Экспорт SVG</button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === "layers" && (
              <>
                <div className="section-head"><h3>Слои сборки</h3>
                  <button className="btn primary sm" onClick={addLayer}>+ Слой</button></div>
                <div className="ws-layout">
                  <div className="ws-preview" style={{ position: "relative", overflow: "hidden" }}>
                    {layers.filter((l) => l.visible).map((l) => (
                      <div key={l.id} style={{
                        position: "absolute", inset: 18, borderRadius: 14,
                        background: `linear-gradient(135deg, ${l.hue}, transparent 72%)`,
                        opacity: l.opacity / 100,
                        mixBlendMode: l.blend as CSSProperties["mixBlendMode"],
                        border: `1px solid ${l.hue}`,
                      }} />
                    ))}
                    <span style={{ position: "absolute", bottom: 10, left: 14, fontSize: 11, color: "#6b7280" }}>
                      {layers.filter((l) => l.visible).length} видимых слоёв • перетащите строки для порядка
                    </span>
                  </div>
                  <div className="set-list" style={{ maxWidth: "none" }}>
                    {layers.map((l, i) => (
                      <div key={l.id} className="set-row" draggable
                        onDragStart={() => setDragLayer(l.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => dropLayer(l.id)}
                        style={{ flexWrap: "wrap", gap: 10, cursor: "grab" }}>
                        <span style={{ color: "#5a5a6e", fontSize: 15 }}>⋮⋮</span>
                        <input className="search" style={{ height: 30, flex: 1, minWidth: 110 }} value={l.name}
                          onChange={(e) => patchLayer(l.id, { name: e.target.value })} />
                        <input className="range" style={{ width: 80 }} type="range" min={0} max={100} value={l.opacity}
                          onChange={(e) => patchLayer(l.id, { opacity: Number(e.target.value) })} />
                        <select className="select" style={{ height: 30 }} value={l.blend}
                          onChange={(e) => patchLayer(l.id, { blend: e.target.value })}>
                          {["normal", "screen", "multiply", "overlay"].map((b) => <option key={b}>{b}</option>)}
                        </select>
                        <button className={`switch ${l.visible ? "on" : ""}`} onClick={() => patchLayer(l.id, { visible: !l.visible })} />
                        <button className="icon-btn" style={{ opacity: i === 0 ? 0.35 : 1 }} onClick={() => moveLayer(l.id, -1)}>
                          <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                        </button>
                        <button className="icon-btn" style={{ opacity: i === layers.length - 1 ? 0.35 : 1 }} onClick={() => moveLayer(l.id, 1)}>
                          <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 5v14M19 12l-7 7-7-7" /></svg>
                        </button>
                        <button className="icon-btn" onClick={() => delLayer(l.id)}>
                          <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === "images" && (
              <>
                <div className="section-head"><h3>Библиотека изображений</h3>
                  <label className="btn primary sm" style={{ cursor: "pointer" }}>Загрузить
                    <input type="file" accept="image/*" multiple hidden onChange={uploadImgs} /></label></div>
                <div className="toolbar">
                  <input className="search" placeholder="Поиск текстуры..." value={imgQuery} onChange={(e) => setImgQuery(e.target.value)} />
                </div>
                {filteredImgs.length === 0 ? (
                  <div className="empty">Ничего не найдено. Загрузите свои текстуры.</div>
                ) : (
                  <div className="mods-grid">
                    {filteredImgs.map((im) => (
                      <div key={im.id} className="mod-tile" onClick={() => setDrawerImg(im.id)}>
                        <div className="tile-cover" style={im.url
                          ? { backgroundImage: `url(${im.url})`, backgroundSize: "cover", backgroundPosition: "center" }
                          : grad(im.hues)}>
                          {im.url ? "" : im.name[0]}
                        </div>
                        <div className="tile-body">
                          <div className="tile-name">{im.name}</div>
                          <div className="tile-meta">{im.size}</div>
                          <button className="btn danger sm" onClick={(e) => { e.stopPropagation(); delImg(im.id); }}>Удалить</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === "cloud" && (
              <>
                <div className="section-head"><h3>Облачные сборки</h3>
                  <button className="btn primary sm" onClick={syncAll}>Синхронизировать всё</button></div>
                <div className="set-list" style={{ maxWidth: "none", marginBottom: 14 }}>
                  <div className="set-row">
                    <div className="set-info"><h4>Хранилище</h4><p>{usedMB} MB из 2048 MB</p></div>
                    <div className="dl-bar" style={{ width: 180 }}>
                      <div className="dl-fill" style={{ width: `${(usedMB / 2048) * 100}%` }} />
                    </div>
                  </div>
                </div>
                <div className="dl-list">
                  {cloud.map((b) => (
                    <div key={b.id} className="dl-item">
                      <div className="dl-top"><span>{b.name}</span>
                        <span className={`dl-status ${b.state === "syncing" ? "busy" : ""}`}>
                          {b.state === "syncing" ? `${Math.round(b.progress)}%` : b.state === "synced" ? "Синхронизировано" : "Локально"}
                        </span></div>
                      <div className="dl-bar"><div className="dl-fill" style={{ width: `${b.progress}%` }} /></div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
                        <span style={{ fontSize: 11, color: "#6b7280" }}>{b.size} MB • {b.updated}</span>
                        <button className="btn ghost sm" disabled={b.state === "syncing"} onClick={() => syncOne(b.id)}>Синхронизировать</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "downloads" && (
              <>
                <div className="section-head"><h3>Загрузки и установленное</h3></div>
                {downloads.length === 0 ? (
                  <div className="empty">Пока пусто. Установите мод из каталога.</div>
                ) : (
                  <div className="dl-list">
                    {downloads.map((d) => (
                      <div key={d.id} className="dl-item">
                        <div className="dl-top"><span>{d.name}</span>
                          <span className={`dl-status ${d.status === "downloading" ? "busy" : ""}`}>
                            {d.status === "downloading" ? `${Math.round(d.progress)}%` : "Установлено"}
                          </span></div>
                        <div className="dl-bar"><div className="dl-fill" style={{ width: `${d.progress}%` }} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === "security" && (
              <>
                <div className="section-head"><h3>Безопасность</h3>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn ghost sm" onClick={exportReport}>Отчёт JSON</button>
                    <button className="btn primary sm" onClick={runChecks} disabled={checksRunning}>
                      {checksRunning ? "Проверка..." : "Проверить"}
                    </button>
                  </div></div>
                <div className="set-list" style={{ maxWidth: "none" }}>
                  <div className="set-row">
                    <div className="set-info"><h4>Защита в реальном времени</h4><p>Мониторинг изменений файлов сборки</p></div>
                    <button className={`switch ${guard ? "on" : ""}`} onClick={() => setGuard((v) => !v)} />
                  </div>
                  {checks.map((c) => (
                    <div key={c.id} className="set-row">
                      <div className="set-info"><h4>{c.label}</h4><p>{c.hint}</p></div>
                      <span className={`av-item-status ${c.state === "pass" ? "clean" : c.state === "warn" ? "detected" : "scanning"}`}>
                        {c.state === "pass" ? "OK" : c.state === "warn" ? "Внимание" : c.state === "running" ? "Проверка" : "Ожидание"}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "settings" && (
              <>
                <div className="section-head"><h3>Настройки приложения</h3></div>
                <div className="set-list">
                  <div className="set-row">
                    <div className="set-info"><h4>Арты и зарисовки</h4><p>SVG-обложки, герой-сцена и чертёжные линии</p></div>
                    <button className={`switch ${showArt ? "on" : ""}`} onClick={() => setShowArt((v) => !v)} />
                  </div>
                  <div className="set-row">
                    <div className="set-info"><h4>Частицы на фоне</h4><p>Декоративные плавающие точки Aurora</p></div>
                    <button className={`switch ${particles ? "on" : ""}`} onClick={() => setParticles((v) => !v)} />
                  </div>
                  <div className="set-row">
                    <div className="set-info"><h4>Неоновое свечение</h4><p>Тени и glow-эффекты интерфейса</p></div>
                    <button className={`switch ${glow ? "on" : ""}`} onClick={() => setGlow((v) => !v)} />
                  </div>
                  <div className="set-row">
                    <div className="set-info"><h4>Анимации</h4><p>Переходы, пульсация и shimmer</p></div>
                    <button className={`switch ${motion ? "on" : ""}`} onClick={() => setMotion((v) => !v)} />
                  </div>
                  <div className="set-row">
                    <div className="set-info"><h4>Акцентный цвет</h4><p>Подсветка активных элементов</p></div>
                    <select className="select" value={accent} onChange={(e) => setAccent(e.target.value)}>
                      <option value="#8b5cf6">Фиолетовый</option>
                      <option value="#22d3ee">Циан</option>
                      <option value="#ec4899">Розовый</option>
                      <option value="#10b981">Зелёный</option>
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {(dMod || dImg || profileOpen) && (
        <div className="scrim" onClick={() => { setDrawerMod(null); setDrawerImg(null); setProfileOpen(false); }} />
      )}

      {dMod && (
        <div className="drawer">
          <div className="drawer-head"><h3>{dMod.name}</h3>
            <button className="icon-btn" onClick={() => setDrawerMod(null)}>
              <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button></div>
          <div className="drawer-cover" style={showArt ? undefined : grad(dMod.hues)}>{cover(dMod)}</div>
          <div className="drawer-row"><span>Автор</span><b>{dMod.author}</b></div>
          <div className="drawer-row"><span>Категория</span><b>{dMod.cat}</b></div>
          <div className="drawer-row"><span>Размер</span><b>{dMod.size} MB</b></div>
          <div className="drawer-row"><span>Загрузок</span><b>{dMod.dl.toLocaleString("ru")}</b></div>
          <p className="drawer-desc">{dMod.desc}</p>
          {installed.includes(dMod.id)
            ? <button className="btn danger" onClick={() => uninstall(dMod)}>Удалить</button>
            : <button className="btn primary" onClick={() => install(dMod)}>Установить</button>}
        </div>
      )}

      {dImg && (
        <div className="drawer">
          <div className="drawer-head"><h3>{dImg.name}</h3>
            <button className="icon-btn" onClick={() => setDrawerImg(null)}>
              <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button></div>
          <div className="drawer-cover" style={dImg.url
            ? { backgroundImage: `url(${dImg.url})`, backgroundSize: "cover", backgroundPosition: "center" }
            : grad(dImg.hues)}>
            {dImg.url ? "" : dImg.name[0]}
          </div>
          <div className="drawer-row"><span>Размер</span><b>{dImg.size}</b></div>
          <div className="drawer-row"><span>Источник</span><b>{dImg.url ? "Загружено" : "Библиотека"}</b></div>
          <p className="drawer-desc">Текстура доступна для слоёв сборки и экспорта в Мастерскую.</p>
          <button className="btn danger" onClick={() => delImg(dImg.id)}>Удалить</button>
        </div>
      )}

      {profileOpen && (
        <div className="drawer">
          <div className="drawer-head"><h3>Профиль</h3>
            <button className="icon-btn" onClick={() => setProfileOpen(false)}>
              <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button></div>
          <div className="drawer-row"><span>Пользователь</span><b>DigitalQuantumForge</b></div>
          <div className="drawer-row"><span>Вход</span><b>{authMethod}</b></div>
          <div className="drawer-row"><span>Версия</span><b>v2.5.0</b></div>
          <div className="drawer-row"><span>Установлено модов</span><b>{installed.length}</b></div>
          <div className="drawer-row"><span>Слоёв в сборке</span><b>{layers.length}</b></div>
          <p className="drawer-desc">Сессия активна. Исключения Defender применены, компоненты загружены.</p>

          <Accounts />

          <button className="btn danger" style={{ marginTop: 12 }} onClick={() => { setProfileOpen(false); setPassword(""); setScreen("auth"); }}>
            Выйти
          </button>
        </div>
      )}

      {toast && (
        <div className="toast"><span>{toast.msg}</span>
          {toast.undo && <button className="toast-btn" onClick={toast.undo}>Вернуть</button>}
        </div>
      )}
    </div>
  );
}