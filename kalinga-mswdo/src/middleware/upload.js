'use strict';

const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const appConfig = require('../../config/app');

// Ensure upload directories exist
const uploadDirs = [
  'public/uploads/documents',
  'public/uploads/profiles',
  'public/uploads/temp'
];

uploadDirs.forEach(dir => {
  const fullPath = path.join(process.cwd(), dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

/**
 * Storage configuration for documents
 */
const documentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), 'public/uploads/documents');
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${uuidv4()}${ext}`;
    cb(null, uniqueName);
  }
});

/**
 * Storage configuration for profile photos
 */
const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), 'public/uploads/profiles');
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `profile_${uuidv4()}${ext}`;
    cb(null, uniqueName);
  }
});

/**
 * File filter - validate file types
 */
function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  const allowedTypes = appConfig.allowedFileTypes;

  if (!allowedTypes.includes(ext)) {
    return cb(new Error(`File type .${ext} is not allowed. Allowed types: ${allowedTypes.join(', ')}`), false);
  }

  // Validate MIME type
  const allowedMimes = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  if (!allowedMimes.includes(file.mimetype)) {
    return cb(new Error('Invalid file type detected.'), false);
  }

  cb(null, true);
}

/**
 * Document upload middleware
 */
const uploadDocument = multer({
  storage: documentStorage,
  fileFilter,
  limits: {
    fileSize: appConfig.maxFileSize,
    files: 5
  }
});

/**
 * Profile photo upload middleware
 */
const uploadProfile = multer({
  storage: profileStorage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    if (!['jpg', 'jpeg', 'png'].includes(ext)) {
      return cb(new Error('Only JPG and PNG images are allowed for profile photos.'), false);
    }
    cb(null, true);
  },
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB for profile photos
    files: 1
  }
});

/**
 * Handle multer errors
 */
function handleUploadError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      req.flash('error', `File too large. Maximum size is ${appConfig.maxFileSize / 1024 / 1024}MB.`);
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      req.flash('error', 'Too many files uploaded at once.');
    } else {
      req.flash('error', `Upload error: ${err.message}`);
    }
    return res.redirect('back');
  }
  if (err) {
    req.flash('error', err.message);
    return res.redirect('back');
  }
  next();
}

module.exports = { uploadDocument, uploadProfile, handleUploadError };
