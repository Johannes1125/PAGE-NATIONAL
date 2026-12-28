// Next calls this inside the same React transition for links, router.push and Back.
export function onRouterTransitionStart(href: string, type: "push" | "replace" | "traverse") {
  window.dispatchEvent(new CustomEvent("page:navigate", { detail: { href, type } }));
}
