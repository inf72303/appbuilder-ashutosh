const { Core } = require('@adobe/aio-sdk')
const { errorResponse, stringParameters, connectDatabase, closeDatabase } = require('../utils')
const { productSchema } = require('../../schema/product.schema')

const FIELDS = Object.keys(productSchema)
const DEFAULT_PAGE_SIZE = 8
const MAX_PAGE_SIZE = 48

const SORTS = {
  'name-asc': (a, b) => a.name.localeCompare(b.name),
  'name-desc': (a, b) => b.name.localeCompare(a.name),
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price
}

function text (value) {
  return typeof value === 'string' ? value.trim() : ''
}

function optionalNumber (value) {
  if (value === undefined || value === null || value === '') {
    return undefined
  }
  const n = Number(value)
  return Number.isFinite(n) ? n : NaN
}

function positiveInt (value, fallback, max = Infinity) {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback
}

function sortedUnique (items, key) {
  return [...new Set(items.map(item => item[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

async function main (params) {
  const logger = Core.Logger('listProducts', { level: params.LOG_LEVEL || 'info' })
  let client

  try {
    logger.info('Calling the listProducts action')
    logger.debug(stringParameters(params))

    const search = text(params.search).toLowerCase()
    const category = text(params.category)
    const brand = text(params.brand)
    const gender = text(params.gender)
    const minPrice = optionalNumber(params.minPrice)
    const maxPrice = optionalNumber(params.maxPrice)
    const sort = text(params.sort) || 'name-asc'

    if (Number.isNaN(minPrice) || Number.isNaN(maxPrice)) {
      return errorResponse(400, 'minPrice and maxPrice must be numbers', logger)
    }
    if (!SORTS[sort]) {
      return errorResponse(400, `sort must be one of: ${Object.keys(SORTS).join(', ')}`, logger)
    }

    const page = positiveInt(params.page, 1)
    const pageSize = positiveInt(params.pageSize, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE)

    client = await connectDatabase(params)
    const docs = await client.collection('products').find({}).toArray()

    // _id and any non-schema fields are never sent to the browser
    const all = docs.map(doc => Object.fromEntries(FIELDS.filter(f => doc[f] !== undefined).map(f => [f, doc[f]])))

    const tokens = search.split(/\s+/).filter(Boolean)
    const matches = all.filter(p => {
      if (category && p.category !== category) return false
      if (brand && p.brand !== brand) return false
      if (gender && p.gender !== gender) return false
      if (minPrice !== undefined && p.price < minPrice) return false
      if (maxPrice !== undefined && p.price > maxPrice) return false
      if (tokens.length) {
        const haystack = `${p.name} ${p.brand} ${p.category} ${p.description}`.toLowerCase()
        return tokens.every(t => haystack.includes(t))
      }
      return true
    })

    matches.sort(SORTS[sort])

    const total = matches.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const currentPage = Math.min(page, totalPages)
    const start = (currentPage - 1) * pageSize

    logger.info(`200: ${total} product(s) matched`)
    return {
      statusCode: 200,
      body: {
        products: matches.slice(start, start + pageSize),
        page: currentPage,
        pageSize,
        total,
        totalPages,
        filters: {
          categories: sortedUnique(all, 'category'),
          brands: sortedUnique(all, 'brand'),
          genders: sortedUnique(all, 'gender')
        }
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
