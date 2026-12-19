import { download } from "./storage";

export async function capture(
  group: SVGGElement,
  video: boolean,
  done: () => void,
) {
  const { x, y, width, height } = group.getBBox();
  const canvas = document.createElement("canvas");
  const scale = Math.min(
    2,
    (video ? 1920 : 7000) / Math.max(width + 80, height + 80),
  );
  canvas.width = 2 * Math.ceil(((width + 80) * scale) / 2);
  canvas.height = 2 * Math.ceil(((height + 80) * scale) / 2);
  const ctx = canvas.getContext("2d")!;
  async function frame() {
    const clone = group.cloneNode(true) as SVGGElement;
    clone.removeAttribute("transform");
    clone.querySelectorAll("[data-ignore]").forEach((el) => el.remove());
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      canvas.width +
      '" height="' +
      canvas.height +
      '" viewBox="' +
      [x - 40, y - 40, width + 80, height + 80].join(" ") +
      '">' +
      new XMLSerializer().serializeToString(clone) +
      "</svg>";
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      await image.decode();
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0);
    } finally {
      URL.revokeObjectURL(image.src);
    }
  }
  await frame();
  if (!video) {
    canvas.toBlob((b) => {
      if (b) download(b, "MaxModify.png");
    });
    done();
    return;
  }
  const stream = canvas.captureStream(15);
  const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  let drawing = false;
  const timer = setInterval(async () => {
    if (!drawing) {
      drawing = true;
      try {
        await frame();
      } finally {
        drawing = false;
      }
    }
  }, 80);
  recorder.onstop = () => {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    download(new Blob(chunks, { type: "video/webm" }), "MaxModify.webm");
    done();
  };
  recorder.start();
  setTimeout(() => {
    if (recorder.state === "recording") recorder.stop();
  }, 9900);
}
