import { useLocation, useNavigate } from "react-router-dom";

// Closes what lies over a list and has an address of its own, such as a file or an account
export default function useCloseToList(): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { isFromList?: boolean } | null;

  // Opened by its address, it has no list before it
  function close(): void {
    if (state?.isFromList) {
      void navigate(-1);
    } else {
      void navigate(location.pathname, { replace: true });
    }
  }

  return close;
}
