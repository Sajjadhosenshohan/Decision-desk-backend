class ApiError extends Error {
  statusCode: number;
  // Short machine-readable reason the frontend can switch on, for example FEATURE_NOT_IN_PLAN
  code?: string;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default ApiError;
