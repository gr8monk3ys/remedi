// pg v8 already treats sslmode=prefer|require|verify-ca as verify-full and warns on every cold
// start; pg v9 will switch them to weaker libpq semantics. Naming verify-full keeps today's checks.
export function withVerifyFullSslmode(connectionString: string): string {
  return connectionString.replace(
    /([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|#|$)/,
    "$1verify-full",
  );
}
