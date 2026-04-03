import { readFileSync } from 'node:fs';
import admin from 'firebase-admin';

const serviceAccount = JSON.parse(readFileSync(new URL('../serviceAccountKey.json', import.meta.url), 'utf8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const snapshot = await db.collection('products').get();

if (snapshot.empty) {
  console.log('No products found.');
  process.exit(0);
}

let updatedProducts = 0;
let updatedDeviceItems = 0;
const batchSize = 400;
let batch = db.batch();
let batchCount = 0;

for (const doc of snapshot.docs) {
  const data = doc.data();
  const variants = Array.isArray(data.variants)
    ? data.variants.map((variant) => {
        const nextVariant = { ...variant };

        if (Array.isArray(variant?.individualItems)) {
          nextVariant.individualItems = variant.individualItems.map((item) => {
            if (item?.condition === 'Used') {
              return item;
            }

            updatedDeviceItems += 1;
            return {
              ...item,
              condition: 'Used'
            };
          });
        }

        return nextVariant;
      })
    : data.variants;

  batch.update(doc.ref, {
    condition: 'Used',
    variants
  });

  updatedProducts += 1;
  batchCount += 1;

  if (batchCount >= batchSize) {
    await batch.commit();
    batch = db.batch();
    batchCount = 0;
  }
}

if (batchCount > 0) {
  await batch.commit();
}

console.log(`Updated ${updatedProducts} product(s) to condition=Used.`);
console.log(`Updated ${updatedDeviceItems} individual device record(s) to condition=Used.`);
