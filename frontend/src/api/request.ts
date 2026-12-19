const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}/api/v1${path}`, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const fallback = response.status === 422
      ? "Check the form fields and try again."
      : "Unable to complete your request. Please try again.";
    throw new ApiError(typeof body?.detail === "string" ? body.detail : fallback, response.status);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
