/**
 * Publishes a build to GitHub Pages (the `gh-pages` branch of "origin").
 *
 *   npm run deploy:pages
 *
 * GitHub Pages is static hosting: the /api routes (Instagram, Facebook, contact
 * form) don't run there, so the preview shows the sample portfolio. Use Vercel
 * or Netlify for the real site (see README).
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const dist = join(root, 'dist')
const run = (command, args, options = {}) => execFileSync(command, args, { stdio: 'inherit', ...options })
const read = (command, args, options = {}) => execFileSync(command, args, { encoding: 'utf8', ...options }).trim()

const remote = read('git', ['remote', 'get-url', 'origin'], { cwd: root })
const repo = remote.replace(/\.git$/, '').split(/[/:]/).pop()
const base = process.env.VITE_BASE_PATH || `/${repo}/`

console.log(`Building for ${base} …`)
run('npm', ['run', 'build'], { cwd: root, shell: true, env: { ...process.env, VITE_BASE_PATH: base } })

// Pages serves 404.html for unknown paths: reuse the app so /work and /contact survive a refresh.
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'))
writeFileSync(join(dist, '.nojekyll'), '')

const git = (...args) => run('git', args, { cwd: dist })
if (existsSync(join(dist, '.git'))) rmSync(join(dist, '.git'), { recursive: true, force: true })
git('init', '-q', '-b', 'gh-pages')
git('config', 'user.name', read('git', ['config', 'user.name'], { cwd: root }))
git('config', 'user.email', read('git', ['config', 'user.email'], { cwd: root }))
git('add', '-A')
git('commit', '-q', '-m', 'Deploy to GitHub Pages')
git('push', '--force', remote, 'gh-pages')
rmSync(join(dist, '.git'), { recursive: true, force: true })

const owner = remote.replace(/\.git$/, '').split(/[/:]/).slice(-2, -1)[0]
console.log(`\nPushed. Live at https://${owner}.github.io/${repo}/ (first publish can take a minute or two).`)
