import {
  LuChevronLeft,
  LuChevronRight,
  LuCopy,
  LuDownload,
  LuFile,
  LuFolder,
  LuHouse,
  LuLayoutGrid,
  LuList,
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
  download: LuDownload,
  file: LuFile,
  fold: LuChevronLeft,
  fileDirectory: LuFolder,
  grid: LuLayoutGrid,
  home: LuHouse,
  list: LuList,
  menu: LuMenu,
  more: LuChevronRight,
  security: LuShieldCheck,
  signOut: LuLogOut,
  unfold: LuChevronRight,
};

export default Icons;
