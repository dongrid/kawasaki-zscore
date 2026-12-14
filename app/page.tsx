"use client";

import { useState, useEffect, useCallback } from "react";
import AppShell from "./components/AppShell";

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
  if (z >= 10) return "text-amber-800 dark:text-amber-300 font-bold";
  if (z >= 2.5) return "text-amber-700 dark:text-amber-300 font-semibold";
  if (z >= 2.0) return "text-amber-600 dark:text-amber-400";
  return "text-slate-900 dark:text-white";
}

function zLabel(z: number | null): string {
  if (z === null) return "—";
  if (z >= 10) return "巨大瘤";
  if (z >= 2.5) return "拡張あり";
  if (z >= 2.0) return "境界";
  return "正常";
}

export default function Home() {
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
    fetch("/lms4_data.json")
      .then((r) => r.json())
      .then((d: Lms4Data) => {
        setLmsData(d);
        setLoading(false);
      });
  }, []);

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
    <AppShell
      title="川崎病 冠動脈 Z スコア"
      maxWidth="2xl"
      footer={<p>Z Score Project LMS4 ／ BSA: Haycock 法</p>}
    >
      <div className="space-y-4">
        {loading && (
          <p className="text-center text-slate-400 dark:text-slate-500 text-sm">
            データを読み込み中...
          </p>
        )}

        {/* Patient inputs */}
        <section className="card space-y-4">
          <h2 className="card-title">
            患者情報
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className="label">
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
                className="field"
              />
            </label>
            <label>
              <span className="label">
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
                className="field"
              />
            </label>
          </div>

          <div>
            <span className="label">性別</span>
            <div className="seg w-40">
              <button
                type="button"
                onClick={() => setSex("M")}
                aria-pressed={sex === "M"}
              >
                男
              </button>
              <button
                type="button"
                onClick={() => setSex("F")}
                aria-pressed={sex === "F"}
              >
                女
              </button>
            </div>
          </div>

          {bsa !== null && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              BSA（Haycock）:{" "}
              <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {bsa.toFixed(3)} m²
              </span>
            </p>
          )}
        </section>

        {/* Coronary diameter inputs */}
        <section className="card space-y-4">
          <h2 className="card-title">
            冠動脈径（mm）— 空欄はスキップ
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SEGMENTS.map((s) => (
              <label key={s.key}>
                <span className="label">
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
                  className="field"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Results */}
        {bsa !== null && anyInput && (
          <section className="card space-y-3">
            <h2 className="card-title">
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
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {results.map((r) => {
                  if (!r.diam) return null;
                  const zRounded =
                    r.z !== null ? Math.round(r.z * 100) / 100 : null;
                  return (
                    <tr key={r.key}>
                      <td className="py-2.5 text-slate-700 dark:text-slate-300">
                        {r.seg}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {r.diam}
                      </td>
                      <td
                        className={`py-2.5 text-right tabular-nums ${zColor(r.z)}`}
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
                <span className="font-semibold text-amber-700 dark:text-amber-300">Z ≥ 2.5</span>{" "}
                冠動脈拡張（AHA 2017基準）
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                <span className="font-semibold text-amber-800 dark:text-amber-300">Z ≥ 10</span>{" "}
                巨大冠動脈瘤
              </p>
              {bsa < 0.139 || bsa > 2.299 ? (
                <p className="note-warn">
                  ※ BSA が参照範囲外（0.139–2.299 m²）のため計算できない血管があります
                </p>
              ) : null}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
