const { Core } = require('@adobe/aio-sdk')
const { errorResponse, stringParameters, checkMissingRequestInputs, connectDatabase, closeDatabase, findOneOrNull } = require('../utils')
const { productSchema } = require('../../schema/product.schema')

const FIELDS = Object.keys(productSchema)

async function main (params) {
  const logger = Core.Logger('getProduct', { level: params.LOG_LEVEL || 'info' })
  let client

  try {
    logger.info('Calling the getProduct action')
    logger.debug(stringParameters(params))

    const errorMessage = checkMissingRequestInputs(params, ['productId'], [])
    if (errorMessage) {
      return errorResponse(400, errorMessage, logger)
    }

    const productId = String(params.productId).trim()
    if (!new RegExp(productSchema.productId.pattern).test(productId) || productId.length > productSchema.productId.max) {
      return errorResponse(400, 'invalid productId', logger)
    }

    client = await connectDatabase(params)
    const doc = await findOneOrNull(client.collection('products'), { productId })
    if (!doc) {
      return errorResponse(404, 'product not found', logger)
    }

    const product = Object.fromEntries(FIELDS.filter(f => doc[f] !== undefined).map(f => [f, doc[f]]))

    logger.info('200: product found')
    return { statusCode: 200, body: { product } }
  } catch (error) {
    logger.error(error)
    return errorResponse(500, 'server error', logger)
  } finally {
    await closeDatabase(client)
  }
}

exports.main = main
