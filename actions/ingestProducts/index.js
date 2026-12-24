const { Core } = require('@adobe/aio-sdk')
const { errorResponse, stringParameters, checkMissingRequestInputs, connectDatabase, closeDatabase, requireAdmin } = require('../utils')
const { productSchema } = require('../../schema/product.schema')
const { validateDocument } = require('../../schema/validator')

const MAX_BATCH = 100

async function main (params) {
  const logger = Core.Logger('ingestProducts', { level: params.LOG_LEVEL || 'info' })
  let client

  try {
    logger.info('Calling the ingestProducts action')
    logger.debug(stringParameters(params))

    const errorMessage = checkMissingRequestInputs(params, ['products'], ['Authorization'])
    if (errorMessage) {
      return errorResponse(400, errorMessage, logger)
    }

    const denied = requireAdmin(params, logger)
    if (denied) {
      return denied
    }

    const { products } = params
    if (!Array.isArray(products) || products.length === 0 || products.length > MAX_BATCH) {
      return errorResponse(400, `products must be an array of 1 to ${MAX_BATCH} items`, logger)
    }

    const documents = []
    const errors = []
    products.forEach((product, index) => {
      const { valid, errors: productErrors, data } = validateDocument(productSchema, product)
      if (valid) {
        documents.push(data)
      } else {
        errors.push(`products[${index}]: ${productErrors.join(', ')}`)
      }
    })
    if (errors.length > 0) {
      return errorResponse(400, errors.join('; '), logger)
    }

    client = await connectDatabase(params)
    const collection = client.collection('products')

    // Upsert on productId so re-running the same feed does not create duplicates
    for (const doc of documents) {
      await collection.updateOne({ productId: doc.productId }, { $set: doc }, { upsert: true })
    }

    logger.info(`200: ${documents.length} product(s) ingested`)
    return {
      statusCode: 200,
      body: { message: 'products ingested successfully', count: documents.length }
    }
  } catch (error) {
    logger.error(error)
    return errorResponse(500, 'server error', logger)
  } finally {
    await closeDatabase(client)
  }
}

exports.main = main

