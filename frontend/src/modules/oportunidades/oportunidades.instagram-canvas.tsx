import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import sharp from "sharp";

const JPEG_QUALITY = 92;
export const COLORS = { accent: "#ffe03d", ink: "#0a0a0a", surface: "#f4f1e8", danger: "#ff6b6b", positive: "#5ee08a" };
export const BORDER = `6px solid ${COLORS.ink}`;

export function sizeFor(text: string, sizes: { upTo: number; size: number }[]): number {
  return sizes.find(({ upTo }) => text.length <= upTo)!.size;
}

const asset = (name: string) => readFile(join(process.cwd(), "assets/instagram", name));

async function loadAssets() {
  const [hand, text, heavy, mascot] = await Promise.all([
    asset("caveat-brush.ttf"),
    asset("archivo-600.ttf"),
    asset("archivo-800.ttf"),
    asset("sia.png"),
  ]);
  return { hand, text, heavy, mascot: `data:image/png;base64,${mascot.toString("base64")}` };
}

export function Underline() {
  return (
    <svg width="560" height="42" viewBox="0 0 300 24" preserveAspectRatio="none">
      <path
        d="M4 14C60 5 130 4 294 7 210 9 120 13 70 19 140 15 200 14 250 17"
        fill="none"
        stroke={COLORS.danger}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export async function drawJpeg(
  size: { width: number; height: number },
  draw: (mascot: string) => ReactElement,
): Promise<Buffer> {
  const { hand, text, heavy, mascot } = await loadAssets();
  const png = new ImageResponse(draw(mascot), {
    ...size,
    fonts: [
      { name: "Caveat Brush", data: hand, weight: 400, style: "normal" },
      { name: "Archivo", data: text, weight: 600, style: "normal" },
      { name: "Archivo", data: heavy, weight: 800, style: "normal" },
    ],
  });
  return sharp(Buffer.from(await png.arrayBuffer()))
    .jpeg({ quality: JPEG_QUALITY })
    .toBuffer();
}

export function jpegResponse(image: Buffer, cacheControl: string): Response {
  return new Response(new Uint8Array(image), {
    headers: { "content-type": "image/jpeg", "cache-control": cacheControl },
  });
}

export function failure(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
