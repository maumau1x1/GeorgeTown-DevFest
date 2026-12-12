export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
}

const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.82;

export async function downscaleImageFile(file: File): Promise<PreparedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    return renderImageToJpeg(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = src;
  });
}

function renderImageToJpeg(img: HTMLImageElement): PreparedImage {
  const naturalW = img.naturalWidth || img.width || 1200;
  const naturalH = img.naturalHeight || img.height || 900;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(naturalW, naturalH));
  const width = Math.max(1, Math.round(naturalW * scale));
  const height = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const base64 = dataUrl.split(',')[1] ?? '';
  return {
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
    width,
    height,
  };
}

export const SAMPLE_ROOM_ASSETS: Record<'living' | 'bathroom', string> = {
  living: '/src/assets/images/hero_living_room_rug_1797051598725.jpg',
  bathroom: '/src/assets/images/hero_bathroom_grabbar_1797051599181.jpg',
};

export async function loadSampleRoomPhoto(
  preset: 'living' | 'bathroom',
): Promise<PreparedImage> {
  try {
    const img = await loadImage(SAMPLE_ROOM_ASSETS[preset]);
    return renderImageToJpeg(img);
  } catch {
    return generateSampleRoomPhoto(preset);
  }
}

/**
 * Generates realistic indoor room test scenes as JPEG data URLs as an offline
 * fallback if static sample image assets are unavailable.
 */
export function generateSampleRoomPhoto(
  preset: 'living' | 'bathroom',
): PreparedImage {
  const width = 1200;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  if (preset === 'living') {
    // Warm sunlit wall + hardwood floor living room
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 440);
    wallGrad.addColorStop(0, '#D9CEBF');
    wallGrad.addColorStop(1, '#C5B8A5');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, 440);

    // Dim corner shadow on left
    const dimCorner = ctx.createLinearGradient(0, 0, 420, 0);
    dimCorner.addColorStop(0, 'rgba(28, 25, 22, 0.55)');
    dimCorner.addColorStop(1, 'rgba(28, 25, 22, 0)');
    ctx.fillStyle = dimCorner;
    ctx.fillRect(0, 0, 420, 440);

    // Baseboard
    ctx.fillStyle = '#EFE9DF';
    ctx.fillRect(0, 424, width, 18);

    // Hardwood floor
    const floorGrad = ctx.createLinearGradient(0, 440, 0, height);
    floorGrad.addColorStop(0, '#9E734B');
    floorGrad.addColorStop(1, '#7D5736');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 442, width, height - 442);

    // Plank lines
    ctx.strokeStyle = 'rgba(58, 37, 19, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 470; y < height; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Window frame on right wall
    ctx.fillStyle = '#F7F4EC';
    ctx.fillRect(790, 60, 260, 240);
    ctx.fillStyle = '#DAE8ED';
    ctx.fillRect(806, 76, 108, 208);
    ctx.fillRect(926, 76, 108, 208);

    // Unplugged / unlit floor lamp in dim left corner
    ctx.fillStyle = '#3B3632';
    ctx.fillRect(150, 175, 14, 290);
    ctx.beginPath();
    ctx.ellipse(157, 468, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#B8A890';
    ctx.beginPath();
    ctx.moveTo(118, 175);
    ctx.lineTo(196, 175);
    ctx.lineTo(176, 110);
    ctx.lineTo(138, 110);
    ctx.closePath();
    ctx.fill();

    // Sofa on back wall
    ctx.fillStyle = '#5D6A5E';
    ctx.fillRect(360, 270, 380, 155);
    ctx.fillStyle = '#4A554B';
    ctx.fillRect(340, 325, 420, 105);
    ctx.fillStyle = '#384139';
    ctx.fillRect(355, 430, 18, 26);
    ctx.fillRect(725, 430, 18, 26);

    // Loose curled rug in walkway
    ctx.save();
    ctx.fillStyle = '#8F3E2E';
    ctx.beginPath();
    ctx.moveTo(270, 560);
    ctx.lineTo(790, 550);
    ctx.lineTo(860, 725);
    ctx.lineTo(205, 735);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#D9B88F';
    ctx.lineWidth = 6;
    ctx.stroke();
    // Curled corner fold
    ctx.fillStyle = '#6B2A1E';
    ctx.beginPath();
    ctx.moveTo(205, 735);
    ctx.lineTo(295, 732);
    ctx.lineTo(245, 682);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Trailing black power cord across walkway
    ctx.strokeStyle = '#1D1F22';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(155, 460);
    ctx.bezierCurveTo(290, 520, 520, 480, 680, 545);
    ctx.bezierCurveTo(790, 590, 910, 515, 1020, 565);
    ctx.stroke();

    // Clutter boxes + shoes stacked along walkway
    ctx.fillStyle = '#C79B67';
    ctx.fillRect(880, 585, 130, 95);
    ctx.strokeStyle = '#8C6639';
    ctx.lineWidth = 3;
    ctx.strokeRect(880, 585, 130, 95);
    ctx.fillStyle = '#B48450';
    ctx.fillRect(910, 510, 110, 75);
    ctx.strokeRect(910, 510, 110, 75);
    // Scattered shoes
    ctx.fillStyle = '#2B3A4A';
    ctx.beginPath();
    ctx.ellipse(830, 665, 34, 14, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(860, 695, 34, 14, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bathroom with tiled floor, puddle, bare wall without grab bar, and stool
    ctx.fillStyle = '#DCE2E0';
    ctx.fillRect(0, 0, width, 450);

    // Wall tile grid
    ctx.strokeStyle = 'rgba(130, 145, 142, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 450);
      ctx.stroke();
    }
    for (let y = 0; y < 450; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Floor tiles
    ctx.fillStyle = '#B8C4C2';
    ctx.fillRect(0, 450, width, height - 450);
    ctx.strokeStyle = 'rgba(85, 98, 96, 0.45)';
    for (let y = 450; y < height; y += 58) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    for (let x = 0; x < width; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x, 450);
      ctx.lineTo(x - 140, height);
      ctx.stroke();
    }

    // Walk-in shower / toilet silhouette with NO wall grab bar
    ctx.fillStyle = '#F3F5F4';
    ctx.fillRect(140, 260, 175, 195);
    ctx.fillStyle = '#E1E7E5';
    ctx.fillRect(150, 210, 155, 60);
    // Empty wall zone next to toilet/shower where grab bar should be
    ctx.strokeStyle = 'rgba(120, 130, 128, 0.25)';
    ctx.strokeRect(360, 220, 230, 120);

    // Sink cabinet on right
    ctx.fillStyle = '#F7F8F7';
    ctx.fillRect(830, 240, 250, 220);
    ctx.fillStyle = '#C2CDD0';
    ctx.fillRect(870, 50, 170, 145);

    // Glossy water puddle in front of shower
    ctx.fillStyle = 'rgba(72, 148, 184, 0.55)';
    ctx.beginPath();
    ctx.ellipse(540, 625, 195, 62, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(510, 615, 120, 30, 0.08, 0.2, 2.3);
    ctx.stroke();

    // Unstable plastic stool & loose bath towel on floor
    ctx.fillStyle = '#C95A42';
    ctx.beginPath();
    ctx.ellipse(840, 595, 72, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#A84430';
    ctx.fillRect(785, 595, 16, 110);
    ctx.fillRect(880, 595, 16, 110);
  }

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const base64 = dataUrl.split(',')[1] ?? '';
  return {
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
    width,
    height,
  };
}
