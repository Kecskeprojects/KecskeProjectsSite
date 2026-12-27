import { useContext } from "react";
import { UserContext } from "../utilities/Contexts";

export default function ComponentRoleChecker(props: {
  roles?: Array<string>;
  children: React.ReactNode;
}): React.ReactNode {
  const userContext = useContext(UserContext);

  if (userContext.user?.hasRoles(props.roles)) {
    return props.children;
  }

  return null;
}
