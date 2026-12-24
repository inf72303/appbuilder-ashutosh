'use strict';

const productSchema = {
  productId: {
    type: 'string',
    required: true,
    unique: true,
    min: 3,
    max: 40,
    pattern: '^[A-Z0-9_-]+$'
  },

  name: {
    type: 'string',
    required: true,
    min: 2,
    max: 150
  },

  description: {
    type: 'string',
    required: true,
    min: 10,
    max: 5000
  },

  price: {
    type: 'number',
    required: true,
    min: 0
  },

  category: {
    type: 'string',
    required: true,
    min: 2,
    max: 100
  },

  brand: {
    type: 'string',
    required: true,
    min: 2,
    max: 100
  },

  imageUrl: {
    type: 'string',
    required: false,
    max: 2048,
    pattern: '^(https://|/).*$'
  },

  gender: {
    type: 'string',
    required: true,
    enum: ['men', 'women', 'unisex']
  }
};

module.exports = {
  productSchema
};
