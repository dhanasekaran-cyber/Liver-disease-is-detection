import { useState, useCallback } from "react";

// ── CONFIG ─────────────────────────────────────────────────────────────────
// Using Anthropic API — works in browser without CORS issues
// No API key needed here; it's handled automatically in this environment
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_MODEL = "claude-sonnet-4-20250514";

// ── Field metadata ──────────────────────────────────────────────────────────
const FIELD_MAP = {
  patientName:     { label: "Patient Name",        unit: "",       placeholder: "e.g. Ravi Kumar",  type: "text",   section: "demographics" },
  age:             { label: "Age",                  unit: "years",  placeholder: "45",               type: "number", section: "demographics" },
  gender:          { label: "Gender",               unit: "",       placeholder: "",                 type: "select", section: "demographics" },
  bmi:             { label: "BMI",                  unit: "kg/m²",  placeholder: "24.5",             type: "number", section: "demographics", step: "0.1" },
  totalBilirubin:  { label: "Total Bilirubin",      unit: "mg/dL",  placeholder: "0.8",              type: "number", section: "bilirubin",    step: "0.1" },
  directBilirubin: { label: "Direct Bilirubin",     unit: "mg/dL",  placeholder: "0.2",              type: "number", section: "bilirubin",    step: "0.1" },
  ast:             { label: "AST (SGOT)",           unit: "U/L",    placeholder: "32",               type: "number", section: "enzymes" },
  alt:             { label: "ALT (SGPT)",           unit: "U/L",    placeholder: "25",               type: "number", section: "enzymes" },
  alkPhos:         { label: "Alkaline Phosphatase", unit: "U/L",    placeholder: "100",              type: "number", section: "enzymes" },
  deRitis:         { label: "De Ritis Ratio",       unit: "AUTO",   placeholder: "—",               type: "auto",   section: "enzymes" },
  totalProtein:    { label: "Total Protein",        unit: "g/dL",   placeholder: "7.2",              type: "number", section: "protein",      step: "0.1" },
  albumin:         { label: "Albumin",              unit: "g/dL",   placeholder: "3.8",              type: "number", section: "protein",      step: "0.1" },
  agRatio:         { label: "A/G Ratio",            unit: "AUTO",   placeholder: "—",               type: "auto",   section: "protein" },
  pt:              { label: "Prothrombin Time",     unit: "sec",    placeholder: "13.5",             type: "number", section: "protein",      step: "0.1" },
};

