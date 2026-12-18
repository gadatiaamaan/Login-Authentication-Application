export class ApiError extends Error {
  constructor(message, { status, fields = {} } = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error ?? 'Something went wrong. Try again.', {
      status: response.status, fields: data?.fields,
    });
  }
  return data;
}
