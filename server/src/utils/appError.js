export class AppError extends Error {
  constructor(message, statusCode = 500, { code = 'INTERNAL_ERROR', fieldErrors = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.isOperational = true;
  }
}