// ── Styles (CSS-in-JS via style tag injection + inline) ─────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@300;400;500&family=DM+Sans:wght@300;400;500;600&display=swap');
  :root {
    --bg:#0a0f1a; --surface:#111827; --surface2:#1a2236; --border:#1e2d45;
    --accent:#00c2ff; --danger:#ff4040; --warning:#ffb800; --ok:#00d68f;
    --text:#e8f0fe; --muted:#6b7fa3;
    --scan:#a855f7; --scan-dim:rgba(168,85,247,0.12); --scan-border:rgba(168,85,247,0.35);
    --report:#f97316; --report-dim:rgba(249,115,22,0.10); --report-border:rgba(249,115,22,0.35);
    --font-display:'DM Serif Display',serif; --font-mono:'DM Mono',monospace; --font-body:'DM Sans',sans-serif;
  }
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:var(--bg); color:var(--text); font-family:var(--font-body); }

  .hs-wrap { min-height:100vh; background:var(--bg); color:var(--text); font-family:var(--font-body); position:relative; }
  .hs-grid-bg { position:fixed; inset:0; background-image:linear-gradient(rgba(0,194,255,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(0,194,255,0.03) 1px,transparent 1px); background-size:40px 40px; pointer-events:none; z-index:0; }

  .hs-header { border-bottom:1px solid var(--border); padding:18px 24px; background:rgba(10,15,26,0.95); position:sticky; top:0; z-index:100; backdrop-filter:blur(12px); display:flex; align-items:center; justify-content:space-between; }
  .hs-logo { display:flex; align-items:center; gap:12px; }
  .hs-logo-icon { width:34px; height:34px; background:linear-gradient(135deg,#00c2ff,#0066cc); border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:16px; }
  .hs-logo-text { font-family:var(--font-display); font-size:20px; }
  .hs-logo-text span { color:var(--accent); }
  .hs-badge { font-family:var(--font-mono); font-size:11px; color:var(--ok); border:1px solid rgba(0,214,143,0.3); padding:4px 10px; border-radius:20px; background:rgba(0,214,143,0.05); }

  .hs-hero { padding:48px 24px 32px; text-align:center; position:relative; z-index:1; }
  .hs-hero h1 { font-family:var(--font-display); font-size:clamp(32px,5vw,56px); line-height:1.1; margin-bottom:14px; }
  .hs-hero h1 em { color:var(--accent); font-style:italic; }
  .hs-hero p { color:var(--muted); max-width:520px; margin:0 auto; font-size:15px; line-height:1.7; }

  .hs-main { max-width:1200px; margin:0 auto; padding:0 24px 60px; position:relative; z-index:1; display:grid; grid-template-columns:1fr 400px; gap:24px; }
  @media(max-width:900px){ .hs-main { grid-template-columns:1fr; } }

  .hs-card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:24px; }
  .hs-card-title { font-family:var(--font-mono); font-size:11px; color:var(--muted); letter-spacing:2px; text-transform:uppercase; margin-bottom:18px; display:flex; align-items:center; gap:8px; }
  .hs-card-title::before { content:''; display:inline-block; width:6px; height:6px; background:var(--accent); border-radius:50%; }

  .hs-mode-switcher { display:grid; grid-template-columns:1fr 1fr; gap:0; background:var(--surface2); border:1px solid var(--border); border-radius:12px; overflow:hidden; margin-bottom:20px; }
  .hs-mode-tab { display:flex; align-items:center; justify-content:center; gap:8px; padding:13px 16px; cursor:pointer; transition:all 0.25s; font-family:var(--font-mono); font-size:12px; color:var(--muted); border:none; background:transparent; border-bottom:2px solid transparent; }
  .hs-mode-tab:first-child { border-right:1px solid var(--border); }
  .hs-mode-tab.active-manual { color:var(--accent); background:rgba(0,194,255,0.06); border-bottom-color:var(--accent); }
  .hs-mode-tab.active-report { color:var(--report); background:var(--report-dim); border-bottom-color:var(--report); }

  .hs-drop-zone { border:2px dashed var(--report-border); border-radius:14px; background:var(--report-dim); padding:32px 20px; text-align:center; cursor:pointer; transition:all 0.25s; position:relative; overflow:hidden; }
  .hs-drop-zone:hover { border-color:var(--report); background:rgba(249,115,22,0.16); }
  .hs-drop-zone input[type=file] { position:absolute; inset:0; opacity:0; cursor:pointer; width:100%; height:100%; padding:0; }
  .hs-drop-icon { font-size:38px; margin-bottom:10px; display:block; }
  .hs-drop-label { font-family:var(--font-mono); font-size:13px; color:var(--report); font-weight:600; margin-bottom:4px; }
  .hs-drop-sub { font-size:11px; color:var(--muted); font-family:var(--font-mono); }
  .hs-drop-badges { display:flex; gap:6px; justify-content:center; flex-wrap:wrap; margin-top:10px; }
  .hs-drop-badge { font-family:var(--font-mono); font-size:10px; color:var(--report); border:1px solid var(--report-border); padding:2px 8px; border-radius:10px; background:rgba(249,115,22,0.08); }

  .hs-preview-wrap { display:flex; flex-direction:column; gap:10px; }
  .hs-preview-img { width:100%; max-height:240px; object-fit:contain; border-radius:10px; border:1px solid var(--report-border); background:#0a0f1a; }
  .hs-preview-meta { display:flex; align-items:center; justify-content:space-between; font-family:var(--font-mono); font-size:11px; color:var(--muted); }
  .hs-preview-name { color:var(--report); font-size:12px; }
  .hs-clear-btn { background:none; border:1px solid rgba(255,64,64,0.3); color:var(--danger); border-radius:6px; padding:4px 10px; cursor:pointer; font-family:var(--font-mono); font-size:10px; transition:all 0.2s; }
  .hs-clear-btn:hover { background:rgba(255,64,64,0.1); }

  .hs-extract-status { display:flex; align-items:center; gap:10px; background:var(--report-dim); border:1px solid var(--report-border); border-radius:10px; padding:13px 15px; font-family:var(--font-mono); font-size:12px; color:var(--report); margin-top:12px; }
  .hs-extract-spinner { width:16px; height:16px; border:2px solid rgba(249,115,22,0.3); border-top-color:var(--report); border-radius:50%; animation:hsSpin 0.8s linear infinite; flex-shrink:0; }
  @keyframes hsSpin { to { transform:rotate(360deg); } }

  .hs-chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:12px; }
  .hs-chip { font-family:var(--font-mono); font-size:10px; background:rgba(249,115,22,0.1); border:1px solid var(--report-border); border-radius:6px; padding:4px 10px; color:var(--report); }
  .hs-chip span { color:var(--text); }

  .hs-autofill-notice { display:flex; align-items:center; gap:8px; background:rgba(249,115,22,0.08); border:1px solid var(--report-border); border-radius:10px; padding:11px 13px; margin-top:12px; font-size:12px; color:var(--report); font-family:var(--font-mono); }
  .hs-edit-btn { margin-left:auto; background:none; border:1px solid var(--report-border); color:var(--report); border-radius:6px; padding:4px 10px; cursor:pointer; font-family:var(--font-mono); font-size:10px; white-space:nowrap; }

  .hs-section-heading { font-size:12px; font-weight:600; color:var(--muted); margin:18px 0 12px; text-transform:uppercase; letter-spacing:1px; display:flex; align-items:center; gap:8px; }
  .hs-section-heading::after { content:''; flex:1; height:1px; background:var(--border); }

  .hs-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .hs-form-group { display:flex; flex-direction:column; gap:5px; }
  .hs-form-group.full { grid-column:1/-1; }
  .hs-label { font-size:11px; color:var(--muted); font-family:var(--font-mono); display:flex; align-items:center; gap:5px; }
  .hs-unit { color:var(--accent); font-size:10px; background:rgba(0,194,255,0.1); padding:1px 5px; border-radius:3px; }
  .hs-unit.auto { color:var(--ok); background:rgba(0,214,143,0.1); }
  .hs-input { background:var(--surface2); border:1px solid var(--border); border-radius:8px; padding:9px 13px; color:var(--text); font-family:var(--font-mono); font-size:13px; transition:all 0.2s; width:100%; outline:none; }
  .hs-input:focus { border-color:var(--accent); box-shadow:0 0 0 3px rgba(0,194,255,0.1); }
  .hs-input::placeholder { color:var(--muted); }
  .hs-input.autofilled { border-color:rgba(249,115,22,0.5); background:rgba(249,115,22,0.06); color:var(--report); }
  .hs-input.auto-calc { color:var(--ok); cursor:default; }
  .hs-select { background:var(--surface2); border:1px solid var(--border); border-radius:8px; padding:9px 13px; color:var(--text); font-family:var(--font-mono); font-size:13px; transition:all 0.2s; width:100%; outline:none; }
  .hs-select.autofilled { border-color:rgba(249,115,22,0.5); background:rgba(249,115,22,0.06); color:var(--report); }

  .hs-toggle-group { display:flex; gap:6px; }
  .hs-toggle-btn { flex:1; padding:8px; border-radius:8px; border:1px solid var(--border); background:transparent; color:var(--muted); cursor:pointer; font-family:var(--font-mono); font-size:11px; transition:all 0.2s; }
  .hs-toggle-btn.active { border-color:var(--accent); color:var(--accent); background:rgba(0,194,255,0.1); }

  .hs-range-wrap { display:flex; align-items:center; gap:10px; }
  .hs-range { -webkit-appearance:none; flex:1; height:4px; background:var(--border); border-radius:2px; padding:0; border:none; background:var(--surface2); }
  .hs-range::-webkit-slider-thumb { -webkit-appearance:none; width:16px; height:16px; background:var(--accent); border-radius:50%; cursor:pointer; border:2px solid var(--bg); }
  .hs-range-val { font-family:var(--font-mono); font-size:13px; color:var(--accent); min-width:24px; text-align:right; }

  .hs-predict-btn { width:100%; padding:15px; margin-top:20px; background:linear-gradient(135deg,#00c2ff,#0066ff); border:none; border-radius:12px; color:white; cursor:pointer; font-family:var(--font-display); font-size:17px; letter-spacing:0.5px; transition:all 0.3s; display:flex; align-items:center; justify-content:center; gap:10px; }
  .hs-predict-btn:hover { transform:translateY(-2px); box-shadow:0 12px 40px rgba(0,194,255,0.3); }
  .hs-predict-btn:disabled { opacity:0.5; cursor:not-allowed; transform:none; }
  .hs-btn-spinner { width:17px; height:17px; border:2px solid rgba(255,255,255,0.3); border-top-color:white; border-radius:50%; animation:hsSpin 0.8s linear infinite; }

  .hs-error { background:rgba(255,64,64,0.1); border:1px solid rgba(255,64,64,0.3); border-radius:10px; padding:12px 15px; color:var(--danger); font-family:var(--font-mono); font-size:12px; margin-top:12px; }

  /* Result panel */
  .hs-result-card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:24px; }
  .hs-risk-center { text-align:center; margin-bottom:20px; }
  .hs-risk-label-top { font-family:var(--font-mono); font-size:11px; color:var(--muted); text-transform:uppercase; letter-spacing:2px; margin-bottom:10px; }
  .hs-risk-score { font-family:var(--font-display); font-size:68px; line-height:1; margin-bottom:8px; }
  .hs-risk-score.low { color:var(--ok); }
  .hs-risk-score.moderate { color:var(--warning); }
  .hs-risk-score.high { color:var(--danger); }
  .hs-risk-tier { display:inline-block; padding:5px 18px; border-radius:20px; font-family:var(--font-mono); font-size:12px; font-weight:500; border:1px solid; }
  .hs-risk-tier.low { color:var(--ok); border-color:rgba(0,214,143,0.4); background:rgba(0,214,143,0.08); }
  .hs-risk-tier.moderate { color:var(--warning); border-color:rgba(255,184,0,0.4); background:rgba(255,184,0,0.08); }
  .hs-risk-tier.high { color:var(--danger); border-color:rgba(255,64,64,0.4); background:rgba(255,64,64,0.08); }
  .hs-gauge-wrap { margin:16px auto; width:200px; }
  .hs-gauge-svg { width:200px; height:110px; }

  .hs-divider { height:1px; background:var(--border); margin:18px 0; }

  .hs-feature-bar-wrap { margin-bottom:10px; }
  .hs-feature-bar-label { display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:11px; color:var(--muted); margin-bottom:4px; }
  .hs-feature-bar-track { height:6px; background:var(--surface2); border-radius:3px; overflow:hidden; }
  .hs-feature-bar-fill { height:100%; border-radius:3px; background:var(--accent); transition:width 0.8s ease; }
  .hs-feature-bar-fill.danger { background:var(--danger); }
  .hs-feature-bar-fill.warning { background:var(--warning); }

  .hs-advice-block { border-radius:10px; padding:12px 14px; margin-bottom:10px; font-size:13px; line-height:1.6; border:1px solid; }
  .hs-advice-label { font-family:var(--font-mono); font-size:10px; font-weight:600; letter-spacing:1px; margin-bottom:6px; text-transform:uppercase; }
  .hs-advice-block.warning { background:rgba(255,64,64,0.06); border-color:rgba(255,64,64,0.2); color:var(--text); }
  .hs-advice-block.warning .hs-advice-label { color:var(--danger); }
  .hs-advice-block.positive { background:rgba(0,214,143,0.06); border-color:rgba(0,214,143,0.2); color:var(--text); }
  .hs-advice-block.positive .hs-advice-label { color:var(--ok); }
  .hs-advice-block.info { background:rgba(0,194,255,0.06); border-color:rgba(0,194,255,0.2); color:var(--text); }
  .hs-advice-block.info .hs-advice-label { color:var(--accent); }
  .hs-advice-block.rec { background:var(--surface2); border-color:var(--border); color:var(--text); }
  .hs-advice-block.rec .hs-advice-label { color:var(--muted); }

  .hs-source-tag { display:inline-block; font-family:var(--font-mono); font-size:10px; padding:2px 7px; border-radius:10px; margin-left:8px; }
  .hs-source-tag.report { color:var(--report); background:var(--report-dim); border:1px solid var(--report-border); }
  .hs-source-tag.manual { color:var(--accent); background:rgba(0,194,255,0.08); border:1px solid rgba(0,194,255,0.2); }

  .hs-empty-result { text-align:center; padding:48px 20px; color:var(--muted); }
  .hs-empty-result .hs-empty-icon { font-size:48px; margin-bottom:12px; display:block; }
  .hs-empty-result p { font-family:var(--font-mono); font-size:13px; }

  .hs-history-card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:24px; margin-top:20px; }
  .hs-hist-item { display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border); }
  .hs-hist-item:last-child { border-bottom:none; }
  .hs-hist-dot { width:8px; height:8px; border-radius:50%; flex-shrink:0; }
  .hs-hist-dot.low { background:var(--ok); }
  .hs-hist-dot.moderate { background:var(--warning); }
  .hs-hist-dot.high { background:var(--danger); }
  .hs-hist-name { font-size:13px; font-weight:500; }
  .hs-hist-meta { font-family:var(--font-mono); font-size:10px; color:var(--muted); margin-top:2px; }
  .hs-hist-score { margin-left:auto; font-family:var(--font-display); font-size:18px; }
  .hs-hist-empty { color:var(--muted); font-size:13px; text-align:center; padding:20px 0; }

  .hs-benchmark-card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:24px; margin-top:20px; }
  .hs-model-row { display:flex; align-items:center; justify-content:space-between; padding:8px 0; border-bottom:1px solid rgba(30,45,69,0.6); }
  .hs-model-row:last-child { border-bottom:none; }
  .hs-model-name { font-family:var(--font-mono); font-size:12px; color:var(--text); }
  .hs-model-acc { font-family:var(--font-mono); font-size:12px; color:var(--muted); }
  .hs-model-acc.best { color:var(--ok); }
  .hs-comparison-note { font-size:11px; color:var(--muted); margin-top:12px; line-height:1.5; }

  .hs-toast { position:fixed; bottom:24px; right:24px; background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:12px 18px; font-family:var(--font-mono); font-size:12px; color:var(--text); z-index:9999; transform:translateY(80px); opacity:0; transition:all 0.3s; pointer-events:none; }
  .hs-toast.show { transform:translateY(0); opacity:1; }
  .hs-toast.error { border-color:rgba(255,64,64,0.4); color:var(--danger); }
  .hs-toast.report { border-color:var(--report-border); color:var(--report); }

  .hs-pdf-placeholder { background:var(--surface2); border:1px solid var(--report-border); border-radius:10px; padding:24px; text-align:center; }
  .hs-pdf-icon { font-size:36px; margin-bottom:8px; display:block; }
  .hs-pdf-name { font-family:var(--font-mono); font-size:12px; color:var(--report); }
