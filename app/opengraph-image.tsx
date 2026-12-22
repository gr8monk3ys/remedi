import { ImageResponse } from "next/og";

export const alt = "Remedi - What honestly relates to your medication";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "edge";

const INK = "#10231b";
const STICKERS = [
  { label: "Similar use", fill: "#f7c92e" },
  { label: "Complementary", fill: "#8cc7f0" },
  { label: "Supportive", fill: "#d9c3f2" },
];

/** The home page's bottle, with the three labels a remedy can carry. */
export default async function OGImage(): Promise<ImageResponse> {
  // Satori reads TTF, not WOFF2, so the headline weight has its own file.
  const anek = await fetch(
    new URL("./fonts/AnekLatin-CondensedExtraBold.ttf", import.meta.url),
  ).then((response) => response.arrayBuffer());

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#e4f2ea",
        color: INK,
        fontFamily: "Anek",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 740,
          padding: "64px 0 56px 72px",
        }}
      >
        <div style={{ fontSize: 112, lineHeight: 0.95, display: "flex" }}>
          Search a drug. See what honestly relates to it.
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              width: 64,
              height: 64,
              alignItems: "center",
              justifyContent: "center",
              background: "#a84e08",
            }}
          >
            <svg
              width="44"
              height="44"
              viewBox="0 0 20 20"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="square"
            >
              <path d="M5 17V3h5.25a3.5 3.5 0 0 1 0 7H5" />
              <path d="M9 10l7 7" />
              <path d="M11.5 17l5-5" />
            </svg>
          </div>
          <div
            style={{
              display: "flex",
              height: 64,
              alignItems: "center",
              padding: "6px 22px 0",
              background: "#ffffff",
              fontSize: 46,
            }}
          >
            Remedi
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: 340,
          marginLeft: 48,
          paddingTop: 72,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            width: 296,
            height: 76,
            padding: "18px 12px 0",
            background: "#ffffff",
            borderRadius: "10px 10px 4px 4px",
          }}
        >
          {Array.from({ length: 20 }, (_, i) => (
            <div key={i} style={{ width: 4, background: "#cfdcd5" }} />
          ))}
        </div>
        <div style={{ width: 268, height: 18, background: "#a84e08" }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 340,
            height: 560,
            paddingTop: 32,
            background: "#c8640f",
            borderRadius: "32px 32px 0 0",
          }}
        >
          <div
            style={{
              display: "flex",
              padding: "22px 24px 14px",
              background: "#ffffff",
              fontSize: 72,
              lineHeight: 1,
            }}
          >
            Ibuprofen
          </div>
          {STICKERS.map(({ label, fill }) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                height: 92,
                padding: "8px 24px 0",
                borderBottom: "6px solid #ffffff",
                background: fill,
                fontSize: 44,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Anek", data: anek, weight: 800, style: "normal" }],
    },
  );
}
