const { Core } = require('@adobe/aio-sdk')
const { errorResponse, stringParameters, checkMissingRequestInputs, connectDatabase, closeDatabase, requireAdmin } = require('../utils')
const { productSchema } = require('../../schema/product.schema')

async function main (params) {
  const logger = Core.Logger('deleteProduct', { level: params.LOG_LEVEL || 'info' })
  let client

  try {
    logger.info('Calling the deleteProduct action')
    logger.debug(stringParameters(params))

    const errorMessage = checkMissingRequestInputs(params, ['productId'], ['Authorization'])
    if (errorMessage) {
      return errorResponse(400, errorMessage, logger)
    }

    const denied = requireAdmin(params, logger)
    if (denied) {
      return denied
    }

    const productId = String(params.productId).trim()
    if (!new RegExp(productSchema.productId.pattern).test(productId) || productId.length > productSchema.productId.max) {
      return errorResponse(400, 'invalid productId', logger)
    }

    client = await connectDatabase(params)
    const result = await client.collection('products').deleteOne({ productId })
    if (!result.deletedCount) {
      return errorResponse(404, 'product not found', logger)
    }

    logger.info('200: product deleted')
    return { statusCode: 200, body: { message: 'product deleted successfully' } }
  } catch (error) {
    logger.error(error)
    return errorResponse(500, 'server error', logger)
  } finally {
    await closeDatabase(client)
  }
}

exports.main = main
