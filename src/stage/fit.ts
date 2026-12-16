/**
 * Text on the projector as large as the slide allows: sets the font size of `text` (in vw)
 * to the largest value between min and max at which `box` does not overflow. The size of
 * the box must not depend on the text. Runs when the box appears and when it is resized.
 */
export function fitText(box: HTMLElement, text: HTMLElement, max: number, min: number): void {
  const observer = new ResizeObserver(() => {
    if (!box.isConnected) return observer.disconnect();
    let size = max;
    text.style.fontSize = `${size}vw`;
    while (size > min && (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1)) {
      size = Math.max(min, size - 0.05);
      text.style.fontSize = `${size}vw`;
    }
  });
  observer.observe(box);
}
