// Makes reading a key that isn't named below a compile error
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  // The backend's base URL, including /api
  readonly VITE_BACKEND_URL?: string;
  readonly VITE_MAX_FILE_UPLOAD_SIZE_IN_GB?: string;
}
