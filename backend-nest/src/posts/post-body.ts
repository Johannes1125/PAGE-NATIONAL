export function hasPostBodyText(html: string) {
  const text = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(
      /<(iframe|object|script|style|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      '',
    )
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, '')
    .replace(
      /&(?:nbsp|NonBreakingSpace|tab|newline|ensp|emsp[34]?|thinsp|hairsp|numsp|puncsp|MediumSpace|Negative\w+Space|ZeroWidthSpace|zwnj|zwj|lrm|rlm);/gi,
      ' ',
    )
    .replace(/&#(x[\da-f]+|\d+);?/gi, (_entity, value: string) => {
      const codePoint =
        value[0].toLowerCase() === 'x'
          ? Number.parseInt(value.slice(1), 16)
          : Number(value);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '\uFFFD';
    });
  return /[^\s\p{Cf}]/u.test(text);
}
