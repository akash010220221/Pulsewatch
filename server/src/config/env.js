const MIN_SECRET_LENGTH = 32;

export function loadEnv(source) {
  const jwtSecret = source.JWT_SECRET || '';
  if (jwtSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters`);
  }

  return {
    port: Number(source.PORT) || 5000,
    mongoUri: source.MONGO_URI || 'mongodb://127.0.0.1:27017/pulsewatch',
    jwtSecret,
    cookieSecure: source.COOKIE_SECURE === 'true',
    allowPrivateAddresses: source.ALLOW_PRIVATE_ADDRESSES === 'true',
  };
}

export const env = loadEnv(process.env);
