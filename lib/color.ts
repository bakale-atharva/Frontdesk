function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Near-black or white, whichever has more contrast on the `#rrggbb` color. */
export function readableText(background: string): "#141414" | "#ffffff" {
  const base = luminance(background) + 0.05;
  const onDark = 1.05 / base;
  const onLight = base / (luminance("#141414") + 0.05);
  return onLight >= onDark ? "#141414" : "#ffffff";
}
