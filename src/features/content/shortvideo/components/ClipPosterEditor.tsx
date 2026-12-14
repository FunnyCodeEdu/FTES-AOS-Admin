import { Button, Flex, Typography } from "antd";
import { useEffect, useRef, useState } from "react";
import { loadClipFrameSource, useUpdateClipPoster } from "../api/shortvideo.api";

const POSTER_WIDTH = 1280;
const POSTER_HEIGHT = 720;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png"];
const CAPTURE_FAILURE = "Không lấy được khung hình từ clip này. Bạn vẫn có thể tải ảnh lên.";

/** Capture the frame the admin is currently looking at, even when the source is not 16:9. */
export async function captureClipPoster(video: HTMLVideoElement): Promise<File> {
  if (video.seeking || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
      || !video.videoWidth || !video.videoHeight) {
    throw new Error("Chờ video tải xong khung hình rồi thử lại.");
  }
  video.pause();
  const canvas = document.createElement("canvas");
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(CAPTURE_FAILURE);
  const ratio = POSTER_WIDTH / POSTER_HEIGHT;
  const width = Math.min(video.videoWidth, video.videoHeight * ratio);
  const height = width / ratio;
  const left = (video.videoWidth - width) / 2;
  const top = (video.videoHeight - height) / 2;
  try {
    context.drawImage(video, left, top, width, height, 0, 0, POSTER_WIDTH, POSTER_HEIGHT);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (blob?.type === "image/jpeg") return new File([blob], "khung-hinh.jpg", { type: blob.type });
  } catch {
    throw new Error(CAPTURE_FAILURE);
  }
  throw new Error(CAPTURE_FAILURE);
}

interface ClipPosterEditorProps {
  clipId: string;
  posterUrl: string | null;
  onOpenFramePicker: () => void;
}

export function ClipPosterEditor({ clipId, posterUrl, onOpenFramePicker }: ClipPosterEditorProps) {
  const updatePoster = useUpdateClipPoster();
  const frameVideo = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [showFramePicker, setShowFramePicker] = useState(false);
  const [frameSource, setFrameSource] = useState<string>();
  const [frameLoading, setFrameLoading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [candidate, setCandidate] = useState<{ file: File; previousPosterUrl: string | null }>();
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const [error, setError] = useState("");
  const busy = updatePoster.isPending || capturing;
  const stale = Boolean(candidate && candidate.previousPosterUrl !== posterUrl);
  const previewUrl = candidate && preview?.file === candidate.file ? preview?.url : undefined;

  useEffect(() => {
    if (!candidate) return;
    const url = URL.createObjectURL(candidate.file);
    setPreview({ file: candidate.file, url });
    return () => URL.revokeObjectURL(url);
  }, [candidate]);

  useEffect(() => {
    if (!showFramePicker) return;
    const request = new AbortController();
    let objectUrl: string | undefined;
    setFrameLoading(true);
    void loadClipFrameSource(clipId, request.signal).then((blob) => {
      if (request.signal.aborted) return;
      if (blob.type !== "video/mp4" || !blob.size) throw new Error(CAPTURE_FAILURE);
      objectUrl = URL.createObjectURL(blob);
      setFrameSource(objectUrl);
    }).catch(() => {
      if (!request.signal.aborted) setError(CAPTURE_FAILURE);
    }).finally(() => {
      if (!request.signal.aborted) setFrameLoading(false);
    });
    return () => {
      request.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [clipId, showFramePicker]);

  function selectImage(file: File) {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type) || !file.size || file.size > MAX_FILE_BYTES) {
      setError("Chọn ảnh PNG hoặc JPEG tối đa 5 MB.");
      return;
    }
    setError("");
    setCandidate({ file, previousPosterUrl: posterUrl });
    setFrameSource(undefined);
    setShowFramePicker(false);
  }

  async function capture() {
    if (!frameVideo.current) return;
    setCapturing(true);
    setError("");
    try {
      selectImage(await captureClipPoster(frameVideo.current));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : CAPTURE_FAILURE);
    } finally {
      setCapturing(false);
    }
  }

  return (
    <section aria-label="Ảnh bìa clip" style={{ marginTop: 16 }}>
      <Flex vertical gap={10}>
        <div>
          <Typography.Text strong>Ảnh bìa clip</Typography.Text>
          <div>
            <Typography.Text type="secondary">Đề xuất 1280 × 720 px (16:9). PNG hoặc JPEG, tối đa 5 MB.</Typography.Text>
          </div>
        </div>
        <Flex gap={8} wrap>
          <Button
            disabled={busy}
            aria-expanded={showFramePicker}
            onClick={() => {
              if (!showFramePicker) {
                onOpenFramePicker();
                setError("");
              }
              setFrameSource(undefined);
              setShowFramePicker(!showFramePicker);
            }}
          >
            {showFramePicker ? "Đóng chọn khung hình" : "Chọn khung hình"}
          </Button>
          <Button disabled={busy} onClick={() => fileInput.current?.click()}>Tải ảnh lên</Button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(",")}
            aria-label="Tệp ảnh bìa"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file && !busy) selectImage(file);
            }}
          />
        </Flex>
        {showFramePicker && (
          <>
            <Typography.Text type="secondary">Tua đến khung hình bạn muốn và bấm lấy khung hình.</Typography.Text>
            {frameSource ? (
              <>
                <video
                  ref={frameVideo}
                  src={frameSource}
                  controls
                  muted
                  playsInline
                  preload="auto"
                  aria-label="Video chọn khung hình"
                  onError={() => setError(CAPTURE_FAILURE)}
                  style={{ width: "100%", aspectRatio: "16 / 9", background: "#000", borderRadius: 8 }}
                />
                <Button disabled={updatePoster.isPending} loading={capturing} onClick={() => void capture()}>
                  Lấy khung hình hiện tại
                </Button>
              </>
            ) : frameLoading && <Typography.Text type="secondary">Đang tải clip để chọn khung hình…</Typography.Text>}
          </>
        )}
        {error && <Typography.Text role="alert" type="danger">{error}</Typography.Text>}
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Xem trước ảnh bìa"
            onError={() => {
              setCandidate(undefined);
              setError("Không xem trước được ảnh này. Hãy chọn ảnh khác.");
            }}
            style={{ width: "100%", maxHeight: 220, objectFit: "contain", borderRadius: 8 }}
          />
        )}
        {stale && (
          <Typography.Text type="warning">Ảnh bìa đã thay đổi. Chọn lại ảnh để tiếp tục.</Typography.Text>
        )}
        {candidate && (
          <Flex gap={8} wrap>
            <Button
              type="primary"
              disabled={stale || !previewUrl || capturing}
              loading={updatePoster.isPending}
              onClick={() => updatePoster.mutate({ id: clipId, ...candidate }, {
                onSuccess: () => {
                  setCandidate(undefined);
                  setError("");
                },
              })}
            >
              Lưu ảnh bìa
            </Button>
            <Button disabled={busy} onClick={() => { setCandidate(undefined); setError(""); }}>
              Bỏ ảnh đã chọn
            </Button>
          </Flex>
        )}
      </Flex>
    </section>
  );
}
