export default interface ISidebarProps {
  isFolded: boolean;
  onFoldClick: () => void;
  isDrawerOpen: boolean;
  // The browser opened or closed the drawer
  onDrawerToggle: (isOpen: boolean) => void;
}
