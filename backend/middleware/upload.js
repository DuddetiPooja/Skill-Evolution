const multer = require('multer');
const path = require('path');
const fs = require('fs');

const makeStorage = (subfolder) => {
  const dest = path.join(__dirname, '..', 'uploads', subfolder);
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, dest),
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
    },
  });
};

const videoFilter = (req, file, cb) => {
  const allowed = /mp4|mov|avi|mkv|webm/;
  const ok = allowed.test(path.extname(file.originalname).toLowerCase());
  cb(ok ? null : new Error('Only video files are allowed (mp4, mov, avi, mkv, webm)'), ok);
};

const noteFilter = (req, file, cb) => {
  const allowed = /pdf|doc|docx|ppt|pptx|txt/;
  const ok = allowed.test(path.extname(file.originalname).toLowerCase());
  cb(ok ? null : new Error('Only document files are allowed (pdf, doc, docx, ppt, pptx, txt)'), ok);
};

const imageFilter = (req, file, cb) => {
  const allowed = /jpg|jpeg|png|webp/;
  const ok = allowed.test(path.extname(file.originalname).toLowerCase());
  cb(ok ? null : new Error('Only image files are allowed (jpg, jpeg, png, webp)'), ok);
};

const uploadVideo = multer({
  storage: makeStorage('videos'),
  fileFilter: videoFilter,
  limits: { fileSize: (parseInt(process.env.MAX_VIDEO_SIZE_MB) || 500) * 1024 * 1024 },
});

const uploadNote = multer({
  storage: makeStorage('notes'),
  fileFilter: noteFilter,
  limits: { fileSize: (parseInt(process.env.MAX_NOTE_SIZE_MB) || 25) * 1024 * 1024 },
});

const uploadAssignmentFile = multer({
  storage: makeStorage('assignments'),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const uploadSubmission = multer({
  storage: makeStorage('submissions'),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const uploadImage = multer({
  storage: makeStorage('images'),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

module.exports = { uploadVideo, uploadNote, uploadAssignmentFile, uploadSubmission, uploadImage };
