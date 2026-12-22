import { jsx as one, jsxs as many, Fragment } from "react/jsx-runtime";
import { t } from "./words.js";
export { Fragment };
function wrap(render) {
  return (tag, props, key) => {
    if (typeof tag === "string") {
      const translate = (x) =>
        Array.isArray(x) ? x.map(translate) : typeof x === "string" ? t(x) : x;
      props = { ...props, children: translate(props.children) };
      for (const k of ["aria-label", "title", "placeholder", "alt"])
        if (typeof props[k] === "string") props[k] = t(props[k]);
    }
    return render(tag, props, key);
  };
}
export const jsx = wrap(one),
  jsxs = wrap(many);
