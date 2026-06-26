const { getDb } = require('../netlify/functions/_lib/firebase-admin');

(async () => {
  try {
    const db = getDb();
    const snapshot = await db.collection('submissions').orderBy('createdAt', 'desc').limit(10).get();
    console.log(`Found ${snapshot.size} submissions`);
    snapshot.forEach(doc => {
      const data = doc.data();
      console.log(`ID: ${doc.id}`);
      console.log(`  simpleTag: ${data.simpleTag}`);
      console.log(`  ownerComment: ${data.ownerComment}`);
      console.log(`  status: ${data.status}`);
      if (data.drafts && data.drafts.instagram) {
        console.log(`  draft text: ${data.drafts.instagram.text.substring(0, 100)}...`);
      }
    });
  } catch (error) {
    console.error('Error: ', error.message);
  }
})();
