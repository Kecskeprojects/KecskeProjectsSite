// The .env keys the app reads; strictImportMetaEnv makes reading any other a compile error
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  // The backend's base URL, including /api
  readonly VITE_BACKEND_URL?: string;
  // The upload chunk size in GB
  readonly VITE_MAX_FILE_UPLOAD_SIZE_IN_GB?: string;
}
