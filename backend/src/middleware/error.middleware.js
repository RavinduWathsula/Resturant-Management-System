const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`, null, 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || null;
  let code = err.code || 'INTERNAL_ERROR';

  // Prisma known request errors
  if (err.code === 'P2002') {
    statusCode = 409;
    const fields = err.meta?.target ? String(err.meta.target) : 'field';
    message = `A record with this ${fields} already exists`;
    code = 'DUPLICATE_ENTRY';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record was not found';
    code = 'NOT_FOUND';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Operation violates a related record reference';
    code = 'FOREIGN_KEY_VIOLATION';
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('[RMS ERROR]', err);
  }

  const response = {
    success: false,
    message,
    code,
  };

  if (errors) {
    response.errors = errors;
  }

  if (env.NODE_ENV === 'development' && statusCode >= 500) {
    response.stack = err.stack;
  }

  return res.status(statusCode).json(response);
}

module.exports = { notFoundHandler, errorHandler };
