require('dotenv').config();

const { MongoClient } = require('mongodb');
const { uri, dbName } = require('../config');

async function main() {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(dbName);
    const [collection] = await db.listCollections({ name: 'orders' }).toArray();
    if (!collection) throw new Error('The orders collection does not exist.');

    const validator = collection.options?.validator;
    const productIdType = validator?.$jsonSchema?.properties?.items?.items?.properties?.productId?.bsonType;
    if (productIdType === 'string') {
      console.log('Order product ID validator already accepts string IDs.');
      return;
    }
    if (productIdType !== 'objectId') {
      throw new Error('Could not identify the existing order product ID validator; no changes were made.');
    }

    const updatedValidator = JSON.parse(JSON.stringify(validator));
    updatedValidator.$jsonSchema.properties.items.items.properties.productId.bsonType = 'string';

    await db.command({
      collMod: 'orders',
      validator: updatedValidator,
      validationLevel: collection.options.validationLevel || 'strict',
      validationAction: collection.options.validationAction || 'error',
    });
    console.log('Updated the orders validator to accept the string product IDs used by the catalog.');
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
