import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { fetchOportunidade } from "./oportunidades.api";
import { posterLabels, posterSummary, posterTag, posterTitle } from "./oportunidades.instagram";
import { parseOportunidadeId } from "./oportunidades.route-id";
import { loadSafely } from "./oportunidades.safe-load";
import type { OportunidadeDetail } from "./oportunidades.types";

const SIZE = { width: 1080, height: 1350 };
const JPEG_QUALITY = 92;
const COLORS = { accent: "#ffe03d", ink: "#0a0a0a", surface: "#f4f1e8", danger: "#ff6b6b", positive: "#5ee08a" };
const BORDER = `6px solid ${COLORS.ink}`;
const TITLE_SIZES = [
  { upTo: 24, size: 164 },
  { upTo: 40, size: 138 },
  { upTo: 60, size: 118 },
  { upTo: 90, size: 94 },
  { upTo: 130, size: 78 },
  { upTo: Infinity, size: 62 },
];
const SUMMARY_SIZES = [
  { upTo: 240, size: 36 },
  { upTo: 320, size: 31 },
  { upTo: Infinity, size: 26 },
];

function sizeFor(text: string, sizes: { upTo: number; size: number }[]): number {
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

function Underline() {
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

function Label({ children, background }: { children: string; background: string }) {
  return (
    <div style={{ display: "flex", background, border: `4px solid ${COLORS.ink}`, padding: "8px 18px", fontSize: 30 }}>
      {children}
    </div>
  );
}

function Poster({ oportunidade, mascot }: { oportunidade: OportunidadeDetail; mascot: string }) {
  const title = posterTitle(oportunidade.title);
  const labels = posterLabels(oportunidade);
  const summary = posterSummary(oportunidade);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: COLORS.accent,
        color: COLORS.ink,
        fontFamily: "Archivo",
        fontWeight: 800,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          justifyContent: "space-between",
          padding: "70px 70px 56px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div
            style={{ display: "flex", background: COLORS.danger, border: BORDER, padding: "14px 30px", fontSize: 44 }}
          >
            {posterTag(oportunidade)}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 36,
              fontFamily: "Caveat Brush",
              fontSize: sizeFor(title, TITLE_SIZES),
              lineHeight: 0.98,
            }}
          >
            {title}
          </div>
          <Underline />
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 550,
              background: COLORS.surface,
              border: BORDER,
              padding: "28px 32px",
            }}
          >
            <div
              style={{ display: "flex", fontWeight: 600, fontSize: sizeFor(summary, SUMMARY_SIZES), lineHeight: 1.32 }}
            >
              {summary}
            </div>
            {labels.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 24 }}>
                {labels.map((label) => (
                  <Label key={label} background={label === "Com bolsa" ? COLORS.positive : COLORS.accent}>
                    {label}
                  </Label>
                ))}
              </div>
            )}
          </div>
          <img src={mascot} width={370} height={312} alt="" />
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          background: COLORS.ink,
          color: COLORS.surface,
          padding: "30px 70px",
          fontSize: 36,
        }}
      >
        <div style={{ display: "flex" }}>@sia.ufsc</div>
        <div style={{ display: "flex" }}>sia-ufsc.vercel.app</div>
      </div>
    </div>
  );
}

async function drawPoster(oportunidade: OportunidadeDetail): Promise<Buffer> {
  const { hand, text, heavy, mascot } = await loadAssets();
  const png = new ImageResponse(<Poster oportunidade={oportunidade} mascot={mascot} />, {
    ...SIZE,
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

function failure(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function instagramPoster(rawId: string): Promise<Response> {
  const id = parseOportunidadeId(rawId);
  if (id === null) return failure("Oportunidade não encontrada", 404);

  const image = await loadSafely(async () => {
    const oportunidade = await fetchOportunidade(id);
    return oportunidade && drawPoster(oportunidade);
  });
  if (!image.ok) return failure("Não foi possível criar a imagem agora. Tente de novo mais tarde.", 502);
  if (!image.data) return failure("Oportunidade não encontrada", 404);

  return new Response(new Uint8Array(image.data), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, s-maxage=3600" },
  });
}
