"use client";

import { useState, useEffect, useCallback } from "react";
import { Sun, Moon } from "lucide-react";

// --- LMS data types ---
interface SegmentData {
  bsaStart: number;
  bsaEnd: number;
  count: number;
  L: number[];
  M: number[];
  S: number[];
}
type Lms4Data = Record<string, SegmentData>;

// --- LMS Z-score formula (Cole & Green 1992) ---
function lmsZScore(x: number, L: number, M: number, S: number): number {
  if (Math.abs(L) < 1e-6) {
    return Math.log(x / M) / S;
  }
  return (Math.pow(x / M, L) - 1) / (L * S);
}

// Look up LMS params by BSA (nearest integer step, step=0.001)
function getLMS(
  data: SegmentData,
  bsa: number
): { L: number; M: number; S: number } | null {
  const idx = Math.round((bsa - data.bsaStart) / 0.001);
  if (idx < 0 || idx >= data.count) return null;
  return { L: data.L[idx], M: data.M[idx], S: data.S[idx] };
}

// Haycock BSA (m²)
function calcBSA(heightCm: number, weightKg: number): number {
  return 0.024265 * Math.pow(heightCm, 0.3964) * Math.pow(weightKg, 0.5378);
}

const SEGMENTS = [
  { key: "SEG1", label: "RCA（右冠動脈近位部）", seg: "Seg 1" },
  { key: "SEG5", label: "LMCA（左冠動脈主幹部）", seg: "Seg 5" },
  { key: "SEG6", label: "LAD（左前下行枝近位部）", seg: "Seg 6" },
  { key: "SEG11", label: "LCX（左回旋枝近位部）", seg: "Seg 11" },
];

function zColor(z: number | null): string {
  if (z === null) return "";
  if (z >= 10) return "text-red-600 dark:text-red-400 font-bold";
  if (z >= 2.5) return "text-orange-500 dark:text-orange-400 font-semibold";
  if (z >= 2.0) return "text-yellow-600 dark:text-yellow-400";
  return "text-emerald-600 dark:text-emerald-400";
}

function zLabel(z: number | null): string {
  if (z === null) return "—";
  if (z >= 10) return "巨大瘤";
  if (z >= 2.5) return "拡張あり";
  if (z >= 2.0) return "境界";
  return "正常";
}

