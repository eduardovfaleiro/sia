import { fetchOportunidade } from "./oportunidades.api";
import { daysUntil } from "./oportunidades.countdown";
import { posterSummary, posterTag, posterTitle, shorten, storyHeadline } from "./oportunidades.instagram";
import { BORDER, COLORS, drawJpeg, failure, jpegResponse, sizeFor, Underline } from "./oportunidades.instagram-canvas";
import { parseOportunidadeId } from "./oportunidades.route-id";
import { loadSafely } from "./oportunidades.safe-load";
import type { OportunidadeDetail } from "./oportunidades.types";

const SIZE = { width: 1080, height: 1920 };
const MAX_ITEMS = 4;
const MAX_IDS = 10;
const MAX_LIST_TITLE = 80;
const SINGLE_TITLE_SIZES = [
  { upTo: 40, size: 92 },
  { upTo: 90, size: 76 },
  { upTo: 140, size: 58 },
  { upTo: Infinity, size: 46 },
];
const LIST_TITLE_SIZES = [
  { upTo: 60, size: 56 },
  { upTo: Infinity, size: 44 },
];

function Card({ oportunidade, single }: { oportunidade: OportunidadeDetail; single: boolean }) {
  const fullTitle = posterTitle(oportunidade.title);
  const title = single ? fullTitle : shorten(fullTitle, MAX_LIST_TITLE);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        background: COLORS.surface,
        border: BORDER,
        padding: single ? "36px 42px" : "24px 34px",
      }}
    >
      <div
        style={{
          display: "flex",
          fontFamily: "Caveat Brush",
          fontWeight: 400,
          fontSize: sizeFor(title, single ? SINGLE_TITLE_SIZES : LIST_TITLE_SIZES),
          lineHeight: 1,
        }}
      >
        {title}
      </div>
      {single && (
        <div style={{ display: "flex", marginTop: 24, fontWeight: 600, fontSize: 38, lineHeight: 1.32 }}>
          {posterSummary(oportunidade)}
        </div>
      )}
    </div>
  );
}

function Story({ items, daysLeft, mascot }: { items: OportunidadeDetail[]; daysLeft: number; mascot: string }) {
  const visible = items.slice(0, MAX_ITEMS);
  const hidden = items.length - visible.length;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "270px 70px 280px",
        background: COLORS.accent,
        color: COLORS.ink,
        fontFamily: "Archivo",
        fontWeight: 800,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        <div style={{ display: "flex", background: COLORS.danger, border: BORDER, padding: "14px 30px", fontSize: 44 }}>
          {posterTag(items[0])}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 30,
            fontFamily: "Caveat Brush",
            fontWeight: 400,
            fontSize: 150,
            lineHeight: 0.98,
          }}
        >
          {storyHeadline(daysLeft)}
        </div>
        <Underline />
        <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: 22, marginTop: 44 }}>
          {visible.map((oportunidade) => (
            <Card key={oportunidade.id} oportunidade={oportunidade} single={items.length === 1} />
          ))}
          {hidden > 0 && <div style={{ display: "flex", fontSize: 40 }}>{`e mais ${hidden} no site`}</div>}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: COLORS.ink,
            color: COLORS.surface,
            padding: "26px 34px",
            fontSize: 44,
          }}
        >
          <div style={{ display: "flex" }}>Link na bio</div>
          <div style={{ display: "flex", marginTop: 8, fontWeight: 600, fontSize: 32 }}>sia-ufsc.vercel.app</div>
          <div style={{ display: "flex", marginTop: 20, fontWeight: 600, fontSize: 26 }}>Site oficial da SINTER:</div>
          <div style={{ display: "flex", marginTop: 4, fontWeight: 600, fontSize: 26 }}>oportunidadesinternacionais.ufsc.br</div>
        </div>
        <img src={mascot} width={400} height={337} alt="" />
      </div>
    </div>
  );
}

function parseIds(raw: string | null): number[] | null {
  const ids = (raw ?? "").split(",").map(parseOportunidadeId);
  const valid = ids.filter((id) => id !== null);
  return valid.length === ids.length && valid.length <= MAX_IDS ? valid : null;
}

export async function instagramStory(rawIds: string | null): Promise<Response> {
  const ids = parseIds(rawIds);
  if (!ids) return failure("Oportunidade não encontrada", 404);

  const image = await loadSafely(async () => {
    const found = await Promise.all(ids.map((id) => fetchOportunidade(id)));
    const items = found.filter((item) => item !== null);
    const deadline = items[0]?.deadline;
    if (!deadline || items.length < ids.length || items.some((item) => item.deadline !== deadline)) return null;

    const daysLeft = daysUntil(deadline, new Date());
    if (daysLeft < 0) return null;
    return drawJpeg(SIZE, (mascot) => <Story items={items} daysLeft={daysLeft} mascot={mascot} />);
  });
  if (!image.ok) return failure("Não foi possível criar a imagem agora. Tente de novo mais tarde.", 502);
  if (!image.data) return failure("Oportunidade não encontrada ou sem prazo aberto em comum", 404);
  return jpegResponse(image.data, "no-store");
}
