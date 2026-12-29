import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage } from 'node:http'
import { networkInterfaces } from 'node:os'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

async function read(req: IncomingMessage, limit: number) {
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > limit) throw Error('Too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString()
}

// Local preview only. The phone never gets access to Vite or the LAPS API.
export function phoneTransfer(): Plugin {
  return {
    name: 'laps-phone-transfer',
    apply: 'serve',
    configureServer(vite) {
      const html = readFileSync(new URL('./phone.html', import.meta.url))
      let active: { id: string; stop: () => void } | undefined
      vite.httpServer?.once('close', () => active?.stop())
      vite.middlewares.use('/__phone', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        const origin = 'http://' + req.headers.host
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
            !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(origin) ||
            req.headers.origin !== origin || req.method !== 'POST' ||
            req.headers['content-type'] !== 'application/json') {
          res.writeHead(403).end()
          return
        }
        try {
          const draft = JSON.parse(await read(req, 27_000_000))
          if (draft.cancel) {
            if (active?.id === draft.cancel) active?.stop()
            res.writeHead(204).end()
            return
          }
          if (typeof draft.text !== 'string' || draft.text.length > 10000 ||
              (!draft.media && !draft.text.trim()) ||
              (draft.media && (typeof draft.media !== 'string' ||
                !/^data:(image\/(png|jpeg)|video\/mp4);base64,[A-Za-z0-9+/]+=*$/.test(draft.media)))) {
            res.writeHead(400).end()
            return
          }
          const ip = Object.values(networkInterfaces()).flat().find(item => item && !item.internal &&
            /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address))?.address
          if (!ip) {
            res.writeHead(503).end()
            return
          }
          const npm = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
          const QRCode = createRequire(npm)('qrcode-terminal/vendor/QRCode')
          const id = randomUUID()
          const token = randomUUID()
          const phone = createServer(async (request, reply) => {
            reply.setHeader('Cache-Control', 'no-store')
            reply.setHeader('Referrer-Policy', 'no-referrer')
            reply.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' data:; img-src blob:; media-src blob:; frame-ancestors 'none'")
            if (request.method === 'GET' && request.url === '/') {
              reply.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html)
              return
            }
            if (request.method === 'POST' && request.url === '/draft' &&
                await read(request, 64).catch(() => '') === token && active?.id === id) {
              active.stop()
              reply.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(draft))
              return
            }
            reply.writeHead(404).end()
          })
          phone.requestTimeout = 15000
          phone.once('error', () => {
            if (!res.headersSent) res.writeHead(503).end()
          })
          phone.listen(0, ip, () => {
            const address = phone.address()
            if (!address || typeof address === 'string') return
            active?.stop()
            const timer = setTimeout(() => active?.id === id && active.stop(), 300000)
            active = { id, stop() {
              clearTimeout(timer)
              active = undefined
              phone.close()
            } }
            const qr = new QRCode(-1, 0)
            qr.addData('http://' + ip + ':' + address.port + '/#' + token)
            qr.make()
            res.writeHead(200, { 'Content-Type': 'application/json' })
              .end(JSON.stringify({ id, modules: qr.modules }))
          })
        } catch {
          res.writeHead(400).end()
        }
      })
    },
  }
}
