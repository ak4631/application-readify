declare module '@env' {
  // Public values only. Database, mail and authentication secrets stay server-side.
  export const LOCATIONIQ_PUBLIC_KEY: string;
  export const API_BASE_URL: string | undefined;
}
