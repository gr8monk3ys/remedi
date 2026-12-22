import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/** The wordmark's amber cell: the prescription sign on bottle plastic. */
export default function Icon(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "32px",
        height: "32px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#a84e08",
        borderRadius: "4px",
      }}
    >
      <svg
        aria-hidden="true"
        width="22"
        height="22"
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
    </div>,
    { ...size },
  );
}
