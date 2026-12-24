const { Core } = require('@adobe/aio-sdk')
const { errorResponse, getBearerToken, stringParameters, checkMissingRequestInputs, verifyUserToken } = require('../utils')

async function main (params) {
  const logger = Core.Logger('validateToken', { level: params.LOG_LEVEL || 'info' })

  try {
    logger.info('Calling the validateToken action')
    logger.debug(stringParameters(params))

    const errorMessage = checkMissingRequestInputs(params, [], ['Authorization'])
    if (errorMessage) {
      return errorResponse(400, errorMessage, logger)
    }

    const token = getBearerToken(params)
    if (!token) {
      return errorResponse(401, 'invalid authorization header', logger)
    }

    let payload
    try {
      payload = verifyUserToken(token, params.JWT_SECRET)
    } catch (err) {
      if (['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(err.name)) {
        return errorResponse(401, 'invalid or expired token', logger)
      }
      throw err
    }

    logger.info('200: token valid')
    return {
      statusCode: 200,
      body: { valid: true, userId: payload.sub, role: payload.role || 'customer', expiresAt: payload.exp }
    }
  } catch (error) {
    logger.error(error)
    return errorResponse(500, 'server error', logger)
  }
}

exports.main = main
