import { SketchFilter } from "./sketch-filter";

type MascotProps = { crop?: "full" | "head"; size?: "logo" | "flow" | "hero" };

const sizeClasses = { logo: "h-10 w-auto sm:h-12", flow: "h-40 w-auto", hero: "h-32 w-auto sm:h-48 lg:h-72" };

const SKETCH_SEEDS = [4, 9, 17];

const SCARF_FRAMES = [
  "M236 157 227 158 218 160 209 162 199 163 190 164 181 163 172 162 163 159 154 155 145 152 135 151 126 151 117 154 108 160 122 176 114 192 123 185 131 181 140 180 149 180 158 182 166 185 175 187 184 187 192 187 201 185 210 183 219 180 227 177 236 175Z",
  "M236 157 227 157 218 157 209 158 199 160 190 162 181 165 172 168 163 169 154 169 145 166 135 162 126 158 117 153 108 150 122 166 114 182 123 184 131 188 140 191 149 194 158 196 166 195 175 193 184 189 192 185 201 182 210 179 219 177 227 176 236 175Z",
  "M236 157 227 157 218 156 209 155 199 155 190 155 181 157 172 159 163 163 154 168 145 172 135 174 126 175 117 173 108 168 122 184 114 200 123 204 131 205 140 203 149 200 158 195 166 189 175 184 184 181 192 178 201 177 210 176 219 176 227 176 236 175Z",
  "M236 157 227 158 218 159 209 159 199 158 190 157 181 155 172 153 163 153 154 154 145 158 135 163 126 168 117 174 108 178 122 194 114 210 123 205 131 198 140 192 149 186 158 181 166 179 175 178 184 179 192 180 201 180 210 180 219 179 227 177 236 175Z",
];

const WIND = [
  { d: "M-6 120H44M-10 146H26", animationDelay: "0s" },
  { d: "M20 290H76M36 310H70", animationDelay: "-0.3s" },
  { d: "M300 262H346M322 280H372", animationDelay: "-0.55s" },
];

function Head({ clipId, blinks = false }: { clipId: string; blinks?: boolean }) {
  return (
    <g transform="translate(272 108) rotate(-10)">
      <clipPath id={clipId}>
        <circle r="48" />
      </clipPath>
      <path d="M-26-34C-58-32-84-50-94-84-60-74-30-64-8-42Z" className="fill-ink" />
      <circle r="48" className="fill-mascot" />
      <path d="M12-54C34-28 34 22 0 54H58V-54Z" clipPath={`url(#${clipId})`} className="fill-ink stroke-none" />
      <circle r="48" className="fill-none" />
      <path d="M44-20C64-22 84-14 96-2 80 0 64 2 46 0Z" className="fill-danger" />
      <path d="M46 0C60 2 72 6 78 14 64 20 52 18 42 12Z" className="fill-danger" />
      <g className={blinks ? "mascot-blink" : undefined} style={{ transformOrigin: "4px -8px" }}>
        <circle cx="2" cy="-8" r="19" className="fill-danger" />
        <circle cx="5" cy="-8" r="10" className="fill-ink stroke-none" />
        <circle cx="9" cy="-12" r="4" className="fill-mascot-light stroke-none" />
      </g>
      <circle cx="-24" cy="20" r="7" className="fill-danger stroke-none opacity-60" />
    </g>
  );
}

function Collar() {
  return <path d="M220 150C238 172 272 178 304 164L308 144C280 156 250 150 230 134Z" className="fill-danger" />;
}

function Suitcase() {
  return (
    <g className="mascot-swing" style={{ transformOrigin: "164px 230px" }}>
      <path d="M150 232V270M178 228V270" strokeWidth="12" />
      <path d="M150 232V270M178 228V270" strokeWidth="6" className="stroke-danger" />
      <path d="M140 282V266H188V282" strokeWidth="7" className="fill-none" />
      <rect x="108" y="280" width="112" height="54" rx="9" className="fill-mascot-bag" />
      <path d="M130 280V334M198 280V334" />
      <circle cx="164" cy="307" r="13" className="fill-accent" />
    </g>
  );
}

function Body() {
  return (
    <>
      <path d="M72 224 4 220 34 264Z" className="fill-ink" />
      <path
        d="M54 226C80 172 150 134 220 134 268 140 272 186 246 212 200 252 112 262 54 226Z"
        className="fill-mascot-light"
      />
      <path d="M96 226 116 240M116 220 140 242M138 216 162 240" strokeWidth="3" />
      <path d="M220 132C274 132 282 176 250 208 224 220 194 200 200 160Z" className="fill-ink" />
    </>
  );
}

function NearWing() {
  return (
    <g className="mascot-flap" style={{ transformOrigin: "236px 160px" }}>
      <path d="M228 160C180 174 96 142 58 48 134 44 216 92 242 146Z" className="fill-mascot-shade" />
      <path d="M58 48C84 46 110 50 134 59L98 113C82 96 68 74 58 48Z" className="fill-ink" />
      <path d="M134 59 150 66 113 126 98 113Z" className="fill-mascot-light" />
      <path d="M142 78 180 134M166 88 200 138M190 102 216 142" strokeWidth="3" />
    </g>
  );
}

function FlyingMascot() {
  return (
    <>
      <defs>
        {SKETCH_SEEDS.map((seed, index) => (
          <SketchFilter key={seed} id={`mascot-sketch-${index}`} seed={seed} />
        ))}
      </defs>
      <g className="mascot-boil">
        {WIND.map(({ d, animationDelay }) => (
          <path key={d} d={d} strokeWidth="3" className="mascot-wind fill-none" style={{ animationDelay }} />
        ))}
        <g className="mascot-bob">
          <g className="mascot-flap" style={{ transformOrigin: "240px 146px" }}>
            <path d="M214 134C214 80 246 34 300 14 312 64 294 116 250 146Z" className="fill-ink" />
          </g>
          <Suitcase />
          <Body />
          <NearWing />
          {SCARF_FRAMES.map((d, index) => (
            <path
              key={d}
              d={d}
              className={index === 0 ? "mascot-scarf fill-danger" : "mascot-scarf fill-danger opacity-0"}
              style={{ animationDelay: `${index * 0.125 - 0.5}s` }}
            />
          ))}
          <Collar />
          <g className="mascot-nod" style={{ transformOrigin: "262px 150px" }}>
            <Head clipId="mascot-face-full" blinks />
          </g>
        </g>
      </g>
    </>
  );
}

function MascotHead() {
  return (
    <>
      <defs>
        <SketchFilter id="mascot-sketch-head" seed={SKETCH_SEEDS[0]} />
      </defs>
      <g filter="url(#mascot-sketch-head)">
        <Collar />
        <Head clipId="mascot-face-head" />
      </g>
    </>
  );
}

export function Mascot({ crop = "full", size = "hero" }: MascotProps) {
  return (
    <svg
      viewBox={crop === "full" ? "-24 -16 412 364" : "158 22 222 160"}
      aria-hidden="true"
      focusable="false"
      strokeWidth={crop === "full" ? 4.5 : 7}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={`mascot-motion shrink-0 overflow-visible stroke-ink ${sizeClasses[size]}`}
    >
      {crop === "full" ? <FlyingMascot /> : <MascotHead />}
    </svg>
  );
}
