import { createVercelHandler } from './_lib/serverless.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default createVercelHandler();