export default function Home() {
  const [dark, setDark] = useState(false);
  const [lmsData, setLmsData] = useState<Lms4Data | null>(null);
  const [loading, setLoading] = useState(true);

  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [diameters, setDiameters] = useState<Record<string, string>>({
    SEG1: "",
    SEG5: "",
    SEG6: "",
    SEG11: "",
  });

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    fetch("/lms4_data.json")
      .then((r) => r.json())
      .then((d: Lms4Data) => {
        setLmsData(d);
        setLoading(false);
      });
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };

  const heightNum = parseFloat(height);
  const weightNum = parseFloat(weight);
  const bsa =
    !isNaN(heightNum) && !isNaN(weightNum) && heightNum > 0 && weightNum > 0
      ? calcBSA(heightNum, weightNum)
      : null;

  const calcZ = useCallback(
    (segKey: string, diamStr: string): number | null => {
      if (!lmsData || !bsa) return null;
      const diam = parseFloat(diamStr);
      if (isNaN(diam) || diam <= 0) return null;
      const sheetKey = `${segKey}H${sex}`;
      const seg = lmsData[sheetKey];
      if (!seg) return null;
      const lms = getLMS(seg, bsa);
      if (!lms) return null;
      return lmsZScore(diam, lms.L, lms.M, lms.S);
    },
    [lmsData, bsa, sex]
  );

  const results = SEGMENTS.map((s) => ({
    ...s,
    diam: diameters[s.key],
    z: calcZ(s.key, diameters[s.key]),
  }));

  const anyInput = Object.values(diameters).some((v) => v !== "");

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
            川崎病 冠動脈 Z スコア
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Z Score Project LMS4 ／ BSA: Haycock 法
          </p>
        </div>
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          aria-label="テーマ切り替え"
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 space-y-6">
        {loading && (
          <p className="text-center text-slate-400 dark:text-slate-500 text-sm">
            データを読み込み中...
          </p>
        )}

        {/* Patient inputs */}
        <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
            患者情報
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                身長 (cm)
              </span>
              <input
                type="number"
                min="30"
                max="250"
                step="0.1"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="例: 95"
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                体重 (kg)
              </span>
              <input
                type="number"
                min="1"
                max="200"
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="例: 14"
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </label>
          </div>

          <div className="flex gap-4 items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              性別
            </span>
            <div className="flex rounded-lg overflow-hidden border border-slate-200 dark:border-slate-600">
              <button
                type="button"
                onClick={() => setSex("M")}
                className={`px-4 py-1.5 text-sm font-medium transition-colors ${
                  sex === "M"
                    ? "bg-blue-500 text-white"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                男
              </button>
              <button
                type="button"
                onClick={() => setSex("F")}
                className={`px-4 py-1.5 text-sm font-medium transition-colors border-l border-slate-200 dark:border-slate-600 ${
                  sex === "F"
                    ? "bg-pink-500 text-white"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                女
              </button>
            </div>
          </div>

          {bsa !== null && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              BSA（Haycock）:{" "}
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {bsa.toFixed(3)} m²
              </span>
            </p>
          )}
        </section>

        {/* Coronary diameter inputs */}
        <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
            冠動脈径（mm）— 空欄はスキップ
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SEGMENTS.map((s) => (
              <label key={s.key} className="flex flex-col gap-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {s.label}
                </span>
                <input
                  type="number"
                  min="0.5"
                  max="30"
                  step="0.1"
                  value={diameters[s.key]}
                  onChange={(e) =>
                    setDiameters((prev) => ({
                      ...prev,
                      [s.key]: e.target.value,
                    }))
                  }
                  placeholder="mm"
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Results */}
        {bsa !== null && anyInput && (
          <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
            <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
              Z スコア結果
            </h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 dark:text-slate-500">
                  <th className="pb-2 font-medium">血管</th>
                  <th className="pb-2 font-medium text-right">径 (mm)</th>
                  <th className="pb-2 font-medium text-right">Z スコア</th>
                  <th className="pb-2 font-medium text-right">判定</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {results.map((r) => {
                  if (!r.diam) return null;
                  const zRounded =
                    r.z !== null ? Math.round(r.z * 100) / 100 : null;
                  return (
                    <tr key={r.key}>
                      <td className="py-2.5 text-slate-700 dark:text-slate-300">
                        {r.seg}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                        {r.diam}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono ${zColor(r.z)}`}
                      >
                        {zRounded !== null
                          ? (zRounded >= 0 ? "+" : "") + zRounded.toFixed(2)
                          : "範囲外"}
                      </td>
                      <td className={`py-2.5 text-right ${zColor(r.z)}`}>
                        {r.z !== null ? zLabel(r.z) : "範囲外"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="pt-2 space-y-1">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                <span className="font-semibold text-orange-500">Z ≥ 2.5</span>{" "}
                冠動脈拡張（AHA 2017基準）
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                <span className="font-semibold text-red-600">Z ≥ 10</span>{" "}
                巨大冠動脈瘤
              </p>
              {bsa < 0.139 || bsa > 2.299 ? (
                <p className="text-xs text-orange-500">
                  ※ BSA が参照範囲外（0.139–2.299 m²）のため計算できない血管があります
                </p>
              ) : null}
            </div>
          </section>
        )}
      </main>

      <footer className="px-6 py-4 text-center text-xs text-slate-400 dark:text-slate-600">
        Z Score Project LMS4 に基づく。本ツールは診療支援目的です。最終判断は必ず医師が行ってください。
      </footer>
    </div>
  );
}
