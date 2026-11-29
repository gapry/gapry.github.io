import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const contentSource = (publicDir, pathname) => {
  if (pathname === '/about.json') {
    return path.join(publicDir, 'about.md')
  }

  const match = pathname.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\/([^/]+)\.json$/)

  if (!match) {
    return null
  }

  const [, year, month, day, slug] = match
  return path.join(publicDir, 'posts', year, `${year}-${month}-${day}-${slug}.md`)
}

const markdownContent = () => ({
  name: 'markdown-content',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const source = contentSource(server.config.publicDir, new URL(req.url, 'http://localhost').pathname)

      if (!source) {
        return next()
      }

      const markdown = await readFile(source, 'utf8').catch(() => null)

      if (markdown === null) {
        res.statusCode = 404
        return res.end()
      }

      try {
        const { renderMarkdown } = await import('./src/components/MarkdownRenderer/markdown.js')
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(await renderMarkdown(markdown)))
      } catch (error) {
        next(error)
      }
    })
  },
})

export default defineConfig({
  build: {
    emptyOutDir: true,
  },

  plugins: [react(), markdownContent()],

  base: '/', 
  
  server: {
    open: true, 
    port: 3000, 
  }
})
