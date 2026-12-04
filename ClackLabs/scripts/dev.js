const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const client = path.join(root, 'client')
const server = path.join(root, 'server')
const services = [
  spawn(process.execPath, [path.join(client, 'node_modules', 'vite', 'bin', 'vite.js')], { cwd: client, stdio: 'inherit' }),
  spawn(process.execPath, ['--watch', 'server.js'], { cwd: server, stdio: 'inherit' }),
]
const stop = () => services.forEach((service) => service.kill())
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
services.forEach((service) => service.on('exit', (code) => { if (code && code !== 0) { stop(); process.exitCode = code } }))