`;

// ── Helpers ──────────────────────────────────────────────────────────────────
function safeParseJSON(text) {
  const clean = (text || "").replace(/```json|```/g, "").trim();
  const s = clean.indexOf("{");
  const e = clean.lastIndexOf("}");
  if (s === -1) return null;
  try { return JSON.parse(clean.slice(s, e + 1)); } catch { return null; }
}

function computeDeRitis(ast, alt) {
  const a = parseFloat(ast), b = parseFloat(alt);
  return a && b ? (a / b).toFixed(2) : "";
}

function computeAGRatio(tp, alb) {
  const t = parseFloat(tp), a = parseFloat(alb);
  if (!t || !a) return "";
  const g = t - a;
  return g > 0 ? (a / g).toFixed(2) : "";
}

// ── Gauge SVG ─────────────────────────────────────────────────────────────────
function Gauge({ score }) {
  const filled = (score / 100) * 251;
  const angle = -90 + (score / 100) * 180;
  return (
    <div className="hs-gauge-wrap">
      <svg className="hs-gauge-svg" viewBox="0 0 200 110">
        <defs>
          <linearGradient id="hsGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00d68f" />
            <stop offset="50%" stopColor="#ffb800" />
            <stop offset="100%" stopColor="#ff4040" />
          </linearGradient>
        </defs>
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#1e2d45" strokeWidth="12" strokeLinecap="round" />
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="url(#hsGaugeGrad)" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${filled} ${251 - filled}`} style={{ transition: "stroke-dasharray 0.8s ease" }} />
        <line x1="100" y1="100" x2="100" y2="30" stroke="white" strokeWidth="2" strokeLinecap="round"
          transform={`rotate(${angle},100,100)`} style={{ transition: "transform 0.8s ease" }} />
        <circle cx="100" cy="100" r="5" fill="white" />
        <text x="16" y="118" fontSize="9" fill="#6b7fa3" fontFamily="DM Mono">LOW</text>
        <text x="83" y="118" fontSize="9" fill="#6b7fa3" fontFamily="DM Mono">MED</text>
        <text x="160" y="118" fontSize="9" fill="#6b7fa3" fontFamily="DM Mono">HIGH</text>
      </svg>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function HepatoScan() {
  const [inputMode, setInputMode] = useState("manual"); // "manual" | "report"

  // Form state
  const [form, setForm] = useState({
    patientName: "", age: "", gender: "", bmi: "",
    totalBilirubin: "", directBilirubin: "",
    ast: "", alt: "", alkPhos: "", deRitis: "",
    totalProtein: "", albumin: "", agRatio: "", pt: "",
    alcohol: "None", hepatitis: "No", symptoms: "3",
  });
  const [autofilled, setAutofilled] = useState({});

  // Report upload state
  const [reportFile, setReportFile] = useState(null);      // { name, size, base64, mime, isPDF, previewUrl }
  const [extracting, setExtracting] = useState(false);
  const [extractedChips, setExtractedChips] = useState([]);
  const [reportExtracted, setReportExtracted] = useState(false);

  // Prediction state
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");

  // Toast
  const [toast, setToast] = useState({ msg: "", show: false, type: "" });

  // ── Inject CSS once ──────────────────────────────────────────────────────
  if (!document.getElementById("hepatoscan-css")) {
    const el = document.createElement("style");
    el.id = "hepatoscan-css";
    el.textContent = CSS;
    document.head.appendChild(el);
  }

  // ── Toast helper ─────────────────────────────────────────────────────────
  const showToast = useCallback((msg, isError = false, type = "") => {
    setToast({ msg, show: true, type: isError ? "error" : type });
    setTimeout(() => setToast(t => ({ ...t, show: false })), 3500);
  }, []);

  // ── Form change ──────────────────────────────────────────────────────────
  const handleChange = (key, value) => {
    setForm(prev => {
      const next = { ...prev, [key]: value };
      next.deRitis = computeDeRitis(next.ast, next.alt);
      next.agRatio = computeAGRatio(next.totalProtein, next.albumin);
      return next;
    });
  };

  // ── Report file processing ───────────────────────────────────────────────
  const processReportFile = async (file) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) { showToast("⚠️ Please upload an image or PDF", true); return; }
    if (file.size > 10 * 1024 * 1024) { showToast("⚠️ File too large — max 10 MB", true); return; }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target.result;
      const parts = dataUrl.split(",");
      const mime = file.type;
      const base64 = parts[1];
      const isPDF = file.type === "application/pdf";
      const previewUrl = isPDF ? null : dataUrl;

      setReportFile({ name: file.name, size: file.size, base64, mime, isPDF, previewUrl });
      setReportExtracted(false);
      setExtractedChips([]);

      showToast("📄 Report loaded — extracting values…", false, "report");
      await extractReportValues(base64, mime, isPDF);
    };
    reader.readAsDataURL(file);
  };

  const handleReportInput = (e) => {
    const file = e.target.files?.[0];
    if (file) processReportFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) processReportFile(file);
  };

  const clearReport = () => {
    setReportFile(null);
    setReportExtracted(false);
    setExtractedChips([]);
    setAutofilled({});
  };

  // ── Gemini extraction ────────────────────────────────────────────────────
  const extractReportValues = async (base64, mime, isPDF) => {
    setExtracting(true);

    const extractPrompt = `You are a medical OCR and data extraction AI. The user has uploaded a blood test / liver function test (LFT) report image or PDF.

Your task: Extract ALL liver-related and relevant blood test values from this report.

Respond ONLY with a valid JSON object. No markdown, no backticks, no explanation. Use this exact structure:
{
  "patientName": "<name from report or null>",
  "age": <integer or null>,
  "gender": "<Male|Female|null>",
  "totalBilirubin": <number or null>,
  "directBilirubin": <number or null>,
  "ast": <number or null>,
  "alt": <number or null>,
  "alkPhos": <number or null>,
  "totalProtein": <number or null>,
  "albumin": <number or null>,
  "pt": <number or null>,
  "bmi": <number or null>,
  "foundFields": ["<list of field names successfully found>"],
  "reportSummary": "<1 sentence describing the report type>"
}

Rules:
- Only fill a field if you can clearly read the value. Otherwise use null.
- Convert units if needed (µmol/L bilirubin → mg/dL: divide by 17.1).
- Total Protein may appear as "Total Proteins", "Serum Protein", or "TP" — extract it.
- Albumin may appear as "Serum Albumin" or "ALB".
- AST may appear as "SGOT", ALT as "SGPT".
- Alkaline Phosphatase may appear as "ALP" or "Alk. Phos".
- If not a medical report, set all to null.
- Do NOT guess — only extract what is clearly visible.`;

    try {
      const userContent = isPDF
        ? [{ type: "text", text: extractPrompt + "\n\n[Note: PDF uploaded — please extract values from context]" }]
        : [
            {
              type: "image",
              source: { type: "base64", media_type: mime, data: base64 }
            },
            { type: "text", text: extractPrompt }
          ];

      const resp = await fetch(ANTHROPIC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: ANTHROPIC_MODEL,
          max_tokens: 700,
          messages: [{ role: "user", content: userContent }]
        })
      });

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const apiData = await resp.json();
      const raw = apiData?.content?.[0]?.text || "";
      const extracted = safeParseJSON(raw);

      if (!extracted) throw new Error("No JSON returned");
      autofillForm(extracted);

    } catch (err) {
      console.error("Extraction error:", err);
      showToast("⚠️ Could not extract values — please fill manually", true);
    } finally {
      setExtracting(false);
    }
  };

  // ── Autofill from extracted data ─────────────────────────────────────────
  const autofillForm = (data) => {
    const filled = {};
    const chips = [];

    const fieldKeys = ["patientName", "age", "totalBilirubin", "directBilirubin",
      "ast", "alt", "alkPhos", "totalProtein", "albumin", "pt", "bmi"];

    setForm(prev => {
      const next = { ...prev };

      if (data.gender && ["Male", "Female"].includes(data.gender)) {
        next.gender = data.gender;
        filled.gender = true;
      }

      fieldKeys.forEach(key => {
        const val = data[key];
        if (val !== null && val !== undefined && val !== "") {
          next[key] = String(val);
          filled[key] = true;
          const meta = FIELD_MAP[key];
          if (meta) chips.push({ key, label: meta.label, value: val, unit: meta.unit });
        }
      });

      next.deRitis = computeDeRitis(next.ast, next.alt);
      next.agRatio = computeAGRatio(next.totalProtein, next.albumin);
      return next;
    });

    setAutofilled(filled);
    setExtractedChips(chips);

    if (chips.length > 0) {
      setReportExtracted(true);
      showToast(`✓ ${chips.length} values extracted from your report`, false, "report");
    } else {
      showToast("⚠️ No values found — please fill manually", true);
    }
  };

  // ── Build Gemini prediction payload ────────────────────────────────────────
  const buildPredictionPrompt = () => {
    const f = form;
    const dataSource = inputMode === "report" && reportExtracted
      ? "Blood Report (Auto-extracted by Claude Vision)"
      : "Manual Clinical Entry";

    return `You are a clinical liver disease risk assessment AI with expertise in hepatology.

A patient has the following clinical data (source: ${dataSource}):
- Age: ${f.age || "not provided"} years, Gender: ${f.gender || "not provided"}, BMI: ${f.bmi || "not provided"}
- Total Bilirubin: ${f.totalBilirubin || "not provided"} mg/dL (normal: 0.2–1.2)
- Direct Bilirubin: ${f.directBilirubin || "not provided"} mg/dL (normal: <0.3)
- AST (SGOT): ${f.ast || "not provided"} U/L (normal: <40)
- ALT (SGPT): ${f.alt || "not provided"} U/L (normal: <40)
- Alkaline Phosphatase: ${f.alkPhos || "not provided"} U/L (normal: 44–147)
- De Ritis Ratio (AST/ALT): ${f.deRitis || "not calculated"} (normal ~1.0; >2 suggests alcoholic liver disease)
- Total Protein: ${f.totalProtein || "not provided"} g/dL (normal: 6.0–8.3)
- Albumin: ${f.albumin || "not provided"} g/dL (normal: 3.5–5.0)
- A/G Ratio: ${f.agRatio || "not calculated"} (normal: 1.0–2.5)
- Prothrombin Time: ${f.pt || "not provided"} sec (normal: 11–13.5)
- Alcohol Consumption: ${f.alcohol}
- Hepatitis History: ${f.hepatitis}
- Symptom Severity (0–10): ${f.symptoms}

Respond ONLY with valid JSON — no markdown, no backticks:
{
  "riskScore": <0–100>,
  "riskTier": "<Low|Moderate|High>",
  "dataSource": "<string>",
  "features": [
    {"name":"<parameter name>","impact":<0.0–1.0>,"direction":"<positive|negative>"},
    {"name":"<parameter name>","impact":<0.0–1.0>,"direction":"<positive|negative>"},
    {"name":"<parameter name>","impact":<0.0–1.0>,"direction":"<positive|negative>"},
    {"name":"<parameter name>","impact":<0.0–1.0>,"direction":"<positive|negative>"},
    {"name":"<parameter name>","impact":<0.0–1.0>,"direction":"<positive|negative>"}
  ],
  "insights": [
    {"type":"<warning|info|positive>","title":"<max 5 words>","text":"<1-2 sentences>"},
    {"type":"<warning|info|positive>","title":"<max 5 words>","text":"<1-2 sentences>"},
    {"type":"<warning|info|positive>","title":"<max 5 words>","text":"<1-2 sentences>"}
  ],
  "recommendation": "<2-3 sentence physician recommendation>"
}

Rules: riskScore 0–30=Low, 31–65=Moderate, 66–100=High. impact=1.0 means critically abnormal. direction=positive increases risk. Base reasoning on current hepatology guidelines.`;
  };

  // ── Validate form ─────────────────────────────────────────────────────────
  const validate = () => {
    const required = { age: "Age", gender: "Gender", totalBilirubin: "Total Bilirubin", ast: "AST", alt: "ALT", albumin: "Albumin" };
    for (const [k, label] of Object.entries(required)) {
      if (!form[k]) { showToast(`⚠️ Please fill in: ${label}`, true); return false; }
    }
    return true;
  };

  // ── Run prediction ─────────────────────────────────────────────────────────
  const runPrediction = async () => {
    if (!validate()) return;
    setLoading(true);
    setError("");

    try {
      const prompt = buildPredictionPrompt();
      const resp = await fetch(ANTHROPIC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: ANTHROPIC_MODEL,
          max_tokens: 1600,
          messages: [{ role: "user", content: prompt }]
        })
      });

      if (!resp.ok) { const e = await resp.json(); throw new Error(e?.error?.message || `HTTP ${resp.status}`); }
      const apiData = await resp.json();
      const raw = apiData?.content?.[0]?.text || "";
      const parsed = safeParseJSON(raw);
      if (!parsed) throw new Error("No JSON in response — check API key");

      setResult(parsed);
      setHistory(prev => [{
        name: form.patientName || "Anonymous",
        score: parsed.riskScore,
        tier: (parsed.riskTier || "Low").toLowerCase(),
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        age: form.age, gender: form.gender, isReport: inputMode === "report" && reportExtracted
      }, ...prev].slice(0, 6));

      showToast(`✓ Analysis complete — ${inputMode === "report" ? "Blood Report" : "Manual Entry"}`, false, inputMode === "report" ? "report" : "");

    } catch (err) {
      console.error(err);
      setError(`Error: ${err.message}. Check your API key or network.`);
      showToast("⚠️ Analysis failed", true);
    } finally {
      setLoading(false);
    }
  };

  // ── Render helpers ──────────────────────────────────────────────────────────
  const renderFormField = (key) => {
    const meta = FIELD_MAP[key];
    if (!meta) return null;
    const isAuto = meta.type === "auto";
    const isAutofilled = autofilled[key];

    return (
      <div className="hs-form-group" key={key}>
        <label className="hs-label">
          {meta.label}
          {meta.unit && (
            <span className={`hs-unit${isAuto ? " auto" : ""}`}>{meta.unit}</span>
          )}
        </label>
        {meta.type === "select" ? (
          <select
            className={`hs-select${isAutofilled ? " autofilled" : ""}`}
            value={form[key]}
            onChange={e => handleChange(key, e.target.value)}
          >
            <option value="">Select</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        ) : (
          <input
            className={`hs-input${isAuto ? " auto-calc" : ""}${isAutofilled ? " autofilled" : ""}`}
            type={isAuto ? "text" : meta.type}
            value={form[key]}
            readOnly={isAuto}
            placeholder={meta.placeholder}
            step={meta.step}
            onChange={isAuto ? undefined : e => handleChange(key, e.target.value)}
          />
        )}
      </div>
    );
  };

  const tierClass = result ? (result.riskTier || "Low").toLowerCase() : "";

  return (
    <div className="hs-wrap">
      <div className="hs-grid-bg" />

      {/* Header */}
      <header className="hs-header">
        <div className="hs-logo">
          <div className="hs-logo-icon">🫀</div>
          <div className="hs-logo-text">Hepato<span>Scan</span> AI</div>
        </div>
        <div className="hs-badge">✦ Gemini 2.0 Flash</div>
      </header>

      {/* Hero */}
      <div className="hs-hero">
        <h1>Liver Disease <em>Risk Assessment</em></h1>
        <p>Upload a blood test report or enter lab values manually. Gemini AI analyses your clinical data and delivers an evidence-based risk prediction.</p>
      </div>

      {/* Main grid */}
      <div className="hs-main">

        {/* ── LEFT PANEL ── */}
        <div>
          <div className="hs-card">
            <div className="hs-card-title">Patient Clinical Parameters</div>

            {/* Mode switcher */}
            <div className="hs-mode-switcher">
              <button
                className={`hs-mode-tab ${inputMode === "manual" ? "active-manual" : ""}`}
                onClick={() => setInputMode("manual")}
              >
                ✏️ &nbsp;Manual Entry
              </button>
              <button
                className={`hs-mode-tab ${inputMode === "report" ? "active-report" : ""}`}
                onClick={() => setInputMode("report")}
              >
                📄 &nbsp;Upload Blood Report
              </button>
            </div>

            {/* Report upload section */}
            {inputMode === "report" && (
              <div style={{ marginBottom: 16 }}>
                {!reportFile ? (
                  <div
                    className="hs-drop-zone"
                    onDragOver={e => e.preventDefault()}
                    onDrop={handleDrop}
                  >
                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={handleReportInput} />
                    <span className="hs-drop-icon">🩸</span>
                    <div className="hs-drop-label">Drop your blood test report here or click to browse</div>
                    <div className="hs-drop-sub">JPEG · PNG · WebP · PDF · Max 10 MB</div>
                    <div className="hs-drop-badges">
                      <span className="hs-drop-badge">LFT Report</span>
                      <span className="hs-drop-badge">CBC Panel</span>
                      <span className="hs-drop-badge">Lab PDF</span>
                      <span className="hs-drop-badge">Scanned Report</span>
                    </div>
                  </div>
                ) : (
                  <div className="hs-preview-wrap">
                    {reportFile.isPDF ? (
                      <div className="hs-pdf-placeholder">
                        <span className="hs-pdf-icon">📄</span>
                        <div className="hs-pdf-name">{reportFile.name}</div>
                      </div>
                    ) : (
                      <img
                        className="hs-preview-img"
                        src={reportFile.previewUrl}
                        alt="Uploaded blood test report preview"
                      />
                    )}
                    <div className="hs-preview-meta">
                      <span className="hs-preview-name">
                        {reportFile.name} ({(reportFile.size / 1024).toFixed(0)} KB)
                      </span>
                      <button className="hs-clear-btn" onClick={clearReport}>✕ Remove</button>
                    </div>
                  </div>
                )}

                {extracting && (
                  <div className="hs-extract-status">
                    <div className="hs-extract-spinner" />
                    <span>Gemini is reading your blood report and extracting values…</span>
                  </div>
                )}

                {extractedChips.length > 0 && (
                  <div className="hs-chips">
                    {extractedChips.map(c => (
                      <span key={c.key} className="hs-chip">
                        {c.label}: <span>{c.value}{c.unit ? " " + c.unit : ""}</span>
                      </span>
                    ))}
                  </div>
                )}

                {reportExtracted && (
                  <div className="hs-autofill-notice">
                    ✓ Values auto-filled from your report — review &amp; edit below if needed
                    <button className="hs-edit-btn">Review ↓</button>
                  </div>
                )}
              </div>
            )}

            {/* Demographics */}
            <div className="hs-section-heading">Demographics</div>
            <div className="hs-form-grid">
              {renderFormField("patientName")}
              {renderFormField("age")}
              {renderFormField("gender")}
              {renderFormField("bmi")}
            </div>

            {/* Bilirubin */}
            <div className="hs-section-heading">Bilirubin Panel</div>
            <div className="hs-form-grid">
              {renderFormField("totalBilirubin")}
              {renderFormField("directBilirubin")}
            </div>

            {/* Enzymes */}
            <div className="hs-section-heading">Liver Enzymes — De Ritis Auto-Computed</div>
            <div className="hs-form-grid">
              {renderFormField("ast")}
              {renderFormField("alt")}
              {renderFormField("alkPhos")}
              {renderFormField("deRitis")}
            </div>

            {/* Protein */}
            <div className="hs-section-heading">Protein &amp; Albumin</div>
            <div className="hs-form-grid">
              {renderFormField("totalProtein")}
              {renderFormField("albumin")}
              {renderFormField("agRatio")}
              {renderFormField("pt")}
            </div>

            {/* Lifestyle */}
            <div className="hs-section-heading">Lifestyle Risk Factors</div>
            <div className="hs-form-grid">
              <div className="hs-form-group">
                <label className="hs-label">Alcohol Consumption</label>
                <div className="hs-toggle-group">
                  {["None", "Moderate", "Heavy"].map(v => (
                    <button
                      key={v}
                      className={`hs-toggle-btn${form.alcohol === v ? " active" : ""}`}
                      onClick={() => handleChange("alcohol", v)}
                    >{v}</button>
                  ))}
                </div>
              </div>
              <div className="hs-form-group">
                <label className="hs-label">Hepatitis History</label>
                <div className="hs-toggle-group">
                  {["No", "Hep B", "Hep C"].map(v => (
                    <button
                      key={v}
                      className={`hs-toggle-btn${form.hepatitis === v ? " active" : ""}`}
                      onClick={() => handleChange("hepatitis", v)}
                    >{v}</button>
                  ))}
                </div>
              </div>
              <div className="hs-form-group full">
                <label className="hs-label">
                  Symptom Severity <span className="hs-unit">0–10 scale</span>
                </label>
                <div className="hs-range-wrap">
                  <input
                    type="range" className="hs-range"
                    min="0" max="10"
                    value={form.symptoms}
                    onChange={e => handleChange("symptoms", e.target.value)}
                  />
                  <span className="hs-range-val">{form.symptoms}</span>
                </div>
              </div>
            </div>

            {/* Submit */}
            <button className="hs-predict-btn" onClick={runPrediction} disabled={loading}>
              {loading && <div className="hs-btn-spinner" />}
              {loading ? "Analysing…" : inputMode === "report" && reportExtracted ? "Analyse Blood Report Data" : "Analyse Patient Data"}
            </button>

            {error && <div className="hs-error">{error}</div>}
          </div>
        </div>

        {/* ── RIGHT PANEL ── */}
        <div>
          <div className="hs-result-card">
            <div className="hs-card-title">
              Prediction Result
              {result && (
                <span className={`hs-source-tag ${inputMode === "report" && reportExtracted ? "report" : "manual"}`}>
                  {inputMode === "report" && reportExtracted ? "Blood Report" : "Manual Entry"}
                </span>
              )}
            </div>

            {result ? (
              <>
                <div className="hs-risk-center">
                  <div className="hs-risk-label-top">Risk Score</div>
                  <div className={`hs-risk-score ${tierClass}`}>{result.riskScore}%</div>
                  <Gauge score={result.riskScore} />
                  <span className={`hs-risk-tier ${tierClass}`}>{result.riskTier} Risk</span>
                </div>

                <div className="hs-divider" />
                <div className="hs-card-title" style={{ marginBottom: 14 }}>Feature Importance (XAI)</div>
                {(result.features || []).slice(0, 5).map((f, i) => {
                  const pct = Math.round((f.impact || 0) * 100);
                  const fillClass = f.direction === "positive" && pct > 70 ? "danger" : f.direction === "positive" && pct > 40 ? "warning" : "";
                  return (
                    <div className="hs-feature-bar-wrap" key={i}>
                      <div className="hs-feature-bar-label">
                        <span>{f.name}</span><span>{pct}%</span>
                      </div>
                      <div className="hs-feature-bar-track">
                        <div className={`hs-feature-bar-fill ${fillClass}`} style={{ width: pct + "%" }} />
                      </div>
                    </div>
                  );
                })}

                <div className="hs-divider" />
                <div className="hs-card-title" style={{ marginBottom: 14 }}>Clinical Insights — Claude AI</div>
                {(result.insights || []).map((ins, i) => (
                  <div key={i} className={`hs-advice-block ${ins.type}`}>
                    <div className="hs-advice-label">
                      {ins.type === "warning" ? "⚠ " : ins.type === "positive" ? "✓ " : "ℹ "}{ins.title}
                    </div>
                    {ins.text}
                  </div>
                ))}
                {result.recommendation && (
                  <div className="hs-advice-block rec">
                    <div className="hs-advice-label">📋 Physician Recommendation</div>
                    {result.recommendation}
                  </div>
                )}
              </>
            ) : (
              <div className="hs-empty-result">
                <span className="hs-empty-icon">🫀</span>
                <p>Fill in patient data and click<br />Analyse to see results</p>
              </div>
            )}
          </div>

          {/* Benchmark */}
          <div className="hs-benchmark-card">
            <div className="hs-card-title">Model Benchmark Reference</div>
            {[
              { name: "Claude Sonnet 4 (Active)", acc: "Live ✓", best: true },
              { name: "XGBoost (Literature)", acc: "87.4%" },
              { name: "Random Forest (Literature)", acc: "83.7%" },
              { name: "SVM (Literature)", acc: "85.2%" },
              { name: "Decision Stump (Original)", acc: "70.67%" },
            ].map((m, i) => (
              <div className="hs-model-row" key={i}>
                <span className="hs-model-name">{m.name}</span>
                <span className={`hs-model-acc${m.best ? " best" : ""}`}>{m.acc}</span>
              </div>
            ))}
            <p className="hs-comparison-note">Literature benchmark values from published studies. Claude provides clinical reasoning beyond fixed accuracy metrics.</p>
          </div>

          {/* Session History */}
          <div className="hs-history-card">
            <div className="hs-card-title">Patient Session History</div>
            {history.length === 0 ? (
              <div className="hs-hist-empty">No predictions yet this session</div>
            ) : (
              history.map((h, i) => {
                const col = h.tier === "high" ? "var(--danger)" : h.tier === "moderate" ? "var(--warning)" : "var(--ok)";
                return (
                  <div className="hs-hist-item" key={i}>
                    <div className={`hs-hist-dot ${h.tier}`} />
                    <div style={{ flex: 1 }}>
                      <div className="hs-hist-name">{h.name}{h.isReport ? " 📄" : ""}</div>
                      <div className="hs-hist-meta">{h.age ? h.age + "y" : "—"} · {h.gender || "—"} · {h.time}</div>
                    </div>
                    <div className="hs-hist-score" style={{ color: col }}>{h.score}%</div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Toast */}
      <div className={`hs-toast${toast.show ? " show" : ""}${toast.type === "error" ? " error" : toast.type === "report" ? " report" : ""}`}>
        {toast.msg}
      </div>
    </div>
  );
}
