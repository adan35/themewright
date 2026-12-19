// Builds ../dist/sheet-view.js: one ES module with everything in it (React, icons, CSS).
// `node build.mjs --check` fails when the committed bundle does not match the source.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile, optimize } from '@tailwindcss/node'
import { Scanner } from '@tailwindcss/oxide'
import { build } from 'esbuild'

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, 'src')
const out = join(here, '..', 'dist', 'sheet-view.js')

async function css() {
  const compiler = await compile(readFileSync(join(src, 'styles.css'), 'utf8'), { base: src, onDependency() {} })
  const found = new Scanner({ sources: compiler.sources }).scan()
  let text = optimize(compiler.build(found), { minify: true }).code
  // @property does nothing in a shadow root. Tailwind ships a fallback behind @supports for old
  // browsers; here it has to apply everywhere, or borders and transforms lose their defaults.
  const guard = /@layer properties\{@supports [^{]*\{/
  if (!guard.test(text)) throw new Error("Tailwind's @property fallback changed shape: update build.mjs")
  text = text.replace(guard, '@layer properties{@media all{').replace(/@property [^{]+\{[^}]*\}/g, '')
  // rem follows the page's <html> font size, which must not resize the sheet.
  return text.replace(/(\d*\.?\d+)rem\b/g, (_, n) => `${+(n * 16).toFixed(4)}px`)
}

const result = await build({
  entryPoints: [join(src, 'index.tsx')],
  bundle: true,
  minify: true,
  write: false,
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  charset: 'utf8',
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'styles',
      setup(b) {
        b.onResolve({ filter: /^sheet-view:styles$/ }, (a) => ({ path: a.path, namespace: 'styles' }))
        b.onLoad({ filter: /.*/, namespace: 'styles' }, async () => ({ contents: await css(), loader: 'text' }))
      },
    },
  ],
})
const code = result.outputFiles[0].text
if (process.argv.includes('--check')) {
  if (readFileSync(out, 'utf8').replace(/\r\n/g, '\n') !== code) {
    console.error('dist/sheet-view.js is out of date: run `npm run build` in skills/sheet-view/component')
    process.exit(1)
  }
  console.log('dist/sheet-view.js matches the source')
} else {
  writeFileSync(out, code)
  console.log(`dist/sheet-view.js ${(code.length / 1024).toFixed(0)} KB`)
}

// MIT and ISC ask that their text travels with the code.
if (!process.argv.includes('--check')) {
  const texts = ['react', 'react-dom', 'scheduler', 'zustand', 'fflate', 'lucide-react', 'tailwindcss'].map((name) => {
    const pkg = join(here, 'node_modules', name)
    const { version, license } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'))
    return `${name} ${version} (${license})\n\n${readFileSync(join(pkg, 'LICENSE'), 'utf8').replace(/\r\n/g, '\n').trim()}\n`
  })
  writeFileSync(join(here, '..', 'dist', 'THIRD-PARTY-LICENSES.txt'), texts.join(`\n${'-'.repeat(72)}\n\n`))
}
