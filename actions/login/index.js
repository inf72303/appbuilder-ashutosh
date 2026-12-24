const bcrypt = require('bcryptjs')
const { Core } = require('@adobe/aio-sdk')
const { errorResponse, stringParameters, checkMissingRequestInputs, connectDatabase, closeDatabase, findOneOrNull, generateUserToken } = require('../utils')

async function main (params) {
  const logger = Core.Logger('login', { level: params.LOG_LEVEL || 'info' })
  let client

  try {
    logger.info('Calling the login action')
    logger.debug(stringParameters(params))

    const errorMessage = checkMissingRequestInputs(params, ['email', 'password'], [])
    if (errorMessage) {
      return errorResponse(400, errorMessage, logger)
    }

    const email = String(params.email).trim().toLowerCase()

    client = await connectDatabase(params)
    const user = await findOneOrNull(client.collection('users'), { email })

    // Same response for unknown email and wrong password to avoid user enumeration
    const passwordOk = user && await bcrypt.compare(String(params.password), user.passwordHash)
    if (!passwordOk || !user.isActive) {
      return errorResponse(401, 'invalid email or password', logger)
    }

    const token = generateUserToken(user, params.JWT_SECRET)

    logger.info('200: login successful')
    return {
      statusCode: 200,
      body: {
        token,
        user: { id: String(user._id), name: user.name, email: user.email, role: user.role }
      }
    }
  } catch (error) {
    logger.error(error)
    return errorResponse(500, 'server error', logger)
  } finally {
    await closeDatabase(client)
  }
}

exports.main = main
