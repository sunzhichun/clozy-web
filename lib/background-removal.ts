/**
 * B.2: 前端抠图（失败时回退原图，不阻塞上传）。
 */
const MAX_BG_REMOVAL_SIDE = 1600;

async function downscaleForBackgroundRemoval(file: File): Promise<File> {
  if (typeof window === "undefined") return file;

  try {
    const bitmap = await createImageBitmap(file);
    const longSide = Math.max(bitmap.width, bitmap.height);
    if (longSide <= MAX_BG_REMOVAL_SIDE) {
      bitmap.close();
      return file;
    }

    const ratio = MAX_BG_REMOVAL_SIDE / longSide;
    const targetW = Math.max(1, Math.round(bitmap.width * ratio));
    const targetH = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.9);
    });
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}-bg-input.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export async function removeBackgroundFromFile(file: File): Promise<File> {
  try {
    // Give the browser a frame to paint UI updates first.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });

    const source = await downscaleForBackgroundRemoval(file);
    const mod = (await import("@imgly/background-removal")) as unknown as {
      removeBackground?: (input: Blob) => Promise<Blob>;
      default?: (input: Blob) => Promise<Blob>;
    };
    const removeBackground = mod.removeBackground ?? mod.default;

    if (!removeBackground) return file;

    const blob = await removeBackground(source);
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}-cutout.png`, { type: "image/png" });
  } catch {
    return file;
  }
}

