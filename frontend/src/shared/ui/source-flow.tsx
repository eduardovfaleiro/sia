import type { CSSProperties } from "react";
import { cx } from "./cx";
import { Mascot } from "./mascot";
import { PauseOffscreen } from "./pause-offscreen";
import { flowLayouts, type FlowLayout, type Rect } from "./source-flow.geometry";
import { toneClasses, type Tone } from "./tones";

export type FlowExample = {
  kicker: string;
  status: string;
  title: string;
  fields: { label: string; value: string }[];
};

export type FlowNode = { name: string; address: string | null };

type SourceFlowProps = {
  description: string;
  sources: FlowNode[];
  caption: string;
  example: FlowExample;
  destinations: FlowNode[];
};

const CYCLE_SECONDS = 11;
const INPUT_SECONDS = 5.8;
const PAPER_GAP_SECONDS = 0.22;

const FIELD_STEPS = ["flow-field-1", "flow-field-2", "flow-field-3"];
const GAP_STEPS = ["flow-gap-1", "flow-gap-2", "flow-gap-3"];
const DESTINATION_STEPS = ["flow-arrive-1", "flow-arrive-2", "flow-arrive-3", "flow-arrive-4"];
const DESTINATION_FILLS = ["bg-mascot-bag", "bg-danger", "bg-positive", "bg-accent"];

const layerClasses = {
  phone: "absolute inset-0 lg:invisible lg:overflow-hidden",
  wide: "invisible absolute inset-0 overflow-hidden lg:visible lg:overflow-visible",
};

const nodeClasses = "absolute top-(--y) left-(--x) h-(--h) w-(--w) lg:top-(--wide-y) lg:left-(--wide-x) lg:h-(--wide-h) lg:w-(--wide-w)";

function place(phone: Rect, wide: Rect) {
  return {
    "--x": `${phone.x}px`,
    "--y": `${phone.y}px`,
    "--w": `${phone.w}px`,
    "--h": `${phone.h}px`,
    "--wide-x": `${wide.x}px`,
    "--wide-y": `${wide.y}px`,
    "--wide-w": `${wide.w}px`,
    "--wide-h": `${wide.h}px`,
  } as CSSProperties;
}

function turnDelay(index: number, count: number, offset = 0) {
  return `${(index * INPUT_SECONDS) / count + offset - CYCLE_SECONDS}s`;
}

export function SourceFlow({ description, sources, caption, example, destinations }: SourceFlowProps) {
  const { phone, wide } = flowLayouts(sources.length);

  return (
    <figure>
      <figcaption className="sr-only">{description}</figcaption>
      <PauseOffscreen>
        <div
          aria-hidden="true"
          style={
            {
              "--height": `${phone.height}px`,
              "--wide-height": `${wide.height}px`,
            } as CSSProperties
          }
          className="flow-stage relative mx-auto h-(--height) w-82 lg:h-(--wide-height) lg:w-240"
        >
          <FlowWires layout={phone} layer="phone" />
          <FlowWires layout={wide} layer="wide" />

          {sources.map((source, index) => (
            <div key={source.name} className={nodeClasses} style={place(phone.sources[index], wide.sources[index])}>
              <div
                className="flow-source relative h-full rounded-box bg-mascot-light edge-strong shadow-raised-sm"
                style={{ animationDelay: turnDelay(index, sources.length) }}
              >
                <span
                  className="flow-source-light absolute inset-0 bg-accent opacity-0"
                  style={{ animationDelay: turnDelay(index, sources.length) }}
                />
                <FlowLabel node={source} />
              </div>
            </div>
          ))}

          <div className={cx(nodeClasses, "flex items-center justify-center")} style={place(phone.mascot, wide.mascot)}>
            <Mascot size="flow" />
          </div>
          <div className={cx(nodeClasses, "flex items-start justify-center")} style={place(phone.caption, wide.caption)}>
            <p className="bg-surface px-2 text-center leading-snug font-bold text-balance">{caption}</p>
          </div>

          <div className={nodeClasses} style={place(phone.card, wide.card)}>
            <FlowCard example={example} />
          </div>

          {destinations.map((destination, index) => (
            <div
              key={destination.name}
              className={nodeClasses}
              style={place(phone.destinations[index], wide.destinations[index])}
            >
              <div className="relative h-full overflow-hidden rounded-box bg-mascot-light edge-strong shadow-raised-sm">
                <span className={cx("absolute inset-0", DESTINATION_STEPS[index], DESTINATION_FILLS[index])} />
                <FlowLabel node={destination} compact />
              </div>
            </div>
          ))}
        </div>
      </PauseOffscreen>
    </figure>
  );
}

