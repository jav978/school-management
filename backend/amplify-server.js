/**
 * AWS Amplify Gen 3 Node.js Server Entrypoint
 * Used by @aws-amplifygen3/adapter-nodejs.
 * Listens on process.env.HOST and process.env.PORT as required by Amplify Gen 3 compute.
 */
const http = require('http')
const app = require('./index')

const host = process.env.HOST || '0.0.0.0'
const port = parseInt(process.env.PORT || '3000', 10)

const server = http.createServer(app)
app.setup(server)

server.listen(port, host, () => {
  console.log(`School Management API listening on http://${host}:${port}`)
})
