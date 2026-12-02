import { buildApp } from './app.ts'

const app = buildApp()
const port = Number(process.env.PORT ?? 3000)
const address = await app.listen({ port, host: '127.0.0.1' })
console.log(`API listening at ${address}`)
