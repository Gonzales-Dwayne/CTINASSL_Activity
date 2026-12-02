const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const services = [
  spawn(npm, ['run', 'dev'], { cwd: path.join(root, 'client'), stdio: 'inherit', shell: process.platform === 'win32' }),
  spawn(npm, ['run', 'dev'], { cwd: path.join(root, 'server'), stdio: 'inherit', shell: process.platform === 'win32' }),
]
const stop = () => services.forEach((service) => service.kill())
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
services.forEach((service) => service.on('exit', (code) => { if (code && code !== 0) { stop(); process.exitCode = code } }))
