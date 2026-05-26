import { neon } from '@neondatabase/serverless';

import dotenv from 'dotenv';

// Ensure .env is loaded reliably regardless of working directory (Windows-safe)
import { fileURLToPath } from 'url';
dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });


const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('Missing DATABASE_URL in environment');
}


// Using serverless Neon + simple tagged template query helper.
const sql = neon(DATABASE_URL);

export { sql };

