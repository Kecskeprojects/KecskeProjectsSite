// The .env keys the app reads. Vite's own ImportMetaEnv accepts any key and types its value as any; strictImportMetaEnv
// makes reading a key that isn't declared here a compile error. Optional, because a key missing from .env reads as
// undefined (EnvironmentTools checks them)
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  // The backend's base URL, including /api
  readonly VITE_BACKEND_URL?: string;
  // The upload chunk size in GB
  readonly VITE_MAX_FILE_UPLOAD_SIZE_IN_GB?: string;
}
