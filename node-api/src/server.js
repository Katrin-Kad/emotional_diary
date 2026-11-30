require('dotenv').config();

const app = require('./app');
const initNeo4j = require('./db/initNeo4j');

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await initNeo4j();
});
