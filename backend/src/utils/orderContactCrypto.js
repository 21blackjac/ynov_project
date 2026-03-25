/**
 * Encrypt/decrypt PII for orders and contacts.
 * customer_email and contacts.email stay plaintext so GDPR SQL (LOWER(email) = ?) keeps working.
 */

const { encrypt, decrypt } = require('./encrypt');

function encryptOrderCustomerPII(name, address) {
  return {
    customer_name: encrypt(name),
    customer_address: encrypt(address),
  };
}

function decryptOrderRow(row) {
  if (!row) return row;
  return {
    ...row,
    customer_name:
      row.customer_name != null ? decrypt(String(row.customer_name)) : row.customer_name,
    customer_address:
      row.customer_address != null
        ? decrypt(String(row.customer_address))
        : row.customer_address,
  };
}

function encryptContactPII(name, message) {
  return {
    name: encrypt(name),
    message: encrypt(message),
  };
}

function decryptContactRow(row) {
  if (!row) return row;
  return {
    ...row,
    name: row.name != null ? decrypt(String(row.name)) : row.name,
    message: row.message != null ? decrypt(String(row.message)) : row.message,
  };
}

module.exports = {
  encryptOrderCustomerPII,
  decryptOrderRow,
  encryptContactPII,
  decryptContactRow,
};
