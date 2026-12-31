/**
 * Offre Premium des parcours (badge, prix, feuille d'annonce) : éteinte dans l'app.
 *
 * Les deux stores refusent un prix ou une offre sans achat possible (Apple 3.1.1 et 2.2,
 * règles de paiement de Google Play), et la vente se fait sur le site web. Tant que
 * l'accès n'est pas vérifié côté base, un parcours marqué payant s'affiche comme les autres.
 * Constante, et non réglage : rien ne peut la rallumer dans une version déjà publiée.
 */
export const SHOW_TRACK_OFFERS = false;
