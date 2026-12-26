// `npm run review-key`: makes the private key that opens the review page, where you approve volunteers and read reports.
import { randomBytes } from 'node:crypto';
import settings from '../public/community/settings.js';

const key = randomBytes(16).toString('hex');
console.log(`
1. In Cloudflare, open your Worker, then Settings, then Variables and Secrets. Add a secret:
     Name:   REVIEW_KEY
     Value:  ${key}

2. Then open this link on your own phone or computer. It makes that device the reviewer's:
     ${settings.address}#review-${key}

Keep both to yourself. Anyone with the link can see and remove listings. If it gets out, run this again and replace the secret.
`);
