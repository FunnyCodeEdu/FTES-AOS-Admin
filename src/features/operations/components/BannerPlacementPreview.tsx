import type { BannerPlacement } from "../shared/types";

interface BannerPlacementPreviewProps {
  placement: BannerPlacement;
  imageUrl?: string;
  linkUrl?: string;
  title?: string;
  subtitle?: string;
  ctaText?: string;
  theme?: string;
}

const PLACEMENT_STYLES: Record<BannerPlacement, React.CSSProperties> = {
  courses: { width: 220, height: 110, borderRadius: 8 },
  HOME_TOP: { width: 220, height: 110, borderRadius: 8 },
  "home-hero": { width: "100%", maxWidth: 600, height: 200, borderRadius: 8 },
  sidebar: { width: 240, height: 320, borderRadius: 8 },
  "subject-top": { width: "100%", maxWidth: 600, height: 120, borderRadius: 8 },
};

export function BannerPlacementPreview({ placement, imageUrl, linkUrl, title, subtitle, ctaText, theme }: BannerPlacementPreviewProps) {
  const slide = placement === "courses";
  return (
    <div
      style={{
        ...(PLACEMENT_STYLES[placement] ?? {}),
        background: slide ? (theme || "linear-gradient(135deg, #3F51B5 0%, #5C6BC0 60%, #7986CB 100%)")
          : imageUrl ? `url(${imageUrl}) center/cover` : "#f0f0f0",
        border: "1px dashed #d9d9d9",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        flexDirection: slide ? "row-reverse" : "row",
        gap: slide ? 8 : 0,
        padding: slide ? 10 : 0,
        color: "white",
      }}
    >
      {slide ? <>
        <div style={{ width: "50%", fontSize: 9, lineHeight: 1.2 }}>
          <strong>{title}</strong>
          {subtitle ? <div style={{ opacity: 0.85, marginTop: 3 }}>{subtitle}</div> : null}
          <div style={{ display: "inline-block", border: "1px solid white", borderRadius: 20,
            padding: "2px 5px", marginTop: 5, fontWeight: 600 }}>{ctaText || "Xem chi tiết"}</div>
        </div>
        {imageUrl ? <img src={imageUrl} alt="" style={{ width: "45%", maxHeight: 90, objectFit: "contain" }} /> : null}
      </> : !imageUrl && <span style={{ color: "#999" }}>Preview {placement}</span>}
      {imageUrl && linkUrl && (
        <a href={linkUrl} target="_blank" rel="noreferrer" style={{ display: "none" }}>
          link
        </a>
      )}
    </div>
  );
}
