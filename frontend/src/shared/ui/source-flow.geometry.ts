export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Curve = [Point, Point, Point, Point];

export type FlowLayout = {
  width: number;
  height: number;
  sources: Rect[];
  mascot: Rect;
  caption: Rect;
  card: Rect;
  destinations: Rect[];
  inputs: string[];
  output: string;
  deliveries: string[];
};

const WOBBLE = 1.2;
const STEPS_PER_CURVE = 16;

const point = (x: number, y: number): Point => ({ x, y });

function bezier([a, b, c, d]: Curve, t: number): Point {
  const u = 1 - t;
  const mix = (axis: "x" | "y") =>
    u * u * u * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t * t * t * d[axis];
  return point(mix("x"), mix("y"));
}

function straight(from: Point, to: Point): Curve {
  const at = (ratio: number) => point(from.x + (to.x - from.x) * ratio, from.y + (to.y - from.y) * ratio);
  return [from, at(1 / 3), at(2 / 3), to];
}

function sketch(curves: Curve[], seed: number): string {
  const points = curves.flatMap((curve, index) =>
    Array.from({ length: STEPS_PER_CURVE }, (_, step) => bezier(curve, (step + (index ? 1 : 0)) / STEPS_PER_CURVE))
      .concat(index ? [] : [curve[3]]),
  );
  const last = points.length - 1;
  const jittered = points.map(({ x, y }, index) => {
    const shake = index === 0 || index === last ? 0 : WOBBLE;
    const dx = shake * Math.sin(index * 0.55 + seed);
    const dy = shake * Math.cos(index * 0.4 + seed * 2);
    return `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
  });
  return `M${jittered.join("L")}`;
}

function phoneLayout(count: number): FlowLayout {
  const width = 328;
  const center = width / 2;
  const rail = 14;
  const sources = Array.from({ length: count }, (_, index) => ({ x: 36, y: index * 54, w: 288, h: 46 }));
  const sourcesBottom = count * 54 - 8;
  const mascot = { x: 40, y: sourcesBottom + 24, w: 144, h: 128 };
  const mascotCenter = mascot.x + mascot.w / 2;
  const mascotBottom = mascot.y + mascot.h;
  const caption = { x: 188, y: mascot.y + 40, w: 136, h: 72 };
  const card = { x: 20, y: mascotBottom + 24, w: 288, h: 184 };
  const cardBottom = card.y + card.h;
  const destinations = [0, 1, 2, 3].map((index) => ({
    x: index * 83,
    y: cardBottom + 36,
    w: 78,
    h: 44,
  }));

  const inputs = sources.map(({ x, y, h }, index) => {
    const start = point(x, y + h / 2);
    const corner = point(rail, start.y + 20);
    const railEnd = point(rail, sourcesBottom - 4);
    return sketch(
      [
        [start, point(rail + 6, start.y), point(rail, start.y + 6), corner],
        straight(corner, railEnd),
        [railEnd, point(rail, sourcesBottom + 20), point(mascotCenter, sourcesBottom), point(mascotCenter, mascot.y + 10)],
      ],
      index,
    );
  });
  const output = sketch([straight(point(mascotCenter, mascotBottom), point(mascotCenter, card.y))], 5);
  const deliveries = destinations.map(({ x, y, w }, index) => {
    const end = point(x + w / 2, y);
    return sketch([[point(center, cardBottom), point(center, y - 12), point(end.x, y - 24), end]], index + 7);
  });

  return {
    width,
    height: cardBottom + 36 + 44 + 8,
    sources,
    mascot,
    caption,
    card,
    destinations,
    inputs,
    output,
    deliveries,
  };
}

function wideLayout(count: number): FlowLayout {
  const width = 960;
  const sourcesHalf = (count * 80 - 12) / 2;
  const middle = Math.max(sourcesHalf, 100) + 4;
  const height = middle + Math.max(sourcesHalf, 140) + 4;
  const sourcesTop = middle - sourcesHalf;
  const sources = Array.from({ length: count }, (_, index) => ({ x: 0, y: sourcesTop + index * 80, w: 240, h: 68 }));
  const mascot = { x: 306, y: middle - 92, w: 180, h: 160 };
  const caption = { x: 296, y: middle + 82, w: 200, h: 56 };
  const card = { x: 540, y: middle - 100, w: 244, h: 200 };
  const destinations = [0, 1, 2, 3].map((index) => ({ x: 840, y: middle - 26 + (index - 1.5) * 76, w: 116, h: 52 }));
  const hub = point(mascot.x + 8, middle);

  const inputs = sources.map(({ x, y, w, h }, index) => {
    const start = point(x + w, y + h / 2);
    return sketch([[start, point(start.x + 44, start.y), point(hub.x - 44, hub.y), hub]], index);
  });
  const output = sketch([straight(point(mascot.x + mascot.w - 4, middle), point(card.x, middle))], 5);
  const deliveries = destinations.map(({ x, y, h }, index) => {
    const start = point(card.x + card.w, middle);
    const end = point(x, y + h / 2);
    return sketch([[start, point(start.x + 36, start.y), point(end.x - 36, end.y), end]], index + 7);
  });

  return { width, height, sources, mascot, caption, card, destinations, inputs, output, deliveries };
}

export function flowLayouts(count: number) {
  return { phone: phoneLayout(count), wide: wideLayout(count) };
}
