"use client";
import { useMemo } from "react";
import QRCode from "qrcode";

const QUIET_MODULES = 2; // the clear white margin around the code, in modules

/**
 * The dark modules of a QR code as one SVG path, and the width of the drawing in modules including the
 * quiet zone. Each run of dark modules along a row is one rectangle. Null if the value cannot be encoded.
 */
const qrPath = (value: string) => {
  try {
    const { size, data } = QRCode.create(value, { errorCorrectionLevel: "M" }).modules;
    let d = "";
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!data[y * size + x]) continue;
        const from = x;
        while (x + 1 < size && data[y * size + x + 1]) x++;
        d += `M${from + QUIET_MODULES} ${y + QUIET_MODULES}h${x - from + 1}v1H${from + QUIET_MODULES}z`;
      }
    }
    return { d, width: size + QUIET_MODULES * 2 };
  } catch {
    return null; // nothing to draw: the wrapper stays as a white square
  }
};

/** A QR code as inline SVG, black on white with a quiet zone, so phone cameras read it from a distance. The qr-dark and
 * qr-light tokens are the same in every theme: a QR code is never themed. */
export const Qr = ({ value, label, className = "" }: { value: string; label: string; className?: string }) => {
  const code = useMemo(() => qrPath(value), [value]);
  return (
    <div role="img" aria-label={label} className={`shrink-0 bg-qr-light ${className}`}>
      {code && (
        <svg viewBox={`0 0 ${code.width} ${code.width}`} shapeRendering="crispEdges" className="block size-full">
          <rect width={code.width} height={code.width} className="fill-qr-light" />
          <path d={code.d} className="fill-qr-dark" />
        </svg>
      )}
    </div>
  );
};
