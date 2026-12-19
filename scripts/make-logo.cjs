// Tạo logo nền trong suốt và favicon từ ảnh logo gốc nền đen.
// Chạy: node scripts/make-logo.cjs [samples/vst-logo-source.png]
const path = require('node:path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const source = process.argv[2] || path.join(root, 'samples/vst-logo-source.png');
// Ba màu phẳng của logo: xanh chữ "VS" và mũ, cam chữ "T" và đường, kem vạch đường.
const palette = [[3, 77, 17], [250, 110, 3], [221, 187, 152]];

async function cutout() {
  const {data, info} = await sharp(source).removeAlpha().raw().toBuffer({resolveWithObject: true});
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const pixel = [data[i], data[i + 1], data[i + 2]];
    let best = palette[0], alpha = 0, distance = Infinity;
    // Mỗi điểm ảnh = màu logo × độ phủ + đen × (1 − độ phủ); chọn màu logo khớp nhất rồi lấy độ phủ làm alpha.
    for (const color of palette) {
      const t = Math.min(1, Math.max(0, pixel.reduce((s, v, k) => s + v * color[k], 0) / color.reduce((s, v) => s + v * v, 0)));
      const d = pixel.reduce((s, v, k) => s + (v - t * color[k]) ** 2, 0);
      if (d < distance) [best, alpha, distance] = [color, t, d];
    }
    out.set([...best, alpha < 0.12 ? 0 : Math.round(alpha * 255)], j);
  }
  return sharp(out, {raw: {width: info.width, height: info.height, channels: 4}}).trim().png().toBuffer();
}

async function squareIcon(logo, size, file, rounded = true) {
  // Chữ "T" cam kèm mũ tốt nghiệp ở phía phải logo. Trong vùng cắt, phần xanh dưới mũ là chữ "S"
  // và phần cam dưới chân chữ "T" là con đường, nên bỏ hai phần đó (tọa độ theo logo đã cắt sát 823×441).
  const {data, info} = await sharp(logo).raw().toBuffer({resolveWithObject: true});
  const left = Math.round(info.width * 0.585), capBottom = 127, letterBottom = 340;
  const crop = Buffer.alloc((info.width - left) * letterBottom * 4);
  for (let y = 0; y < letterBottom; y++) for (let x = left; x < info.width; x++) {
    const i = (y * info.width + x) * 4, j = (y * (info.width - left) + x - left) * 4;
    const green = data[i] < 128;
    if (green && y >= capBottom) continue;
    data.copy(crop, j, i, i + 4);
  }
  const mark = await sharp(crop, {raw: {width: info.width - left, height: letterBottom, channels: 4}})
    .trim().resize(Math.round(size * 0.78), Math.round(size * 0.78), {fit: 'contain', background: '#0000'}).png().toBuffer();
  const radius = rounded ? Math.round(size * 0.2) : 0; // iOS tự bo góc biểu tượng.
  const plate = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#ffffff"/></svg>`);
  await sharp(plate).composite([{input: mark, gravity: 'center'}]).png().toFile(file);
}

(async () => {
  const logo = await cutout();
  await sharp(logo).png({compressionLevel: 9}).toFile(path.join(root, 'public/brand/vst-logo.png'));
  await sharp(logo).webp({quality: 90, alphaQuality: 100}).toFile(path.join(root, 'public/brand/vst-logo.webp'));
  await squareIcon(logo, 512, path.join(root, 'app/icon.png'));
  await squareIcon(logo, 180, path.join(root, 'app/apple-icon.png'), false);
  const {width, height} = await sharp(logo).metadata();
  console.log(`Logo ${width}×${height}, đã tạo public/brand/vst-logo.{png,webp}, app/icon.png, app/apple-icon.png`);
})();
