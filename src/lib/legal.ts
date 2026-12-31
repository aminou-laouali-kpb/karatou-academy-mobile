import { env } from './env';

/** Pages légales de la web app (mêmes textes que sur le web, cf. son sitemap). */
export const LEGAL = {
  terms: `${env.verifyBaseUrl}/terms`,
  privacy: `${env.verifyBaseUrl}/privacy`,
} as const;

/** Adresse d'aide, la même que sur le site et dans les fiches des stores. */
export const SUPPORT_EMAIL = 'contact@karatou.academy';
