import multer from 'multer';

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge ? 'File is too large. Maximum size is 5 MB.' : 'Invalid file upload. Select one file.',
    });
  }
  if (err.name === 'SequelizeUniqueConstraintError')
    return res.status(409).json({ success: false, message: 'This already exists.' });
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeForeignKeyConstraintError')
    return res.status(400).json({ success: false, message: 'Invalid data.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message: status >= 500 ? 'Something went wrong.' : err.message });
}
