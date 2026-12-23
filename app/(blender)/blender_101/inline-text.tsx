import { Fragment, type ReactNode } from "react";

// **тод** болон [[товч]] тэмдэглэгээг хувиргана.
export function inline(text: string): ReactNode[] {
  return text.split(/(\*\*.+?\*\*|\[\[.+?\]\])/g).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("[["))
      return (
        <span className="keys" key={i}>
          {part.slice(2, -2).split(" + ").map((key, k) => (
            <Fragment key={k}>{k > 0 && "+"}<kbd>{key}</kbd></Fragment>
          ))}
        </span>
      );
    return part;
  });
}
