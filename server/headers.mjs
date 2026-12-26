// Only the worker is allowed to call the OpenAI endpoint.
export const common={
 'cache-control':'no-store',
 'strict-transport-security':'max-age=31536000',
 'referrer-policy':'no-referrer',
 'x-content-type-options':'nosniff',
 'x-frame-options':'DENY',
 'permissions-policy':'accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()',
 'cross-origin-opener-policy':'same-origin',
 'cross-origin-resource-policy':'same-origin'
};
export const workerPolicy="default-src 'none'; connect-src https://api.openai.com/v1/chat/completions; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
export const pagePolicy="frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; worker-src 'self'; connect-src 'none'";
