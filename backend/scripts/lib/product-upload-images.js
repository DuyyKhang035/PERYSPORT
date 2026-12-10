const fs = require('fs');
const path = require('path');

const COLOR_TOKENS = {
  'Đen Navy': ['den-navy'],
  'Cam Pery': ['cam-pery', 'cam-ai'],
  'Trắng Xám': ['trang-xam', 'trang-den', 'den-trang-xam'],
  'Xanh Cobalt': ['xanh-cobalt'],
  'Đỏ Ruby': ['do-ruby'],
};

function scoreFilename(name) {
  if (name.includes('-manual.')) return 0;
  if (name.includes('-ai.')) return 1;
  if (name.includes('-angle-2.')) return 3;
  return 2;
}

function listUploadFiles(uploadsDir = path.resolve(__dirname, '..', '..', 'public', 'uploads')) {
  if (!fs.existsSync(uploadsDir)) return [];
  return fs
    .readdirSync(uploadsDir)
    .filter((name) => fs.statSync(path.join(uploadsDir, name)).isFile());
}

function resolveColorImages(slug, colorName, uploadFiles) {
  const tokens = COLOR_TOKENS[colorName];
  if (!tokens) return [];

  const prefix = `${slug}-`;
  const matched = uploadFiles.filter((file) => {
    if (!file.startsWith(prefix)) return false;
    const rest = file.slice(prefix.length);
    return tokens.some((token) => rest.startsWith(token));
  });

  matched.sort((a, b) => scoreFilename(a) - scoreFilename(b) || a.localeCompare(b));
  return matched.map((file) => `/uploads/${file}`);
}

module.exports = {
  listUploadFiles,
  resolveColorImages,
};
