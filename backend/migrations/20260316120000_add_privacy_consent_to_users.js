/**
 * Horodatage du consentement à la politique de confidentialité (traçabilité RGPD / Loi 09-08).
 */
exports.up = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.timestamp('privacy_consent_at').nullable();
  });
};

exports.down = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.dropColumn('privacy_consent_at');
  });
};
