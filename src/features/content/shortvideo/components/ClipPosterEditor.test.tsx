import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderComponent, waitFor } from "../../../../shared/testing/hookHarness";
import { captureClipPoster, ClipPosterEditor } from "./ClipPosterEditor";

const mutate = vi.hoisted(() => vi.fn());
const load = vi.hoisted(() => vi.fn());
vi.mock("../api/shortvideo.api", () => ({
  useUpdateClipPoster: () => ({ mutate, isPending: false }),
  loadClipFrameSource: load,
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  mutate.mockClear();
  load.mockReset();
});

function decodedVideo() {
  const video = document.createElement("video");
  Object.defineProperties(video, {
    videoWidth: { value: 1440 },
    videoHeight: { value: 1080 },
    readyState: { value: HTMLMediaElement.HAVE_CURRENT_DATA },
  });
  vi.spyOn(video, "pause").mockImplementation(() => {});
  return video;
}

describe("Studio clip thumbnail", () => {
  it("crops the visible video frame to the recommended 1280 × 720 pixels", async () => {
    const drawImage = vi.fn();
    const video = decodedVideo();
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementation((callback) => callback(new Blob(["jpg"], { type: "image/jpeg" })));

    const file = await captureClipPoster(video);

    expect(video.pause).toHaveBeenCalledOnce();
    expect(getContext).toHaveBeenCalledWith("2d");
    expect(drawImage).toHaveBeenCalledWith(video, 0, 135, 1440, 810, 0, 0, 1280, 720);
    expect(file.type).toBe("image/jpeg");
  });

  it("provides the upload alternative when the browser cannot read the frame", async () => {
    const video = decodedVideo();
    const drawImage = vi.fn(() => { throw new DOMException("test", "SecurityError"); });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);

    await expect(captureClipPoster(video)).rejects.toThrow("Bạn vẫn có thể tải ảnh lên.");
  });

  it("previews an uploaded file and sends it only when the admin saves", () => {
    const createObjectURL = vi.fn(() => "blob:https://admin.test/preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
    const { container, unmount } = renderComponent(
      <ClipPosterEditor clipId="clip-1" posterUrl="https://img/old.jpg" onOpenFramePicker={() => {}} />,
    );
    const input = container.querySelector("input")!;
    const file = new File(["png"], "thumbnail.png", { type: "image/png" });
    Object.defineProperty(input, "files", { value: [file] });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });

    expect(container.querySelector("img")?.getAttribute("src")).toBe("blob:https://admin.test/preview");
    expect(mutate).not.toHaveBeenCalled();
    const save = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent === "Lưu ảnh bìa")!;
    act(() => { save.click(); });
    expect(mutate).toHaveBeenCalledWith({
      id: "clip-1", file, previousPosterUrl: "https://img/old.jpg",
    }, expect.any(Object));
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:https://admin.test/preview");
  });

  it("loads the private clip only when selecting a frame and cleans up the player URL", async () => {
    load.mockResolvedValue(new Blob(["mp4"], { type: "video/mp4" }));
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(class extends URL {}, {
      createObjectURL: () => "blob:https://admin.test/clip",
      revokeObjectURL,
    }));
    const { container, unmount } = renderComponent(
      <ClipPosterEditor clipId="clip-1" posterUrl={null} onOpenFramePicker={() => {}} />,
    );
    expect(load).not.toHaveBeenCalled();
    const toggle = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent === "Chọn khung hình")!;
    act(() => { toggle.click(); });
    await waitFor(() => {
      expect(container.querySelector("video")?.getAttribute("src")).toBe("blob:https://admin.test/clip");
    });
    expect(load).toHaveBeenCalledWith("clip-1", expect.any(AbortSignal));
    act(() => { toggle.click(); });
    expect(container.querySelector("video")).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:https://admin.test/clip");
    unmount();
  });
});
