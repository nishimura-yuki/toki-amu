// 日本語のトップページから、検索用の英語ページ(en/index.html)を作る。文章はHTMLのdata-enをそのまま使う
export function english(html, site) {
  let h = html.replace('<html lang="ja">', '<html lang="en" data-only="en">');
  h = h.replace(/<meta [^>]*data-en="([^"]*)"[^>]*>/g, (m, en) => m.replace(/content="[^"]*"/, `content="${en}"`));
  h = h.replace(/<(?!meta)(\w+)([^<>]*) data-en="([^"]*)"([^<>]*)>([\s\S]*?)<\/\1>/g, (m, tag, a, en, b) => `<${tag}${a} data-en="${en}"${b}>${en}</${tag}>`);
  h = h.replace(/<[^<>]*data-en-label="([^"]*)"[^<>]*>/g, (m, en) => m.replace(/aria-label="[^"]*"/, `aria-label="${en}"`));
  h = h.replace(/\b(href|src)="(?!https?:|#)/g, '$1="../');
  return h.replace(`<link rel="canonical" href="${site}">`, `<link rel="canonical" href="${site}en/">`).replace(`property="og:url" content="${site}"`, `property="og:url" content="${site}en/"`).replace('content="ja_JP"', 'content="en_US"');
}
