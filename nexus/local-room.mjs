// Isolated integration fixture. Synthetic identities and no database writes.
import { attach } from './rooms.mjs'
import http from 'node:http'
const server = http.createServer()
let count = 0
attach(server, {
  identify: async () => ({ id: String(++count), name: 'Test ' + count }),
  persist: async () => {},
  report: async () => {},
  wait: 30000,
})
server.listen(0, '127.0.0.1', () => console.log(server.address().port))