function FlowLabel({ node, compact = false }: { node: FlowNode; compact?: boolean }) {
  return (
    <span
      className={cx(
        "relative flex h-full flex-col items-center justify-center px-1 text-center leading-tight font-bold text-balance",
        compact && "text-caption lg:text-body",
      )}
    >
      {node.name}
      {node.address && <span className="text-caption font-regular whitespace-nowrap">{node.address}</span>}
    </span>
  );
}

function FlowCard({ example }: { example: FlowExample }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-box bg-mascot-light edge-strong shadow-raised">
      <div className="flex justify-between bg-ink font-mono text-caption font-bold label-case text-surface">
        <span className="px-3 py-2">{example.kicker}</span>
        <span className="px-3 py-2 text-accent">{example.status}</span>
      </div>
      <div className="flex flex-1 flex-col justify-between p-3">
        <p className="leading-tight font-bold text-balance">{example.title}</p>
        <dl className="flex flex-col gap-1 lg:gap-2">
          {example.fields.map((field, index) => (
            <div key={field.label} className="flex items-center justify-between gap-2">
              <dt className="text-caption text-ink-muted">{field.label}</dt>
              <dd className="relative h-7 flex-1">
                <span className={cx("absolute inset-y-2 right-0 w-24 bg-surface-muted opacity-0", GAP_STEPS[index])} />
                <span className={cx("absolute inset-y-0 right-0 flex items-center", FIELD_STEPS[index])}>
                  <FieldValue tone={index === 0 ? "accent" : "surface"}>{field.value}</FieldValue>
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function FieldValue({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span className={cx("px-2 py-0.5 text-caption font-bold whitespace-nowrap edge-thin", toneClasses[tone])}>
      {children}
    </span>
  );
}

function FlowWires({ layout, layer }: { layout: FlowLayout; layer: keyof typeof layerClasses }) {
  const count = layout.inputs.length;
  const wires = [...layout.inputs, layout.output, ...layout.deliveries];

  return (
    <div className={layerClasses[layer]}>
      <svg
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
        className="absolute top-0 left-0 overflow-visible"
      >
        {wires.map((d) => (
          <path key={d} d={d} strokeWidth="2" className="stroke-mascot-shade" />
        ))}
        {layout.inputs.map((d, index) => (
          <path
            key={d}
            d={d}
            pathLength={1}
            strokeWidth="3.5"
            className="flow-draw flow-input-wire stroke-ink"
            style={{ animationDelay: turnDelay(index, count) }}
          />
        ))}
        <path d={layout.output} pathLength={1} strokeWidth="3.5" className="flow-draw flow-output-wire stroke-ink" />
        {layout.deliveries.map((d) => (
          <path key={d} d={d} pathLength={1} strokeWidth="3.5" className="flow-draw flow-delivery-wire stroke-ink" />
        ))}
      </svg>
      {layout.inputs.map((d, index) =>
        [0, 1].map((paper) => (
          <FlowPaper
            key={`${d}-${paper}`}
            path={d}
            motion="flow-input-paper"
            delay={turnDelay(index, count, paper * PAPER_GAP_SECONDS)}
          />
        )),
      )}
      <FlowPaper path={layout.output} motion="flow-output-paper" />
      {layout.deliveries.map((d) => (
        <FlowPaper key={d} path={d} motion="flow-delivery-paper" />
      ))}
    </div>
  );
}

function FlowPaper({ path, motion, delay }: { path: string; motion: string; delay?: string }) {
  return (
    <span
      className={cx(
        "absolute top-0 left-0 flex h-7 w-5.5 flex-col justify-center gap-1 bg-mascot-light px-1 opacity-0 edge-thin",
        motion,
      )}
      style={{ offsetPath: `path("${path}")`, offsetRotate: "0deg", animationDelay: delay }}
    >
      <span className="h-0.5 bg-ink" />
      <span className="h-0.5 bg-ink" />
      <span className="h-0.5 w-2/3 bg-ink" />
    </span>
  );
}
