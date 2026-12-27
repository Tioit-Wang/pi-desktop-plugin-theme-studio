// Stretch only the landscape, never the host UI or the icons it contains.
export function backdrop(width, height, body, crisp = false) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"${crisp ? ' shape-rendering="crispEdges"' : ''}>${body}</svg>`;
  // encodeURIComponent leaves parentheses intact; the host parses url() strictly.
  const data = encodeURIComponent(svg).replaceAll('(', '%28').replaceAll(')', '%29');
  return `url("data:image/svg+xml,${data}")`;
}

// Match the user's draggable text measure. The illustration stays behind the
// stationary chat surface rather than the scrolling message content.
export function landscape(image, shade, base, sky) {
  return `:root[data-theme="${base}"] .chat-surface {
  --reading-edge: max(42px, calc((100% - var(--chat-content-max-width, 760px)) / 2 + 16px));
  background-color: var(--ds-bg-primary);
  background-image: linear-gradient(90deg,transparent,${shade} var(--reading-edge),${shade} calc(100% - var(--reading-edge)),transparent),
    ${image}, ${sky};
  background-position: center;
  background-size: 100% 100%;
  background-repeat: no-repeat;
}`;
}
