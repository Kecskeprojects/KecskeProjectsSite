import type ITheme from "../interface/ITheme";

// The themes a user can choose, the dark ones first. Each has a [data-theme] block with its colors in css/variables.css
export default class Themes {
  static readonly All: ReadonlyArray<ITheme> = [
    { key: "midnight", label: "Midnight", description: "Deep blue, violet glow", isLight: false },
    { key: "noir", label: "Noir", description: "Black and gold", isLight: false },
    { key: "aurora", label: "Aurora", description: "Teal and pink lights", isLight: false },
    { key: "ember", label: "Ember", description: "Glowing orange and red", isLight: false },
    { key: "forest", label: "Forest", description: "Deep green and lime", isLight: false },
    { key: "ocean", label: "Ocean", description: "Navy, blue and cyan", isLight: false },
    { key: "daylight", label: "Daylight", description: "Warm white, violet and pink", isLight: true },
    { key: "paper", label: "Paper", description: "Cream, teal and gold", isLight: true },
  ];

  static readonly Default: ITheme = Themes.All[0];

  // The default one for a key that isn't, or is no longer, a theme
  static get(key: string | null): ITheme {
    return Themes.All.find((theme) => theme.key === key) ?? Themes.Default;
  }
}
