// An error that is safe to show to the person using the app
export class AppError extends Error {
  constructor(status, message, { fields, retryAfter } = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}

export function requireValid(fields) {
  if (Object.keys(fields).length) {
    throw new AppError(400, 'Check the highlighted fields.', { fields });
  }
}

export const isDuplicate = (error) => error?.code === 11000;
