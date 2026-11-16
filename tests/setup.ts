// Deterministic environment for the test suite (loaded before application modules)
process.env.NODE_ENV = 'test'
process.env.AUTH_TOKEN_SECRET = 'test-only-auth-token-secret-value'
process.env.CORS_ORIGIN = ''
process.env.ALLOW_OTP_PREVIEW = 'false'
// Prevent outbound email delivery attempts during tests
delete process.env.RESEND_API_KEY
delete process.env.SMTP_HOST
delete process.env.SMTP_USER
delete process.env.SMTP_PASS
