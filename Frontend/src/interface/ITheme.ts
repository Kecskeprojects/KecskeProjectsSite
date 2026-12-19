// The colors are in css/variables.css, in the [data-theme] block named by the key
export default interface ITheme {
  key: string;
  label: string;
  description: string;
  isLight: boolean;
}
