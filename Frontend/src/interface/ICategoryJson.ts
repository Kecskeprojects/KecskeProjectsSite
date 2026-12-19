// A first-level shared folder, as the backend sends it
export default interface ICategoryJson {
  fileDirectoryId: number;
  // Declared nullable by the backend (string?), though the database always has them
  relativePath: string | null;
  displayName: string | null;
}
