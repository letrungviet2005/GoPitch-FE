import React, { useEffect, useRef, useState } from "react";
import apiClient from "../../services/apiClient";

interface ModelAsset {
  id: number;
  pitchId: number;
  versionNumber: number;
  status: string;
  fileName: string;
  fileSizeBytes: number;
  fileUrl: string;
}

interface Venue3DViewerProps {
  clubId: number;
  clubName: string;
  sport?: string;
  pitches?: { id?: number; name: string }[];
}

const SPORT_PALETTE: Record<
  string,
  { surface: string; apron: string; lines: string; label: string }
> = {
  "Cầu lông": {
    surface: "#0f766e",
    apron: "#134e4a",
    lines: "#f8fafc",
    label: "Mặt sân cầu lông tiêu chuẩn",
  },
  "Bóng đá": {
    surface: "#15803d",
    apron: "#14532d",
    lines: "#f8fafc",
    label: "Mặt sân bóng đá cỏ nhân tạo",
  },
  Pickleball: {
    surface: "#1d4ed8",
    apron: "#1e3a8a",
    lines: "#f8fafc",
    label: "Mặt sân pickleball tiêu chuẩn",
  },
  Tennis: {
    surface: "#047857",
    apron: "#064e3b",
    lines: "#f8fafc",
    label: "Mặt sân tennis mặt cứng",
  },
  "Bóng rổ": {
    surface: "#c26d1f",
    apron: "#7c2d12",
    lines: "#fffbeb",
    label: "Mặt sân bóng rổ sàn gỗ",
  },
  Golf: {
    surface: "#166534",
    apron: "#14532d",
    lines: "#dcfce7",
    label: "Khu vực fairway & green",
  },
};

