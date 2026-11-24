import { colors as brand } from "./theme";

const tintColorLight = brand.accent;
const tintColorDark = brand.accent;

export default {
  light: {
    text: brand.carbon,
    background: brand.white,
    tint: tintColorLight,
    tabIconDefault: brand.slate,
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: brand.ice,
    background: brand.primary,
    tint: tintColorDark,
    tabIconDefault: brand.slate,
    tabIconSelected: tintColorDark,
  },
};
