/* Build a single-file fallback from the structured site.
   Run: node tools/build-standalone.js  (or: npm run build)  */
const fs = require('fs');
const path = require('path');

const CSS_LINK = /<link rel="stylesheet" href="css\/styles\.css">/;
const SCRIPT_TAGS = /<script src="js\/data\.js"><\/script>\s*<script src="js\/art\.js"><\/script>\s*<script src="js\/game\.js"><\/script>/;
const FAVICON_LINK = /<link rel="icon" type="image\/svg\+xml" href="assets\/favicon\.svg">/;
const FILE_REDIRECT = /<script>\n\/\* When opened from disk[\s\S]*?<\/script>\n/;

function build(root = path.join(__dirname, '..'), { write = true } = {}) {
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css/styles.css'), 'utf8');
  const data = fs.readFileSync(path.join(root, 'js/data.js'), 'utf8');
  const art = fs.readFileSync(path.join(root, 'js/art.js'), 'utf8');
  const game = fs.readFileSync(path.join(root, 'js/game.js'), 'utf8');
  const favicon = fs.readFileSync(path.join(root, 'assets/favicon.svg'), 'utf8').trim();

  if (!CSS_LINK.test(html)) throw new Error('build-standalone: index.html has no <link ... css/styles.css>');
  if (!SCRIPT_TAGS.test(html)) throw new Error('build-standalone: index.html has no data.js/art.js/game.js script tags');
  if (!FAVICON_LINK.test(html)) throw new Error('build-standalone: index.html has no favicon link');
  if (!FILE_REDIRECT.test(html)) throw new Error('build-standalone: index.html has no file:// redirect script');

  /* The fallback is self-contained: inline the favicon and drop the redirect
     (it only makes sense in index.html). Function replacements keep "$&" etc. literal. */
  html = html.replace(FAVICON_LINK, () =>
    `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${Buffer.from(favicon).toString('base64')}">`);
  html = html.replace(FILE_REDIRECT, () => '');
  html = html.replace(CSS_LINK, () => `<style>\n${css}\n</style>`);
  html = html.replace(SCRIPT_TAGS, () => `<script>\n${data}\n${art}\n${game}\n</script>`);

  if (html.includes('href="css/styles.css"') || /src="js\//.test(html) || html.includes('href="assets/')) {
    throw new Error('build-standalone: some external asset references were not inlined');
  }
  if (!html.includes('<style>') || !html.includes(data.slice(0, 40))) {
    throw new Error('build-standalone: inlining failed');
  }

  if (write) fs.writeFileSync(path.join(root, 'standalone.html'), html);
  return html;
}

module.exports = { build };

if (require.main === module) {
  build();
  console.log('Wrote standalone.html');
}
