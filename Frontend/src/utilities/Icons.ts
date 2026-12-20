import {
  LuChevronLeft,
  LuChevronRight,
  LuCopy,
  LuFolder,
  LuHouse,
  LuLogOut,
  LuMenu,
  LuShieldCheck,
  LuX,
} from "react-icons/lu";

// The site's icons by what they mean, so the set changes in one place. Lucide is drawn like the mockup's icons
const Icons = {
  back: LuChevronLeft,
  close: LuX,
  copy: LuCopy,
  fold: LuChevronLeft,
  fileDirectory: LuFolder,
  home: LuHouse,
  menu: LuMenu,
  more: LuChevronRight,
  security: LuShieldCheck,
  signOut: LuLogOut,
  unfold: LuChevronRight,
};

export default Icons;
