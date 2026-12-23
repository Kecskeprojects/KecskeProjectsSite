import { useEffect, useRef, useState, type JSX } from "react";
import type IListPartProps from "../../interface/list/IListPartProps";

// How far from the window a part still has its items on the page: two screens each way
const nearMargin = "200% 0px";

// The CSS gives an empty box the same height as an item, so the page doesn't jump
export default function ListPart(props: IListPartProps): JSX.Element {
  const element = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState<boolean>(props.startsNear);

  useEffect(() => {
    if (!element.current) {
      return;
    }

    const observer = new IntersectionObserver((changes) => setIsNear(changes.at(-1)?.isIntersecting ?? false), {
      rootMargin: nearMargin,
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
