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
}

const SPORT_PALETTE: Record<string, { surface: string; lines: string; label: string }> = {
  "Cầu lông": { surface: "#0f766e", lines: "#f8fafc", label: "Mặt sân cầu lông tiêu chuẩn (minh họa)" },
  "Bóng đá": { surface: "#15803d", lines: "#f8fafc", label: "Mặt sân bóng đá mini (minh họa)" },
  Pickleball: { surface: "#1d4ed8", lines: "#f8fafc", label: "Mặt sân pickleball (minh họa)" },
  Tennis: { surface: "#047857", lines: "#f8fafc", label: "Mặt sân tennis (minh họa)" },
  "Bóng rổ": { surface: "#b45309", lines: "#f8fafc", label: "Mặt sân bóng rổ (minh họa)" },
  Golf: { surface: "#166534", lines: "#dcfce7", label: "Khu vực fairway / tee minh họa" },
};

export default function Venue3DViewer({ clubId, clubName, sport }: Venue3DViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [assets, setAssets] = useState<ModelAsset[]>([]);
  const [yaw, setYaw] = useState(32);
  const [pitchAngle, setPitchAngle] = useState(28);
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiClient
      .get<ModelAsset[]>(`/clubs/${clubId}/models/public`)
      .then((res) => {
        if (active) setAssets(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setError("Không thể kiểm tra tệp mô hình 3D lúc này. Đang hiển thị mô hình minh họa.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clubId]);

  const approvedAsset = assets[0] ?? null;
  const palette = SPORT_PALETTE[sport ?? ""] ?? SPORT_PALETTE["Cầu lông"];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Nền trung tính
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, w, h);

    const radYaw = (yaw * Math.PI) / 180;
    const radPitch = (pitchAngle * Math.PI) / 180;
    const scale = 120 * zoom;
    const cx = w / 2;
    const cy = h / 2 + 12;

    const project = (x: number, y: number, z: number): [number, number] => {
      const rx = x * Math.cos(radYaw) - z * Math.sin(radYaw);
      const rz = x * Math.sin(radYaw) + z * Math.cos(radYaw);
      const ry = y * Math.cos(radPitch) - rz * Math.sin(radPitch);
      return [cx + rx * scale, cy - ry * scale];
    };

    // Mặt sân 3D đơn giản (hình chữ nhật với vạch sân theo môn)
    const corners: [number, number, number][] = [
      [-1.4, 0, -0.8],
      [1.4, 0, -0.8],
      [1.4, 0, 0.8],
      [-1.4, 0, 0.8],
    ];
    ctx.beginPath();
    corners.forEach(([x, y, z], idx) => {
      const [px, py] = project(x, y, z);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Vạch biên & vạch giữa
    const drawLine = (a: [number, number, number], b: [number, number, number]) => {
      const [ax, ay] = project(a[0], a[1], a[2]);
      const [bx, by] = project(b[0], b[1], b[2]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };
    ctx.strokeStyle = palette.lines;
    ctx.lineWidth = 2;
    drawLine([-1.25, 0.01, -0.68], [1.25, 0.01, -0.68]);
    drawLine([1.25, 0.01, -0.68], [1.25, 0.01, 0.68]);
    drawLine([1.25, 0.01, 0.68], [-1.25, 0.01, 0.68]);
    drawLine([-1.25, 0.01, 0.68], [-1.25, 0.01, -0.68]);
    drawLine([0, 0.01, -0.68], [0, 0.01, 0.68]);

    // Chi tiết 3D đặc trưng theo từng môn
    if (sport === "Bóng đá") {
      // Hai cầu môn hai đầu sân
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      for (const sx of [-1.25, 1.25]) {
        drawLine([sx, 0, -0.25], [sx, 0.24, -0.25]);
        drawLine([sx, 0, 0.25], [sx, 0.24, 0.25]);
        drawLine([sx, 0.24, -0.25], [sx, 0.24, 0.25]);
      }
    } else if (sport === "Bóng rổ") {
      // Hai cột + bảng rổ hai đầu sân
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      for (const sx of [-1.22, 1.22]) {
        drawLine([sx, 0, 0], [sx, 0.42, 0]);
        drawLine([sx, 0.34, -0.18], [sx, 0.48, -0.18]);
        drawLine([sx, 0.34, 0.18], [sx, 0.48, 0.18]);
        drawLine([sx, 0.48, -0.18], [sx, 0.48, 0.18]);
        drawLine([sx, 0.34, -0.18], [sx, 0.34, 0.18]);
      }
    } else if (sport === "Golf") {
      // Cột cờ & hố green
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      drawLine([0.85, 0, 0], [0.85, 0.48, 0]);
      drawLine([0.85, 0.48, 0], [1.05, 0.41, 0]);
      drawLine([1.05, 0.41, 0], [0.85, 0.34, 0]);
    } else {
      // Lưới đứng cho cầu lông / tennis / pickleball
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      drawLine([0, 0, -0.72], [0, 0.28, -0.72]);
      drawLine([0, 0, 0.72], [0, 0.28, 0.72]);
      drawLine([0, 0.28, -0.72], [0, 0.28, 0.72]);
      drawLine([0, 0.14, -0.72], [0, 0.14, 0.72]);
    }
  }, [yaw, pitchAngle, zoom, palette, sport]);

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
    setPitchAngle((prev) => Math.max(10, Math.min(75, prev + dy * 0.4)));
  };

  const handlePointerUp = () => {
    setDragging(false);
    lastPos.current = null;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Xem sân 3D — {clubName}
          </h3>
          <p className="text-xs text-slate-500">
            {approvedAsset
              ? `Mô hình chính thức đã duyệt: ${approvedAsset.fileName} (v${approvedAsset.versionNumber})`
              : `Mô hình minh họa — ${palette.label}. Không phản ánh kích thước hay hiện trạng thực tế của địa điểm.`}
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
            approvedAsset
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-slate-100 text-slate-700 border border-slate-200"
          }`}
        >
          {approvedAsset ? "GLB đã duyệt" : "Mô hình minh họa"}
        </span>
      </div>

      {loading && <p className="text-xs text-slate-500">Đang tải thông tin mô hình 3D...</p>}
      {error && (
        <p role="alert" className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <canvas
          ref={canvasRef}
          width={640}
          height={320}
          tabIndex={0}
          aria-label={`Khung xem mô hình 3D của ${clubName}. Kéo chuột để xoay, dùng nút phóng to hoặc thu nhỏ.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setYaw((v) => v - 10);
            if (e.key === "ArrowRight") setYaw((v) => v + 10);
            if (e.key === "ArrowUp") setPitchAngle((v) => Math.min(75, v + 5));
            if (e.key === "ArrowDown") setPitchAngle((v) => Math.max(10, v - 5));
          }}
          className="w-full h-64 md:h-72 block cursor-grab active:cursor-grabbing touch-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">Kéo để xoay hoặc dùng phím mũi tên</span>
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
              setYaw(32);
              setPitchAngle(28);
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
