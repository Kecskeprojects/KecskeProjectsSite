import { useEffect, useRef, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import type IListPartProps from "../../interface/list/IListPartProps";

// The CSS gives an empty box the same height as an item, so the page doesn't jump
export default function ListPart(props: IListPartProps): JSX.Element {
  const element = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState<boolean>(props.startsNear);

  useEffect(() => {
    if (!element.current) {
      return;
    }

    const observer = new IntersectionObserver((changes) => setIsNear(changes.at(-1)?.isIntersecting ?? false), {
      rootMargin: Constants.ListPartNearMargin,
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, []);

  const items = isNear ? props.children : undefined;

  return (
    <div ref={element} className={items ? "list-part" : "list-part loading"}>
      {items ?? Array.from({ length: props.length }, (_, index) => <div key={index} className="placeholder" />)}
    </div>
  );
}