export default function Venue3DViewer({
  clubId,
  clubName,
  sport,
  pitches,
}: Venue3DViewerProps) {
  const [assets, setAssets] = useState<ModelAsset[]>([]);
  const [yaw, setYaw] = useState(30);
  const [pitchAngle, setPitchAngle] = useState(32);
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get<ModelAsset[]>(`/clubs/${clubId}/models/public`)
      .then((res) => {
        if (active) setAssets(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setAssets([]);
      });
    return () => {
      active = false;
    };
  }, [clubId]);

  const approvedAsset = assets[0] ?? null;
  const palette = SPORT_PALETTE[sport ?? ""] ?? SPORT_PALETTE["Cầu lông"];
  const courtCount = Math.max(1, Math.min(pitches?.length || 2, 8));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Nền sân vận động dịu mắt
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#e2e8f0");
    grad.addColorStop(1, "#f8fafc");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const cols = courtCount <= 3 ? courtCount : Math.ceil(courtCount / 2);
    const rows = courtCount <= 3 ? 1 : 2;
    const courtW = 1.45;
    const courtD = 0.88;
    const gapX = 0.24;
    const gapZ = 0.28;
    const totalW = cols * courtW + (cols - 1) * gapX;
    const totalD = rows * courtD + (rows - 1) * gapZ;

    const radYaw = (yaw * Math.PI) / 180;
    const radPitch = (pitchAngle * Math.PI) / 180;
    const fitFactor = Math.min(1, 2.9 / Math.max(totalW, totalD * 1.4));
    const scale = 135 * fitFactor * zoom;
    const cx = w / 2;
    const cy = h / 2 + 16;

    const project = (x: number, y: number, z: number): [number, number] => {
      const rx = x * Math.cos(radYaw) - z * Math.sin(radYaw);
      const rz = x * Math.sin(radYaw) + z * Math.cos(radYaw);
      const ry = y * Math.cos(radPitch) - rz * Math.sin(radPitch);
      return [cx + rx * scale, cy - ry * scale];
    };

    const drawQuad = (
      pts: [number, number, number][],
      fill: string,
      stroke?: string,
      lineWidth = 1.2,
    ) => {
      ctx.beginPath();
      pts.forEach(([x, y, z], i) => {
        const [px, py] = project(x, y, z);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const drawLine = (
      a: [number, number, number],
      b: [number, number, number],
      color = palette.lines,
      width = 1.6,
    ) => {
      const [ax, ay] = project(a[0], a[1], a[2]);
      const [bx, by] = project(b[0], b[1], b[2]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };

    // Nền khu phức hợp (đế 3D có độ dày)
    const padX = 0.28;
    const padZ = 0.26;
    const baseMinX = -totalW / 2 - padX;
    const baseMaxX = totalW / 2 + padX;
    const baseMinZ = -totalD / 2 - padZ;
    const baseMaxZ = totalD / 2 + padZ;

    // Đế dưới (tạo cảm giác khối 3D nổi)
    drawQuad(
      [
        [baseMinX, -0.08, baseMinZ],
        [baseMaxX, -0.08, baseMinZ],
        [baseMaxX, -0.08, baseMaxZ],
        [baseMinX, -0.08, baseMaxZ],
      ],
      "#94a3b8",
    );
    drawQuad(
      [
        [baseMinX, 0, baseMinZ],
        [baseMaxX, 0, baseMinZ],
        [baseMaxX, 0, baseMaxZ],
        [baseMinX, 0, baseMaxZ],
      ],
      palette.apron,
      "#0f172a",
      1.4,
    );

    // 4 trụ đèn LED góc cụm sân
    const poleCoords: [number, number][] = [
      [baseMinX + 0.08, baseMinZ + 0.08],
      [baseMaxX - 0.08, baseMinZ + 0.08],
      [baseMinX + 0.08, baseMaxZ - 0.08],
      [baseMaxX - 0.08, baseMaxZ - 0.08],
    ];
    for (const [px, pz] of poleCoords) {
      drawLine([px, 0, pz], [px, 0.55, pz], "#475569", 2.2);
      const [lx, ly] = project(px, 0.58, pz);
      ctx.beginPath();
      ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fde047";
      ctx.fill();
    }

    // Vẽ từng sân con theo đúng số lượng thực tế của CLB
    for (let idx = 0; idx < courtCount; idx++) {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const centerX = -totalW / 2 + courtW / 2 + c * (courtW + gapX);
      const centerZ = -totalD / 2 + courtD / 2 + r * (courtD + gapZ);
      const hw = courtW / 2;
      const hd = courtD / 2;

      // Mặt sân con
      drawQuad(
        [
          [centerX - hw, 0.01, centerZ - hd],
          [centerX + hw, 0.01, centerZ - hd],
          [centerX + hw, 0.01, centerZ + hd],
          [centerX - hw, 0.01, centerZ + hd],
        ],
        palette.surface,
        "#0f172a",
        1,
      );

      // Vạch biên & vạch giữa
      const iw = hw - 0.08;
      const id = hd - 0.07;
      drawLine([centerX - iw, 0.02, centerZ - id], [centerX + iw, 0.02, centerZ - id]);
      drawLine([centerX + iw, 0.02, centerZ - id], [centerX + iw, 0.02, centerZ + id]);
      drawLine([centerX + iw, 0.02, centerZ + id], [centerX - iw, 0.02, centerZ + id]);
      drawLine([centerX - iw, 0.02, centerZ + id], [centerX - iw, 0.02, centerZ - id]);
      drawLine([centerX, 0.02, centerZ - id], [centerX, 0.02, centerZ + id]);

      // Chi tiết 3D theo môn
      if (sport === "Bóng đá") {
        for (const dir of [-1, 1]) {
          const gx = centerX + dir * iw;
          drawLine([gx, 0.02, centerZ - 0.16], [gx, 0.2, centerZ - 0.16], "#f8fafc", 1.8);
          drawLine([gx, 0.02, centerZ + 0.16], [gx, 0.2, centerZ + 0.16], "#f8fafc", 1.8);
          drawLine([gx, 0.2, centerZ - 0.16], [gx, 0.2, centerZ + 0.16], "#f8fafc", 1.8);
        }
      } else if (sport === "Bóng rổ") {
        for (const dir of [-1, 1]) {
          const bx = centerX + dir * (iw - 0.02);
          drawLine([bx, 0.02, centerZ], [bx, 0.32, centerZ], "#f8fafc", 1.8);
          drawLine([bx, 0.26, centerZ - 0.12], [bx, 0.36, centerZ - 0.12], "#f8fafc", 1.8);
          drawLine([bx, 0.26, centerZ + 0.12], [bx, 0.36, centerZ + 0.12], "#f8fafc", 1.8);
          drawLine([bx, 0.36, centerZ - 0.12], [bx, 0.36, centerZ + 0.12], "#f8fafc", 1.8);
          drawLine([bx, 0.26, centerZ - 0.12], [bx, 0.26, centerZ + 0.12], "#f8fafc", 1.8);
        }
      } else if (sport === "Golf") {
        drawLine([centerX + iw * 0.6, 0.02, centerZ], [centerX + iw * 0.6, 0.38, centerZ], "#facc15", 1.8);
        drawLine([centerX + iw * 0.6, 0.38, centerZ], [centerX + iw * 0.6 + 0.14, 0.33, centerZ], "#ef4444", 2);
      } else {
        // Lưới cho cầu lông / pickleball / tennis
        drawLine([centerX, 0.02, centerZ - id - 0.03], [centerX, 0.22, centerZ - id - 0.03], "#e2e8f0", 1.5);
        drawLine([centerX, 0.02, centerZ + id + 0.03], [centerX, 0.22, centerZ + id + 0.03], "#e2e8f0", 1.5);
        drawLine([centerX, 0.22, centerZ - id - 0.03], [centerX, 0.22, centerZ + id + 0.03], "#ffffff", 1.6);
        drawLine([centerX, 0.12, centerZ - id - 0.03], [centerX, 0.12, centerZ + id + 0.03], "#cbd5e1", 1);
      }

      // Nhãn số sân ngay phía trên mặt sân
      const [tx, ty] = project(centerX, 0.04, centerZ + id * 0.55);
      const labelText = pitches?.[idx]?.name
        ? pitches[idx].name.replace(/^Sân\s+/i, "Sân ")
        : `Sân ${idx + 1}`;
      ctx.font = "600 11px 'Be Vietnam Pro', sans-serif";
      const textW = ctx.measureText(labelText).width;
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fillRect(tx - textW / 2 - 5, ty - 9, textW + 10, 16);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, tx, ty - 1);
    }
  }, [yaw, pitchAngle, zoom, palette, sport, courtCount, pitches]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setDragging(true);
    lastPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !lastPos.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setYaw((prev) => prev + dx * 0.6);
    setPitchAngle((prev) => Math.max(12, Math.min(75, prev + dy * 0.4)));
  };

  const handlePointerUp = () => {
    setDragging(false);
    lastPos.current = null;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Mô hình 3D mặt bằng — {clubName}
          </h3>
          <p className="text-xs text-slate-500">
            {approvedAsset
              ? `Mô hình GLB chính thức: ${approvedAsset.fileName} (v${approvedAsset.versionNumber}) · ${courtCount} sân con`
              : `${palette.label} · Quy mô ${courtCount} sân con`}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          {courtCount} sân · 3D tương tác
        </span>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <canvas
          ref={canvasRef}
          width={720}
          height={340}
          tabIndex={0}
          aria-label={`Khung xem mô hình 3D của ${clubName} gồm ${courtCount} sân con. Kéo chuột để xoay, dùng nút phóng to hoặc thu nhỏ.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setYaw((v) => v - 10);
            if (e.key === "ArrowRight") setYaw((v) => v + 10);
            if (e.key === "ArrowUp") setPitchAngle((v) => Math.min(75, v + 5));
            if (e.key === "ArrowDown") setPitchAngle((v) => Math.max(12, v - 5));
          }}
          className="w-full h-64 md:h-80 block cursor-grab active:cursor-grabbing touch-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">Kéo chuột để xoay 360° hoặc dùng phím mũi tên</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
          >
            Thu nhỏ
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
          >
            Phóng to
          </button>
          <button
            type="button"
            onClick={() => {
              setYaw(30);
              setPitchAngle(32);
              setZoom(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
          >
            Đặt lại góc nhìn
          </button>
          {approvedAsset && (
            <a
              href={approvedAsset.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-medium"
            >
              Tải GLB
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
