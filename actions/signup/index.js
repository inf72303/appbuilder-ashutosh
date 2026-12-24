const bcrypt = require('bcryptjs')
const { Core } = require('@adobe/aio-sdk')
const { errorResponse, stringParameters, checkMissingRequestInputs, connectDatabase, closeDatabase, findOneOrNull } = require('../utils')
const { userSchema } = require('../../schema/user.schema')
const { validateDocument } = require('../../schema/validator')

async function main (params) {
  const logger = Core.Logger('signup', { level: params.LOG_LEVEL || 'info' })
  let client

  try {
    logger.info('Calling the signup action')
    logger.debug(stringParameters(params))

    const errorMessage = checkMissingRequestInputs(params, ['name', 'email', 'password'], [])
    if (errorMessage) {
      return errorResponse(400, errorMessage, logger)
    }

    const { name, password } = params
    const email = String(params.email).trim().toLowerCase()

    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
      return errorResponse(400, 'password must be between 8 and 72 characters', logger)
    }

    const now = new Date().toISOString()
    const { valid, errors, data } = validateDocument(userSchema, {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role: email === String(params.ADMIN_EMAIL || '').trim().toLowerCase() ? 'admin' : 'customer',
      isActive: true,
      createdAt: now,
      updatedAt: now
    })
    if (!valid) {
      return errorResponse(400, errors.join(', '), logger)
    }

    client = await connectDatabase(params)
    const users = client.collection('users')

    if (await findOneOrNull(users, { email })) {
      return errorResponse(409, 'email already registered', logger)
    }

    await users.insertOne(data)

    logger.info('201: user registered')
    return {
      statusCode: 201,
      body: { message: 'user registered successfully' }
    }
  } catch (error) {
    logger.error(error)
    return errorResponse(500, 'server error', logger)
  } finally {
    await closeDatabase(client)
  }
}

exports.main = main
