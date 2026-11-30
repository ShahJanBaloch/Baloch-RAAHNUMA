// src/utils/password.js
const bcrypt = require('bcrypt');
const env = require('../config/env');

const hashPassword = plain => bcrypt.hash(plain, env.BCRYPT_ROUNDS);

const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

// Hashing a throwaway value once keeps login timing similar for unknown
// emails, which prevents account enumeration through response timing.
let dummyHashPromise;
const getDummyHash = () => {
  if (!dummyHashPromise) dummyHashPromise = bcrypt.hash('raahnumah-timing-placeholder', env.BCRYPT_ROUNDS);
  return dummyHashPromise;
};

module.exports = { hashPassword, verifyPassword, getDummyHash };
