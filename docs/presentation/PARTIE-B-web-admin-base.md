# Partie B : web app, admin et base Supabase

**Objectif :** préparer en base tout ce dont la démo a besoin, sans rien casser, et poser les fondations des offres partenaires.
**Où :** le dépôt web `kpb-global/karatou-academy-app`, cloné en local dans `~/Documents/Karatou test`. Faire `git pull` d'abord, car le clone local est en retard sur `origin/main`. Ce n'est pas `~/Documents/karatou academy`, qui n'est qu'un échafaudage.
**Base :** projet Supabase `pqcovsnomouclkdjhjig`. C'est la production, partagée par le web et le mobile. Toute modification passe par une migration dans ce dépôt.

## Contexte utile
- Catalogue : `karatou_rubriques` (6) → `karatou_modules` (17, tous `is_free = true`) → `karatou_courses` (95). Le contenu est dans `lesson_content` (jsonb `{fr,en,ha}`). La colonne `interactive_steps` vaut NULL pour les 95 cours.
- Parcours : `karatou_tracks` (8), `karatou_track_items` (46, dont 17 `planned_only`), `karatou_track_enrollments` (0).
- Partenaires : `karatou_organizations` (1), `karatou_org_memberships`, `karatou_enterprise_members`, `karatou_scholarships` (2 codes en attente). RPC : `karatou_create_scholarship` et `karatou_redeem_scholarship`, qui existe en 2 versions à nettoyer.
- Pages web existantes : `/admin` (contenus, studio de leçons, équipe, attestations, newsletter), `/enterprise` (tableau de bord, membres) et `/redeem/:code`.
- Paiements : `orders` et `subscriptions` sont vides. Rien n'est branché.
- Des tables anciennes cohabitent avec les `karatou_*` (`modules`, `courses`, `scholarships`, `organizations`…). Ne pas s'y fier.

## Avant samedi

### B1 : migration additive (mardi-mercredi)
Elle ne fait qu'ajouter des colonnes, toutes nullable, sans verrouiller aucun contenu. C'est le **contrat** avec la partie A :
```sql
alter table karatou_tracks
  add column if not exists is_paid boolean not null default false,
  add column if not exists price_amount integer,
  add column if not exists price_currency text default 'XOF',
  add column if not exists free_preview_course_id text,
  add column if not exists owner_organization_id uuid references karatou_organizations(id),
  add column if not exists commission_rate numeric(5,2);
alter table karatou_scholarships
  add column if not exists track_id uuid references karatou_tracks(id),
  add column if not exists max_redemptions integer;
```
- Adapter les types des clés (`free_preview_course_id`, `track_id`) aux types réels des colonnes `id`.
- Vérifier les politiques RLS : la lecture publique des parcours doit continuer de marcher.
- Une fois la migration appliquée, prévenir la partie A, qui régénère ses types.

### B2 : données de démo (au plus tard vendredi)
- Créer le parcours `devenir-vibe-monteur`, avec `is_paid = true`. Y mettre le cours VM-1 (livré par C2), puis VM-2 à VM-7 en `planned_only` avec leurs titres FR, EN et HA. Les titres sont dans la partie C.
- Mettre `is_paid = true` et `free_preview_course_id` sur 2 ou 3 parcours existants, par exemple Citoyen numérique avec zw1 gratuit.
- Créer **un compte de démo neuf** et **un code de bourse de démo**, lié à une organisation de démo et à un parcours. Ne pas utiliser les 2 codes en attente.
- Avec l'accord d'Aminou, remettre à 0 les faux compteurs `enrolled` et `rating` des modules IA, Analyse de données et Gestion de projet (1240, 856, 623).
- Vérifier que les cours des modules en brouillon (g1, g2, a1 à a5) ne sont servis ni au web ni au mobile.

### B3 : leçons interactives (si C3 livre à temps)
- Pousser en base 2 ou 3 leçons pilotes relues par C (is4, cl2, c1) avec `scripts/interactive-steps-sql.mjs` du dépôt mobile. Un administrateur exécute le SQL généré.
- Vérifier le comportement en EN et en HA : les étapes n'existent qu'en FR.

### B4 : cours VM-1
- Insérer *Introduction au motion graphics* (contenu `lesson_content` FR livré par C2), via le studio de leçons `/admin/lecons` ou `karatou_content_imports`.

## Après samedi (ordre conseillé)
1. **Droits d'accès** : table `karatou_entitlements` (utilisateur, parcours, source `purchase|scholarship|org_seat`, expiration) et RPC `karatou_has_track_access`. Le verrouillage se fait côté RPC, jamais côté client.
2. **Paiement CinetPay** (mobile money) : page de paiement web, webhook `/api/payments/cinetpay/webhook` qui accorde le droit d'accès, table `karatou_payments`.
3. **Espaces partenaires** : étendre `karatou_organizations` (type, marque, slug) et créer `karatou_org_tracks` pour les parcours visibles dans l'espace. Ajouter l'import CSV des apprenants. Étendre `/enterprise` (contenus, apprenants, progression, export) et ajouter `/admin/partners`.
4. **Bourses sponsorisées** : `karatou_sponsors`, `karatou_sponsor_funds` (budget, critères), génération de codes en lot, rapport d'impact (`/admin/sponsors`).
5. **Hybride** : `karatou_venues` (capacité 12), `karatou_cohorts`, `karatou_cohort_sessions` (`mode = online|onsite`), `karatou_session_attendance`. Un module suivi en salle est validé par la présence, pas par un quiz.
6. **Commissions** : `karatou_commission_ledger`, alimenté à chaque vente d'un parcours qui a un `owner_organization_id`.
7. **Kids** : `profiles.account_type` (`adult|child|guardian`), `karatou_guardian_links`, consentement parental. Politiques RLS : pas de classement public, pas de parrainage pour un enfant.
8. Ménage : version en double de `karatou_redeem_scholarship`, tables anciennes.

## Fini quand
La migration est appliquée sans régression : le web, le mobile `main` et le mobile `s14` marchent toujours. Les types sont régénérés. Le compte de démo, le code de démo, le parcours Vibe monteur et VM-1 sont visibles dans l'app. Une requête SELECT de contrôle le confirme.
