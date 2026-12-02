const fs = require('node:fs')
const path = require('node:path')

const products = require('../server/data/products.json')
const imageRoot = path.resolve(__dirname, '../client/src/assets/images')
const missing = [...new Set(products.flatMap((product) => [product.image, ...(product.gallery || [])]).filter((image) => image && image.startsWith('/images/')).map((image) => image.slice('/images/'.length)).filter((image) => !fs.existsSync(path.join(imageRoot, image))))]
if (missing.length) {
  console.error(`Missing local product images (${missing.length}):\n${missing.join('\n')}`)
  process.exitCode = 1
} else {
  console.log(`Verified product image paths for ${products.length} catalogue records.`)
}
